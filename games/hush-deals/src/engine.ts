// Hush Deals: the money rules as plain functions (no timers, no network), used by the referee and by
// the phones to know which buttons to show. The referee always checks again before doing anything.
import { BILL_TIMES, SPACES, TOWER, TRIP_RENT, groupOf, loanValue, ownable, repayCost } from './board.ts';

export interface Owned {
  owner: string;
  /** 0..4 floors, 5 = a tower. */
  floors: number;
  /** A bank loan is on it: no rent until it is paid back. */
  loan: boolean;
}

export interface Holder {
  id: string;
  cash: number;
  out: boolean;
}

/** Who owns what: space number -> owner. */
export type Deeds = ReadonlyMap<number, Owned> | Record<number, Owned | undefined>;

const get = (deeds: Deeds, i: number): Owned | undefined => (deeds instanceof Map ? deeds.get(i) : (deeds as Record<number, Owned | undefined>)[i]);

/** Does one player own the whole group of space i? */
export function ownsGroup(deeds: Deeds, i: number, owner: string): boolean {
  return groupOf(i).every((j) => get(deeds, j)?.owner === owner);
}

/** Rent for landing on space i (0 when nobody owns it, it has a loan, or for its owner). */
export function rentFor(deeds: Deeds, i: number, diceTotal: number): number {
  const s = ownable(i);
  const d = get(deeds, i);
  if (!s || !d || d.loan) return 0;
  const same = groupOf(i).filter((j) => get(deeds, j)?.owner === d.owner);
  if (s.kind === 'trip') return TRIP_RENT[same.length]!;
  if (s.kind === 'bill') return diceTotal * BILL_TIMES[same.length]!;
  if (d.floors > 0) return s.rents[d.floors]!;
  // A whole neighbourhood with no buildings: double rent.
  return ownsGroup(deeds, i, d.owner) ? s.rents[0]! * 2 : s.rents[0]!;
}

/** Can `who` add a floor (or the tower) on space i? Whole group, no loans in it, build evenly. */
export function canBuild(deeds: Deeds, i: number, who: string, cash: number): boolean {
  const s = ownable(i);
  const d = get(deeds, i);
  if (!s || s.kind !== 'place' || !d || d.owner !== who || d.floors >= TOWER || cash < s.floorCost) return false;
  const group = groupOf(i);
  if (!ownsGroup(deeds, i, who) || group.some((j) => get(deeds, j)!.loan)) return false;
  return d.floors <= Math.min(...group.map((j) => get(deeds, j)!.floors));
}

/** Can `who` sell a floor (or the tower) back to the bank, for half its cost? Sell evenly too. */
export function canSell(deeds: Deeds, i: number, who: string): boolean {
  const s = ownable(i);
  const d = get(deeds, i);
  if (!s || s.kind !== 'place' || !d || d.owner !== who || d.floors === 0) return false;
  return d.floors >= Math.max(...groupOf(i).map((j) => get(deeds, j)?.floors ?? 0));
}

/** Can `who` take a bank loan on space i? Not while its group has buildings. */
export function canLoan(deeds: Deeds, i: number, who: string): boolean {
  const d = get(deeds, i);
  if (!ownable(i) || !d || d.owner !== who || d.loan) return false;
  return groupOf(i).every((j) => (get(deeds, j)?.floors ?? 0) === 0);
}

export function canRepay(deeds: Deeds, i: number, who: string, cash: number): boolean {
  const s = ownable(i);
  const d = get(deeds, i);
  return !!s && !!d && d.owner === who && d.loan && cash >= repayCost(s.price);
}

/** Can space i change hands in a trade? Only without buildings anywhere in its group. */
export function canTrade(deeds: Deeds, i: number, who: string): boolean {
  const d = get(deeds, i);
  return !!ownable(i) && !!d && d.owner === who && groupOf(i).every((j) => (get(deeds, j)?.floors ?? 0) === 0);
}

/** Half of what a floor costs, when sold back to the bank. */
export const floorRefund = (i: number) => {
  const s = ownable(i);
  return s && s.kind === 'place' ? Math.floor(s.floorCost / 2) : 0;
};

/** What a player has in all: cash, places (half if they have a loan), buildings at cost. */
export function worth(deeds: Deeds, who: Holder): number {
  if (who.out) return 0;
  let total = who.cash;
  SPACES.forEach((_, i) => {
    const s = ownable(i);
    const d = get(deeds, i);
    if (!s || !d || d.owner !== who.id) return;
    total += d.loan ? s.price - loanValue(s.price) : s.price;
    if (s.kind === 'place') total += d.floors * s.floorCost;
  });
  return total;
}

/** The most cash a player could raise by selling every building and taking every loan. */
export function maxCash(deeds: Deeds, who: Holder): number {
  let total = who.cash;
  SPACES.forEach((_, i) => {
    const s = ownable(i);
    const d = get(deeds, i);
    if (!s || !d || d.owner !== who.id) return;
    total += d.floors * floorRefund(i);
    if (!d.loan) total += loanValue(s.price);
  });
  return total;
}

/** Floors and towers a player owns (for the maintenance cards). */
export function buildings(deeds: Deeds, who: string): { floors: number; towers: number } {
  let floors = 0;
  let towers = 0;
  SPACES.forEach((_, i) => {
    const d = get(deeds, i);
    if (!d || d.owner !== who) return;
    if (d.floors === TOWER) towers++;
    else floors += d.floors;
  });
  return { floors, towers };
}

/** The next space of a kind, going forward from `from`. */
export function nearest(from: number, kind: 'trip' | 'bill'): number {
  for (let k = 1; k <= SPACES.length; k++) {
    const i = (from + k) % SPACES.length;
    if (SPACES[i]!.kind === kind) return i;
  }
  return from;
}

/** Spaces a player owns, in board order. */
export const deedsOf = (deeds: Deeds, who: string) => SPACES.flatMap((_, i) => (get(deeds, i)?.owner === who ? [i] : []));
export const deedAt = get;
export { loanValue, repayCost };
