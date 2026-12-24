import { describe, expect, it } from 'vitest';
import { FUSES, MOST_CLUES, answers, dealGenerator, isTrue, makeGenerator, type Clue } from './generator.ts';
import { handOver } from './hands.ts';

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);
const EACH = 120;

describe('the generator puzzle', () => {
  it.each([0, 1, 2])('level %i: exactly one answer, for 2 to 10 players', (level) => {
    const rnd = seeded(level + 1);
    for (let n = 2; n <= 10; n++) {
      for (let i = 0; i < EACH; i++) {
        const { answer, start, clues } = makeGenerator(level, n, rnd);
        expect(answers(clues)).toEqual([answer]);
        expect(clues.every((c) => isTrue(c, answer))).toBe(true);
        expect(new Set(clues.map((c) => JSON.stringify(c))).size).toBe(clues.length);
        expect(clues.length).toBeGreaterThanOrEqual(Math.min(Math.max(n, 4), MOST_CLUES));
        expect(clues.length).toBeLessThanOrEqual(MOST_CLUES);
        expect([...start].sort()).toEqual([...FUSES].sort());
        expect(start.filter((f, p) => f !== answer[p]).length).toBeGreaterThanOrEqual(3);
        if (level === 0) expect(clues.some((c) => c.kind.startsWith('not'))).toBe(false);
        if (level === 2) expect(clues.some((c) => c.kind === 'at')).toBe(false);
      }
    }
  });

  it('shares everything out: everyone has something, and nobody can solve it alone', () => {
    const rnd = seeded(9);
    for (let n = 2; n <= 10; n++) {
      for (let i = 0; i < EACH; i++) {
        const { clues } = makeGenerator(i % 3, n, rnd);
        const hands = [...dealGenerator(clues, ids(n), rnd).values()];
        expect(hands).toHaveLength(n);
        expect(hands.flatMap((h) => h.clues)).toHaveLength(clues.length);
        expect(hands.flatMap((h) => h.fuses).sort()).toEqual([...FUSES].sort());
        expect(hands.filter((h) => h.lever)).toHaveLength(1);
        for (const h of hands) {
          expect(h.clues.length + h.fuses.length + (h.lever ? 1 : 0)).toBeGreaterThan(0);
          expect(answers(h.clues as Clue[]).length).toBeGreaterThan(1);
          expect(h.fuses.length).toBeLessThan(FUSES.length);
        }
      }
    }
  });

  it('a phone that is gone hands everything to the others', () => {
    const rnd = seeded(4);
    const { clues } = makeGenerator(1, 4, rnd);
    const hands = dealGenerator(clues, ids(4), rnd);
    handOver(hands, 'p0', ['p1', 'p2', 'p3']);
    expect(hands.get('p0')).toEqual({ clues: [], fuses: [], lever: false, colours: [] });
    const rest = ['p1', 'p2', 'p3'].map((id) => hands.get(id)!);
    expect(rest.flatMap((h) => h.clues)).toHaveLength(clues.length);
    expect(rest.flatMap((h) => h.fuses)).toHaveLength(5);
    expect(rest.filter((h) => h.lever)).toHaveLength(1);
  });
});
