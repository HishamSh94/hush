// Who holds what: every machine's clues and buttons are shared out over the phones, and move on when a phone is gone.
import type { Clue, Fuse } from './generator.ts';
import type { Colour, LightClue } from './lights.ts';

export type Rnd = () => number;
export type AnyClue = Clue | LightClue;
/** One thing to press: move a fuse, the generator's Start button, or a coloured light button. */
export type Button = { fuse: Fuse } | { lever: true } | { colour: Colour };

/** What one phone holds. */
export interface Hand {
  clues: AnyClue[];
  fuses: Fuse[];
  /** The generator's Start button. */
  lever: boolean;
  colours: Colour[];
}
export const emptyHand = (): Hand => ({ clues: [], fuses: [], lever: false, colours: [] });
export const sizeOf = (h: Hand) => h.clues.length + h.fuses.length + h.colours.length + (h.lever ? 1 : 0);

export function shuffle<T>(list: readonly T[], rnd: Rnd): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rnd() * (i + 1)));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

function give(hand: Hand, b: Button) {
  if ('fuse' in b) hand.fuses.push(b.fuse);
  else if ('colour' in b) hand.colours.push(b.colour);
  else hand.lever = true;
}
const buttonsOf = (h: Hand): Button[] => [
  ...h.fuses.map((fuse) => ({ fuse })),
  ...h.colours.map((colour) => ({ colour })),
  ...(h.lever ? [{ lever: true as const }] : []),
];

/**
 * Shares the clues and buttons out evenly, so everyone has something. Of several tries, the one with the lowest
 * `cost` (a player who knows about their own buttons, or could solve it alone, costs more).
 */
export function deal(
  clues: readonly AnyClue[],
  buttons: readonly Button[],
  ids: readonly string[],
  rnd: Rnd,
  cost: (hand: Hand, id: string) => number,
): Map<string, Hand> {
  let best: Map<string, Hand> | null = null;
  let bestCost = Infinity;
  for (let i = 0; i < 24; i++) {
    const order = shuffle(ids, rnd);
    const hands = new Map(order.map((id) => [id, emptyHand()]));
    const cards = shuffle(clues, rnd);
    cards.forEach((c, k) => hands.get(order[k % order.length]!)!.clues.push(c));
    // The buttons start after the last clue, so with many players nobody is left with nothing.
    shuffle(buttons, rnd).forEach((b, k) => give(hands.get(order[(cards.length + k) % order.length]!)!, b));
    const total = [...hands].reduce((sum, [id, h]) => sum + cost(h, id), 0);
    if (total < bestCost) {
      best = hands;
      bestCost = total;
    }
  }
  return best!;
}

/** A phone is gone: its clues and buttons go one by one to whoever holds the least. */
export function handOver(hands: Map<string, Hand>, from: string, to: readonly string[]): void {
  const old = hands.get(from);
  const others = to.filter((id) => id !== from);
  if (!old || sizeOf(old) === 0 || others.length === 0) return;
  for (const id of others) if (!hands.has(id)) hands.set(id, emptyHand());
  const least = () => others.map((id) => hands.get(id)!).reduce((x, y) => (sizeOf(y) < sizeOf(x) ? y : x));
  const holds = (h: Hand | undefined, clue: string) => h?.clues.some((x) => JSON.stringify(x) === clue);
  for (const c of old.clues) {
    // A clue that is on two phones (11 or 12 players) never comes twice on one phone.
    if (!others.some((id) => holds(hands.get(id), JSON.stringify(c)))) least().clues.push(c);
  }
  for (const b of buttonsOf(old)) give(least(), b);
  hands.set(from, emptyHand());
}
