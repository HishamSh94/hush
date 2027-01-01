// The Game SDK: what every mini-game implements, and the engine that runs it.
//
// A game is three pieces in games/<id>/:
//   rules  (this interface)  runs on the server. The referee: phases, timers, inputs, points.
//   Tv     (a React screen)  what everyone sees on the big screen.
//   Phone  (a React screen)  what each player sees and taps.
//
// This file has no network or React code, so game rules can be tested quickly (see testing.ts).

import type { ContentEntry, PhaseInfo } from '@hush/shared';

/** One choice the leader makes before a game starts, e.g. the language or the category. */
export interface GameOption {
  /** e.g. "language" */
  id: string;
  /** Question on the leader's phone, e.g. "Which language?" */
  label: string;
  /** The question in Arabic (shown when the room is in Arabic). */
  labelAr?: string;
  /** The first choice is the default. */
  choices: readonly GameOptionChoice[];
  /** Only asked with this many players or fewer (with more, the game gets the default). */
  maxPlayers?: number;
  /** Only asked with this many players or more. */
  minPlayers?: number;
}

export interface GameOptionChoice {
  id: string;
  label: string;
  hint?: string;
  /**
   * Content names in another language, keyed by the choice id of the game's "language" option.
   * E.g. a category picked after "Arabic" shows { ar: { label: 'كرة القدم' } }.
   */
  byLanguage?: Readonly<Record<string, { label: string; hint?: string }>>;
}

/** The leader's choices, option id -> choice id. Always complete and valid when a game gets them. */
export type GameOptions = Readonly<Record<string, string>>;

/** Shown in the game picker. */
export interface GameInfo {
  /** Stable id, e.g. "tap-rush". */
  id: string;
  /** Name shown on the TV and phones. */
  name: string;
  /** One short line for the game picker. */
  tagline: string;
  /** Name and tagline when the room is in Arabic (the English ones are used if missing). */
  ar?: { name: string; tagline: string };
  minPlayers: number;
  maxPlayers: number;
  /**
   * Played in teams (teammates have the same points): the results name a winning team, not a tie.
   * A game with and without teams tells which from the last view it showed.
   */
  teams?: boolean | ((lastView: unknown) => boolean);
  /** Everyone is one team against the clock: the results show won or lost (the last view's `won`), no places or points. */
  together?: boolean;
  /** It asks questions or shows secret cards that players can report (see GameContext.setItem). */
  reports?: 'question' | 'card';
  /**
   * What its questions are about, when the leader doesn't pick it: the owner can switch each one off on the dashboard.
   * A game with a "category" option needs no list here (see categoriesOf).
   */
  categories?: readonly GameOptionChoice[];
  /** Choices the leader makes, in order, before the game starts. */
  options?: readonly GameOption[];
}

/**
 * Checks the leader's choices against the game's options. Missing ones get the default (first choice).
 * Returns null if any value is not one of the allowed choices.
 */
export function resolveOptions(info: GameInfo, raw: unknown): GameOptions | null {
  const given = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const result: Record<string, string> = {};
  for (const option of info.options ?? []) {
    const value = given[option.id];
    if (value === undefined) {
      result[option.id] = option.choices[0]!.id;
    } else if (typeof value === 'string' && option.choices.some((c) => c.id === value)) {
      result[option.id] = value;
    } else {
      return null;
    }
  }
  return result;
}

/** The option in which the leader picks a category, and its choice for "a bit of everything". */
export const CATEGORY_OPTION = 'category';
export const MIX = 'mix';
/** Added by the room to the options a game gets: the switched-off categories, e.g. "music,kids". */
export const OFF_OPTION = 'off';

/** The categories of a game the owner can switch off ([] = it has none). */
export const categoriesOf = (info: GameInfo): readonly GameOptionChoice[] =>
  info.categories ?? info.options?.find((o) => o.id === CATEGORY_OPTION)?.choices.filter((c) => c.id !== MIX) ?? [];

/** For game rules: the parts of the content whose category is switched on (all of them if none would be left). */
export function switchedOn<T>(options: GameOptions, items: readonly T[], categoryOf: (item: T) => string): readonly T[] {
  const off = new Set((options[OFF_OPTION] ?? '').split(',').filter(Boolean));
  if (off.size === 0) return items;
  const on = items.filter((item) => !off.has(categoryOf(item)));
  return on.length > 0 ? on : items;
}

