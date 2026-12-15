import { useCallback, useEffect, useRef, useState } from 'react';
import { APP_NAME, CLOSE_KICKED, type RoomSnapshot } from '@hush/shared';
import {
  JoinFailedError,
  joinParty,
  rejoinParty,
  ticketRoomCode,
  type ConnectionStatus,
  type JoinFailure,
  type PartyConnection,
} from '@hush/sdk';
import { JoinForm } from './JoinForm.tsx';
import { Joined } from './Joined.tsx';
import { clearTicket, loadTicket, saveTicket } from './ticket.ts';
import { useNightMode } from './useNightMode.ts';
import { Home } from './Home.tsx';

const NAME_KEY = 'hush.name';

/** The home page is the bare address (hushparty.app/); /join and /j/ABCD go straight to the join form. */
const isHomePath = () => location.pathname === '/' || location.pathname === '';

/** The QR code opens /j/ABCD. Anything else starts with an empty code. */
function codeFromUrl(): string {
  const match = location.pathname.match(/^\/j\/([^/]+)/i);
  return match ? decodeURIComponent(match[1]!).toUpperCase() : '';
}

function savedName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

/** A saved ticket for the room in the address bar, if any (so a reload puts us back in our seat). */
function ticketForThisPage(): string | null {
  const ticket = loadTicket();
  return ticket && ticketRoomCode(ticket) === codeFromUrl() ? ticket : null;
}

/**
 * Started once per page load (outside React, so React's double-run in development
 * can't send the same ticket twice).
 */
let firstRejoin: Promise<PartyConnection | null> | null = null;
function rejoinOnce(ticket: string) {
  firstRejoin ??= rejoinParty(ticket).catch(() => null);
  return firstRejoin;
}

/** Colyseus gave up retrying, or the socket died abnormally: worth one more try with the ticket. */
const CLOSE_FAILED_TO_RECONNECT = 4003;
const CLOSE_ABNORMAL = 1006;

type Screen =
  | { kind: 'home' }
  | { kind: 'rejoining' }
  | { kind: 'form'; failure: JoinFailure | null; busy: boolean }
  | { kind: 'joined'; connection: PartyConnection; snapshot: RoomSnapshot | null; status: ConnectionStatus }
  | { kind: 'ended'; reason: 'kicked' | 'closed' };

