// The question files (content/<language>/quick-quiz/<category>.json), loaded on the server only.
// In each question the FIRST answer is the right one; the game shuffles them.
import enFootball from '../../../content/en/quick-quiz/football.json' with { type: 'json' };
import enGeneral from '../../../content/en/quick-quiz/general.json' with { type: 'json' };
import arFootball from '../../../content/ar/quick-quiz/football.json' with { type: 'json' };
import arGeneral from '../../../content/ar/quick-quiz/general.json' with { type: 'json' };
import type { Dir } from './types.ts';

export interface Question {
  id: string;
  question: string;
  answers: string[];
}

export interface QuestionFile {
  title: string;
  questions: Question[];
}

export type Language = 'en' | 'ar';
export type Category = 'football' | 'general';

export const QUESTION_FILES: Record<Language, Record<Category, QuestionFile>> = {
  en: { football: enFootball, general: enGeneral },
  ar: { football: arFootball, general: arGeneral },
};

const MIX_TITLE: Record<Language, string> = { en: 'Mix', ar: 'منوّعات' };

export const directionOf = (language: Language): Dir => (language === 'ar' ? 'rtl' : 'ltr');

/** All questions for the leader's choice ('mix' = every category), and the title to show. */
export function questionsFor(language: Language, category: Category | 'mix'): { title: string; questions: Question[] } {
  const files = QUESTION_FILES[language];
  if (category === 'mix') {
    return { title: MIX_TITLE[language], questions: Object.values(files).flatMap((f) => f.questions) };
  }
  return { title: files[category].title, questions: files[category].questions };
}
