// Where things are, at home (npm run dev) and online (hushparty.app).
import { PORTS, SITE } from '@hush/shared';

/** The game server: a setting for test builds, the real one online, the PC itself at home (null). */
export const SERVER_URL: string | null = import.meta.env.VITE_SERVER_URL || (import.meta.env.PROD ? SITE.server : null);

/**
 * The address phones open to join (shown on the TV and in the QR code), without a trailing slash.
 * Online: https://hushparty.app. At home: the PC's address on the Wi-Fi, port 5174.
 */
export function joinBase(lanHost: string): string {
  const online = import.meta.env.VITE_PUBLIC_URL || (import.meta.env.PROD ? SITE.url : '');
  if (online) return online.replace(/\/+$/, '');
  return `http://${lanHost}:${PORTS.controller}`;
}

/** The player (join) page on this same device: for a computer that wants to play rather than host. */
export function playerPageUrl(): string {
  if (import.meta.env.DEV) return `${location.protocol}//${location.hostname}:${PORTS.controller}/join`;
  return '/join';
}

/**
 * Test (2026-12-17): the Cloudflare room server, used only by pages opened with ?server=edge.
 * Online it is this same website (/rooms/); at home, wrangler dev on port 8787 of this computer.
 */
export function edgeServerUrl(): string {
  return import.meta.env.VITE_EDGE_URL || (import.meta.env.PROD ? location.origin : `http://${location.hostname}:8787`);
}