/** The choices of an option without the switched-off categories. With one category left, "Mix" goes too. */
export function openChoices(option: GameOption, off: readonly string[]): readonly GameOptionChoice[] {
  if (option.id !== CATEGORY_OPTION || off.length === 0) return option.choices;
  const on = option.choices.filter((c) => !off.includes(c.id));
  const real = on.filter((c) => c.id !== MIX);
  return real.length === 1 ? real : on;
}

/** Was the game that just ended played in teams? */
export const playedInTeams = (info: GameInfo | undefined, lastView: unknown): boolean =>
  typeof info?.teams === 'function' ? info.teams(lastView) : info?.teams === true;

/** A player as game rules see them. */
export interface GamePlayer {
  id: string;
  name: string;
  seat: number;
  /** False while their phone is offline (seat held). */
  connected: boolean;
}

/** A question or secret card from the content files, as the owner reads it in a player's report. */
export interface ContentItem {
  id: string;
  text: string;
  answer?: string;
}

/** What game rules can do. Provided by the platform; the same in real rooms and in tests. */
export interface GameContext {
  /** Players in the room right now, by seat. */
  players(): readonly GamePlayer[];
  /** The party leader's player id ('' if none), e.g. to let only them press "Next". */
  leaderId(): string;
  /** The current phase. */
  phase(): PhaseInfo;
  /**
   * The game's clock in ms. Use this, never Date.now(), so tests can control time.
   * It stands still while the leader has paused the game.
   */
  now(): number;
  /** Random number 0..1. Use this, never Math.random(), so tests can be repeated exactly. */
  random(): number;
  /**
   * Move to a new phase. After `seconds`, the game's onPhaseEnd(name) is called.
   * No seconds = the phase lasts until the game moves on by itself.
   * hideTimer: run the timer but don't show a countdown (e.g. a surprise "GO!").
   */
  setPhase(name: string, seconds?: number, options?: { hideTimer?: boolean }): void;
  /**
   * For live action games: calls `fn` every `ms` (e.g. 33 for 30 times a second) until the returned
   * function is called or the game ends. Separate from the phase timer. Skipped while paused.
   */
  every(ms: number, fn: () => void): () => void;
  /** What the TV and every phone see. Plain data (it is sent as JSON). */
  setView(view: unknown): void;
  /** What only one player's phone sees (secret clues, "too early!"). */
  setPrivateView(playerId: string, view: unknown): void;
  /** A new round (question, turn or match) begins: counted in the play statistics. */
  newRound(): void;
  /**
   * The question or card being played now, so a player can report it. Only the server knows it: phones just
   * learn that there is one. Games that call this have `reports` in their info.
   */
  setItem(item: ContentItem): void;
  /** Give (or with a negative number, take) points. */
  addScore(playerId: string, points: number): void;
  score(playerId: string): number;
  /**
   * The game is over: the platform shows the final scores. computerWon: the computer beat the players
   * (e.g. playing alone against it), so the results say so instead of naming a player as the winner.
   */
  endGame(result?: GameEndResult): void;
  /**
   * This game's notebook for the whole room: kept from one play to the next (Play again, or picking
   * the game again), gone when the room closes. Plain data only. E.g. which questions were asked.
   */
  memory: Record<string, unknown>;
}

/** How a game ended, for the results screen. */
export interface GameEndResult {
  computerWon?: boolean;
}

/** One running game. Keeps its own state in the closure that `create()` returns. */
export interface GameInstance {
  start(ctx: GameContext): void;
  /** A player's move. `input` comes from a phone: always check its shape. */
  onInput?(ctx: GameContext, playerId: string, input: unknown): void;
  /** The timer of a phase ran out. */
  onPhaseEnd?(ctx: GameContext, phase: string): void;
  /** A player left the room for good (did not come back in time, or was removed). */
  onPlayerLeft?(ctx: GameContext, playerId: string): void;
}

/** What a game's rules file exports. */
export interface GameRules {
  info: GameInfo;
  /** Called once per game played, so each play starts fresh. `options` = the leader's choices. */
  create(options: GameOptions): GameInstance;
  /** All its questions or cards, for the owner's dashboard. Only for games with content files. */
  content?(language: 'en' | 'ar'): ContentEntry[];
}

// ---------- The engine ----------

