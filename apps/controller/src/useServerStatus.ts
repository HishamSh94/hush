import { useEffect, useState } from 'react';
import { PORTS, type ServerHealth } from '@hush/shared';

export type ServerStatus = 'checking' | 'online' | 'offline';

/** Asks the server "are you alive?" every 3 seconds. */
export function useServerStatus(): ServerStatus {
  const [status, setStatus] = useState<ServerStatus>('checking');

  useEffect(() => {
    // Same machine name the page was opened with, so it also works from a phone on Wi-Fi.
    const url = `http://${location.hostname}:${PORTS.server}/`;
    let stopped = false;

    async function check() {
      try {
        const res = await fetch(url);
        const body = (await res.json()) as ServerHealth;
        if (!stopped) setStatus(body.status === 'ok' ? 'online' : 'offline');
      } catch {
        if (!stopped) setStatus('offline');
      }
    }

    check();
    const timer = setInterval(check, 3000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, []);

  return status;
}
