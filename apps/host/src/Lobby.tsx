import { MAX_PLAYERS, joinUrl, type ButtonId, type RoomSnapshot } from '@hush/shared';
import { QrCode } from './QrCode.tsx';

/** Latest press per player id. `count` goes up with every press. */
export type Presses = Record<string, { button: ButtonId; count: number }>;

interface Props {
  snapshot: RoomSnapshot;
  /** Address phones use to reach the controller app (the PC's home-network address). */
  controllerHost: string;
  presses: Presses;
}

/** The TV lobby: big code, QR code, and the players who have joined. */
export function Lobby({ snapshot, controllerHost, presses }: Props) {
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
              <li key={p.id} className={p.connected && !p.away ? 'player' : 'player dim'}>
                <span className="seat">{p.seat}</span>
                {/* Each name gets its own direction from its first letter:
                    "هِشام" reads right-to-left, "Ali علي" stays left-to-right. */}
                <span className="name" dir="auto">
                  {p.name}
                </span>
                {p.id === leaderId && <span className="badge leader">Leader</span>}
                {/* AFK = left the game page (switched app, locked phone…). Helps spot answer-searching. */}
                {p.away && <span className="badge afk">AFK</span>}
                {!p.connected && <span className="badge">Reconnecting…</span>}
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
            ))}
          </ol>
        )}
        {players.length > 0 && <p className="waiting next-step">The party leader picks a game on their phone.</p>}
      </section>
    </main>
  );
}
