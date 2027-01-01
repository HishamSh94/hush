// Don't Blink: everyone gets their own object. All twelve kinds jump up on the TV and drop back, more and more at once,
// with tricks and surprises. One tap = one counted. At the end the whole room counts up: who was right?
import { TAP_GUARD_MS, type GameContext, type GameRules } from '@hush/sdk/game';
import { floatCountInfo } from './info.ts';
import { planRound, shuffle, type Owners, type Step } from './plan.ts';
import {
  CHAOS_SPEED,
  COUNT_DONE_MS,
  COUNT_STEP_MS,
  GAP_MS,
  JUMP_MS,
  KINDS,
  LAST_TAPS_MS,
  MIN_TAP_GAP_MS,
  READY_SECONDS,
  RESULT_SECONDS,
  SHORTEST_JUMP_MS,
  SURPRISE_BEAT_MS,
  SWITCH_SECONDS,
  paced,
  pointsFor,
  worth,
  type FloatCountPrivate,
  type FloatCountView,
  type Flyer,
  type Level,
  type Look,
  type Mode,
  type ResultRow,
  type Surprise,
} from './types.ts';

/** Seven places along the bottom, far enough apart that two objects never cover each other. */
const LANES = [10, 23.3, 36.6, 50, 63.3, 76.6, 90];

