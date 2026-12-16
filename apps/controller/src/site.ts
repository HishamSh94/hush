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
 * A phone or tablet (touch screen first), as opposed to a computer or TV.
 * Computers and TVs have a mouse or a remote as their main pointer, so they are not "coarse".
 */
export function isPhoneLike(): boolean {
  const touchFirst = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const mobileBrowser = /Mobi|iPhone|iPod/i.test(navigator.userAgent);
  return touchFirst || mobileBrowser;
}

/** Public contact address (privacy questions and support), shown on the site. */
export const CONTACT_EMAIL = 'hello@hushparty.app';
