import { useCallback, useEffect, useRef, useState } from 'react';
import { APP_NAME, type RoomSnapshot } from '@hush/shared';
import {
  defaultServerHost,
  fetchServerHealth,
  hostParty,
  type ConnectionStatus,
  type PartyConnection,
} from '@hush/sdk';
import { Lobby, type Presses } from './Lobby.tsx';

type Screen =
  | { kind: 'connecting' }
  | { kind: 'lobby'; snapshot: RoomSnapshot; controllerHost: string }
  | { kind: 'error'; message: string };

const isLocalhost = (host: string) => host === 'localhost' || host === '127.0.0.1' || host === '[::1]';

export function App() {
  const [screen, setScreen] = useState<Screen>({ kind: 'connecting' });
  // Bumping this number creates a fresh room (used by the "New room" button).
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  /** Each player's latest button press, so their row can flash. */
  const [presses, setPresses] = useState<Presses>({});
  /** The TV's own link to the server. */
  const [linkStatus, setLinkStatus] = useState<ConnectionStatus>('connected');

  useEffect(() => {
    let cancelled = false;
    let connection: PartyConnection | undefined;
    setScreen({ kind: 'connecting' });

    (async () => {
      try {
        const health = await fetchServerHealth();
        // Phones can't open "localhost" (that would be the phone itself), so use the PC's home address.
        const pageHost = defaultServerHost();
        const controllerHost = isLocalhost(pageHost) ? (health.lanAddress ?? pageHost) : pageHost;

        connection = await hostParty();
        if (cancelled) {
          await connection.leave();
          return;
        }
        connection.onChange((snapshot) => setScreen({ kind: 'lobby', snapshot, controllerHost }));
        connection.onStatus(setLinkStatus);
        connection.onEvent((event) => {
          if (event.type !== 'pressed') return;
          // A new `count` restarts the flash animation even when the same button is pressed again.
          setPresses((all) => ({
            ...all,
            [event.playerId]: { button: event.button, count: (all[event.playerId]?.count ?? 0) + 1 },
          }));
        });
        connection.onClosed(() => {
          if (!cancelled) setScreen({ kind: 'error', message: 'The connection to the server was lost.' });
        });
      } catch {
        if (!cancelled) setScreen({ kind: 'error', message: "Can't reach the game server." });
      }
    })();

    return () => {
      cancelled = true;
      void connection?.leave();
    };
  }, [attempt]);

  if (screen.kind === 'lobby') {
    return (
      <>
        {linkStatus === 'reconnecting' && (
          <p className="banner" role="status">
            Connection lost. Reconnecting…
          </p>
        )}
        <Lobby snapshot={screen.snapshot} controllerHost={screen.controllerHost} presses={presses} />
      </>
    );
  }
  if (screen.kind === 'error') return <ErrorScreen message={screen.message} onRetry={retry} />;
  return (
    <main className="center">
      <h1 className="logo">{APP_NAME}</h1>
      <p className="subtitle">Opening a room…</p>
    </main>
  );
}

function ErrorScreen({ message, onRetry }: { message: string; onRetry: () => void }) {
  // Focus the button so the TV remote's OK / Enter key works straight away.
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => button.current?.focus(), []);
  return (
    <main className="center">
      <h1 className="logo">{APP_NAME}</h1>
      <p className="subtitle" role="alert">
        {message}
      </p>
      <button ref={button} className="button" onClick={onRetry}>
        New room
      </button>
    </main>
  );
}
