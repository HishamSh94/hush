// After a game: your place. The leader chooses what happens next.
import { rankPlayers, type PlayerInfo, type RoomSnapshot } from '@hush/shared';
import type { PartyConnection } from '@hush/sdk';
import { PHONE_GAMES } from './games.ts';

const ORDINAL = ['', '1st', '2nd', '3rd'];
const placeText = (place: number) => ORDINAL[place] ?? `${place}th`;

interface Props {
  snapshot: RoomSnapshot;
  connection: PartyConnection;
  me: PlayerInfo;
  isLeader: boolean;
}

export function PhoneResults({ snapshot, connection, me, isLeader }: Props) {
  const ranked = rankPlayers(snapshot.players);
  const mine = ranked.find((p) => p.id === me.id);
  const leaderName = snapshot.players.find((p) => p.id === snapshot.leaderId)?.name ?? 'the party leader';
  const gameId = snapshot.game?.id ?? '';
  const gameName = PHONE_GAMES[gameId]?.info.name ?? 'the game';

  return (
    <section className="phone-results">
      <p className="eyebrow">Game over</p>
      {mine && (
        <>
          <p className="big">{mine.place === 1 ? 'You won!' : `You came ${placeText(mine.place)}`}</p>
          <p className="hint">{mine.score} points</p>
        </>
      )}
      {isLeader ? (
        <div className="leader-actions">
          <button className="button" onClick={() => connection.send({ type: 'start', gameId })}>
            Play {gameName} again
          </button>
          <button className="button secondary" onClick={() => connection.send({ type: 'lobby' })}>
            Back to the lobby
          </button>
        </div>
      ) : (
        <p className="hint">
          Waiting for <bdi>{leaderName}</bdi> to choose what's next…
        </p>
      )}
    </section>
  );
}
