// What the Act It Out rules show to the screens, and what phones send.

/** Seconds: how-to-play (the leader can skip it), "get ready" (the actor taps Start, or it starts by itself),
 *  the list after a turn (the leader can skip it). Turn time is the leader's choice. */
export const INTRO_SECONDS = 25;
export const READY_SECONDS = 25;
export const RECAP_SECONDS = 12;
export const EASY_POINTS = 1;
export const HARD_POINTS = 2;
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

/** 'spoke' = the actor spoke, the title is thrown away. 'open' = time ran out on it. */
export type TitleResult = 'got' | 'skip' | 'spoke' | 'open';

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
  | { stage: 'intro'; teams: TeamInfo[] | null; rounds: number; seconds: number; twists: boolean }
  | ({ stage: 'ready' } & TurnInfo)
  /** `acting`: null while the actor chooses between the two secrets. `last`: the latest right guess. */
  | ({
      stage: 'turn';
      acting: { kind: Kind; points: number; words: number } | null;
      got: number;
      skipped: number;
      spoke: number;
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
      options: [Title, Title];
      chosen: Title | null;
      spokeBy: string | null;
      /** Everyone guesses: who to tap. Null in teams. */
      guessers: Person[] | null;
    }
  | { turn: number; role: 'watch'; card: number; dir: Dir; chosen: Title | null }
  | { turn: number; role: 'guess' };

export type ActInput =
  /** Teams, leader only, before the game. */
  | { move: string }
  | { mix: true }
  | { go: true }
  /** The actor. `by`: who guessed it (only when everyone guesses). */
  | { start: true }
  | { choose: 0 | 1; card: number }
  | { got: number; by?: string }
  | { skip: number }
  /** The other team: the actor spoke. */
  | { spoke: number }
  /** The leader: go on. */
  | { next: true };
