// The titles to act (content/<language>/act-it-out/titles.json), loaded on the server only.
import en from '../../../content/en/act-it-out/titles.json' with { type: 'json' };
import ar from '../../../content/ar/act-it-out/titles.json' with { type: 'json' };
import type { Kind } from './types.ts';

export interface TitleEntry {
  id: string;
  text: string;
  kind: Kind;
  level: 'easy' | 'hard';
}

export interface TitleFile {
  title: string;
  titles: TitleEntry[];
}

export type Language = 'en' | 'ar';

export const TITLE_FILES = { en, ar } as Record<Language, TitleFile>;
