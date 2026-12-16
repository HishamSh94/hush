import { describe, expect, it } from 'vitest';
import type { PlayerInfo } from './protocol.ts';
import { rankPlayers } from './ranking.ts';

const player = (name: string, seat: number, score: number): PlayerInfo => ({
  id: name,
  name,
  avatar: 'curly',
  seat,
  score,
  connected: true,
  away: false,
  awayCount: 0,
});

describe('rankPlayers', () => {
  it('sorts by score and shares places on ties', () => {
    const ranked = rankPlayers([player('C', 3, 100), player('A', 1, 300), player('B', 2, 300), player('D', 4, 0)]);
    expect(ranked.map((p) => `${p.place}:${p.name}`)).toEqual(['1:A', '1:B', '3:C', '4:D']);
  });

  it('everyone on 0 shares first place', () => {
    expect(rankPlayers([player('A', 1, 0), player('B', 2, 0)]).map((p) => p.place)).toEqual([1, 1]);
  });
});
