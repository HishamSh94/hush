import { useEffect } from 'react';
import type { ConnectionStatus, PartyConnection } from '@hush/sdk';

/** True when the player is not looking at the game page. */
function isAway(): boolean {
  // Hidden = switched app or tab, home screen, phone locked.
  // No focus = notification shade pulled down, another window clicked (on a computer), etc.
  return document.visibilityState === 'hidden' || !document.hasFocus();
}

/**
 * Tells the server whenever the player leaves or comes back to the game page,
 * so the TV can show "AFK". Also re-sends the current state after a reconnect.
 */
export function usePresence(connection: PartyConnection, status: ConnectionStatus) {
  useEffect(() => {
    if (status !== 'connected') return;
    let last: boolean | null = null;
    const report = () => {
      const away = isAway();
      if (away === last) return;
      last = away;
      connection.send({ type: 'presence', away });
    };

    report(); // current state right away (also after reconnecting)
    document.addEventListener('visibilitychange', report);
    window.addEventListener('blur', report);
    window.addEventListener('focus', report);
    window.addEventListener('pagehide', report);
    return () => {
      document.removeEventListener('visibilitychange', report);
      window.removeEventListener('blur', report);
      window.removeEventListener('focus', report);
      window.removeEventListener('pagehide', report);
    };
  }, [connection, status]);
}
