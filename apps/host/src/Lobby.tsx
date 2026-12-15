import { MAX_PLAYERS, joinUrl, type RoomSnapshot } from '@hush/shared';
import { QrCode } from './QrCode.tsx';

interface Props {
  snapshot: RoomSnapshot;
  /** Address phones use to reach the controller app (the PC's home-network address). */
  controllerHost: string;
}

/** The TV lobby: big code, QR code, and the players who have joined. */
export function Lobby({ snapshot, controllerHost }: Props) {
  const url = joinUrl(controllerHost, snapshot.code);
  const shortUrl = url.replace(/^https?:\/\//, '').replace(/\/j\/.*$/, '');
  const { players, leaderId } = snapshot;

  return (
    <main className="lobby">
      <section className="join-panel" aria-label="How to join">
        <div className="join-text">
          <p className="eyebrow">Join on your phone</p>
          <p className="room-code" aria-label={`Room code ${snapshot.code.split('').join(' ')}`}>
            {snapshot.code}
          </p>
          <p className="join-how">
            Scan the QR code, or open <strong>{shortUrl}</strong> and enter the code.
          </p>
        </div>
        <QrCode text={url} label={`QR code to join room ${snapshot.code}`} />
      </section>

      <section className="players-panel" aria-label="Players">
        <h2>
          Players <span className="count">{players.length}/{MAX_PLAYERS}</span>
        </h2>
        {players.length === 0 ? (
          <p className="waiting">Waiting for players… The first to join becomes the party leader.</p>
        ) : (
          <ol className="players">
            {players.map((p) => (
              <li key={p.id} className={p.connected ? 'player' : 'player away'}>
                <span className="seat">{p.seat}</span>
                {/* Each name gets its own direction from its first letter:
                    "هِشام" reads right-to-left, "Ali علي" stays left-to-right. */}
                <span className="name" dir="auto">
                  {p.name}
                </span>
                {p.id === leaderId && <span className="badge leader">Leader</span>}
                {!p.connected && <span className="badge">Reconnecting…</span>}
              </li>
            ))}
          </ol>
        )}
      </section>
    </main>
  );
}
