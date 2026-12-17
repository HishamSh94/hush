// The words on the phone's move buttons, in the room's language. Marbles have no numbers, so a
// marble is named by where it is. Written by the server (it knows every move), read on the phone.
import { HOME, SAFE, baseOf, isSafe, stepsToSafe, type Board, type MarbleRef, type Move } from './engine.ts';

export type LabelLanguage = 'en' | 'ar';

/** "Your marble (12 from Safe)", "Omar's marble (on Base)"; in Arabic "كرتك (12 قبل الأمان)". */
export function marbleName(board: Board, viewer: number, ref: MarbleRef, language: LabelLanguage = 'en', numbers: number[][] = []): string {
  const seat = board.seats[ref.seat]!;
  const n = numbers[ref.seat]?.[ref.marble] ?? 0;
  const no = n > 0 ? ` ${n}` : '';
  if (language === 'ar') {
    const who = ref.seat === viewer ? `كرتك${no}` : `كرة ${seat.name}${no}`;
    return `${who} (${where(board, ref, language)})`;
  }
  const who = ref.seat === viewer ? `Your marble${no}` : `${seat.name}'s marble${no}`;
  return `${who} (${where(board, ref, language)})`;
}

function where(board: Board, ref: MarbleRef, language: LabelLanguage): string {
  const seat = board.seats[ref.seat]!;
  const pos = seat.marbles[ref.marble]!;
  const ar = language === 'ar';
  if (pos === HOME) return ar ? 'في البيت' : 'at Home';
  if (isSafe(pos)) return ar ? 'في الأمان' : 'in Safe';
  if (pos === baseOf(seat.arm)) return ar ? 'على القاعدة' : 'on Base';
  return ar ? `${stepsToSafe(pos, seat.arm)} قبل الأمان` : `${stepsToSafe(pos, seat.arm)} from Safe`;
}

function knocks(board: Board, move: Move, language: LabelLanguage): string {
  if (move.knocked.length === 0) return '';
  const k = move.knocked[0]!;
  if (language === 'ar') {
    if (move.knocked.length > 1) return `، وتطيح ${move.knocked.length === 2 ? 'كرتين' : `${move.knocked.length} كرات`}!`;
    return `، وتطيح كرة ${board.seats[k.seat]!.name}!`;
  }
  if (move.knocked.length > 1) return `, knocks out ${move.knocked.length} marbles!`;
  return `, knocks out ${board.seats[k.seat]!.name}'s marble!`;
}

function goes(to: number, steps: number, back: boolean, language: LabelLanguage): string {
  if (language === 'ar') {
    if (back) return `${steps} للخلف`;
    return to >= SAFE ? 'إلى الأمان!' : `${steps} للأمام`;
  }
  if (back) return `back ${steps}`;
  return to >= SAFE ? 'into Safe!' : `forward ${steps}`;
}

/** Lower-cases "Your marble" in the middle of an English sentence. */
const inSentence = (name: string) => name.replace(/^Your/, 'your');

/** The button text for one move, as `viewer` sees it. */
export function moveLabel(board: Board, viewer: number, move: Move, language: LabelLanguage = 'en', numbers: number[][] = []): string {
  const c = move.changes;
  const name = (ref: MarbleRef) => marbleName(board, viewer, ref, language, numbers);
  const ar = language === 'ar';
  switch (move.kind) {
    case 'out': {
      const other = board.seats[c[0]!.seat]!.name;
      if (ar) return `${c[0]!.seat === viewer ? 'أخرج كرة' : `أخرج كرة ${other}`}${knocks(board, move, language)}`;
      const owner = c[0]!.seat === viewer ? 'a marble' : `${other}'s marble`;
      return `Bring out ${owner}${knocks(board, move, language)}`;
    }
    case 'forward':
    case 'back':
      return `${name(c[0]!)}: ${goes(c[0]!.to, move.steps![0]!, move.kind === 'back', language)}${knocks(board, move, language)}`;
    case 'split':
      if (ar) {
        return `${name(c[0]!)} ${partText(c[0]!.to, move.steps![0]!, language)} + ${name(c[1]!)} ${partText(c[1]!.to, move.steps![1]!, language)}${knocks(board, move, language)}`;
      }
      return `${name(c[0]!)} ${partText(c[0]!.to, move.steps![0]!, language)} + ${inSentence(name(c[1]!))} ${partText(c[1]!.to, move.steps![1]!, language)}${knocks(board, move, language)}`;
    case 'swap':
      if (ar) return `بدّل ${name(c[0]!)} مع ${name(c[1]!)}`;
      return `Swap ${inSentence(name(c[0]!))} with ${name(c[1]!)}`;
    case 'skip':
      return ar ? `اجعل ${board.seats[move.skip!]!.name} يخسر دوره` : `Make ${board.seats[move.skip!]!.name} skip a turn`;
    case 'burn':
      return ar ? 'احرق هذه الورقة' : 'Burn this card';
  }
}

function partText(to: number, steps: number, language: LabelLanguage): string {
  if (to < SAFE) return `${steps}`;
  return language === 'ar' ? `${steps} إلى الأمان` : `${steps} into Safe`;
}
