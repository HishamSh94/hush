// The prompt files (content/<language>/fake-facts/facts.json), loaded on the server only.
import en from '../../../content/en/fake-facts/facts.json' with { type: 'json' };
import ar from '../../../content/ar/fake-facts/facts.json' with { type: 'json' };
import type { Dir } from './types.ts';

export interface Prompt {
  id: string;
  /** A true fact with a gap, written as ___ */
  prompt: string;
  /** What goes in the gap. */
  answer: string;
  /** Believable wrong answers, used for players who don't write one in time. */
  decoys: string[];
}

export interface PromptFile {
  title: string;
  prompts: Prompt[];
}

export type Language = 'en' | 'ar';

export const PROMPT_FILES: Record<Language, PromptFile> = { en, ar };

export const directionOf = (language: Language): Dir => (language === 'ar' ? 'rtl' : 'ltr');

/** Arabic letters (any form). */
const ARABIC = /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-ﻼ]/;
const ARABIC_LETTER = /[ء-يٮ-ۓۺ-ۿݐ-ݿﭐ-﷿ﹰ-ﻼ]/;
/** Letters of any other alphabet (Latin, Cyrillic…). */
const LATIN_LETTER = /\p{L}/u;

/**
 * True if the text is written in the game's language: an Arabic game takes Arabic letters only,
 * an English game takes no Arabic. Digits, spaces and punctuation are fine in both.
 */
export function fitsLanguage(text: string, language: Language): boolean {
  if (language === 'ar') {
    for (const ch of text) if (LATIN_LETTER.test(ch) && !ARABIC.test(ch)) return false;
    return true;
  }
  return !ARABIC_LETTER.test(text);
}
