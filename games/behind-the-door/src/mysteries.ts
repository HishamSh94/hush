// The mystery files (content/<language>/behind-the-door/mysteries.json), loaded on the server only.
import en from '../../../content/en/behind-the-door/mysteries.json' with { type: 'json' };
import ar from '../../../content/ar/behind-the-door/mysteries.json' with { type: 'json' };

export interface Mystery {
  id: string;
  /** Who or what is behind the door. */
  answer: string;
  /** Exactly 5, from very hard to very easy. */
  clues: string[];
  /** 3 extra clues for single phones, about as hard as clue 2 or 3. */
  secrets: string[];
}

export interface Category {
  id: string;
  name: string;
  mysteries: Mystery[];
}

export interface MysteryFile {
  title: string;
  categories: Category[];
}

export type Language = 'en' | 'ar';

export const MYSTERY_FILES: Record<Language, MysteryFile> = { en, ar };
