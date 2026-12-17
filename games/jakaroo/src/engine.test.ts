import { describe, expect, it } from 'vitest';
import {
  ARM,
  HOME,
  SAFE,
  TRACK,
  baseOf,
  controlled,
  legalMoves,
  movesForCard,
  newDeck,
  nextSeat,
  pickKeys,
  renumber,
  stepsToSafe,
  tipOf,
  type Board,
  type Card,
  type Rank,
} from './engine.ts';

/** 2 v 2: seat 0 = Ali (arm 0, team 0), 1 = Sara (arm 1, team 1), 2 = Omar (arm 2, team 0), 3 = Lina (arm 3, team 1). */
function board(marbles: Record<number, number[]> = {}, holes = 4): Board {
  const names = ['Ali', 'Sara', 'Omar', 'Lina'];
  return {
    holes,
    seats: names.map((name, i) => ({
      id: name,
      name,
      arm: i,
      team: (i % 2) as 0 | 1,
      marbles: marbles[i] ?? [HOME, HOME, HOME, HOME],
    })),
  };
}
const card = (rank: Rank): Card => ({ rank, suit: 'S' });
const moves = (b: Board, seat: number, rank: Rank) => movesForCard(b, seat, card(rank), 0);
/** Where each marble lands, for the first moved marble, per move. */
const targets = (b: Board, seat: number, rank: Rank) => moves(b, seat, rank).map((m) => m.changes[0]?.to);

describe('Jakaroo board', () => {
  it('76 squares; Base in the corner, Safe entrance at the square 17 before it; 74 squares from Base to the entrance', () => {
    expect(TRACK).toBe(4 * ARM);
    expect(baseOf(0)).toBe(0);
    expect(baseOf(1)).toBe(19);
    expect(tipOf(0)).toBe(74);
    expect(tipOf(1)).toBe(17);
    expect(stepsToSafe(baseOf(0), 0)).toBe(75); // 74 to the entrance, +1 into the first hole
    expect(newDeck()).toHaveLength(52);
  });
});

describe('cards', () => {
  it('A and K bring a marble out onto the Base; not while your own marble is there', () => {
    const b = board();
    expect(moves(b, 0, 'A').map((m) => m.kind)).toEqual(['out']);
    expect(moves(b, 0, 'K')[0]!.changes[0]).toMatchObject({ from: HOME, to: baseOf(0) });
    const blocked = board({ 0: [baseOf(0), HOME, HOME, HOME] });
    expect(moves(blocked, 0, 'A').some((m) => m.kind === 'out')).toBe(false);
  });

  it('bringing out onto someone else\'s marble on your Base knocks it out', () => {
    const b = board({ 0: [HOME, HOME, HOME, HOME], 1: [baseOf(0), HOME, HOME, HOME] });
    expect(moves(b, 0, 'A')[0]!.knocked).toEqual([{ seat: 1, marble: 0 }]);
  });

  it('A moves 1 or 11; Q 12; plain cards their number; 4 goes back', () => {
    const b = board({ 0: [20, HOME, HOME, HOME] });
    expect(targets(b, 0, 'A').sort()).toEqual([baseOf(0), 21, 31]); // or bring out a waiting marble
    expect(targets(b, 0, 'Q')).toEqual([32]);
    expect(targets(b, 0, '8')).toEqual([28]);
    expect(targets(b, 0, '4')).toEqual([16]);
  });

  it('4 goes back past square 0 and past your own Base; never into Safe', () => {
    const b = board({ 0: [2, 40, HOME, HOME] });
    expect(targets(b, 0, '4').sort((x, y) => x! - y!)).toEqual([36, 74]);
  });

  it('10: move 10, or make the next player skip', () => {
    const b = board({ 0: [20, HOME, HOME, HOME] });
    const m = moves(b, 0, '10');
    expect(m.map((x) => x.kind)).toEqual(['forward', 'skip']);
    expect(m[1]!.skip).toBe(1);
    expect(nextSeat(b, 3)).toBe(0);
  });
});

