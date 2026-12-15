// The content checker for Clue Card: catches mistakes in the word files before players see them.
import { describe, expect, it } from 'vitest';
import { answerKey, hasArabic, isOffensive } from '@hush/shared';
import { CARD_FILES, type Language } from './cards.ts';

/** Longest word or phrase, so it fits big on a phone. */
const WORD_MAX = 24;

describe('Clue Card content', () => {
  for (const [language, file] of Object.entries(CARD_FILES) as [Language, (typeof CARD_FILES)['en']][]) {
    describe(language, () => {
      it('has enough words, with unique ids and no repeated words', () => {
        expect(file.cards.length).toBeGreaterThanOrEqual(120);
        const ids = file.cards.map((c) => c.id);
        expect(new Set(ids).size).toBe(ids.length);
        for (const id of ids) expect(id).toMatch(new RegExp(`^${language}-cc-\\d{3,}$`));
        const keys = file.cards.map((c) => answerKey(c.word));
        const repeated = keys.filter((k, i) => keys.indexOf(k) !== i);
        expect(repeated, 'the same word twice').toEqual([]);
      });

      it('every word is short, in the file\'s language, and friendly', () => {
        for (const { id, word } of file.cards) {
          expect(word.trim(), id).toBe(word);
          expect(word.length, `${id}: ${word}`).toBeGreaterThan(0);
          expect([...word].length, `${id}: ${word}`).toBeLessThanOrEqual(WORD_MAX);
          expect(hasArabic(word), `${id}: ${word} language`).toBe(language === 'ar');
          expect(isOffensive(word), `${id}: ${word}`).toBe(false);
        }
      });
    });
  }
});
