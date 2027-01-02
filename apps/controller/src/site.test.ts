import { describe, expect, it } from 'vitest';
import { inPhoneApp } from './site.ts';

const PHONE = 'Mozilla/5.0 (Linux; Android 16; Pixel 9; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36';

describe('inside the phone app', () => {
  it('knows the app by what it adds to the browser description', () => {
    expect(inPhoneApp(`${PHONE} HushPartyPhone/1`)).toBe(true);
  });
  it('is false in a browser and in the TV app', () => {
    expect(inPhoneApp(PHONE)).toBe(false);
    expect(inPhoneApp(`${PHONE} HushPartyTV/1`)).toBe(false);
    expect(inPhoneApp('')).toBe(false);
  });
});