describe('passing and blocking', () => {
  it('passes opponents and partners, never your own marble', () => {
    const b = board({ 0: [20, 23, HOME, HOME], 1: [25, HOME, HOME, HOME], 2: [26, HOME, HOME, HOME] });
    // marble on 20 can't pass the own marble on 23
    expect(moves(b, 0, '8').map((m) => m.changes[0])).toEqual([{ seat: 0, marble: 1, from: 23, to: 31 }]);
  });

  it('no half moves: a marble on its own Base blocks the way, the card can\'t move that marble', () => {
    const sarasBase = baseOf(1); // 33
    const b = board({ 0: [sarasBase - 3, HOME, HOME, HOME], 1: [sarasBase, HOME, HOME, HOME] });
    expect(moves(b, 0, '8')).toEqual([]);
    expect(targets(b, 0, '2')).toEqual([sarasBase - 1]);
    expect(legalMoves(b, 0, [card('8')]).map((m) => m.kind)).toEqual(['burn']);
  });

  it('a marble on its own Base can\'t be landed on, swapped or moved by others with a 5', () => {
    const sarasBase = baseOf(1);
    const b = board({ 0: [sarasBase - 5, 40, HOME, HOME], 1: [sarasBase, HOME, HOME, HOME] });
    expect(moves(b, 0, '5').some((m) => m.changes[0]!.seat === 1)).toBe(false);
    expect(moves(b, 0, 'J')).toEqual([]);
  });

  it('landing on an opponent or your partner knocks it out', () => {
    const b = board({ 0: [20, HOME, HOME, HOME], 1: [28, HOME, HOME, HOME], 2: [23, HOME, HOME, HOME] });
    expect(moves(b, 0, '8')[0]!.knocked).toEqual([{ seat: 1, marble: 0 }]);
    expect(moves(b, 0, '3')[0]!.knocked).toEqual([{ seat: 2, marble: 0 }]);
  });

  it('the King moving 13 knocks out every marble it passes', () => {
    const b = board({ 0: [20, HOME, HOME, HOME], 1: [22, 25, HOME, HOME], 2: [33 - 1, HOME, HOME, HOME] });
    const k = moves(b, 0, 'K').find((m) => m.kind === 'forward')!;
    expect(k.changes[0]!.to).toBe(33);
    expect(k.knocked).toEqual([
      { seat: 1, marble: 0 },
      { seat: 1, marble: 1 },
      { seat: 2, marble: 0 },
    ]);
  });
});

describe('Safe lane', () => {
  const tip = tipOf(0); // 74: square 17 of the previous side, two before your Base

  it('only from your own tip, with the exact count', () => {
    const b = board({ 0: [tip - 1, HOME, HOME, HOME] }); // 2 from the tip -> hole 0
    expect(targets(b, 0, '2')).toEqual([SAFE + 0]);
    expect(targets(b, 0, '5')).toEqual([SAFE + 3]);
    expect(targets(b, 0, '6')).toEqual([]); // past the end of the lane
  });

  it('marbles already inside count: you can\'t pass them', () => {
    const b = board({ 0: [tip - 1, SAFE + 3, SAFE + 2, HOME] });
    expect(targets(b, 0, '2')).toContain(SAFE + 0);
    expect(targets(b, 0, '3')).toContain(SAFE + 1);
    expect(targets(b, 0, '4').includes(SAFE + 2)).toBe(false);
    expect(targets(b, 0, '5').includes(SAFE + 3)).toBe(false);
  });

  it('a marble in Safe moves deeper with an exact card; short game has 2 holes', () => {
    const b = board({ 0: [SAFE + 0, HOME, HOME, HOME] });
    expect(targets(b, 0, '3')).toEqual([SAFE + 3]);
    const short = board({ 0: [SAFE + 0, HOME] }, 2);
    expect(targets(short, 0, '2')).toEqual([]);
  });

  it('your own marble can never run on past your Safe entrance: too big a card can\'t move it', () => {
    const b = board({ 0: [tip - 1, HOME, HOME, HOME] });
    expect(targets(b, 0, '9')).toEqual([]); // 1 to the entrance + 8 > 4 holes
    expect(targets(b, 0, 'Q')).toEqual([]);
    expect(targets(b, 0, 'K').filter((t) => t !== baseOf(0))).toEqual([]); // the K can still bring one out
  });

  it('a marble in the first Safe hole blocks the entrance until it moves deeper', () => {
    const b = board({ 0: [tip - 1, SAFE + 0, HOME, HOME] });
    // The marble outside can't get in past hole 0 ...
    expect(moves(b, 0, '3').filter((m) => m.changes[0]!.marble === 0)).toEqual([]);
    // ... but the one inside can move up the lane, which opens the way.
    expect(moves(b, 0, '3').find((m) => m.changes[0]!.marble === 1)!.changes[0]!.to).toBe(SAFE + 3);
    const later = board({ 0: [tip - 1, SAFE + 3, HOME, HOME] });
    expect(moves(later, 0, '3').find((m) => m.changes[0]!.marble === 0)!.changes[0]!.to).toBe(SAFE + 1);
  });

  it('square 17 is the end: your own card never takes your marble on to 18', () => {
    const b = board({ 0: [tip, HOME, HOME, HOME] }); // on 17
    expect(targets(b, 0, '2')).toEqual([SAFE + 1]); // in, never 18 then the Base
    expect(targets(b, 0, 'Q')).toEqual([]);
  });

  it('pushed onto 18 by an opponent\'s 5, your marble goes on round, through its Base unless one stands there', () => {
    const on18 = (tip + 1) % TRACK;
    const b = board({ 0: [on18, HOME, HOME, HOME] });
    expect(targets(b, 0, '3')).toEqual([2]); // 18 → Base → 1 → 2
    const blocked = board({ 0: [on18, baseOf(0), HOME, HOME] });
    expect(moves(blocked, 0, '3').filter((m) => m.changes[0]!.marble === 0)).toEqual([]);
    // An opponent's 5 from 16 pushes Ali past his entrance (17) onto 18 and beyond.
    const pushed = board({ 0: [tip - 1, HOME, HOME, HOME], 1: [20, HOME, HOME, HOME] });
    expect(moves(pushed, 1, '5').find((m) => m.changes[0]!.seat === 0)!.changes[0]!.to).toBe((tip + 4) % TRACK);
  });

  it('other players pass your tip without entering', () => {
    const b = board({ 1: [tip - 1, HOME, HOME, HOME] });
    expect(targets(b, 1, '3')).toEqual([(tip + 2) % TRACK]);
  });
});

