// Quick Tap on the TV: big "Get ready… / GO! / winner" in the middle, scores on the side.
import type { TvScreenProps } from '@hush/sdk';
import { useSoundCue } from '@hush/sdk/sound';
import { seatTone, toneClass } from '@hush/theme';
import type { QuickTapView } from './types.ts';
import './quickTap.css';

const seconds = (ms: number) => `${(ms / 1000).toFixed(2)} s`;

export function QuickTapTv({ view, players }: TvScreenProps<QuickTapView | null>) {
  const ranked = [...players].sort((a, b) => b.score - a.score || a.seat - b.seat);
  // Sounds: GO!, then a ding when someone wins the round.
  useSoundCue('start', view?.stage === 'go' ? view.round : null);
  useSoundCue('ding', view?.stage === 'result' && view.winnerId ? view.round : null);
  return (
    <main className="qt-tv">
      <section className={`qt-stage sticker ${view?.stage ?? 'ready'}`} aria-live="assertive">
        {view && (
          <p className="qt-round">
            Round {view.round} of {view.rounds}
          </p>
        )}
        {!view || view.stage === 'ready' ? (
          <>
            <p className="qt-medium">Get ready…</p>
            <p className="qt-note">Tap on GO. Tapping early sits you out.</p>
          </>
        ) : view.stage === 'go' ? (
          <p className="qt-big">GO!</p>
        ) : view.winnerId ? (
          <>
            {/* The sentence is English; only the name inside keeps its own (maybe Arabic) direction. */}
            <p className="qt-medium">
              <bdi>{view.winnerName}</bdi> wins!
            </p>
            <p className="qt-note">{seconds(view.reactionMs)}</p>
          </>
        ) : (
          <p className="qt-medium">Nobody tapped in time</p>
        )}
        {view && view.stage !== 'result' && view.early.length > 0 && (
          <p className="qt-early">
            Too early:{' '}
            {view.early.map((name, i) => (
              <span key={i}>
                {i > 0 && ', '}
                <bdi>{name}</bdi>
              </span>
            ))}
          </p>
        )}
      </section>
      <aside className="qt-scores sticker">
        <h2>Scores</h2>
        <ol>
          {ranked.map((p) => (
            <li key={p.id}>
              <span className={`qt-seat ${toneClass(seatTone(p.seat))}`}>{p.seat}</span>
              <span className="qt-name" dir="auto">
                {p.name}
              </span>
              <span className="qt-points">{p.score.toLocaleString('en')}</span>
            </li>
          ))}
        </ol>
      </aside>
    </main>
  );
}
