// Quick Tap on the TV: big "Get ready… / GO! / winner" in the middle, scores on the side.
import type { TvScreenProps } from '@hush/sdk';
import type { QuickTapView } from './types.ts';
import './quickTap.css';

const seconds = (ms: number) => `${(ms / 1000).toFixed(2)} s`;

export function QuickTapTv({ view, players }: TvScreenProps<QuickTapView | null>) {
  const ranked = [...players].sort((a, b) => b.score - a.score || a.seat - b.seat);
  return (
    <main className="qt-tv">
      <section className={`qt-stage ${view?.stage === 'go' ? 'go' : ''}`} aria-live="assertive">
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
            <p className="qt-medium" dir="auto">
              {view.winnerName} wins!
            </p>
            <p className="qt-note">{seconds(view.reactionMs)}</p>
          </>
        ) : (
          <p className="qt-medium">Nobody tapped in time</p>
        )}
        {view && view.stage !== 'result' && view.early.length > 0 && (
          <p className="qt-early" dir="auto">
            Too early: {view.early.join(', ')}
          </p>
        )}
      </section>
      <aside className="qt-scores">
        <h2>Scores</h2>
        <ol>
          {ranked.map((p) => (
            <li key={p.id}>
              <span className="qt-name" dir="auto">
                {p.name}
              </span>
              <span className="qt-points">{p.score}</span>
            </li>
          ))}
        </ol>
      </aside>
    </main>
  );
}
