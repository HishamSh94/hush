// The content checker for Behind the Door: catches mistakes in the mystery files.
import { describe, expect, it } from 'vitest';
import { answerKey, hasArabic, isOffensive } from '@hush/shared';
import { behindTheDoorInfo } from './info.ts';
import { MYSTERY_FILES, type Language } from './mysteries.ts';

const CLUE_MAX = 80;
const ANSWER_MAX = 28;

describe('Behind the Door content', () => {
  for (const [language, file] of Object.entries(MYSTERY_FILES) as [Language, (typeof MYSTERY_FILES)['en']][]) {
    describe(language, () => {
      const all = file.categories.flatMap((c) => c.mysteries);

      it('every category the leader can pick is there, with enough for the longest game', () => {
        const picks = behindTheDoorInfo.options!.find((o) => o.id === 'category')!.choices.map((c) => c.id).filter((id) => id !== 'mix');
        expect(file.categories.map((c) => c.id).sort()).toEqual([...picks].sort());
        for (const c of file.categories) {
          expect(c.mysteries.length, c.id).toBeGreaterThanOrEqual(15);
          expect(hasArabic(c.name), c.name).toBe(language === 'ar');
        }
      });

      it('unique ids and answers', () => {
        const ids = all.map((m) => m.id);
        expect(new Set(ids).size).toBe(ids.length);
        for (const id of ids) expect(id).toMatch(new RegExp(`^${language}-bd-\\d{3,}$`));
        const answers = all.map((m) => answerKey(m.answer));
        expect(answers.filter((a, i) => answers.indexOf(a) !== i)).toEqual([]);
      });

      it('5 clues, 3 secret clues and 4 hard clues each: different, short, in this language, friendly', () => {
        for (const m of all) {
          expect(m.clues.length, m.id).toBe(5);
          expect(m.secrets.length, m.id).toBe(3);
          expect(m.hard.length, m.id).toBe(4);
          const lines = [...m.clues, ...m.secrets, ...m.hard];
          expect(new Set(lines).size, m.id).toBe(12);
          expect([...m.answer].length, m.answer).toBeLessThanOrEqual(ANSWER_MAX);
          for (const text of [m.answer, ...lines]) {
            expect(text.trim(), m.id).toBe(text);
            expect(hasArabic(text), `${m.id}: ${text}`).toBe(language === 'ar');
            expect(isOffensive(text), `${m.id}: ${text}`).toBe(false);
          }
          for (const text of lines) expect([...text].length, `${m.id}: ${text}`).toBeLessThanOrEqual(CLUE_MAX);
        }
      });

      it('3 close wrong answers each: different from the answer and from each other, in this language', () => {
        for (const m of all) {
          expect(m.decoys.length, m.id).toBe(3);
          const keys = [m.answer, ...m.decoys].map(answerKey);
          expect(new Set(keys).size, `${m.id}: ${m.decoys.join(', ')}`).toBe(4);
          for (const d of m.decoys) {
            expect(d.trim(), m.id).toBe(d);
            expect([...d].length, d).toBeLessThanOrEqual(ANSWER_MAX);
            expect(hasArabic(d), `${m.id}: ${d}`).toBe(language === 'ar');
            expect(isOffensive(d), `${m.id}: ${d}`).toBe(false);
          }
        }
      });

      it('no clue says the answer', () => {
        for (const m of all) {
          const answer = ` ${answerKey(m.answer)} `;
          for (const text of [...m.clues, ...m.secrets, ...m.hard]) {
            expect(` ${answerKey(text)} `.includes(answer), `${m.id}: ${text}`).toBe(false);
          }
        }
      });
    });
  }
});
