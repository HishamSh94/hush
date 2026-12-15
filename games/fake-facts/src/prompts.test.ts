// The content checker for Fake Facts: catches mistakes in the prompt files before players see them.
import { describe, expect, it } from 'vitest';
import { answerKey, hasArabic, isOffensive } from '@hush/shared';
import { PROMPT_FILES, fitsLanguage, type Language } from './prompts.ts';
import { FAKE_MAX } from './types.ts';

const PROMPT_MAX = 140;

describe('Fake Facts content', () => {
  for (const [language, file] of Object.entries(PROMPT_FILES) as [Language, (typeof PROMPT_FILES)['en']][]) {
    describe(language, () => {
      it('has enough prompts for the longest game (20 rounds), with unique ids', () => {
        expect(file.prompts.length).toBeGreaterThanOrEqual(20);
        const ids = file.prompts.map((p) => p.id);
        expect(new Set(ids).size).toBe(ids.length);
        for (const id of ids) expect(id).toMatch(new RegExp(`^${language}-ff-\\d{2,}$`));
      });

      for (const p of file.prompts) {
        it(`${p.id} is well formed`, () => {
          expect(p.prompt.split('___').length, 'exactly one ___ gap').toBe(2);
          expect(p.prompt.length).toBeLessThanOrEqual(PROMPT_MAX);
          expect(hasArabic(p.prompt), 'prompt language').toBe(language === 'ar');
          // The real answer and the decoys must pass the same checks as a player's fake.
          for (const text of [p.answer, ...p.decoys]) {
            expect([...text].length, text).toBeLessThanOrEqual(FAKE_MAX);
            expect(fitsLanguage(text, language), `${text}: language`).toBe(true);
            expect(isOffensive(text), `${text}: bad-word filter`).toBe(false);
          }
          expect(p.decoys.length, 'at least 3 decoys').toBeGreaterThanOrEqual(3);
          const keys = [p.answer, ...p.decoys].map(answerKey);
          expect(new Set(keys).size, 'answer and decoys all different').toBe(keys.length);
        });
      }
    });
  }
});

describe('fitsLanguage', () => {
  it('Arabic game: Arabic letters, digits and punctuation only', () => {
    expect(fitsLanguage('كلب', 'ar')).toBe(true);
    expect(fitsLanguage('3 قلوب!', 'ar')).toBe(true);
    expect(fitsLanguage('٣', 'ar')).toBe(true);
    expect(fitsLanguage('cat', 'ar')).toBe(false);
    expect(fitsLanguage('قطة cat', 'ar')).toBe(false);
  });
  it('English game: no Arabic letters', () => {
    expect(fitsLanguage('a Pringles can', 'en')).toBe(true);
    expect(fitsLanguage('Café 42', 'en')).toBe(true);
    expect(fitsLanguage('كلب', 'en')).toBe(false);
    expect(fitsLanguage('dog كلب', 'en')).toBe(false);
  });
});
