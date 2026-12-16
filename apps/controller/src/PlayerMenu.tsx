// Opens when a player taps their own name in the lobby.
// Everyone: change name, leave. The party leader also: hand over the leader role, remove a player.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { PLAYER_NAME_MAX, checkPlayerName, type AvatarId, type PlayerInfo, type RoomSnapshot } from '@hush/shared';
import { Avatar } from '@hush/theme/avatar';
import { AvatarPicker } from './AvatarPicker.tsx';
import type { PartyConnection } from '@hush/sdk';

type View =
  | { kind: 'menu' }
  | { kind: 'rename' }
  | { kind: 'avatar' }
  | { kind: 'pick'; action: 'leader' | 'remove' }
  | { kind: 'confirmRemove'; player: PlayerInfo }
  | { kind: 'confirmLeave' };

interface Props {
  snapshot: RoomSnapshot;
  me: PlayerInfo;
  isLeader: boolean;
  connection: PartyConnection;
  onRename: (name: string) => void;
  onAvatar: (avatar: AvatarId) => void;
  onLeave: () => void;
  onClose: () => void;
}

export function PlayerMenu({ snapshot, me, isLeader, connection, onRename, onAvatar, onLeave, onClose }: Props) {
  const [view, setView] = useState<View>({ kind: 'menu' });
  const others = snapshot.players.filter((p) => p.id !== me.id);
  const sheet = useRef<HTMLDivElement>(null);

  // Escape closes; focus moves into the sheet so keyboard and screen-reader users land in it.
  useEffect(() => {
    const box = sheet.current;
    (box?.querySelector<HTMLElement>('input') ?? box?.querySelector<HTMLElement>('.menu-list button'))?.focus();
  }, [view.kind]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [onClose]);

  let title = 'Options';
  let body;
  if (view.kind === 'menu') {
    body = (
      <div className="menu-list">
        <button className="menu-item" onClick={() => setView({ kind: 'rename' })}>
          Change name
        </button>
        <button className="menu-item" onClick={() => setView({ kind: 'avatar' })}>
          Change character
        </button>
        {isLeader && others.length > 0 && (
          <>
            <button className="menu-item" onClick={() => setView({ kind: 'pick', action: 'leader' })}>
              Make someone else leader
            </button>
            <button className="menu-item" onClick={() => setView({ kind: 'pick', action: 'remove' })}>
              Remove a player
            </button>
          </>
        )}
        <button className="menu-item danger" onClick={() => setView({ kind: 'confirmLeave' })}>
          Leave the room
        </button>
      </div>
    );
  } else if (view.kind === 'rename') {
    title = 'Change name';
    body = <RenameForm current={me.name} onSave={(name) => (onRename(name), onClose())} />;
  } else if (view.kind === 'avatar') {
    title = 'Change character';
    body = (
      <div className="menu-list">
        <AvatarPicker value={me.avatar} onPick={(avatar) => (onAvatar(avatar), onClose())} label="Pick your character" />
      </div>
    );
  } else if (view.kind === 'pick') {
    title = view.action === 'leader' ? 'Who should lead?' : 'Remove who?';
    body = (
      <div className="menu-list">
        {others.map((p) => (
          <button
            key={p.id}
            className="menu-item player-item"
            onClick={() => {
              if (view.action === 'leader') {
                connection.send({ type: 'makeLeader', playerId: p.id });
                onClose();
              } else {
                setView({ kind: 'confirmRemove', player: p });
              }
            }}
          >
            <Avatar avatar={p.avatar} size={40} decorative />
            <span className="name" dir="auto">
              {p.name}
            </span>
          </button>
        ))}
      </div>
    );
  } else if (view.kind === 'confirmRemove') {
    const target = view.player;
    title = 'Remove player?';
    body = (
      <div className="menu-list">
        <p className="hint">
          <bdi>{target.name}</bdi> leaves the room. They can join again with the code.
        </p>
        <button
          className="button danger"
          onClick={() => {
            connection.send({ type: 'kick', playerId: target.id });
            onClose();
          }}
        >
          Remove
        </button>
      </div>
    );
  } else {
    title = 'Leave the room?';
    body = (
      <div className="menu-list">
        <p className="hint">
          {isLeader && others.length > 0
            ? 'Your seat is freed and the next player becomes the leader. '
            : 'Your seat is freed. '}
          You can join again with the code on the TV.
        </p>
        <button className="button danger" onClick={onLeave}>
          Leave
        </button>
      </div>
    );
  }

  return (
    // Tapping the dimmed background closes the menu.
    <div className="sheet-backdrop" onClick={onClose}>
      <div
        ref={sheet}
        className="sheet sticker"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-head">
          {view.kind !== 'menu' && (
            <button className="sheet-back" onClick={() => setView({ kind: 'menu' })} aria-label="Back">
              ‹
            </button>
          )}
          <h2>{title}</h2>
          <button className="sheet-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        {body}
      </div>
    </div>
  );
}

function RenameForm({ current, onSave }: { current: string; onSave: (name: string) => void }) {
  const [name, setName] = useState(current);
  const check = checkPlayerName(name);
  const canSave = check.ok && check.name !== current;
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.select(), []);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (canSave && check.ok) onSave(check.name);
  }

  return (
    <form className="menu-list" onSubmit={submit} noValidate>
      <input
        ref={input}
        className="input"
        value={name}
        onChange={(e) => setName(e.target.value)}
        dir="auto"
        aria-label="New name"
        autoComplete="nickname"
        autoCorrect="off"
        spellCheck={false}
        maxLength={PLAYER_NAME_MAX * 4}
        enterKeyHint="done"
      />
      {!check.ok && check.problem === 'TOO_LONG' && (
        <p className="alert" role="alert">
          Up to {PLAYER_NAME_MAX} characters.
        </p>
      )}
      {!check.ok && check.problem === 'NOT_ALLOWED' && (
        <p className="alert" role="alert">
          Let's keep names friendly. Try another one.
        </p>
      )}
      <button className="button" type="submit" disabled={!canSave}>
        Save
      </button>
    </form>
  );
}
