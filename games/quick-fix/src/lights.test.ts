import { describe, expect, it } from 'vitest';
import { FUSES } from './generator.ts';
import { sizeOf } from './hands.ts';
import { COLOURS, dealLights, makeLights } from './lights.ts';

/** Repeatable random numbers. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('the party lights puzzle', () => {
  it.each([0, 1])('level %i: the clues always give the whole answer, for 2 to 12 players', (level) => {
    const rnd = seeded(level + 5);
    let alone = 0;
    for (let n = 2; n <= 12; n++) {
      for (let i = 0; i < 150; i++) {
        const { row, answer, clues } = makeLights(level, n, rnd);
        expect(row).toHaveLength(level ? 6 : 4);
        row.forEach((s, k) => k > 0 && expect(s).not.toBe(row[k - 1]));
        // Work it out as players do: the clues, and the colour nobody mentions for the shape nobody mentions.
        const known = new Map(clues.map((c) => [c.a, c.colour]));
        const shapes = FUSES.filter((s) => !known.has(s));
        const colours = COLOURS.filter((c) => ![...known.values()].includes(c));
        expect(shapes).toHaveLength(level && n < 10 ? 1 : 0);
        expect(colours).toHaveLength(shapes.length);
        shapes.forEach((s, k) => {
          known.set(s, colours[k]!);
          expect(row).toContain(s);
        });
        expect(row.map((s) => known.get(s))).toEqual(answer);

        const hands = [...dealLights(clues, Array.from({ length: n }, (_, k) => `p${k}`), rnd).values()];
        expect(hands.every((h) => sizeOf(h) > 0)).toBe(true);
        expect(clues.length).toBe(n > 10 ? n - 5 : known.size - shapes.length);
        expect(hands.flatMap((h) => h.colours).sort()).toEqual([...COLOURS].sort());
        expect(hands.flatMap((h) => h.clues)).toHaveLength(clues.length);
        expect(hands.every((h) => h.colours.length < COLOURS.length)).toBe(true);
        alone += hands.flatMap((h) => h.clues.filter((c) => c.kind === 'means' && h.colours.includes(c.colour))).length / clues.length;
      }
    }
    expect(alone / (11 * 150)).toBeLessThan(0.15); // your own clue is rarely about your own button
  });
});
