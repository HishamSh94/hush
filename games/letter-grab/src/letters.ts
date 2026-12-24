// Letters: which letter an answer starts with, the hint, and the biggest group of touching letters.
import { COLUMNS, ROWS, type Cell, type TeamId } from './types.ts';

/** The answer without "the" / "ال" in front and without Arabic vowel marks. */
export const bare = (text: string) => {
  const plain = text.replace(/[\u064b-\u065f\u0670\u0640]/g, '').trim();
  const arabic = plain.replace(/^ال(?=\p{L}{2})/u, '');
  return arabic === plain ? plain.replace(/^(the|an|a) (?=\S)/i, '') : arabic;
};

/** أ إ آ ا are one letter; English in capitals. */
export const firstLetter = (text: string) => ([...bare(text)][0] ?? '').replace(/[أإآٱ]/, 'ا').toUpperCase();

/** س ل _ _ _ _ : the first two letters, and how many more. */
export const hintFor = (answer: string) => [...bare(answer)].map((ch, i) => (ch === ' ' ? ' ' : i < 2 ? ch : ''));

/** How many letters are in the team's biggest group of touching letters (side by side or above each other). */
export function biggestGroup(cells: readonly Cell[], team: TeamId): number {
  const seen = new Set<number>();
  let best = 0;
  cells.forEach((_, start) => {
    if (cells[start]!.state !== team || seen.has(start)) return;
    const todo = [start];
    seen.add(start);
    let size = 0;
    while (todo.length) {
      const at = todo.pop()!;
      size++;
      const column = at % COLUMNS;
      const near = [column > 0 ? at - 1 : -1, column < COLUMNS - 1 ? at + 1 : -1, at - COLUMNS, at + COLUMNS];
      for (const n of near) {
        if (n < 0 || n >= COLUMNS * ROWS || seen.has(n) || cells[n]?.state !== team) continue;
        seen.add(n);
        todo.push(n);
      }
    }
    best = Math.max(best, size);
  });
  return best > 1 ? best : 0;
}

/** How a letter looks on the screens: a lone ه looks like a zero, and أ is easier to read than a bare line. */
export const face = (letter: string) => (letter === 'ه' ? 'هـ' : letter === 'ا' ? 'أ' : letter);
