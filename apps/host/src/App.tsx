import { useCallback, useEffect, useRef, useState } from 'react';
import { APP_NAME, type RoomSnapshot } from '@hush/shared';
import { LogoFace } from '@hush/theme/logo';
import { joinBase } from './site.ts';
import { fetchServerHealth, type ConnectionStatus, type PartyConnection } from '@hush/sdk';
import { useLeavers } from '@hush/sdk/leavers';
import { GameScreen } from './GameScreen.tsx';
import { Lobby, type Presses } from './Lobby.tsx';
import { Results } from './Results.tsx';
import { roomFor, saveHostTicket } from './room.ts';
import { useNightMode } from './useNightMode.ts';
import { useRemoteNavigation } from './remote.ts';
import { useOnline } from './useOnline.ts';
import { shouldAskBeforeLeaving, useAskBeforeLeaving } from './leaving.ts';
import { useSound } from './useSound.ts';
import { LanguageProvider, deviceLanguage, texts, usePageLanguage, useTexts } from '@hush/sdk/language';

const TEXT = texts(
  {
    lost: 'Connection lost. Reconnecting…',
    lostOffline: "No internet. Check the TV's Wi-Fi…",
    offline: 'No internet connection',
    offlineHint: "Check the TV's Wi-Fi or network cable. The game carries on by itself when the internet is back.",
    unreachable: "Can't reach the game server.",
    opening: 'Opening a room…',
    newRoom: 'New room',
    waking: 'Waking up the game server…',
    wakingHint: 'After a quiet spell this takes up to a minute. The room code will appear by itself.',
  },
  {
    lost: 'انقطع الاتصال. نعيد الاتصال…',
    lostOffline: 'لا يوجد إنترنت. تحقّقوا من شبكة التلفاز…',
    offline: 'لا يوجد اتصال بالإنترنت',
    offlineHint: 'تحقّقوا من شبكة الواي فاي أو كابل الشبكة في التلفاز. تكمل اللعبة وحدها عند عودة الإنترنت.',
    unreachable: 'تعذّر الوصول إلى خادم اللعبة.',
    opening: 'نفتح غرفة…',
    newRoom: 'غرفة جديدة',
    waking: 'نوقظ خادم اللعبة…',
    wakingHint: 'بعد فترة هدوء قد يستغرق ذلك حتى دقيقة. سيظهر رمز الغرفة وحده.',
  },
);

/** The TV page, in the room's language (the TV's own until the room is open). */
export function App() {
  const [language, setLanguage] = useState(deviceLanguage);
  usePageLanguage(language);
  return (
    <LanguageProvider value={language}>
      <TvApp onLanguage={setLanguage} />
    </LanguageProvider>
  );
}

type Screen =
  | { kind: 'connecting' }
  | { kind: 'room'; snapshot: RoomSnapshot; joinBase: string; connection: PartyConnection }
  | { kind: 'error'; message: string };

const isLocalhost = (host: string) => host === 'localhost' || host === '127.0.0.1' || host === '[::1]';

