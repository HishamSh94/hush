import { describe, expect, it } from 'vitest';
import { inTvApp } from './site.ts';

describe('inTvApp', () => {
  it('is true for the Hush Party TV app', () => {
    expect(inTvApp('Mozilla/5.0 (Linux; Android 12; BRAVIA) AppleWebKit/537.36 Chrome/91.0 Mobile Safari/537.36 HushPartyTV/1')).toBe(true);
  });

  it('is false in browsers, including TV browsers', () => {
    expect(inTvApp('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/150.0 Safari/537.36')).toBe(false);
    expect(inTvApp('Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36 Chrome/120.0 Safari/537.36 BrowseHere')).toBe(false);
    expect(inTvApp('')).toBe(false);
  });
});
