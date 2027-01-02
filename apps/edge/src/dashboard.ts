// The numbers behind the owner's private dashboard (hushparty.app/admin), and the questions players reported.
// Kept in the statistics object's own SQLite storage. Counts and our own questions only: never a name, a room code
// or anything a player typed.
import { isReportReason, median, type DashboardData, type GameCounts, type GameStats, type PlayRecord, type QuestionReport, type ReportRecord, type RoomSummary, type StatsSnapshot } from '@hush/shared';

/** The part of Cloudflare's SqlStorage we use (the tests run the same SQL on Node's own SQLite). */
export interface Sql {
  exec(sql: string, ...values: (string | number)[]): { toArray(): Record<string, unknown>[] };
}

const DAY = 86_400_000;
/** Days and hours are Jordan's (UTC+3, no summer time). */
const JORDAN = 3 * 3_600_000;
const local = (at: number) => new Date(at + JORDAN);
export const dayOf = (at: number) => local(at).toISOString().slice(0, 10);

/** The newest games and parties one page adds up (a safety limit, far above a normal period). */
const MAX_ROWS = 50_000;
const MAX_REPORTS = 300;

const TABLES = [
  `CREATE TABLE IF NOT EXISTS plays (id INTEGER PRIMARY KEY, at INTEGER NOT NULL, game TEXT NOT NULL, outcome TEXT NOT NULL,
    seconds INTEGER NOT NULL, rounds INTEGER NOT NULL, players INTEGER NOT NULL, language TEXT NOT NULL, options TEXT NOT NULL)`,
  'CREATE INDEX IF NOT EXISTS plays_at ON plays (at)',
  'CREATE TABLE IF NOT EXISTS parties (id INTEGER PRIMARY KEY, at INTEGER NOT NULL, minutes REAL NOT NULL, players INTEGER NOT NULL, games INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS parties_at ON parties (at)',
  'CREATE TABLE IF NOT EXISTS daily (day TEXT NOT NULL, key TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, key))',
  `CREATE TABLE IF NOT EXISTS reports (game TEXT NOT NULL, language TEXT NOT NULL, item TEXT NOT NULL, text TEXT NOT NULL, answer TEXT NOT NULL,
    reasons TEXT NOT NULL, count INTEGER NOT NULL, first_at INTEGER NOT NULL, last_at INTEGER NOT NULL, status TEXT NOT NULL,
    PRIMARY KEY (game, language, item))`,
  'CREATE TABLE IF NOT EXISTS facts (key TEXT PRIMARY KEY, value INTEGER NOT NULL)',
];

const add = (map: Record<string, number>, key: string | number, n = 1) => (map[key] = (map[key] ?? 0) + n);

export class Dashboard {
  private readonly sql: Sql;

  constructor(sql: Sql, now: number) {
    this.sql = sql;
    for (const table of TABLES) sql.exec(table);
    sql.exec("INSERT OR IGNORE INTO facts (key, value) VALUES ('since', ?)", now);
  }

  /** One event from a room (see StatsEvent). What it does not keep, it ignores. */
  record(event: unknown, now: number) {
    if (!Array.isArray(event)) return;
    const [kind, arg] = event as [string, unknown];
    if (kind === 'gamePlayed') return this.play(arg as PlayRecord, now);
    if (kind === 'report') return this.report(arg as ReportRecord, now);
    if (kind === 'roomClosed') {
      const { minutes, maxPlayers, games } = arg as RoomSummary;
      // Counted on the day it began. A TV that nobody joined is no party.
      if (maxPlayers > 0) this.sql.exec('INSERT INTO parties (at, minutes, players, games) VALUES (?, ?, ?, ?)', Math.round(now - minutes * 60_000), minutes, maxPlayers, games.length);
      return;
    }
    if (kind === 'joinReport') {
      const { ok, error } = arg as { ok: boolean; error?: string };
      this.daily(ok ? 'joined' : 'gaveUp', now);
      if (error) this.daily(`problem:${error}`, now);
      return;
    }
    if (kind === 'reconnected') this.daily('back', now);
    if (kind === 'lostAfterDrop') this.daily('lost', now);
  }

