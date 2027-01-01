// The owner's dashboard: what rooms report, what is kept, and who may see it.
/// <reference types="node" />
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { PlayStats, type PlayRecord, type ReportRecord } from '@hush/shared';
import { emailFingerprint, ownerCheck, type AccountDb, type AccountDeps, type AccountStatement } from './accounts.ts';
import { playCarelessly } from './careless.ts';
import { Dashboard, dayOf, periodOf, type Sql } from './dashboard.ts';
import { flush, setup } from './fakes.ts';
import { EDGE_GAMES } from './games.ts';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Saturday 26 December 2026, 21:30 in Jordan. */
const NOW = Date.parse('2026-12-26T18:30:00Z');

function memory(): Sql {
  const db = new DatabaseSync(':memory:');
  return {
    exec: (sql, ...values) => {
      const rows = db.prepare(sql).all(...values) as Record<string, unknown>[]; // at once, like Cloudflare's
      return { toArray: () => rows };
    },
  };
}
const played = (more: Partial<PlayRecord> = {}): ['gamePlayed', PlayRecord] => [
  'gamePlayed',
  { game: 'quick-quiz', outcome: 'finished', seconds: 300, rounds: 10, players: 4, language: 'ar', options: { questions: '10' }, ...more },
];
const reported = (more: Partial<ReportRecord> = {}): ['report', ReportRecord] => [
  'report',
  { game: 'quick-quiz', language: 'ar', item: 'ar-aw-01', text: 'ما عاصمة الأردن؟', answer: 'عمّان', reason: 'answer', ...more },
];
const none = new PlayStats(new Date(NOW - 30 * DAY)).snapshot();

describe('the dashboard numbers', () => {
  it('adds up every game, by game and by day', () => {
    const d = new Dashboard(memory(), NOW - 20 * DAY);
    d.record(played(), NOW);
    d.record(played({ seconds: 500, rounds: 15, players: 6, language: 'en', options: { questions: '15' } }), NOW - DAY);
    d.record(played({ outcome: 'stopped', seconds: 20, rounds: 1 }), NOW - DAY);
    d.record(played({ game: 'jakaroo', rounds: 80, seconds: 2000 }), NOW - 10 * DAY);
    d.record(['roomClosed', { minutes: 60, maxPlayers: 5, games: ['quick-quiz', 'quick-quiz'] }], NOW);
    d.record(['roomClosed', { minutes: 2, maxPlayers: 0, games: [] }], NOW); // a TV nobody joined
    const week = d.data(7, NOW, none);
    expect(week.games).toHaveLength(1);
    expect(week.games[0]).toMatchObject({
      id: 'quick-quiz', started: 3, finished: 2, stopped: 1, crashed: 0, rounds: 26, seconds: 820, medianSeconds: 400, medianPlayers: 4, lastAt: NOW,
      languages: { ar: 2, en: 1 }, sizes: { 4: 2, 6: 1 }, options: { questions: { 10: 2, 15: 1 } }, perDay: { '2026-12-26': 1, '2026-12-25': 2 },
    });
    expect(week.hours[21]).toBe(3); // Jordan time
    expect(week.weekdays[6]).toBe(1);
    expect(week.parties).toMatchObject({ count: 1, medianPlayers: 5, medianMinutes: 60, medianGames: 2, perDay: { '2026-12-26': 1 } });
    expect(d.data(30, NOW, none).games.map((g) => g.id)).toEqual(['quick-quiz', 'jakaroo']);
  });

  it('a day begins at midnight in Jordan', () => {
    expect(dayOf(Date.parse('2026-12-26T20:59:00Z'))).toBe('2026-12-26');
    expect(dayOf(Date.parse('2026-12-26T21:00:00Z'))).toBe('2026-12-27');
    const d = new Dashboard(memory(), NOW);
    d.record(played(), Date.parse('2026-12-19T21:00:00Z')); // the 20th, 00:00: the first of 7 days
    d.record(played(), Date.parse('2026-12-19T20:59:00Z'));
    expect(d.data(7, NOW, none).games[0]!.started).toBe(1);
  });

  it('all time also knows the games from before the details were kept', () => {
    const old = new PlayStats(new Date(NOW - 9 * DAY));
    for (let i = 0; i < 41; i++) old.gameStarted('quick-quiz');
    for (let i = 0; i < 26; i++) old.gameFinished('quick-quiz');
    const d = new Dashboard(memory(), NOW - DAY);
    d.record(played(), NOW);
    const all = d.data(0, NOW, old.snapshot());
    expect(all.games[0]).toMatchObject({ started: 41, finished: 26, rounds: 10 });
    expect([all.since, all.detailsSince]).toEqual([NOW - 9 * DAY, NOW - DAY]);
  });

  it('joining and reconnecting, per period', () => {
    const d = new Dashboard(memory(), NOW);
    d.record(['joinReport', { ok: true, tries: 1 }], NOW);
    d.record(['joinReport', { ok: false, tries: 2, error: 'ROOM_NOT_FOUND' }], NOW);
    d.record(['reconnected'], NOW - 8 * DAY);
    d.record(['reconnected'], NOW);
    d.record(['lostAfterDrop'], NOW);
    d.record('nonsense', NOW);
    const week = d.data(7, NOW, none);
    expect(week.joins).toMatchObject({ joined: 1, gaveUp: 1, problems: { ROOM_NOT_FOUND: 1 } });
    expect(week.reconnect).toEqual({ back: 1, lost: 1 });
  });

  it('only offers its own periods', () => {
    expect([periodOf('7'), periodOf('90'), periodOf('12'), periodOf('x'), periodOf(null)]).toEqual([7, 90, 0, 0, 0]);
  });
});

