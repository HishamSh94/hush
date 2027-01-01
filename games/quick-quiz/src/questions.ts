// The question files (content/<language>/quick-quiz/<category>.json), loaded on the server only.
// In each question the FIRST answer is the right one; the game shuffles them.
import enFootball from '../../../content/en/quick-quiz/football.json' with { type: 'json' };
import enGeneral from '../../../content/en/quick-quiz/general.json' with { type: 'json' };
import enMovies from '../../../content/en/quick-quiz/movies.json' with { type: 'json' };
import enMusic from '../../../content/en/quick-quiz/music.json' with { type: 'json' };
import enGeography from '../../../content/en/quick-quiz/geography.json' with { type: 'json' };
import enFood from '../../../content/en/quick-quiz/food.json' with { type: 'json' };
import enScience from '../../../content/en/quick-quiz/science.json' with { type: 'json' };
import enArab from '../../../content/en/quick-quiz/arab-world.json' with { type: 'json' };
import enKids from '../../../content/en/quick-quiz/kids.json' with { type: 'json' };
import enGulf from '../../../content/en/quick-quiz/gulf.json' with { type: 'json' };
import arFootball from '../../../content/ar/quick-quiz/football.json' with { type: 'json' };
import arGeneral from '../../../content/ar/quick-quiz/general.json' with { type: 'json' };
import arMovies from '../../../content/ar/quick-quiz/movies.json' with { type: 'json' };
import arMusic from '../../../content/ar/quick-quiz/music.json' with { type: 'json' };
import arGeography from '../../../content/ar/quick-quiz/geography.json' with { type: 'json' };
import arFood from '../../../content/ar/quick-quiz/food.json' with { type: 'json' };
import arScience from '../../../content/ar/quick-quiz/science.json' with { type: 'json' };
import arArab from '../../../content/ar/quick-quiz/arab-world.json' with { type: 'json' };
import arKids from '../../../content/ar/quick-quiz/kids.json' with { type: 'json' };
import arGulf from '../../../content/ar/quick-quiz/gulf.json' with { type: 'json' };
import { switchedOn, type GameOptions } from '@hush/sdk/game';
import type { ContentEntry } from '@hush/shared';
import type { Dir } from './types.ts';

/** How hard a question is. The leader picks Easy (easy only) or Hard (medium and hard). */
export type QuestionLevel = 'easy' | 'medium' | 'hard';
export type LevelChoice = 'easy' | 'hard';
export const LEVELS: readonly QuestionLevel[] = ['easy', 'medium', 'hard'];

export interface Question {
  id: string;
  level: QuestionLevel;
  question: string;
  answers: string[];
}

export interface QuestionFile {
  title: string;
  questions: Question[];
}

export type Language = 'en' | 'ar';
export const CATEGORIES = ['general', 'football', 'movies', 'music', 'geography', 'food', 'science', 'arab-world', 'gulf', 'kids'] as const;
export type Category = (typeof CATEGORIES)[number];

// JSON files type "level" as any string; the content test checks every level is one of LEVELS.
const file = (f: { title: string; questions: { id: string; level: string; question: string; answers: string[] }[] }) => f as QuestionFile;

export const QUESTION_FILES: Record<Language, Record<Category, QuestionFile>> = {
  en: {
    general: file(enGeneral),
    football: file(enFootball),
    movies: file(enMovies),
    music: file(enMusic),
    geography: file(enGeography),
    food: file(enFood),
    science: file(enScience),
    'arab-world': file(enArab),
    kids: file(enKids),
    gulf: file(enGulf),
  },
  ar: {
    general: file(arGeneral),
    football: file(arFootball),
    movies: file(arMovies),
    music: file(arMusic),
    geography: file(arGeography),
    food: file(arFood),
    science: file(arScience),
    'arab-world': file(arArab),
    kids: file(arKids),
    gulf: file(arGulf),
  },
};

const MIX_TITLE: Record<Language, string> = { en: 'Mix', ar: 'منوّعات' };

export const directionOf = (language: Language): Dir => (language === 'ar' ? 'rtl' : 'ltr');

/** Easy: easy questions only. Hard: medium and hard ones. */
export const fitsLevel = (q: Question, choice: LevelChoice) => (choice === 'easy' ? q.level === 'easy' : q.level !== 'easy');

/** Everything, for the owner's dashboard. */
export const allContent = (language: Language): ContentEntry[] =>
  Object.entries(QUESTION_FILES[language]).flatMap(([category, f]) => f.questions.map((q) => ({ id: q.id, text: q.question, answer: q.answers[0]!, category, level: q.level })));

/** All questions for the leader's choice ('mix' = every category that is switched on, see `options`) and level, and the title to show. */
export function questionsFor(
  language: Language,
  category: Category | 'mix',
  level: LevelChoice = 'easy',
  options: GameOptions = {},
): { title: string; questions: Question[] } {
  const files = QUESTION_FILES[language];
  const all = category === 'mix' ? switchedOn(options, Object.entries(files), ([id]) => id).flatMap(([, f]) => f.questions) : files[category].questions;
  const title = category === 'mix' ? MIX_TITLE[language] : files[category].title;
  return { title, questions: all.filter((q) => fitsLevel(q, level)) };
}
