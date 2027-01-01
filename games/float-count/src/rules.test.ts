import { describe, expect, it } from 'vitest';
import { testGame, type TestGame } from '@hush/sdk/testing';
import { TAP_GUARD_MS } from '@hush/sdk/game';
import { floatCount } from './rules.ts';
import { planRound, type Step } from './plan.ts';
import { BURST, JUMP_MS, KINDS, SHORTEST_JUMP_MS, worth, type Flyer, type Kind, type Mode } from './types.ts';

const TEN = ['Ali', 'Sara', 'Omar', 'Lina', 'Rami', 'Noor', 'Huda', 'Sami', 'Dana', 'Zaid'];

/** Different "random" numbers for each seed, the same every run. */
function numbers(seed: number) {
  let s = seed;
  return Array.from({ length: 6000 }, () => {
    s = (s * 48271) % 2147483647;
    return s / 2147483647;
  });
}

function begin(names: string[], { rounds = '1', seed = 7 } = {}) {
  const t = testGame(floatCount, names, { options: { rounds }, random: numbers(seed) });
  t.start();
  t.letsPlay();
  return t;
}

/** Watches the round like a TV and taps for each player: `error` = how many too few. */
function watch(t: TestGame, error: Record<string, number> = {}) {
  const seen = new Map<number, Flyer & { at: number; surprise: string | null }>();
  const left = { ...error };
  while (!['count', 'result'].includes(t.view().stage)) {
    if (t.view().stage === 'fly') {
      const { flyers, surprise, owners, round } = t.view() as { flyers: Flyer[]; surprise: string | null; owners: Record<string, Kind>; round: number };
      const now = t.now();
      const fresh = flyers.filter((f) => !seen.has(f.id));
      for (const f of fresh) {
        seen.set(f.id, { ...f, at: now - f.age, surprise });
        for (let i = 0; i < worth(f); i++) {
          for (const p of t.players) {
            if (owners[p.id] !== f.kind) continue;
            if ((left[p.id] ?? 0) < 0) left[p.id]!++;
            else t.input(p.id, { tap: round });
          }
          t.advance(60); // two of yours at once: two taps, a moment apart
        }
      }
    }
    t.advance(20);
  }
  return [...seen.values()];
}

const toResults = (t: TestGame) => {
  while (t.view().stage === 'count') t.advance(100);
};

/** The plan of many different rounds. */
const plans = (names: string[], mode: Mode) =>
  Array.from({ length: 40 }, (_, seed) => {
    const list = numbers(seed + 1);
    let i = 0;
    return planRound(() => list[i++ % list.length]!, Object.fromEntries(names.map((name, n) => [name, KINDS[n]!])), mode);
  });
const groupsOf = (steps: Step[]) => steps.filter((s) => s.type === 'group');

