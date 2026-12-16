import { describe, expect, it } from 'vitest';
import { arCount, texts } from './language.ts';

describe('language', () => {
  it('counts in Arabic: one, two, 3–10, 11 and up', () => {
    const points = (n: number) => arCount(n, 'نقطة واحدة', 'نقطتان', 'نقاط', 'نقطة');
    expect(points(1)).toBe('نقطة واحدة');
    expect(points(2)).toBe('نقطتان');
    expect(points(3)).toBe('3 نقاط');
    expect(points(10)).toBe('10 نقاط');
    expect(points(11)).toBe('11 نقطة');
    expect(points(0)).toBe('0 نقطة');
    expect(points(103)).toBe('103 نقاط');
    expect(points(1500)).toBe('1,500 نقطة');
  });

  it('keeps both languages side by side', () => {
    const t = texts({ hello: 'Hello', n: (x: number) => `${x}` }, { hello: 'مرحبًا', n: (x) => `${x}!` });
    expect(t.en.hello).toBe('Hello');
    expect(t.ar.n(3)).toBe('3!');
  });
});
