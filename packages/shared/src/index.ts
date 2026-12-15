// Things the server, host and controller all agree on.
// The message protocol and room-code rules are added in Step 1, part 2.

export const APP_NAME = 'Hush';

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
}
