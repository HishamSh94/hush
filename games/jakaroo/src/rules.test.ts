import { describe, expect, it } from 'vitest';
import { testGame, type TestGame } from '@hush/sdk/testing';
import { HOME, isSafe } from './engine.ts';
import { jakaroo } from './rules.ts';
import { TURN_SECONDS, type JakarooPrivate, type JakarooView } from './types.ts';

/** A repeatable "random" list so shuffles differ but tests stay the same every run. */
const RANDOM = Array.from({ length: 997 }, (_, i) => ((i * 7919) % 997) / 997);

function start(names: string[], length = 'normal') {
  const t = testGame(jakaroo, names, { options: { length }, random: RANDOM });
  t.start();
  return t;
}
const view = (t: TestGame) => t.view<JakarooView>();
const mine = (t: TestGame, id: string) => t.privateView<JakarooPrivate>(id);

/** Plays turns until the game ends (the turn timer plays for anyone who doesn't). */
function playOut(t: TestGame, maxTurns = 3000) {
  for (let i = 0; i < maxTurns && !t.ended(); i++) t.advance(TURN_SECONDS * 1000);
  return t.ended();
}

describe('Jakaroo setup', () => {
  it('the number of players picks the mode', () => {
    expect(view(start(['Ali']))).toMatchObject({ stage: 'setup', mode: 'cpu', computer: true });
    expect(view(start(['Ali', 'Sara']))).toMatchObject({ mode: '1v1', computer: false });
    expect(view(start(['Ali', 'Sara', 'Omar']))).toMatchObject({ mode: '2v2', computer: true });
    expect(view(start(['Ali', 'Sara', 'Omar', 'Lina']))).toMatchObject({ mode: '2v2', computer: false });
  });

  it('each colour once; teams of two; the leader starts when everyone chose', () => {
    const t = start(['Ali', 'Sara', 'Omar', 'Lina']);
    t.input('Ali', { tone: 'teal' });
    t.input('Sara', { tone: 'teal' }); // taken
    expect(mine(t, 'Sara')).toMatchObject({ tone: null });
    t.input('Sara', { tone: 'coral' });
    t.input('Omar', { tone: 'yellow' });
    t.input('Lina', { tone: 'lavender' });
    t.input('Ali', { team: 0 });
    t.input('Sara', { team: 0 });
    t.input('Omar', { team: 0 }); // full
    expect(mine(t, 'Omar')).toMatchObject({ team: null });
    t.input('Omar', { team: 1 });
    expect(view(t)).toMatchObject({ ready: false }); // Lina has no team yet
    t.advance(600_000); // no timer: it waits for the leader
    expect(view(t).stage).toBe('setup');
    t.input('Lina', { team: 1 });
    expect(view(t)).toMatchObject({ ready: true });
    t.input('Sara', { start: true }); // not the leader
    expect(view(t).stage).toBe('setup');
    t.input('Ali', { start: true });
    const v = view(t);
    if (v.stage !== 'play') throw new Error('not playing');
    // Team 1 (Ali, Sara) on arms 0 and 2, partners opposite; colours as chosen.
    expect(v.seats.map((s) => [s.name, s.arm, s.team, s.tone])).toEqual([
      ['Ali', 0, 0, 'teal'],
      ['Omar', 1, 1, 'yellow'],
      ['Sara', 2, 0, 'coral'],
      ['Lina', 3, 1, 'lavender'],
    ]);
    expect(v.seats.every((s) => s.cards === 4 && s.marbles.every((m) => m === HOME))).toBe(true);
  });

  it('the leader can start early: whoever has not chosen gets a free colour and team; the computer fills a 2 v 2', () => {
    const t = start(['Ali', 'Sara', 'Omar']);
    t.input('Ali', { tone: 'coral' });
    t.input('Ali', { start: true });
    const v = view(t);
    if (v.stage !== 'play') throw new Error('not playing');
    expect(v.seats).toHaveLength(4);
    expect(new Set(v.seats.map((s) => s.tone)).size).toBe(4);
    expect(v.seats.filter((s) => s.team === 0)).toHaveLength(2);
    expect(v.seats.find((s) => s.bot)?.name).toBe('Computer');
  });
});

