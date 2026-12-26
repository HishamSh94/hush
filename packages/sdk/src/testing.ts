// Test helper for game rules: fake players and a fake clock you move forward by hand.
// Example:
//   const t = testGame(tapRush, ['Ali', 'Sara']);
//   t.start();
//   t.advance(5000);              // 5 seconds pass
//   t.input('Ali', { tap: true });
//   expect(t.score('Ali')).toBe(100);

import type { PhaseInfo } from '@hush/shared';
import { GameSession, TAP_GUARD_MS, resolveOptions, type ContentItem, type GameEndResult, type GamePlayer, type GameRules } from './game.ts';

interface Timer {
  at: number;
  fn: () => void;
  cancelled: boolean;
}

export interface TestGame {
  session: GameSession;
  /** Player ids are their names in tests. */
  players: GamePlayer[];
  start(): void;
  input(playerId: string, data: unknown): void;
  /** Move the fake clock forward, firing any timers that come due, in order. */
  advance(ms: number): void;
  /** The leader has read the how-to-play and presses "Let's play" (it has no timer). */
  letsPlay(): void;
  /** Remove a player (left the room for good). */
  leave(playerId: string): void;
  now(): number;
  phase(): PhaseInfo;
  view<T = any>(): T;
  privateView<T = any>(playerId: string): T;
  score(playerId: string): number;
  ended(): boolean;
  /** How the game ended (null while it runs). */
  endResult(): GameEndResult | null;
  /** Rounds begun, and the questions or cards that could be reported, for the statistics. */
  rounds: number;
  items: ContentItem[];
  /** Error thrown by game code, if any. */
  crash: unknown;
}

/**
 * Runs a game with fake players. `random` gives the numbers ctx.random() returns, in order
 * (then repeats the last one); default always 0.5.
 */
export function testGame(
  rules: GameRules,
  names: string[],
  options: { random?: number[]; options?: Record<string, string>; memory?: Record<string, unknown> } = {},
): TestGame {
  const resolved = resolveOptions(rules.info, options.options);
  if (!resolved) throw new Error('testGame: invalid game options');
  // Like the room: the room's language always reaches the game, even one without a language option.
  const language = options.options?.language;
  const gameOptions = language ? { ...resolved, language } : resolved;
  let clock = 1_000_000;
  const timers: Timer[] = [];
  const randoms = [...(options.random ?? [0.5])];
  let phase: PhaseInfo = { name: '', endsAt: 0 };
  let view: unknown = null;
  const privateViews = new Map<string, unknown>();
  const scores = new Map<string, number>();
  let ended = false;
  let endResult: GameEndResult | null = null;

  const players: GamePlayer[] = names.map((name, i) => ({ id: name, name, seat: i + 1, connected: true }));

  const result: TestGame = {
    players,
    crash: undefined,
    rounds: 0,
    items: [],
    session: undefined as unknown as GameSession,
    start: () => result.session.start(),
    input: (playerId, data) => result.session.input(playerId, data),
    advance(ms) {
      const until = clock + ms;
      for (;;) {
        const next = timers.filter((t) => !t.cancelled && t.at <= until).sort((a, b) => a.at - b.at)[0];
        if (!next) break;
        next.cancelled = true;
        // Drop finished and cancelled timers, so long live games (a tick every 33 ms) stay quick to test.
        for (let i = timers.length - 1; i >= 0; i--) if (timers[i]!.cancelled) timers.splice(i, 1);
        clock = next.at;
        next.fn();
      }
      clock = until;
    },
    letsPlay() {
      result.advance(TAP_GUARD_MS + 100); // a tap right as the rules appear is ignored
      result.input(players[0]!.id, { next: true });
    },
    leave(playerId) {
      const index = players.findIndex((p) => p.id === playerId);
      if (index >= 0) players.splice(index, 1);
      result.session.playerLeft(playerId);
    },
    now: () => clock,
    phase: () => phase,
    view: () => view as any,
    privateView: (playerId) => (privateViews.get(playerId) ?? null) as any,
    score: (playerId) => scores.get(playerId) ?? 0,
    ended: () => ended,
    endResult: () => endResult,
  };

  result.session = new GameSession(rules, {
    onRound: () => result.rounds++,
    onItem: (item) => result.items.push(item),
    now: () => clock,
    random: () => (randoms.length > 1 ? randoms.shift()! : randoms[0]!),
    setTimer(ms, fn) {
      const timer: Timer = { at: clock + ms, fn, cancelled: false };
      timers.push(timer);
      return () => {
        timer.cancelled = true;
      };
    },
    players: () => players,
    // In tests the first player still in the game is the leader.
    leaderId: () => players[0]?.id ?? '',
    onPhase: (p) => (phase = p),
    onView: (v) => (view = JSON.parse(JSON.stringify(v))), // like the real network: plain data only
    onPrivateView: (id, v) => privateViews.set(id, JSON.parse(JSON.stringify(v))),
    onScore: (id, total) => scores.set(id, total),
    onEnd: (r) => {
      ended = true;
      endResult = r;
    },
    onCrash: (error) => (result.crash = error),
  }, gameOptions, options.memory);

  return result;
}
