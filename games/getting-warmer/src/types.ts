// What the Getting Warmer rules show to the screens, and what phones send. The rules in words: docs/games/getting-warmer-design.md

export const ROUNDS = 3;
/** Seconds. The leader can skip the results. */
export const READY_SECONDS = 4;
/** After the first team finds its word, the other one has at most this long. */
export const LAST_CHANCE_SECONDS = 30;
/** Time to see the last guess land before the results. */
export const LANDING_SECONDS = 3;
export const RESULT_SECONDS = 40;
export const FINAL_SECONDS = 12;
/** With this many players in both teams, a player waits after each answer. */
export const WAIT_TEAM = 3;
export const WAIT_SECONDS = 5;
export const CAPTAIN_AWAY_SECONDS = 15;
export const MIN_TEAM = 1;
export const HINT_COST = 5;
export const WORD_MAX = 24;
export const TEAM_NAME_MAX = 14;
/** The best words shown on the TV; a phone sees more. */
export const TV_WORDS = 5;
export const PHONE_WORDS = 30;

export type TeamId = 'coral' | 'teal';
export const TEAM_IDS: readonly TeamId[] = ['coral', 'teal'];
export const otherTeam = (id: TeamId): TeamId => (id === 'coral' ? 'teal' : 'coral');

/** Finding the word: 100, two less for every guess, never less than 40. The first team gets 20 more. */
export const foundPoints = (guesses: number, first: boolean) => Math.max(40, 100 - 2 * guesses) + (first ? 20 : 0);
/** Not found: something for coming close. */
export const nearPoints = (best: number | null) => (best === null ? 0 : best <= 10 ? 30 : best <= 50 ? 20 : best <= 300 ? 10 : 0);

/** How hot a place is, 0 (ice) to 1 (the word). `known`: how many words there are. */
export const heatOf = (place: number, known: number) => (place <= 1 ? 1 : Math.max(0.03, 1 - Math.log(place) / Math.log(known)));
export type HeatLevel = 'freezing' | 'cold' | 'warm' | 'hot' | 'boiling';
export const levelOf = (heat: number): HeatLevel => (heat > 0.75 ? 'boiling' : heat > 0.55 ? 'hot' : heat > 0.4 ? 'warm' : heat > 0.22 ? 'cold' : 'freezing');

export interface Person {
  id: string;
  name: string;
}

export interface TeamInfo {
  id: TeamId;
  /** null until the captain picked a name: the screens use the ready-made one. */
  name: string | null;
  captain: string;
  members: Person[];
  score: number;
}

export interface Guess {
  /** Counts every guess of the team in this round. */
  no: number;
  word: string;
  /** 1 = the secret word. */
  place: number;
  /** Who typed it; null for a hint. */
  by: string | null;
}

export interface Side {
  team: TeamId;
  /** Guesses so far, a hint counts as 5. */
  count: number;
  /** The closest words, best first. */
  best: Guess[];
  last: Guess | null;
  found: boolean;
  hintUsed: boolean;
}

export interface RoundResult {
  team: TeamId;
  word: string;
  found: boolean;
  guesses: number;
  points: number;
  first: boolean;
  best: Guess | null;
  /** The guess that was furthest away: for a laugh. */
  worst: Guess | null;
}

/** Shared view: the TV and every phone see this. It never contains a secret word before it is found or the round is over. */
export type WarmView =
  | { stage: 'teams'; teams: TeamInfo[]; ready: boolean }
  | { stage: 'names'; teams: TeamInfo[] }
  | {
      stage: 'round';
      /** ready: get ready. play: both teams type. landing: the last guess lands. */
      step: 'ready' | 'play' | 'landing';
      round: number;
      rounds: number;
      teams: TeamInfo[];
      sides: Side[];
      known: number;
      /** One team has found its word: the other one has a last chance. */
      lastChance: boolean;
      /** Players wait after each answer (3 or more in both teams). */
      waits: boolean;
    }
  | { stage: 'result'; round: number; rounds: number; teams: TeamInfo[]; results: RoundResult[] }
  /** winner: null = a tie. history: every round, for the guesses each team needed. */
  | { stage: 'final'; teams: TeamInfo[]; winner: TeamId | null; history: RoundResult[][] };

export type NameProblem = 'NOT_ALLOWED' | 'TOO_LONG' | 'TAKEN';
export type WordProblem = 'UNKNOWN' | 'TRIED' | 'NOT_ALLOWED' | 'ONE_WORD';

/** Private view: only this phone sees it. */
export interface WarmPrivate {
  round: number;
  /** The team's words, closest first. */
  list: Guess[];
  /** What happened with this player's last word. */
  answer: { no: number; word: string; place: number | null; problem: WordProblem | null } | null;
  /** How long this phone still waits, in ms, when this was sent. */
  waitMs: number;
  nameProblem: NameProblem | null;
}

export type WarmInput =
  | { move: string }
  | { captain: string }
  | { mix: true }
  | { go: true }
  | { name: string }
  | { guess: string; round: number }
  | { hint: true; round: number }
  | { endRound: true }
  | { next: true };
