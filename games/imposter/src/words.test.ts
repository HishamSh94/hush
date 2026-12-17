// The content checker for Who is the Imposter?: catches mistakes in the word-pair files.
import { describe, expect, it } from 'vitest';
import { answerKey, hasArabic, isOffensive } from '@hush/shared';
import { WORD_FILES, type Language } from './words.ts';

const WORD_MAX = 24;

describe('Who is the Imposter? content', () => {
  for (const [language, file] of Object.entries(WORD_FILES) as [Language, (typeof WORD_FILES)['en']][]) {
    describe(language, () => {
      const pairs = file.categories.flatMap((c) => c.pairs);

      it('has enough pairs, unique ids, every category big enough for the guess (4 choices)', () => {
        expect(pairs.length).toBeGreaterThanOrEqual(60);
        const ids = pairs.map((p) => p.id);
        expect(new Set(ids).size).toBe(ids.length);
        for (const id of ids) expect(id).toMatch(new RegExp(`^${language}-im-\\d{3,}$`));
        for (const c of file.categories) {
          expect(c.pairs.length, c.id).toBeGreaterThanOrEqual(4);
          expect(hasArabic(c.name), c.name).toBe(language === 'ar');
        }
        const keys = pairs.map((p) => answerKey(p.word));
        expect(keys.filter((k, i) => keys.indexOf(k) !== i), 'the same word twice').toEqual([]);
      });

      it('every word and close word is short, different, in the file\'s language, and friendly', () => {
        for (const { id, word, close } of pairs) {
          for (const w of [word, close]) {
            expect(w.trim(), id).toBe(w);
            expect([...w].length, `${id}: ${w}`).toBeLessThanOrEqual(WORD_MAX);
            expect(hasArabic(w), `${id}: ${w} language`).toBe(language === 'ar');
            expect(isOffensive(w), `${id}: ${w}`).toBe(false);
          }
          expect(answerKey(word), `${id}: word and close are the same`).not.toBe(answerKey(close));
        }
      });
    });
  }
});
