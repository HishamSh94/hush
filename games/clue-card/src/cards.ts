// The word files (content/<language>/clue-card/words.json), loaded on the server only.
import en from '../../../content/en/clue-card/words.json' with { type: 'json' };
import ar from '../../../content/ar/clue-card/words.json' with { type: 'json' };
import type { Dir } from './types.ts';

export interface Card {
  id: string;
  /** The secret word (or a short phrase) the clue giver describes. */
  word: string;
}

export interface CardFile {
  title: string;
  cards: Card[];
}

export type Language = 'en' | 'ar';

export const CARD_FILES: Record<Language, CardFile> = { en, ar };

export const directionOf = (language: Language): Dir => (language === 'ar' ? 'rtl' : 'ltr');
