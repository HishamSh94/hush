// Stopwatch Challenge: what the rules show to the screens, and the scoring.
// Times are in centiseconds (hundredths of a second): 735 = 7.35 s.

/** How-to-play screen before the first round (the leader can skip it). */
export const INTRO_SECONDS = 20;
/** A stopwatch running this long is stopped for you: 25.00 s and 0 points. */
export const LIMIT_CS = 2500;
/** The longest a round can last: time to tap START, plus the 25 seconds, plus a little slack. */
export const ROUND_SECONDS = 45;
/** The results of a round stay up this long (the leader can skip). */
export const REVEAL_SECONDS = 12;
/** Target times: 1.00 to 10.00 seconds, and in one round of every 5 a long one, 10.01 to 15.00. */
export const MIN_TARGET_CS = 100;
export const SHORT_MAX_CS = 1000;
export const MAX_TARGET_CS = 1500;
export const LONG_EVERY = 5;
/** Exactly right, to the hundredth. */
export const PERFECT_POINTS = 1500;
/** Closest possible without being exact; minus 4 points per hundredth off (40 per 0.1 s). */
export const MAX_POINTS = 1000;
export const POINTS_PER_CS = 4;

/** Points for one round. `offCs` = how far from the target, in hundredths. */
export function pointsFor(offCs: number, timedOut: boolean): number {
  if (timedOut) return 0;
  const off = Math.abs(offCs);
  if (off === 0) return PERFECT_POINTS;
  return Math.max(0, MAX_POINTS - off * POINTS_PER_CS);
}

/** 735 -> "7.35" */
export function seconds(cs: number): string {
  return (cs / 100).toFixed(2);
}

export type WatchState = 'waiting' | 'running' | 'stopped';

/**
 * What the TV shows for a player during a round. Never whether they stopped: that would be a clue
 * about the target time for everyone still counting.
 */
export type TvState = 'waiting' | 'counting';

export interface RoundResult {
  id: string;
  name: string;
  /** The time they stopped at (2500 = stopped for them at 25 s, or never started). */
  cs: number;
  /** Stopped time minus target: negative = too early, positive = too late. */
  offCs: number;
  points: number;
  perfect: boolean;
  /** Ran past 25 s, or never tapped START. */
  timedOut: boolean;
  /** Never tapped START. */
  missed: boolean;
}

export interface Counter {
  round: number;
  total: number;
}

/** Shared view: the TV and every phone see this. */
export type StopwatchView =
  | { stage: 'intro'; total: number }
  /** A round: the target time and who has started (never who stopped, never their times). */
  | ({ stage: 'play'; target: number; players: { id: string; name: string; state: TvState }[] } & Counter)
  /** The results, closest first. `perfect` = names of players who hit it exactly. */
  | ({ stage: 'reveal'; target: number; results: RoundResult[]; perfect: string[] } & Counter);

/** Private view: this phone's stopwatch (so a reloaded phone shows the right button). */
export interface StopwatchPrivate {
  round: number;
  state: WatchState;
}

/**
 * What a phone sends. The phone measures its own time between START and STOP (no network delay);
 * `ms` may be left out if the phone lost its start time (e.g. it reloaded): then the server's clock is used.
 */
export type StopwatchInput = { start: number } | { stop: number; ms?: number } | { next: true };
