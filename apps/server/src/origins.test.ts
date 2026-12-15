import { describe, expect, it } from 'vitest';
import { allowOriginFor, parseAllowedOrigins } from './origins.ts';

describe('allowed websites', () => {
  it('allows everything at home (no setting)', () => {
    expect(parseAllowedOrigins(undefined)).toBeNull();
    expect(parseAllowedOrigins(' , ')).toBeNull();
    expect(allowOriginFor('http://192.168.1.8:5174', null)).toBe('http://192.168.1.8:5174');
    expect(allowOriginFor(null, null)).toBe('*');
  });

  it('online, only our own website gets a yes', () => {
    const allowed = parseAllowedOrigins('https://hushparty.app/, https://www.HushParty.app');
    expect(allowed).toEqual(['https://hushparty.app', 'https://www.hushparty.app']);
    expect(allowOriginFor('https://hushparty.app', allowed)).toBe('https://hushparty.app');
    expect(allowOriginFor('https://www.hushparty.app', allowed)).toBe('https://www.hushparty.app');
    // Another website: the browser sees our address, not theirs, and blocks the answer.
    expect(allowOriginFor('https://copycat.example', allowed)).toBe('https://hushparty.app');
    expect(allowOriginFor(null, allowed)).toBe('https://hushparty.app');
  });
});
