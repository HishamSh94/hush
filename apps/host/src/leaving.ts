import { useEffect } from 'react';
import type { RoomSnapshot } from '@hush/shared';

/** Would leaving now spoil something for people? Yes once a phone has joined; an empty room can just close. */
export function shouldAskBeforeLeaving(snapshot: Pick<RoomSnapshot, 'players'> | null): boolean {
  return snapshot !== null && snapshot.players.length > 0;
}

/**
 * Tells the Google TV app (apps/tv-android, MainActivity.kt) whether Back should first ask "Leave the game?".
 * The app reads <html data-ask-leave="yes">. Browsers ignore it.
 */
export function useAskBeforeLeaving(ask: boolean) {
  useEffect(() => {
    if (ask) document.documentElement.dataset.askLeave = 'yes';
    else delete document.documentElement.dataset.askLeave;
  }, [ask]);
}
