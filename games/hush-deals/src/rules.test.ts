import { describe, expect, it } from 'vitest';
import { testGame } from '@hush/sdk/testing';
import { JAM, SPACES, START_CASH, ownable } from './board.ts';
import { rentFor, type Owned } from './engine.ts';
import { hushDeals } from './rules.ts';
import type { DealsView } from './types.ts';

// Dice: 1 + floor(r * 6). These r values give 1..6.
const D = { 1: 0.0, 2: 0.2, 3: 0.4, 4: 0.6, 5: 0.7, 6: 0.9 } as const;
// The start shuffles both card piles (15 numbers each), then picks who starts (0 = the first player).
const START = [...Array(30).fill(0.5), 0];
const dice = (...rolls: [keyof typeof D, keyof typeof D][]) => rolls.flatMap(([a, b]) => [D[a], D[b]]);

function game(rolls: number[], names = ['Ali', 'Sara'], options: Record<string, string> = {}) {
  const t = testGame(hushDeals, names, { random: [...START, ...rolls], options });
  t.start();
  t.letsPlay();
  return t;
}
const view = (t: ReturnType<typeof game>) => t.view<DealsView>();
const player = (t: ReturnType<typeof game>, id: string) => view(t).players.find((p) => p.id === id)!;
const deed = (t: ReturnType<typeof game>, space: number) => view(t).deeds.find((d) => d.space === space);

