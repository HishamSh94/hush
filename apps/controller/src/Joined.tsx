import { useState } from 'react';
import type { AvatarId, RoomSnapshot } from '@hush/shared';
import { Avatar } from '@hush/theme/avatar';
import type { ConnectionStatus, PartyConnection } from '@hush/sdk';
import { ButtonPad } from './ButtonPad.tsx';
import { GamePicker } from './GamePicker.tsx';
import { NightToggle } from './NightToggle.tsx';
import { LanguageToggle } from './LanguageToggle.tsx';
import { SoundToggle } from './SoundToggle.tsx';
import { PhoneGame } from './PhoneGame.tsx';
import { PhoneResults } from './PhoneResults.tsx';
import { PlayerMenu } from './PlayerMenu.tsx';
import { usePresence } from './usePresence.ts';

interface Props {
  snapshot: RoomSnapshot;
  connection: PartyConnection;
  status: ConnectionStatus;
  onRename: (name: string) => void;
  onAvatar: (avatar: AvatarId) => void;
  onLeave: () => void;
}

/** Everything after joining: the lobby, the game being played, and the results. */
export function Joined({ snapshot, connection, status, onRename, onAvatar, onLeave }: Props) {
  usePresence(connection, status);
  const [menuOpen, setMenuOpen] = useState(false);
  const myId = connection.myId;
  const me = snapshot.players.find((p) => p.id === myId);
  const isLeader = snapshot.leaderId === myId;
  const reconnecting = status === 'reconnecting';

  const banner = reconnecting ? (
    <p className="banner" role="status">
      Reconnecting… your seat is saved.
    </p>
  ) : (
    !snapshot.hostConnected && (
      <p className="banner" role="status">
        Waiting for the TV to come back…
      </p>
    )
  );

  if (!me) {
    return (
      <main className="screen">
        <p className="hint">Joining…</p>
      </main>
    );
  }

  if (snapshot.phase === 'playing') {
    return (
      <main className="screen playing">
        {banner}
        <PhoneGame snapshot={snapshot} connection={connection} me={me} isLeader={isLeader} disabled={reconnecting} />
      </main>
    );
  }

  if (snapshot.phase === 'results') {
    return (
      <main className="screen">
        {banner}
        <PhoneResults snapshot={snapshot} connection={connection} me={me} isLeader={isLeader} />
      </main>
    );
  }

  // Lobby
  const others = snapshot.players.length - 1;
  const leaderName = snapshot.players.find((p) => p.id === snapshot.leaderId)?.name ?? 'the party leader';
  return (
    <main className="screen joined">
      {banner}
      <header className="joined-head">
        <p className="eyebrow">Room {snapshot.code}</p>
        {/* Tap your name for options: change name, leader tools, leave. */}
        <button className="me" onClick={() => setMenuOpen(true)} aria-haspopup="dialog">
          <Avatar avatar={me.avatar} size={44} decorative />
          <span className="name" dir="auto">
            {me.name}
          </span>
          {isLeader && <span className="tag">Leader</span>}
          <span className="me-more" aria-hidden="true">
            •••
          </span>
          <span className="visually-hidden">Options</span>
        </button>
        <p className="hint">
          {others === 0 ? 'Waiting for friends to join…' : `${others} other ${others === 1 ? 'player' : 'players'} here.`}
          {isLeader ? " You're the party leader." : ''}
        </p>
      </header>
      {isLeader && (
        <div className="room-switches">
          <LanguageToggle connection={connection} language={snapshot.language} />
          <NightToggle connection={connection} night={snapshot.night} />
          <SoundToggle connection={connection} sound={snapshot.sound} />
        </div>
      )}
      {isLeader ? (
        <GamePicker connection={connection} playerCount={snapshot.players.length} language={snapshot.language} />
      ) : (
        <p className="hint">
          Waiting for <bdi>{leaderName}</bdi> to pick a game…
        </p>
      )}
      {/* Presses while offline would arrive late, so the pad is paused until we're back. */}
      {/* The A/B test buttons: only for players waiting; the leader's screen is for picking a game. */}
      {!isLeader && <ButtonPad connection={connection} disabled={reconnecting} />}
      {menuOpen && (
        <PlayerMenu
          snapshot={snapshot}
          me={me}
          isLeader={isLeader}
          connection={connection}
          onRename={onRename}
          onAvatar={onAvatar}
          onLeave={onLeave}
          onClose={() => setMenuOpen(false)}
        />
      )}
    </main>
  );
}
