// Goal Rush: each player guards a goal on a side of the octagon; the phone is a game pad (slide the
// paddle, Shoot). One against one: a goal let in costs a life, and at 0 you lose. Two against two (teammates guard
// goals next to each other) or everyone for themselves: a race, first to 5 goals wins, and every goal stays open.
// For themselves, a goal belongs to whoever touched the ball last; an own goal is nobody's. The server moves the ball 30 times a second; the TV smooths it in between.
import { TAP_GUARD_MS, type GameContext, type GameRules } from '@hush/sdk/game';
import { TONES, seatTone, type Tone } from '@hush/theme';
import {
  BALL_RADIUS,
  C,
  MAX_SPEED,
  NORMALS,
  PADDLE_RANGE,
  PADDLE_SPEED,
  SHOT_REACH,
  SHOT_SPEED,
  START_SPEED,
  TANGENTS,
  add,
  bounce,
  crossing,
  dot,
  goalOf,
  len,
  lost,
  mul,
  norm,
  paddleBounce,
  rotate,
  sidePoint,
  PADDLE_LINE,
  sub,
  walls,
  type Ball,
} from './arena.ts';
import { goalRushInfo } from './info.ts';
import {
  GOALS_TO_WIN,
  OVER_SECONDS,
  SECOND_BALL_EVERY,
  SERVE_SECONDS,
  TICKS,
  type GoalRushPrivate,
  type GoalRushView,
  type GoalView,
  type Mode,
  type Race,
} from './types.ts';

export const CPU_PREFIX = 'cpu';
const CPU_NAME = { en: 'Computer', ar: 'الكمبيوتر' } as const;
const STEP_MS = Math.round(1000 / TICKS);
/** Ball movement is checked in small steps, so a fast ball can never jump through a paddle. */
const SUBSTEPS = 4;
/** No goal for this long: at each wall bounce the ball is turned a little towards a goal (no endless rallies). */
const STALE_MS = 12000;
const SHOT_COOLDOWN_MS = 500;
const GOAL_POINTS = 100;
const WIN_POINTS = 300;
/** More than all the goals the losing team can have, so a winner is always on top of the results. */
const RACE_WIN_POINTS = GOAL_POINTS * GOALS_TO_WIN;

interface Side {
  arm: number;
  id: string;
  name: string;
  team: number;
  tone: Tone;
  /** No player: the computer plays (also for a player whose phone is offline). */
  cpu: boolean;
  lives: number;
  pos: number;
  /** -1, 0 or 1 from the phone. */
  dir: number;
  shotAt: number;
  shots: number;
  touches: number;
  conceded: number;
  /** The computer's aim: where it wants the paddle, refreshed a few times a second (with a small error). */
  aim: number;
  aimAt: number;
}

