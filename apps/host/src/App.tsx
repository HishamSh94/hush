import { useCallback, useEffect, useRef, useState } from 'react';
import { APP_NAME, type RoomSnapshot } from '@hush/shared';
import { joinBase } from './site.ts';
import { fetchServerHealth, type ConnectionStatus, type PartyConnection } from '@hush/sdk';
import { GameScreen } from './GameScreen.tsx';
import { Lobby, type Presses } from './Lobby.tsx';
import { Results } from './Results.tsx';
import { roomFor, saveHostTicket } from './room.ts';
import { useNightMode } from './useNightMode.ts';
import { useRemoteNavigation } from './remote.ts';
import { useSound } from './useSound.ts';
import { LanguageProvider, deviceLanguage, texts, usePageLanguage, useTexts } from '@hush/sdk/language';

const TEXT = texts(
  {
    lost: 'Connection lost. Reconnecting…',
    unreachable: "Can't reach the game server.",
    opening: 'Opening a room…',
    newRoom: 'New room',
  },
  {
    lost: 'انقطع الاتصال. نعيد الاتصال…',
    unreachable: 'تعذّر الوصول إلى خادم اللعبة.',
    opening: 'نفتح غرفة…',
    newRoom: 'غرفة جديدة',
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
        const health = await fetchServerHealth();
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
            {t.lost}
          </p>
        )}
        {snapshot.phase === 'playing' ? (
          <GameScreen snapshot={snapshot} connection={connection} />
        ) : snapshot.phase === 'results' ? (
          <Results snapshot={snapshot} />
        ) : (
          <Lobby snapshot={snapshot} joinBase={screen.joinBase} presses={presses} soundLocked={sound === 'locked'} />
        )}
      </>
    );
  }
  if (screen.kind === 'error') return <ErrorScreen message={t.unreachable} onRetry={retry} />;
  return (
    <main className="center">
      <h1 className="logo brand">{APP_NAME.toLowerCase()}!</h1>
      <p className="subtitle">{t.opening}</p>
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
      <h1 className="logo brand">{APP_NAME.toLowerCase()}!</h1>
      <p className="subtitle" role="alert">
        {message}
      </p>
      <button ref={button} className="button" onClick={onRetry}>
        {t.newRoom}
      </button>
    </main>
  );
}
