// What the owner decides on the dashboard for every room: which games and categories are switched off,
// and a short message on the lobby screens. Kept by the statistics object; rooms learn changes within about a minute.

/** What is switched OFF. Nothing listed = everything can be played, so a new game or category starts switched on. */
export interface GameSwitches {
  /** Game ids. */
  games: string[];
  /** Game id -> category ids. */
  categories: Record<string, string[]>;
}

/** The owner's message in the lobby, in both languages (an empty one is not shown to rooms in that language). */
export interface Notice {
  en: string;
  ar: string;
}

export interface Controls {
  off: GameSwitches;
  notice: Notice | null;
  /** The free limits (pro.ts) hold in every room. Off: everybody can play everything. */
  limits: boolean;
  /** The free games the owner chose for a week (week number -> game ids). Other weeks choose themselves. */
  weekly: Record<number, string[]>;
}

/** One change the owner makes. */
export type ControlChange =
  | { set: 'game'; game: string; on: boolean }
  | { set: 'category'; game: string; category: string; on: boolean }
  | { set: 'notice'; en: string; ar: string }
  | { set: 'limits'; on: boolean }
  /** No games: this week chooses itself again. */
  | { set: 'weekly'; week: number; games: string[] };

/** Longest message, in letters. */
export const NOTICE_MAX = 140;

export const ALL_ON: Controls = { off: { games: [], categories: {} }, notice: null, limits: false, weekly: {} };

export const gameIsOff = (off: GameSwitches | null | undefined, game: string) => off?.games.includes(game) === true;
export const categoriesOff = (off: GameSwitches | null | undefined, game: string): readonly string[] => off?.categories[game] ?? [];

/** One question or card, as the owner reads it on the dashboard (never sent to players). */
export interface ContentEntry {
  id: string;
  text: string;
  answer?: string;
  category?: string;
  level?: string;
}

/** How many questions a game has: one row per language, category and level. */
export interface ContentCount {
  game: string;
  language: string;
  category: string;
  level: string;
  n: number;
}

/** What is happening this minute. */
export interface LiveNow {
  rooms: number;
  playing: number;
  players: number;
}
