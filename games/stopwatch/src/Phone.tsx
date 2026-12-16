// Stopwatch Challenge on the phone: one big round red button. First tap starts a secret stopwatch,
// second tap stops it. The phone measures the time itself (no network delay) and never shows it
// until the results. After 25 seconds it stops itself.
import { useEffect, useRef, useState } from 'react';
import type { PhoneScreenProps } from '@hush/sdk';
import { useTapGuard } from '@hush/sdk/tap-guard';
import { LIMIT_CS, seconds, type StopwatchInput, type StopwatchPrivate, type StopwatchView, type WatchState } from './types.ts';
import { HOW_TO_PLAY, offText } from './Tv.tsx';
import './stopwatch.css';

const LIMIT_MS = LIMIT_CS * 10;

export function StopwatchPhone({ view, privateView, me, isLeader, send }: PhoneScreenProps<StopwatchView | null, StopwatchPrivate>) {
  const round = view && view.stage !== 'intro' ? view.round : 0;
  // This phone's own stopwatch for the current round: when START was tapped (performance.now()).
  const startedAt = useRef<{ round: number; at: number } | null>(null);
  // What this phone shows right away after a tap (the server's answer may take a moment).
  const [local, setLocal] = useState<{ round: number; state: WatchState } | null>(null);

  const server = privateView && privateView.round === round ? privateView.state : 'waiting';
  const mine = local && local.round === round ? local.state : 'waiting';
  const order: WatchState[] = ['waiting', 'running', 'stopped'];
  const state = order[Math.max(order.indexOf(server), order.indexOf(mine))]!;
  const playing = view?.stage === 'play';
  // The Next button appears where STOP was: ignore the finger still lifting from it.
  const nextReady = useTapGuard(view?.stage === 'reveal' ? round : null);

  const send_ = (input: StopwatchInput) => send(input);

  function stop(ms?: number) {
    setLocal({ round, state: 'stopped' });
    send_(ms === undefined ? { stop: round } : { stop: round, ms: Math.min(ms, LIMIT_MS) });
    navigator.vibrate?.([30, 40, 30]);
  }

  function press() {
    if (!playing) return;
    if (state === 'waiting') {
      startedAt.current = { round, at: performance.now() };
      setLocal({ round, state: 'running' });
      send_({ start: round });
      navigator.vibrate?.(30);
    } else if (state === 'running') {
      const mineStart = startedAt.current?.round === round ? startedAt.current.at : null;
      // A phone that reloaded mid-round lost its start time: the server's clock decides.
      stop(mineStart === null ? undefined : performance.now() - mineStart);
    }
  }

  // Stopped for you at 25 seconds.
  useEffect(() => {
    if (!playing || state !== 'running' || startedAt.current?.round !== round) return;
    const left = LIMIT_MS - (performance.now() - startedAt.current.at);
    const timer = setTimeout(() => stop(LIMIT_MS), Math.max(0, left));
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, state, round]);

  if (!view) return <div className="sw-phone" />;

  if (view.stage === 'intro') {
    return (
      <div className="sw-phone">
        <h1 className="sw-phone-title">Stopwatch Challenge</h1>
        <section className="sw-phone-how sticker">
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
          <p className="sw-phone-note">The first target is coming…</p>
        )}
      </div>
    );
  }

  if (view.stage === 'reveal') {
    const result = view.results.find((r) => r.id === me.id);
    const last = view.round >= view.total;
    return (
      <div className="sw-phone">
        <p className="eyebrow">
          Round {view.round} of {view.total} · {me.score} points
        </p>
        <section className={`sw-mine sticker ${result?.perfect ? 'perfect' : ''}`}>
          <p className="sw-mine-target">Target {seconds(view.target)} s</p>
          {result ? (
            <>
              {result.perfect && <p className="sw-mine-perfect">PERFECT!</p>}
              <p className="sw-mine-time">{result.missed ? 'You did not start' : `You: ${seconds(result.cs)} s`}</p>
              {!result.timedOut && !result.perfect && <p className="sw-mine-off">{offText(result.offCs)}</p>}
              {result.timedOut && !result.missed && <p className="sw-mine-off">Too late: stopped at 25 s</p>}
              <p className="sw-mine-points">+{result.points} points</p>
            </>
          ) : (
            <p className="sw-mine-time">You joined after this round started</p>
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

  return (
    <div className="sw-phone">
      <p className="eyebrow">
        Round {view.round} of {view.total} · {me.score} points
      </p>
      <p className="sw-phone-target">
        Stop at <strong>{seconds(view.target)} s</strong>
      </p>
      {/* onPointerDown: reacts the instant the finger touches, not when it lifts. */}
      <button
        className={`sw-red ${state}`}
        disabled={state === 'stopped'}
        onPointerDown={press}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            press();
          }
        }}
      >
        {state === 'waiting' ? 'START' : state === 'running' ? 'STOP' : 'Stopped'}
      </button>
      <p className="sw-phone-note" aria-live="polite">
        {state === 'waiting'
          ? 'Tap to start your secret stopwatch'
          : state === 'running'
            ? 'Counting… tap again at the target time'
            : 'Waiting for the others…'}
      </p>
    </div>
  );
}
