// A running game that survives a restart of its room (Cloudflare restarts rooms after every published version, and
// now and then by itself: on 2026-12-24 that ended a game in the middle of a party).
// Everything that reaches the game is written down with its time: timers, moves, who is here, pauses. After a restart
// the same game is played again from those notes, in an instant, and goes on from there.
import { GameSession, type ContentItem, type GameEndResult, type GameOptions, type GamePlayer, type GameRules } from '@hush/sdk/game';
import type { PhaseInfo } from '@hush/shared';
import type { RoomClock } from './room.ts';

type Entry =
  /** A timer went off. */
  | ['t', number, number]
  /** A move. */
  | ['i', number, string, unknown]
  /** Who is in the room now, and the leader. */
  | ['s', number, GamePlayer[], string]
  /** Someone left for good. */
  | ['l', number, string]
  /** Pause on or off. */
  | ['p', number, boolean];

export type GameLog = Entry[];

/** How the game began. Plain data. */
export interface GameHead {
  gameId: string;
  options: GameOptions;
  /** The room's notebook for this game as it was when the game started. */
  memory: Record<string, unknown>;
  seed: number;
  /** The fingerprint of the game's code (scripts/game-versions.mjs): other code could play the notes differently, so
      they are only used by the same code. An update that leaves this game alone does not end it. */
  version: string;
}

export interface SavedGame {
  head: GameHead;
  log: GameLog;
}

/** Notes are kept in pieces, so a small change does not write the whole game again. */
export const PIECE = 100;
/** A game with more notes than this (Goal Rush: 30 timers a second) is not kept. */
export const MAX_NOTES = 6000;
const WRITE_MS = 400;

export interface GameRunOutput {
  players(): GamePlayer[];
  leaderId(): string;
  onPhase(phase: PhaseInfo): void;
  onView(view: unknown): void;
  onPrivateView(playerId: string, view: unknown): void;
  onScore(playerId: string, total: number): void;
  /** `at`: when it began (also right while the notes are played again). */
  onRound(at: number): void;
  onItem(item: ContentItem): void;
  onEnd(result: GameEndResult): void;
  onCrash(error: unknown): void;
  /** Keep these notes (piece number n), or null: forget the game. */
  keep(piece: { n: number; notes: GameLog } | null): void;
}

