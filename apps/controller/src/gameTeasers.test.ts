import { expect, it } from 'vitest';
import { GAME_TEASERS } from './gameTeasers.ts';
import { PHONE_GAMES } from './games.ts';

it('every game has a teaser in both languages, short enough for a phone', () => {
  expect(Object.keys(GAME_TEASERS).sort()).toEqual(Object.keys(PHONE_GAMES).sort());
  for (const [id, { en, ar }] of Object.entries(GAME_TEASERS)) {
    for (const text of [en, ar]) expect(text.length, id).toBeLessThan(125);
    expect(ar, id).toMatch(/[\u0600-\u06ff]/);
  }
});