export const floatCount: GameRules = {
  info: floatCountInfo,

  create(options) {
    const total = Number(options.rounds) || 1;
    let round = 0;
    let mode: Mode = 1;
    let owners: Owners = {};
    /** The whole round, written down before it starts; `next` = the first step still to come. */
    let steps: Step[] = [];
    let next = 0;
    let nextAt = 0;
    let surprise: Surprise | null = null;
    let level: Level = 1;
    let flying: (Omit<Flyer, 'age'> & { at: number })[] = [];
    let flew = 0;
    /** When each place is empty again. */
    let busyUntil = LANES.map(() => 0);
    /** Surprises of the rounds so far. */
    const seen: Surprise[] = [];
    let rows: ResultRow[] = [];
    let resultAt = 0;
    let stopTicking: (() => void) | null = null;
    const taps = new Map<string, number>();
    const lastTap = new Map<string, number>();
    /** The right number for each player so far: it changes object at a switch, so it is counted along the way. */
    const real = new Map<string, number>();

    const counter = () => ({ round, total, mode, owners });
    const tell = (ctx: GameContext, id: string) => ctx.setPrivateView(id, { round, taps: taps.get(id) ?? 0 } satisfies FloatCountPrivate);

    function ready(ctx: GameContext) {
      round++;
      mode = total === 1 ? 2 : (Math.min(3, round) as Mode);
      taps.clear();
      lastTap.clear();
      real.clear();
      flying = [];
      flew = 0;
      next = 0;
      surprise = null;
      level = 1;
      busyUntil = LANES.map(() => 0);

      // Everyone gets another object than last round, if there is one.
      const before = owners;
      owners = {};
      const free = shuffle(ctx.random, KINDS);
      for (const p of ctx.players()) {
        const other = free.findIndex((kind) => kind !== before[p.id]);
        owners[p.id] = free.splice(Math.max(0, other), 1)[0]!;
      }
      steps = planRound(ctx.random, owners, mode, seen);
      for (const s of steps) if (s.type === 'surprise') seen.push(s.surprise);

      ctx.newRound();
      for (const p of ctx.players()) tell(ctx, p.id);
      ctx.setPhase('ready', READY_SECONDS);
      ctx.setView({ stage: 'ready', ...counter() } satisfies FloatCountView);
    }

    function fly(ctx: GameContext) {
      ctx.setPhase('fly'); // no timer, so no tap falls between two timers; no countdown either: the end is a surprise
      nextAt = ctx.now();
      stopTicking = ctx.every(50, () => {
        if (ctx.now() >= nextAt) step(ctx);
      });
      step(ctx);
    }

    /** When the last object in the air has dropped out of sight. */
    const clearAt = (now: number) => Math.max(now, ...flying.map((f) => f.at + f.ms));

    function step(ctx: GameContext) {
      const now = ctx.now();
      const current = steps[next++]!;
      if (current.type === 'switch') {
        stopTicking?.();
        owners = current.owners;
        flying = [];
        surprise = null;
        ctx.setPhase('switch', SWITCH_SECONDS);
        ctx.setView({ stage: 'switch', ...counter() } satisfies FloatCountView);
        return;
      }
      if (current.type === 'surprise') {
        flying = [];
        surprise = current.surprise;
        nextAt = now + SURPRISE_BEAT_MS;
      } else {
        launch(ctx, current.looks, current.progress);
        surprise = current.surprise;
        level = current.progress < 1 / 3 ? 1 : current.progress < 2 / 3 ? 2 : 3;
        const after = steps[next];
        // A surprise and a switch wait until the TV is empty: nobody loses an object in the air.
        if (after?.type === 'surprise') nextAt = clearAt(now) + 200;
        else if (after?.type === 'switch') nextAt = clearAt(now) + LAST_TAPS_MS;
        else nextAt += paced(GAP_MS, current.progress) * (mode === 3 ? CHAOS_SPEED : 1);
      }
      ctx.setView({
        stage: 'fly',
        ...counter(),
        level,
        surprise,
        flyers: flying.map(({ at, ...f }) => ({ ...f, age: now - at })),
      } satisfies FloatCountView);

      if (next >= steps.length) {
        stopTicking?.();
        ctx.setPhase('last', (clearAt(now) - now + LAST_TAPS_MS) / 1000, { hideTimer: true });
      }
    }

    function launch(ctx: GameContext, looks: Look[], progress: number) {
      const now = ctx.now();
      flying = flying.filter((f) => now - f.at < f.ms);
      // The places that are empty (in any order), then the ones that will be soonest.
      const lanes = shuffle(ctx.random, LANES.map((_, i) => i)).sort((a, b) => Math.max(now, busyUntil[a]!) - Math.max(now, busyUntil[b]!));
      const jump = paced(JUMP_MS, progress) * (mode === 3 ? CHAOS_SPEED : 1);
      looks.forEach((look, i) => {
        // A lower jump is a shorter one, as with a real ball.
        const ms = Math.round(Math.max(SHORTEST_JUMP_MS, jump * Math.sqrt(look.up / 80)) * (look.move === 'twice' ? 1.6 : 1));
        const lane = lanes[i]!;
        busyUntil[lane] = now + ms;
        flying.push({ ...look, id: flew++, x: LANES[lane]!, ms, at: now });
        for (const [id, kind] of Object.entries(owners)) if (kind === look.kind) real.set(id, (real.get(id) ?? 0) + worth(look));
      });
    }

    /** The whole room counts up together: 1, 2, 3… and each player's right number appears when the count gets there. */
    function countUp(ctx: GameContext) {
      rows = ctx
        .players()
        .filter((p) => owners[p.id])
        .map((p): ResultRow => {
          const counted = taps.get(p.id) ?? 0;
          const right = real.get(p.id) ?? 0;
          return { id: p.id, name: p.name, kind: owners[p.id]!, counted, real: right, points: pointsFor(counted, right), place: 0 };
        });
      const most = Math.max(0, ...rows.map((row) => row.real));
      let count = 0;
      const show = () =>
        ctx.setView({
          stage: 'count',
          ...counter(),
          step: count,
          rows: rows.map(({ id, name, kind, counted, real: right }) => ({ id, name, kind, counted, real: right <= count ? right : null })),
        } satisfies FloatCountView);
      ctx.setPhase('count');
      show();
      stopTicking = ctx.every(COUNT_STEP_MS, () => {
        if (count < most) {
          count++;
          show();
        }
        if (count >= most) {
          stopTicking?.();
          ctx.setPhase('counted', COUNT_DONE_MS / 1000, { hideTimer: true });
        }
      });
    }

    function results(ctx: GameContext) {
      const off = (row: ResultRow) => Math.abs(row.counted - row.real);
      rows.sort((a, b) => off(a) - off(b));
      rows.forEach((row, i) => {
        row.place = i > 0 && off(row) === off(rows[i - 1]!) ? rows[i - 1]!.place : i + 1;
        if (row.points > 0) ctx.addScore(row.id, row.points);
      });
      resultAt = ctx.now();
      ctx.setPhase('result', RESULT_SECONDS);
      ctx.setView({ stage: 'result', ...counter(), rows, flew } satisfies FloatCountView);
    }

    function goOn(ctx: GameContext) {
      if (round >= total) ctx.endGame();
      else ready(ctx);
    }

    return {
      start(ctx) {
        ctx.setPhase('intro'); // no timer: the leader starts the game
        ctx.setView({ stage: 'intro', total } satisfies FloatCountView);
      },

      onPhaseEnd(ctx, phase) {
        if (phase === 'ready' || phase === 'switch') fly(ctx);
        else if (phase === 'last') countUp(ctx);
        else if (phase === 'counted') results(ctx);
        else if (phase === 'result') goOn(ctx);
      },

      onInput(ctx, playerId, raw) {
        const input = (raw ?? {}) as { tap?: unknown; next?: unknown };
        const phase = ctx.phase().name;
        if (input.next === true) {
          const tooSoon = phase === 'result' && ctx.now() - resultAt < TAP_GUARD_MS;
          if (playerId === ctx.leaderId() && (phase === 'intro' || phase === 'result') && !tooSoon) goOn(ctx);
          return;
        }
        if (input.tap !== round || (phase !== 'fly' && phase !== 'last') || !owners[playerId]) return;
        const now = ctx.now();
        if (now - (lastTap.get(playerId) ?? -Infinity) < MIN_TAP_GAP_MS) return;
        lastTap.set(playerId, now);
        taps.set(playerId, (taps.get(playerId) ?? 0) + 1);
        tell(ctx, playerId);
      },
    };
  },
};
