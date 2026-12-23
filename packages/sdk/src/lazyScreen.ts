// Game screens are downloaded only when needed, so the TV and phone open fast (low-end Google TV sticks).
// lazyScreen() wraps a screen's import:
//  - preloadScreens() fetches every game in the background once the first screen is up, so starting a
//    game is still instant;
//  - if the download fails because a new website version replaced the old files (or the network blinked),
//    the page reloads once and the player rejoins their seat, as after any reconnect.
import { lazy, type ComponentType } from 'react';

const loaders: (() => Promise<unknown>)[] = [];
const RELOAD_KEY = 'hush.screenReload';

export function lazyScreen<P>(load: () => Promise<ComponentType<P>>): ComponentType<P> {
  let pending: Promise<{ default: ComponentType<P> }> | undefined;
  const get = () =>
    (pending ??= load().then(
      (screen) => ({ default: screen }),
      (error: unknown) => {
        pending = undefined; // try again next time
        throw error;
      },
    ));
  loaders.push(() => get().catch(() => undefined));
  return lazy(() => get().catch((error: unknown) => reloadOnce(error))) as unknown as ComponentType<P>;
}

/** Fetch every game screen in the background, after the page has settled. */
export function preloadScreens(delayMs = 4000): void {
  if (typeof window === 'undefined') return;
  window.setTimeout(() => {
    for (const load of loaders) void load();
  }, delayMs);
}

function reloadOnce(error: unknown): Promise<never> {
  const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0);
  if (Date.now() - last > 60_000) {
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
    location.reload();
    return new Promise(() => {}); // the page is going away: keep waiting, no crash screen
  }
  throw error; // it failed again: CrashGuard shows "Something went wrong"
}
