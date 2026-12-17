// What the Quick Quiz rules show to the screens, and what phones send.

/** Default number of questions; the leader can pick 10, 15 or 20. */
export const QUESTIONS_PER_GAME = 10;
/** Seconds: title card, reading the question, answering, showing the right answer. */
/** How-to-play before the first question (the leader can skip it). */
export const INTRO_SECONDS = 20;
export const READ_SECONDS = 4;
export const ANSWER_SECONDS = 20;
export const REVEAL_SECONDS = 3;
/**
 * The scoreboard stays until the leader taps "Next question".
 * If they don't (phone asleep…), the game moves on by itself after this long.
 */
export const SCORES_MAX_SECONDS = 30;
/** A right answer is worth 500 points, plus up to 500 more for answering fast. */
export const BASE_POINTS = 500;
export const SPEED_POINTS = 500;

/** Reading direction of the questions (from the language the leader picked). */
export type Dir = 'ltr' | 'rtl';

interface QuestionCounter {
  /** 1-based question number, and how many questions this game has. */
  number: number;
  total: number;
}

/** Shared view: the TV and every phone see this. */
export type QuizView =
  /** Title card: the category in the chosen language. */
  | { stage: 'intro'; title: string; dir: Dir; total: number; level: 'easy' | 'hard' }
  /** The question alone, so everyone can read it before the answers appear. */
  | ({ stage: 'read'; question: string; dir: Dir } & QuestionCounter)
  /** Answers are open. `answered` of `players` have answered. */
  | ({ stage: 'answer'; question: string; answers: string[]; dir: Dir; answered: number; players: number } & QuestionCounter)
  /** The right answer, and how many picked each answer. */
  | ({ stage: 'reveal'; question: string; answers: string[]; dir: Dir; correct: number; counts: number[] } & QuestionCounter)
  /** Scoreboard between questions: everyone, best first, with the points they just won. */
  | ({ stage: 'scores'; board: { id: string; name: string; score: number; gained: number }[] } & QuestionCounter);

/** Place on the scoreboard: equal scores share a place (1, 2, 2, 4). */
export const placeOf = (board: readonly { score: number }[], score: number) => 1 + board.filter((r) => r.score > score).length;

/** Private view: only this phone sees it. */
export interface QuizPrivate {
  /** Which question this is about (1-based). */
  number: number;
  /** The answer this player picked (0–3), or null. */
  choice: number | null;
  /** Filled in when the answer is revealed. */
  correct?: boolean;
  gained?: number;
}

/** What a phone sends: an answer, or (leader only) "next". */
export type QuizInput = { choice: number } | { next: true };
