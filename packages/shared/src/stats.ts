// Play statistics: counts only, never names or anything personal. They measure the Phase 1 goals:
// join success above 95%, median join time under 20 s, reconnect above 90%.
// The server keeps one PlayStats; phones send a JoinReport after they join (or give up).

import type { PlayRecord, ReportRecord } from './dashboard.ts';

/** What a phone tells the server about joining (once per page visit). */
export interface JoinReport {
  /** true: the phone got into a room. false: it tried and gave up (closed the page). */
  ok: boolean;
  /** From opening the page to being in the room (ok only), in milliseconds. */
  ms?: number;
  /** How many times the player pressed Join. */
  tries: number;
  /** The last problem shown (e.g. ROOM_NOT_FOUND), if any. */
  error?: string;
}

/** Checks a report sent over the internet: anything odd is dropped. */
export function parseJoinReport(raw: unknown): JoinReport | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.ok !== 'boolean') return null;
  const tries = typeof r.tries === 'number' && Number.isFinite(r.tries) ? Math.round(r.tries) : 1;
  if (tries < 0 || tries > 100) return null;
  const report: JoinReport = { ok: r.ok, tries };
  if (r.ok && typeof r.ms === 'number' && Number.isFinite(r.ms) && r.ms >= 0 && r.ms < 3_600_000) report.ms = Math.round(r.ms);
  if (typeof r.error === 'string' && /^[A-Z_]{1,40}$/.test(r.error)) report.error = r.error;
  return report;
}

/** One room's story, when it closes. */
export interface RoomSummary {
  /** How long the room was open, in minutes. */
  minutes: number;
  /** The most players in it at once. */
  maxPlayers: number;
  /** Games started in it, by game id. */
  games: string[];
}

export interface GameCounts {
  started: number;
  /** Played to the end (results shown). */
  finished: number;
  /** The leader stopped it before the end. */
  stopped: number;
  crashed: number;
}

export interface StatsSnapshot {
  since: string;
  rooms: { opened: number; closed: number; withPlayers: number; medianPlayers: number | null; medianMinutes: number | null };
  games: Record<string, GameCounts>;
  joins: {
    /** Phones that got in / gave up (from the phones' reports). */
    joined: number;
    gaveUp: number;
    /** joined / (joined + gaveUp), in percent. Goal: above 95. */
    successPercent: number | null;
    /** Median seconds from opening the page to being in the room. Goal: under 20. */
    medianSeconds: number | null;
    /** Phones that needed more than one try. */
    retried: number;
    /** Problems phones saw, by reason. */
    problems: Record<string, number>;
    /** The server's own count: joins it accepted / refused (by reason). */
    accepted: number;
    refused: Record<string, number>;
  };
  reconnect: {
    /** Phones that lost connection mid-party. */
    drops: number;
    back: number;
    lost: number;
    /** back / (back + lost), in percent. Goal: above 90. */
    percent: number | null;
  };
}

/**
 * One thing that happened, as a room reports it (Cloudflare: rooms send these to the statistics object).
 * Checked by PlayStats.apply, so a bad one is ignored.
 */
export type StatsEvent =
  | ['roomOpened']
  | ['roomClosed', RoomSummary]
  | ['gameStarted' | 'gameFinished' | 'gameStopped' | 'gameCrashed', string]
  /** For the owner's dashboard only (apps/edge/src/dashboard.ts): a game with its details, and a reported question. */
  | ['gamePlayed', PlayRecord]
  | ['report', ReportRecord]
  | ['joinAccepted']
  | ['joinRefused', string]
  | ['joinReport', JoinReport]
  | ['dropped']
  | ['reconnected']
  | ['lostAfterDrop'];

/** Everything PlayStats counts, as plain data (to save it and load it again). */
export interface PlayStatsData {
  since: string;
  roomsOpened: number;
  roomsClosed: number;
  roomsWithPlayers: number;
  roomPlayers: number[];
  roomMinutes: number[];
  games: Record<string, GameCounts>;
  joined: number;
  gaveUp: number;
  retried: number;
  joinMs: number[];
  problems: Record<string, number>;
  accepted: number;
  refused: Record<string, number>;
  drops: number;
  back: number;
  lost: number;
}

const MAX_SAMPLES = 2000;

export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

const percent = (part: number, whole: number) => (whole === 0 ? null : Math.round((part / whole) * 1000) / 10);
const bump = (map: Record<string, number>, key: string) => (map[key] = (map[key] ?? 0) + 1);
const push = (list: number[], value: number) => {
  list.push(value);
  if (list.length > MAX_SAMPLES) list.shift();
};

export class PlayStats {
  private since: Date;
  private roomsOpened = 0;
  private roomsClosed = 0;
  private roomsWithPlayers = 0;
  private roomPlayers: number[] = [];
  private roomMinutes: number[] = [];
  private games: Record<string, GameCounts> = {};
  private joined = 0;
  private gaveUp = 0;
  private retried = 0;
  private joinMs: number[] = [];
  private problems: Record<string, number> = {};
  private accepted = 0;
  private refused: Record<string, number> = {};
  private drops = 0;
  private back = 0;
  private lost = 0;

