import { describe, expect, it } from 'vitest';
import { testGame, type TestGame } from '@hush/sdk/testing';
import { JAM } from './board.ts';
import { acceptsDeal, bidLimit, decide, type BotState } from './bot.ts';
import type { Owned } from './engine.ts';
import { hushDeals } from './rules.ts';
import type { DealsView, TradeOffer } from './types.ts';

/** Repeatable random numbers. */
function numbers(seed: number, count = 60_000) {
  let s = seed * 7919 + 1;
  return Array.from({ length: count }, () => (s = (s * 48271) % 2147483647) / 2147483647);
}
const view = (t: TestGame) => t.view<DealsView>();
function game(names: string[], computers: string, seed = 1, options: Record<string, string> = {}) {
  const t = testGame(hushDeals, names, { random: numbers(seed), options: { computers, ...options } });
  t.start();
  t.letsPlay();
  return t;
}
const own = (owner: string, ...spaces: number[]): [number, Owned][] => spaces.map((i) => [i, { owner, floors: 0, loan: false }]);
function state(deeds: [number, Owned][], extra: Partial<BotState> = {}, cash = 1000): BotState {
  const player = (id: string) => ({ id, cash, pos: 0, jam: -1, free: [], out: false });
  return { deeds: new Map(deeds), players: [player('cpu1'), player('Ali')], step: 'after', again: false, offer: null, debt: null, trade: null, mayAsk: null, ...extra };
}
const deal = (o: Partial<TradeOffer>): TradeOffer => ({ from: 'Ali', to: 'cpu1', give: [], get: [], giveCash: 0, getCash: 0, ...o });

