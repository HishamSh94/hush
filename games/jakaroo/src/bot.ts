// The computer player (and the move made for a person whose turn timer ran out).
// Simple priorities: a decent casual player, not a genius.
import {
  HOME,
  SAFE,
  TRACK,
  applyMove,
  baseOf,
  cloneBoard,
  isTrack,
  nextSeat,
  stepsToSafe,
  type Board,
  type Card,
  type Move,
} from './engine.ts';

/** How good a marble's spot is for its team: Home 0, out on the track 20 + how far it got, Safe 120+. */
function marbleValue(pos: number, arm: number): number {
  if (pos === HOME) return 0;
  if (pos >= SAFE) return 120 + (pos - SAFE) * 2;
  const travelled = (pos - baseOf(arm) + TRACK) % TRACK;
  return 20 + travelled;
}

function teamValue(board: Board, team: number): number {
  let total = 0;
  for (const seat of board.seats) {
    if (seat.team !== team) continue;
    for (const pos of seat.marbles) total += marbleValue(pos, seat.arm);
  }
  return total;
}

/** Own marbles standing 1 to 12 squares in front of an opponent's marble can be hit next turn. */
function danger(board: Board, team: number): number {
  let risk = 0;
  for (const seat of board.seats) {
    if (seat.team !== team) continue;
    for (const pos of seat.marbles) {
      if (!isTrack(pos) || pos === baseOf(seat.arm)) continue;
      for (const other of board.seats) {
        if (other.team === team) continue;
        for (const o of other.marbles) {
          if (!isTrack(o)) continue;
          const gap = (pos - o + TRACK) % TRACK;
          if (gap >= 1 && gap <= 12) risk += 6 + marbleValue(pos, seat.arm) / 10;
        }
      }
    }
  }
  return risk;
}

/** Cards worth keeping (bring out, special moves); plain ones are burned first. */
const KEEP: Record<Card['rank'], number> = { A: 9, K: 9, '7': 8, J: 7, '5': 6, '10': 6, '4': 5, Q: 3, '9': 2, '8': 2, '6': 2, '3': 1, '2': 1 };

export function scoreMove(board: Board, seat: number, hand: Card[], move: Move): number {
  const team = board.seats[seat]!.team;
  if (move.kind === 'burn') return -KEEP[hand[move.card]!.rank];
  if (move.kind === 'skip') {
    // Worth it when the next opponent is close to finishing.
    const target = board.seats[move.skip ?? nextSeat(board, seat)]!;
    const near = target.marbles.filter((p) => p >= SAFE || (isTrack(p) && stepsToSafe(p, target.arm) <= 13)).length;
    return 4 + near * 6 - KEEP['10'];
  }
  const after = cloneBoard(board);
  applyMove(after, move);
  const other = team === 0 ? 1 : 0;
  const gain = teamValue(after, team) - teamValue(board, team);
  const harm = teamValue(board, other) - teamValue(after, other);
  return gain + harm * 1.2 - (danger(after, team) - danger(board, team)) - KEEP[hand[move.card]!.rank] * 0.5;
}

/** The best move by the computer's priorities. `random` breaks ties so it doesn't always look the same. */
export function chooseMove(board: Board, seat: number, hand: Card[], moves: Move[], random: () => number): Move {
  let best = moves[0]!;
  let bestScore = -Infinity;
  for (const move of moves) {
    const score = scoreMove(board, seat, hand, move) + random() * 0.5;
    if (score > bestScore) {
      best = move;
      bestScore = score;
    }
  }
  return best;
}
