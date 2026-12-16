// What the Clue Card rules show to the screens, and what phones send.

/** Seconds: how-to-play on the TV (the leader can skip it); "get ready" before a turn (the clue giver taps Start, or it starts by itself);
 *  the list of the turn's words (the leader can skip it). Turn time is the leader's choice (45/60/90). */
export const INTRO_SECONDS = 25;
export const READY_SECONDS = 20;
export const RECAP_SECONDS = 12;
/** Points for the team: a word guessed, a buzz (the clue giver said the word). Skipping is free. */
export const GOT_POINTS = 1;
export const BUZZ_POINTS = -1;

export type Dir = 'ltr' | 'rtl';
export type TeamId = 'coral' | 'teal';
export const TEAM_IDS: readonly TeamId[] = ['coral', 'teal'];
/** Names until the leader changes them. */
export const TEAM_NAMES: Record<TeamId, string> = { coral: 'Team Coral', teal: 'Team Teal' };
export const TEAM_NAMES_AR: Record<TeamId, string> = { coral: 'الفريق المرجاني', teal: 'الفريق الفيروزي' };
/** Each team needs a clue giver and at least one guesser. */
export const MIN_TEAM = 2;
/** Longest team name, in visible characters. */
export const TEAM_NAME_MAX = 16;

/** Why a team name was not taken. */
export type NameProblem = 'EMPTY' | 'TOO_LONG' | 'NOT_ALLOWED' | 'SAME';

export interface Person {
  id: string;
  name: string;
}

export interface TeamInfo {
  id: TeamId;
  name: string;
  members: Person[];
  score: number;
}

/** What happened to a word during a turn. 'open' = time ran out on it. */
export type CardResult = 'got' | 'skip' | 'buzz' | 'open';

interface TurnCounter {
  /** 1-based turn number, and how many turns this game has. */
  turn: number;
  total: number;
  /** The team playing, and who gives the clues. */
  team: TeamId;
  giver: Person;
  teams: TeamInfo[];
}

/** Shared view: the TV and every phone see this. It never contains the secret word. */
export type ClueView =
  /** The leader picks the teams and their names. `ready`: both teams have enough players to start. */
  | { stage: 'setup'; teams: TeamInfo[]; ready: boolean }
  | { stage: 'intro'; title: string; teams: TeamInfo[]; turns: number; seconds: number }
  | ({ stage: 'ready' } & TurnCounter)
  /** `buzz`: the latest buzz this turn (shown on the TV for a moment). */
  | ({ stage: 'turn'; got: number; skipped: number; buzzed: number; buzz: { by: Person; count: number } | null } & TurnCounter)
  /** The turn's words, now shown to everyone. */
  | ({ stage: 'recap'; dir: Dir; cards: { word: string; result: CardResult }[]; gained: number } & TurnCounter);

/** Private view: only this phone sees it. */
export type CluePrivate =
  /** The leader, while picking teams: the last team name that was refused, and why. */
  | { turn: 0; role: 'setup'; team: TeamId; problem: NameProblem }
  /** The clue giver: the word to describe (`card` counts up, so a late tap can't act on the next word). */
  | { turn: number; role: 'giver'; card: number; word: string; dir: Dir; buzzedBy?: string }
  /** The other team: the same word, to check the clue giver doesn't say it. */
  | { turn: number; role: 'watch'; card: number; word: string; dir: Dir; buzzed?: boolean }
  /** The clue giver's team: no word, just guess out loud. */
  | { turn: number; role: 'guess' };

/** What a phone sends. `card` = the card number the phone was showing. */
export type ClueInput =
  /** Team setup (leader only): move a player to the other team, rename a team, mix the teams, start. */
  | { move: string }
  | { rename: TeamId; name: string }
  | { shuffle: true }
  | { go: true }
  | { start: true } | { got: number } | { skip: number } | { buzz: number } | { next: true };
