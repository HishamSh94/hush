// Don't Blink: what the rules show to the screens, the pace and the scoring.
// Twelve kinds of objects jump up on the TV and drop back. Each player owns one kind and taps once for each one of theirs.

export const KINDS = ['balloon', 'rocket', 'butterfly', 'fish', 'umbrella', 'star', 'duck', 'icecream', 'ghost', 'cactus', 'car', 'crown'] as const;
export type Kind = (typeof KINDS)[number];

/** 1 = warm-up, 2 = tricks, 3 = chaos (with a switch). A game of one round plays 2. */
export type Mode = 1 | 2 | 3;

// ---------- Pace ----------
/** "This one is yours" before each round, and the new object in the middle of the last round. */
export const READY_SECONDS = 9;
export const SWITCH_SECONDS = 6;
/** Time between two groups, and a full jump (up and back down): first group -> last group. */
export const GAP_MS = { slow: 2200, fast: 1150 };
export const JUMP_MS = { slow: 3300, fast: 2000 };
/** The last round is quicker still. */
export const CHAOS_SPEED = 0.9;
/** A jump never takes less, however low it is: everyone must have a chance to see it. */
export const SHORTEST_JUMP_MS = 1100;
/** How many come up together, in the first, second and last third of a round: [fewest, most]. */
export const TOGETHER: Record<Mode, [number, number][]> = {
  1: [[1, 2], [3, 3], [3, 4]],
  2: [[2, 3], [3, 4], [4, 4]],
  3: [[2, 4], [3, 4], [4, 4]],
};
/** After the last object left the TV: time for the last taps. */
export const LAST_TAPS_MS = 1500;
/** A surprise: its name fills the empty TV for this long, then it lasts this many groups. */
export const SURPRISE_BEAT_MS = 1400;
export const SURPRISE_GROUPS = 3;
export const SURPRISES_IN: Record<Mode, number> = { 1: 2, 2: 3, 3: 4 };
/** "All at once": this many together, twice. One per place on the TV. */
export const BURST = 7;
/** The results count up one by one, together with the whole room. */
export const COUNT_STEP_MS = 450;
export const COUNT_DONE_MS = 2000;
/** Round results (the leader can skip). */
export const RESULT_SECONDS = 15;
/** Taps closer together than this are one tap that bounced. */
export const MIN_TAP_GAP_MS = 60;

// ---------- How many ----------
/** Each player's object comes this many times (nobody is told). With a switch: this many in each half. */
export const OWN = { min: 5, max: 9 };
export const OWN_HALF = { min: 3, max: 5 };
/** Objects nobody owns fill a round up to this many (and at least a few, to keep eyes open). */
export const ROUND_OBJECTS = 48;
export const MIN_STRANGERS = 6;

/** Points by how far off the count is: perfect, 1 off, 2 off, 3 off. */
export const POINTS = [500, 300, 200, 100];
export const pointsFor = (counted: number, real: number) => POINTS[Math.abs(counted - real)] ?? 0;

/** A value between slow and fast; `progress` 0..1. Speeds up evenly to the ear and eye (a ratio, not a step). */
export const paced = ({ slow, fast }: { slow: number; fast: number }, progress: number) => Math.round(slow * (fast / slow) ** progress);

export type Level = 1 | 2 | 3;

/** dark = only shapes; clouds = seen only at the top; upside = they drop from the top; tiny; burst = all at once. */
export const SURPRISES = ['dark', 'clouds', 'upside', 'tiny', 'burst'] as const;
export type Surprise = (typeof SURPRISES)[number];

/** How one object looks and moves. */
export interface Look {
  kind: Kind;
  /** How high it jumps, in % of the TV's height. */
  up: number;
  /** fake = crossed out, counts 0; gold = counts 2. */
  mark?: 'fake' | 'gold';
  /** spin = turns around; twice = drops halfway and jumps again (still one). */
  move?: 'spin' | 'twice';
  drop?: true;
  tiny?: true;
}

export const worth = (look: Pick<Look, 'mark'>) => (look.mark === 'fake' ? 0 : look.mark === 'gold' ? 2 : 1);

/** An object in the air. */
export interface Flyer extends Look {
  id: number;
  /** Where along the bottom, in % of the width. */
  x: number;
  /** How long the whole jump takes, and how much of it is over already (for a TV that was just reloaded). */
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

/** While the room counts up: the right number stays secret until the count reaches it. */
export interface CountRow {
  id: string;
  name: string;
  kind: Kind;
  counted: number;
  real: number | null;
}

interface Counter {
  round: number;
  total: number;
  mode: Mode;
  /** Whose object is what (player id -> kind). */
  owners: Record<string, Kind>;
}

/** Shared view: the TV and every phone see this. How many there are stays secret until the results. */
export type FloatCountView =
  | { stage: 'intro'; total: number }
  | ({ stage: 'ready' } & Counter)
  /** Everyone has a new object now, and keeps counting. */
  | ({ stage: 'switch' } & Counter)
  /** A surprise with no flyers yet = its name fills the TV. */
  | ({ stage: 'fly'; level: Level; surprise: Surprise | null; flyers: Flyer[] } & Counter)
  | ({ stage: 'count'; step: number; rows: CountRow[] } & Counter)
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
