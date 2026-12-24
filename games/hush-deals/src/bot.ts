// The computer player of Hush Deals. It looks at the same things everyone sees on the TV and answers with
// what a phone could send; rules.ts puts that through the same checks as a phone's, so it can never cheat.
import { JAM_FINE, SPACES, groupOf, ownable } from './board.ts';
import { canBuild, canLoan, canRepay, canSell, canTrade, deedAt, deedsOf, floorRefund, maxCash, ownsGroup, rentFor, repayCost, type Owned } from './engine.ts';
import type { DealsInput, Step, TradeOffer } from './types.ts';

export interface BotPlayer {
  id: string;
  cash: number;
  pos: number;
  jam: number;
  free: readonly unknown[];
  out: boolean;
}

export interface BotState {
  deeds: ReadonlyMap<number, Owned>;
  players: readonly BotPlayer[];
  step: Step;
  again: boolean;
  offer: number | null;
  debt: { amount: number } | null;
  trade: TradeOffer | null;
  /** Places it may ask for in a deal now (not asked for lately); null = no deals this turn. */
  mayAsk: ((space: number) => boolean) | null;
}

/** Chance (of 36) of each total of two dice. */
const CHANCE = [0, 0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1];

/** Cash it likes to keep: enough for most of the rent it could meet on the next roll. */
export function reserve(s: BotState, me: BotPlayer): number {
  let worst = 0;
  let expected = 0;
  for (let total = 2; total <= 12; total++) {
    const at = (me.pos + total) % SPACES.length;
    const space = SPACES[at]!;
    const owner = deedAt(s.deeds, at)?.owner;
    const cost = space.kind === 'tax' ? space.amount : owner && owner !== me.id ? rentFor(s.deeds, at, total) : 0;
    worst = Math.max(worst, cost);
    expected += (cost * CHANCE[total]!) / 36;
  }
  return Math.round(Math.min(500, Math.max(60, expected * 1.5, worst * 0.4)));
}

/** How good a player's places are for them, in JD: prices, and more for (nearly) whole neighbourhoods. */
export function strength(deeds: ReadonlyMap<number, Owned>, who: string): number {
  let total = 0;
  const seen = new Set<number>();
  for (const i of deedsOf(deeds, who)) {
    const price = ownable(i)!.price;
    total += deedAt(deeds, i)!.loan ? price / 2 : price;
    const group = groupOf(i);
    if (seen.has(group[0]!)) continue;
    seen.add(group[0]!);
    const mine = group.filter((j) => deedAt(deeds, j)?.owner === who).length;
    const kind = SPACES[i]!.kind;
    if (kind === 'trip') total += [0, 0, 60, 250, 600][mine]!;
    else if (kind === 'bill') total += [0, 0, 120][mine]!;
    else {
      const value = group.reduce((sum, j) => sum + ownable(j)!.price, 0);
      if (mine === group.length) total += value * 0.9;
      else if (mine === group.length - 1) total += value * 0.2;
    }
  }
  return total;
}

/** What a player wins (or loses) if `space` becomes theirs. */
const gain = (deeds: ReadonlyMap<number, Owned>, space: number, who: string) =>
  strength(new Map(deeds).set(space, { owner: who, floors: 0, loan: false }), who) - strength(deeds, who);

/** The most it would pay for a free place: more when that finishes its own neighbourhood, or stops someone else's. */
export function bidLimit(s: BotState, me: BotPlayer, space: number): number {
  const price = ownable(space)!.price;
  const mine = gain(s.deeds, space, me.id) - price;
  const theirs = Math.max(0, ...s.players.filter((p) => !p.out && p.id !== me.id).map((p) => gain(s.deeds, space, p.id) - price));
  const limit = price * 0.9 + mine * 0.6 + theirs * 0.35;
  return Math.max(0, Math.min(Math.round(limit), me.cash - 50));
}

/** What both sides win with a deal (places at their worth, cash at its value). */
export function dealGains(s: BotState, o: TradeOffer): { from: number; to: number } {
  const after = new Map(s.deeds);
  for (const i of o.give) after.set(i, { ...after.get(i)!, owner: o.to });
  for (const i of o.get) after.set(i, { ...after.get(i)!, owner: o.from });
  const cash = o.getCash - o.giveCash;
  return {
    from: strength(after, o.from) - strength(s.deeds, o.from) + cash,
    to: strength(after, o.to) - strength(s.deeds, o.to) - cash,
  };
}

/** It takes a deal that is good for it, and not much better for the other side. */
const FAIR = 0.6;
const good = (mine: number, theirs: number) => mine >= 20 && mine >= theirs * FAIR;

export function acceptsDeal(s: BotState, me: BotPlayer, o: TradeOffer): boolean {
  if (me.cash - o.getCash < Math.min(me.cash, 50)) return false;
  const { from, to } = dealGains(s, o);
  return good(to, from);
}

