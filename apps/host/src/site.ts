// Where things are, at home (npm run dev) and online (hushparty.app).
import { PORTS, SITE } from '@hush/shared';

/**
 * The address phones open to join (shown on the TV and in the QR code), without a trailing slash.
 * Online: https://hushparty.app. At home: the PC's address on the Wi-Fi, port 5174.
 */
export function joinBase(lanHost: string): string {
  const online = import.meta.env.VITE_PUBLIC_URL || (import.meta.env.PROD ? SITE.url : '');
  if (online) return online.replace(/\/+$/, '');
  return `http://${lanHost}:${PORTS.controller}`;
}

/**
 * True inside the Hush Party TV app (apps/tv-android adds "HushPartyTV/<version>" to its user agent),
 * false in a browser. The TV app is only a host, so it hides "Play on this device instead".
 */
export function inTvApp(userAgent: string = typeof navigator === 'undefined' ? '' : navigator.userAgent): boolean {
  return /\bHushPartyTV\/\d/.test(userAgent);
}

/** The player (join) page on this same device: for a computer that wants to play rather than host. */
export function playerPageUrl(): string {
  if (import.meta.env.DEV) return `${location.protocol}//${location.hostname}:${PORTS.controller}/join`;
  return '/join';
}

/**
 * The Cloudflare game server. Online it is this same website (/rooms/); at home (npm run dev) it runs
 * on this computer, port 8787.
 */
export function edgeServerUrl(): string {
  return import.meta.env.VITE_EDGE_URL || (import.meta.env.PROD ? location.origin : `http://${location.hostname}:8787`);
}
