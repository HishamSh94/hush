import { useEffect, useState } from 'react';
import { BUTTONS, type ButtonId } from '@hush/shared';
import type { PartyConnection } from '@hush/sdk';
import { texts, useTexts } from '@hush/sdk/language';

const TEXT = texts(
  { buttons: 'Buttons', press: 'Press a button and watch the TV', trip: (ms: number) => `Round trip: ${ms} ms` },
  { buttons: 'الأزرار', press: 'اضغط زرًا وانظر إلى التلفاز', trip: (ms) => `زمن الذهاب والإياب: ${ms} ملّي ثانية` },
);

const SAMPLES = 10;

/** Middle value of the list (less jumpy than an average when one press is slow). */
function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)]!;
}

/**
 * Two big buttons. A press is sent the moment the finger touches (pointerdown),
 * not when it lifts, so it feels instant. Shows the round-trip time to the server.
 */
export function ButtonPad({ connection, disabled = false }: { connection: PartyConnection; disabled?: boolean }) {
  const t = useTexts(TEXT);
  const [roundTrips, setRoundTrips] = useState<number[]>([]);

  useEffect(
    () =>
      connection.onEvent((event) => {
        if (event.type !== 'pressAck') return;
        const ms = performance.now() - event.sentAt;
        setRoundTrips((list) => [...list.slice(-(SAMPLES - 1)), ms]);
      }),
    [connection],
  );

  function press(button: ButtonId) {
    if (disabled) return;
    connection.send({ type: 'press', button, sentAt: performance.now() });
    navigator.vibrate?.(12); // a tiny buzz on Android; iPhones ignore it
  }

  return (
    <section className="pad" aria-label={t.buttons}>
      <div className="pad-buttons">
        {BUTTONS.map((button) => (
          <button
            key={button}
            className={`pad-button pad-${button}`}
            disabled={disabled}
            onPointerDown={(e) => {
              e.preventDefault();
              press(button);
            }}
            // Keyboard users (and screen readers) press with Enter / Space instead.
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                press(button);
              }
            }}
          >
            {button}
          </button>
        ))}
      </div>
      <p className="latency" aria-live="polite">
        {roundTrips.length === 0
          ? t.press
          : t.trip(Math.round(median(roundTrips)))}
      </p>
    </section>
  );
}
