import { describe, expect, it } from 'vitest';
import type { Note } from '@hush/sdk/sound';
import { FIXED, HURRY, LOST, SWAP, TOCK, WRONG, litNotes, wonNotes } from './sounds.ts';
import { FIXED_SECONDS } from './types.ts';

const end = (notes: readonly Note[]) => Math.max(...notes.map((n) => n.at + n.length));

describe('the sounds of Quick Fix', () => {
  it('every note can be played: a real pitch, a length, never too loud', () => {
    const all = [SWAP, HURRY, TOCK, LOST, ...Object.values(WRONG), ...Object.values(FIXED), litNotes(1), wonNotes(3, true)].flat();
    for (const n of all) {
      expect(n.freq).toBeGreaterThan(50);
      expect(n.at).toBeGreaterThanOrEqual(0);
      expect(n.length).toBeGreaterThan(0.02);
      expect(n.level).toBeLessThanOrEqual(0.35);
    }
  });

  it('each bulb sounds higher than the one before, and an odd number never breaks it', () => {
    for (let bulb = 2; bulb <= 8; bulb++) expect(litNotes(bulb)[0]!.freq).toBeGreaterThan(litNotes(bulb - 1)[0]!.freq);
    expect(litNotes(0)[0]!.freq).toBe(litNotes(1)[0]!.freq);
    expect(litNotes(20)[0]!.freq).toBe(litNotes(8)[0]!.freq);
  });

  it('is short: a swap or a bulb under half a second, a repaired machine before the next one', () => {
    expect(end(SWAP)).toBeLessThan(0.5);
    expect(end(litNotes(5))).toBeLessThan(0.5);
    for (const notes of Object.values(FIXED)) expect(end(notes)).toBeLessThan(FIXED_SECONDS - 1);
  });

  it('one more star is one more bell, a new best time adds a twinkle', () => {
    expect(wonNotes(3, false).length).toBe(wonNotes(1, false).length + 2);
    expect(wonNotes(2, true).length).toBeGreaterThan(wonNotes(2, false).length);
  });
});