/** What the server (or a test) gives the engine, and how the engine reports back. */
export interface GameHost {
  now(): number;
  random(): number;
  /** Run `fn` after `ms`. Returns a cancel function. */
  setTimer(ms: number, fn: () => void): () => void;
  players(): readonly GamePlayer[];
  leaderId(): string;
  onPhase(phase: PhaseInfo): void;
  onView(view: unknown): void;
  onPrivateView(playerId: string, view: unknown): void;
  onScore(playerId: string, total: number): void;
  onRound?(): void;
  onItem?(item: ContentItem): void;
  onEnd(result: GameEndResult): void;
  /** Game code threw an error. The engine stops the game; the host should log this. */
  onCrash(error: unknown): void;
}

/**
 * Runs one game for one room. The platform rules it enforces for every game:
 * - inputs only from players in the room, only while the game runs, never after the phase timer ran out;
 * - one timer at a time (a new phase cancels the old timer);
 * - a crash in game code ends the game instead of the room;
 * - the leader can pause: the phase timer and the game clock stop, and inputs are ignored until resume.
 */
export class GameSession {
  readonly rules: GameRules;
  private readonly host: GameHost;
  private readonly game: GameInstance;
  private readonly ctx: GameContext;
  private current: PhaseInfo = { name: '', endsAt: 0 };
  /** When the current phase's timer runs out (even if hidden); 0 = no timer. */
  private deadline = 0;
  private cancelTimer: (() => void) | null = null;
  private readonly scores = new Map<string, number>();
  private readonly privateViews = new Map<string, unknown>();
  private running = false;
  /** Pause: when it started (host time; 0 = not paused) and all earlier pauses added up. */
  private pausedAt = 0;
  private pausedTotal = 0;
  /** While paused: ms left on the phase timer (0 = none), and whether its countdown was hidden. */
  private pausedLeft = 0;
  private hiddenTimer = false;

  private readonly memory: Record<string, unknown>;
  /** Repeating ticks (ctx.every): their cancel functions. */
  private readonly tickers = new Set<() => void>();

  /** `memory`: the room's notebook for this game (see GameContext.memory); the host keeps it between plays. */
  constructor(rules: GameRules, host: GameHost, options: GameOptions = {}, memory: Record<string, unknown> = {}) {
    this.rules = rules;
    this.host = host;
    this.memory = memory;
    this.game = rules.create(options);
    this.ctx = this.makeContext();
  }

  get isRunning(): boolean {
    return this.running;
  }

  get isPaused(): boolean {
    return this.pausedAt > 0;
  }

  /** The leader paused: stop the phase timer and the game clock. False if there is nothing to pause. */
  pause(): boolean {
    if (!this.running || this.isPaused) return false;
    const now = this.host.now();
    this.pausedAt = now;
    this.pausedLeft = this.deadline > 0 ? Math.max(1, this.deadline - now) : 0;
    this.cancelTimer?.();
    this.cancelTimer = null;
    this.deadline = 0;
    // No countdown on the screens while paused.
    if (this.current.endsAt > 0) this.host.onPhase((this.current = { ...this.current, endsAt: 0 }));
    return true;
  }

  /** The leader resumed: the timer goes on with the time it had left. */
  resume(): boolean {
    if (!this.running || !this.isPaused) return false;
    this.pausedTotal += this.host.now() - this.pausedAt;
    this.pausedAt = 0;
    const left = this.pausedLeft;
    this.pausedLeft = 0;
    if (left > 0) {
      this.armTimer(left, this.current.name);
      if (!this.hiddenTimer) this.host.onPhase((this.current = { ...this.current, endsAt: this.deadline }));
    }
    return true;
  }

  start() {
    this.running = true;
    this.guard(() => this.game.start(this.ctx));
  }

  input(playerId: string, data: unknown) {
    if (!this.running || this.isPaused || !this.game.onInput) return;
    if (!this.host.players().some((p) => p.id === playerId)) return;
    // Too late: the timer ran out (the server may not have moved on yet, by a few ms).
    if (this.deadline > 0 && this.host.now() >= this.deadline) return;
    this.guard(() => this.game.onInput!(this.ctx, playerId, data));
  }

  playerLeft(playerId: string) {
    this.privateViews.delete(playerId);
    if (!this.running || !this.game.onPlayerLeft) return;
    this.guard(() => this.game.onPlayerLeft!(this.ctx, playerId));
  }

  /** The last private view sent to a player (to resend after they reconnect). */
  privateViewOf(playerId: string): unknown {
    return this.privateViews.get(playerId) ?? null;
  }

