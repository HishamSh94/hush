// Quick Tap: a tiny test game that proves the platform works end to end.
// Each round: "Get ready…" for a surprise 2–5 seconds, then "GO!". The first phone to tap wins the round.
// Tapping before GO is a false start: that player sits out the rest of the round. 3 rounds.
import type { GameContext, GameRules } from '@hush/sdk/game';
import { quickTapInfo } from './info.ts';
import { POINTS_PER_ROUND, ROUNDS, type QuickTapPrivate, type QuickTapView } from './types.ts';

/** How long players have to tap after GO, and how long the round result stays up. */
const GO_SECONDS = 5;
const RESULT_SECONDS = 3;

export const quickTap: GameRules = {
  info: quickTapInfo,

  create() {
    let round = 0;
    let goAt = 0;
    const early = new Set<string>();

    const nameOf = (ctx: GameContext, id: string) => ctx.players().find((p) => p.id === id)?.name ?? '';
    const earlyNames = (ctx: GameContext) => [...early].map((id) => nameOf(ctx, id)).filter(Boolean);
    const show = (ctx: GameContext, view: QuickTapView) => ctx.setView(view);
    const tellPhone = (ctx: GameContext, id: string, view: QuickTapPrivate) => ctx.setPrivateView(id, view);

    function startRound(ctx: GameContext) {
      round++;
      early.clear();
      for (const p of ctx.players()) tellPhone(ctx, p.id, { falseStart: false });
      // A surprise wait of 2 to 5 seconds, with no countdown, so nobody can time the GO.
      ctx.setPhase('ready', 2 + ctx.random() * 3, { hideTimer: true });
      show(ctx, { stage: 'ready', round, rounds: ROUNDS, early: [] });
    }

    function endRound(ctx: GameContext, winnerId: string) {
      ctx.setPhase('result', RESULT_SECONDS);
      show(ctx, {
        stage: 'result',
        round,
        rounds: ROUNDS,
        winnerId,
        winnerName: winnerId ? nameOf(ctx, winnerId) : '',
        reactionMs: winnerId ? ctx.now() - goAt : 0,
      });
    }

    return {
      start: startRound,

      onPhaseEnd(ctx, phase) {
        if (phase === 'ready') {
          goAt = ctx.now();
          ctx.setPhase('go', GO_SECONDS);
          show(ctx, { stage: 'go', round, rounds: ROUNDS, early: earlyNames(ctx) });
        } else if (phase === 'go') {
          endRound(ctx, ''); // nobody tapped in time
        } else if (phase === 'result') {
          if (round >= ROUNDS) ctx.endGame();
          else startRound(ctx);
        }
      },

      onInput(ctx, playerId, input) {
        if ((input as { tap?: unknown } | null)?.tap !== true) return;
        const phase = ctx.phase().name;
        if (phase === 'ready' && !early.has(playerId)) {
          early.add(playerId);
          tellPhone(ctx, playerId, { falseStart: true });
          show(ctx, { stage: 'ready', round, rounds: ROUNDS, early: earlyNames(ctx) });
        } else if (phase === 'go' && !early.has(playerId)) {
          ctx.addScore(playerId, POINTS_PER_ROUND);
          endRound(ctx, playerId);
        }
      },
    };
  },
};
