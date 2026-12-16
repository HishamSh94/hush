// Stopwatch Challenge on the TV: how to play, the target time with who is counting, then the results
// (closest first) with a big celebration for anyone who hit it exactly.
import type { TvScreenProps } from '@hush/sdk';
import { useSoundCue } from '@hush/sdk/sound';
import { seatTone, toneClass } from '@hush/theme';
import { seconds, type RoundResult, type StopwatchView, type WatchState } from './types.ts';
import './stopwatch.css';

export const HOW_TO_PLAY = [
  'The TV shows a target time, like 7.35 seconds',
  'Tap the red button on your phone to start your secret stopwatch',
  'Tap it again when you think the target time has passed. No clock anywhere: count in your head!',
  'The closer you stop, the more points. Exactly right to the hundredth = PERFECT bonus',
  'Still running after 25 seconds? It stops for you, with 0 points',
];

const STATE_LABEL: Record<WatchState, string> = { waiting: 'Ready', running: 'Counting…', stopped: 'Stopped ✓' };

/** "+0.25 s" / "−1.50 s" (a real minus sign). */
export function offText(offCs: number): string {
  if (offCs === 0) return 'Exact!';
  return `${offCs > 0 ? '+' : '−'}${seconds(Math.abs(offCs))} s`;
}

function Header({ view }: { view: { round: number; total: number } }) {
  return (
    <header className="sw-bar">
      <span className="tag sw-counter">
        Round {view.round} of {view.total}
      </span>
    </header>
  );
}

/** Falling paper pieces for a PERFECT stop. */
function Confetti() {
  const tones = ['var(--coral)', 'var(--teal)', 'var(--yellow)', 'var(--lavender)', 'var(--paper)'];
  return (
    <div className="sw-confetti" aria-hidden="true">
      {Array.from({ length: 60 }, (_, i) => (
        <span
          key={i}
          style={{
            left: `${(i * 37) % 100}%`,
            background: tones[i % tones.length],
            animationDelay: `${((i * 53) % 100) / 50}s`,
            animationDuration: `${2.2 + ((i * 29) % 10) / 6}s`,
          }}
        />
      ))}
    </div>
  );
}

function ResultRow({ result, place, seat }: { result: RoundResult; place: number; seat: number }) {
  return (
    <li className={`sw-row sticker ${result.perfect ? 'perfect' : ''} ${result.timedOut ? 'late' : ''}`}>
      <span className={`sw-place ${toneClass(seatTone(seat))}`}>{place}</span>
      <bdi className="name sw-row-name">{result.name}</bdi>
      <span className="sw-row-time">{result.missed ? 'Did not start' : `${seconds(result.cs)} s`}</span>
      <span className="sw-row-off">
        {result.timedOut ? (result.missed ? '' : 'Too late') : offText(result.offCs)}
      </span>
      <span className="sw-row-points">+{result.points}</span>
    </li>
  );
}

export function StopwatchTv({ view, secondsLeft, players }: TvScreenProps<StopwatchView | null>) {
  // Sounds: a new target, each stop, then the results (a fanfare for a PERFECT).
  const play = view?.stage === 'play' ? view : null;
  const stoppedCount = play ? play.players.filter((p) => p.state === 'stopped').length : 0;
  useSoundCue('whoosh', play ? play.round : null);
  useSoundCue('tick', play && stoppedCount > 0 ? `${play.round}-${stoppedCount}` : null);
  const reveal = view?.stage === 'reveal' ? view : null;
  useSoundCue('fanfare', reveal && reveal.perfect.length > 0 ? reveal.round : null);
  useSoundCue('reveal', reveal && reveal.perfect.length === 0 ? reveal.round : null);

  if (!view) return <main className="sw-tv" />;
  const seatOf = (id: string) => players.find((p) => p.id === id)?.seat ?? 1;

  if (view.stage === 'intro') {
    return (
      <main className="sw-tv sw-center">
        <section className="sw-how sticker">
          <span className="tag sw-game-tag">Stopwatch Challenge · {view.total} rounds</span>
          <h1>How to play</h1>
          <ol>
            {HOW_TO_PLAY.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
          {secondsLeft !== null && <p className="sw-soon">First target in {secondsLeft}…</p>}
        </section>
      </main>
    );
  }

  if (view.stage === 'play') {
    return (
      <main className="sw-tv">
        <Header view={view} />
        <section className="sw-target sticker">
          <p className="sw-label">Stop at</p>
          <p className="sw-time">
            {seconds(view.target)}
            <small> s</small>
          </p>
          <p className="sw-note">Tap the red button to start, tap again to stop. Count in your head!</p>
        </section>
        <ul className="sw-players">
          {view.players.map((p) => (
            <li key={p.id} className={`sw-chip sticker ${p.state}`}>
              <span className={`sw-dot ${toneClass(seatTone(seatOf(p.id)))}`} aria-hidden="true" />
              <bdi className="name">{p.name}</bdi>
              <span className="sw-state">{STATE_LABEL[p.state]}</span>
            </li>
          ))}
        </ul>
      </main>
    );
  }

  // Results: closest first. Same distance = same place.
  let place = 0;
  let lastKey = '';
  const rows = view.results.map((r, i) => {
    const key = `${r.timedOut}-${Math.abs(r.offCs)}`;
    if (key !== lastKey) place = i + 1;
    lastKey = key;
    return { result: r, place };
  });
  return (
    <main className="sw-tv">
      <Header view={view} />
      {view.perfect.length > 0 && <Confetti />}
      <section className={`sw-banner sticker ${view.perfect.length > 0 ? 'perfect' : ''}`}>
        {view.perfect.length > 0 ? (
          <>
            <p className="sw-perfect">PERFECT!</p>
            <p className="sw-banner-text">
              <bdi>{view.perfect.join(' & ')}</bdi> stopped at exactly {seconds(view.target)} s
            </p>
          </>
        ) : (
          <p className="sw-banner-text">
            Target: <strong>{seconds(view.target)} s</strong>
          </p>
        )}
      </section>
      <ol className="sw-results">
        {rows.map(({ result, place }) => (
          <ResultRow key={result.id} result={result} place={place} seat={seatOf(result.id)} />
        ))}
      </ol>
    </main>
  );
}
