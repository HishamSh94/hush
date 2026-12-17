// What Who is the Imposter?'s rules send to the TV and the phones, and what phones send back.

/** 'none': the Imposter gets no word (and knows it). 'close': a similar word (and doesn't know). */
export type ImposterMode = 'none' | 'close';
export type Dir = 'ltr' | 'rtl';

export const INTRO_SECONDS = 20;
/** Everyone looks at their word (secretly). */
export const WORD_SECONDS = 10;
/** Each hint. */
export const HINT_SECONDS = 30;
export const VOTE_SECONDS = 45;
/** The caught Imposter's last chance: guess the word. */
export const GUESS_SECONDS = 20;
export const REVEAL_SECONDS = 20;
/** Longest hint (visible characters). */
export const HINT_MAX = 20;

export const POINTS = {
  /** Each player who voted for the Imposter. */
  rightVote: 100,
  /** The Imposter, not caught. */
  escaped: 300,
  /** The Imposter, caught, but guessed the word. */
  guessed: 200,
} as const;

export interface Hint {
  id: string;
  name: string;
  /** null: no hint (time ran out, or not here). */
  text: string | null;
}

export interface VoteRow {
  id: string;
  name: string;
  votes: number;
  voters: string[];
}

export type ImposterView =
  | { stage: 'intro'; total: number; mode: ImposterMode }
  | { stage: 'word'; round: number; total: number; category: string; dir: Dir; first: string }
  | {
      stage: 'hint';
      round: number;
      total: number;
      category: string;
      dir: Dir;
      hints: Hint[];
      /** Whose turn it is to give a hint. */
      turn: string;
      turnName: string;
    }
  | { stage: 'vote'; round: number; total: number; category: string; dir: Dir; hints: Hint[]; voted: string[] }
  | { stage: 'guess'; round: number; total: number; category: string; dir: Dir; hints: Hint[]; imposter: string; imposterName: string; votes: VoteRow[] }
  | {
      stage: 'reveal';
      round: number;
      total: number;
      category: string;
      dir: Dir;
      mode: ImposterMode;
      word: string;
      close: string;
      imposter: string;
      imposterName: string;
      votes: VoteRow[];
      /** The Imposter got the most votes (alone at the top). */
      caught: boolean;
      /** With "No word" and caught: the Imposter's guess, and if it was right. */
      guess: string | null;
      guessRight: boolean;
      /** The Imposter left the room during the round: no points. */
      left: boolean;
      points: { id: string; name: string; points: number }[];
      last: boolean;
    };

export type HintProblem = 'TOO_LONG' | 'NOT_ALLOWED' | 'SAYS_WORD' | 'EMPTY';

export type ImposterPrivate =
  | {
      stage: 'play';
      round: number;
      /** Your secret word (the Imposter with "A similar word" gets the close word, and doesn't know). null: no word. */
      word: string | null;
      /** True only when you know you are the Imposter ("No word"). */
      imposter: boolean;
      category: string;
      dir: Dir;
      /** Your turn to give a hint. */
      myTurn: boolean;
      problem: HintProblem | null;
      /** Voting: who you can vote for, and your vote. */
      vote: { choices: { id: string; name: string }[]; mine: string | null } | null;
      /** Caught Imposter ("No word"): pick the word. */
      guess: string[] | null;
    }
  | { stage: 'wait' };

export type ImposterInput = { hint: string; round: number } | { vote: string; round: number } | { guess: string; round: number } | { next: true };
