// The questions (content/<language>/letter-grab/questions.json), loaded on the server only.
import { findAnswer, keyOf, keysOf, type NamedAnswer } from '@hush/shared';
import en from '../../../content/en/letter-grab/questions.json' with { type: 'json' };
import ar from '../../../content/ar/letter-grab/questions.json' with { type: 'json' };
import { firstLetter } from './letters.ts';

export interface Question {
  id: string;
  letter: string;
  level: 'medium' | 'hard';
  question: string;
  answer: string;
  /** Other names for the same thing. One that starts with another letter gets "right idea, wrong letter". */
  also?: string[];
}

export interface QuestionFile {
  title: string;
  /** Real things that must never pass as a typo of something else. */
  notTypos: string[];
  questions: Question[];
}

export type Language = 'en' | 'ar';

export const QUESTION_FILES = { en, ar } as Record<Language, QuestionFile>;

const named = (q: Question): NamedAnswer => ({ text: q.answer, also: q.also });

/** Every real thing the questions know: typing one of these exactly is never a typo of another. */
export const knownThings = (file: QuestionFile): ReadonlySet<string> => new Set([...file.notTypos.map(keyOf), ...file.questions.flatMap((q) => keysOf(named(q)))]);

export type Verdict = 'RIGHT' | 'WRONG' | 'LETTER';

export function check(typed: string, q: Question, known: ReadonlySet<string>): Verdict {
  if (findAnswer(typed, [named(q)], known) < 0) return 'WRONG';
  const key = keyOf(typed);
  const exact = [q.answer, ...(q.also ?? [])].filter((name) => keyOf(name) === key);
  return exact.length && !exact.some((name) => firstLetter(name) === q.letter) ? 'LETTER' : 'RIGHT';
}
