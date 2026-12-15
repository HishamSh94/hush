// After a game: final scores, biggest first. Same score = same place.
import { rankPlayers, type RoomSnapshot } from '@hush/shared';
import { TV_GAMES } from './games.ts';

export function Results({ snapshot }: { snapshot: RoomSnapshot }) {
  const name = snapshot.game ? (TV_GAMES[snapshot.game.id]?.info.name ?? 'Game') : 'Game';
  return (
    <main className="results">
      <p className="eyebrow-tv">{name}</p>
      <h1 className="results-title">Final scores</h1>
      <ol className="results-list">
        {rankPlayers(snapshot.players).map((p) => (
          <li key={p.id} className={p.place === 1 ? 'first' : ''}>
            <span className="place">{p.place}</span>
            <span className="name" dir="auto">
              {p.name}
            </span>
            <span className="points">{p.score}</span>
          </li>
        ))}
      </ol>
      <p className="subtitle">The party leader can play again or go back to the lobby on their phone.</p>
    </main>
  );
}
