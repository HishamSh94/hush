import { useEffect } from 'react';
import { phoneApp } from '@hush/sdk/phone-app';

/**
 * Keeps the phone's screen on while in a room: a locked phone loses its connection, and in games where you only guess
 * out loud nobody touches the screen (owner's game night, 2026-12-24). iPhone: iOS 16.4 and newer.
 */
export function useKeepAwake() {
  // In the phone app, Android itself keeps the screen on.
  useEffect(() => {
    phoneApp()?.awake?.(true);
    return () => phoneApp()?.awake?.(false);
  }, []);
  useEffect(() => {
    if (!('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let asking = false;
    let stopped = false;
    const ask = async () => {
      if (stopped || asking || document.visibilityState !== 'visible' || (lock && !lock.released)) return;
      asking = true;
      try {
        lock = await navigator.wakeLock.request('screen');
        if (stopped) void lock.release();
      } catch {
        /* low battery, or the phone wants a touch first: asked again at the next touch */
      } finally {
        asking = false;
      }
    };
    void ask();
    // The phone drops it whenever the page is hidden.
    document.addEventListener('visibilitychange', ask);
    document.addEventListener('pointerup', ask);
    return () => {
      stopped = true;
      document.removeEventListener('visibilitychange', ask);
      document.removeEventListener('pointerup', ask);
      void lock?.release().catch(() => undefined);
    };
  }, []);
}
