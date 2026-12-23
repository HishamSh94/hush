// The last screen, drawn from a finished room: a winning team, a tie, or one winner.
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { RoomSnapshot } from '@hush/shared';
import { PhoneResults } from './PhoneResults.tsx';

const TEAMS = { stage: 'recap', teams: [{ id: 'coral' }, { id: 'teal' }] };
const ALL = { stage: 'recap', teams: null };

function draw(gameId: string, view: unknown, scores: number[], me: number) {
  const players = scores.map((score, i) => ({ id: `p${i}`, name: `Player ${i}`, score, seat: i, connected: true }));
  const snapshot = { code: 'ABCD', phase: 'results', players, leaderId: 'p0', game: { id: gameId, view } } as unknown as RoomSnapshot;
  return renderToStaticMarkup(<PhoneResults snapshot={snapshot} connection={{} as never} me={players[me]! as never} isLeader={false} />);
}

describe('a phone after a game', () => {
  it.each([
    ['act-it-out', TEAMS],
    ['clue-card', TEAMS],
    ['line-it-up', { stage: 'final', teams: [] }],
  ])('%s in teams: the team won, came second or tied', (id, view) => {
    expect(draw(id, view, [3, 1, 3, 1], 0)).toContain('Your team won!');
    expect(draw(id, view, [3, 1, 3, 1], 1)).toContain('Your team came 2nd');
    expect(draw(id, view, [2, 2, 2, 2], 1)).toContain('It&#x27;s a tie!');
  });

  it('Act It Out when everyone guesses: your own place', () => {
    expect(draw('act-it-out', ALL, [3, 1, 2], 0)).toContain('You won!');
    expect(draw('act-it-out', ALL, [3, 1, 2], 1)).toContain('You came 3rd');
  });
});