/** The same numbers again for the same seed. */
function seeded(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class GameRun {
  private readonly session: GameSession;
  private readonly clock: RoomClock;
  private readonly out: GameRunOutput;
  private readonly timers = new Map<number, { at: number; fn: () => void; cancel: (() => void) | null }>();
  private lastTimer = 0;
  private log: GameLog = [];
  private keeping = true;
  private lastSeats = '';
  private cancelWrite: (() => void) | null = null;
  private written = 0;
  /** While playing the notes again: the time and the people of the note. Null = live. */
  private past: { now: number; players: GamePlayer[]; leaderId: string } | null = null;

  constructor(rules: GameRules, head: GameHead, clock: RoomClock, out: GameRunOutput, memory: Record<string, unknown>) {
    this.clock = clock;
    this.out = out;
    this.session = new GameSession(
      rules,
      {
        now: () => this.past?.now ?? clock.now(),
        random: seeded(head.seed),
        setTimer: (ms, fn) => this.setTimer(ms, fn),
        players: () => this.past?.players ?? out.players(),
        leaderId: () => this.past?.leaderId ?? out.leaderId(),
        onPhase: (phase) => out.onPhase(phase),
        onView: (view) => out.onView(view),
        onPrivateView: (id, view) => out.onPrivateView(id, view),
        onScore: (id, total) => out.onScore(id, total),
        onRound: () => out.onRound(this.past?.now ?? clock.now()),
        onItem: (item) => out.onItem(item),
        onEnd: (result) => {
          this.forget();
          out.onEnd(result);
        },
        onCrash: (error) => {
          this.forget();
          out.onCrash(error);
        },
      },
      head.options,
      memory,
    );
  }

  start() {
    this.noteSeats();
    this.session.start();
  }

  /** Plays the notes again. The game is paused afterwards (`resume` when everyone is back). False: it did not work. */
  replay(log: GameLog): boolean {
    const first = log[0];
    if (first?.[0] !== 's') return false;
    this.past = { now: first[1], players: first[2], leaderId: first[3] };
    this.session.start();
    for (const note of log.slice(1)) {
      if (!this.session.isRunning) return false;
      this.past.now = note[1];
      if (note[0] === 's') Object.assign(this.past, { players: note[2], leaderId: note[3] });
      else if (note[0] === 'i') this.session.input(note[2], note[3]);
      else if (note[0] === 'l') this.session.playerLeft(note[2]);
      else if (note[0] === 'p') note[2] ? this.session.pause() : this.session.resume();
      else {
        const timer = this.timers.get(note[2]);
        if (!timer) return false; // not the same game: don't guess
        this.timers.delete(note[2]);
        timer.fn();
      }
    }
    if (!this.session.isRunning) return false;
    const wasPaused = this.session.isPaused;
    this.session.pause();
    const stopped = this.past.now;
    this.log = [...log];
    this.lastSeats = JSON.stringify([this.past.players, this.past.leaderId]);
    this.past = null;
    this.written = Math.floor(this.log.length / PIECE);
    if (!wasPaused) this.log.push(['p', stopped, true]);
    for (const [id, timer] of this.timers) timer.cancel = this.clock.setTimer(Math.max(0, timer.at - stopped), () => this.fire(id));
    this.writeSoon();
    return true;
  }

  input(playerId: string, data: unknown) {
    if (!this.session.isRunning || this.session.isPaused) return;
    this.note(['i', this.clock.now(), playerId, data]);
    this.session.input(playerId, data);
  }

  playerLeft(playerId: string) {
    if (this.session.isRunning) this.note(['l', this.clock.now(), playerId]);
    this.session.playerLeft(playerId);
  }

  pause(): boolean {
    if (!this.session.pause()) return false;
    this.note(['p', this.clock.now(), true]);
    return true;
  }

  resume(): boolean {
    if (!this.session.isPaused) return false;
    this.note(['p', this.clock.now(), false]);
    return this.session.resume();
  }

  privateViewOf(playerId: string): unknown {
    return this.session.privateViewOf(playerId);
  }

  stop() {
    this.session.stop();
    this.forget();
  }

  private setTimer(ms: number, fn: () => void): () => void {
    const id = ++this.lastTimer;
    const live = this.past === null;
    this.timers.set(id, {
      at: (this.past?.now ?? this.clock.now()) + ms,
      fn,
      cancel: live ? this.clock.setTimer(ms, () => this.fire(id)) : null,
    });
    return () => {
      this.timers.get(id)?.cancel?.();
      this.timers.delete(id);
    };
  }

  private fire(id: number) {
    const timer = this.timers.get(id);
    if (!timer) return;
    this.timers.delete(id);
    this.note(['t', this.clock.now(), id]);
    timer.fn();
  }

  // ---------- Notes ----------

  private noteSeats() {
    const players = this.out.players();
    const leaderId = this.out.leaderId();
    const text = JSON.stringify([players, leaderId]);
    if (text === this.lastSeats) return;
    this.lastSeats = text;
    this.log.push(['s', this.clock.now(), players, leaderId]);
  }

  private note(entry: Entry) {
    if (!this.keeping) return;
    this.noteSeats();
    this.log.push(entry);
    if (this.log.length > MAX_NOTES) return this.forget();
    this.writeSoon();
  }

  private writeSoon() {
    this.cancelWrite ??= this.clock.setTimer(WRITE_MS, () => {
      this.cancelWrite = null;
      if (!this.keeping) return;
      // From the piece that was not full last time.
      for (; ; this.written++) {
        this.out.keep({ n: this.written, notes: this.log.slice(this.written * PIECE, (this.written + 1) * PIECE) });
        if ((this.written + 1) * PIECE >= this.log.length) break;
      }
    });
  }

  private forget() {
    if (!this.keeping) return;
    this.keeping = false;
    this.cancelWrite?.();
    this.cancelWrite = null;
    this.log = [];
    this.out.keep(null);
  }
}