export const goalRush: GameRules = {
  info: goalRushInfo,

  create(options) {
    const startLives = Number(options.lives) || 5;
    const language = options.language === 'ar' ? 'ar' : 'en';
    let mode: Mode = '1v1';
    let sides: Side[] = [];
    let balls: Ball[] = [];
    let ballId = 0;
    let hits = 0;
    let goalEvent: { n: number; arm: number; by: number } | null = null;
    let goals = 0;
    /** In a race: goals scored by each team (or player). */
    let teamGoals: number[] = [];
    const race = (): Race => (mode === '1v1' ? null : { to: GOALS_TO_WIN, score: [...teamGoals] });
    /** Game time the next ball comes out (0: none waiting). */
    let serveAt = 0;
    let playStart = 0;
    let lastSecondBall = 0;
    let lastAction = 0;
    let lastTick = 0;
    let stopTicks: () => void = () => {};
    let over = false;
    let introAt = 0;
    let computerWon = false;

    const sideOf = (id: string) => sides.find((s) => s.id === id);
    const open = () => [0, 1, 2, 3].map((arm) => sides.some((s) => s.arm === arm && s.lives > 0));
    const teamAlive = (team: number) => sides.some((s) => s.team === team && s.lives > 0);

    function goalViews(): GoalView[] {
      return sides.map((s) => ({
        id: s.id,
        name: s.name,
        arm: s.arm,
        team: s.team,
        tone: s.tone,
        cpu: s.cpu,
        lives: mode === '1v1' ? s.lives : 0,
        out: s.lives <= 0,
        pos: Math.round(s.pos),
        shots: s.shots,
      }));
    }

    function show(ctx: GameContext) {
      ctx.setView({
        stage: 'play',
        mode,
        lives: startLives,
        race: race(),
        goals: goalViews(),
        balls: balls.map((b) => ({ id: b.id, x: Math.round(b.p.x), y: Math.round(b.p.y), vx: Math.round(b.v.x), vy: Math.round(b.v.y), by: b.last })),
        t: Math.round(ctx.now()),
        serveAt,
        hits,
        goal: goalEvent,
      } satisfies GoalRushView);
    }

    /** Private views only change on a touch, a goal or the start: never every tick. */
    function tell(ctx: GameContext, s: Side) {
      if (s.id.startsWith(CPU_PREFIX)) return;
      ctx.setPrivateView(s.id, {
        arm: s.arm,
        axis: s.arm % 2 === 0 ? 'x' : 'y',
        tone: s.tone,
        team: s.team,
        lives: mode === '1v1' ? s.lives : 0,
        out: s.lives <= 0,
        touches: s.touches,
        conceded: s.conceded,
      } satisfies GoalRushPrivate);
    }

    function setup(ctx: GameContext) {
      const people = ctx.players().slice(0, 4);
      mode = people.length < 3 ? '1v1' : options.mode === 'solo' ? 'solo' : '2v2';
      // Two against two: teammates are neighbours, bottom + left against top + right. Three for themselves: the top is a wall.
      const arms = mode === '1v1' ? [0, 2] : mode === '2v2' ? [0, 2, 1, 3] : people.length === 3 ? [0, 1, 3] : [0, 1, 2, 3];
      teamGoals = mode === 'solo' ? arms.map(() => 0) : [0, 0];
      const used = new Set<Tone>();
      sides = arms.map((arm, i) => {
        const p = people[i];
        let tone: Tone = p ? seatTone(p.seat) : TONES[arm]!;
        if (used.has(tone)) tone = TONES.find((t) => !used.has(t))!;
        used.add(tone);
        return {
          arm,
          id: p?.id ?? `${CPU_PREFIX}${arm}`,
          name: p?.name ?? CPU_NAME[language],
          team: mode === 'solo' ? i : i % 2,
          tone,
          cpu: !p,
          lives: startLives,
          pos: 0,
          dir: 0,
          shotAt: -SHOT_COOLDOWN_MS,
          shots: 0,
          touches: 0,
          conceded: 0,
          aim: 0,
          aimAt: 0,
        };
      });
      for (const s of sides) tell(ctx, s);
    }

    /** A new ball from the middle, towards a random open goal, a little off-centre. */
    function serve(ctx: GameContext) {
      const targets = sides.filter((s) => s.lives > 0);
      const target = targets[Math.floor(ctx.random() * targets.length)] ?? sides[0]!;
      const aimAt = sidePoint(target.arm, (ctx.random() - 0.5) * 160);
      const dir = norm(sub(aimAt, { x: C, y: C }));
      balls.push({ id: ++ballId, p: { x: C, y: C }, v: mul(rotate(dir, (ctx.random() - 0.5) * 0.5), speedNow(ctx)), last: -1 });
      lastAction = ctx.now();
    }

    /** The ball's normal speed: it creeps up the longer the game goes. */
    function speedNow(ctx: GameContext) {
      const seconds = Math.max(0, (ctx.now() - playStart) / 1000);
      return Math.min(MAX_SPEED * 0.85, START_SPEED + seconds * 5);
    }

    function startPlay(ctx: GameContext) {
      ctx.newRound();
      ctx.setPhase('play');
      playStart = ctx.now();
      lastSecondBall = playStart;
      serveAt = ctx.now() + SERVE_SECONDS * 1000;
      lastTick = ctx.now();
      stopTicks = ctx.every(STEP_MS, () => tick(ctx));
      show(ctx);
    }

    function tick(ctx: GameContext) {
      const now = ctx.now();
      const dt = Math.min(0.1, Math.max(0, (now - lastTick) / 1000));
      lastTick = now;
      const online = new Map(ctx.players().map((p) => [p.id, p.connected]));
      for (const s of sides) s.cpu = !online.get(s.id);

      for (const s of sides) {
        if (s.lives <= 0) continue;
        const dir = s.cpu ? computerDir(ctx, s) : s.dir;
        s.pos = Math.max(-PADDLE_RANGE, Math.min(PADDLE_RANGE, s.pos + dir * PADDLE_SPEED * dt));
        if (s.cpu) computerShot(ctx, s);
      }

      if (serveAt > 0 && now >= serveAt) {
        serveAt = 0;
        serve(ctx);
      }
      // Now and then a second ball, while only one is in play.
      if (balls.length === 1 && serveAt === 0 && now - lastSecondBall > SECOND_BALL_EVERY * 1000) {
        lastSecondBall = now;
        serve(ctx);
      }

      const wallList = walls(open());
      for (const ball of [...balls]) {
        if (over) break; // the last goal was just scored: a second ball going in at the same moment is too late
        const step = mul(ball.v, dt / SUBSTEPS);
        for (let i = 0; i < SUBSTEPS; i++) {
          ball.p = add(ball.p, step);
          for (const s of sides) {
            if (s.lives > 0 && paddleBounce(ball, s.arm, s.pos, speedNow(ctx), (ctx.random() - 0.5) * 0.3)) {
              hits++;
              s.touches++;
              tell(ctx, s);
            }
          }
          for (const w of wallList) if (bounce(ball, w)) nudgeIfStale(ctx, ball, now);
        }
        const into = goalOf(ball, open());
        if (into >= 0) scored(ctx, ball, into);
        else if (lost(ball)) {
          balls = balls.filter((b) => b !== ball);
          if (balls.length === 0) serveAt = now + 1000;
        }
      }
      if (!over) show(ctx);
    }

    /** A long rally off the walls only: turn the ball a little towards a goal so it never goes on forever. */
    function nudgeIfStale(ctx: GameContext, ball: Ball, now: number) {
      if (now - lastAction < STALE_MS) return;
      const target = sides.filter((s) => s.lives > 0)[Math.floor(ctx.random() * sides.filter((s) => s.lives > 0).length)];
      if (!target) return;
      const want = norm(sub(sidePoint(target.arm, 0), ball.p));
      ball.v = mul(norm(add(norm(ball.v), mul(want, 0.5))), Math.max(len(ball.v), speedNow(ctx)));
      lastAction = now - STALE_MS + 1500;
    }

    function scored(ctx: GameContext, ball: Ball, arm: number) {
      const victim = sides.find((s) => s.arm === arm)!;
      const scorer = sides.find((s) => s.arm === ball.last);
      // Between two sides a ball in their goal always counts, also when they put it in themselves (or nobody touched it).
      const other = mode === 'solo' ? (scorer && scorer !== victim ? scorer.team : -1) : 1 - victim.team;
      if (mode !== '1v1') {
        if (other >= 0) teamGoals[other]!++;
      } else victim.lives = Math.max(0, victim.lives - 1);
      victim.conceded++;
      // Points: a goal on an opponent's side counts for whoever touched the ball last.
      const by = scorer && scorer.team !== victim.team ? scorer.arm : -1;
      if (scorer && by >= 0 && !scorer.id.startsWith(CPU_PREFIX)) ctx.addScore(scorer.id, GOAL_POINTS);
      goalEvent = { n: ++goals, arm, by };
      balls = balls.filter((b) => b !== ball);
      lastAction = ctx.now();
      tell(ctx, victim);
      if (victim.lives === 0 && victim.pos !== 0) victim.pos = 0;

      if (mode === '1v1' ? !teamAlive(victim.team) : other >= 0 && teamGoals[other]! >= GOALS_TO_WIN) return finish(ctx, other);
      if (balls.length === 0) serveAt = ctx.now() + SERVE_SECONDS * 1000;
    }

    function finish(ctx: GameContext, winner: number) {
      over = true;
      stopTicks();
      balls = [];
      for (const s of sides) if (s.team === winner && !s.id.startsWith(CPU_PREFIX)) ctx.addScore(s.id, mode === '1v1' ? WIN_POINTS : RACE_WIN_POINTS);
      // Only the computer on the winning team: the results say the computer won.
      computerWon = sides.every((s) => s.team !== winner || s.id.startsWith(CPU_PREFIX));
      ctx.setPhase('over', OVER_SECONDS);
      const teams = [0, 1].map((team) => ({ id: `team-${team + 1}`, members: sides.filter((s) => s.team === team).map((s) => ({ id: s.id })), score: teamGoals[team]! }));
      ctx.setView({ stage: 'over', mode, lives: startLives, race: race(), goals: goalViews(), winner, goal: goalEvent, ...(mode === '2v2' ? { teams } : {}) } satisfies GoalRushView);
    }

    // ---------- The computer ----------

    /** Slides towards where the ball will cross its goal line; back to the middle when nothing comes. */
    function computerDir(ctx: GameContext, s: Side): number {
      const now = ctx.now();
      if (now - s.aimAt > 320) {
        s.aimAt = now;
        let best: { along: number; time: number } | null = null;
        for (const b of balls) {
          const c = crossing(b, s.arm);
          if (c && (!best || c.time < best.time)) best = c;
        }
        // A small error, bigger for far balls: beatable, but it saves most easy ones.
        const error = (ctx.random() - 0.5) * (best ? Math.min(150, 50 + best.time * 110) : 0);
        s.aim = best ? Math.max(-PADDLE_RANGE, Math.min(PADDLE_RANGE, best.along + error)) : 0;
      }
      const gap = s.aim - s.pos;
      return Math.abs(gap) < 8 ? 0 : Math.sign(gap) * 0.62;
    }

    function computerShot(ctx: GameContext, s: Side) {
      for (const b of balls) {
        const coming = dot(b.v, NORMALS[s.arm]!) > 0;
        if (coming && len(sub(b.p, sidePoint(s.arm, s.pos, PADDLE_LINE))) < SHOT_REACH * 0.8 && ctx.random() < 0.08) {
          shoot(ctx, s);
          return;
        }
      }
    }

    /** Shoot: the closest ball in reach flies off hard, away from your goal. */
    function shoot(ctx: GameContext, s: Side) {
      const now = ctx.now();
      if (s.lives <= 0 || now - s.shotAt < SHOT_COOLDOWN_MS) return;
      s.shotAt = now;
      s.shots++;
      const middle = sidePoint(s.arm, s.pos, PADDLE_LINE);
      const ball = balls
        .map((b) => ({ b, d: len(sub(b.p, middle)) }))
        .filter((x) => x.d < SHOT_REACH && dot(sub(x.b.p, middle), NORMALS[s.arm]!) < BALL_RADIUS)
        .sort((a, b) => a.d - b.d)[0]?.b;
      if (!ball) return;
      const offset = Math.max(-1, Math.min(1, dot(sub(ball.p, middle), TANGENTS[s.arm]!) / SHOT_REACH));
      const dir = norm(add(mul(NORMALS[s.arm]!, -1), mul(TANGENTS[s.arm]!, offset * 0.7)));
      ball.v = mul(dir, SHOT_SPEED);
      ball.last = s.arm;
      hits++;
      s.touches++;
      tell(ctx, s);
    }

    return {
      start(ctx) {
        setup(ctx);
        introAt = ctx.now();
        ctx.setPhase('intro'); // no timer: the leader starts the game
        ctx.setView({ stage: 'intro', mode, lives: startLives, race: race(), goals: goalViews() } satisfies GoalRushView);
      },

      onInput(ctx, playerId, input) {
        if (!input || typeof input !== 'object') return;
        const phase = ctx.phase().name;
        if ('next' in input) {
          if (playerId === ctx.leaderId() && phase === 'intro' && ctx.now() - introAt > TAP_GUARD_MS) startPlay(ctx);
          return;
        }
        const s = sideOf(playerId);
        if (!s || phase !== 'play') return;
        if ('move' in input) {
          const m = (input as { move: unknown }).move;
          if (m === -1 || m === 0 || m === 1) s.dir = m;
        } else if ('shoot' in input && (input as { shoot: unknown }).shoot === true) shoot(ctx, s);
      },

      onPhaseEnd(ctx, phase) {
        if (phase === 'over') ctx.endGame({ computerWon });
      },

      onPlayerLeft(ctx, playerId) {
        // The computer takes over their goal (the tick sees they are gone).
        const s = sideOf(playerId);
        if (s) s.dir = 0;
        if (ctx.players().length === 0) ctx.endGame();
      },
    };
  },
};
