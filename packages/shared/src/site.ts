// Where Hush Party lives online. One website: the home page and the phone pages at the root,
// the TV page under /tv/. The game server has its own address.
// At home (npm run dev) none of this is used: everything runs on the PC (see PORTS).

export const SITE = {
  /** The website people open (home page, joining, and the TV page under /tv/). */
  url: 'https://hushparty.app',
  /** The game server (rooms, players, games). */
  server: 'https://play.hushparty.app',
} as const;

/**
 * The game server everyone plays on (owner decision 2026-12-17: Cloudflare).
 *   'edge'    Cloudflare: the rooms live in the website itself (hushparty.app/rooms/), see apps/edge
 *   'render'  the Colyseus server on Render (play.hushparty.app), kept on standby
 * To go back to Render for everyone: change this to 'render' and push. One device can try the other server
 * by opening any page with ?server=render or ?server=edge (remembered on that device).
 */
export const DEFAULT_GAME_SERVER: 'edge' | 'render' = 'edge';

/**
 * Player accounts (docs/DECISIONS.md #35).
 *   'off'   nobody sees them, everyone plays without one
 *   'test'  only phones opened once with ?accounts=on see the sign-in screens; everyone else plays as before
 *   'on'    everyone needs an account to join a room
 * Before 'on': the checklist in TASKS.md (Phase 2). At home: npm run dev:accounts.
 */
export type AccountsMode = 'off' | 'test' | 'on';
export const ACCOUNTS = 'test' as AccountsMode;

/** Where the TV page is on the website. */
export const TV_PATH = '/tv/';
