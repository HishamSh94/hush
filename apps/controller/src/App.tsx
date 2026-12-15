import { useCallback, useEffect, useState } from 'react';
import { APP_NAME, CLOSE_KICKED, type RoomSnapshot } from '@hush/shared';
import { JoinFailedError, joinParty, type JoinFailure, type PartyConnection } from '@hush/sdk';
import { JoinForm } from './JoinForm.tsx';
import { Joined } from './Joined.tsx';

const NAME_KEY = 'hush.name';

/** The QR code opens /j/ABCD. Anything else starts with an empty code. */
function codeFromUrl(): string {
  const match = location.pathname.match(/^\/j\/([^/]+)/i);
  return match ? decodeURIComponent(match[1]!) : '';
}

function savedName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

type Screen =
  | { kind: 'form'; failure: JoinFailure | null; busy: boolean }
  | { kind: 'joined'; connection: PartyConnection; snapshot: RoomSnapshot | null }
  | { kind: 'ended'; reason: 'kicked' | 'closed' };

export function App() {
  const [screen, setScreen] = useState<Screen>({ kind: 'form', failure: null, busy: false });
  const [code, setCode] = useState(codeFromUrl);
  const [name, setName] = useState(savedName);

  const join = useCallback(async (newCode: string, newName: string) => {
    setCode(newCode);
    setName(newName);
    setScreen({ kind: 'form', failure: null, busy: true });
    try {
      const connection = await joinParty(newCode, newName);
      try {
        localStorage.setItem(NAME_KEY, newName.trim());
      } catch {
        /* private browsing: fine, we just won't remember the name */
      }
      // Keep the room in the address bar (so the page shows which room you're in).
      history.replaceState(null, '', `/j/${connection.code}`);
      setScreen({ kind: 'joined', connection, snapshot: connection.snapshot() });
    } catch (error) {
      const failure = error instanceof JoinFailedError ? error.reason : 'SERVER_UNREACHABLE';
      setScreen({ kind: 'form', failure, busy: false });
    }
  }, []);

  // While joined: follow room updates, and notice when we are removed or the room closes.
  const connection = screen.kind === 'joined' ? screen.connection : null;
  useEffect(() => {
    if (!connection) return;
    const offChange = connection.onChange((snapshot) =>
      setScreen((s) => (s.kind === 'joined' ? { ...s, snapshot } : s)),
    );
    const offClosed = connection.onClosed((closeCode) =>
      setScreen({ kind: 'ended', reason: closeCode === CLOSE_KICKED ? 'kicked' : 'closed' }),
    );
    return () => {
      offChange();
      offClosed();
    };
  }, [connection]);

  if (screen.kind === 'joined') {
    return screen.snapshot ? (
      <Joined snapshot={screen.snapshot} connection={screen.connection} />
    ) : (
      <main className="screen">
        <p className="hint">Joining…</p>
      </main>
    );
  }

  if (screen.kind === 'ended') {
    return (
      <main className="screen">
        <h1 className="logo">{APP_NAME}</h1>
        <p className="hint" role="alert">
          {screen.reason === 'kicked' ? 'You were removed from the room by the party leader.' : 'The room was closed.'}
        </p>
        <button
          className="button"
          onClick={() => {
            history.replaceState(null, '', '/');
            setCode('');
            setScreen({ kind: 'form', failure: null, busy: false });
          }}
        >
          Join a room
        </button>
      </main>
    );
  }

  return (
    <JoinForm
      // A new key resets the form fields when we come back from the "ended" screen.
      key={code === '' ? 'empty' : 'filled'}
      initialCode={code}
      initialName={name}
      busy={screen.busy}
      failure={screen.failure}
      onJoin={join}
    />
  );
}
