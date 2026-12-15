// Player names: Arabic and English allowed, short enough to fit on the TV.
// Names with bad words (English + Arabic) are refused.
import { isOffensive } from './text.ts';

export const PLAYER_NAME_MAX = 16;

/**
 * Invisible characters we always remove:
 * - control characters (new lines, tabs, ...)
 * - bidi overrides/isolates (U+202A-202E, U+2066-2069): they can flip how a name is drawn
 * - zero-width characters (U+200B-200D, U+2060, U+FEFF) and LRM/RLM marks (U+200E, U+200F)
 * Arabic letters, harakat (diacritics) and normal punctuation are kept.
 */
const INVISIBLE = /[\p{Cc}​-‏‪-‮⁠-⁩﻿]/gu;

/** Number of visible characters (an emoji or a letter + diacritic counts as one). */
export function visibleLength(text: string): number {
  return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].length;
}

/** Cleans a typed name: removes invisible characters, trims, collapses repeated spaces. */
export function normalizePlayerName(input: string): string {
  // Whitespace (including new lines and tabs) becomes a single space first,
  // then the remaining invisible characters are removed.
  return input.normalize('NFC').replace(/\s+/g, ' ').replace(INVISIBLE, '').replace(/ {2,}/g, ' ').trim();
}

export type PlayerNameProblem = 'EMPTY' | 'TOO_LONG' | 'NOT_ALLOWED';

/** Returns the cleaned name, or the reason it cannot be used. */
export function checkPlayerName(
  input: string,
): { ok: true; name: string } | { ok: false; problem: PlayerNameProblem } {
  const name = normalizePlayerName(input);
  if (name.length === 0) return { ok: false, problem: 'EMPTY' };
  if (visibleLength(name) > PLAYER_NAME_MAX) return { ok: false, problem: 'TOO_LONG' };
  if (isOffensive(name)) return { ok: false, problem: 'NOT_ALLOWED' };
  return { ok: true, name };
}

/** True if the text contains Arabic letters, so the UI can set dir="rtl" on that item only. */
export function hasArabic(text: string): boolean {
  return /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-ﻼ]/.test(text);
}
