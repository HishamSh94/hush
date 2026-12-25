// What Goal Rush's rules send to the TV and the phones, and what phones send back.
import type { Tone } from '@hush/theme';

/**
 * 1 player: against the computer; 2: one against one; 3 or 4: two against two (the computer fills in), or
 * everyone for themselves ('solo': then every player is a team of one, and `team` counts 0, 1, 2, 3).
 */
export type Mode = '1v1' | '2v2' | 'solo';

/** "3, 2, 1" before the ball comes out, at the start and after the last ball went in. */
export const SERVE_SECONDS = 2.5;
/** The winners' screen, before the platform's results. */
export const OVER_SECONDS = 6;
/** Two against two, or everyone for themselves: the first to score this many goals wins (no lives, every goal stays open). */
export const GOALS_TO_WIN = 5;
/** Ticks per second on the server. */
export const TICKS = 30;
/** A second ball comes in this often (seconds of play) while only one is in play. */
export const SECOND_BALL_EVERY = 30;

export interface GoalView {
  id: string;
  name: string;
  arm: number;
  team: number;
  tone: Tone;
  cpu: boolean;
  /** Lives left (one against one only; 0 in a race). */
  lives: number;
  out: boolean;
  /** The paddle's position along the goal (rounded). */
  pos: number;
  /** Counts up with every Shoot (the TV flashes the paddle). */
  shots: number;
}

export interface BallView {
  id: number;
  x: number;
  y: number;
  /** Speed (squares per second), so the TV can move the ball smoothly between updates. */
  vx: number;
  vy: number;
  /** The arm that touched it last: the ball wears that player's colour (-1: nobody yet, white). */
  by: number;
}

/** The goals each team (or player, in solo) scored, and how many win. Null when playing with lives. */
export type Race = { to: number; score: number[] } | null;

/** The last goal scored, for the TV's GOAL! banner. */
export interface GoalEvent {
  /** Counts up with every goal. */
  n: number;
  /** The goal it went into. */
  arm: number;
  /** Who scored it: the arm that touched the ball last (-1: nobody, or their own goal). */
  by: number;
}

export type GoalRushView =
  | { stage: 'intro'; mode: Mode; lives: number; race: Race; goals: GoalView[] }
  | {
      stage: 'play';
      mode: Mode;
      lives: number;
      race: Race;
      goals: GoalView[];
      balls: BallView[];
      /** Game clock (ms) of this update. */
      t: number;
      /** > 0: the ball comes out at this game time (the TV counts down). */
      serveAt: number;
      /** Paddle hits so far (the TV plays a tick on each). */
      hits: number;
      goal: GoalEvent | null;
    }
  | { stage: 'over'; mode: Mode; lives: number; race: Race; goals: GoalView[]; winner: number; goal: GoalEvent | null; /** Two against two only (the results show teams). */ teams?: { id: string; members: { id: string }[]; score: number }[] };

export interface GoalRushPrivate {
  arm: number;
  /** Which buttons: ◀ ▶ (top and bottom goals) or ▲ ▼ (left and right goals). */
  axis: 'x' | 'y';
  tone: Tone;
  team: number;
  lives: number;
  out: boolean;
  /** Counts up when your paddle touches the ball (the phone buzzes). */
  touches: number;
  /** Counts up when a goal goes in against you (a long buzz). */
  conceded: number;
}

export type GoalRushInput = { move: -1 | 0 | 1 } | { shoot: true } | { next: true };

export const TEAM_NAMES = ['Team 1', 'Team 2'] as const;
export const TEAM_NAMES_AR = ['الفريق 1', 'الفريق 2'] as const;
