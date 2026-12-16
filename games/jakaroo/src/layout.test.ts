import { describe, expect, it } from 'vitest';
import { HOME, SAFE, TRACK, baseOf, tipOf } from './engine.ts';
import { TRACK_POINTS, hopPath, lanePoint } from './layout.ts';

describe('board drawing', () => {
  it('76 track squares, none on top of each other; Safe lanes apart from the track', () => {
    expect(TRACK_POINTS).toHaveLength(TRACK);
    const all = [...TRACK_POINTS, ...[0, 1, 2, 3].flatMap((arm) => [0, 1, 2, 3].map((h) => lanePoint(arm, h)))];
    for (let i = 0; i < all.length; i++)
      for (let j = i + 1; j < all.length; j++) {
        const [a, b] = [all[i]!, all[j]!];
        expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(30);
      }
  });
});

describe('hop paths', () => {
  it('forward square by square, round the corner of the board', () => {
    expect(hopPath(0, 74, 2, 'forward')).toEqual([74, 75, 0, 1, 2]);
  });
  it('into Safe from the entrance, and up the lane', () => {
    const tip = tipOf(0);
    expect(hopPath(0, tip - 1, SAFE + 1, 'forward')).toEqual([tip - 1, tip, SAFE, SAFE + 1]);
    expect(hopPath(0, SAFE, SAFE + 3, 'forward')).toEqual([SAFE, SAFE + 1, SAFE + 2, SAFE + 3]);
  });
  it('past the entrance when pushed by an opponent\'s 5', () => {
    const tip = tipOf(0);
    expect(hopPath(0, tip - 1, 2, 'forward')).toEqual([tip - 1, tip, 0, 1, 2]);
  });
  it('backwards with the 4; out of Home and swaps slide', () => {
    expect(hopPath(0, 1, 73, 'back')).toEqual([1, 0, 75, 74, 73]);
    expect(hopPath(0, HOME, baseOf(0), 'out')).toEqual([HOME, baseOf(0)]);
    expect(hopPath(0, 10, 40, 'swap')).toEqual([10, 40]);
  });
});
