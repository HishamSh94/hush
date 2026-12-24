// Quick Fix: what the rules show to the screens, and the numbers of the game.
import type { Fuse, Hand } from './generator.ts';

/** One clock for the whole party. */
export const PARTY_SECONDS = 360;
/** Three generators, each harder than the one before (the other machines come later). */
export const MACHINES = 3;
/** Pulling the lever with the fuses in the wrong order. */
export const WRONG_SECONDS = 15;
export const FIXED_SECONDS = 5;
/** The last screen, before the results (the leader can go on earlier). */
export const END_SECONDS = 20;
/** A phone offline this long: its clues and buttons go to the others. */
export const OFFLINE_MS = 10_000;

/** Stars for the seconds left on the clock. */
export const starsFor = (left: number): 1 | 2 | 3 => (left > 120 ? 3 : left > 60 ? 2 : 1);

/** 102 -> "1:42" */
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** What just happened, for the line under the machine. `no` counts up, so the same news twice is still news. */
export type News = { no: number; by: string } & ({ kind: 'swap'; a: Fuse; b: Fuse } | { kind: 'wrong' });

interface Machine {
  /** 1, 2, 3 */
  machine: number;
  machines: number;
  order: readonly Fuse[];
}

/** Shared view: the TV and every phone see this. Never the answer while playing. `won` is for the results screen. */
export type QuickFixView =
  | { stage: 'intro' }
  | ({ stage: 'play'; news: News | null } & Machine)
  /** Fixed, and there is another one. The clock stands still. */
  | ({ stage: 'fixed'; left: number } & Machine)
  | { stage: 'won'; won: true; left: number; stars: 1 | 2 | 3; best: number; newBest: boolean }
  | ({ stage: 'lost'; won: false; answer: readonly Fuse[] } & Machine)
  /** Everybody else left. */
  | { stage: 'alone'; won: false };

export interface QuickFixPrivate extends Hand {
  machine: number;
}

/** `machine` = the one on the phone when it was tapped, so a late tap does nothing to the next machine. */
export type QuickFixInput = { fuse: Fuse; to: number; machine: number } | { pull: number } | { next: true };