  /** Stop without showing results (leader pressed "End game", or the room closed). */
  stop() {
    this.running = false;
    this.pausedAt = 0;
    this.pausedLeft = 0;
    this.clearTimer();
    for (const cancel of [...this.tickers]) cancel();
    this.tickers.clear();
  }

  /** Starts the phase timer: after `ms`, the game's onPhaseEnd(name), if still in that phase. */
  private armTimer(ms: number, name: string) {
    const phase = this.current;
    this.deadline = this.host.now() + ms;
    this.cancelTimer = this.host.setTimer(ms, () => {
      if (!this.running || this.current.name !== phase.name || this.deadline === 0) return;
      this.cancelTimer = null;
      this.deadline = 0;
      this.guard(() => this.game.onPhaseEnd?.(this.ctx, name));
    });
  }

  private clearTimer() {
    this.cancelTimer?.();
    this.cancelTimer = null;
    this.deadline = 0;
  }

  private guard(fn: () => void) {
    try {
      fn();
    } catch (error) {
      this.stop();
      this.host.onCrash(error);
    }
  }

  private makeContext(): GameContext {
    return {
      players: () => this.host.players(),
      leaderId: () => this.host.leaderId(),
      phase: () => this.current,
      now: () => (this.isPaused ? this.pausedAt : this.host.now()) - this.pausedTotal,
      random: () => this.host.random(),
      setPhase: (name, seconds, options) => {
        if (!this.running) return;
        this.clearTimer();
        const ms = seconds && seconds > 0 ? Math.round(seconds * 1000) : 0;
        this.hiddenTimer = options?.hideTimer === true;
        this.current = { name, endsAt: 0 };
        if (ms > 0 && this.isPaused) this.pausedLeft = ms; // e.g. a player left while paused: starts on resume
        else if (ms > 0) {
          this.pausedLeft = 0;
          this.armTimer(ms, name);
          if (!this.hiddenTimer) this.current = { name, endsAt: this.deadline };
        } else this.pausedLeft = 0;
        this.host.onPhase(this.current);
      },
      setView: (view) => {
        if (this.running) this.host.onView(view);
      },
      setPrivateView: (playerId, view) => {
        if (!this.running) return;
        this.privateViews.set(playerId, view);
        this.host.onPrivateView(playerId, view);
      },
      newRound: () => {
        if (this.running) this.host.onRound?.();
      },
      setItem: ({ id, text, answer }) => {
        if (this.running) this.host.onItem?.({ id, text, ...(answer ? { answer } : {}) });
      },
      addScore: (playerId, points) => {
        if (!this.running || !Number.isFinite(points)) return;
        if (!this.host.players().some((p) => p.id === playerId)) return;
        const total = Math.max(0, (this.scores.get(playerId) ?? 0) + Math.round(points));
        this.scores.set(playerId, total);
        this.host.onScore(playerId, total);
      },
      score: (playerId) => this.scores.get(playerId) ?? 0,
      endGame: (result) => {
        if (!this.running) return;
        this.stop();
        this.host.onEnd({ computerWon: result?.computerWon === true });
      },
      every: (ms, fn) => {
        let cancelNext: (() => void) | null = null;
        let live = this.running;
        const cancel = () => {
          live = false;
          cancelNext?.();
          this.tickers.delete(cancel);
        };
        const schedule = () => {
          cancelNext = this.host.setTimer(Math.max(5, ms), () => {
            if (!live || !this.running) return;
            if (!this.isPaused) this.guard(fn);
            if (live && this.running) schedule();
          });
        };
        if (live) {
          this.tickers.add(cancel);
          schedule();
        }
        return cancel;
      },
      memory: this.memory,
    };
  }
}

/**
 * Ghost taps: a game button that reacts on touch can end a round at once, and the finger lifting a
 * moment later lands on the Next button that appeared in its place. Rules ignore the leader's "next"
 * this long after showing results; phones keep the Next button disabled as long (useTapGuard).
 */
export const TAP_GUARD_MS = 1500;

/** A game's name and tagline in the room's language (English when a game has no Arabic yet). */
export const gameName = (info: GameInfo, language: string) => (language === 'ar' && info.ar ? info.ar.name : info.name);
export const gameTagline = (info: GameInfo, language: string) => (language === 'ar' && info.ar ? info.ar.tagline : info.tagline);