describe('Hush Deals: computer players', () => {
  it('joins someone who plays alone, or as many as the leader picks (6 at most)', () => {
    expect(view(game(['Ali'], 'none')).players.map((p) => [p.name, p.cpu])).toEqual([['Ali', false], ['Computer', true]]);
    expect(view(game(['Ali', 'Sara'], 'none')).players).toHaveLength(2);
    expect(view(game(['Ali', 'Sara'], '2')).players.map((p) => p.name)).toEqual(['Ali', 'Sara', 'Computer 1', 'Computer 2']);
    expect(view(game(['A', 'B', 'C', 'D', 'E'], '3')).players).toHaveLength(6);
    expect(view(game(['Ali'], '1', 1, { language: 'ar' })).players[1]!.name).toBe('الكمبيوتر');
    const seats = view(game(['Ali'], '3')).players.map((p) => p.seat);
    expect(new Set(seats).size).toBe(4);
  });

  it('plays its turn by itself, at a pace people can follow', () => {
    const t = game(['Ali'], '1');
    for (let i = 0; i < 200 && view(t).turn !== 'cpu1'; i++) t.advance(1000);
    const rolls = view(t).rollId;
    t.advance(800);
    expect(view(t).rollId).toBe(rolls); // thinking
    let seconds = 0;
    while (view(t).turn === 'cpu1' && seconds++ < 90) t.advance(1000);
    expect(view(t).rollId).toBeGreaterThan(rolls);
    expect(view(t).turn).toBe('Ali');
    expect(seconds).toBeLessThan(60);
  });

  it('buys, but keeps out of what it cannot pay', () => {
    expect(decide(state([], { step: 'buy', offer: 39 }), 'cpu1')).toEqual({ buy: true });
    expect(decide(state([], { step: 'buy', offer: 39 }, 300), 'cpu1')).toEqual({ pass: true });
  });

  it('bids more for the last place of a neighbourhood, never more than its cash', () => {
    const plain = bidLimit(state([]), state([]).players[0]!, 9);
    const last = state(own('cpu1', 6, 8));
    expect(bidLimit(last, last.players[0]!, 9)).toBeGreaterThan(plain);
    const poor = state(own('cpu1', 6, 8), {}, 90);
    expect(bidLimit(poor, poor.players[0]!, 9)).toBeLessThanOrEqual(90);
  });

  it('builds on a whole neighbourhood and keeps some money back', () => {
    expect(decide(state(own('cpu1', 6, 8, 9)), 'cpu1')).toMatchObject({ build: expect.any(Number) });
    expect(decide(state(own('cpu1', 6, 8, 9), {}, 70), 'cpu1')).toEqual({ end: true });
  });

  it('borrows or sells to pay a debt, and gives up only when nothing is left', () => {
    const owes = (amount: number) => decide(state(own('cpu1', 5, 6), { step: 'debt', debt: { amount } }, 50), 'cpu1');
    expect(owes(40)).toEqual({ pay: true });
    expect(owes(150)).toEqual({ loan: 6 });
    expect(owes(900)).toEqual({ giveUp: true });
  });

  it('takes fair deals and refuses bad ones', () => {
    const s = state([...own('cpu1', 9), ...own('Ali', 6, 8, 5)]);
    const cpu = s.players[0]!;
    expect(acceptsDeal(s, cpu, deal({ get: [9], giveCash: 120 }))).toBe(false); // it would finish Ali's neighbourhood
    expect(acceptsDeal(s, cpu, deal({ get: [9], giveCash: 400 }))).toBe(true);
    expect(acceptsDeal(s, cpu, deal({ give: [5], getCash: 900 }))).toBe(false);
    expect(acceptsDeal(s, cpu, deal({ give: [5], getCash: 120 }))).toBe(true);
  });

  it('asks for the place it misses, with an offer it would take itself; not again right away', () => {
    const s = state([...own('cpu1', 6, 8), ...own('Ali', 9)], { mayAsk: () => true });
    const move = decide(s, 'cpu1') as { offer: Omit<TradeOffer, 'from'> };
    expect(move.offer).toMatchObject({ to: 'Ali', get: [9] });
    expect(acceptsDeal(s, s.players[1]!, { from: 'cpu1', ...move.offer })).toBe(true);
    expect(decide({ ...s, mayAsk: () => false }, 'cpu1')).not.toHaveProperty('offer');
  });

  it('leaves the traffic jam while there are places to buy', () => {
    const s = state([], { step: 'roll' });
    const jammed = { ...s, players: s.players.map((p) => ({ ...p, pos: JAM, jam: 0 })) };
    expect(decide(jammed, 'cpu1')).toEqual({ payJam: true });
  });

  it('ends when only computers are left, and says the computer won', () => {
    const t = game(['Ali'], '2');
    t.advance(500);
    let ended = false;
    for (let i = 0; i < 4000 && !ended; i++) {
      t.advance(2000);
      if (view(t).step === 'debt') t.input('Ali', { giveUp: true });
      ended = t.ended();
    }
    expect(t.crash).toBeUndefined();
    expect(ended).toBe(true);
    const winner = view(t).players.find((p) => p.id === view(t).winner)!;
    expect(t.endResult()).toEqual({ computerWon: winner.cpu });
  });

  it('goes on against the computers when a player leaves', () => {
    const t = game(['Ali', 'Sara'], '1');
    t.leave('Sara');
    expect(view(t).stage).toBe('play');
    t.advance(60_000);
    expect(t.crash).toBeUndefined();
    expect(view(t).stage).toBe('play');
    t.leave('Ali');
    expect(view(t).stage).toBe('over');
  });

  it('plays whole games without a crash, a stuck step or money below zero', () => {
    for (let seed = 1; seed <= 12; seed++) {
      // Ali only watches: the timers play for him.
      const t = game(['Ali'], String(1 + (seed % 3)), seed, { time: '30' });
      let last = '';
      let still = 0;
      for (let i = 0; i < 1500 && !t.ended(); i++) {
        t.advance(2000);
        const v = view(t);
        expect(t.crash, `seed ${seed}`).toBeUndefined();
        for (const p of v.players) expect(p.cash, `seed ${seed}`).toBeGreaterThanOrEqual(0);
        const now = JSON.stringify([v.rollId, v.step, v.turn, v.events.at(-1)?.id, v.auction]);
        still = now === last ? still + 1 : 0;
        last = now;
        expect(still, `seed ${seed} stuck at ${now}`).toBeLessThan(35);
      }
      expect(t.ended(), `seed ${seed}`).toBe(true);
    }
  });
});
