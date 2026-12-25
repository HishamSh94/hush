// The last screen, drawn from a finished room: a winning team, a tie, or one winner.
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { RoomSnapshot } from '@hush/shared';
import { Results } from './Results.tsx';

const TEAMS = { stage: 'recap', teams: [{ id: 'coral' }, { id: 'teal' }] };
const ALL = { stage: 'recap', teams: null };

function draw(gameId: string, view: unknown, scores: number[]) {
  const players = scores.map((score, i) => ({ id: `p${i}`, name: `Player ${i}`, score, seat: i, connected: true }));
  const snapshot = { code: 'ABCD', phase: 'results', players, leaderId: 'p0', game: { id: gameId, view } } as unknown as RoomSnapshot;
  return renderToStaticMarkup(<Results snapshot={snapshot} onNewRoom={() => {}} />);
}

describe('the TV after a game', () => {
  it.each([
    ['act-it-out', TEAMS],
    ['clue-card', TEAMS],
    ['behind-the-door', { ...TEAMS, stage: 'reveal' }],
    ['line-it-up', { stage: 'final', teams: [] }],
    ['letter-grab', { stage: 'final', teams: [] }],
  ])('%s in teams: a winning team, or a tie', (id, view) => {
    expect(draw(id, view, [3, 1, 3, 1])).toContain('The winning team!');
    expect(draw(id, view, [3, 1, 1])).toContain('The winning team!'); // a teammate left
    expect(draw(id, view, [2, 2, 2, 2])).toContain('It&#x27;s a tie!');
  });

  it('a team game shows the two teams and their points, not the players one by one', () => {
    const view = { stage: 'final', teams: [{ id: 'coral', name: null, members: [{ id: 'p0' }, { id: 'p2' }], score: 40 }, { id: 'teal', name: 'Falcons', members: [{ id: 'p1' }], score: 90 }] };
    const html = draw('line-it-up', view, [40, 90, 40]);
    expect(html).toContain('<bdi>Falcons</bdi> wins!');
    expect(html).toContain('Team Coral');
    expect(html).toContain('>40<');
    expect(html).not.toContain('podium');
    expect(html).toContain('Player 2');
    view.teams[0]!.score = 90;
    expect(draw('line-it-up', view, [90, 90, 90])).toContain('It&#x27;s a tie!');
  });

  it('Act It Out when everyone guesses: one winner, or a tie', () => {
    expect(draw('act-it-out', ALL, [3, 1, 2])).toContain('<bdi>Player 0</bdi> wins!');
    expect(draw('act-it-out', ALL, [3, 1, 3])).toContain('It&#x27;s a tie!');
  });

  it('Quick Fix: the room wins or loses together, without places or points', () => {
    const won = draw('quick-fix', { stage: 'won', won: true }, [0, 0, 0]);
    expect(won).toContain('You did it together!');
    expect(won).toContain('Player 2');
    expect(won).not.toContain('podium');
    expect(won).not.toContain('rest-points');
    expect(draw('quick-fix', { stage: 'lost', won: false }, [0, 0])).toContain('Not this time!');
  });

  it('other games stay as they were', () => {
    expect(draw('quick-quiz', { stage: 'x' }, [3, 1, 3])).toContain('It&#x27;s a tie!');
    expect(draw('quick-quiz', { stage: 'x' }, [3, 1, 2])).toContain('<bdi>Player 0</bdi> wins!');
  });
});