  constructor(now = new Date()) {
    this.since = now;
  }

  roomOpened() {
    this.roomsOpened++;
  }

  roomClosed(room: RoomSummary) {
    this.roomsClosed++;
    if (room.maxPlayers === 0) return;
    this.roomsWithPlayers++;
    push(this.roomPlayers, room.maxPlayers);
    push(this.roomMinutes, room.minutes);
  }

  private game(id: string): GameCounts {
    return (this.games[id] ??= { started: 0, finished: 0, stopped: 0, crashed: 0 });
  }
  gameStarted(id: string) {
    this.game(id).started++;
  }
  gameFinished(id: string) {
    this.game(id).finished++;
  }
  gameStopped(id: string) {
    this.game(id).stopped++;
  }
  gameCrashed(id: string) {
    this.game(id).crashed++;
  }

  joinAccepted() {
    this.accepted++;
  }
  joinRefused(reason: string) {
    bump(this.refused, reason);
  }

  joinReport(report: JoinReport) {
    if (report.ok) {
      this.joined++;
      if (report.ms !== undefined) push(this.joinMs, report.ms);
    } else this.gaveUp++;
    if (report.tries > 1) this.retried++;
    if (report.error) bump(this.problems, report.error);
  }

  dropped() {
    this.drops++;
  }
  reconnected() {
    this.back++;
  }
  lostAfterDrop() {
    this.lost++;
  }

  /** Applies one reported event. Anything malformed is ignored (it came over the network). */
  apply(event: unknown) {
    if (!Array.isArray(event)) return;
    const [kind, arg] = event as [unknown, unknown];
    const id = typeof arg === 'string' && /^[a-zA-Z0-9_-]{1,40}$/.test(arg) ? arg : null;
    switch (kind) {
      case 'roomOpened':
        return this.roomOpened();
      case 'roomClosed': {
        const r = arg as Partial<RoomSummary> | null;
        if (!r || typeof r.minutes !== 'number' || typeof r.maxPlayers !== 'number' || !Array.isArray(r.games)) return;
        if (!Number.isFinite(r.minutes) || r.minutes < 0 || r.maxPlayers < 0 || r.maxPlayers > 100) return;
        return this.roomClosed({ minutes: r.minutes, maxPlayers: Math.round(r.maxPlayers), games: r.games.filter((g): g is string => typeof g === 'string') });
      }
      case 'gameStarted':
        return id && this.gameStarted(id);
      case 'gameFinished':
        return id && this.gameFinished(id);
      case 'gameStopped':
        return id && this.gameStopped(id);
      case 'gameCrashed':
        return id && this.gameCrashed(id);
      case 'joinAccepted':
        return this.joinAccepted();
      case 'joinRefused':
        return id && this.joinRefused(id);
      case 'joinReport': {
        const report = parseJoinReport(arg);
        return report && this.joinReport(report);
      }
      case 'dropped':
        return this.dropped();
      case 'reconnected':
        return this.reconnected();
      case 'lostAfterDrop':
        return this.lostAfterDrop();
    }
  }

  toData(): PlayStatsData {
    return {
      since: this.since.toISOString(),
      roomsOpened: this.roomsOpened,
      roomsClosed: this.roomsClosed,
      roomsWithPlayers: this.roomsWithPlayers,
      roomPlayers: [...this.roomPlayers],
      roomMinutes: [...this.roomMinutes],
      games: Object.fromEntries(Object.entries(this.games).map(([id, g]) => [id, { ...g }])),
      joined: this.joined,
      gaveUp: this.gaveUp,
      retried: this.retried,
      joinMs: [...this.joinMs],
      problems: { ...this.problems },
      accepted: this.accepted,
      refused: { ...this.refused },
      drops: this.drops,
      back: this.back,
      lost: this.lost,
    };
  }

  static fromData(data: PlayStatsData): PlayStats {
    const stats = new PlayStats(new Date(data.since));
    const { since: _since, ...counts } = data;
    Object.assign(stats, counts);
    return stats;
  }

  snapshot(): StatsSnapshot {
    const ms = median(this.joinMs);
    return {
      since: this.since.toISOString(),
      rooms: {
        opened: this.roomsOpened,
        closed: this.roomsClosed,
        withPlayers: this.roomsWithPlayers,
        medianPlayers: median(this.roomPlayers),
        medianMinutes: median(this.roomMinutes),
      },
      games: Object.fromEntries(Object.entries(this.games).map(([id, g]) => [id, { ...g }])),
      joins: {
        joined: this.joined,
        gaveUp: this.gaveUp,
        successPercent: percent(this.joined, this.joined + this.gaveUp),
        medianSeconds: ms === null ? null : Math.round(ms / 100) / 10,
        retried: this.retried,
        problems: { ...this.problems },
        accepted: this.accepted,
        refused: { ...this.refused },
      },
      reconnect: { drops: this.drops, back: this.back, lost: this.lost, percent: percent(this.back, this.back + this.lost) },
    };
  }
}