describe('Jakaroo turns', () => {
  function oneVsOne() {
    const t = start(['Ali', 'Sara']);
    t.input('Ali', { tone: 'coral' });
    t.input('Sara', { tone: 'teal' });
    t.input('Ali', { start: true });
    return t;
  }

  it('only the player whose turn it is gets options; select shows on the TV; play moves on', () => {
    const t = oneVsOne();
    const v = view(t);
    if (v.stage !== 'play') throw new Error('not playing');
    const first = v.seats[v.turn]!.id;
    const other = first === 'Ali' ? 'Sara' : 'Ali';
    const p = mine(t, first);
    if (p.stage !== 'play') throw new Error('no hand');
    expect(p.myTurn).toBe(true);
    expect(p.options.length).toBeGreaterThan(0);
    expect(mine(t, other)).toMatchObject({ myTurn: false, options: [] });

    t.input(first, { select: 0, turn: p.turn });
    expect((view(t) as { preview: unknown }).preview).toEqual({ changes: expect.any(Array), knocked: expect.any(Array) });
    t.input(first, { play: 0, turn: p.turn - 1 }); // an old turn: ignored
    expect((view(t) as { turn: number }).turn).toBe(v.turn);
    t.input(first, { play: 0, turn: p.turn });
    const after = view(t);
    if (after.stage !== 'play') throw new Error('not playing');
    expect(after.turn).not.toBe(v.turn);
    expect(after.last).toMatchObject({ seat: v.turn, id: 1 });
    expect(after.seats[v.turn]!.cards).toBe(3);
  });

  it('marbles on the board carry numbers; every option says which marble picks it', () => {
    const t = oneVsOne();
    for (let i = 0; i < 300; i++) {
      const v = view(t);
      if (v.stage !== 'play') break;
      // Every marble on the board has a number, unique per player; marbles at Home have 0.
      for (const s of v.seats) {
        s.marbles.forEach((pos, m) => expect(s.numbers[m]! > 0).toBe(pos !== HOME));
        const used = s.numbers.filter((n) => n > 0);
        expect(new Set(used).size).toBe(used.length);
      }
      const p = mine(t, v.seats[v.turn]!.id);
      if (p.stage === 'play') {
        for (const o of p.options) {
          if (o.kind === 'burn' || o.kind === 'skip') expect(o.picks).toEqual([]);
          else expect(o.picks.length).toBeGreaterThan(0);
        }
      }
      t.advance(TURN_SECONDS * 1000);
    }
  });

  it('when the turn timer runs out, the server plays for you', () => {
    const t = oneVsOne();
    const v = view(t) as { turn: number };
    t.advance(TURN_SECONDS * 1000);
    expect(view(t)).toMatchObject({ last: { seat: v.turn, auto: true } });
  });

  it('a 10 can make the next player skip: they burn a card instead of playing', () => {
    // Play until someone may use the skip, then use it.
    const t = oneVsOne();
    for (let i = 0; i < 400; i++) {
      const v = view(t);
      if (v.stage !== 'play') break;
      const id = v.seats[v.turn]!.id;
      const p = mine(t, id);
      if (p.stage !== 'play') break;
      const skip = p.options.find((o) => o.label.startsWith('Make '));
      if (skip) {
        t.input(id, { play: skip.id, turn: p.turn });
        const after = view(t);
        if (after.stage !== 'play') return;
        const victim = after.seats[after.turn]!;
        if (after.last?.kind !== 'skip') return; // the deal ended with this card: checked next deal
        expect(victim.skipped).toBe(true);
        expect(mine(t, victim.id)).toMatchObject({ burn: 'skipped' });
        return;
      }
      t.input(id, { play: 0, turn: p.turn });
    }
    throw new Error('no 10 came up');
  });
});

