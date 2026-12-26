// While a game runs: the game's own phone screen, plus "Pause" and "End game" for the leader.
import { Suspense, useEffect, useState } from 'react';
import type { PlayerInfo, RoomSnapshot } from '@hush/shared';
import type { PartyConnection } from '@hush/sdk';
import { PHONE_GAMES } from './games.ts';
import { ReportQuestion } from './ReportQuestion.tsx';
import { useSecondsLeft } from './useSecondsLeft.ts';
import { texts, useTexts } from '@hush/sdk/language';

const TEXT = texts(
  {
    loading: 'Loading the game…',
    paused: 'Paused',
    resume: 'Resume',
    leaderPaused: 'The party leader paused the game.',
    pause: 'Pause',
    confirmEnd: 'Tap again to end the game',
    end: 'End game',
  },
  {
    loading: 'جارٍ تحميل اللعبة…',
    paused: 'متوقفة مؤقتًا',
    resume: 'تابِع',
    leaderPaused: 'أوقف قائد الحفلة اللعبة مؤقتًا.',
    pause: 'إيقاف مؤقت',
    confirmEnd: 'اضغط مرة أخرى لإنهاء اللعبة',
    end: 'إنهاء اللعبة',
  },
);

interface Props {
  snapshot: RoomSnapshot;
  connection: PartyConnection;
  me: PlayerInfo;
  isLeader: boolean;
  /** Paused while reconnecting (moves would arrive late). */
  disabled: boolean;
}

export function PhoneGame({ snapshot, connection, me, isLeader, disabled }: Props) {
  const t = useTexts(TEXT);
  const game = snapshot.game;
  const secondsLeft = useSecondsLeft(game?.phase.endsAt ?? 0, connection.serverNow);
  const entry = game ? PHONE_GAMES[game.id] : undefined;
  if (!game || !entry) return <p className="hint">{t.loading}</p>;
  const { Phone } = entry;
  const paused = game.paused;
  const pause = (on: boolean) => connection.send({ type: 'pause', on });
  return (
    <>
      {paused && (
        <section className="pause-card sticker" role="status">
          <p className="pause-title">{t.paused}</p>
          {isLeader ? (
            <button className="button" onClick={() => pause(false)}>
              {t.resume}
            </button>
          ) : (
            <p className="hint">{t.leaderPaused}</p>
          )}
        </section>
      )}
      <div className={`game-area ${disabled || paused ? 'paused' : ''}`}>
        <Suspense fallback={<p className="hint">{t.loading}</p>}>
        <Phone
          view={game.view}
          privateView={snapshot.privateView}
          phase={game.phase}
          secondsLeft={secondsLeft}
          players={snapshot.players}
          me={me}
          isLeader={isLeader}
          send={(data) => {
            if (!disabled && !paused) connection.send({ type: 'input', data });
          }}
        />
        </Suspense>
      </div>
      {isLeader && (
        <div className="leader-bar">
          {!paused && (
            <button className="end-game" onClick={() => pause(true)}>
              {t.pause}
            </button>
          )}
          <EndGameButton onEnd={() => connection.send({ type: 'lobby' })} />
        </div>
      )}
      <ReportQuestion game={game} connection={connection} />
    </>
  );
}

/** Two taps to end the game, so a stray touch can't end it by accident. */
function EndGameButton({ onEnd }: { onEnd: () => void }) {
  const t = useTexts(TEXT);
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(timer);
  }, [armed]);
  return (
    <button
      className={`end-game ${armed ? 'armed' : ''}`}
      onClick={() => (armed ? onEnd() : setArmed(true))}
    >
      {armed ? t.confirmEnd : t.end}
    </button>
  );
}