describe('reported questions', () => {
  it('the same question is one entry; done, and open again when it is reported again', () => {
    const d = new Dashboard(memory(), NOW);
    d.record(reported(), NOW - HOUR);
    d.record(reported({ reason: 'spelling' }), NOW);
    d.record(reported({ item: 'ar-aw-02' }), NOW);
    const [first, second] = d.data(7, NOW, none).reports;
    expect(first).toMatchObject({ item: 'ar-aw-01', answer: 'عمّان', count: 2, reasons: { answer: 1, spelling: 1 }, firstAt: NOW - HOUR, lastAt: NOW, status: 'open' });
    expect(second!.count).toBe(1);
    expect(d.data(7, NOW, none).games[0]).toMatchObject({ id: 'quick-quiz', started: 0, openReports: 2 });
    expect(d.mark('quick-quiz', 'ar', 'ar-aw-01', 'done')).toBe(true);
    expect(d.mark('quick-quiz', 'ar', 'nope', 'done')).toBe(false);
    expect(d.data(7, NOW, none).reports.map((r) => [r.item, r.status])).toEqual([['ar-aw-02', 'open'], ['ar-aw-01', 'done']]);
    d.record(reported(), NOW);
    expect(d.data(7, NOW, none).reports[0]).toMatchObject({ item: 'ar-aw-01', count: 3, status: 'open' });
  });

  it('from a phone: the server adds the question; once per player and question; the one before too', async () => {
    const room = setup(EDGE_GAMES);
    const ali = room.connect({ role: 'player', name: 'Ali' });
    const sara = room.connect({ role: 'player', name: 'Sara' });
    const reports = () => room.events.filter((e) => e[0] === 'report').map((e) => e[1] as ReportRecord);
    room.say(ali, { type: 'start', gameId: 'quick-quiz' });
    await flush();
    room.say(sara, { type: 'report', reason: 'answer', back: 0 });
    expect(reports()).toEqual([]); // the rules are on screen: no question yet
    expect(sara.state().game!.reportable).toBe(0);
    await room.wait(2000);
    room.say(ali, { type: 'input', data: { next: true } });
    await flush();
    const first = (room.tv.state().game!.view as { question: string }).question;
    expect(sara.state().game!.reportable).toBe(1);
    for (const reason of ['answer', 'answer', 'spelling']) room.say(sara, { type: 'report', reason, back: 0 });
    room.say(ali, { type: 'report', reason: 'made up', back: 0 });
    room.say(ali, { type: 'report', reason: 'unclear', back: 1 }); // there is no earlier one
    room.say(room.tv, { type: 'report', reason: 'answer', back: 0 });
    expect(reports()).toHaveLength(1);
    expect(reports()[0]).toMatchObject({ game: 'quick-quiz', language: 'en', text: first, reason: 'answer' });
    expect(reports()[0]!.answer).toBeTruthy();
    // On to the second question.
    while ((room.tv.state().game!.view as { number: number; stage: string }).number === 1) await room.wait(5000);
    room.say(ali, { type: 'report', reason: 'unclear', back: 1 });
    expect(reports()[1]!.text).toBe(first);
    // Nothing secret reaches the phones.
    expect(JSON.stringify(sara.state().game)).not.toContain(reports()[0]!.item);
  });
});

