// What the Fake Facts rules show to the screens, and what phones send.

/** Seconds: title card, voting, each reveal step. Writing time is the leader's choice (15/30/40). */
export const INTRO_SECONDS = 6;
export const VOTE_SECONDS = 20;
export const REVEAL_STEP_SECONDS = 5;
/** The scoreboard waits for the leader's "Next round"; after this long it moves on by itself. */
export const SCORES_MAX_SECONDS = 30;
/** Finding the real answer, and each player your fake answer fooled. Doubled in the last round if the leader chose so. */
export const TRUTH_POINTS = 10;
export const FOOL_POINTS = 5;
/** Longest fake answer, in visible characters (it must fit on the TV). */
export const FAKE_MAX = 40;

export type Dir = 'ltr' | 'rtl';

interface RoundCounter {
  /** 1-based round number, and how many rounds this game has. */
  number: number;
  total: number;
  /** Points are doubled this round. */
  double: boolean;
}

export interface Person {
  id: string;
  name: string;
}

/** One answer on the voting screen, as uncovered at the reveal. */
export interface RevealItem {
  text: string;
  truth: boolean;
  /** Who wrote this fake ([] for the real answer, or a fake the game added for a player who wrote none). */
  authors: Person[];
  /** Who voted for it. */
  voters: Person[];
  /** Points each author got for it. */
  points: number;
}

/** Shared view: the TV and every phone see this. */
export type FactsView =
  | { stage: 'intro'; title: string; total: number; doubleLast: boolean; dir: Dir }
  /** Everyone writes a fake answer. `done` = ids of players who sent one. */
  | ({ stage: 'write'; prompt: string; dir: Dir; done: string[]; players: number } & RoundCounter)
  /** Everyone votes for the answer they think is real. `voted` = ids of players who voted. */
  | ({ stage: 'vote'; prompt: string; dir: Dir; choices: string[]; voted: string[]; players: number } & RoundCounter)
  /** Answers uncovered one at a time: fakes that fooled someone, then the real one. `step` = index into `items`. */
  | ({ stage: 'reveal'; prompt: string; dir: Dir; items: RevealItem[]; step: number } & RoundCounter)
  /** Scoreboard between rounds: everyone, best first, with the points they just won. */
  | ({ stage: 'scores'; board: { id: string; name: string; score: number; gained: number }[] } & RoundCounter);

/** Why a fake answer was not taken. */
export type FakeProblem = 'TRUTH' | 'NOT_ALLOWED' | 'TOO_LONG' | 'WRONG_LANGUAGE';

/** Private view: only this phone sees it. */
export interface FactsPrivate {
  /** Which round this is about (1-based). */
  number: number;
  /** The fake answer this player sent, once taken. */
  fake?: string;
  /** The last fake answer was refused, and why. */
  problem?: FakeProblem;
  /** Answers (by index) this player can't vote for: their own. */
  own?: number[];
  /** The answer (index) this player voted for. */
  vote?: number;
  /** After the reveal. */
  result?: { foundTruth: boolean; fooled: number; gained: number };
}

/** What a phone sends: a fake answer, a vote, or (leader only) "next". */
export type FactsInput = { fake: string } | { vote: number } | { next: true };

/** Place on the scoreboard: equal scores share a place (1, 2, 2, 4). */
export const placeOf = (board: readonly { score: number }[], score: number) => 1 + board.filter((r) => r.score > score).length;
