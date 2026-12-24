import { describe, expect, it } from 'vitest';
import { testGame, type TestGame } from '@hush/sdk/testing';
import { ALL_ORDERS, FUSES, isTrue, type Clue, type Fuse } from './generator.ts';
import { quickFix } from './rules.ts';
import { PARTY_SECONDS, WRONG_SECONDS, clock, starsFor } from './types.ts';

const RANDOM = Array.from({ length: 5000 }, (_, i) => (i * 0.6180339887) % 1);

function play(names = ['Ali', 'Sara', 'Omar'], memory?: Record<string, unknown>) {
  const t = testGame(quickFix, names, { random: RANDOM, memory });
  t.start();
  t.letsPlay();
  t.advance(1600);
  return t;
}
const all = (t: TestGame) => t.players.map((p) => ({ id: p.id, ...t.privateView(p.id) }));
const lever = (t: TestGame) => all(t).find((h) => h.lever)!.id;
const holder = (t: TestGame, fuse: Fuse) => all(t).find((h) => h.fuses.includes(fuse))!.id;
const machine = (t: TestGame) => t.view().machine;
const left = (t: TestGame) => Math.round((t.phase().endsAt - t.now()) / 1000);
/** What a good team does: put all the clues together. */
function solution(t: TestGame): Fuse[] {
  const clues = all(t).flatMap((h) => h.clues) as Clue[];
  const fits = ALL_ORDERS.filter((o) => clues.every((c) => isTrue(c, o)));
  expect(fits).toHaveLength(1);
  return [...fits[0]!];
}
function arrange(t: TestGame) {
  solution(t).forEach((fuse, to) => {
    if (t.view().order[to] !== fuse) t.input(holder(t, fuse), { fuse, to, machine: machine(t) });
  });
}
function fix(t: TestGame) {
  arrange(t);
  t.input(lever(t), { pull: machine(t) });
}

describe('Quick Fix', () => {
  it('waits for the leader, then starts one clock', () => {
    const t = testGame(quickFix, ['Ali', 'Sara'], { random: RANDOM });
    t.start();
    t.advance(600_000);
    expect(t.phase()).toEqual({ name: 'intro', endsAt: 0 });
    t.input('Sara', { next: true });
    expect(t.phase().name).toBe('intro');
    t.input('Ali', { next: true });
    expect(t.phase().name).toBe('play');
    expect(left(t)).toBe(PARTY_SECONDS);
  });

  it('three machines fixed: the party is saved, with stars and the best of the evening', () => {
    const memory = {};
    const t = play(undefined, memory);
    let had = '';
    for (let m = 1; m <= 3; m++) {
      expect(lever(t)).not.toBe(had); // somebody new starts each generator
      had = lever(t);
      expect(machine(t)).toBe(m);
      t.advance(20_000);
      fix(t);
      if (m < 3) {
        expect(t.view().stage).toBe('fixed');
        t.advance(5000 + 1600);
      }
    }
    // 1.6 s of guard before each machine's first tap, and 20 s of play each. The celebrations cost nothing.
    expect(t.view()).toMatchObject({ stage: 'won', won: true, stars: 3, newBest: false });
    expect(t.view().left).toBe(Math.floor(PARTY_SECONDS - 3 * 21.6));
    expect(memory).toEqual({ best: t.view().left });
    t.advance(1600);
    t.input('Ali', { next: true });
    expect(t.ended()).toBe(true);
    expect(t.crash).toBeUndefined();
  });

  it('a wrong order costs 15 seconds, once for a double tap', () => {
    const t = play();
    const before = left(t);
    const who = lever(t);
    t.input(who, { pull: 1 });
    t.input(who, { pull: 1 });
    expect(left(t)).toBe(before - WRONG_SECONDS);
    expect(t.view().news).toMatchObject({ kind: 'wrong', by: who });
    t.advance(1600);
    t.input(who, { pull: 1 });
    expect(left(t)).toBeLessThanOrEqual(before - 2 * WRONG_SECONDS);
  });

  it('the clock at zero, or a wrong try with too little time: lost, and the TV shows the answer', () => {
    const t = play();
    const answer = solution(t);
    t.advance(PARTY_SECONDS * 1000);
    expect(t.view()).toMatchObject({ stage: 'lost', won: false, answer });
    t.advance(60_000);
    expect(t.ended()).toBe(true);

    const u = play();
    u.advance((PARTY_SECONDS - 12) * 1000);
    u.input(lever(u), { pull: 1 });
    expect(u.view().stage).toBe('lost');
  });

  it('only the holder moves a fuse, and only on this machine', () => {
    const t = play();
    const [first] = t.view().order as Fuse[];
    const owner = holder(t, first!);
    const other = t.players.find((p) => p.id !== owner)!.id;
    const before = t.view().order;
    t.input(other, { fuse: first, to: 2, machine: 1 });
    t.input(owner, { fuse: first, to: 2, machine: 2 });
    t.input(owner, { fuse: first, to: 9, machine: 1 });
    t.input(owner, { fuse: first, to: 1.5, machine: 1 });
    t.input(other === lever(t) ? owner : other, { pull: 1 });
    expect(t.view().order).toEqual(before);
    t.input(owner, { fuse: first, to: 2, machine: 1 });
    expect(t.view().order).toEqual([before[2], before[1], before[0], before[3], before[4]]);
  });

  it('never shows the answer or the clues on the shared screen while playing', () => {
    const t = play();
    expect(Object.keys(t.view()).sort()).toEqual(['machine', 'machines', 'news', 'order', 'stage']);
  });

  it('a phone offline for 10 seconds gives its clues and buttons away, and gets new ones at the next machine', () => {
    const t = play();
    const answer = solution(t);
    t.players[1]!.connected = false;
    t.advance(8000);
    expect(t.privateView('Sara').clues.length).toBeGreaterThan(0);
    t.advance(5000);
    expect(t.privateView('Sara')).toMatchObject({ clues: [], fuses: [], lever: false });
    expect(solution(t)).toEqual(answer);
    expect(all(t).flatMap((h) => h.fuses).sort()).toEqual([...FUSES].sort());
    t.players[1]!.connected = true;
    fix(t);
    t.advance(6600);
    expect(t.privateView('Sara').clues.length).toBeGreaterThan(0);
  });

  it('a player who leaves gives everything away; with one left the game ends', () => {
    const t = play();
    const answer = solution(t);
    t.leave('Omar');
    expect(solution(t)).toEqual(answer);
    fix(t);
    expect(t.view().stage).toBe('fixed');
    t.leave('Sara');
    expect(t.view()).toEqual({ stage: 'alone', won: false });
    expect(t.ended()).toBe(true);
  });

  it('works with 2 and with 10 players', () => {
    for (const n of [2, 10]) {
      const t = play(Array.from({ length: n }, (_, i) => `P${i}`));
      fix(t);
      expect(t.view().stage).toBe('fixed');
    }
  });

  it('stars and the clock', () => {
    expect([121, 120, 61, 60, 0].map(starsFor)).toEqual([3, 2, 2, 1, 1]);
    expect([0, 9, 60, 102].map(clock)).toEqual(['0:00', '0:09', '1:00', '1:42']);
  });
});
