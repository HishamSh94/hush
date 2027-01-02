import { useCallback, useEffect, useRef, useState } from 'react';
import {
  APP_NAME,
  CLOSE_KICKED,
  isAvatarId,
  isValidRoomCode,
  type AccountInfo,
  type AccountStatus,
  type AvatarId,
  type RoomSnapshot,
} from '@hush/shared';
import { LogoFace } from '@hush/theme/logo';
import {
  JoinFailedError,
  joinParty,
  rejoinParty,
  reportProblem,
  ticketRoomCode,
  type ConnectionStatus,
  type JoinFailure,
  type PartyConnection,
} from '@hush/sdk';
import { LanguageProvider, texts, usePageLanguage, useTexts } from '@hush/sdk/language';
import { accountStatus, accountsWanted, failureOf, saveProfile, type AccountFailure } from './account.ts';
import { useDeviceLanguage } from './deviceLanguage.tsx';
import { JoinForm } from './JoinForm.tsx';
import { Joined } from './Joined.tsx';
import { MyAccount } from './MyAccount.tsx';
import { ACCOUNT_TEXT, SignIn } from './SignIn.tsx';
import { inPhoneApp } from './site.ts';
import { clearTicket, loadTicket, saveTicket } from './ticket.ts';
import { useNightMode } from './useNightMode.ts';

const NAME_KEY = 'hush.name';
const AVATAR_KEY = 'hush.avatar';

/** Signed out or deleted on purpose: the next person on this phone starts fresh. */
export function forgetPlayer() {
  try {
    localStorage.removeItem(NAME_KEY);
    localStorage.removeItem(AVATAR_KEY);
  } catch {
    /* private browsing */
  }
}

/** The QR code opens /j/ABCD. Anything else starts with an empty code. */
function codeFromUrl(): string {
  const match = location.pathname.match(/^\/j\/([^/]+)/i);
  return match ? decodeURIComponent(match[1]!).toUpperCase() : '';
}

/**
 * The room this page is about. The phone app always opens on the join page, so there it is the party we still
 * have a seat in, if any: opening the app again brings you back.
 */
function startCode(): string {
  return codeFromUrl() || (inPhoneApp() ? ticketRoomCode(loadTicket() ?? '') : '') || '';
}

function savedName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

function savedAvatar(): AvatarId | null {
  try {
    const saved = localStorage.getItem(AVATAR_KEY);
    return isAvatarId(saved) ? saved : null;
  } catch {
    return null;
  }
}

function rememberAvatar(avatar: AvatarId) {
  try {
    localStorage.setItem(AVATAR_KEY, avatar);
  } catch {
    /* private browsing: fine, we just won't remember it */
  }
}

