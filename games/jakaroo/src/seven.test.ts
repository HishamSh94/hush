import { it, expect } from 'vitest';
import { HOME, SAFE, TRACK, isSafe, legalMoves, newDeck, stepsToSafe, applyMove, nextSeat, type Board } from './engine.ts';
import { chooseMove } from './bot.ts';

/** Squares a marble travels from `from` to `to` (forward), Safe lane included. */
function dist(from: number, to: number, arm: number): number {
  if (isSafe(from)) return to - from;
  if (isSafe(to)) return stepsToSafe(from, arm) + (to - SAFE);
  return (to - from + TRACK) % TRACK;
}

it('every 7 the computer plays adds up to exactly 7 (short game)', () => {
  let seed = 1;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let sevens = 0, intoSafe = 0;
  for (let g = 0; g < 300; g++) {
    const b: Board = { holes: 2, seats: [0, 2].map((arm, i) => ({ id: `p${i}`, name: `P${i}`, arm, team: i as 0 | 1, marbles: [HOME, HOME] })) };
    let seat = 0;
    for (let turn = 0; turn < 400; turn++) {
      const deck = newDeck().sort(() => rnd() - 0.5);
      const hand = deck.slice(0, 4);
      const moves = legalMoves(b, seat, hand);
      const m = chooseMove(b, seat, hand, moves, rnd);
      if (hand[m.card]!.rank === '7' && (m.kind === 'forward' || m.kind === 'split')) {
        sevens++;
        const total = m.changes.reduce((n, c) => n + dist(c.from, c.to, b.seats[c.seat]!.arm), 0);
        if (m.changes.some((c) => isSafe(c.to) && !isSafe(c.from))) intoSafe++;
        if (total !== 7) throw new Error(`7 moved ${total}: ${JSON.stringify(m.changes)} board ${JSON.stringify(b.seats.map((s) => s.marbles))}`);
        if (m.kind === 'forward') expect(m.changes).toHaveLength(1);
        else expect(new Set(m.changes.map((c) => `${c.seat}.${c.marble}`)).size).toBe(2);
      }
      applyMove(b, m);
      if (b.seats.some((s) => s.marbles.every(isSafe))) break;
      seat = nextSeat(b, seat);
    }
  }
  expect(sevens).toBeGreaterThan(100);
  expect(intoSafe).toBeGreaterThan(0);
});
