// Quick Fix: what the rules show to the screens, and the numbers of the game.
import type { Fuse } from './generator.ts';
import type { Hand } from './hands.ts';
import type { Colour, Shape } from './lights.ts';

/** One clock for the whole party; longer with more than 4 players: more people to listen to. */
export const PARTY_SECONDS = 360;
export const partySeconds = (players: number) => PARTY_SECONDS + 45 * Math.max(0, players - 4);
export type MachineKind = 'generator' | 'lights';
/** The machines of a party, in order, each kind harder the second time (the sound system comes later). */
export const PARTY: readonly { kind: MachineKind; level: number }[] = [
  { kind: 'generator', level: 0 },
  { kind: 'lights', level: 0 },
  { kind: 'generator', level: 1 },
  { kind: 'lights', level: 1 },
];
/** Starting the generator with the wrong order, or pressing a wrong light button. */
export const WRONG_SECONDS = 15;
export const FIXED_SECONDS = 5;
/** The last screen, before the results (the leader can go on earlier). */
export const END_SECONDS = 20;
/** A phone offline this long: its clues and buttons go to the others. */
export const OFFLINE_MS = 10_000;
/** The light that has just come on, tapped again this soon, is a double tap and not a mistake. */
export const DOUBLE_TAP_MS = 1000;

/** Stars for the seconds left on the clock: more than a third of it, more than a sixth, or less. */
export const starsFor = (left: number, total = PARTY_SECONDS): 1 | 2 | 3 => (left > total / 3 ? 3 : left > total / 6 ? 2 : 1);

/** 102 -> "1:42" */
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** What just happened, for the line under the machine. `no` counts up, so the same news twice is still news. */
export type News = { no: number; by: string } & (
  | { kind: 'swap'; a: Fuse; b: Fuse }
  | { kind: 'lit'; bulb: number }
  | { kind: 'wrong' }
);

/** The machine on the TV. Never its answer. */
export type MachineFace =
  | { kind: 'generator'; order: readonly Fuse[] }
  /** `lit`: the buttons pressed so far; done when there are as many as shapes. `noClue`: one shape has no clue. */
  | { kind: 'lights'; row: readonly Shape[]; lit: readonly Colour[]; noClue: boolean };

interface At {
  /** 1, 2, 3… */
  machine: number;
  machines: number;
  face: MachineFace;
}

/** Shared view: the TV and every phone see this. Never the answer while playing. `won` is for the results screen. */
export type QuickFixView =
  | { stage: 'intro'; seconds: number }
  | ({ stage: 'play'; news: News | null } & At)
  /** Fixed, and there is another one. The clock stands still. */
  | ({ stage: 'fixed'; left: number } & At)
  | { stage: 'won'; won: true; left: number; stars: 1 | 2 | 3; best: number; newBest: boolean }
  /** `face` shows how it should have been. */
  | ({ stage: 'lost'; won: false } & At)
  /** Everybody else left. */
  | { stage: 'alone'; won: false };

export interface QuickFixPrivate extends Hand {
  machine: number;
}

/** `machine` = the one on the phone when it was tapped, so a late tap does nothing to the next machine. */
export type QuickFixInput =
  | { fuse: Fuse; to: number; machine: number }
  | { pull: number }
  | { press: Colour; machine: number }
  | { next: true };
