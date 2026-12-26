// Quick Fix: the whole room is one team. The TV shows a broken machine; each phone holds different clues and
// different buttons. Fix every machine before the clock runs out. A wrong try costs time; nobody is ever out.
import { TAP_GUARD_MS, type GameContext, type GameRules } from '@hush/sdk/game';
import { FUSES, dealGenerator, makeGenerator, type Fuse, type Generator } from './generator.ts';
import { emptyHand, handOver, type Hand } from './hands.ts';
import { quickFixInfo } from './info.ts';
import { dealLights, makeLights, type Colour, type Lights } from './lights.ts';
import {
  DOUBLE_TAP_MS, END_SECONDS, FIXED_SECONDS, OFFLINE_MS, PARTY, PARTY_SECONDS, WRONG_SECONDS, partySeconds, starsFor,
  type MachineFace, type News, type QuickFixPrivate, type QuickFixView,
} from './types.ts';

/** The machine being repaired, with its answer. */
type Broken =
  | { kind: 'generator'; puzzle: Generator; order: Fuse[] }
  | { kind: 'lights'; puzzle: Lights; lit: Colour[]; litAt: number };
/** The news without its number and name. */
type Fresh = { kind: 'swap'; a: Fuse; b: Fuse } | { kind: 'lit'; bulb: number } | { kind: 'wrong' };

