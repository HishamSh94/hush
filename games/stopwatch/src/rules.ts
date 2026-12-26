// Stopwatch Challenge: the TV shows a target time (1.00 to 15.00 s, rarely above 10). Each player taps the big red button
// once to start a secret stopwatch, and again to stop it when they think the target time has passed.
// No clock is shown anywhere. Closest gets the most points; exactly right (to the hundredth) = PERFECT.
// A stopwatch still running after 25 seconds is stopped for the player: 25.00 s, 0 points.
import { TAP_GUARD_MS, type GameContext, type GameRules } from '@hush/sdk/game';
import { stopwatchInfo } from './info.ts';
import {
  LIMIT_CS,
  LONG_EVERY,
  MAX_TARGET_CS,
  MIN_TARGET_CS,
  REVEAL_SECONDS,
  ROUND_SECONDS,
  SHORT_MAX_CS,
  pointsFor,
  type RoundResult,
  type StopwatchPrivate,
  type StopwatchView,
  type WatchState,
} from './types.ts';

/** How much longer than the server's own measurement a phone's time may be (network differences). */
const SLACK_MS = 500;

export const stopwatch: GameRules = {
  info: stopwatchInfo,

  create(options) {
    const total = Number(options.rounds) || 5;
    let round = 0;
    let target = 0;
    /** Which of the current 5 rounds (0-4) has the long target. */
    let longRound = 0;
    /** When the results appeared (a "next" right after is a ghost tap from the STOP button). */
    let revealAt = 0;
    /** Server time each player tapped START this round. */
    const startedAt = new Map<string, number>();
    /** Each player's stopped time this round (centiseconds). */
    const stopped = new Map<string, number>();

    const stateOf = (id: string): WatchState => (stopped.has(id) ? 'stopped' : startedAt.has(id) ? 'running' : 'waiting');

    function showPlay(ctx: GameContext) {
      ctx.setView({
        stage: 'play',
        round,
        total,
        target,
        // Started or not, never stopped or not: a stop is a clue about the target for the others.
        players: ctx.players().map((p) => ({ id: p.id, name: p.name, state: startedAt.has(p.id) ? 'counting' : 'waiting' })),
      } satisfies StopwatchView);
    }

    function tell(ctx: GameContext, id: string) {
      ctx.setPrivateView(id, { round, state: stateOf(id) } satisfies StopwatchPrivate);
    }

    function newRound(ctx: GameContext) {
      round++;
      startedAt.clear();
      stopped.clear();
      const place = (round - 1) % LONG_EVERY;
      if (place === 0) longRound = Math.floor(ctx.random() * LONG_EVERY);
      const [min, max] = place === longRound ? [SHORT_MAX_CS + 1, MAX_TARGET_CS] : [MIN_TARGET_CS, SHORT_MAX_CS];
      target = min + Math.floor(ctx.random() * (max - min + 1));
      // No countdown on screen: the only clock is in each player's head.
      ctx.newRound();
      ctx.setPhase('play', ROUND_SECONDS, { hideTimer: true });
      for (const p of ctx.players()) tell(ctx, p.id);
      showPlay(ctx);
    }

    function reveal(ctx: GameContext) {
      const results: RoundResult[] = ctx.players().map((p) => {
        const time = stopped.get(p.id);
        const missed = !startedAt.has(p.id);
        const timedOut = time === undefined || time >= LIMIT_CS;
        const cs = timedOut ? LIMIT_CS : time;
        const offCs = cs - target;
        const points = pointsFor(offCs, timedOut);
        if (points > 0) ctx.addScore(p.id, points);
        return { id: p.id, name: p.name, cs, offCs, points, perfect: !timedOut && offCs === 0, timedOut, missed };
      });
      // Closest first; anyone stopped for (25 s or never started) last.
      results.sort((a, b) => Number(a.timedOut) - Number(b.timedOut) || Math.abs(a.offCs) - Math.abs(b.offCs));
      ctx.setPhase('reveal', REVEAL_SECONDS);
      revealAt = ctx.now();
      ctx.setView({
        stage: 'reveal',
        round,
        total,
        target,
        results,
        perfect: results.filter((r) => r.perfect).map((r) => r.name),
        board: ctx
          .players()
          .map((p) => ({ id: p.id, name: p.name, score: ctx.score(p.id) }))
          .sort((a, b) => b.score - a.score),
      } satisfies StopwatchView);
    }

    function stop(ctx: GameContext, id: string, cs: number) {
      stopped.set(id, Math.min(cs, LIMIT_CS));
      tell(ctx, id); // only this phone learns it stopped; the TV view stays the same
      if (ctx.players().every((p) => stopped.has(p.id))) reveal(ctx);
    }

    function next(ctx: GameContext) {
      if (round >= total) ctx.endGame();
      else newRound(ctx);
    }

    return {
      start(ctx) {
        ctx.setPhase('intro'); // no timer: the leader starts the game
        ctx.setView({ stage: 'intro', total } satisfies StopwatchView);
      },

      onPhaseEnd(ctx, phase) {
        if (phase === 'reveal') next(ctx);
        else if (phase === 'play') reveal(ctx); // anyone not stopped yet: 25.00 s, 0 points
      },

      onInput(ctx, playerId, raw) {
        const input = (raw ?? {}) as { start?: unknown; stop?: unknown; ms?: unknown; next?: unknown };
        const phase = ctx.phase().name;

        // The leader skips the how-to-play or the results.
        if (input.next === true) {
          const tooSoon = phase === 'reveal' && ctx.now() - revealAt < TAP_GUARD_MS;
          if (playerId === ctx.leaderId() && (phase === 'intro' || phase === 'reveal') && !tooSoon) next(ctx);
          return;
        }
        if (phase !== 'play') return;

        if (input.start === round && !startedAt.has(playerId)) {
          startedAt.set(playerId, ctx.now());
          tell(ctx, playerId);
          showPlay(ctx);
          return;
        }

        if (input.stop === round && startedAt.has(playerId) && !stopped.has(playerId)) {
          const serverMs = ctx.now() - startedAt.get(playerId)!;
          // Trust the phone's own measurement (no network delay), but never longer than the server saw.
          const phoneMs = typeof input.ms === 'number' && Number.isFinite(input.ms) ? input.ms : serverMs;
          const ms = Math.max(0, Math.min(phoneMs, serverMs + SLACK_MS));
          stop(ctx, playerId, Math.round(ms / 10));
        }
      },

      onPlayerLeft(ctx, playerId) {
        startedAt.delete(playerId);
        stopped.delete(playerId);
        if (ctx.phase().name !== 'play' || ctx.players().length === 0) return;
        showPlay(ctx);
        if (ctx.players().every((p) => stopped.has(p.id))) reveal(ctx);
      },
    };
  },
};
