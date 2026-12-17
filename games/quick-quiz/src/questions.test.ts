// The content checker: catches mistakes in the question files before players see them.
import { describe, expect, it } from 'vitest';
import { hasArabic } from '@hush/shared';
import { CATEGORIES, LEVELS, QUESTION_FILES, type Language } from './questions.ts';
import { quickQuizInfo } from './info.ts';

const QUESTION_MAX = 140;
const ANSWER_MAX = 40;

const files = Object.entries(QUESTION_FILES).flatMap(([language, byCategory]) =>
  Object.entries(byCategory).map(([category, file]) => ({ language: language as Language, category, file })),
);

describe.each(files)('content/$language/quick-quiz/$category.json', ({ language, file }) => {
  it('has a title and enough questions for a 20-question game at each level (Easy, and Hard = medium + hard)', () => {
    expect(file.title.trim()).not.toBe('');
    const easy = file.questions.filter((q) => q.level === 'easy').length;
    expect(easy, 'easy questions').toBeGreaterThanOrEqual(20);
    expect(file.questions.length - easy, 'medium + hard questions').toBeGreaterThanOrEqual(20);
  });

  it('every question has a level: easy, medium or hard', () => {
    for (const q of file.questions) expect(LEVELS, q.id).toContain(q.level);
  });

  it('every question has text and 4 different, non-empty answers that fit on the TV', () => {
    for (const q of file.questions) {
      const where = `question ${q.id}`;
      expect(q.question.trim(), where).not.toBe('');
      expect(q.question.length, `${where} is too long`).toBeLessThanOrEqual(QUESTION_MAX);
      expect(q.answers, where).toHaveLength(4);
      for (const a of q.answers) {
        expect(a.trim(), where).not.toBe('');
        expect(a.length, `${where}: answer "${a}" is too long`).toBeLessThanOrEqual(ANSWER_MAX);
      }
      expect(new Set(q.answers.map((a) => a.trim())).size, `${where} has the same answer twice`).toBe(4);
    }
  });

  it('question ids are unique and start with the language', () => {
    const ids = file.questions.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id.startsWith(`${language}-`), id).toBe(true);
  });

  it('no question appears twice in the file', () => {
    const texts = file.questions.map((q) => q.question.trim().toLowerCase());
    expect(texts.filter((t, i) => texts.indexOf(t) !== i)).toEqual([]);
  });

  it('questions are written in the file\'s language', () => {
    for (const q of file.questions) expect(hasArabic(q.question), q.id).toBe(language === 'ar');
  });
});

it('question ids are unique across all files', () => {
  const ids = files.flatMap(({ file }) => file.questions.map((q) => q.id));
  expect(new Set(ids).size).toBe(ids.length);
});

describe('category names', () => {
  it('every category in the code has a choice for the leader, and the other way round', () => {
    const choices = quickQuizInfo.options!.find((o) => o.id === 'category')!.choices.map((c) => c.id);
    expect(choices.filter((c) => c !== 'mix').sort()).toEqual([...CATEGORIES].sort());
  });

  it('every category has an Arabic name (shown after the leader picks Arabic)', () => {
    const categories = quickQuizInfo.options!.find((o) => o.id === 'category')!;
    for (const choice of categories.choices) {
      const ar = choice.byLanguage?.ar;
      expect(ar && hasArabic(ar.label), `${choice.id} needs an Arabic name`).toBe(true);
      if (choice.hint) expect(ar?.hint && hasArabic(ar.hint), `${choice.id} needs an Arabic hint`).toBe(true);
    }
  });
});
