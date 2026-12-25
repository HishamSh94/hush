// What the Act It Out rules show to the screens, and what phones send.

/** Seconds: "get ready" (the actor taps Start, or it starts by itself),
 *  the list after a turn (the leader can skip it). */
export const READY_SECONDS = 25;
export const RECAP_SECONDS = 12;
/**
 * The actor picks an easy or a hard round. The clock is for the whole round: as many titles as they can
 * (owner, 2026-12-26).
 */
export type Level = 'easy' | 'hard';
export const POINTS: Record<Level, number> = { easy: 1, hard: 2 };
export const SECONDS: Record<Level, number> = { easy: 90, hard: 60 };
/** With fewer players than this there are no teams: everyone guesses. */
export const MIN_FOR_TEAMS = 4;
/** Each team needs an actor and at least one guesser. */
export const MIN_TEAM = 2;

export type Dir = 'ltr' | 'rtl';
export type TeamId = 'coral' | 'teal';
export const TEAM_IDS: readonly TeamId[] = ['coral', 'teal'];
export type Kind = 'movie' | 'series' | 'song';

/** The silly rules: one per turn when the leader wants them (words in texts.ts). */
export const TWISTS = ['oneHand', 'noHands', 'sitting', 'slow', 'robot', 'smile', 'dance', 'sleepy'] as const;
export type Twist = (typeof TWISTS)[number];

export interface Person {
  id: string;
  name: string;
}

export interface TeamInfo {
  id: TeamId;
  members: Person[];
  score: number;
}

/** A secret as a phone sees it. */
export interface Title {
  text: string;
  kind: Kind;
  points: number;
}

/** 'open' = time ran out on it. */
export type TitleResult = 'got' | 'skip' | 'open';

interface TurnInfo {
  /** 1-based turn number, and how many turns this game has. */
  turn: number;
  total: number;
  actor: Person;
  /** The team playing; null when everyone guesses. */
  team: TeamId | null;
  teams: TeamInfo[] | null;
  twist: Twist | null;
}

/** Shared view: the TV and every phone see this. It never contains the secret. */
export type ActView =
  | { stage: 'teams'; teams: TeamInfo[]; ready: boolean }
  | { stage: 'intro'; teams: TeamInfo[] | null; rounds: number; twists: boolean }
  | ({ stage: 'ready' } & TurnInfo)
  /** `last`: the latest right guess. */
  | ({
      stage: 'turn';
      level: Level;
      acting: { kind: Kind; words: number };
      got: number;
      skipped: number;
      last: { name: string; points: number } | null;
    } & TurnInfo)
  | ({ stage: 'recap'; dir: Dir; titles: (Title & { result: TitleResult; by: string | null })[]; gained: number } & TurnInfo);

/** Private view: only this phone sees it. `card` counts up, so a late tap never hits the next secret. */
export type ActPrivate =
  | {
      turn: number;
      role: 'actor';
      card: number;
      dir: Dir;
      title: Title;
      /** Everyone guesses: who to tap. Null in teams. */
      guessers: Person[] | null;
    }
  | { turn: number; role: 'watch'; dir: Dir; title: Title }
  | { turn: number; role: 'guess' };

export type ActInput =
  /** Teams, leader only, before the game. */
  | { move: string }
  | { mix: true }
  | { go: true }
  /** The actor. `by`: who guessed it (only when everyone guesses). */
  | { start: Level }
  | { got: number; by?: string }
  | { skip: number }
  /** The leader: go on. */
  | { next: true };
