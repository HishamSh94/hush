// Where Hush Party lives online. One website: the home page and the phone pages at the root,
// the TV page under /tv/, the game rooms under /rooms/.
// At home (npm run dev) none of this is used: everything runs on the PC (see PORTS).

export const SITE = {
  /** The website people open (home page, joining, and the TV page under /tv/). */
  url: 'https://hushparty.app',
} as const;

/**
 * The game server everyone plays on (owner decision 2026-12-17: Cloudflare).
 *   'edge'    Cloudflare: the rooms live in the website itself (hushparty.app/rooms/), see apps/edge
 *   'render'  the old Colyseus server: only on the developer's PC (npm run dev:render). The one online was retired
 *             2026-12-19, and the website no longer asks it for anything.
 */
export const DEFAULT_GAME_SERVER: 'edge' | 'render' = 'edge';

/**
 * Player accounts (docs/DECISIONS.md #35).
 *   'off'   nobody sees them, everyone plays without one
 *   'test'  only phones opened once with ?accounts=on see the sign-in screens; everyone else plays as before
 *   'on'    everyone needs an account to join a room
 * 'on' since 2026-12-20 (owner). To go back: change it to 'test' and push.
 * At home: npm run dev plays without accounts, npm run dev:accounts with them.
 */
export type AccountsMode = 'off' | 'test' | 'on';
export const ACCOUNTS = 'on' as AccountsMode;

/** Where the TV page is on the website. */
export const TV_PATH = '/tv/';
