import { describe, expect, it } from 'vitest';
import { testGame, type TestGame } from '@hush/sdk/testing';
import { APOTHEM, C, GOAL_HALF, PADDLE_RANGE, walls, bounce, goalOf, type Ball } from './arena.ts';
import { goalRush } from './rules.ts';
import { GOALS_TO_WIN, type GoalRushPrivate, type GoalRushView } from './types.ts';

const RANDOM = Array.from({ length: 997 }, (_, i) => ((i * 7919) % 997) / 997);

function start(names: string[], lives = '3', mode = 'teams') {
  const t = testGame(goalRush, names, { options: { lives, mode }, random: RANDOM });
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
    // Teammates are neighbours: bottom + left, top + right; the computer fills the 4th goal.
    expect(three.goals.map((g) => [g.arm, g.team, g.cpu])).toEqual([
      [0, 0, false],
      [2, 1, false],
      [1, 0, false],
      [3, 1, true],
    ]);
    expect(new Set(three.goals.map((g) => g.tone)).size).toBe(4);
  });

  it('phones get their goal: ◀ ▶ for top and bottom, ▲ ▼ for the sides', () => {
    const t = start(['Ali', 'Sara', 'Omar', 'Lina']);
    expect(t.privateView<GoalRushPrivate>('Ali')).toMatchObject({ arm: 0, axis: 'x', lives: 0, out: false });
    expect(start(['Ali', 'Sara']).privateView<GoalRushPrivate>('Ali')).toMatchObject({ arm: 0, lives: 3 });
    expect(t.privateView<GoalRushPrivate>('Sara')).toMatchObject({ arm: 2, axis: 'x' });
    expect(t.privateView<GoalRushPrivate>('Omar')).toMatchObject({ arm: 1, axis: 'y', team: 0 });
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
    t.letsPlay();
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
    t.letsPlay();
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
    t.letsPlay();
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
    t.letsPlay();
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
    t.letsPlay();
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

describe('Goal Rush two against two: first team to 5 goals', () => {
  it('every goal counts for the other team, no goal ever closes, and the 5th one wins', () => {
    const t = start(['Ali', 'Sara', 'Omar', 'Lina']);
    expect(view(t)).toMatchObject({ race: { to: GOALS_TO_WIN, score: [0, 0] } });
    t.letsPlay();
    const want = [0, 0];
    let seen = 0;
    run(t, 20 * 60_000, () => {
      const v = view(t);
      if (v.stage === 'intro' || !v.goal || v.goal.n === seen) return;
      // Two balls can go in at the same moment: then only the total is checked.
      if (v.goal.n === seen + 1) want[v.goal.arm <= 1 ? 1 : 0]!++;
      else want.splice(0, 2, ...v.race!.score);
      seen = v.goal.n;
      expect(v.race!.score[0]! + v.race!.score[1]!).toBe(v.goal.n);
      expect(v.race!.score).toEqual(want);
      expect(v.goals.every((g) => !g.out)).toBe(true);
    });
    const v = view(t);
    if (v.stage !== 'over') throw new Error('not over');
    expect(v.race!.score[v.winner]).toBe(GOALS_TO_WIN);
    expect(v.race!.score[1 - v.winner]).toBeLessThan(GOALS_TO_WIN);
    expect(v.teams).toEqual([
      { id: 'team-1', members: [{ id: 'Ali' }, { id: 'Omar' }], score: v.race!.score[0] },
      { id: 'team-2', members: [{ id: 'Sara' }, { id: 'Lina' }], score: v.race!.score[1] },
    ]);
    // One win bonus each, also when two balls go in at the very end.
    const all = v.goals.reduce((sum, g) => sum + t.score(g.id), 0);
    expect(all).toBeLessThanOrEqual(2 * 500 + 100 * (v.race!.score[0]! + v.race!.score[1]!));
    // The winning team is on top of the results, whoever scored.
    const points = (team: number) => v.goals.filter((g) => g.team === team).map((g) => t.score(g.id));
    expect(Math.min(...points(v.winner))).toBeGreaterThan(Math.max(...points(1 - v.winner)));
  });

  it('everyone for themselves: the last one to touch the ball gets the goal, first to 5 wins', () => {
    for (const names of [['Ali', 'Sara', 'Omar'], ['Ali', 'Sara', 'Omar', 'Lina']]) {
      const t = start(names, '3', 'solo');
      expect(view(t)).toMatchObject({ mode: 'solo', race: { to: GOALS_TO_WIN, score: names.map(() => 0) } });
      expect(view(t).goals.map((g) => g.team)).toEqual(names.map((_, i) => i));
      expect(view(t).goals.some((g) => g.cpu)).toBe(false);
      // The computer plays every goal, so the ball gets touched.
      for (const p of t.players) p.connected = false;
      t.letsPlay();
      const want = names.map(() => 0);
      let seen = 0;
      run(t, 60 * 60_000, () => {
        const v = view(t);
        if (v.stage === 'intro' || !v.goal || v.goal.n === seen) return;
        const by = v.goals.find((g) => g.arm === v.goal!.by);
        if (v.goal.n > seen + 1) want.splice(0, want.length, ...v.race!.score);
        else if (by) want[by.team]!++;
        seen = v.goal.n;
        expect(v.race!.score).toEqual(want);
      });
      const v = view(t);
      if (v.stage !== 'over') throw new Error('not over');
      expect(v.race!.score[v.winner]).toBe(GOALS_TO_WIN);
      expect(v.teams).toBeUndefined();
      const points = v.goals.map((g) => t.score(g.id));
      expect(Math.max(...points)).toBe(points[v.winner]);
      expect(t.crash).toBeUndefined();
    }
  });

  it('one against one still plays with lives', () => {
    expect(view(start(['Ali', 'Sara']))).toMatchObject({ race: null, lives: 3, goals: [{ lives: 3 }, { lives: 3 }] });
    expect(view(start(['Ali']))).toMatchObject({ race: null });
  });
});

describe('Goal Rush ball colour', () => {
  it('a new ball belongs to nobody; after a touch it belongs to the player who hit it', () => {
    const t = start(['Ali']);
    t.letsPlay();
    const owners = new Map<number, number[]>();
    const before = new Map<number, number>();
    let hitsBefore = 0;
    run(t, 60_000, () => {
      const v = view(t);
      if (v.stage !== 'play') return;
      for (const b of v.balls) {
        const list = owners.get(b.id) ?? [];
        if (list.at(-1) !== b.by) list.push(b.by);
        owners.set(b.id, list);
        // It only changes colour on a hit.
        if (before.has(b.id) && before.get(b.id) !== b.by) expect(v.hits).toBeGreaterThan(hitsBefore);
        before.set(b.id, b.by);
      }
      hitsBefore = v.hits;
    });
    expect([...owners.values()].every((list) => list[0] === -1)).toBe(true);
    expect([...owners.values()].some((list) => list.includes(2))).toBe(true); // the computer, at the top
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
