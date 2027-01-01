// Hush Pro (docs/DECISIONS.md #46). Free: Quick Quiz and two games of the week, up to 4 players. One player with
// Pro opens every game, and 12 places, for the whole room. Until the owner switches the free limits on
// (dashboard → Pro), every room can do everything.
import type { Controls } from './controls.ts';

/** Most players in a room without Pro. */
export const FREE_PLAYERS = 4;
/** The game that is always free. */
export const ALWAYS_FREE = 'quick-quiz';
/** How many other games are free each week. */
export const WEEKLY_FREE = 2;

const DAY = 86_400_000;
const WEEK = 7 * DAY;
/** Sunday 4 January 1970, midnight in Jordan (UTC+3): weeks change in the night from Saturday to Sunday. */
const FIRST_SUNDAY = 3 * DAY - 3 * 3_600_000;

/** The number of the week this moment is in. */
export const weekOf = (at: number) => Math.floor((at - FIRST_SUNDAY) / WEEK);
/** When a week begins (ms). */
export const weekStart = (week: number) => FIRST_SUNDAY + week * WEEK;

/** The games that can be a game of the week: playable with the players a free room can have. In a fixed order. */
export const weeklyChoices = (games: readonly { id: string; minPlayers: number }[]): string[] =>
  games.filter((g) => g.id !== ALWAYS_FREE && g.minPlayers <= FREE_PLAYERS).map((g) => g.id).sort();

/** The two games of a week: the owner's choice, or else the next ones in the row. Never one that is switched off. */
export function gamesOfWeek(controls: Controls, games: readonly { id: string; minPlayers: number }[], week: number): string[] {
  const row = weeklyChoices(games);
  const at = row.length ? (week * WEEKLY_FREE) % row.length : 0;
  const inTurn = [...row.slice(at), ...row.slice(0, at)];
  const chosen = (controls.weekly[week] ?? []).filter((id) => row.includes(id));
  return [...new Set([...chosen, ...inTurn])].filter((id) => !controls.off.games.includes(id)).slice(0, WEEKLY_FREE);
}

/** Every game a free room can play now. */
export const freeGames = (controls: Controls, games: readonly { id: string; minPlayers: number }[], now: number): string[] =>
  [ALWAYS_FREE, ...gamesOfWeek(controls, games, weekOf(now))].filter((id) => !controls.off.games.includes(id));

/** What a room without Pro can do. Null in a room with Pro, and everywhere while the free limits are off. */
export interface FreeLimits {
  games: string[];
  players: number;
}
export const isLocked = (free: FreeLimits | null | undefined, game: string) => free != null && !free.games.includes(game);

// ---------- Pro given by the owner (dashboard → Pro) ----------

/** How long the owner can give Pro for, in days. Time is added to what somebody still has. */
export const PRO_PERIODS = { day: 1, week: 7, month: 30, year: 365 } as const;
export type ProPeriod = keyof typeof PRO_PERIODS;

/** One account on the dashboard's Pro page. Only the owner gets this. */
export interface ProAccount {
  id: string;
  email: string;
  name: string | null;
  /** How they sign in. */
  google: boolean;
  password: boolean;
  createdAt: number;
  seenAt: number;
  /** Pro by hand: until when, and when it was first given. Null = never given (or taken back). */
  until: number | null;
  givenAt: number | null;
}

/** What the Pro page asks. `until`: an exact end instead of a period. */
export type ProRequest =
  | { pro: 'list' }
  | { pro: 'find'; email: string }
  | { pro: 'give'; id: string; period: ProPeriod }
  | { pro: 'give'; id: string; until: number }
  | { pro: 'remove'; id: string };

export interface ProAnswer {
  /** Everyone who was given Pro by hand, the newest end first. */
  given: ProAccount[];
  /** 'find': the accounts whose email address has these letters. */
  found?: ProAccount[];
}

/** Longest the owner can give in one go. */
export const PRO_MAX_MS = 10 * 365 * DAY;
/** Shortest piece of an email address to search for. */
export const FIND_MIN = 2;