describe('Jakaroo full games (the timer plays every turn)', () => {
  it('1 v Computer finishes, and a team ends with all marbles in Safe', () => {
    const t = start(['Ali']);
    t.input('Ali', { start: true });
    expect(playOut(t)).toBe(true);
    expect(t.crash).toBeUndefined();
  });

  it('2 v 2 finishes; a short game too', () => {
    const t = start(['Ali', 'Sara', 'Omar', 'Lina']);
    t.input('Ali', { start: true });
    let winner: string | null = null;
    for (let i = 0; i < 3000 && !t.ended(); i++) {
      const v = view(t);
      if (v.stage === 'over') {
        winner = v.seats.find((s) => s.team === v.winner && !s.bot)!.id;
        expect(v.seats.filter((s) => s.team === v.winner).every((s) => s.marbles.every(isSafe))).toBe(true);
      }
      t.advance(TURN_SECONDS * 1000);
    }
    expect(t.ended()).toBe(true);
    expect(winner).not.toBeNull();
    expect(t.score(winner!)).toBeGreaterThanOrEqual(100);

    const short = start(['Ali', 'Sara'], 'short');
    short.input('Ali', { start: true });
    expect(playOut(short)).toBe(true);
  });

  it('a player who leaves is played by the computer', () => {
    const t = start(['Ali', 'Sara']);
    t.input('Ali', { start: true });
    t.leave('Sara');
    const v = view(t);
    if (v.stage !== 'play') throw new Error('not playing');
    expect(v.seats.find((s) => s.name === 'Sara')!.bot).toBe(true);
    expect(playOut(t)).toBe(true);
  });
});

describe('Jakaroo: someone leaves', () => {
  it('while choosing colours: the mode follows the players who are left, and the game starts', () => {
    const t = start(['Ali', 'Sara', 'Omar', 'Lina']);
    t.leave('Lina');
    expect(view(t)).toMatchObject({ stage: 'setup', mode: '2v2', computer: true });
    t.input('Ali', { start: true });
    expect(t.crash).toBeUndefined();
    const v = view(t);
    if (v.stage !== 'play') throw new Error('not playing');
    expect(v.seats).toHaveLength(4);

    const two = start(['Ali', 'Sara']);
    two.leave('Sara');
    expect(view(two)).toMatchObject({ mode: 'cpu', computer: true });
    two.input('Ali', { start: true });
    expect(playOut(two)).toBe(true);
    expect(two.crash).toBeUndefined();
  });

  it('on the winner screen: the winner stays on the TV', () => {
    const t = start(['Ali', 'Sara']);
    t.input('Ali', { start: true });
    for (let i = 0; i < 20_000 && view(t).stage !== 'over'; i++) t.advance(1000);
    expect(view(t).stage).toBe('over');
    t.leave('Sara');
    expect(view(t).stage).toBe('over');
  });
});

describe('Jakaroo deals', () => {
  it('one deck lasts three deals: 4, 4, then 5 cards each; each deal starts with the next player', () => {
    const t = start(['Ali', 'Sara', 'Omar', 'Lina']);
    t.input('Ali', { start: true }); // everyone gets a colour and team
    const sizes: number[] = [];
    const starters: number[] = [];
    let seen = 0;
    for (let i = 0; i < 400 && sizes.length < 6 && !t.ended(); i++) {
      const v = view(t);
      if (v.stage === 'play' && v.deal !== seen) {
        seen = v.deal;
        sizes.push(v.seats[v.turn]!.cards);
        expect(v.starter).toBe(v.turn);
        starters.push(v.seats[v.turn]!.arm);
      }
      t.advance(TURN_SECONDS * 1000);
    }
    expect(sizes).toEqual([4, 4, 5, 4, 4, 5]);
    for (let d = 1; d < starters.length; d++) expect(starters[d]).toBe((starters[d - 1]! + 1) % 4);
  });

  it('a random player starts the first deal', () => {
    const firsts = new Set<number>();
    for (let k = 0; k < 12; k++) {
      const t = testGame(jakaroo, ['Ali', 'Sara'], { options: { length: 'normal' }, random: RANDOM.slice(k * 37) });
      t.start();
      t.input('Ali', { start: true });
      const v = view(t);
      if (v.stage === 'play') firsts.add(v.turn);
    }
    expect(firsts.size).toBe(2);
  });
});

describe('Jakaroo against the computer', () => {
  it('when the computer wins, the results say so (no player named as winner)', () => {
    const t = start(['Ali']);
    t.input('Ali', { tone: 'coral' });
    t.input('Ali', { start: true });
    expect(playOut(t)).toBe(true);
    const winner = (view(t) as { winner?: number }).winner;
    expect(t.endResult()).toEqual({ computerWon: winner === 1 });
  });
});