/** A deal that would finish one of its neighbourhoods and that the other side should like too. */
function findDeal(s: BotState, me: BotPlayer): TradeOffer | null {
  const mine = deedsOf(s.deeds, me.id);
  const spare = me.cash - 100;
  let best: { offer: TradeOffer; gain: number } | null = null;
  const seen = new Set<number>();
  for (const i of mine) {
    const group = groupOf(i);
    if (SPACES[i]!.kind !== 'place' || seen.has(group[0]!)) continue;
    seen.add(group[0]!);
    const missing = group.filter((j) => deedAt(s.deeds, j)?.owner !== me.id);
    const owner = missing.length ? deedAt(s.deeds, missing[0]!)?.owner : undefined;
    const them = s.players.find((p) => p.id === owner && !p.out);
    if (!them || !missing.every((j) => canTrade(s.deeds, j, them.id)) || !s.mayAsk!(missing[0]!)) continue;
    const swaps = mine.filter((j) => !group.includes(j) && canTrade(s.deeds, j, me.id) && !ownsGroup(s.deeds, j, me.id));
    for (const give of [[], ...swaps.map((j) => [j])]) {
      const offer: TradeOffer = { from: me.id, to: them.id, give, get: missing, giveCash: 0, getCash: 0 };
      const g = dealGains(s, offer);
      // The least cash that makes it fair for them (less than nothing: they add some).
      const cash = Math.ceil(Math.max(25 - g.to, (FAIR * g.from - g.to) / (1 + FAIR)) / 10) * 10;
      if (cash > spare || -cash > them.cash - 50 || !good(g.from - cash, g.to + cash)) continue;
      if (!best || g.from - cash > best.gain) best = { offer: { ...offer, giveCash: Math.max(0, cash), getCash: Math.max(0, -cash) }, gain: g.from - cash };
    }
  }
  return best?.offer ?? null;
}

/** One thing to do with its places on its turn: build, pay back or take a loan; null = nothing. */
function manage(s: BotState, me: BotPlayer): DealsInput | null {
  const mine = deedsOf(s.deeds, me.id);
  const keep = reserve(s, me);
  const whole = (i: number) => SPACES[i]!.kind === 'place' && ownsGroup(s.deeds, i, me.id);
  // A loan inside a whole neighbourhood stops it building.
  const stuck = mine.find((i) => whole(i) && canRepay(s.deeds, i, me.id, me.cash - keep));
  if (stuck !== undefined) return { repay: stuck };
  // Build where one more floor adds the most rent for its cost.
  const floorCost = (i: number) => {
    const p = ownable(i)!;
    return p.kind === 'place' ? p.floorCost : 0;
  };
  const worthIt = (i: number) => {
    const p = ownable(i)!;
    const floors = deedAt(s.deeds, i)!.floors;
    return p.kind === 'place' ? (p.rents[floors + 1]! - p.rents[floors]!) / p.floorCost : 0;
  };
  const sites = mine.filter((i) => canBuild(s.deeds, i, me.id, Infinity)).sort((a, b) => worthIt(b) - worthIt(a));
  const site = sites.find((i) => me.cash - floorCost(i) >= keep);
  if (site !== undefined) return { build: site };
  // The first three floors matter most: borrow on lone places to get there.
  const next = sites.find((i) => deedAt(s.deeds, i)!.floors < 3);
  if (next !== undefined) {
    const lone = mine.filter((i) => canLoan(s.deeds, i, me.id) && !ownsGroup(s.deeds, i, me.id));
    if (me.cash + lone.reduce((sum, i) => sum + ownable(i)!.price / 2, 0) - floorCost(next) >= keep) {
      const loan = lone.sort((a, b) => ownable(a)!.price - ownable(b)!.price)[0];
      if (loan !== undefined) return { loan };
    }
  }
  if (!sites.length) {
    const repay = mine.find((i) => canRepay(s.deeds, i, me.id, me.cash) && me.cash - repayCost(ownable(i)!.price) >= keep + 200);
    if (repay !== undefined) return { repay };
  }
  return null;
}

/** Raising money for a debt: loans on lone places first, then floors, then the other loans. */
function raise(s: BotState, me: BotPlayer, amount: number): DealsInput {
  if (me.cash >= amount) return { pay: true };
  if (maxCash(s.deeds, me) < amount) return { giveUp: true };
  const mine = deedsOf(s.deeds, me.id);
  const cheapest = (list: number[]) => list.sort((a, b) => ownable(a)!.price - ownable(b)!.price)[0];
  const loans = mine.filter((i) => canLoan(s.deeds, i, me.id));
  const lone = cheapest(loans.filter((i) => !ownsGroup(s.deeds, i, me.id)));
  if (lone !== undefined) return { loan: lone };
  const sell = mine.filter((i) => canSell(s.deeds, i, me.id)).sort((a, b) => floorRefund(a) - floorRefund(b))[0];
  if (sell !== undefined) return { sell };
  const loan = cheapest(loans);
  return loan !== undefined ? { loan } : { giveUp: true };
}

/** What the computer does now. Not for auctions: there it bids by bidLimit (rules.ts). */
export function decide(s: BotState, id: string): DealsInput | null {
  const me = s.players.find((p) => p.id === id);
  if (!me) return null;
  if (s.step === 'trade') return s.trade ? { answer: acceptsDeal(s, me, s.trade) } : null;
  if (s.step === 'debt') return s.debt ? raise(s, me, s.debt.amount) : null;
  if (s.step === 'buy') {
    const price = ownable(s.offer!)!.price;
    return me.cash >= price && (me.cash - price >= reserve(s, me) || bidLimit(s, me, s.offer!) >= price) ? { buy: true } : { pass: true };
  }
  if (s.step === 'roll') {
    if (me.jam < 0) return { roll: true };
    // While there are places left to buy it wants to get going; later the jam is a safe spot.
    const forSale = SPACES.filter((_, i) => ownable(i) && !deedAt(s.deeds, i)).length;
    if (forSale > 5 && me.free.length) return { useCard: true };
    if (forSale > 5 && me.cash >= JAM_FINE + 150) return { payJam: true };
    return { roll: true };
  }
  if (s.step === 'after') {
    const deal = s.mayAsk ? findDeal(s, me) : null;
    if (deal) return { offer: { to: deal.to, give: deal.give, get: deal.get, giveCash: deal.giveCash, getCash: deal.getCash } };
    return manage(s, me) ?? (s.again && me.jam < 0 ? { roll: true } : { end: true });
  }
  return null;
}
