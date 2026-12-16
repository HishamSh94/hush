// Tap Rush on the phone: one big tap button. The phone never shows GO or the colours: watch the TV!
import { useEffect, useState } from 'react';
import type { PhoneScreenProps } from '@hush/sdk';
import { useTapGuard } from '@hush/sdk/tap-guard';
import { toneClass } from '@hush/theme';
import { type TapRushInput, type TapRushPrivate, type TapRushView } from './types.ts';
import { TEXT, howToPlay } from './Tv.tsx';
import { useTexts } from '@hush/sdk/language';
import './tapRush.css';

export function TapRushPhone({ view, privateView, me, isLeader, send }: PhoneScreenProps<TapRushView | null, TapRushPrivate>) {
  const t = useTexts(TEXT);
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
        <h1 className="tr-phone-title">{t.name}</h1>
        <section className="tr-phone-how sticker">
          <h2>{t.how}</h2>
          <ul>
            {howToPlay(t).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
        {isLeader ? (
          <button className="button" onClick={() => send_({ next: true })}>
            {t.letsPlay}
          </button>
        ) : (
          <p className="tr-phone-note">{t.coming}</p>
        )}
      </div>
    );
  }

  const eyebrow = (
    <p className="eyebrow">
      {t.eyebrow(view.round, view.total, me.score)}
    </p>
  );

  if (view.stage === 'announce') {
    const info = t.challenge[view.challenge];
    return (
      <div className="tr-phone">
        {eyebrow}
        <section className="tr-phone-card sticker tone-yellow">
          <p className="tr-phone-next">{t.next}</p>
          <p className="tr-phone-name">{info.name}</p>
          <p className="tr-phone-rule">{view.challenge === 'count' ? t.countRuleShort(view.target ?? 0) : info.rule}</p>
        </section>
        {view.challenge === 'colour' && mine && (
          <p className={`tr-phone-colour sticker ${toneClass(mine.colour)}`}>{t.yourColour(t.colour[mine.colour])}</p>
        )}
        <p className="tr-phone-note">{t.eyes}</p>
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
          <p className="tr-phone-next">{t.challenge[view.challenge].name}</p>
          {row ? (
            <>
              <p className="tr-phone-name">{row.points > 0 ? `#${row.place}` : t.noPoints}</p>
              <p className="tr-phone-rule">{row.detail}</p>
              <p className="tr-phone-points">{t.plus(row.points)}</p>
            </>
          ) : (
            <p className="tr-phone-rule">{t.joinedLate}</p>
          )}
        </section>
        {isLeader && (
          <button className="button" disabled={!nextReady} onClick={() => send_({ next: true })}>
            {last ? t.final : t.nextRound}
          </button>
        )}
      </div>
    );
  }

  // Playing: the big button.
  const out = mine?.out === true;
  const done = mine?.done === true;
  let label = t.tap;
  let hint = t.watch;
  let className = '';
  if (view.challenge === 'go' || view.challenge === 'traps') {
    if (out) {
      label = t.outLabel;
      hint = view.challenge === 'traps' ? t.tricked : t.early;
      className = 'out';
    } else if (done) {
      label = t.tappedLabel;
      hint = t.waiting;
      className = 'done';
    } else {
      hint = view.challenge === 'traps' ? t.onlyGo : t.momentGo;
    }
  } else if (view.challenge === 'colour' && mine) {
    className = toneClass(mine.colour);
    label = t.tapOn(t.colour[mine.colour]);
    hint = t.onlyColour;
  } else if (view.challenge === 'race') {
    label = String(count);
    hint = t.tapTap;
  } else if (view.challenge === 'count') {
    hint = t.exactly(view.target ?? 0);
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
