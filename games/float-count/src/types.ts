// Float Count: what the rules show to the screens, the pace and the scoring.
// Ten kinds of objects float up the TV. Each player owns one kind and taps once for each one that goes by.

export const KINDS = ['balloon', 'rocket', 'butterfly', 'fish', 'umbrella', 'star', 'duck', 'icecream', 'ghost', 'cactus'] as const;
export type Kind = (typeof KINDS)[number];

// ---------- Pace ----------
/** "This one is yours" before each round. */
export const READY_SECONDS = 7;
/** Time between two launches, and from the bottom to the top of the TV: first launch -> last launch. */
export const GAP_MS = { slow: 1900, fast: 600 };
export const RISE_MS = { slow: 3600, fast: 1500 };
/** How often two objects start together. */
export const PAIR_CHANCE = 0.25;
/** After the last object left the TV: time for the last taps. */
export const LAST_TAPS_MS = 1500;
/** Round results (the leader can skip). */
export const RESULT_SECONDS = 15;
/** Taps closer together than this are one tap that bounced. */
export const MIN_TAP_GAP_MS = 60;

// ---------- How many ----------
/** Each player's object comes this many times (nobody is told). */
export const OWN_MIN = 5;
export const OWN_MAX = 9;
/** Objects nobody owns fill a round up to this many (and at least a few, to keep eyes open). */
export const ROUND_OBJECTS = 45;
export const MIN_STRANGERS = 6;

/** Points by how far off the count is: perfect, 1 off, 2 off, 3 off. */
export const POINTS = [500, 300, 200, 100];
export const pointsFor = (counted: number, real: number) => POINTS[Math.abs(counted - real)] ?? 0;

/** A value between slow and fast; `progress` 0..1. Speeds up evenly to the ear and eye (a ratio, not a step). */
export const paced = ({ slow, fast }: { slow: number; fast: number }, progress: number) => Math.round(slow * (fast / slow) ** progress);

export type Level = 1 | 2 | 3;

/** An object on its way up. */
export interface Flyer {
  id: number;
  kind: Kind;
  /** Where along the bottom, in % of the width. */
  x: number;
  /** How long the way up takes, and how much of it is over already (for a TV that was just reloaded). */
  ms: number;
  age: number;
}

export interface ResultRow {
  id: string;
  name: string;
  kind: Kind;
  counted: number;
  real: number;
  points: number;
  place: number;
}

interface Counter {
  round: number;
  total: number;
  /** Whose object is what (player id -> kind). */
  owners: Record<string, Kind>;
}

/** Shared view: the TV and every phone see this. How many there are stays secret until the results. */
export type FloatCountView =
  | { stage: 'intro'; total: number }
  | ({ stage: 'ready' } & Counter)
  | ({ stage: 'fly'; level: Level; flyers: Flyer[] } & Counter)
  /** `flew`: all objects together. */
  | ({ stage: 'result'; rows: ResultRow[]; flew: number } & Counter);

/** Private view: this phone's taps so far (also after it reconnects). */
export interface FloatCountPrivate {
  round: number;
  taps: number;
}

/** What a phone sends: one tap for this round, or the leader's "next". */
export interface FloatCountInput {
  tap?: number;
  next?: true;
}
