// While a game runs: the game's own phone screen, plus "End game" for the leader.
import { useEffect, useState } from 'react';
import type { PlayerInfo, RoomSnapshot } from '@hush/shared';
import type { PartyConnection } from '@hush/sdk';
import { PHONE_GAMES } from './games.ts';
import { useSecondsLeft } from './useSecondsLeft.ts';

interface Props {
  snapshot: RoomSnapshot;
  connection: PartyConnection;
  me: PlayerInfo;
  isLeader: boolean;
  /** Paused while reconnecting (moves would arrive late). */
  disabled: boolean;
}

export function PhoneGame({ snapshot, connection, me, isLeader, disabled }: Props) {
  const game = snapshot.game;
  const secondsLeft = useSecondsLeft(game?.phase.endsAt ?? 0, connection.serverNow);
  const entry = game ? PHONE_GAMES[game.id] : undefined;
  if (!game || !entry) return <p className="hint">Loading the game…</p>;
  const { Phone } = entry;
  return (
    <>
      <div className={`game-area ${disabled ? 'paused' : ''}`}>
        <Phone
          view={game.view}
          privateView={snapshot.privateView}
          phase={game.phase}
          secondsLeft={secondsLeft}
          players={snapshot.players}
          me={me}
          isLeader={isLeader}
          send={(data) => {
            if (!disabled) connection.send({ type: 'input', data });
          }}
        />
      </div>
      {isLeader && <EndGameButton onEnd={() => connection.send({ type: 'lobby' })} />}
    </>
  );
}

/** Two taps to end the game, so a stray touch can't end it by accident. */
function EndGameButton({ onEnd }: { onEnd: () => void }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(timer);
  }, [armed]);
  return (
    <button
      className={`end-game ${armed ? 'armed' : ''}`}
      onClick={() => (armed ? onEnd() : setArmed(true))}
    >
      {armed ? 'Tap again to end the game' : 'End game'}
    </button>
  );
}
