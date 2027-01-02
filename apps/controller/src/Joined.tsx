import { useCallback, useState } from 'react';
import type { AvatarId, RoomSnapshot } from '@hush/shared';
import { Avatar } from '@hush/theme/avatar';
import type { ConnectionStatus, PartyConnection } from '@hush/sdk';
import { GamePicker } from './GamePicker.tsx';
import { NightToggle } from './NightToggle.tsx';
import { LanguageToggle } from './LanguageToggle.tsx';
import { SoundToggle } from './SoundToggle.tsx';
import { PhoneGame } from './PhoneGame.tsx';
import { PhoneResults } from './PhoneResults.tsx';
import { PlayerMenu } from './PlayerMenu.tsx';
import { useBackAsks } from './appBack.ts';
import { useKeepAwake } from './useKeepAwake.ts';
import { usePresence } from './usePresence.ts';
import { useLeavers } from '@hush/sdk/leavers';
import { arCount, texts, useTexts } from '@hush/sdk/language';

const TEXT = texts(
  {
    reconnecting: 'Reconnecting… your seat is saved.',
    tvGone: 'Waiting for the TV to come back…',
    joining: 'Joining…',
    room: 'Room',
    leader: 'Leader',
    options: 'Options',
    report: 'Report a player',
    alone: 'Waiting for friends to join…',
    others: (n: number) => `${n} other ${n === 1 ? 'player' : 'players'} here.`,
    youLead: " You're the party leader.",
    theLeader: 'the party leader',
    waitingBefore: 'Waiting for ',
    waitingAfter: ' to pick a game…',
  },
  {
    reconnecting: 'نعيد الاتصال… مقعدك محفوظ.',
    tvGone: 'ننتظر عودة التلفاز…',
    joining: 'جارٍ الدخول…',
    room: 'الغرفة',
    leader: 'القائد',
    options: 'خيارات',
    report: 'أبلغ عن لاعب',
    alone: 'ننتظر انضمام الأصدقاء…',
    others: (n) => `معك هنا ${arCount(n, 'لاعب واحد', 'لاعبان', 'لاعبين', 'لاعبًا')}.`,
    youLead: ' أنت قائد الحفلة.',
    theLeader: 'قائد الحفلة',
    waitingBefore: 'ننتظر ',
    waitingAfter: ' ليختار لعبة…',
  },
);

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
  useKeepAwake();
  const notices = useLeavers(snapshot.players, snapshot.phase === 'playing', connection.myId);
  const t = useTexts(TEXT);
  const [menuOpen, setMenuOpen] = useState(false);
  // The phone app's Back button: "Leave the room?", in a game too.
  const [leaving, setLeaving] = useState(false);
  const [reporting, setReporting] = useState(false);
  useBackAsks(useCallback(() => setLeaving(true), []));
  const myId = connection.myId;
  const me = snapshot.players.find((p) => p.id === myId);
  const isLeader = snapshot.leaderId === myId;
  const reconnecting = status === 'reconnecting';

  const notice = notices.length > 0 && (
    <p key={notices.at(-1)!.key} className="notice" role="status">
      <bdi>{notices.at(-1)!.name}</bdi>
      {notices.at(-1)!.text}
    </p>
  );
  const banner = reconnecting ? (
    <p className="banner" role="status">
      {t.reconnecting}
    </p>
  ) : (
    !snapshot.hostConnected && (
      <p className="banner" role="status">
        {t.tvGone}
      </p>
    )
  ) || notice;

  if (!me) {
    return (
      <main className="screen">
        <p className="hint">{t.joining}</p>
      </main>
    );
  }

  const leaveQuestion = leaving && (
    <PlayerMenu
      leaving
      snapshot={snapshot}
      me={me}
      isLeader={isLeader}
      connection={connection}
      onRename={onRename}
      onAvatar={onAvatar}
      onLeave={onLeave}
      onClose={() => setLeaving(false)}
    />
  );

  if (snapshot.phase === 'playing') {
    return (
      <main className="screen playing">
        {banner}
        <PhoneGame snapshot={snapshot} connection={connection} me={me} isLeader={isLeader} disabled={reconnecting} />
        {leaveQuestion}
      </main>
    );
  }

  if (snapshot.phase === 'results') {
    return (
      <main className="screen">
        {banner}
        <PhoneResults snapshot={snapshot} connection={connection} me={me} isLeader={isLeader} />
        {snapshot.players.length > 1 && (
          <button className="report-link" onClick={() => setReporting(true)}>
            {t.report}
          </button>
        )}
        {reporting && (
          <PlayerMenu
            reporting
            snapshot={snapshot}
            me={me}
            isLeader={isLeader}
            connection={connection}
            onRename={onRename}
            onAvatar={onAvatar}
            onLeave={onLeave}
            onClose={() => setReporting(false)}
          />
        )}
        {leaveQuestion}
      </main>
    );
  }

  // Lobby
  const message = snapshot.notice?.[snapshot.language];
  const others = snapshot.players.length - 1;
  const leaderName = snapshot.players.find((p) => p.id === snapshot.leaderId)?.name ?? t.theLeader;
  return (
    <main className="screen joined">
      {banner}
      <header className="joined-head">
        <p className="eyebrow">
          {t.room} <bdi dir="ltr">{snapshot.code}</bdi>
        </p>
        {/* Tap your name for options: change name, leader tools, leave. */}
        <button className="me" onClick={() => setMenuOpen(true)} aria-haspopup="dialog">
          <Avatar avatar={me.avatar} size={44} decorative />
          <span className="name" dir="auto">
            {me.name}
          </span>
          {me.pro && <span className="tag pro">Pro</span>}
          {isLeader && <span className="tag">{t.leader}</span>}
          <span className="me-more" aria-hidden="true">
            •••
          </span>
          <span className="visually-hidden">{t.options}</span>
        </button>
        <p className="hint">
          {others === 0 ? t.alone : t.others(others)}
          {isLeader ? t.youLead : ''}
        </p>
      </header>
      {message && <p className="owner-notice" dir="auto">{message}</p>}
      {isLeader && (
        <div className="room-switches">
          <LanguageToggle connection={connection} language={snapshot.language} />
          <NightToggle connection={connection} night={snapshot.night} />
          <SoundToggle connection={connection} sound={snapshot.sound} />
        </div>
      )}
      {isLeader ? (
        <GamePicker connection={connection} playerCount={snapshot.players.length} language={snapshot.language} votes={snapshot.votes ?? {}} off={snapshot.off} free={snapshot.free} />
      ) : (
        <>
          <p className="hint">
            {t.waitingBefore}
            <bdi>{leaderName}</bdi>
            {t.waitingAfter}
          </p>
          <GamePicker connection={connection} playerCount={snapshot.players.length} language={snapshot.language} votes={snapshot.votes ?? {}} off={snapshot.off} free={snapshot.free} voter={myId} />
        </>
      )}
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
      {leaveQuestion}
    </main>
  );
}