describe('Hush Deals', () => {
  it('shows how to play until the leader starts; the time limit only starts then', () => {
    const t = testGame(hushDeals, ['Ali', 'Sara', 'Omar'], { options: { time: '30', money: 'more' } });
    t.start();
    expect(t.view()).toEqual({ stage: 'intro', cash: START_CASH.more, minutes: 30 });
    t.input('Ali', { next: true }); // a ghost tap from starting the game
    t.advance(40 * 60_000);
    t.input('Sara', { next: true }); // not the leader
    t.input('Sara', { roll: true });
    expect(t.view().stage).toBe('intro');
    t.leave('Omar'); // left while reading: not in the game
    t.input('Ali', { next: true });
    expect(view(t)).toMatchObject({ stage: 'play', step: 'roll', minutesLeft: 30 });
    expect(view(t).players.map((p) => p.name)).toEqual(['Ali', 'Sara']);
  });

  it('starts everyone at Downtown with the starting money', () => {
    const t = game([]);
    expect(view(t).players.map((p) => [p.cash, p.pos])).toEqual([
      [START_CASH.normal, 0],
      [START_CASH.normal, 0],
    ]);
    expect(view(t).turn).toBe('Ali');
    expect(t.phase().name).toBe('roll');
  });

  it('gives more money with the "more" option', () => {
    const t = game([], ['Ali', 'Sara'], { money: 'more' });
    expect(player(t, 'Ali').cash).toBe(START_CASH.more);
  });

  it('moves, buys, and passes the turn on', () => {
    const t = game(dice([1, 2]));
    t.input('Sara', { roll: true }); // not her turn
    expect(view(t).dice).toBeNull();
    t.input('Ali', { roll: true });
    expect(player(t, 'Ali').pos).toBe(3);
    expect(t.phase().name).toBe('buy');
    t.input('Ali', { buy: true });
    expect(deed(t, 3)?.owner).toBe('Ali');
    expect(player(t, 'Ali').cash).toBe(START_CASH.normal - ownable(3)!.price);
    expect(t.phase().name).toBe('after');
    t.input('Ali', { end: true });
    expect(view(t).turn).toBe('Sara');
  });

  it('shows a drawn card for 5 seconds after the piece arrives, then does it', () => {
    const t = game(dice([3, 4])); // Downtown + 7 = Wasta
    t.input('Ali', { roll: true });
    expect(SPACES[7]!.kind).toBe('card');
    expect(t.phase().name).toBe('card');
    expect(view(t).card?.deck).toBe('wasta');
    const before = { ...player(t, 'Ali') };
    t.input('Ali', { end: true }); // nothing can be done while everyone reads it
    t.input('Ali', { build: 3 });
    expect(t.phase().name).toBe('card');
    t.advance(1000 + 7 * 260 + 4000); // dice + walk + 4 s: still reading
    expect(t.phase().name).toBe('card');
    expect(player(t, 'Ali')).toEqual(before);
    t.advance(1100);
    expect(t.phase().name).not.toBe('card');
  });

  it('marks which news belongs to the current turn', () => {
    const t = game(dice([1, 2]));
    t.input('Ali', { roll: true });
    t.input('Ali', { buy: true });
    const ali = view(t).events.filter((e) => e.id > view(t).turnFrom).map((e) => e.kind);
    expect(ali).toEqual(['roll', 'buy']);
    t.input('Ali', { end: true });
    expect(view(t).events.filter((e) => e.id > view(t).turnFrom)).toEqual([]); // Sara's turn: nothing yet
  });

  it('auctions a place nobody buys, to the highest bidder', () => {
    const t = game(dice([1, 2]));
    t.input('Ali', { roll: true });
    t.input('Ali', { pass: true });
    expect(t.phase().name).toBe('auction');
    t.input('Sara', { bid: 10 });
    t.input('Ali', { bid: 10 }); // not higher
    t.input('Ali', { bid: 25 });
    t.input('Sara', { bid: 99999 }); // more than she has
    t.advance(13_000);
    expect(deed(t, 3)?.owner).toBe('Ali');
    expect(player(t, 'Ali').cash).toBe(START_CASH.normal - 25);
  });

  it('sends a place to auction when time to buy runs out', () => {
    const t = game(dice([1, 2]));
    t.input('Ali', { roll: true });
    t.advance(26_000);
    expect(t.phase().name).toBe('auction');
  });

  it('charges rent to the next player who lands there', () => {
    const t = game(dice([1, 2], [2, 1]));
    t.input('Ali', { roll: true });
    t.input('Ali', { buy: true });
    t.input('Ali', { end: true });
    t.input('Sara', { roll: true });
    const rent = rentFor(new Map([[3, { owner: 'Ali', floors: 0, loan: false }]]), 3, 3);
    expect(rent).toBeGreaterThan(0);
    expect(player(t, 'Sara').cash).toBe(START_CASH.normal - rent);
    expect(view(t).events.some((e) => e.kind === 'rent' && e.amount === rent)).toBe(true);
  });

  it('rolls again after a double, and three doubles send you to the traffic jam', () => {
    // 1+1 -> 2 (Souq card), 2+2 -> 6, 3+3 -> jam
    const t = game(dice([1, 1], [2, 2], [3, 3]));
    t.input('Ali', { roll: true });
    while (t.phase().name !== 'after') t.advance(1000);
    expect(view(t).again).toBe(true);
    t.input('Ali', { end: true }); // must roll again, not end
    expect(view(t).turn).toBe('Ali');
    t.input('Ali', { roll: true });
    if (t.phase().name === 'buy') t.input('Ali', { buy: true });
    t.input('Ali', { roll: true });
    expect(player(t, 'Ali').pos).toBe(JAM);
    expect(player(t, 'Ali').jam).toBe(0);
    expect(view(t).again).toBe(false);
  });

  it('leaves the traffic jam by paying the fine', () => {
    const t = game(dice([1, 1], [2, 2], [3, 3], [1, 2], [2, 3]));
    t.input('Ali', { roll: true });
    while (t.phase().name !== 'after') t.advance(1000);
    t.input('Ali', { roll: true });
    if (t.phase().name === 'buy') t.input('Ali', { pass: true }), t.advance(13_000);
    t.input('Ali', { roll: true });
    t.input('Ali', { end: true });
    t.input('Sara', { roll: true });
    if (t.phase().name === 'buy') t.input('Sara', { pass: true }), t.advance(13_000);
    t.input('Sara', { end: true });
    const before = player(t, 'Ali').cash;
    t.input('Ali', { payJam: true });
    expect(player(t, 'Ali').jam).toBe(-1);
    expect(player(t, 'Ali').cash).toBe(before - 50);
    t.input('Ali', { roll: true });
    expect(player(t, 'Ali').pos).toBe(JAM + 5);
  });

  it('trades a place for cash when the other player accepts', () => {
    const t = game(dice([1, 2]));
    t.input('Ali', { roll: true });
    t.input('Ali', { buy: true });
    t.input('Ali', { offer: { to: 'Sara', give: [3], get: [], giveCash: 0, getCash: 300 } });
    expect(t.phase().name).toBe('trade');
    t.input('Sara', { answer: true });
    expect(deed(t, 3)?.owner).toBe('Sara');
    expect(player(t, 'Sara').cash).toBe(START_CASH.normal - 300);
    expect(t.phase().name).toBe('after');
  });

  it('refuses a trade of a place the player does not own', () => {
    const t = game([]);
    t.input('Ali', { offer: { to: 'Sara', give: [3], get: [], giveCash: 0, getCash: 1 } });
    expect(t.phase().name).toBe('roll');
  });

  it('ends the game when a player gives up a debt they cannot pay', () => {
    const t = game(dice([1, 2], [2, 1]));
    t.input('Ali', { roll: true });
    t.input('Ali', { buy: true });
    t.input('Ali', { offer: { to: 'Sara', give: [], get: [], giveCash: 0, getCash: START_CASH.normal } });
    t.input('Sara', { answer: true });
    t.input('Ali', { end: true });
    t.input('Sara', { roll: true }); // lands on Ali's place with no money
    expect(t.phase().name).toBe('debt');
    t.input('Sara', { giveUp: true });
    expect(view(t).stage).toBe('over');
    expect(view(t).winner).toBe('Ali');
    t.advance(10_000);
    expect(t.ended()).toBe(true);
  });

  it('the player who is owed money leaves: the debt is gone and the turn goes on', () => {
    const t = game(dice([1, 2], [2, 1]), ['Ali', 'Sara', 'Omar']);
    t.input('Ali', { roll: true });
    t.input('Ali', { buy: true });
    t.input('Ali', { offer: { to: 'Sara', give: [], get: [], giveCash: 0, getCash: START_CASH.normal } });
    t.input('Sara', { answer: true });
    t.input('Ali', { end: true });
    t.input('Sara', { roll: true }); // lands on Ali's place with no money
    expect(t.phase().name).toBe('debt');
    t.leave('Ali');
    expect(t.phase().name).toBe('after');
    t.input('Sara', { pay: true });
    t.input('Sara', { end: true });
    expect(t.crash).toBeUndefined();
    expect(view(t).turn).toBe('Omar');
  });

  it('a player who leaves is out, and their places go back to the bank', () => {
    const t = game(dice([1, 2]), ['Ali', 'Sara', 'Omar']);
    t.input('Ali', { roll: true });
    t.input('Ali', { buy: true });
    t.leave('Ali');
    expect(player(t, 'Ali').out).toBe(true);
    expect(deed(t, 3)).toBeUndefined();
    expect(view(t).turn).toBe('Sara');
  });

  it('finishes when the time limit is reached, richest first', () => {
    const t = game([0.13, 0.57, 0.91, 0.33, 0.71, 0.05, 0.48], ['Ali', 'Sara', 'Omar'], { time: '30' });
    t.advance(31 * 60_000);
    t.advance(20 * 60_000);
    expect(t.crash).toBeUndefined();
    expect(t.ended()).toBe(true);
  });

  it('plays a long game on timers alone without getting stuck, and money adds up', () => {
    let seed = 7;
    const random = Array.from({ length: 40_000 }, () => ((seed = (seed * 48271) % 2147483647) / 2147483647));
    const t = testGame(hushDeals, ['Ali', 'Sara', 'Omar', 'Lina'], { random });
    t.start();
    t.letsPlay();
    for (let minute = 0; minute < 600 && !t.ended(); minute++) {
      t.advance(60_000);
      const v = view(t);
      for (const p of v.players) {
        if (!p.out) expect(p.cash).toBeGreaterThanOrEqual(0);
      }
      for (const d of v.deeds) expect(v.players.find((p) => p.id === d.owner)?.out).toBe(false);
    }
    expect(t.crash).toBeUndefined();
    const v = view(t);
    expect(v.rollId).toBeGreaterThan(100);
    expect(v.events.length).toBeGreaterThan(0);
  });
  it('plays long games with fake phones that buy, bid, build, borrow and trade', () => {
    for (const start of [3, 11, 29]) {
      let seed = start;
      const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
      const random = Array.from({ length: 40_000 }, rnd);
      const names = ['Ali', 'Sara', 'Omar', 'Lina'];
      const t = testGame(hushDeals, names, { random });
      t.start();
      t.letsPlay();
      let built = 0;
      let traded = 0;
      for (let tick = 0; tick < 20_000 && !t.ended(); tick++) {
        const v = view(t);
        if (v.stage === 'over') {
          t.advance(1000);
          continue;
        }
        const who = v.turn;
        const me = v.players.find((p) => p.id === who)!;
        const mine = v.deeds.filter((d) => d.owner === who);
        if (v.step === 'buy') t.input(who, rnd() < 0.85 ? { buy: true } : { pass: true });
        else if (v.step === 'auction') {
          const bidder = names[Math.floor(rnd() * names.length)]!;
          t.input(bidder, { bid: v.auction!.high + 10 + Math.floor(rnd() * 40) });
        } else if (v.step === 'debt') {
          const d = v.debt!;
          for (const x of v.deeds.filter((x) => x.owner === d.from)) {
            t.input(d.from, { sell: x.space });
            t.input(d.from, { loan: x.space });
          }
          t.input(d.from, { pay: true });
          if (view(t).step === 'debt') t.input(d.from, { giveUp: true });
        } else if (v.step === 'trade') t.input(v.trade!.to, { answer: rnd() < 0.5 });
        else if (v.step === 'roll' || v.step === 'after') {
          for (const d of mine) {
            const before = view(t).deeds.find((x) => x.space === d.space)!.floors;
            t.input(who, { build: d.space });
            if (view(t).deeds.find((x) => x.space === d.space)!.floors > before) built++;
            if (d.loan) t.input(who, { repay: d.space });
          }
          if (rnd() < 0.05 && mine.length) {
            const other = v.players.find((p) => p.id !== who && !p.out);
            if (other) {
              t.input(who, { offer: { to: other.id, give: [mine[0]!.space], get: [], giveCash: 0, getCash: Math.min(other.cash, 50) } });
              if (view(t).step === 'trade') traded++;
              continue;
            }
          }
          if (v.step === 'roll' && me.jam >= 0 && rnd() < 0.5) t.input(who, { payJam: true });
          if (v.step === 'roll' || v.again) t.input(who, { roll: true });
          else t.input(who, { end: true });
        }
        t.advance(rnd() < 0.02 ? 61_000 : 500);
        const after = view(t);
        for (const p of after.players) if (!p.out) expect(p.cash).toBeGreaterThanOrEqual(0);
        for (const d of after.deeds) expect(after.players.find((p) => p.id === d.owner)?.out).toBe(false);
      }
      expect(t.crash).toBeUndefined();
      expect(t.ended()).toBe(true);
      expect(built).toBeGreaterThan(0);
      expect(traded).toBeGreaterThan(0);
    }
  });
});

