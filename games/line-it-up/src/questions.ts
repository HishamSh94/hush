// The questions (content/<language>/line-it-up/questions.json), loaded on the server only.
import en from '../../../content/en/line-it-up/questions.json' with { type: 'json' };
import ar from '../../../content/ar/line-it-up/questions.json' with { type: 'json' };

export interface Answer {
  text: string;
  /** Other names for the same thing: "USA", "America". */
  also?: string[];
  /** Shown from the start, to guess from: a flag (flags.ts), the shape of a country (maps.ts)
   *  or a few words about a person. Then the places go from easy to hard. */
  flag?: string;
  map?: string;
  clue?: string;
}

export interface Question {
  id: string;
  /** Questions of one game come from different topics. */
  topic: string;
  question: string;
  year?: number;
  source: string;
  /** Places 1 to 6, in order. */
  answers: Answer[];
  /** Places 7 to 10, when they are known for sure. */
  near?: Answer[];
}

export interface QuestionFile {
  title: string;
  /** Real things that must never pass as a typo of something else (Iraq for Iran). */
  notTypos: string[];
  questions: Question[];
}

export type Language = 'en' | 'ar';

export const QUESTION_FILES = { en, ar } as Record<Language, QuestionFile>;
