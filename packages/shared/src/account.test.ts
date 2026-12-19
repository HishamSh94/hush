import { describe, expect, it } from 'vitest';
import { ageOn, onlyDigits, passwordOk, readBirthday } from './account.ts';

describe('date of birth', () => {
  it('reads day, month, year, with or without slashes, also from an Arabic keyboard', () => {
    for (const text of ['31/12/2009', '31122009', '31 12 2009', '٣١/١٢/٢٠٠٩', '۳۱۱۲۲۰۰۹']) expect(readBirthday(text)).toBe('2009-12-31');
    expect(readBirthday('29022008')).toBe('2008-02-29');
  });

  it('refuses days that do not exist', () => {
    for (const text of ['', '3112', '31112009', '29022009', '12312009', '00012009', '01012', '01010009', '010120091']) {
      expect(readBirthday(text)).toBeNull();
    }
  });

  it('counts full years, with the birthday itself included', () => {
    const at = (day: string) => Date.parse(`${day}T12:00:00Z`);
    expect(ageOn('2013-12-20', at('2026-12-19'))).toBe(12);
    expect(ageOn('2013-12-19', at('2026-12-19'))).toBe(13);
    expect(ageOn('2027-01-01', at('2026-12-19'))).toBeLessThan(0);
  });
});

describe('passwords', () => {
  it('takes a normal password, in any language', () => {
    for (const p of ['blue-horse-7', 'قهوة الصباح', 'correct horse battery']) expect(passwordOk(p, 'a@b.co')).toBe(true);
  });

  it('refuses short, very long and well-known ones, and the email address', () => {
    for (const p of ['', 'short12', 'Password123', '12345678', 'aaaaaaaaaa', 'x1'.repeat(65), 'Sara@Example.com']) {
      expect(passwordOk(p, 'sara@example.com')).toBe(false);
    }
  });
});

it('keeps only the digits', () => expect(onlyDigits('٤8-۱x')).toBe('481'));
