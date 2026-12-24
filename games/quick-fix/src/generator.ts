// The generator: five fuses in the wrong places. This file makes the puzzle (a secret right order, and true clues
// with exactly one answer) and shares the clues and buttons out over the phones.
import { deal, shuffle, type Hand, type Rnd } from './hands.ts';

export const FUSES = ['star', 'moon', 'heart', 'drop', 'cloud'] as const;
export type Fuse = (typeof FUSES)[number];
/** The fuse in each place; index 0 is place 1. */
export type Order = readonly Fuse[];

/** A true sentence about the right order. Places are 0 to 4 (shown as 1 to 5). */
export type Clue =
  | { kind: 'at' | 'notAt'; a: Fuse; place: number }
  | { kind: 'next' | 'notNext' | 'before' | 'oneBetween'; a: Fuse; b: Fuse }
  | { kind: 'end' | 'notEnd'; a: Fuse };

const PLACES = FUSES.length;

function orders(rest: readonly Fuse[]): Fuse[][] {
  return rest.length === 0 ? [[]] : rest.flatMap((f) => orders(rest.filter((x) => x !== f)).map((o) => [f, ...o]));
}
/** Every possible order (120). */
export const ALL_ORDERS: readonly Order[] = orders(FUSES);

export function isTrue(clue: Clue, order: Order): boolean {
  const a = order.indexOf(clue.a);
  switch (clue.kind) {
    case 'at': return a === clue.place;
    case 'notAt': return a !== clue.place;
    case 'end': return a === 0 || a === PLACES - 1;
    case 'notEnd': return a > 0 && a < PLACES - 1;
    case 'next': return Math.abs(a - order.indexOf(clue.b)) === 1;
    case 'notNext': return Math.abs(a - order.indexOf(clue.b)) !== 1;
    case 'oneBetween': return Math.abs(a - order.indexOf(clue.b)) === 2;
    case 'before': return a < order.indexOf(clue.b);
  }
}

/** Which orders fit all these clues. */
export const answers = (clues: readonly Clue[]): Order[] => ALL_ORDERS.filter((o) => clues.every((c) => isTrue(c, o)));

/** Every true clue of the kinds a level uses. */
function trueClues(answer: Order, level: number): Clue[] {
  const out: Clue[] = [];
  for (const a of FUSES) {
    out.push({ kind: 'end', a });
    if (level > 0) {
      out.push({ kind: 'notEnd', a });
      for (let place = 0; place < PLACES; place++) out.push({ kind: 'notAt', a, place });
    }
    for (const b of FUSES) {
      if (a === b) continue;
      out.push({ kind: 'before', a, b });
      if (FUSES.indexOf(a) > FUSES.indexOf(b)) continue; // "next to" reads the same both ways
      out.push({ kind: 'next', a, b }, { kind: 'oneBetween', a, b });
      if (level > 0) out.push({ kind: 'notNext', a, b });
    }
  }
  return out.filter((c) => isTrue(c, answer));
}

/** How many machines give one place away, and how many "not" clues they may use, by level (0 easy, 1, 2 hard). */
const PLACE_CLUES = [1, 1, 0];
const NOT_CLUES = [0, 2, 9];
const isNot = (c: Clue) => c.kind.startsWith('not');
export const FEWEST_CLUES = 4;
export const MOST_CLUES = 7;

export interface Generator {
  /** The right order (never sent to a screen while playing). */
  answer: Order;
  /** How the fuses sit at the start: at least three in the wrong place. */
  start: Order;
  clues: Clue[];
}

/** A new generator for this many players: more players, more clues, so everyone has something. */
export function makeGenerator(level: number, players: number, rnd: Rnd): Generator {
  const lvl = Math.max(0, Math.min(2, level));
  const wanted = Math.max(FEWEST_CLUES, Math.min(MOST_CLUES, players));
  const answer = shuffle(FUSES, rnd);
  const wrong = ALL_ORDERS.filter((o) => o.filter((f, i) => f !== answer[i]).length >= 3);
  const start = wrong[Math.min(wrong.length - 1, Math.floor(rnd() * wrong.length))]!;
  const pool = shuffle(trueClues(answer, lvl), rnd);

  const clues: Clue[] = [];
  if (PLACE_CLUES[lvl]) {
    const place = Math.min(PLACES - 1, Math.floor(rnd() * PLACES));
    clues.push({ kind: 'at', a: answer[place]!, place });
  }
  const allowed = (c: Clue) => !clues.includes(c) && (!isNot(c) || clues.filter(isNot).length < NOT_CLUES[lvl]!);
  // Each next clue leaves the fewest answers, with ties in random order. Not greedy on the first one, for variety.
  let left = answers(clues);
  while (left.length > 1 || clues.length < wanted) {
    const tries = pool.filter(allowed).slice(0, clues.length < 2 ? 3 : undefined);
    const scored = tries.map((c) => ({ c, n: left.filter((o) => isTrue(c, o)).length }));
    // Enough clues already: fill up with any true clue. Otherwise the most useful one.
    const best = left.length === 1 ? scored[0]! : scored.reduce((x, y) => (y.n < x.n ? y : x));
    clues.push(best.c);
    left = left.filter((o) => isTrue(best.c, o));
  }
  return { answer, start, clues: shuffle(clues, rnd) };
}

const aboutMine = (h: Hand) => h.clues.filter((c) => h.fuses.includes(c.a) || ('b' in c && h.fuses.includes(c.b))).length;

/**
 * Nobody can work out the answer from their own clues; players know as little as possible about their own fuses; and
 * somebody new has the Start button (`hadLever` = who had it last time).
 */
export const dealGenerator = (clues: readonly Clue[], ids: readonly string[], rnd: Rnd, hadLever = '') =>
  deal(clues, [...FUSES.map((fuse) => ({ fuse })), { lever: true as const }], ids, rnd, (h, id) =>
    aboutMine(h) + (answers(h.clues as Clue[]).length === 1 ? 100 : 0) + (h.lever && id === hadLever ? 20 : 0));