describe('the 5', () => {
  it('moves any marble on the track: yours, your partner\'s, an opponent\'s', () => {
    const b = board({ 0: [20, HOME, HOME, HOME], 1: [40, HOME, HOME, HOME], 2: [60, HOME, HOME, HOME] });
    expect(moves(b, 0, '5').map((m) => [m.changes[0]!.seat, m.changes[0]!.to])).toEqual([
      [0, 25],
      [1, 45],
      [2, 65],
    ]);
  });

  it('pushes your partner into Safe, never an opponent', () => {
    const omarTip = tipOf(2);
    const saraTip = tipOf(1);
    const b = board({ 0: [20, HOME, HOME, HOME], 1: [saraTip - 1, HOME, HOME, HOME], 2: [omarTip - 1, HOME, HOME, HOME] });
    const five = moves(b, 0, '5');
    expect(five.find((m) => m.changes[0]!.seat === 2)!.changes[0]!.to).toBe(SAFE + 3);
    // An opponent's 5 pushes Sara past her Safe entrance, onto her Base side: she must go round again.
    expect(five.find((m) => m.changes[0]!.seat === 1)!.changes[0]!.to).toBe((saraTip + 4) % TRACK);
  });
});

describe('the Jack', () => {
  it('swaps your marble with any other player\'s marble on the track', () => {
    const b = board({ 0: [20, 21, HOME, HOME], 1: [40, SAFE, HOME, HOME], 2: [HOME, HOME, HOME, 50] });
    const j = moves(b, 0, 'J').map((m) => m.changes.map((c) => `${c.seat}:${c.from}->${c.to}`).join(' '));
    expect(j).toEqual(['0:20->40 1:40->20', '0:20->50 2:50->20', '0:21->40 1:40->21', '0:21->50 2:50->21']);
  });
});

describe('the 7', () => {
  it('one marble 7, or split between two marbles', () => {
    const b = board({ 0: [20, 40, HOME, HOME] });
    const seven = moves(b, 0, '7');
    expect(seven.filter((m) => m.kind === 'forward').map((m) => m.changes[0]!.to)).toEqual([27, 47]);
    const splits = seven.filter((m) => m.kind === 'split');
    expect(splits).toHaveLength(6); // 1+6 … 6+1, each split once
    expect(splits[0]!.changes.map((c) => c.to)).toEqual([21, 46]);
  });

  it('both parts must be legal', () => {
    // second marble is 2 in front of the first: the first can only use 1, the second anything
    const b = board({ 0: [20, 22, HOME, HOME], 1: [24, HOME, HOME, HOME] });
    const sara = baseOf(1);
    const blocked = board({ 0: [sara - 3, sara + 1, HOME, HOME], 1: [sara, HOME, HOME, HOME] });
    expect(moves(blocked, 0, '7').some((m) => m.changes.some((c) => c.marble === 0 && c.to > sara))).toBe(false);
    expect(moves(b, 0, '7').length).toBeGreaterThan(0);
  });
});

