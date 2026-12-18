// The content checker for Act It Out.
import { describe, expect, it } from 'vitest';
import { answerKey, hasArabic, isOffensive } from '@hush/shared';
import { TITLE_FILES } from './titles.ts';

describe('Act It Out content', () => {
  for (const [language, file] of Object.entries(TITLE_FILES)) {
    it(`${language}: enough of every kind and level, no doubles, short and friendly`, () => {
      for (const kind of ['movie', 'series', 'song']) {
        for (const level of ['easy', 'hard']) {
          const count = file.titles.filter((x) => x.kind === kind && x.level === level).length;
          expect(count, `${kind} ${level}`).toBeGreaterThanOrEqual(15);
        }
      }
      const ids = file.titles.map((x) => x.id);
      expect(new Set(ids).size).toBe(ids.length);
      const keys = file.titles.map((x) => `${x.kind} ${answerKey(x.text)}`);
      expect(keys.filter((k, i) => keys.indexOf(k) !== i)).toEqual([]);
      for (const x of file.titles) {
        expect(x.id).toMatch(new RegExp(`^${language}-act-\\d{3}$`));
        expect(x.text.trim()).toBe(x.text);
        expect([...x.text].length, x.text).toBeLessThanOrEqual(34);
        expect(hasArabic(x.text), x.text).toBe(language === 'ar');
        expect(isOffensive(x.text), x.text).toBe(false);
      }
    });
  }
});
