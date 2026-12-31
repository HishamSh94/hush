// Every game needs a fingerprint: without one its running games would look "changed" or, worse, never changed.
import { expect, it } from 'vitest';
import { EDGE_GAMES } from './games.ts';
import GAME_VERSIONS from './gameVersions.json';

it('every game on the server has its own fingerprint', () => {
  expect(Object.keys(GAME_VERSIONS).sort()).toEqual([...EDGE_GAMES.keys()].sort());
  const prints = Object.values(GAME_VERSIONS);
  expect(new Set(prints).size).toBe(prints.length);
  for (const print of prints) expect(print).toMatch(/^[0-9a-f]{16}$/);
});