  private daily(key: string, now: number) {
    this.sql.exec('INSERT INTO daily (day, key, n) VALUES (?, ?, 1) ON CONFLICT (day, key) DO UPDATE SET n = n + 1', dayOf(now), key);
  }

  private play(p: PlayRecord, now: number) {
    this.sql.exec(
      'INSERT INTO plays (at, game, outcome, seconds, rounds, players, language, options) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      now, p.game, p.outcome, Math.round(p.seconds), p.rounds, p.players, p.language, JSON.stringify(p.options),
    );
  }

  private report(r: ReportRecord, now: number) {
    const [old] = this.sql.exec('SELECT reasons FROM reports WHERE game = ? AND language = ? AND item = ?', r.game, r.language, r.item).toArray();
    const reasons = old ? (JSON.parse(String(old.reasons)) as Record<string, number>) : {};
    add(reasons, r.reason);
    // Reported again after it was marked as done: open again.
    this.sql.exec(
      `INSERT INTO reports (game, language, item, text, answer, reasons, count, first_at, last_at, status) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 1, ?7, ?7, 'open')
       ON CONFLICT (game, language, item) DO UPDATE SET text = ?4, answer = ?5, reasons = ?6, count = count + 1, last_at = ?7, status = 'open'`,
      r.game, r.language, r.item, r.text, r.answer ?? '', JSON.stringify(reasons), now,
    );
  }

  /** The owner looked at a report (or opens it again). False: there is no such report. */
  mark(game: string, language: string, item: string, status: QuestionReport['status']): boolean {
    return this.sql.exec('UPDATE reports SET status = ? WHERE game = ? AND language = ? AND item = ? RETURNING item', status, game, language, item).toArray().length > 0;
  }