describe('Hush Deals rent', () => {
  const own = (entries: [number, Partial<Owned>][]) => new Map(entries.map(([i, d]) => [i, { owner: 'A', floors: 0, loan: false, ...d }]));
  it('doubles for a whole neighbourhood and grows with floors', () => {
    const one = rentFor(own([[1, {}]]), 1, 7);
    expect(rentFor(own([[1, {}], [3, {}]]), 1, 7)).toBe(one * 2);
    expect(rentFor(own([[1, { floors: 1 }], [3, { floors: 1 }]]), 1, 7)).toBeGreaterThan(one * 2);
  });
  it('is nothing while the place has a bank loan', () => {
    expect(rentFor(own([[1, { loan: true }]]), 1, 7)).toBe(0);
  });
  it('trips count how many you own; bills multiply the dice', () => {
    expect(rentFor(own([[5, {}]]), 5, 7)).toBe(25);
    expect(rentFor(own([[5, {}], [15, {}]]), 5, 7)).toBe(50);
    expect(rentFor(own([[12, {}]]), 12, 7)).toBe(28);
    expect(rentFor(own([[12, {}], [28, {}]]), 12, 7)).toBe(70);
  });
  it('every place has 6 rents that only go up', () => {
    for (const s of SPACES) {
      if (s.kind !== 'place') continue;
      expect(s.rents).toHaveLength(6);
      for (let k = 1; k < 6; k++) expect(s.rents[k]!).toBeGreaterThan(s.rents[k - 1]!);
    }
  });
});
