import { describe, expect, it } from 'vitest';
import { testGame, type TestGame } from '@hush/sdk/testing';
import { APOTHEM, C, GOAL_HALF, PADDLE_RANGE, walls, bounce, goalOf, type Ball } from './arena.ts';
import { goalRush } from './rules.ts';
import { INTRO_SECONDS, type GoalRushPrivate, type GoalRushView } from './types.ts';

const RANDOM = Array.from({ length: 997 }, (_, i) => ((i * 7919) % 997) / 997);

function start(names: string[], lives = '3') {
  const t = testGame(goalRush, names, { options: { lives }, random: RANDOM });
  t.start();
  return t;
}
const view = (t: TestGame) => t.view<GoalRushView>();

/** Runs the game in 33 ms steps, calling `each` before every step; stops at the end or after `ms`. */
function run(t: TestGame, ms: number, each?: () => void) {
  for (let left = ms; left > 0 && !t.ended(); left -= 33) {
    each?.();
    t.advance(33);
  }
}

describe('Goal Rush setup', () => {
  it('1 player: against the computer; 2: one against one; 3 or 4: two against two', () => {
    expect(view(start(['Ali']))).toMatchObject({ stage: 'intro', mode: '1v1', goals: [{ id: 'Ali', arm: 0 }, { cpu: true, arm: 2 }] });
    expect(view(start(['Ali', 'Sara']))).toMatchObject({ mode: '1v1', goals: [{ arm: 0, team: 0 }, { arm: 2, team: 1 }] });
    const three = view(start(['Ali', 'Sara', 'Omar']));
    expect(three.mode).toBe('2v2');
    // Teammates sit opposite: bottom + top, left + right; the computer fills the 4th goal.
    expect(three.goals.map((g) => [g.arm, g.team, g.cpu])).toEqual([
      [0, 0, false],
      [1, 1, false],
      [2, 0, false],
      [3, 1, true],
    ]);
    expect(new Set(three.goals.map((g) => g.tone)).size).toBe(4);
  });

  it('phones get their goal: ◀ ▶ for top and bottom, ▲ ▼ for the sides', () => {
    const t = start(['Ali', 'Sara', 'Omar', 'Lina']);
    expect(t.privateView<GoalRushPrivate>('Ali')).toMatchObject({ arm: 0, axis: 'x', lives: 3 });
    expect(t.privateView<GoalRushPrivate>('Sara')).toMatchObject({ arm: 1, axis: 'y' });
  });

  it('the leader can skip the how-to-play (not by a ghost tap at once)', () => {
    const t = start(['Ali', 'Sara']);
    t.input('Ali', { next: true });
    expect(view(t).stage).toBe('intro');
    t.advance(2000);
    t.input('Sara', { next: true });
    expect(view(t).stage).toBe('intro');
    t.input('Ali', { next: true });
    expect(view(t).stage).toBe('play');
  });
});

describe('Goal Rush play', () => {
  it('the ball comes out after the countdown; paddles move with the phone and stop at the posts', () => {
    const t = start(['Ali', 'Sara']);
    t.advance(INTRO_SECONDS * 1000);
    const v = view(t);
    if (v.stage !== 'play') throw new Error('not playing');
    expect(v.balls).toEqual([]);
    expect(v.serveAt).toBeGreaterThan(v.t);
    t.input('Ali', { move: 1 });
    t.advance(3000);
    const after = view(t);
    if (after.stage !== 'play') throw new Error('not playing');
    expect(after.balls.length).toBeGreaterThan(0);
    expect(after.goals[0]!.pos).toBe(Math.round(PADDLE_RANGE));
    t.input('Ali', { move: -1 });
    t.advance(200);
    expect((view(t) as { goals: { pos: number }[] }).goals[0]!.pos).toBeLessThan(PADDLE_RANGE);
    t.input('Ali', { move: 7 } as never); // bad input: ignored
  });

  it('nobody moves: goals go in, lives drop, the game ends with a winner, and the ball never escapes', () => {
    const t = start(['Ali', 'Sara']);
    t.advance(INTRO_SECONDS * 1000);
    let maxDist = 0;
    run(t, 10 * 60_000, () => {
      const v = view(t);
      if (v.stage === 'play') for (const b of v.balls) maxDist = Math.max(maxDist, Math.hypot(b.x - C, b.y - C));
    });
    const v = view(t);
    expect(v.stage === 'over' || t.ended()).toBe(true);
    if (v.stage === 'over') {
      const loser = v.goals.find((g) => g.team !== v.winner)!;
      expect(loser.lives).toBe(0);
    }
    expect(maxDist).toBeLessThan(APOTHEM + 80);
  });

  it('the computer defends: alone against it, a player who never moves loses', () => {
    const t = start(['Ali']);
    t.advance(INTRO_SECONDS * 1000);
    run(t, 10 * 60_000);
    const v = view(t);
    expect(v.stage).toBe('over');
    if (v.stage === 'over') expect(v.winner).toBe(1);
    // The results say the computer won (not "Ali wins").
    t.advance(10_000);
    expect(t.endResult()).toEqual({ computerWon: true });
  });

  it('two computers keep the ball in play for a while (they save shots)', () => {
    // Four players, then everyone's phone "goes offline": the computer plays every goal.
    const t = start(['Ali', 'Sara', 'Omar', 'Lina']);
    for (const p of t.players) p.connected = false;
    t.advance(INTRO_SECONDS * 1000);
    let firstGoalAt = 0;
    const startAt = t.now();
    run(t, 120_000, () => {
      const v = view(t);
      if (!firstGoalAt && v.stage === 'play' && v.goal) firstGoalAt = t.now();
    });
    expect(firstGoalAt === 0 || firstGoalAt - startAt > 5000).toBe(true);
  });

  it('a goal scores 100 for whoever touched the ball last; the winners get 300 more', () => {
    const t = start(['Ali']);
    t.advance(INTRO_SECONDS * 1000);
    // Ali follows the ball and shoots whenever it is close.
    run(t, 10 * 60_000, () => {
      const v = view(t);
      if (v.stage !== 'play') return;
      const b = v.balls.find((ball) => ball.vy > 0) ?? v.balls[0];
      if (!b) return;
      const want = b.x - C;
      const me = v.goals[0]!.pos;
      t.input('Ali', { move: Math.abs(want - me) < 10 ? 0 : want > me ? 1 : -1 });
      if (b.y > 800) t.input('Ali', { shoot: true });
    });
    const v = view(t);
    expect(v.stage).toBe('over');
    if (v.stage === 'over' && v.winner === 0) expect(t.score('Ali')).toBeGreaterThanOrEqual(300 + 300);
    else expect(t.score('Ali') % 100).toBe(0);
  });
});

describe('arena', () => {
  it('a ball hitting a wall bounces back in; a closed goal is a wall', () => {
    const ball: Ball = { id: 1, p: { x: C, y: C + APOTHEM - 5 }, v: { x: 0, y: 300 }, last: -1 };
    const closed = walls([false, false, false, false]);
    expect(closed.some((w) => bounce(ball, w))).toBe(true);
    expect(ball.v.y).toBeLessThan(0);
    const inGoal: Ball = { id: 2, p: { x: C + GOAL_HALF - 30, y: C + APOTHEM + 20 }, v: { x: 0, y: 300 }, last: -1 };
    expect(goalOf(inGoal, [true, false, false, false])).toBe(0);
    expect(goalOf(inGoal, [false, false, false, false])).toBe(-1);
  });
});
