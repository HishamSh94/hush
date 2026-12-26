import { Suspense, useRef } from 'react';
// While a game runs: hand the screen to the game's own TV component.
import type { RoomSnapshot } from '@hush/shared';
import type { PartyConnection } from '@hush/sdk';
import { useSoundCue } from '@hush/sdk/sound';
import { TV_GAMES } from './games.ts';
import { useSecondsLeft } from './useSecondsLeft.ts';
import { texts, useTexts } from '@hush/sdk/language';

const TEXT = texts(
  { loading: 'Loading the game…', paused: 'Paused', resume: 'The party leader can resume on their phone.' },
  { loading: 'جارٍ تحميل اللعبة…', paused: 'متوقفة مؤقتًا', resume: 'يستطيع قائد الحفلة متابعة اللعب من هاتفه.' },
);

export function GameScreen({ snapshot, connection }: { snapshot: RoomSnapshot; connection: PartyConnection }) {
  const t = useTexts(TEXT);
  const game = snapshot.game;
  const secondsLeft = useSecondsLeft(game?.phase.endsAt ?? 0, connection.serverNow);
  const entry = game ? TV_GAMES[game.id] : undefined;
  // Every game: a tick for each of the last 5 seconds of a visible timer (a higher one for the last 3).
  // Only real countdowns (10 seconds or more): not short screens like a 3-second round result.
  const phaseLength = useRef({ endsAt: 0, seconds: 0 });
  if (game && phaseLength.current.endsAt !== game.phase.endsAt) phaseLength.current = { endsAt: game.phase.endsAt, seconds: secondsLeft ?? 0 };
  const ticking = phaseLength.current.seconds >= 10 && secondsLeft !== null && secondsLeft > 0 && secondsLeft <= 5;
  useSoundCue(ticking && secondsLeft > 3 ? 'tick' : 'tickLast', ticking ? `${game?.phase.endsAt}-${secondsLeft}` : null);
  if (!game || !entry) {
    return (
      <main className="center">
        <p className="subtitle">{t.loading}</p>
      </main>
    );
  }
  const { Tv } = entry;
  return (
    <>
      <Suspense fallback={<main className="center"><p className="subtitle">{t.loading}</p></main>}>
        <Tv view={game.view} phase={game.phase} secondsLeft={secondsLeft} players={snapshot.players} paused={game.paused === true} />
      </Suspense>
      {game.paused && (
        <div className="pause-cover" role="status">
          <section className="pause-card sticker">
            <p className="pause-title">{t.paused}</p>
            <p className="subtitle">{t.resume}</p>
          </section>
        </div>
      )}
    </>
  );
}