describe('games tell the statistics about themselves', () => {
  it.each([...EDGE_GAMES])('%s counts its rounds, and its questions when they can be reported', (_id, rules) => {
    let [rounds, items] = [0, 0];
    for (let seed = 1; seed <= 12; seed++) {
      const t = playCarelessly(rules, seed, () => {});
      rounds += t.rounds;
      items += t.items.length;
      for (const item of t.items) expect(item.id && item.text).toBeTruthy();
    }
    expect(rounds).toBeGreaterThan(0);
    expect(items > 0).toBe(rules.info.reports !== undefined);
  });

  it('a finished and a stopped game, with their time, rounds, players and settings', async () => {
    const room = setup(EDGE_GAMES);
    const ali = room.connect({ role: 'player', name: 'Ali' });
    room.connect({ role: 'player', name: 'Sara' });
    const games = () => room.events.filter((e) => e[0] === 'gamePlayed').map((e) => e[1] as PlayRecord);
    room.say(ali, { type: 'start', gameId: 'stopwatch' });
    await room.wait(60_000); // everyone reads the rules: not play time
    room.say(ali, { type: 'input', data: { next: true } });
    while (room.tv.state().phase === 'playing') await room.wait(5000);
    expect(games()).toHaveLength(1);
    expect(games()[0]).toMatchObject({ game: 'stopwatch', outcome: 'finished', players: 2, language: 'en' });
    expect(games()[0]!.rounds).toBeGreaterThan(1);
    expect(games()[0]!.seconds).toBeGreaterThan(10);
    room.say(ali, { type: 'start', gameId: 'quick-quiz' });
    await flush();
    room.say(ali, { type: 'lobby' });
    expect(games()[1]).toMatchObject({ game: 'quick-quiz', outcome: 'stopped', rounds: 0, seconds: 0 });
    expect(games()[1]!.options.category).toBeTruthy();
    expect(JSON.stringify(room.events)).not.toMatch(/Ali|Sara|ABCD/);
  });

  it('a restart in the middle does not lose the rounds', async () => {
    const before = setup(EDGE_GAMES);
    const ali = before.connect({ role: 'player', name: 'Ali' });
    before.say(ali, { type: 'start', gameId: 'quick-quiz' });
    await before.wait(2000);
    before.say(ali, { type: 'input', data: { next: true } });
    await before.wait(70_000);
    const after = setup(EDGE_GAMES, before.saves.at(-1), before.savedGameNow());
    after.connect({ role: 'rejoin', ticket: before.tv.ticket() });
    const back = after.connect({ role: 'rejoin', ticket: ali.ticket() });
    await flush();
    expect(back.state().game!.reportable).toBe(2);
    after.say(back, { type: 'lobby' });
    const record = after.events.find((e) => e[0] === 'gamePlayed')![1] as PlayRecord;
    expect(record.rounds).toBeGreaterThanOrEqual(2);
  });
});

describe('who may open it', () => {
  it('only the account with the owner address', async () => {
    const sqlite = new DatabaseSync(':memory:');
    const statement = (sql: string, values: unknown[] = []): AccountStatement => ({
      bind: (...v) => statement(sql, v),
      first: async <T>() => (sqlite.prepare(sql).get(...(values as string[])) as T | undefined) ?? null,
      all: async <T>() => ({ results: sqlite.prepare(sql).all(...(values as string[])) as T[] }),
    run: async () => sqlite.prepare(sql).run(...(values as string[])),
    });
    const db: AccountDb = { prepare: (sql) => statement(sql), batch: async (all) => { for (const s of all) await s.run(); } };
    const deps: AccountDeps = { db, now: () => NOW, sendCode: null, google: null, pages: 'https://hushparty.app' };
    const visit = (token?: string) => new Request('https://hushparty.app/auth/admin', { headers: token ? { Cookie: `__Host-hush=${token}` } : {} });
    const owners = `${await emailFingerprint('Owner@Example.com')} abc`;
    expect(await ownerCheck(visit(), deps, owners)).toBe('SIGN_IN');
    expect(await ownerCheck(visit('unknown'), deps, owners)).toBe('SIGN_IN');
    for (const who of ['owner', 'other']) {
      const hash = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(who))).toString('hex');
      sqlite.prepare('INSERT INTO accounts (id, email, created_at, seen_at) VALUES (?, ?, 0, 0)').run(who, `${who}@example.com`);
      sqlite.prepare('INSERT INTO sessions (token_hash, account_id, renewed_at, expires_at) VALUES (?, ?, 0, ?)').run(hash, who, NOW + DAY);
    }
    expect(await ownerCheck(visit('owner'), deps, owners)).toBe('ok');
    expect(await ownerCheck(visit('other'), deps, owners)).toBe('NOT_OWNER');
    expect(await ownerCheck(visit('owner'), deps, '')).toBe('NOT_OWNER'); // nobody is named: nobody gets in
  });
});
