// The words on the phone's move buttons. Marbles have no numbers, so a marble is named by where it is.
import { HOME, SAFE, baseOf, isSafe, stepsToSafe, type Board, type MarbleRef, type Move } from './engine.ts';

/** "Your marble (12 from Safe)", "Omar's marble (on Base)". */
export function marbleName(board: Board, viewer: number, ref: MarbleRef): string {
  const seat = board.seats[ref.seat]!;
  const who = ref.seat === viewer ? 'Your marble' : `${seat.name}'s marble`;
  return `${who} (${where(board, ref)})`;
}

function where(board: Board, ref: MarbleRef): string {
  const seat = board.seats[ref.seat]!;
  const pos = seat.marbles[ref.marble]!;
  if (pos === HOME) return 'at Home';
  if (isSafe(pos)) return 'in Safe';
  if (pos === baseOf(seat.arm)) return 'on Base';
  return `${stepsToSafe(pos, seat.arm)} from Safe`;
}

function knocks(board: Board, move: Move): string {
  if (move.knocked.length === 0) return '';
  if (move.knocked.length > 1) return `, knocks out ${move.knocked.length} marbles!`;
  const k = move.knocked[0]!;
  return `, knocks out ${board.seats[k.seat]!.name}'s marble!`;
}

function goes(to: number, steps: number, back = false): string {
  if (back) return `back ${steps}`;
  return to >= SAFE ? 'into Safe!' : `forward ${steps}`;
}

/** The button text for one move, as `viewer` sees it. */
export function moveLabel(board: Board, viewer: number, move: Move): string {
  const c = move.changes;
  switch (move.kind) {
    case 'out': {
      const owner = c[0]!.seat === viewer ? 'a marble' : `${board.seats[c[0]!.seat]!.name}'s marble`;
      return `Bring out ${owner}${knocks(board, move)}`;
    }
    case 'forward':
    case 'back':
      return `${marbleName(board, viewer, c[0]!)}: ${goes(c[0]!.to, move.steps![0]!, move.kind === 'back')}${knocks(board, move)}`;
    case 'split':
      return `${marbleName(board, viewer, c[0]!)} ${partText(c[0]!.to, move.steps![0]!)} + ${marbleName(board, viewer, c[1]!).replace(/^Your/, 'your')} ${partText(c[1]!.to, move.steps![1]!)}${knocks(board, move)}`;
    case 'swap':
      return `Swap ${marbleName(board, viewer, c[0]!).replace(/^Your/, 'your')} with ${marbleName(board, viewer, c[1]!)}`;
    case 'skip':
      return `Make ${board.seats[move.skip!]!.name} skip a turn`;
    case 'burn':
      return 'Burn this card';
  }
}

function partText(to: number, steps: number): string {
  return to >= SAFE ? `${steps} into Safe` : `${steps}`;
}
