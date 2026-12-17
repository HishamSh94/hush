// Where things are, at home (npm run dev) and online (hushparty.app).
import { PORTS, SITE, TV_PATH } from '@hush/shared';

/** The game server: a setting for test builds, the real one online, the PC itself at home (null). */
export const SERVER_URL: string | null = import.meta.env.VITE_SERVER_URL || (import.meta.env.PROD ? SITE.server : null);

/** The TV page. At home it's the PC's second web server (port 5173); online it's /tv/ on the same site. */
export function tvUrl(): string {
  if (import.meta.env.DEV) return `${location.protocol}//${location.hostname}:${PORTS.host}/`;
  return TV_PATH;
}

/**
 * A TV by its browser's own description (Android TV / Google TV, Fire TV, Bravia, Tizen, webOS…).
 * These go straight to the TV page: on a TV the remote is awkward, so no extra page in between.
 */
export function isTvLike(): boolean {
  return /Android ?TV|Google ?TV|GoogleTV|BRAVIA|AFT[A-Z]|SmartTV|SMART-TV|HbbTV|Tizen|Web0S|webOS|CrKey|NetCast|TV Safari|; ?TV[;)]/i.test(
    navigator.userAgent,
  );
}

/**
 * A phone (touch screen first, small screen), as opposed to a computer, tablet or TV.
 * Some TV browsers say they are phones, so the screen size decides: no phone is 500 px on its short side,
 * every TV is at least 540.
 */
export function isPhoneLike(): boolean {
  if (isTvLike()) return false;
  const touchFirst = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const mobileBrowser = /Mobi|iPhone|iPod|Android/i.test(navigator.userAgent);
  const shortSide = Math.min(screen.width, screen.height);
  return (touchFirst || mobileBrowser) && shortSide < 500;
}

/** Public contact address (privacy questions and support), shown on the site. */
export const CONTACT_EMAIL = 'hello@hushparty.app';

/**
 * Test (2026-12-17): the Cloudflare room server, used only by pages opened with ?server=edge.
 * Online it is this same website (/rooms/); at home, wrangler dev on port 8787 of this computer.
 */
export function edgeServerUrl(): string {
  return import.meta.env.VITE_EDGE_URL || (import.meta.env.PROD ? location.origin : `http://${location.hostname}:8787`);
}
