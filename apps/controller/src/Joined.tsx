import type { RoomSnapshot } from '@hush/shared';

/** Shown after joining: who you are, your seat, and whether you lead the party. */
export function Joined({ snapshot, myId }: { snapshot: RoomSnapshot; myId: string }) {
  const me = snapshot.players.find((p) => p.id === myId);
  const isLeader = snapshot.leaderId === myId;
  const others = snapshot.players.length - 1;

  return (
    <main className="screen">
      <p className="eyebrow">Room {snapshot.code}</p>
      <h1 className="big">You're in!</h1>
      {me && (
        <div className="me">
          <span className="seat">{me.seat}</span>
          <span className="name" dir="auto">
            {me.name}
          </span>
        </div>
      )}
      {isLeader && (
        <p className="leader-note">
          <span className="badge leader">Leader</span> You're the party leader. You'll start the game.
        </p>
      )}
      <p className="hint">
        {snapshot.phase === 'playing'
          ? 'The game has started. Watch the TV!'
          : others === 0
            ? 'Waiting for friends to join… Look at the TV.'
            : `${others} other ${others === 1 ? 'player' : 'players'} here. Look at the TV.`}
      </p>
    </main>
  );
}
