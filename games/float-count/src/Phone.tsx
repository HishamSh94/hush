// Don't Blink on the phone: your object on one big button. One tap = one counted.
import { useEffect, useRef, useState } from 'react';
import type { PhoneScreenProps } from '@hush/sdk';
import { useTapGuard } from '@hush/sdk/tap-guard';
import { useTexts } from '@hush/sdk/language';
import { ObjectPicture } from './Objects.tsx';
import { TEXT } from './Tv.tsx';
import { MIN_TAP_GAP_MS, type FloatCountInput, type FloatCountPrivate, type FloatCountView } from './types.ts';
import './floatCount.css';

export function FloatCountPhone({ view, privateView, me, isLeader, send: sendRaw }: PhoneScreenProps<FloatCountView | null, FloatCountPrivate>) {
  const t = useTexts(TEXT);
  const send = (input: FloatCountInput) => sendRaw(input);
  const round = view && view.stage !== 'intro' ? view.round : 0;
  const known = privateView?.round === round ? privateView.taps : 0;
  // The number jumps the moment the finger touches; after a reconnect the server's count takes over.
  const [tapped, setTapped] = useState(0);
  const lastTap = useRef(0);
  useEffect(() => setTapped(0), [round]);
  const count = Math.max(tapped, known);
  // The Next button appears where the big button was: ignore the finger still lifting from it.
  // A buzz in the hand when the object changes: eyes are on the TV.
  const swapping = view?.stage === 'switch';
  useEffect(() => {
    if (swapping) navigator.vibrate?.([80, 60, 80]);
  }, [swapping]);
  const nextReady = useTapGuard(view?.stage === 'result' ? round : null);

  if (!view) return <div className="fc-phone" />;

  if (view.stage === 'intro') {
    return (
      <div className="fc-phone">
        <h1 className="fc-phone-title">{t.name}</h1>
        <section className="fc-phone-how sticker">
          <h2>{t.how}</h2>
          <ul>
            {t.rules.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
        {isLeader ? (
          <button className="button" onClick={() => send({ next: true })}>
            {t.letsPlay}
          </button>
        ) : (
          <p className="fc-phone-note">{t.coming}</p>
        )}
      </div>
    );
  }

  const eyebrow = <p className="eyebrow">{t.eyebrow(view.round, view.total, me.score)}</p>;
  const kind = view.owners[me.id];
  const last = view.round >= view.total;

  if (view.stage === 'result') {
    const row = view.rows.find((r) => r.id === me.id);
    const off = row ? row.counted - row.real : 0;
    return (
      <div className="fc-phone">
        {eyebrow}
        <section className={`fc-phone-card sticker ${row && off === 0 ? 'tone-yellow' : ''}`}>
          {row ? (
            <>
              <ObjectPicture kind={row.kind} className="fc-phone-small" />
              <p className="fc-phone-big">{off === 0 ? t.perfect : t.off(off)}</p>
              <p className="fc-phone-line">
                {t.counted}: <b>{row.counted}</b> · {t.real}: <b>{row.real}</b>
              </p>
              <p className="fc-phone-points">{t.points(row.points)}</p>
            </>
          ) : (
            <p className="fc-phone-line">{last ? t.joinedLast : t.joinedLate}</p>
          )}
        </section>
        {isLeader && (
          <button className="button" disabled={!nextReady} onClick={() => send({ next: true })}>
            {last ? t.final : t.nextRound}
          </button>
        )}
      </div>
    );
  }

  if (!kind) {
    return (
      <div className="fc-phone">
        {eyebrow}
        <section className="fc-phone-card sticker">
          <p className="fc-phone-line">{last ? t.joinedLast : t.joinedLate}</p>
        </section>
      </div>
    );
  }

  if (view.stage === 'count') {
    return (
      <div className="fc-phone">
        {eyebrow}
        <section className="fc-phone-card sticker">
          <ObjectPicture kind={kind} className="fc-phone-small" />
          <p className="fc-phone-line">{t.youSay}</p>
          <p className="fc-phone-big">{count}</p>
        </section>
        <p className="fc-phone-note">{t.eyes}</p>
      </div>
    );
  }

  if (view.stage === 'switch') {
    return (
      <div className="fc-phone">
        {eyebrow}
        <section className="fc-phone-card sticker tone-yellow">
          <p className="fc-phone-big">{t.switch}</p>
          <p className="fc-phone-line">{t.newOne}</p>
          <ObjectPicture kind={kind} className="fc-phone-picture" />
          <p className="fc-phone-big">{t.kind[kind]}</p>
          <p className="fc-phone-line">{t.goOnFrom(count)}</p>
        </section>
      </div>
    );
  }

  if (view.stage === 'ready') {
    return (
      <div className="fc-phone">
        {eyebrow}
        <section className="fc-phone-card sticker">
          <p className="fc-phone-line">{t.yours}</p>
          <ObjectPicture kind={kind} className="fc-phone-picture" />
          <p className="fc-phone-big">{t.kind[kind]}</p>
          <p className="fc-phone-line">{t.tapEach}</p>
          {view.mode > 1 && <p className="fc-phone-line">{t.marks}</p>}
        </section>
        <p className="fc-phone-note">{t.eyes}</p>
      </div>
    );
  }

  const tap = () => {
    const now = performance.now();
    if (now - lastTap.current < MIN_TAP_GAP_MS) return;
    lastTap.current = now;
    send({ tap: round });
    setTapped(count + 1);
    navigator.vibrate?.(15);
  };

  return (
    <div className="fc-phone">
      {eyebrow}
      {/* onPointerDown: counts the instant the finger touches, not when it lifts. */}
      <button
        className="fc-tap sticker"
        aria-label={`${t.tap}: ${t.kind[kind]}`}
        onPointerDown={tap}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
            e.preventDefault();
            tap();
          }
        }}
      >
        <ObjectPicture kind={kind} className="fc-tap-picture" />
        <span className="fc-tap-count" key={count}>
          {count}
        </span>
        <span className="fc-tap-word">{t.tap}</span>
      </button>
      <p className="fc-phone-note">{view.mode > 1 ? t.marks : t.eyes}</p>
    </div>
  );
}
