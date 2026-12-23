// Is what the captain typed one of the answers? Small typos, "the" / "ال" and other names for the same thing count.
import { answerKey } from '@hush/shared';
import type { Answer, QuestionFile } from './questions.ts';

/** One key for comparing: no spaces, no plural s, so "sea horses" = "seahorse". */
export const keyOf = (text: string) =>
  answerKey(text)
    .split(' ')
    .map((w) => (w.length > 3 ? w.replace(/s$/, '') : w))
    .join('');

/** How many typos a word this long may have: none in tiny words. */
const allowed = (length: number) => (length <= 3 ? 0 : length <= 7 ? 1 : length <= 11 ? 2 : 3);

/** Typos between two words: a letter missing, extra, wrong, or two neighbours swapped. */
export function typos(a: string, b: string): number {
  const x = [...a];
  const y = [...b];
  let before: number[] = [];
  let last = y.map((_, j) => j).concat(y.length);
  for (let i = 1; i <= x.length; i++) {
    const row = [i];
    for (let j = 1; j <= y.length; j++) {
      const same = x[i - 1] === y[j - 1] ? 0 : 1;
      let best = Math.min(last[j]! + 1, row[j - 1]! + 1, last[j - 1]! + same);
      if (i > 1 && j > 1 && x[i - 1] === y[j - 2] && x[i - 2] === y[j - 1]) best = Math.min(best, before[j - 2]! + 1);
      row.push(best);
    }
    before = last;
    last = row;
  }
  return last[y.length]!;
}

/** Spellings that sound the same: Charly = Charlie, Filipines = Philippines. */
const sound = (key: string) =>
  key
    .replace(/ie|ey/g, 'y')
    .replace(/ph/g, 'f')
    .replace(/ck/g, 'k')
    .replace(/([^\d])\1/g, '$1');

const digits = (key: string) => key.replace(/\D/g, '');
const keysOf = (answer: Answer) => [answer.text, ...(answer.also ?? [])].map(keyOf);

/** Every real thing the questions of a language know: typing one of these exactly is never a typo of another. */
export function knownThings(file: QuestionFile): ReadonlySet<string> {
  const known = new Set(file.notTypos.map(keyOf));
  for (const q of file.questions) for (const a of [...q.answers, ...(q.near ?? [])]) for (const key of keysOf(a)) known.add(key);
  return known;
}

/** The index in `answers` of what was typed, or -1. */
export function findAnswer(typed: string, answers: readonly Answer[], known: ReadonlySet<string>): number {
  const key = keyOf(typed);
  if (!key) return -1;
  const exact = answers.findIndex((a) => keysOf(a).includes(key));
  if (exact >= 0 || known.has(key)) return exact;
  let found = -1;
  let fewest = Infinity;
  answers.forEach((answer, i) => {
    for (const name of keysOf(answer)) {
      // Numbers must be right: "Toy Story 3" is not a typo of "Toy Story 2".
      if (digits(name) !== digits(key)) continue;
      const n = Math.min(typos(key, name), typos(sound(key), sound(name)));
      if (n > allowed(Math.min(name.length, key.length))) continue;
      if (n < fewest) [found, fewest] = [i, n];
      else if (n === fewest && found !== i) found = -1; // as close to two answers: no guess
    }
  });
  return found;
}
