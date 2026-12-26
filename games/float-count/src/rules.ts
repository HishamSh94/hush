// Float Count: everyone gets their own object. All ten kinds float up the TV, first slowly, then faster and faster.
// One tap = one counted. At the end: who counted right?
import { TAP_GUARD_MS, type GameContext, type GameRules } from '@hush/sdk/game';
import { floatCountInfo } from './info.ts';
import {
  GAP_MS,
  KINDS,
  LAST_TAPS_MS,
  MIN_STRANGERS,
  MIN_TAP_GAP_MS,
  OWN_MAX,
  OWN_MIN,
  PAIR_CHANCE,
  READY_SECONDS,
  RESULT_SECONDS,
  RISE_MS,
  ROUND_OBJECTS,
  paced,
  pointsFor,
  type FloatCountPrivate,
  type FloatCountView,
  type Flyer,
  type Kind,
  type Level,
  type ResultRow,
} from './types.ts';

/** Six places along the bottom, far enough apart that two objects never cover each other. */
const LANES = [12, 27, 42, 58, 73, 88];

export const floatCount: GameRules = {
  info: floatCountInfo,

  create(options) {
    const total = Number(options.rounds) || 1;
    let round = 0;
    let owners: Record<string, Kind> = {};
    /** Every object of the round, in order; `next` = the first one still to come. */
    let queue: Kind[] = [];
    let next = 0;
    let nextAt = 0;
    let flying: (Omit<Flyer, 'age'> & { at: number })[] = [];
    let lastLanes: number[] = [];
    let resultAt = 0;
    let stopTicking: (() => void) | null = null;
    const taps = new Map<string, number>();
    const lastTap = new Map<string, number>();

    const counter = () => ({ round, total, owners });
    const pick = <T>(ctx: GameContext, list: readonly T[]): T => list[Math.floor(ctx.random() * list.length)]!;

    function shuffle<T>(ctx: GameContext, items: readonly T[]): T[] {
      const list = [...items];
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(ctx.random() * (i + 1));
        [list[i], list[j]] = [list[j]!, list[i]!];
      }
      return list;
    }

    const tell = (ctx: GameContext, id: string) => ctx.setPrivateView(id, { round, taps: taps.get(id) ?? 0 } satisfies FloatCountPrivate);

    function ready(ctx: GameContext) {
      round++;
      taps.clear();
      lastTap.clear();
      flying = [];
      lastLanes = [];
      next = 0;

      // Everyone gets another object than last round, if there is one.
      const before = owners;
      owners = {};
      const free = shuffle(ctx, KINDS);
      for (const p of ctx.players()) {
        const other = free.findIndex((kind) => kind !== before[p.id]);
        owners[p.id] = free.splice(Math.max(0, other), 1)[0]!;
      }

      queue = [];
      for (const kind of Object.values(owners)) {
        const times = OWN_MIN + Math.floor(ctx.random() * (OWN_MAX - OWN_MIN + 1));
        for (let i = 0; i < times; i++) queue.push(kind);
      }
      if (free.length > 0) {
        const strangers = Math.max(MIN_STRANGERS, ROUND_OBJECTS - queue.length);
        for (let i = 0; i < strangers; i++) queue.push(free[i % free.length]!);
      }
      queue = shuffle(ctx, queue);

      ctx.newRound();
      for (const p of ctx.players()) tell(ctx, p.id);
      ctx.setPhase('ready', READY_SECONDS);
      ctx.setView({ stage: 'ready', ...counter() } satisfies FloatCountView);
    }

    function fly(ctx: GameContext) {
      ctx.setPhase('fly'); // no timer, so no tap falls between two timers; no countdown either: the end is a surprise
      nextAt = ctx.now();
      stopTicking = ctx.every(100, () => {
        if (ctx.now() >= nextAt) launch(ctx);
      });
      launch(ctx);
    }

    function launch(ctx: GameContext) {
      const now = ctx.now();
      const progress = next / Math.max(1, queue.length - 1);
      const ms = paced(RISE_MS, progress);
      const together = queue.length - next >= 2 && ctx.random() < PAIR_CHANCE ? 2 : 1;
      flying = flying.filter((f) => now - f.at < f.ms);
      const lanes: number[] = [];
      for (let i = 0; i < together; i++) {
        const x = pick(ctx, LANES.filter((lane) => !lanes.includes(lane) && !lastLanes.includes(lane)));
        lanes.push(x);
        flying.push({ id: next, kind: queue[next]!, x, ms, at: now });
        next++;
      }
      lastLanes = lanes;
      nextAt += paced(GAP_MS, progress);

      const level: Level = progress < 1 / 3 ? 1 : progress < 2 / 3 ? 2 : 3;
      ctx.setView({
        stage: 'fly',
        ...counter(),
        level,
        flyers: flying.map(({ at, ...f }) => ({ ...f, age: now - at })),
      } satisfies FloatCountView);

      if (next >= queue.length) {
        stopTicking?.();
        ctx.setPhase('last', (Math.max(...flying.map((f) => f.at + f.ms)) - now + LAST_TAPS_MS) / 1000, { hideTimer: true });
      }
    }

    function results(ctx: GameContext) {
      const rows = ctx
        .players()
        .filter((p) => owners[p.id])
        .map((p): ResultRow => {
          const kind = owners[p.id]!;
          const real = queue.filter((k) => k === kind).length;
          const counted = taps.get(p.id) ?? 0;
          return { id: p.id, name: p.name, kind, counted, real, points: pointsFor(counted, real), place: 0 };
        });
      const off = (row: ResultRow) => Math.abs(row.counted - row.real);
      rows.sort((a, b) => off(a) - off(b));
      rows.forEach((row, i) => {
        row.place = i > 0 && off(row) === off(rows[i - 1]!) ? rows[i - 1]!.place : i + 1;
        if (row.points > 0) ctx.addScore(row.id, row.points);
      });
      resultAt = ctx.now();
      ctx.setPhase('result', RESULT_SECONDS);
      ctx.setView({ stage: 'result', ...counter(), rows, flew: queue.length } satisfies FloatCountView);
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
        if (phase === 'ready') fly(ctx);
        else if (phase === 'last') results(ctx);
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