export function App() {
  const [screen, setScreen] = useState<Screen>(() =>
    ticketForThisPage()
      ? { kind: 'rejoining' }
      : isHomePath()
        ? { kind: 'home' }
        : { kind: 'form', failure: null, busy: false },
  );
  const [code, setCode] = useState(codeFromUrl);
  const [name, setName] = useState(savedName);
  // Night mode follows the room; outside a room (join form, "room closed") it's day.
  useNightMode(screen.kind === 'joined' && screen.snapshot?.night === true);

  /** Set while we leave on purpose, so the closed connection isn't shown as "The room was closed". */
  const leaving = useRef(false);

  const enter = useCallback((connection: PartyConnection) => {
    saveTicket(connection.ticket());
    history.replaceState(null, '', `/j/${connection.code}`);
    setScreen({ kind: 'joined', connection, snapshot: connection.snapshot(), status: connection.status() });
  }, []);

  // Page reload with a saved ticket: try to take our seat back first.
  useEffect(() => {
    const ticket = ticketForThisPage();
    if (!ticket) return;
    void rejoinOnce(ticket).then((connection) => {
      if (connection) {
        enter(connection);
      } else {
        clearTicket();
        setScreen({ kind: 'form', failure: null, busy: false });
      }
    });
  }, [enter]);

  const join = useCallback(
    async (newCode: string, newName: string) => {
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
        enter(connection);
      } catch (error) {
        const failure = error instanceof JoinFailedError ? error.reason : 'SERVER_UNREACHABLE';
        setScreen({ kind: 'form', failure, busy: false });
      }
    },
    [enter],
  );

  // Browser "back" from the join form returns to the home page (and "forward" goes back to the form).
  useEffect(() => {
    const onPop = () =>
      setScreen((s) =>
        s.kind === 'home' || s.kind === 'form' || s.kind === 'ended'
          ? isHomePath()
            ? { kind: 'home' }
            : { kind: 'form', failure: null, busy: false }
          : s,
      );
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // While joined: follow room updates and connection status; handle the end of the connection.
  const connection = screen.kind === 'joined' ? screen.connection : null;
  useEffect(() => {
    if (!connection) return;
    // The ticket changes after every reconnect, and Colyseus only swaps in the new one a moment
    // after announcing "reconnected". Saving it on every room update keeps the stored one current.
    const offChange = connection.onChange((snapshot) => {
      saveTicket(connection.ticket());
      setScreen((s) => (s.kind === 'joined' && s.connection === connection ? { ...s, snapshot } : s));
    });
    const offStatus = connection.onStatus((status) => {
      setTimeout(() => saveTicket(connection.ticket()), 0);
      setScreen((s) => (s.kind === 'joined' && s.connection === connection ? { ...s, status } : s));
    });
    const offClosed = connection.onClosed(async (closeCode) => {
      if (leaving.current) return;
      if (closeCode === CLOSE_KICKED) {
        clearTicket();
        setScreen({ kind: 'ended', reason: 'kicked' });
        return;
      }
      // Automatic retries ran out (e.g. the phone slept and timers paused): one last try with the ticket.
      const ticket = loadTicket();
      if ((closeCode === CLOSE_FAILED_TO_RECONNECT || closeCode === CLOSE_ABNORMAL) && ticket) {
        setScreen((s) => (s.kind === 'joined' ? { ...s, status: 'reconnecting' } : s));
        const again = await rejoinParty(ticket).catch(() => null);
        if (again) return enter(again);
      }
      clearTicket();
      setScreen({ kind: 'ended', reason: 'closed' });
    });
    // Development only: type hushDrop() in the browser console to fake a Wi-Fi drop.
    if (import.meta.env.DEV) (window as unknown as { hushDrop?: () => void }).hushDrop = () => connection.simulateDrop();
    return () => {
      offChange();
      offStatus();
      offClosed();
    };
  }, [connection, enter]);

  if (screen.kind === 'home') {
    return (
      <Home
        onJoin={() => {
          history.pushState(null, '', '/join');
          setScreen({ kind: 'form', failure: null, busy: false });
        }}
      />
    );
  }

  if (screen.kind === 'rejoining') {
    return (
      <main className="screen">
        <h1 className="logo brand">{APP_NAME.toLowerCase()}!</h1>
        <p className="hint">Getting your seat back…</p>
      </main>
    );
  }

  if (screen.kind === 'joined') {
    const joined = screen;
    const rename = (newName: string) => {
      joined.connection.send({ type: 'rename', name: newName });
      setName(newName);
      try {
        localStorage.setItem(NAME_KEY, newName);
      } catch {
        /* private browsing */
      }
    };
    const leave = async () => {
      leaving.current = true;
      clearTicket();
      await joined.connection.leave().catch(() => undefined);
      leaving.current = false;
      history.replaceState(null, '', '/join');
      setCode('');
      setScreen({ kind: 'form', failure: null, busy: false });
    };
    return screen.snapshot ? (
      <Joined
        snapshot={screen.snapshot}
        connection={screen.connection}
        status={screen.status}
        onRename={rename}
        onLeave={() => void leave()}
      />
    ) : (
      <main className="screen">
        <p className="hint">Joining…</p>
      </main>
    );
  }

  if (screen.kind === 'ended') {
    return (
      <main className="screen">
        <h1 className="logo brand">{APP_NAME.toLowerCase()}!</h1>
        <p className="hint" role="alert">
          {screen.reason === 'kicked' ? 'You were removed from the room by the party leader.' : 'The room was closed.'}
        </p>
        <button
          className="button"
          onClick={() => {
            history.replaceState(null, '', '/join');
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
