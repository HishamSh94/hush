import { useEffect, useState } from 'react';

/**
 * Whole seconds left until `endsAt` (server time), re-checked 5 times a second.
 * null when there is no countdown. Uses the server's clock so all screens agree.
 * (Same as the TV's copy in apps/host.)
 */
export function useSecondsLeft(endsAt: number, serverNow: () => number): number | null {
  const [, redraw] = useState(0);
  useEffect(() => {
    if (!endsAt) return;
    const timer = setInterval(() => redraw((n) => n + 1), 200);
    return () => clearInterval(timer);
  }, [endsAt]);
  if (!endsAt) return null;
  return Math.max(0, Math.ceil((endsAt - serverNow()) / 1000));
}
