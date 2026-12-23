import { describe, expect, it } from 'vitest';
import { isCodeFile, missingFileCheck } from './files.ts';

describe('code files of the website', () => {
  it('knows code files from pages', () => {
    for (const path of ['/files/index-a1.js', '/tv/files/Tv-a1.js', '/assets/old.js', '/tv/assets/old.js']) expect(isCodeFile(path)).toBe(true);
    for (const path of ['/', '/tv/', '/j/ABCD', '/favicon-48.png']) expect(isCodeFile(path)).toBe(false);
  });

  it('a missing file is "not found" and never kept', () => {
    const homePage = new Response('<!doctype html>', { headers: { 'Content-Type': 'text/html', 'Cache-Control': 'public, max-age=31536000, immutable' } });
    const answer = missingFileCheck(homePage);
    expect(answer.status).toBe(404);
    expect(answer.headers.get('Cache-Control')).toBe('no-store');
  });

  it('a real file, or "you already have it", passes through untouched', () => {
    const file = new Response('code', { headers: { 'Content-Type': 'text/javascript' } });
    expect(missingFileCheck(file)).toBe(file);
    const same = new Response(null, { status: 304 });
    expect(missingFileCheck(same)).toBe(same);
  });
});
