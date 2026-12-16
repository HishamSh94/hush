import { useState } from 'react';
import { APP_NAME, MAX_PLAYERS, type ButtonId, type RoomSnapshot } from '@hush/shared';
import { TONES, seatTone, toneClass } from '@hush/theme';
import { useSoundCue } from '@hush/sdk/sound';
import { Avatar } from '@hush/theme/avatar';
import { QrCode } from './QrCode.tsx';
import { playerPageUrl } from './site.ts';

/** Latest press per player id. `count` goes up with every press. */
export type Presses = Record<string, { button: ButtonId; count: number }>;

interface Props {
  snapshot: RoomSnapshot;
  /** Address phones open to join, e.g. https://hushparty.app (no trailing slash). */
  joinBase: string;
  presses: Presses;
  /** Sound is on but the browser needs one press first: show a hint. */
  soundLocked?: boolean;
}

/** The TV lobby: big code, QR code, and the players who have joined. */
export function Lobby({ snapshot, joinBase, presses, soundLocked }: Props) {
  // A pop each time someone joins (not for players already here when the TV page opens).
  const count = snapshot.players.length;
  const [seen] = useState(count);
  useSoundCue('join', count > seen ? count : null);
  const url = `${joinBase}/j/${snapshot.code}`;
  // What people type: "hushparty.app" online, "192.168.1.8:5174" at home.
  const shortUrl = joinBase.replace(/^https?:\/\//, '');
  const { players, leaderId } = snapshot;
  const leaderName = players.find((p) => p.id === leaderId)?.name;

  return (
    <main className="lobby">
      <section className="join-panel" aria-label="How to join">
        <span className="brand brand-tv">{APP_NAME.toLowerCase()}!</span>
        <p className="eyebrow">Join on your phone</p>
        <p className="room-code" aria-label={`Room code ${snapshot.code.split('').join(' ')}`}>
          {snapshot.code.split('').map((letter, i) => (
            <span key={i} className={`code-tile sticker ${toneClass(TONES[i % TONES.length]!)}`} aria-hidden="true">
              {letter}
            </span>
          ))}
        </p>
        <div className="join-how">
          <div className="qr-card sticker">
            <QrCode text={url} label={`QR code to join room ${snapshot.code}`} />
          </div>
          <p>
            Scan the code, or open <strong>{shortUrl}</strong> on your phone and type the 4 letters.
          </p>
        </div>
        {soundLocked && (
          <p className="sound-hint" role="status">
            🔇 Press any button on the remote (or click) to turn on sound
          </p>
        )}
        <a className="switch-link" href={playerPageUrl()}>
          Play on this device instead
        </a>
      </section>

      <section className="players-panel sticker" aria-label="Players">
        <h2>
          Players{' '}
          <span className="count">
            {players.length} / {MAX_PLAYERS}
          </span>
        </h2>
        {players.length === 0 ? (
          <p className="waiting">Waiting for players… The first to join becomes the party leader.</p>
        ) : (
          <ol className={players.length > 6 ? 'players compact' : 'players'}>
            {players.map((p) => {
              const classes = ['player'];
              if (p.id === leaderId) classes.push('leader');
              if (!p.connected || p.away) classes.push('dim');
              return (
                <li key={p.id} className={classes.join(' ')}>
                  {/* The avatar, with a dot in the seat colour (games use seat colours). */}
                  <span className="seat-avatar">
                    <Avatar avatar={p.avatar} size="100%" decorative />
                    <span className={`seat-dot ${toneClass(seatTone(p.seat))}`} aria-hidden="true" />
                  </span>
                  {/* Each name gets its own direction from its first letter:
                      "هِشام" reads right-to-left, "Ali علي" stays left-to-right. */}
                  <span className="name" dir="auto">
                    {p.name}
                  </span>
                  {p.id === leaderId && <span className="tag">Leader</span>}
                  {/* AFK = left the game page (switched app, locked phone…). Helps spot answer-searching. */}
                  {/* One status tag, so the row always fits: lost connection beats "off the page". */}
                  {!p.connected ? (
                    <span className="tag afk" title="Phone lost its connection; the seat is held">
                      Offline
                    </span>
                  ) : (
                    p.away && <span className="tag afk">AFK</span>
                  )}
                  {!p.away && p.awayCount > 0 && (
                    <span className="left-count" title="Times this player left the game page">
                      left {p.awayCount}×
                    </span>
                  )}
                  {presses[p.id] && (
                    // The key changes on every press, so the flash animation plays again.
                    <span
                      key={presses[p.id]!.count}
                      className={`press press-${presses[p.id]!.button}`}
                      aria-label={`pressed ${presses[p.id]!.button}`}
                    >
                      {presses[p.id]!.button}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        )}
        {leaderName && (
          <p className="waiting next-step">
            <bdi>{leaderName}</bdi> is picking a game…
          </p>
        )}
      </section>
    </main>
  );
}