describe('partners', () => {
  it('once all your marbles are in Safe, your cards move your partner\'s marbles', () => {
    const b = board({ 0: [SAFE, SAFE + 1, SAFE + 2, SAFE + 3], 2: [HOME, HOME, 50, HOME] });
    expect(controlled(b, 0)).toEqual([2]);
    expect(moves(b, 0, 'A').map((m) => m.changes[0])).toEqual([
      { seat: 2, marble: 0, from: HOME, to: baseOf(2) },
      { seat: 2, marble: 2, from: 50, to: 51 },
      { seat: 2, marble: 2, from: 50, to: 61 },
    ]);
  });
});

describe('marble numbers and picking on the phone', () => {
  it('a marble that comes out gets the lowest free number and keeps it until it goes Home', () => {
    expect(renumber([0, 0, 0, 0], [HOME, HOME, HOME, HOME])).toEqual([0, 0, 0, 0]);
    expect(renumber([0, 0, 0, 0], [5, HOME, HOME, HOME])).toEqual([1, 0, 0, 0]);
    expect(renumber([1, 0, 0, 0], [9, 5, HOME, HOME])).toEqual([1, 2, 0, 0]);
    expect(renumber([1, 2, 0, 0], [9, 12, 5, HOME])).toEqual([1, 2, 3, 0]);
    // Marble 1 is knocked Home: the others keep 2 and 3; the next one out takes 1.
    expect(renumber([1, 2, 3, 0], [HOME, 12, 5, HOME])).toEqual([0, 2, 3, 0]);
    expect(renumber([0, 2, 3, 0], [HOME, 12, 5, 5])).toEqual([0, 2, 3, 1]);
    // In Safe it is still on the board: it keeps its number.
    expect(renumber([0, 2, 3, 1], [HOME, SAFE, 5, 5])).toEqual([0, 2, 3, 1]);
  });

  it('each play is picked by its marble: Out, both halves of a 7, your own marble for a J, none for a 10 skip', () => {
    const b = board({ 0: [20, 40, HOME, HOME], 1: [60, HOME, HOME, HOME] });
    expect(moves(b, 0, 'A').filter((m) => m.kind === 'out').map(pickKeys)).toEqual([['home.0']]);
    expect(moves(b, 0, '8').map(pickKeys)).toEqual([['0.0'], ['0.1']]);
    expect(moves(b, 0, '7').find((m) => m.kind === 'split')!.changes.length).toBe(2);
    expect(pickKeys(moves(b, 0, '7').find((m) => m.kind === 'split')!)).toEqual(['0.0', '0.1']);
    expect(new Set(moves(b, 0, 'J').map((m) => pickKeys(m)[0]))).toEqual(new Set(['0.0', '0.1']));
    expect(moves(b, 0, '10').filter((m) => m.kind === 'skip').map(pickKeys)).toEqual([[]]);
    // A 5 can move an opponent's marble: it is picked by that marble.
    expect(moves(b, 0, '5').map(pickKeys).flat()).toContain('1.0');
  });
});

describe('the 7 with one marble out', () => {
  it('a lone marble cannot split the 7 with itself: it moves all 7 or the 7 cannot be played', () => {
    const b = board({ 0: [20, HOME, HOME, HOME] });
    const seven = moves(b, 0, '7');
    expect(seven.map((m) => m.kind)).toEqual(['forward']);
    expect(seven[0]!.changes[0]!.to).toBe(27);
  });

  it('3 from Safe with 4 holes: 7 overshoots the lane, so the 7 cannot move it; stuck → burn', () => {
    // Ali's Safe entrance is square 74 (the 17 before his Base); 3 steps to the first hole: standing on 72.
    const b = board({ 0: [72, HOME, HOME, HOME] });
    expect(moves(b, 0, '7')).toEqual([]);
    expect(legalMoves(b, 0, [card('7')]).map((m) => m.kind)).toEqual(['burn']);
    // A 6 still fits: 3 to the first hole, 3 more to the last.
    expect(targets(b, 0, '6')).toEqual([SAFE + 3]);
  });
});
