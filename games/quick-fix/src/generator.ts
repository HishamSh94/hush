// The generator: five fuses in the wrong places. This file makes the puzzle (a secret right order, and true clues
// with exactly one answer) and shares the clues and buttons out over the phones.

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
type Rnd = () => number;

function shuffle<T>(list: readonly T[], rnd: Rnd): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rnd() * (i + 1)));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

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

/** What one phone holds. */
export interface Hand {
  clues: Clue[];
  fuses: Fuse[];
  /** The Start lever. */
  lever: boolean;
}
export const emptyHand = (): Hand => ({ clues: [], fuses: [], lever: false });

const aboutMine = (hand: Hand) => hand.clues.filter((c) => hand.fuses.includes(c.a) || ('b' in c && hand.fuses.includes(c.b))).length;

/**
 * Shares the clues, fuses and lever out evenly. Everyone gets something, and nobody can work out the answer from
 * their own clues. Of several tries, the one where players know least about their own fuses, and somebody new has
 * the lever (`hadLever` = who had it on the machine before).
 */
export function deal(clues: readonly Clue[], ids: readonly string[], rnd: Rnd, hadLever = ''): Map<string, Hand> {
  let best: Map<string, Hand> | null = null;
  let bestScore = Infinity;
  for (let i = 0; i < 24; i++) {
    const order = shuffle(ids, rnd);
    const hands = new Map(order.map((id) => [id, emptyHand()]));
    const cards = shuffle(clues, rnd);
    const buttons = shuffle<Fuse | 'lever'>([...FUSES, 'lever'], rnd);
    cards.forEach((c, k) => hands.get(order[k % order.length]!)!.clues.push(c));
    // The buttons start after the last clue, so with many players nobody is left with nothing.
    buttons.forEach((b, k) => {
      const hand = hands.get(order[(cards.length + k) % order.length]!)!;
      if (b === 'lever') hand.lever = true;
      else hand.fuses.push(b);
    });
    const all = [...hands.values()];
    const score = all.reduce((sum, h) => sum + aboutMine(h) + (answers(h.clues).length === 1 ? 100 : 0), hands.get(hadLever)?.lever ? 20 : 0);
    if (score < bestScore) {
      best = hands;
      bestScore = score;
    }
  }
  return best!;
}

const size = (h: Hand) => h.clues.length + h.fuses.length + (h.lever ? 1 : 0);

/** A phone is gone: its clues and buttons go one by one to whoever holds the least. */
export function handOver(hands: Map<string, Hand>, from: string, to: readonly string[]): void {
  const old = hands.get(from);
  const others = to.filter((id) => id !== from);
  if (!old || size(old) === 0 || others.length === 0) return;
  for (const id of others) if (!hands.has(id)) hands.set(id, emptyHand());
  const least = () => others.map((id) => hands.get(id)!).reduce((x, y) => (size(y) < size(x) ? y : x));
  for (const c of old.clues) least().clues.push(c);
  for (const f of old.fuses) least().fuses.push(f);
  if (old.lever) least().lever = true;
  hands.set(from, emptyHand());
}