/** A saved ticket for this page's room, if any (so a reload puts us back in our seat). */
function ticketForThisPage(): string | null {
  const ticket = loadTicket();
  return ticket && ticketRoomCode(ticket) === startCode() ? ticket : null;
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

/** Reconnecting this long without success: get the seat back with the ticket instead. */
const STUCK_AFTER_MS = 5000;
/** The server refused the ticket for this long: the seat is gone (it can refuse briefly while it notices the drop). */
const SEAT_GONE_AFTER_MS = 20_000;

/** Colyseus gave up retrying, or the socket died abnormally: worth one more try with the ticket. */
const CLOSE_FAILED_TO_RECONNECT = 4003;
const CLOSE_ABNORMAL = 1006;

type Screen =
  | { kind: 'rejoining' }
  | { kind: 'form'; failure: JoinFailure | null; busy: boolean }
  | { kind: 'joined'; connection: PartyConnection; snapshot: RoomSnapshot | null; status: ConnectionStatus }
  | { kind: 'ended'; reason: 'kicked' | 'closed' };

const TEXT = texts(
  {
    rejoining: 'Getting your seat back…',
    joining: 'Joining…',
    kicked: 'You were removed from the room by the party leader.',
    closed: 'The room was closed.',
    joinRoom: 'Join a room',
    loading: 'One moment…',
    tryAgain: 'Try again',
  },
  {
    rejoining: 'نعيد لك مقعدك…',
    joining: 'جارٍ الدخول…',
    kicked: 'أخرجك قائد الحفلة من الغرفة.',
    closed: 'أُغلقت الغرفة.',
    joinRoom: 'ادخل غرفة',
    loading: 'لحظة من فضلك…',
    tryAgain: 'حاول مجددًا',
  },
);

/** The phone app, in the room's language once joined (the phone's own before). */
export function App() {
  const own = useDeviceLanguage();
  const [roomLanguage, setRoomLanguage] = useState<RoomSnapshot['language'] | null>(null);
  const language = roomLanguage ?? own;
  usePageLanguage(language);
  return (
    <LanguageProvider value={language}>
      <PhoneApp onRoomLanguage={setRoomLanguage} />
    </LanguageProvider>
  );
}

function PhoneApp({ onRoomLanguage }: { onRoomLanguage: (language: RoomSnapshot['language'] | null) => void }) {
  const t = useTexts(TEXT);
  const accountText = useTexts(ACCOUNT_TEXT);
  const own = useDeviceLanguage();
  const [screen, setScreen] = useState<Screen>(() =>
    ticketForThisPage() ? { kind: 'rejoining' } : { kind: 'form', failure: null, busy: false },
  );
  const [code, setCode] = useState(startCode);
  const [name, setName] = useState(savedName);
  const [avatar, setAvatar] = useState(savedAvatar);
  // Night mode follows the room; outside a room (join form, "room closed") it's day.
  useNightMode(screen.kind === 'joined' && screen.snapshot?.night === true);
  // Inside a room, the whole page follows the room's language.
  const roomLanguage = screen.kind === 'joined' ? (screen.snapshot?.language ?? null) : null;
  useEffect(() => onRoomLanguage(roomLanguage), [roomLanguage, onRoomLanguage]);

  // Player accounts (only when they are switched on): who is signed in on this phone?
  const [withAccounts] = useState(accountsWanted);
  const [account, setAccount] = useState<AccountStatus | 'loading' | 'unreachable'>('loading');
  const [accountFailure, setAccountFailure] = useState<AccountFailure | null>(null);
  const [showAccount, setShowAccount] = useState(false);
  const me = typeof account === 'object' ? account.me : null;
  const keepAccount = useCallback((info: AccountInfo) => {
    if (info.name) setName(info.name);
    if (info.avatar) setAvatar(info.avatar);
    setAccountFailure(null);
    // Without "newcomer": the question about their birthday is answered.
    setAccount((a) => (typeof a === 'object' ? { google: a.google, email: a.email, me: info } : a));
  }, []);
  const signedOut = useCallback((why: AccountFailure | null) => {
    setAccountFailure(why);
    setShowAccount(false);
    if (!why) {
      setName('');
      setAvatar(null);
      forgetPlayer();
    }
    setAccount((a) => (typeof a === 'object' ? { ...a, me: null } : a));
  }, []);
  const loadAccount = useCallback(async () => {
    setAccount('loading');
    try {
      const status = await accountStatus();
      setAccount(status);
      if (status.me) keepAccount(status.me);
    } catch (error) {
      setAccountFailure(failureOf(error));
      setAccount('unreachable');
    }
  }, [keepAccount]);
  useEffect(() => {
    if (withAccounts) void loadAccount();
  }, [withAccounts, loadAccount]);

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
        if (!codeFromUrl()) setCode(''); // the app's last party is over: an empty form
        setScreen({ kind: 'form', failure: null, busy: false });
      }
    });
  }, [enter]);

  /** Set by the first try to join, by itself or with the button: never go in by itself after that (a second seat). */
  const wentStraightIn = useRef(false);

  const join = useCallback(
    async (newCode: string, newName: string, newAvatar: AvatarId | null) => {
      wentStraightIn.current = true;
      setCode(newCode);
      setName(newName);
      setAvatar(newAvatar);
      setScreen({ kind: 'form', failure: null, busy: true });
      try {
        const connection = await joinParty(newCode, newName, undefined, newAvatar ?? undefined, own);
        if (newAvatar) rememberAvatar(newAvatar);
        try {
          localStorage.setItem(NAME_KEY, newName.trim());
        } catch {
          /* private browsing: fine, we just won't remember the name */
        }
        // The account remembers the last name and character, for this player's other phones.
        if (withAccounts) {
          saveProfile({ name: newName, ...(newAvatar ? { avatar: newAvatar } : {}) }).then(keepAccount, () => undefined);
        }
        enter(connection);
      } catch (error) {
        const failure = error instanceof JoinFailedError ? error.reason : 'SERVER_UNREACHABLE';
        if (withAccounts && failure === 'SIGN_IN') signedOut('SIGN_IN'); // the session ended meanwhile
        setScreen({ kind: 'form', failure, busy: false });
      }
    },
    [enter, own, withAccounts, keepAccount, signedOut],
  );

  // Signed in, and here from the QR code: straight into the room (once; if it fails, the form says why).
  useEffect(() => {
    if (!me?.name || screen.kind !== 'form' || wentStraightIn.current || !isValidRoomCode(code)) return;
    void join(code, me.name, me.avatar);
  }, [me, screen.kind, code, join]);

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
    // Watchdog: a reconnect try can hang forever after the phone wakes up (the library then waits on it).
    // Stuck for a few seconds, or the screen just came back on? Get the seat back with the saved ticket,
    // the same thing a page refresh does.
    let stuckSince: number | null = null;
    let kickNow = false;
    let refusals = 0;
    let trying = false;
    const unstick = async () => {
      if (connection.status() !== 'reconnecting') {
        stuckSince = null;
        refusals = 0;
        return;
      }
      if (document.hidden || trying) return;
      stuckSince ??= Date.now();
      if (!kickNow && Date.now() - stuckSince < STUCK_AFTER_MS) return;
      kickNow = false;
      const ticket = loadTicket();
      if (!ticket) return;
      trying = true;
      try {
        const again = await rejoinParty(ticket);
        if (connection.status() !== 'reconnecting') {
          // The connection came back by itself meanwhile: keep it.
          if (again) void again.leave().catch(() => undefined);
        } else if (again) {
          connection.abandon();
          enter(again);
          reportProblem('Phone rescued its seat after a stuck reconnect', 'warning');
        } else if (++refusals >= 2 && Date.now() - stuckSince > SEAT_GONE_AFTER_MS) {
          // Refused again and again: the seat really is gone.
          connection.abandon();
          clearTicket();
          setScreen({ kind: 'ended', reason: 'closed' });
          reportProblem('Phone lost its seat: the server refused the ticket', 'warning');
        }
      } catch {
        /* server unreachable (no Wi-Fi yet): try again on the next tick */
      } finally {
        trying = false;
      }
    };
    const tick = setInterval(() => void unstick(), 2000);
    const onWake = () => {
      // Coming back from sleep: don't wait for the stuck try.
      if (!document.hidden && connection.status() === 'reconnecting') kickNow = true;
      void unstick();
    };
    document.addEventListener('visibilitychange', onWake);
    addEventListener('online', onWake);
    addEventListener('pageshow', onWake);
    // Development only: type hushDrop() in the browser console to fake a Wi-Fi drop.
    if (import.meta.env.DEV) (window as unknown as { hushDrop?: () => void }).hushDrop = () => connection.simulateDrop();
    // hushHang(): the same, but the first retry hangs (as when a phone wakes up); the watchdog should recover.
    if (import.meta.env.DEV) (window as unknown as { hushHang?: () => void }).hushHang = () => connection.simulateStuckDrop();
    return () => {
      offChange();
      offStatus();
      offClosed();
      clearInterval(tick);
      document.removeEventListener('visibilitychange', onWake);
      removeEventListener('online', onWake);
      removeEventListener('pageshow', onWake);
    };
  }, [connection, enter]);

  if (screen.kind === 'rejoining') {
    return (
      <main className="screen">
        <div className="brand-lockup">
          <LogoFace />
          <h1 className="logo brand">{APP_NAME.toLowerCase()}!</h1>
        </div>
        <p className="hint">{t.rejoining}</p>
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
      if (withAccounts) saveProfile({ name: newName }).then(keepAccount, () => undefined);
    };
    const changeAvatar = (newAvatar: AvatarId) => {
      joined.connection.send({ type: 'avatar', avatar: newAvatar });
      setAvatar(newAvatar);
      rememberAvatar(newAvatar);
      if (withAccounts) saveProfile({ avatar: newAvatar }).then(keepAccount, () => undefined);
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
        onAvatar={changeAvatar}
        onLeave={() => void leave()}
      />
    ) : (
      <main className="screen">
        <p className="hint">{t.joining}</p>
      </main>
    );
  }

  if (screen.kind === 'ended') {
    return (
      <main className="screen">
        <div className="brand-lockup">
          <LogoFace />
          <h1 className="logo brand">{APP_NAME.toLowerCase()}!</h1>
        </div>
        <p className="hint" role="alert">
          {screen.reason === 'kicked' ? t.kicked : t.closed}
        </p>
        <button
          className="button"
          onClick={() => {
            history.replaceState(null, '', '/join');
            setCode('');
            setScreen({ kind: 'form', failure: null, busy: false });
          }}
        >
          {t.joinRoom}
        </button>
      </main>
    );
  }

  if (withAccounts && typeof account !== 'object') {
    return (
      <main className="screen">
        <div className="brand-lockup">
          <LogoFace />
          <h1 className="logo brand">{APP_NAME.toLowerCase()}!</h1>
        </div>
        {account === 'loading' ? (
          <p className="hint">{t.loading}</p>
        ) : (
          <>
            <p className="hint" role="alert">
              {accountText.failure[accountFailure ?? 'UNREACHABLE']}
            </p>
            <button className="button" onClick={() => void loadAccount()}>
              {t.tryAgain}
            </button>
          </>
        )}
      </main>
    );
  }
  if (withAccounts && typeof account === 'object' && !me) {
    return <SignIn roomCode={code} ways={account} failure={accountFailure} onSignedIn={keepAccount} />;
  }
  if (me && showAccount) {
    return <MyAccount me={me} onChanged={keepAccount} onGone={() => signedOut(null)} onClose={() => setShowAccount(false)} />;
  }

  return (
    <JoinForm
      // A new key resets the form fields when we come back from the "ended" screen.
      key={code === '' ? 'empty' : 'filled'}
      initialCode={code}
      initialName={name}
      initialAvatar={avatar}
      busy={screen.busy}
      failure={screen.failure}
      onJoin={join}
      onAccount={me ? () => setShowAccount(true) : undefined}
    />
  );
}
