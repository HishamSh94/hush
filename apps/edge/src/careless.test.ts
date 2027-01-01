// Every game with careless players (careless.ts): nothing may crash the game, and no step may wait forever.
import { describe, expect, it } from 'vitest';
import { playCarelessly } from './careless.ts';
import { EDGE_GAMES } from './games.ts';

const GAMES_EACH = 60;
/** Steps with no timer: the leader starts when the teams are right. */
const LEADER_STEPS = ['teams', 'setup', 'names'];

describe('careless players', () => {
  it.each([...EDGE_GAMES])('%s never crashes or gets stuck', (_id, rules) => {
    for (let seed = 1; seed <= GAMES_EACH; seed++) {
      let where = '';
      const t = playCarelessly(rules, seed, (game, at) => {
        where = at;
        expect(game.crash, `${at}: ${(game.crash as Error | undefined)?.stack}`).toBeUndefined();
      });
      if (t.ended() || t.players.length === 0 || LEADER_STEPS.includes(t.phase().name)) continue;
      // Reading the rules has no timer either, but the leader's press always gets the game going.
      if (t.phase().name === 'intro') t.letsPlay();
      expect(t.phase().name === 'intro' && !t.ended(), `${where} does not start`).toBe(false);
      // Left alone from here on, the game moves on by itself.
      const before = JSON.stringify([t.phase(), t.view()]);
      t.advance(200_000);
      expect(t.crash, where).toBeUndefined();
      expect(t.ended() || JSON.stringify([t.phase(), t.view()]) !== before, `${where} is stuck`).toBe(true);
    }
  });

  it.each([...EDGE_GAMES])('%s with a full room never crashes', (_id, rules) => {
    for (let seed = 1; seed <= 8; seed++) {
      let most = 0;
      playCarelessly(rules, seed, (game, at) => {
        most = Math.max(most, game.players.length);
        expect(game.crash, `${at}: ${(game.crash as Error | undefined)?.stack}`).toBeUndefined();
      }, true);
      expect(most).toBeGreaterThanOrEqual(rules.info.maxPlayers - 1); // somebody may leave at the very first step
    }
  });
});
