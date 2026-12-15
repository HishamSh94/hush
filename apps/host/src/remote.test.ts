import { describe, expect, it } from 'vitest';
import { firstBox, nextInDirection, type Box } from './remote.ts';

const box = (left: number, top: number, width = 100, height = 50): Box => ({ left, top, width, height });

// A 2 x 2 grid of buttons, and one wide button below it.
//   A B
//   C D
//   E E
const A = box(0, 0);
const B = box(200, 0);
const C = box(0, 100);
const D = box(200, 100);
const E = box(0, 200, 300);
const GRID = [A, B, C, D, E];

describe('TV remote: moving the highlight', () => {
  it('goes to the neighbour in each direction', () => {
    expect(nextInDirection(A, GRID, 'right')).toBe(1);
    expect(nextInDirection(A, GRID, 'down')).toBe(2);
    expect(nextInDirection(D, GRID, 'left')).toBe(2);
    expect(nextInDirection(D, GRID, 'up')).toBe(1);
    expect(nextInDirection(C, GRID, 'down')).toBe(4);
    expect(nextInDirection(E, GRID, 'up')).toBe(2); // C and D are equally close: the first one (reading order) wins
  });

  it('stays put when nothing is that way', () => {
    expect(nextInDirection(A, GRID, 'up')).toBe(-1);
    expect(nextInDirection(A, GRID, 'left')).toBe(-1);
    expect(nextInDirection(E, GRID, 'down')).toBe(-1);
  });

  it('prefers straight ahead over a closer button off to the side', () => {
    const from = box(0, 0);
    const far = box(0, 400); // straight below, far
    const side = box(500, 120); // a little lower, far to the side
    expect(nextInDirection(from, [far, side], 'down')).toBe(0);
  });

  it('the first arrow press goes to the top-left button', () => {
    expect(firstBox([D, B, C, A, E])).toBe(3);
    expect(firstBox([])).toBe(-1);
  });
});
