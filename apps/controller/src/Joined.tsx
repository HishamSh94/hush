import type { RoomSnapshot } from '@hush/shared';
import type { ConnectionStatus, PartyConnection } from '@hush/sdk';
import { ButtonPad } from './ButtonPad.tsx';
import { usePresence } from './usePresence.ts';

interface Props {
  snapshot: RoomSnapshot;
  connection: PartyConnection;
  status: ConnectionStatus;
}

/** Shown after joining: who you are, your seat, whether you lead the party, and the test buttons. */
export function Joined({ snapshot, connection, status }: Props) {
  usePresence(connection, status);
  const myId = connection.myId;
  const me = snapshot.players.find((p) => p.id === myId);
  const isLeader = snapshot.leaderId === myId;
  const others = snapshot.players.length - 1;
  const reconnecting = status === 'reconnecting';

  return (
    <main className="screen joined">
      {reconnecting ? (
        <p className="banner" role="status">
          Reconnecting… your seat is saved.
        </p>
      ) : (
        !snapshot.hostConnected && (
          <p className="banner" role="status">
            Waiting for the TV to come back…
          </p>
        )
      )}
      <header className="joined-head">
        <p className="eyebrow">Room {snapshot.code}</p>
        {me && (
          <div className="me">
            <span className="seat">{me.seat}</span>
            <span className="name" dir="auto">
              {me.name}
            </span>
            {isLeader && <span className="badge leader">Leader</span>}
          </div>
        )}
        <p className="hint">
          {snapshot.phase === 'playing'
            ? 'The game has started. Watch the TV!'
            : others === 0
              ? 'Waiting for friends to join…'
              : `${others} other ${others === 1 ? 'player' : 'players'} here.`}
          {isLeader && snapshot.phase === 'lobby' ? " You're the party leader." : ''}
        </p>
      </header>
      {/* Presses while offline would arrive late, so the pad is paused until we're back. */}
      <ButtonPad connection={connection} disabled={reconnecting} />
    </main>
  );
}