  /** Everything the page shows. `old`: the plain counts since the beginning, used when `days` is 0. */
  data(days: number, now: number, old: StatsSnapshot): Omit<DashboardData, 'accounts' | 'players' | 'controls' | 'live'> {
    // From midnight in Jordan, today included.
    const start = days > 0 ? Date.parse(dayOf(now)) - JORDAN - (days - 1) * DAY : 0;
    const plays = this.sql.exec('SELECT * FROM plays WHERE at >= ? ORDER BY at DESC LIMIT ?', start, MAX_ROWS).toArray() as unknown as (Omit<PlayRecord, 'options'> & { at: number; options: string })[];
    const parties = this.sql.exec('SELECT * FROM parties WHERE at >= ? ORDER BY at DESC LIMIT ?', start, MAX_ROWS).toArray() as unknown as { at: number; minutes: number; players: number; games: number }[];
    const reports = this.reports();
    const hours = Array<number>(24).fill(0);
    const weekdays = Array<number>(7).fill(0);
    const games = new Map<string, GameStats & { all: { seconds: number[]; rounds: number[]; players: number[] } }>();
    const game = (id: string) => {
      let g = games.get(id);
      if (!g) {
        g = {
          id, started: 0, finished: 0, stopped: 0, crashed: 0, rounds: 0, seconds: 0, medianSeconds: null, medianRounds: null, medianPlayers: null,
          lastAt: null, languages: {}, sizes: {}, options: {}, perDay: {}, openReports: 0, all: { seconds: [], rounds: [], players: [] },
        };
        games.set(id, g);
      }
      return g;
    };
    for (const p of plays) {
      const g = game(p.game);
      g.started++;
      g[p.outcome]++;
      g.rounds += p.rounds;
      g.seconds += p.seconds;
      // How long a game usually takes: only from games played to the end.
      if (p.outcome === 'finished') {
        g.all.seconds.push(p.seconds);
        g.all.rounds.push(p.rounds);
      }
      g.all.players.push(p.players);
      g.lastAt = Math.max(g.lastAt ?? 0, p.at);
      add(g.languages, p.language);
      add(g.sizes, p.players);
      add(g.perDay, dayOf(p.at));
      for (const [option, choice] of Object.entries(JSON.parse(p.options) as Record<string, string>)) add((g.options[option] ??= {}), choice);
      hours[local(p.at).getUTCHours()]!++;
      weekdays[local(p.at).getUTCDay()]!++;
    }
    // Since the beginning: how often each game was played is known from before the details were kept.
    if (days === 0) for (const [id, counts] of Object.entries(old.games) as [string, GameCounts][]) Object.assign(game(id), counts);
    for (const r of reports) if (r.status === 'open') game(r.game).openReports++;

    const daily: Record<string, number> = {};
    for (const row of this.sql.exec('SELECT key, SUM(n) AS n FROM daily WHERE day >= ? GROUP BY key', days > 0 ? dayOf(start) : '').toArray()) daily[String(row.key)] = Number(row.n);
    const problems = Object.fromEntries(Object.entries(daily).filter(([key]) => key.startsWith('problem:')).map(([key, n]) => [key.slice(8), n]));

    const partyDays: Record<string, number> = {};
    const partySizes: Record<string, number> = {};
    for (const p of parties) {
      add(partyDays, dayOf(p.at));
      add(partySizes, p.players);
    }
    const [since] = this.sql.exec("SELECT value FROM facts WHERE key = 'since'").toArray();
    return {
      now,
      days,
      since: Date.parse(old.since),
      detailsSince: Number(since!.value),
      today: dayOf(now),
      parties: {
        count: days === 0 ? Math.max(old.rooms.withPlayers, parties.length) : parties.length,
        medianPlayers: days === 0 ? old.rooms.medianPlayers : median(parties.map((p) => p.players)),
        medianMinutes: days === 0 ? old.rooms.medianMinutes : median(parties.map((p) => p.minutes)),
        medianGames: median(parties.map((p) => p.games)),
        perDay: partyDays,
        sizes: partySizes,
      },
      games: [...games.values()]
        .map(({ all, ...g }) => ({ ...g, medianSeconds: median(all.seconds), medianRounds: median(all.rounds), medianPlayers: median(all.players) }))
        .sort((a, b) => b.started - a.started),
      hours,
      weekdays,
      joins:
        days === 0
          ? { joined: old.joins.joined, gaveUp: old.joins.gaveUp, medianSeconds: old.joins.medianSeconds, problems: old.joins.problems }
          : { joined: daily.joined ?? 0, gaveUp: daily.gaveUp ?? 0, medianSeconds: null, problems },
      reconnect: days === 0 ? { back: old.reconnect.back, lost: old.reconnect.lost } : { back: daily.back ?? 0, lost: daily.lost ?? 0 },
      reports,
    };
  }

  /** The reported questions: the open ones first, then the most reported. */
  private reports(): QuestionReport[] {
    return this.sql
      .exec("SELECT * FROM reports ORDER BY status = 'done', count DESC, last_at DESC LIMIT ?", MAX_REPORTS)
      .toArray()
      .map((r) => ({
        game: String(r.game), language: String(r.language), item: String(r.item), text: String(r.text), answer: String(r.answer),
        count: Number(r.count), firstAt: Number(r.first_at), lastAt: Number(r.last_at), status: r.status === 'done' ? 'done' : 'open',
        reasons: Object.fromEntries(Object.entries(JSON.parse(String(r.reasons)) as Record<string, number>).filter(([reason]) => isReportReason(reason))),
      }));
  }
}

/** The periods the page offers; anything else is "since the beginning". */
export const periodOf = (asked: string | null) => ([7, 30, 90].includes(Number(asked)) ? Number(asked) : 0);
