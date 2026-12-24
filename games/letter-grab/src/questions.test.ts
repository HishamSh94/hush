import { describe, expect, it } from 'vitest';
import { hasArabic, isOffensive, keyOf, visibleLength } from '@hush/shared';
import { firstLetter } from './letters.ts';
import { QUESTION_FILES, check, knownThings } from './questions.ts';
import { ANSWER_MAX, LETTERS } from './types.ts';

describe.each(['en', 'ar'] as const)('Letter Grab questions (%s)', (language) => {
  const file = QUESTION_FILES[language];
  const known = knownThings(file);
  const letters = [...new Set(file.questions.map((q) => q.letter))];

  it('has enough letters, each with 5 medium and 5 hard questions at least', () => {
    expect(letters.length).toBeGreaterThanOrEqual(LETTERS);
    for (const letter of letters)
      for (const level of ['medium', 'hard'])
        expect(file.questions.filter((q) => q.letter === letter && q.level === level).length, `${letter} ${level}`).toBeGreaterThanOrEqual(5);
  });

  it('never asks the same thing twice', () => {
    for (const list of [file.questions.map((q) => q.id), file.questions.map((q) => q.question), file.questions.map((q) => keyOf(q.answer))])
      expect(list.filter((x, i) => list.indexOf(x) !== i)).toEqual([]);
  });

  it.each(file.questions.map((q) => [q.id, q] as const))('%s', (id, q) => {
    expect(id.startsWith(`${language}-lg-`)).toBe(true);
    expect(['medium', 'hard']).toContain(q.level);
    expect(firstLetter(q.answer), q.answer).toBe(q.letter);
    expect(hasArabic(q.question)).toBe(language === 'ar');
    expect(visibleLength(q.question)).toBeLessThanOrEqual(90);
    // The question never gives its answer away.
    expect(` ${keyOf(q.question)} `.includes(keyOf(q.answer)) && keyOf(q.answer).length > 3, q.question).toBe(false);
    for (const name of [q.answer, ...(q.also ?? [])]) {
      expect(isOffensive(name), name).toBe(false);
      expect(visibleLength(name)).toBeLessThanOrEqual(ANSWER_MAX);
      expect(check(name, q, known), name).toBe(firstLetter(name) === q.letter ? 'RIGHT' : 'LETTER');
    }
    // No other answer with the same letter passes for this one.
    for (const other of file.questions) if (other !== q && other.letter === q.letter) expect(check(other.answer, q, known), other.answer).toBe('WRONG');
  });
});