function TvApp({ onLanguage }: { onLanguage: (language: RoomSnapshot['language']) => void }) {
  const t = useTexts(TEXT);
  // TV remote: the arrow buttons move a highlight between buttons and links.
  useRemoteNavigation();
  const [screen, setScreen] = useState<Screen>({ kind: 'connecting' });
  // A new key opens a room again: `fresh` = brand-new room ("New room" button), otherwise take back our old one.
  const [attempt, setAttempt] = useState({ key: 0, fresh: false });
  const retry = useCallback(() => setAttempt((a) => ({ key: a.key + 1, fresh: true })), []);
  /** Each player's latest button press, so their row can flash. */
  const [presses, setPresses] = useState<Presses>({});
  /** The TV's own link to the server. */
  const [linkStatus, setLinkStatus] = useState<ConnectionStatus>('connected');
  useNightMode(screen.kind === 'room' && screen.snapshot.night);
  const sound = useSound(screen.kind !== 'room' || screen.snapshot.sound);
  const online = useOnline();
  useAskBeforeLeaving(shouldAskBeforeLeaving(screen.kind === 'room' ? screen.snapshot : null));
  const roomLanguage = screen.kind === 'room' ? screen.snapshot.language : null;
  useEffect(() => {
    if (roomLanguage) onLanguage(roomLanguage);
  }, [roomLanguage, onLanguage]);

  useEffect(() => {
    let cancelled = false;
    const unsubscribe: Array<() => void> = [];
    setScreen({ kind: 'connecting' });

    (async () => {
      try {
        const health = await waitForServer(() => cancelled);
        if (cancelled) return;
        // Phones can't open "localhost" (that would be the phone itself), so use the PC's home address.
        const pageHost = location.hostname;
        const lanHost = isLocalhost(pageHost) ? (health.lanAddress ?? pageHost) : pageHost;
        const join = joinBase(lanHost);

        // After a refresh this takes back the same room (same code, same players).
        const connection: PartyConnection = await roomFor(attempt.key, attempt.fresh);
        if (cancelled) return;
        setLinkStatus(connection.status());
        unsubscribe.push(
          connection.onChange((snapshot) => {
            saveHostTicket(connection.ticket()); // the ticket changes after every reconnect
            setScreen({ kind: 'room', snapshot, joinBase: join, connection });
          }),
          connection.onStatus((status) => {
            setTimeout(() => saveHostTicket(connection.ticket()), 0);
            setLinkStatus(status);
          }),
          connection.onEvent((event) => {
            if (event.type !== 'pressed') return;
            // A new `count` restarts the flash animation even when the same button is pressed again.
            setPresses((all) => ({
              ...all,
              [event.playerId]: { button: event.button, count: (all[event.playerId]?.count ?? 0) + 1 },
            }));
          }),
          // Automatic retries gave up (e.g. the TV slept for a long time): try to take the room back once more.
          connection.onClosed(() => {
            if (!cancelled) setAttempt((a) => ({ key: a.key + 1, fresh: false }));
          }),
        );
      } catch {
        if (!cancelled) setScreen({ kind: 'error', message: 'unreachable' });
      }
    })();

    return () => {
      cancelled = true;
      for (const off of unsubscribe) off();
    };
  }, [attempt]);

  if (screen.kind === 'room') {
    const { snapshot, connection } = screen;
    return (
      <>
        {linkStatus === 'reconnecting' && (
          <p className="banner" role="status">
            {online ? t.lost : t.lostOffline}
          </p>
        )}
        <Leavers snapshot={snapshot} />
        {snapshot.phase === 'playing' ? (
          <GameScreen snapshot={snapshot} connection={connection} />
        ) : snapshot.phase === 'results' ? (
          <Results snapshot={snapshot} onNewRoom={retry} />
        ) : (
          <Lobby snapshot={snapshot} joinBase={screen.joinBase} presses={presses} soundLocked={sound === 'locked'} onNewRoom={retry} />
        )}
      </>
    );
  }
  if (screen.kind === 'error') return <ErrorScreen message={t.unreachable} onRetry={retry} />;
  return <OpeningScreen />;
}

/** "Ali left the game page", for a few seconds. */
function Leavers({ snapshot }: { snapshot: RoomSnapshot }) {
  const notices = useLeavers(snapshot.players, snapshot.phase === 'playing');
  return (
    <div className="notices" role="status">
      {notices.map((n) => (
        <p key={n.key} className="notice">
          <bdi>{n.name}</bdi>
          {n.text}
        </p>
      ))}
    </div>
  );
}

/** How long the server may take to answer before the TV gives up: a sleeping free server needs up to a minute. */
const WAKE_LIMIT_MS = 90_000;
/** After this long without an answer, say the server is waking up (so nobody thinks the TV is stuck). */
export const WAKING_AFTER_MS = 3_000;

/** Ask the server if it is up, trying again every 3 seconds while it wakes up. */
async function waitForServer(stopped: () => boolean) {
  let started = Date.now();
  for (;;) {
    try {
      return await fetchServerHealth();
    } catch (error) {
      // No internet at the TV: keep waiting for as long as it takes, the clock only runs while online.
      if (!navigator.onLine) started = Date.now();
      if (stopped() || Date.now() - started > WAKE_LIMIT_MS) throw error;
      await new Promise((resolve) => setTimeout(resolve, 3_000));
    }
  }
}

/** "Opening a room…", and after a few seconds: the server is waking up, with a moving bar. */
function OpeningScreen() {
  const t = useTexts(TEXT);
  const online = useOnline();
  const [waking, setWaking] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setWaking(true), WAKING_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <main className="center">
      <div className="brand-lockup">
        <LogoFace />
        <h1 className="logo brand">{APP_NAME.toLowerCase()}!</h1>
      </div>
      <p className="subtitle" role="status">
        {!online ? t.offline : waking ? t.waking : t.opening}
      </p>
      {!online && <p className="waking-hint">{t.offlineHint}</p>}
      {online && waking && (
        <>
          <div className="waking-bar" aria-hidden="true">
            <span />
          </div>
          <p className="waking-hint">{t.wakingHint}</p>
        </>
      )}
    </main>
  );
}

function ErrorScreen({ message, onRetry }: { message: string; onRetry: () => void }) {
  // Focus the button so the TV remote's OK / Enter key works straight away.
  const t = useTexts(TEXT);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => button.current?.focus(), []);
  return (
    <main className="center">
      <div className="brand-lockup">
        <LogoFace />
        <h1 className="logo brand">{APP_NAME.toLowerCase()}!</h1>
      </div>
      <p className="subtitle" role="alert">
        {message}
      </p>
      <button ref={button} className="button" onClick={onRetry}>
        {t.newRoom}
      </button>
    </main>
  );
}
