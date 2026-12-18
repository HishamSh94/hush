// Tap Rush: what the rules show to the screens, and the scoring.
// Every round is a surprise reflex challenge. Watch the TV, tap your phone.
import type { Tone } from '@hush/theme';

export type Challenge =
  /** Tap the instant GO appears. Early = out. */
  | 'go'
  /** Like GO, but fake words flash first ("NO!", "GO?"…). Tapping a fake = out. */
  | 'traps'
  /** The TV flashes colours: tap only on your own colour. */
  | 'colour'
  /** Most taps in 5 seconds. */
  | 'race'
  /** Tap exactly N times, no counter on the phone. */
  | 'count';

export const CHALLENGES: readonly Challenge[] = ['go', 'traps', 'colour', 'race', 'count'];

/** What the TV and phones call each challenge, and its one-line rule. */
export const CHALLENGE_INFO: Record<Challenge, { name: string; rule: string }> = {
  go: { name: 'GO!', rule: 'Tap the moment GO appears. Too early and you are out!' },
  traps: { name: 'Traps', rule: 'Tap only on GO! Fake words will try to trick you.' },
  colour: { name: 'Your colour', rule: 'Tap only when the TV flashes YOUR colour.' },
  race: { name: 'Tap race', rule: 'Tap as fast as you can until time runs out!' },
  count: { name: 'Exactly', rule: 'Tap exactly the number shown. No more, no less!' },
};

// ---------- Timing (seconds) ----------
/** How-to-play before the first round (the leader can skip). */
export const INTRO_SECONDS = 20;
/** "Next challenge: …" before each round. */
export const ANNOUNCE_SECONDS = 4;
/** Round results (the leader can skip). */
export const RESULT_SECONDS = 6;
/** GO / Traps: time to tap after GO. */
export const GO_SECONDS = 3;
/** Tap race length. */
export const RACE_SECONDS = 5;
/** Exactly N: time to do the taps. */
export const COUNT_SECONDS = 8;
/** Your colour: how many flashes, and how long each stays up. */
export const FLASHES = 14;
export const FLASH_MIN_SECONDS = 0.7;
export const FLASH_MAX_SECONDS = 1.2;
/** A tap this soon after a flash changed still counts for the previous one (the TV and network lag a little). */
export const FLASH_GRACE_MS = 200;
/** Race: taps closer together than this are ignored (stops auto-clickers; no human taps 20 times a second). */
export const MIN_TAP_GAP_MS = 50;

// ---------- Points ----------
/** GO, Traps and the tap race: points by place. Everyone else who took part: 100. */
export const PLACE_POINTS = [500, 350, 250, 150];
export const TOOK_PART_POINTS = 100;
/** Your colour: per right tap, and the cost of a wrong one (a round never goes below 0). */
export const COLOUR_HIT = 100;
export const COLOUR_MISS = -50;
/** Exactly N: spot on, or one off. */
export const COUNT_EXACT = 400;
export const COUNT_CLOSE = 150;

export function placePoints(place: number): number {
  return PLACE_POINTS[place - 1] ?? TOOK_PART_POINTS;
}

/** Fake words for the Traps challenge (all look or sound a bit like GO). */
export const TRAP_WORDS = ['NO!', 'GO?', 'SO!', 'GOAL', 'GOLD', 'NOW?', 'OH!', 'G0!', 'WAIT', 'GOOD'];

/** Arabic rooms (owner decision 2026-12-18): the signal is انطلق! and the fakes look close to it. */
export const GO_WORD_AR = 'انطلق!';
export const TRAP_WORDS_AR = ['انطلق؟', 'انزلق!', 'انطق!', 'انتظر!', 'انتبه!', 'انقلب!', 'اطلق!', 'انطلاق', 'قف!', 'لا!'];

/** The GO signal and the fake words for the room's language. */
export function signalWords(ar: boolean): { go: string; traps: readonly string[] } {
  return ar ? { go: GO_WORD_AR, traps: TRAP_WORDS_AR } : { go: 'GO!', traps: TRAP_WORDS };
}

export interface Counter {
  round: number;
  total: number;
  challenge: Challenge;
}

/** One line of a round's results, best first. */
export interface ResultRow {
  id: string;
  name: string;
  /** e.g. "0.31 s", "38 taps", "7 taps", "Out: too early", "5 right, 1 wrong" */
  detail: string;
  points: number;
  place: number;
}

/** Shared view: the TV and every phone see this. */
export type TapRushView =
  | { stage: 'intro'; total: number }
  /** "Next challenge: …" (`target` = the number to hit in Exactly). */
  | ({ stage: 'announce'; target?: number } & Counter)
  /** GO / Traps: `signal` = '' while waiting, a fake word, or 'GO!'. `out` = names who tapped too early. */
  | ({ stage: 'play'; challenge: 'go' | 'traps'; signal: string; out: string[]; tapped: number; players: number } & Counter)
  /** Your colour: the colour on screen now (null between rounds). */
  | ({ stage: 'play'; challenge: 'colour'; flash: Tone; flashNo: number } & Counter)
  /** Tap race: everyone's taps so far. */
  | ({ stage: 'play'; challenge: 'race'; taps: { id: string; name: string; count: number }[] } & Counter)
  /** Exactly N: the number to hit (counts stay secret until the results). */
  | ({ stage: 'play'; challenge: 'count'; target: number } & Counter)
  | ({ stage: 'result'; rows: ResultRow[]; target?: number } & Counter);

/** Private view: only this phone. */
export interface TapRushPrivate {
  round: number;
  /** Your colour (Your colour challenge). */
  colour: Tone;
  /** GO / Traps: tapped too early or on a fake word. */
  out: boolean;
  /** GO / Traps: already tapped after GO. */
  done: boolean;
}

/** What a phone sends: one tap, for this round (old rounds' taps are ignored). */
export interface TapRushInput {
  tap?: number;
  next?: true;
}
