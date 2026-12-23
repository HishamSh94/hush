import { describe, expect, it } from 'vitest';
import { hasArabic, isOffensive, visibleLength } from '@hush/shared';
import { findAnswer, keyOf, knownThings } from './match.ts';
import { QUESTION_FILES } from './questions.ts';
import { ANSWER_MAX, PLACES } from './types.ts';

describe.each(['en', 'ar'] as const)('Line It Up questions (%s)', (language) => {
  const file = QUESTION_FILES[language];
  const known = knownThings(file);

  it('has at least 60 questions with their own ids, about enough different things', () => {
    expect(file.questions.length).toBeGreaterThanOrEqual(60);
    expect(new Set(file.questions.map((q) => q.id)).size).toBe(file.questions.length);
    expect(new Set(file.questions.map((q) => q.topic)).size).toBeGreaterThanOrEqual(5);
  });

  it.each(file.questions.map((q) => [q.id, q] as const))('%s', (id, q) => {
    expect(id.startsWith(`${language}-li-`)).toBe(true);
    expect(q.source).toBeTruthy();
    expect(hasArabic(q.question)).toBe(language === 'ar');
    expect(visibleLength(q.question)).toBeLessThanOrEqual(100);
    expect(q.answers).toHaveLength(PLACES);
    const near = q.near ?? [];
    expect(near.length).toBeLessThanOrEqual(4);
    const all = [...q.answers, ...near];
    // No name may stand for two places, and every name must find its own place.
    const owner = new Map<string, number>();
    all.forEach((answer, i) => {
      expect(visibleLength(answer.text)).toBeLessThanOrEqual(32);
      for (const name of [answer.text, ...(answer.also ?? [])]) {
        expect(name).toBe(name.trim());
        expect(isOffensive(name), name).toBe(false);
        expect(visibleLength(name)).toBeLessThanOrEqual(ANSWER_MAX + 15);
        const key = keyOf(name);
        expect(key, name).not.toBe('');
        expect(owner.get(key) ?? i, `${name} stands for two places`).toBe(i);
        owner.set(key, i);
        expect(findAnswer(name, all, known), name).toBe(i);
      }
    });
  });
});
