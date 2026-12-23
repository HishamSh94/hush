// What the Line It Up rules show to the screens, and what phones send. The rules in words: docs/games/line-it-up-design.md

export const ROUNDS = 3;
export const PLACES = 6;
/** Place 1 gives 10 points, place 6 gives 60. */
export const pointsFor = (place: number) => place * 10;
/** Seconds. Names and results can be skipped by the leader. */
export const NAMES_SECONDS = 60;
export const COIN_SECONDS = 6;
export const QUESTION_SECONDS = 5;
export const TURN_SECONDS = 45;
/** The captain was still typing when the time ran out. */
export const EXTRA_SECONDS = 5;
export const RESULT_SECONDS = 4;
export const BOARD_SECONDS = 30;
export const FINAL_SECONDS = 12;
/** A captain who is offline this long hands over to a teammate. */
export const CAPTAIN_AWAY_SECONDS = 15;
export const MIN_TEAM = 2;
/** In visible characters. */
export const ANSWER_MAX = 40;
export const TEAM_NAME_MAX = 14;
/** Ideas the captain sees from each teammate (the newest ones). */
export const IDEAS_EACH = 2;

export type TeamId = 'coral' | 'teal';
export const TEAM_IDS: readonly TeamId[] = ['coral', 'teal'];
export const otherTeam = (id: TeamId): TeamId => (id === 'coral' ? 'teal' : 'coral');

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

export interface Place {
  place: number;
  /** null while nobody has found it. */
  text: string | null;
  /** Who found it; null when it was only revealed. */
  by: TeamId | null;
}

/** `near`: its real place (7 to 10), when the question knows it. */
export interface Miss {
  text: string;
  near: number | null;
}

/** How the last turn went. */
export type Outcome =
  | { kind: 'right'; team: TeamId; text: string; place: number }
  | { kind: 'near'; team: TeamId; text: string; place: number }
  | { kind: 'wrong'; team: TeamId; text: string }
  | { kind: 'none'; team: TeamId };

/** Shared view: the TV and every phone see this. It never contains an answer nobody found. */
export type LineView =
  | { stage: 'teams'; teams: TeamInfo[]; ready: boolean }
  | { stage: 'names'; teams: TeamInfo[] }
  | { stage: 'coin'; teams: TeamInfo[]; starter: TeamId }
  | {
      stage: 'round';
      /** question: read it. turn: 45 s. extra: 5 s more. result: how it went. board: the round is over. */
      step: 'question' | 'turn' | 'extra' | 'result' | 'board';
      round: number;
      rounds: number;
      question: string;
      /** The year of the numbers, for facts that change. */
      year: number | null;
      places: Place[];
      misses: Miss[];
      /** Counts every turn of the game: phones send it back, so a late answer never lands in the next turn. */
      turn: number;
      team: TeamId;
      teams: TeamInfo[];
      outcome: Outcome | null;
    }
  /** winner: null = a tie. */
  | { stage: 'final'; teams: TeamInfo[]; winner: TeamId | null };

export type AnswerProblem = 'OPEN' | 'TRIED' | 'NOT_ALLOWED' | 'TOO_LONG';
export type NameProblem = 'NOT_ALLOWED' | 'TOO_LONG' | 'TAKEN';

export interface Idea {
  id: number;
  from: string;
  text: string;
}

/** Private view: only this phone sees it. */
export interface LinePrivate {
  turn: number;
  /** For the captain: the team's ideas, newest first. For teammates: only their own. */
  ideas: Idea[];
  problem: AnswerProblem | null;
  nameProblem: NameProblem | null;
}

export type LineInput =
  /** Teams, leader only, before the game. */
  | { move: string }
  | { captain: string }
  | { mix: true }
  | { go: true }
  /** A captain names their team. */
  | { name: string }
  /** The captain whose turn it is. `draft`: what is in the box so far. */
  | { answer: string; turn: number }
  | { draft: string; turn: number }
  /** A teammate of theirs. */
  | { idea: string; turn: number }
  /** The leader. */
  | { reveal: true }
  | { next: true };
