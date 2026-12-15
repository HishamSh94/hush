import type { PlayerInfo } from './protocol.ts';

/**
 * Players by score, biggest first, with their place. Same score = same place:
 * scores 300, 300, 100 -> places 1, 1, 3. Ties keep seat order.
 */
export function rankPlayers(players: readonly PlayerInfo[]): Array<PlayerInfo & { place: number }> {
  const sorted = [...players].sort((a, b) => b.score - a.score || a.seat - b.seat);
  return sorted.map((p) => ({ ...p, place: sorted.findIndex((q) => q.score === p.score) + 1 }));
}
