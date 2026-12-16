// Tap Rush on the phone: one big tap button. The phone never shows GO or the colours: watch the TV!
import { useEffect, useState } from 'react';
import type { PhoneScreenProps } from '@hush/sdk';
import { useTapGuard } from '@hush/sdk/tap-guard';
import { toneClass } from '@hush/theme';
import { CHALLENGE_INFO, type TapRushInput, type TapRushPrivate, type TapRushView } from './types.ts';
import { COLOUR_NAME, HOW_TO_PLAY } from './Tv.tsx';
import './tapRush.css';

export function TapRushPhone({ view, privateView, me, isLeader, send }: PhoneScreenProps<TapRushView | null, TapRushPrivate>) {
  const round = view && view.stage !== 'intro' ? view.round : 0;
  const mine = privateView && privateView.round === round ? privateView : null;
  // Tap race: this phone counts its own taps (the TV shows everyone's).
  const [count, setCount] = useState(0);
  useEffect(() => setCount(0), [round]);
  // The Next button appears where the TAP button was: ignore the finger still lifting from it.
  const nextReady = useTapGuard(view?.stage === 'result' ? round : null);

  if (!view) return <div className="tr-phone" />;

  const send_ = (input: TapRushInput) => send(input);

  if (view.stage === 'intro') {
    return (
      <div className="tr-phone">
        <h1 className="tr-phone-title">Tap Rush</h1>
        <section className="tr-phone-how sticker">
          <h2>How to play</h2>
          <ul>
            {HOW_TO_PLAY.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
        {isLeader ? (
          <button className="button" onClick={() => send_({ next: true })}>
            Let's play
          </button>
        ) : (
          <p className="tr-phone-note">The first challenge is coming…</p>
        )}
      </div>
    );
  }

  const eyebrow = (
    <p className="eyebrow">
      Round {view.round} of {view.total} · {me.score} points
    </p>
  );

  if (view.stage === 'announce') {
    const info = CHALLENGE_INFO[view.challenge];
    return (
      <div className="tr-phone">
        {eyebrow}
        <section className="tr-phone-card sticker tone-yellow">
          <p className="tr-phone-next">Next challenge</p>
          <p className="tr-phone-name">{info.name}</p>
          <p className="tr-phone-rule">{view.challenge === 'count' ? `Tap exactly ${view.target} times!` : info.rule}</p>
        </section>
        {view.challenge === 'colour' && mine && (
          <p className={`tr-phone-colour sticker ${toneClass(mine.colour)}`}>Your colour: {COLOUR_NAME[mine.colour]}</p>
        )}
        <p className="tr-phone-note">Eyes on the TV!</p>
      </div>
    );
  }

  if (view.stage === 'result') {
    const row = view.rows.find((r) => r.id === me.id);
    const last = view.round >= view.total;
    return (
      <div className="tr-phone">
        {eyebrow}
        <section className="tr-phone-card sticker">
          <p className="tr-phone-next">{CHALLENGE_INFO[view.challenge].name}</p>
          {row ? (
            <>
              <p className="tr-phone-name">{row.points > 0 ? `#${row.place}` : 'No points'}</p>
              <p className="tr-phone-rule">{row.detail}</p>
              <p className="tr-phone-points">+{row.points} points</p>
            </>
          ) : (
            <p className="tr-phone-rule">You joined after this round started</p>
          )}
        </section>
        {isLeader && (
          <button className="button" disabled={!nextReady} onClick={() => send_({ next: true })}>
            {last ? 'See final results' : 'Next round'}
          </button>
        )}
      </div>
    );
  }

  // Playing: the big button.
  const out = mine?.out === true;
  const done = mine?.done === true;
  let label = 'TAP';
  let hint = 'Watch the TV!';
  let className = '';
  if (view.challenge === 'go' || view.challenge === 'traps') {
    if (out) {
      label = 'Out!';
      hint = view.challenge === 'traps' ? 'Tricked! Only tap on GO! Wait for the next round' : 'Too early! Wait for the next round';
      className = 'out';
    } else if (done) {
      label = 'Tapped!';
      hint = 'Waiting for the others…';
      className = 'done';
    } else {
      hint = view.challenge === 'traps' ? 'Tap only on GO! Not on the fakes' : 'Tap the moment GO appears on the TV';
    }
  } else if (view.challenge === 'colour' && mine) {
    className = toneClass(mine.colour);
    label = `TAP on ${COLOUR_NAME[mine.colour]}`;
    hint = 'Tap only when the TV shows your colour';
  } else if (view.challenge === 'race') {
    label = String(count);
    hint = 'Tap tap tap!';
  } else if (view.challenge === 'count') {
    hint = `Exactly ${view.target} taps. Count in your head!`;
  }

  const tap = () => {
    if (out || done) return;
    send_({ tap: round });
    if (view.challenge === 'race') setCount((n) => n + 1);
    navigator.vibrate?.(15);
  };

  return (
    <div className="tr-phone">
      {eyebrow}
      {/* onPointerDown: reacts the instant the finger touches, not when it lifts. */}
      <button
        className={`tr-tap sticker ${className}`}
        disabled={out || done}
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
      <p className="tr-phone-note" aria-live="polite">
        {hint}
      </p>
    </div>
  );
}
