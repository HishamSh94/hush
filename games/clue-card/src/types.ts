// What the Clue Card rules show to the screens, and what phones send.

/** Seconds: team split on the TV; "get ready" before a turn (the clue giver taps Start, or it starts by itself);
 *  the list of the turn's words (the leader can skip it). Turn time is the leader's choice (45/60/90). */
export const INTRO_SECONDS = 10;
export const READY_SECONDS = 20;
export const RECAP_SECONDS = 12;
/** Points for the team: a word guessed, a buzz (the clue giver said the word). Skipping is free. */
export const GOT_POINTS = 1;
export const BUZZ_POINTS = -1;

export type Dir = 'ltr' | 'rtl';
export type TeamId = 'coral' | 'teal';
export const TEAM_IDS: readonly TeamId[] = ['coral', 'teal'];
export const TEAM_NAMES: Record<TeamId, string> = { coral: 'Team Coral', teal: 'Team Teal' };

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
  | { stage: 'intro'; title: string; teams: TeamInfo[]; turns: number; seconds: number }
  | ({ stage: 'ready' } & TurnCounter)
  /** `buzz`: the latest buzz this turn (shown on the TV for a moment). */
  | ({ stage: 'turn'; got: number; skipped: number; buzzed: number; buzz: { by: Person; count: number } | null } & TurnCounter)
  /** The turn's words, now shown to everyone. */
  | ({ stage: 'recap'; dir: Dir; cards: { word: string; result: CardResult }[]; gained: number } & TurnCounter);

/** Private view: only this phone sees it. */
export type CluePrivate =
  /** The clue giver: the word to describe (`card` counts up, so a late tap can't act on the next word). */
  | { turn: number; role: 'giver'; card: number; word: string; dir: Dir; buzzedBy?: string }
  /** The other team: the same word, to check the clue giver doesn't say it. */
  | { turn: number; role: 'watch'; card: number; word: string; dir: Dir; buzzed?: boolean }
  /** The clue giver's team: no word, just guess out loud. */
  | { turn: number; role: 'guess' };

/** What a phone sends. `card` = the card number the phone was showing. */
export type ClueInput = { start: true } | { got: number } | { skip: number } | { buzz: number } | { next: true };
