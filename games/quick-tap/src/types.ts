// What the Quick Tap rules show to the screens.

export const ROUNDS = 3;
export const POINTS_PER_ROUND = 100;

/** Shared view: the TV and every phone see this. */
export type QuickTapView =
  /** Waiting for GO. `early` = names of players who tapped too early this round. */
  | { stage: 'ready'; round: number; rounds: number; early: string[] }
  /** GO! First tap wins. */
  | { stage: 'go'; round: number; rounds: number; early: string[] }
  /** Round over. winnerId '' = nobody tapped in time. */
  | { stage: 'result'; round: number; rounds: number; winnerId: string; winnerName: string; reactionMs: number };

/** Private view: only this phone sees it. */
export interface QuickTapPrivate {
  /** Tapped before GO this round: locked out until the next round. */
  falseStart: boolean;
}

/** What a phone sends. */
export interface QuickTapInput {
  tap: true;
}
