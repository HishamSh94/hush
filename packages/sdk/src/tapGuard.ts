// Stops "ghost taps": a game button that reacts on touch (onPointerDown) can end a round at once,
// and the finger lifting a moment later then lands on the Next button that just appeared in its place.
import { useEffect, useState } from 'react';
import { TAP_GUARD_MS } from './game.ts';

export { TAP_GUARD_MS };

/** False for TAP_GUARD_MS after `key` changes (e.g. the round number), then true. */
export function useTapGuard(key: unknown): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(false);
    const timer = setTimeout(() => setReady(true), TAP_GUARD_MS);
    return () => clearTimeout(timer);
  }, [key]);
  return ready;
}
