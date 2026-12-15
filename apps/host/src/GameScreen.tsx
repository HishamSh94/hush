// While a game runs: hand the screen to the game's own TV component.
import type { RoomSnapshot } from '@hush/shared';
import type { PartyConnection } from '@hush/sdk';
import { TV_GAMES } from './games.ts';
import { useSecondsLeft } from './useSecondsLeft.ts';

export function GameScreen({ snapshot, connection }: { snapshot: RoomSnapshot; connection: PartyConnection }) {
  const game = snapshot.game;
  const secondsLeft = useSecondsLeft(game?.phase.endsAt ?? 0, connection.serverNow);
  const entry = game ? TV_GAMES[game.id] : undefined;
  if (!game || !entry) {
    return (
      <main className="center">
        <p className="subtitle">Loading the game…</p>
      </main>
    );
  }
  const { Tv } = entry;
  return <Tv view={game.view} phase={game.phase} secondsLeft={secondsLeft} players={snapshot.players} />;
}
