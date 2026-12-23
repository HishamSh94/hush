import { describe, expect, it } from 'vitest';
import type { PlayerInfo } from '@hush/shared';
import { shouldAskBeforeLeaving } from './leaving.ts';

describe('shouldAskBeforeLeaving', () => {
  it('lets Back leave straight away before anyone has joined', () => {
    expect(shouldAskBeforeLeaving(null)).toBe(false);
    expect(shouldAskBeforeLeaving({ players: [] })).toBe(false);
  });

  it('asks once a player is in the room', () => {
    expect(shouldAskBeforeLeaving({ players: [{} as PlayerInfo] })).toBe(true);
  });
});