export const quickFix: GameRules = {
  info: quickFixInfo,
  create() {
    let machine = 0;
    let broken: Broken | null = null;
    let hands = new Map<string, Hand>();
    let hadLever = '';
    let news: News | null = null;
    /** Game time when the clock runs out (while playing), and what is left of it (between machines). */
    let endsAt = 0;
    let total = PARTY_SECONDS;
    let left = total * 1000;
    /** Taps before this do nothing: the screen has just changed. */
    let quietUntil = 0;
    const offlineSince = new Map<string, number>();

    function face(right = false): MachineFace {
      const b = broken!;
      return b.kind === 'generator'
        ? { kind: 'generator', order: [...(right ? b.puzzle.answer : b.order)] }
        : { kind: 'lights', row: b.puzzle.row, lit: [...(right ? b.puzzle.answer : b.lit)], noClue: b.puzzle.clues.length < FUSES.length };
    }
    const at = () => ({ machine, machines: PARTY.length, face: face() });
    const show = (ctx: GameContext, view: QuickFixView) => ctx.setView(view);
    const showPlay = (ctx: GameContext) => show(ctx, { stage: 'play', ...at(), news });

    function tell(by: string, fresh: Fresh) {
      news = { no: (news?.no ?? 0) + 1, by, ...fresh };
    }

    function showHands(ctx: GameContext) {
      for (const p of ctx.players()) {
        const mine: QuickFixPrivate = { machine, ...(hands.get(p.id) ?? emptyHand()) };
        ctx.setPrivateView(p.id, mine);
      }
    }

    function nextMachine(ctx: GameContext) {
      const { kind, level } = PARTY[machine]!;
      machine++;
      // Phones that are offline now get nothing; if everyone is, the clues wait for them.
      const online = ctx.players().filter((p) => p.connected);
      const ids = (online.length > 0 ? online : ctx.players()).map((p) => p.id);
      if (kind === 'generator') {
        const puzzle = makeGenerator(level, ids.length, ctx.random);
        broken = { kind, puzzle, order: [...puzzle.start] };
        hands = dealGenerator(puzzle.clues, ids, ctx.random, hadLever);
        hadLever = [...hands].find(([, h]) => h.lever)?.[0] ?? '';
      } else {
        const puzzle = makeLights(level, ids.length, ctx.random);
        broken = { kind, puzzle, lit: [], litAt: 0 };
        hands = dealLights(puzzle.clues, ids, ctx.random);
      }
      news = null;
      endsAt = ctx.now() + left;
      quietUntil = ctx.now() + TAP_GUARD_MS;
      showHands(ctx);
      showPlay(ctx);
      ctx.newRound();
      ctx.setPhase('play', left / 1000);
    }

    function lose(ctx: GameContext) {
      show(ctx, { stage: 'lost', won: false, ...at(), face: face(true) });
      quietUntil = ctx.now() + TAP_GUARD_MS;
      ctx.setPhase('end', END_SECONDS);
    }

    function fixed(ctx: GameContext) {
      left = Math.max(1000, endsAt - ctx.now());
      const seconds = Math.floor(left / 1000);
      if (machine < PARTY.length) {
        show(ctx, { stage: 'fixed', ...at(), left: seconds });
        ctx.setPhase('fixed', FIXED_SECONDS);
        return;
      }
      const before = typeof ctx.memory.best === 'number' ? ctx.memory.best : null;
      const best = Math.max(before ?? 0, seconds);
      ctx.memory.best = best;
      show(ctx, { stage: 'won', won: true, left: seconds, stars: starsFor(seconds, total), best, newBest: before !== null && seconds > before });
      quietUntil = ctx.now() + TAP_GUARD_MS;
      ctx.setPhase('end', END_SECONDS);
    }

    function wrong(ctx: GameContext, by: string) {
      tell(by, { kind: 'wrong' });
      endsAt -= WRONG_SECONDS * 1000;
      quietUntil = ctx.now() + TAP_GUARD_MS; // a double tap costs 15 seconds once
      const rest = endsAt - ctx.now();
      if (rest <= 0) return lose(ctx);
      showPlay(ctx);
      ctx.setPhase('play', rest / 1000);
    }

    function useGenerator(ctx: GameContext, b: Extract<Broken, { kind: 'generator' }>, hand: Hand, by: string, move: Record<string, unknown>) {
      const { order } = b;
      if (move.pull === machine && hand.lever) {
        return order.every((f, i) => f === b.puzzle.answer[i]) ? fixed(ctx) : wrong(ctx, by);
      }
      const fuse = move.fuse as Fuse;
      const to = move.to as number;
      if (move.machine !== machine || !FUSES.includes(fuse) || !hand.fuses.includes(fuse)) return;
      if (!Number.isInteger(to) || to < 0 || to >= order.length || order[to] === fuse) return;
      const from = order.indexOf(fuse);
      const other = order[to]!;
      order[to] = fuse;
      order[from] = other;
      tell(by, { kind: 'swap', a: fuse, b: other });
      showPlay(ctx);
    }

    function useLights(ctx: GameContext, b: Extract<Broken, { kind: 'lights' }>, hand: Hand, by: string, move: Record<string, unknown>) {
      const colour = move.press as Colour;
      if (move.machine !== machine || !hand.colours.includes(colour)) return;
      // The same button is never needed twice in a row, so this is a finger that bounced.
      if (colour === b.lit.at(-1) && ctx.now() - b.litAt < DOUBLE_TAP_MS) return;
      if (colour !== b.puzzle.answer[b.lit.length]) {
        b.lit = [];
        return wrong(ctx, by);
      }
      b.lit.push(colour);
      b.litAt = ctx.now();
      if (b.lit.length === b.puzzle.answer.length) return fixed(ctx);
      tell(by, { kind: 'lit', bulb: b.lit.length });
      showPlay(ctx);
    }

    /** Every second: a phone that stays offline gives its clues and buttons to the others. */
    function watchPhones(ctx: GameContext) {
      if (ctx.phase().name !== 'play') return;
      const players = ctx.players();
      const online = players.filter((p) => p.connected).map((p) => p.id);
      let moved = false;
      for (const p of players) {
        if (p.connected) {
          offlineSince.delete(p.id);
          continue;
        }
        const since = offlineSince.get(p.id) ?? ctx.now();
        offlineSince.set(p.id, since);
        if (ctx.now() - since < OFFLINE_MS || online.length === 0 || !hands.has(p.id)) continue;
        handOver(hands, p.id, online);
        hands.delete(p.id);
        moved = true;
      }
      if (moved) showHands(ctx);
    }

    return {
      start(ctx) {
        total = partySeconds(ctx.players().length);
        left = total * 1000;
        show(ctx, { stage: 'intro', seconds: total });
        quietUntil = ctx.now() + TAP_GUARD_MS;
        ctx.setPhase('intro'); // no timer: the leader starts the game
        ctx.every(1000, () => watchPhones(ctx));
      },

      onInput(ctx, playerId, input) {
        if (!input || typeof input !== 'object' || ctx.now() < quietUntil) return;
        const move = input as Record<string, unknown>;
        const phase = ctx.phase().name;
        if (move.next === true) {
          if (playerId !== ctx.leaderId()) return;
          if (phase === 'intro') nextMachine(ctx);
          else if (phase === 'end') ctx.endGame();
          return;
        }
        const hand = hands.get(playerId);
        if (phase !== 'play' || !hand || !broken) return;
        const by = ctx.players().find((p) => p.id === playerId)?.name ?? '';
        if (broken.kind === 'generator') useGenerator(ctx, broken, hand, by, move);
        else useLights(ctx, broken, hand, by, move);
      },

      onPhaseEnd(ctx, phase) {
        if (phase === 'play') lose(ctx);
        else if (phase === 'fixed') nextMachine(ctx);
        else if (phase === 'end') ctx.endGame();
      },

      onPlayerLeft(ctx, playerId) {
        offlineSince.delete(playerId);
        const phase = ctx.phase().name;
        const players = ctx.players().filter((p) => p.id !== playerId);
        if (players.length < 2 && phase !== 'end') {
          show(ctx, { stage: 'alone', won: false });
          ctx.endGame();
          return;
        }
        if (phase !== 'play') return;
        const online = players.filter((p) => p.connected);
        handOver(hands, playerId, (online.length > 0 ? online : players).map((p) => p.id));
        hands.delete(playerId);
        showHands(ctx);
      },
    };
  },
};
