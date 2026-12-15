// Where Hush Party lives online. One website: the home page and the phone pages at the root,
// the TV page under /tv/. The game server has its own address.
// At home (npm run dev) none of this is used: everything runs on the PC (see PORTS).

export const SITE = {
  /** The website people open (home page, joining, and the TV page under /tv/). */
  url: 'https://hushparty.app',
  /** The game server (rooms, players, games). */
  server: 'https://play.hushparty.app',
} as const;

/** Where the TV page is on the website. */
export const TV_PATH = '/tv/';
