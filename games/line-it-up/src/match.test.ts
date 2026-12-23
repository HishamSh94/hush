import { describe, expect, it } from 'vitest';
import { findAnswer, knownThings, typos } from './match.ts';
import { QUESTION_FILES } from './questions.ts';

const find = (language: 'en' | 'ar', id: string, typed: string) => {
  const file = QUESTION_FILES[language];
  const q = file.questions.find((x) => x.id === `${language}-li-${id}`)!;
  return findAnswer(typed, q.answers, knownThings(file)) + 1; // the place, 0 = no
};

describe('Line It Up answers', () => {
  it('counts letters missing, extra, wrong or swapped', () => {
    expect(typos('jupiter', 'jupiter')).toBe(0);
    expect(typos('jupter', 'jupiter')).toBe(1);
    expect(typos('juptier', 'jupiter')).toBe(1);
    expect(typos('', 'abc')).toBe(3);
  });

  it.each([
    ['planets-big', 'jupiter', 1],
    ['planets-big', 'Juptier', 1],
    ['planets-big', 'the Earth', 5],
    ['world-people', 'America', 3],
    ['world-people', 'the USA', 3],
    ['world-people', 'united sates', 3],
    ['samerica-people', 'Columbia', 2],
    ['sea-people', 'Phillipines', 2],
    ['arab-gdp', 'UAE', 2],
    ['towers', 'burj kalifa', 1],
    ['primes', 'eleven', 5],
    ['nato', 'Charly', 3],
    ['sea-people', 'Filipines', 2],
  ])('%s: "%s" is place %i', (id, typed, place) => expect(find('en', id, typed)).toBe(place));

  it.each([
    ['arab-area', 'السعوديه', 2],
    ['arab-area', 'سعودية', 2],
    ['arab-area', 'المملكة العربية السعودية', 2],
    ['planets-big', 'المشتري', 1],
    ['planets-big', 'مشترى', 1],
    ['planets-big', 'نبتوون', 4],
    ['world-people', 'امريكا', 3],
    ['world-people', 'أندونيسيا', 4],
    ['gcc-area', 'عمان', 2],
    ['primes', '١١', 5],
  ])('%s: "%s" is place %i', (id, typed, place) => expect(find('ar', id, typed)).toBe(place));

  it('never takes another real thing for a typo', () => {
    expect(find('en', 'arab-gdp', 'Iran')).toBe(0); // Iraq is place 5
    expect(find('en', 'africa-area', 'Nigeria')).toBe(0); // Niger is place 6
    expect(find('en', 'world-people', 'Niger')).toBe(0); // Nigeria is place 6
    expect(find('ar', 'arab-gdp', 'إيران')).toBe(0);
    expect(find('ar', 'world-people', 'النيجر')).toBe(0);
    expect(find('en', 'pixar', 'Toy Story 3')).toBe(0);
    expect(find('en', 'pixar', 'Toy Story 2')).toBe(3);
    expect(find('en', 'primes', '4')).toBe(0);
    expect(find('en', 'planets-big', 'banana')).toBe(0);
    expect(find('en', 'planets-big', '!!!')).toBe(0);
  });
});
