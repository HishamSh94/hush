// Quick Tap on the phone: the whole screen is one big button.
import type { ReactNode } from 'react';
import type { PhoneScreenProps } from '@hush/sdk';
import type { QuickTapInput, QuickTapPrivate, QuickTapView } from './types.ts';
import './quickTap.css';

export function QuickTapPhone({ view, privateView, me, send }: PhoneScreenProps<QuickTapView | null, QuickTapPrivate>) {
  const early = privateView?.falseStart === true && view?.stage !== 'result';

  let className = '';
  let label: ReactNode = 'Wait for GO…';
  if (early) {
    className = 'early';
    label = (
      <>
        Too early!
        <small>Sit this round out</small>
      </>
    );
  } else if (view?.stage === 'go') {
    className = 'go';
    label = 'TAP!';
  } else if (view?.stage === 'result') {
    const won = view.winnerId === me.id;
    className = won ? 'won' : 'done';
    label = won ? (
      <>
        You won this round!
        <small>{(view.reactionMs / 1000).toFixed(2)} s</small>
      </>
    ) : view.winnerId ? (
      <bdi>{view.winnerName} was faster</bdi>
    ) : (
      'Nobody tapped in time'
    );
  }

  const tap = () => {
    const input: QuickTapInput = { tap: true };
    send(input);
    navigator.vibrate?.(20);
  };

  return (
    <div className="qt-phone">
      {view && (
        <p className="eyebrow">
          Round {view.round} of {view.rounds} · {me.score} points
        </p>
      )}
      {/* onPointerDown: reacts the instant the finger touches, not when it lifts. */}
      <button
        className={`qt-tap sticker ${className}`}
        onPointerDown={tap}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            tap();
          }
        }}
      >
        {label}
      </button>
    </div>
  );
}
