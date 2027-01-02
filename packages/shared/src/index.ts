// Things the server, host and controller all agree on.

export * from './roomCode.ts';
export * from './playerName.ts';
export * from './protocol.ts';
export * from './ranking.ts';
export * from './text.ts';
export * from './typedAnswer.ts';
export * from './site.ts';
export * from './avatar.ts';
export * from './playerReport.ts';
export * from './account.ts';
export * from './stats.ts';
export * from './statsPage.ts';
export * from './dashboard.ts';
export * from './controls.ts';
export * from './pro.ts';

export const APP_NAME = 'Hush Party';

/** Ports used on the developer's PC. */
export const PORTS = {
  server: 2567,
  host: 5173,
  controller: 5174,
} as const;

/** What the server answers on GET / (a simple "are you alive?" check). */
export interface ServerHealth {
  name: string;
  status: 'ok';
  time: string;
  /**
   * The server PC's address on the home network (e.g. "192.168.1.8"), or null if unknown.
   * The TV uses it to build a QR link phones can open, even when the TV page itself was
   * opened as "localhost".
   */
  lanAddress: string | null;
}

/** Link a phone opens to join a room, e.g. http://192.168.1.8:5174/j/ABCD */
export function joinUrl(controllerHost: string, code: string, port: number = PORTS.controller): string {
  return `http://${controllerHost}:${port}/j/${code}`;
}
export * from './errorReport.ts';