describe("Don't Blink", () => {
  it('rules, then your object, then the objects, then the results and the end', () => {
    const t = testGame(floatCount, ['Ali', 'Sara'], { options: { rounds: '1' } });
    t.start();
    t.advance(600_000); // no timer: the rules stay until the leader starts
    expect(t.view()).toEqual({ stage: 'intro', total: 1 });
    t.input('Sara', { next: true });
    expect(t.view().stage).toBe('intro');
    t.letsPlay();
    expect(t.view().stage).toBe('ready');
    t.advance(9_000);
    expect(t.view().stage).toBe('fly');
    watch(t);
    toResults(t);
    expect(t.rounds).toBe(1);
    t.input('Ali', { next: true }); // a finger still on the button: ignored
    expect(t.ended()).toBe(false);
    t.advance(TAP_GUARD_MS);
    t.input('Ali', { next: true });
    expect(t.ended()).toBe(true);
  });

  it('whoever taps for what the TV shows is perfect: tricks, surprises and the switch included', () => {
    for (const names of [TEN, ['Ali']]) {
      for (let seed = 1; seed <= 12; seed++) {
        const t = begin(names, { rounds: '3', seed });
        for (let round = 1; round <= 3; round++) {
          expect(new Set(Object.values(t.view().owners)).size).toBe(names.length);
          const seen = watch(t);
          toResults(t);
          expect(t.view().rows.length).toBe(names.length);
          for (const row of t.view().rows) {
            expect(row).toMatchObject({ counted: row.real, points: 500, place: 1 });
            expect(row.real).toBeGreaterThanOrEqual(5);
            expect(row.real).toBeLessThanOrEqual(12);
          }
          expect(t.view().flew).toBe(seen.length);
          t.advance(15_000);
        }
        expect(t.crash).toBeUndefined();
        expect(t.ended()).toBe(true);
      }
    }
  });

  it('a round takes one to two minutes', () => {
    for (const names of [['Ali'], ['Ali', 'Sara'], TEN]) {
      const t = begin(names, { rounds: '3' });
      for (let round = 1; round <= 3; round++) {
        const from = t.now();
        watch(t);
        toResults(t);
        const seconds = (t.now() - from) / 1000;
        expect(seconds).toBeGreaterThan(45);
        expect(seconds).toBeLessThan(120);
        t.advance(15_000);
      }
    }
  });

  it('starts slow and gets faster; up to 4 together, never two in the same place, always long enough to see', () => {
    for (const rounds of ['1', '3']) {
      const t = begin(TEN.slice(0, 4), { rounds });
      const seen = watch(t);
      const byStart = new Map<number, typeof seen>();
      for (const f of seen) byStart.set(f.at, [...(byStart.get(f.at) ?? []), f]);
      const groups = [...byStart.values()];
      for (const g of groups) {
        expect(new Set(g.map((f) => f.x)).size).toBe(g.length);
        expect(g.length).toBeLessThanOrEqual(g[0]!.surprise === 'burst' ? BURST : 4);
      }
      expect(groups[0]!.length).toBeLessThanOrEqual(rounds === '3' ? 2 : 3);
      expect(groups.filter((g) => g.length >= 3).length).toBeGreaterThanOrEqual(5);
      const plain = seen.filter((f) => !f.move);
      expect(Math.min(...seen.map((f) => f.ms))).toBeGreaterThanOrEqual(SHORTEST_JUMP_MS);
      expect(plain[0]!.ms).toBeGreaterThan(plain.at(-1)!.ms * 0.9);
      expect(Math.max(...plain.map((f) => f.ms))).toBeLessThanOrEqual(JUMP_MS.slow * 1.1);
    }
  });

  it('tricks: none in the warm-up; later one ×2 and one fake for everyone', () => {
    for (const steps of plans(TEN, 1)) expect(groupsOf(steps).flatMap((g) => g.looks).some((l) => l.mark)).toBe(false);
    for (const steps of plans(TEN, 2)) {
      const looks = groupsOf(steps).flatMap((g) => g.looks);
      for (const kind of KINDS.slice(0, TEN.length)) { // the ones somebody owns
        expect(looks.filter((l) => l.kind === kind && l.mark === 'gold').length).toBe(1);
        expect(looks.filter((l) => l.kind === kind && l.mark === 'fake').length).toBe(1);
      }
    }
  });

  it('surprises: all different, the TV is empty before each, and nothing hides behind the clouds for good', () => {
    for (const mode of [1, 2, 3] as const) {
      for (const steps of plans(['Ali', 'Sara'], mode)) {
        const names = steps.flatMap((s) => (s.type === 'surprise' ? [s.surprise] : []));
        expect(names.length).toBe(mode + 1);
        expect(new Set(names).size).toBe(names.length);
        for (const g of groupsOf(steps)) {
          if (g.surprise === 'clouds') for (const l of g.looks) expect(l.up >= 85 && !l.move).toBe(true);
          expect(g.looks.every((l) => !!l.drop === (g.surprise === 'upside'))).toBe(true);
        }
      }
    }
    const t = begin(['Ali', 'Sara']);
    const seen = watch(t);
    seen.forEach((f, i) => {
      if (!f.surprise || seen[i - 1]?.surprise === f.surprise) return;
      for (const before of seen.slice(0, i)) if (before.surprise !== f.surprise) expect(before.at + before.ms).toBeLessThanOrEqual(f.at);
    });
  });

  it('the first two rounds show all five surprises', () => {
    const t = begin(['Ali'], { rounds: '3' });
    const met = new Set<string>();
    for (let round = 1; round <= 2; round++) {
      for (const f of watch(t)) if (f.surprise) met.add(f.surprise);
      toResults(t);
      t.advance(15_000);
    }
    expect(met.size).toBe(5);
  });

  it('the switch: everyone gets a new object and keeps their number', () => {
    const t = begin(['Ali', 'Sara', 'Omar'], { rounds: '3' });
    for (let round = 1; round <= 2; round++) {
      watch(t);
      toResults(t);
      t.advance(15_000);
    }
    const before = t.view().owners;
    while (t.view().stage !== 'switch') {
      if (t.view().stage === 'fly') t.input('Ali', { tap: 3 });
      t.advance(1_000);
    }
    const counted = t.privateView('Ali').taps;
    expect(counted).toBeGreaterThan(0);
    for (const p of t.players) expect(t.view().owners[p.id]).not.toBe(before[p.id]);
    t.input('Ali', { tap: 3 }); // looking at the new object: not counted
    t.advance(6_100);
    expect(t.view().stage).toBe('fly');
    expect(t.privateView('Ali').taps).toBe(counted);
    t.input('Ali', { tap: 3 });
    expect(t.privateView('Ali').taps).toBe(counted + 1);
  });

  it('counting up: the right number is a secret until the count gets there', () => {
    const t = begin(['Ali', 'Sara']);
    watch(t);
    const numbersSeen = new Set<number>();
    while (t.view().stage === 'count') {
      const { step, rows } = t.view();
      numbersSeen.add(step);
      for (const row of rows) if (row.real !== null) expect(row.real).toBeLessThanOrEqual(step);
      expect(t.score('Ali')).toBe(0);
      t.advance(50);
    }
    expect(numbersSeen.size).toBe(Math.max(...t.view().rows.map((r: any) => r.real)) + 1);
    expect(t.score('Ali')).toBe(500);
  });

  it('points by how far off: perfect 500, then 300, 200, 100, nothing', () => {
    const t = begin(['Ali', 'Sara', 'Omar', 'Lina', 'Rami']);
    watch(t, { Sara: -1, Omar: -2, Lina: -3, Rami: -4 });
    toResults(t);
    expect(t.view().rows.map((r: any) => [r.name, r.place, r.points])).toEqual([
      ['Ali', 1, 500], ['Sara', 2, 300], ['Omar', 3, 200], ['Lina', 4, 100], ['Rami', 5, 0],
    ]);
    expect(t.score('Omar')).toBe(200);
  });

  it('one tap = one: taps before the start, bounces and old rounds do not count; the phone knows its count', () => {
    const t = begin(['Ali']);
    t.input('Ali', { tap: 1 }); // still "your object"
    t.advance(9_100);
    t.input('Ali', { tap: 1 });
    t.advance(20);
    t.input('Ali', { tap: 1 }); // bounced
    t.input('Ali', { tap: 2 });
    t.input('Ali', { tap: 'x' });
    expect(t.privateView('Ali')).toEqual({ round: 1, taps: 1 });
    t.advance(100);
    t.input('Ali', { tap: 1 });
    expect(t.privateView('Ali')).toEqual({ round: 1, taps: 2 });
  });

  it('three rounds: a new object every time', () => {
    const t = begin(TEN.slice(0, 6), { rounds: '3' });
    let before: Record<string, Kind> = {};
    for (let round = 1; round <= 3; round++) {
      expect(t.view()).toMatchObject({ stage: 'ready', round });
      for (const p of t.players) expect(t.view().owners[p.id]).not.toBe(before[p.id]);
      watch(t);
      before = t.view().owners; // after a switch: the last one they had
      toResults(t);
      t.advance(15_000);
    }
    expect(t.ended()).toBe(true);
  });

  it('a pause stops the objects; nobody loses one', () => {
    const t = begin(['Ali', 'Sara']);
    t.advance(12_000);
    const view = JSON.stringify(t.view());
    t.session.pause();
    t.advance(60_000);
    expect(JSON.stringify(t.view())).toBe(view);
    t.session.resume();
    t.advance(6_000); // longer than any wait for an empty TV
    expect(JSON.stringify(t.view())).not.toBe(view);
  });

  it('someone who joins during a round waits for the next one; someone who leaves is not in the results', () => {
    const t = begin(['Ali', 'Sara', 'Omar'], { rounds: '3' });
    t.advance(11_000);
    t.players.push({ id: 'Late', name: 'Late', seat: 4, connected: true });
    t.input('Late', { tap: 1 });
    t.leave('Omar');
    watch(t);
    toResults(t);
    expect(t.view().rows.map((r: any) => r.id).sort()).toEqual(['Ali', 'Sara']);
    t.advance(15_000);
    expect(t.view().owners.Late).toBeTruthy();
  });
});
