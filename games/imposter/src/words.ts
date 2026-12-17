// The word-pair files (content/<language>/imposter/words.json), loaded on the server only.
import en from '../../../content/en/imposter/words.json' with { type: 'json' };
import ar from '../../../content/ar/imposter/words.json' with { type: 'json' };

export interface Pair {
  id: string;
  /** Everyone's secret word. */
  word: string;
  /** With "A similar word": what the Imposter gets instead. */
  close: string;
}

export interface Category {
  id: string;
  name: string;
  pairs: Pair[];
}

export interface WordFile {
  title: string;
  categories: Category[];
}

export type Language = 'en' | 'ar';

export const WORD_FILES: Record<Language, WordFile> = { en, ar };
