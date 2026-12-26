import { describe, expect, it } from 'vitest';
import { testGame, type TestGame } from '@hush/sdk/testing';
import { TAP_GUARD_MS } from '@hush/sdk/game';
import { floatCount } from './rules.ts';
import { GAP_MS, KINDS, OWN_MAX, OWN_MIN, RISE_MS, paced, type Flyer, type Kind } from './types.ts';

const TEN = ['Ali', 'Sara', 'Omar', 'Lina', 'Rami', 'Noor', 'Huda', 'Sami', 'Dana', 'Zaid'];

/** Different "random" numbers for each seed, the same every run. */
function numbers(seed: number) {
  let s = seed;
  return Array.from({ length: 3000 }, () => {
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

/** Watches the round like a TV and taps for each player: `error` = how many too many (or too few). */
function watch(t: TestGame, error: Record<string, number> = {}) {
  const seen = new Map<number, Flyer & { at: number }>();
  const owners: Record<string, Kind> = t.view().owners;
  const left = { ...error };
  while (t.view().stage !== 'result') {
    if (t.view().stage === 'fly') {
      for (const f of t.view().flyers as Flyer[]) {
        if (seen.has(f.id)) continue;
        seen.set(f.id, { ...f, at: t.now() });
        for (const p of t.players) {
          if (owners[p.id] !== f.kind) continue;
          if ((left[p.id] ?? 0) < 0) left[p.id]!++;
          else t.input(p.id, { tap: t.view().round });
        }
        t.advance(70); // two of the same kind at once: two taps, a moment apart
      }
    }
    t.advance(30);
  }
  return [...seen.values()];
}

describe('Float Count', () => {
  it('rules, then your object, then the objects, then the results and the end', () => {
    const t = testGame(floatCount, ['Ali', 'Sara']);
    t.start();
    t.advance(600_000); // no timer: the rules stay until the leader starts
    expect(t.view()).toEqual({ stage: 'intro', total: 1 });
    t.input('Sara', { next: true });
    expect(t.view().stage).toBe('intro');
    t.letsPlay();
    expect(t.view().stage).toBe('ready');
    t.advance(7_000);
    expect(t.view().stage).toBe('fly');
    watch(t);
    expect(t.rounds).toBe(1);
    t.input('Ali', { next: true }); // a finger still on the button: ignored
    expect(t.ended()).toBe(false);
    t.advance(TAP_GUARD_MS);
    t.input('Ali', { next: true });
    expect(t.ended()).toBe(true);
  });

  it('ten players: ten different objects, each coming 5 to 9 times', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const t = begin(TEN, { seed });
      expect(new Set(Object.values(t.view().owners)).size).toBe(10);
      const seen = watch(t);
      for (const row of t.view().rows) {
        expect(row.real).toBeGreaterThanOrEqual(OWN_MIN);
        expect(row.real).toBeLessThanOrEqual(OWN_MAX);
        expect(seen.filter((f) => f.kind === row.kind).length).toBe(row.real); // what the TV showed is what counts
        expect(row).toMatchObject({ counted: row.real, points: 500, place: 1 });
      }
      expect(t.view().flew).toBe(seen.length);
    }
  });

  it('with two players the other eight kinds float by too, about a minute in all', () => {
    const t = begin(['Ali', 'Sara']);
    const from = t.now();
    const seen = watch(t);
    expect(new Set(seen.map((f) => f.kind)).size).toBe(KINDS.length);
    expect(seen.length).toBe(45);
    expect(t.now() - from).toBeGreaterThan(35_000);
    expect(t.now() - from).toBeLessThan(75_000);
  });

  it('starts slow and gets faster; never more than two start together, never on top of each other', () => {
    const t = begin(TEN.slice(0, 4));
    const seen = watch(t);
    expect(seen[0]!.ms).toBe(RISE_MS.slow);
    expect(seen.at(-1)!.ms).toBeLessThan(RISE_MS.slow / 2);
    for (let i = 1; i < seen.length; i++) expect(seen[i]!.ms).toBeLessThanOrEqual(seen[i - 1]!.ms);
    const byStart = new Map<number, Flyer[]>();
    for (const f of seen) byStart.set(f.ms, [...(byStart.get(f.ms) ?? []), f]);
    const groups = [...byStart.values()];
    expect(groups.some((g) => g.length === 2)).toBe(true);
    for (const g of groups) expect(new Set(g.map((f) => f.x)).size).toBe(g.length);
    expect(paced(GAP_MS, 0)).toBe(1900);
    expect(paced(GAP_MS, 1)).toBe(600);
  });

  it('points by how far off: perfect 500, then 300, 200, 100, nothing', () => {
    const t = begin(['Ali', 'Sara', 'Omar', 'Lina', 'Rami']);
    watch(t, { Sara: -1, Omar: -2, Lina: -3, Rami: -4 });
    expect(t.view().rows.map((r: any) => [r.name, r.place, r.points])).toEqual([
      ['Ali', 1, 500], ['Sara', 2, 300], ['Omar', 3, 200], ['Lina', 4, 100], ['Rami', 5, 0],
    ]);
    expect(t.score('Omar')).toBe(200);
  });

  it('one tap = one: taps before the start, bounces and old rounds do not count; the phone knows its count', () => {
    const t = begin(['Ali']);
    t.input('Ali', { tap: 1 }); // still "your object"
    t.advance(7_100);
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
      before = t.view().owners;
      watch(t);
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
    t.advance(2_500);
    expect(JSON.stringify(t.view())).not.toBe(view);
  });

  it('someone who joins during a round waits for the next one; someone who leaves is not in the results', () => {
    const t = begin(['Ali', 'Sara', 'Omar'], { rounds: '3' });
    t.advance(9_000);
    t.players.push({ id: 'Late', name: 'Late', seat: 4, connected: true });
    t.input('Late', { tap: 1 });
    t.leave('Omar');
    watch(t);
    expect(t.view().rows.map((r: any) => r.id).sort()).toEqual(['Ali', 'Sara']);
    t.advance(15_000);
    expect(t.view().owners.Late).toBeTruthy();
  });
});
