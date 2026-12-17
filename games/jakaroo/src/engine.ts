// Jakaroo's rules as plain logic (no timers, no screens): the board, the cards, and every legal move.
// rules.ts runs turns and timers around this; bot.ts picks moves for the computer.
// Design: docs/games/jakaroo-design.md.

// ---------- Board ----------

/** Track squares in the loop, played clockwise. */
export const TRACK = 76;
/** Each arm's part of the track: its Base (unnumbered, in a corner), then squares 1 to 18. */
export const ARM = 19;
/** A marble's position: HOME, a track square 0..75, or SAFE + hole (0 = the first hole, next to the Safe entrance). */
export const HOME = -1;
export const SAFE = 100;

/** The square a marble lands on when it comes out: the corner square at the start of the arm. */
export const baseOf = (arm: number) => arm * ARM;
/**
 * The Safe entrance: the previous player's square 17, two before the player's own Base. From here a
 * marble turns into its Safe lane: your own cards can never take it on to 18. Only an opponent's 5 can
 * push it past, onto 18 or beyond; from there it carries on round the board, through its Base (unless a
 * marble standing on that Base blocks it).
 */
export const tipOf = (arm: number) => (arm * ARM + TRACK - 2) % TRACK;
export const isTrack = (pos: number) => pos >= 0 && pos < TRACK;
export const isSafe = (pos: number) => pos >= SAFE;

/** Steps from a track square to the first Safe hole of that arm's lane. */
export function stepsToSafe(pos: number, arm: number): number {
  return ((tipOf(arm) - pos + TRACK) % TRACK) + 1;
}

// ---------- Cards ----------

export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const;
export type Rank = (typeof RANKS)[number];
export const SUITS = ['S', 'H', 'D', 'C'] as const;
export type Suit = (typeof SUITS)[number];
export interface Card {
  rank: Rank;
  suit: Suit;
}

export function newDeck(): Card[] {
  return SUITS.flatMap((suit) => RANKS.map((rank) => ({ rank, suit })));
}

/** Plain forward moves: how far each card goes. */
const FORWARD: Partial<Record<Rank, number>> = { '2': 2, '3': 3, '6': 6, '8': 8, '9': 9, Q: 12 };

// ---------- State ----------

export interface Seat {
  /** Player id, or 'cpu' for the computer. */
  id: string;
  name: string;
  arm: number;
  team: 0 | 1;
  /** One position per marble. */
  marbles: number[];
}

export interface Board {
  seats: Seat[];
  /** Safe holes per lane (4, or 2 in a short game). */
  holes: number;
}

export interface MarbleRef {
  seat: number;
  marble: number;
}

/** One marble's move inside a play, for the screens (and to apply it). */
export interface Change extends MarbleRef {
  from: number;
  to: number;
}

export type MoveKind = 'out' | 'forward' | 'back' | 'swap' | 'split' | 'skip' | 'burn';

/** A complete play: the card, and everything that happens. */
export interface Move {
  /** Index of the card in the player's hand. */
  card: number;
  kind: MoveKind;
  /** Moves of the playing team's (or moved) marbles, in order. */
  changes: Change[];
  /** Marbles knocked back Home, in the order they were hit. */
  knocked: MarbleRef[];
  /** 'skip': the seat that loses its next turn. */
  skip?: number;
  /** Squares moved ('forward'/'back'), or the two parts of a 7 ('split'). */
  steps?: number[];
}

export function cloneBoard(board: Board): Board {
  return { holes: board.holes, seats: board.seats.map((s) => ({ ...s, marbles: [...s.marbles] })) };
}

/** Which marble stands on a track square or in a Safe hole (Safe holes belong to one seat). */
function occupant(board: Board, pos: number, laneSeat = -1): MarbleRef | null {
  for (let seat = 0; seat < board.seats.length; seat++) {
    if (isSafe(pos) && seat !== laneSeat) continue;
    const marble = board.seats[seat]!.marbles.indexOf(pos);
    if (marble >= 0) return { seat, marble };
  }
  return null;
}

/** A marble standing on its own Base: nobody can pass it, land on it, swap it or move it. */
export function onOwnBase(board: Board, ref: MarbleRef): boolean {
  const seat = board.seats[ref.seat]!;
  return seat.marbles[ref.marble] === baseOf(seat.arm);
}

export function teamDone(board: Board, team: number): boolean {
  return board.seats.filter((s) => s.team === team).every((s) => s.marbles.every(isSafe));
}

/** The seats whose marbles this seat moves: its own, or its partner's once all its own are in Safe. */
export function controlled(board: Board, seat: number): number[] {
  const me = board.seats[seat]!;
  if (!me.marbles.every(isSafe)) return [seat];
  const partner = board.seats.findIndex((s, i) => i !== seat && s.team === me.team);
  return partner >= 0 && !board.seats[partner]!.marbles.every(isSafe) ? [partner] : [];
}

interface Walk {
  to: number;
  knocked: MarbleRef[];
}

/**
 * Walks one marble `steps` squares (dir 1 forward, -1 back), checking every square on the way.
 * Returns null if the move is not allowed: no half moves.
 *  - it can't pass or land on a marble of the same seat, or any marble on its own Base;
 *  - forward, at its own Safe entrance it must turn into its Safe lane: exact count, no passing the
 *    marbles already inside. It can never run on past the entrance, except with noSafe (an opponent's 5),
 *    which pushes it past the entrance onto its Base side, to go round again;
 *  - it knocks out the marble it lands on (and with sweep, every marble it passes: the King).
 */
export function walk(board: Board, ref: MarbleRef, steps: number, dir: 1 | -1, opts: { sweep?: boolean; noSafe?: boolean } = {}): Walk | null {
  const seat = board.seats[ref.seat]!;
  let pos = seat.marbles[ref.marble]!;
  if (pos === HOME || steps <= 0) return null;
  if (isSafe(pos) && dir === -1) return null;
  const knocked: MarbleRef[] = [];
  for (let i = 1; i <= steps; i++) {
    let next: number;
    if (isSafe(pos)) next = pos + 1;
    else if (dir === 1 && pos === tipOf(seat.arm) && !opts.noSafe) next = SAFE;
    else next = (pos + dir + TRACK) % TRACK;

    if (isSafe(next)) {
      if (next - SAFE >= board.holes) return null; // past the end of the lane
      if (occupant(board, next, ref.seat)) return null; // can't pass your own marble
    } else {
      const other = occupant(board, next);
      if (other) {
        if (other.seat === ref.seat) return null; // never pass or land on your own marble
        if (onOwnBase(board, other)) return null; // a marble on its Base blocks everyone
        if (i === steps || opts.sweep) knocked.push(other);
      }
    }
    pos = next;
  }
  return { to: pos, knocked };
}

/** Applies a move's changes and knock-outs to the board. */
export function applyMove(board: Board, move: Move): void {
  for (const k of move.knocked) board.seats[k.seat]!.marbles[k.marble] = HOME;
  for (const c of move.changes) board.seats[c.seat]!.marbles[c.marble] = c.to;
}

/** Puts a walk on a copy of the board (for the second part of a 7). */
function afterWalk(board: Board, ref: MarbleRef, w: Walk): Board {
  const copy = cloneBoard(board);
  for (const k of w.knocked) copy.seats[k.seat]!.marbles[k.marble] = HOME;
  copy.seats[ref.seat]!.marbles[ref.marble] = w.to;
  return copy;
}

/** All marbles of these seats that stand on the track or in Safe (can move). */
function movable(board: Board, seats: number[]): MarbleRef[] {
  return seats.flatMap((seat) =>
    board.seats[seat]!.marbles.flatMap((pos, marble) => (pos === HOME ? [] : [{ seat, marble }])),
  );
}

/** The next seat in turn order (clockwise by arm). */
export function nextSeat(board: Board, seat: number): number {
  const order = board.seats.map((s, i) => ({ i, arm: s.arm })).sort((a, b) => a.arm - b.arm);
  const at = order.findIndex((o) => o.i === seat);
  return order[(at + 1) % order.length]!.i;
}

function stepMove(board: Board, card: number, kind: 'forward' | 'back', ref: MarbleRef, steps: number, opts: { sweep?: boolean; noSafe?: boolean } = {}): Move | null {
  const w = walk(board, ref, steps, kind === 'forward' ? 1 : -1, opts);
  if (!w) return null;
  const from = board.seats[ref.seat]!.marbles[ref.marble]!;
  return { card, kind, changes: [{ ...ref, from, to: w.to }], knocked: w.knocked, steps: [steps] };
}

function outMoves(board: Board, card: number, seats: number[]): Move[] {
  const moves: Move[] = [];
  for (const seat of seats) {
    const s = board.seats[seat]!;
    const marble = s.marbles.indexOf(HOME);
    if (marble < 0) continue;
    const base = baseOf(s.arm);
    const there = occupant(board, base);
    if (there && there.seat === seat) continue; // your own marble is still on your Base
    moves.push({ card, kind: 'out', changes: [{ seat, marble, from: HOME, to: base }], knocked: there ? [there] : [] });
  }
  return moves;
}

/** Every legal way to play one card. */
export function movesForCard(board: Board, seat: number, card: Card, cardIndex: number): Move[] {
  const mine = controlled(board, seat);
  const own = movable(board, mine);
  const fwd = (steps: number, opts?: { sweep?: boolean }) =>
    own.map((ref) => stepMove(board, cardIndex, 'forward', ref, steps, opts)).filter((m): m is Move => m !== null);
  const team = board.seats[seat]!.team;

  switch (card.rank) {
    case 'A':
      return [...outMoves(board, cardIndex, mine), ...fwd(1), ...fwd(11)];
    case 'K':
      return [...outMoves(board, cardIndex, mine), ...fwd(13, { sweep: true })];
    case '4':
      return own
        .filter((ref) => isTrack(board.seats[ref.seat]!.marbles[ref.marble]!))
        .map((ref) => stepMove(board, cardIndex, 'back', ref, 4))
        .filter((m): m is Move => m !== null);
    case '10':
      return [...fwd(10), { card: cardIndex, kind: 'skip', changes: [], knocked: [], skip: nextSeat(board, seat) }];
    case '5': {
      // Any marble on the track: yours, your partner's or an opponent's (not one standing on its own
      // Base, unless it's yours). Only your team's marbles can be pushed into Safe.
      const moves: Move[] = [];
      for (let s = 0; s < board.seats.length; s++) {
        const theirs = !mine.includes(s);
        for (const ref of movable(board, [s])) {
          const pos = board.seats[s]!.marbles[ref.marble]!;
          if (theirs && (!isTrack(pos) || onOwnBase(board, ref))) continue;
          const noSafe = board.seats[s]!.team !== team;
          const m = stepMove(board, cardIndex, 'forward', ref, 5, { noSafe });
          if (m) moves.push(m);
        }
      }
      return moves;
    }
    case '7': {
      const moves = fwd(7);
      const seen = new Set<string>();
      for (const first of own) {
        for (const second of own) {
          if (first.seat === second.seat && first.marble === second.marble) continue;
          for (let a = 1; a <= 6; a++) {
            const w1 = walk(board, first, a, 1);
            if (!w1) continue;
            const after = afterWalk(board, first, w1);
            if (after.seats[second.seat]!.marbles[second.marble] === HOME) continue; // knocked by the first part
            const w2 = walk(after, second, 7 - a, 1);
            if (!w2) continue;
            const from1 = board.seats[first.seat]!.marbles[first.marble]!;
            const from2 = after.seats[second.seat]!.marbles[second.marble]!;
            const changes = [
              { ...first, from: from1, to: w1.to },
              { ...second, from: from2, to: w2.to },
            ];
            const key = changes.map((c) => `${c.seat}.${c.marble}:${c.to}`).sort().join('|');
            if (seen.has(key)) continue;
            seen.add(key);
            moves.push({ card: cardIndex, kind: 'split', changes, knocked: [...w1.knocked, ...w2.knocked], steps: [a, 7 - a] });
          }
        }
      }
      return moves;
    }
    case 'J': {
      const moves: Move[] = [];
      for (const ref of own) {
        const pos = board.seats[ref.seat]!.marbles[ref.marble]!;
        if (!isTrack(pos) || onOwnBase(board, ref)) continue;
        for (let s = 0; s < board.seats.length; s++) {
          if (s === ref.seat) continue; // never two of the same player's marbles
          board.seats[s]!.marbles.forEach((other, marble) => {
            if (!isTrack(other) || onOwnBase(board, { seat: s, marble })) return;
            moves.push({
              card: cardIndex,
              kind: 'swap',
              changes: [
                { ...ref, from: pos, to: other },
                { seat: s, marble, from: other, to: pos },
              ],
              knocked: [],
            });
          });
        }
      }
      return moves;
    }
    default:
      return fwd(FORWARD[card.rank]!);
  }
}

/** Every legal play for a hand. If no card can move anything, every card can be burned instead. */
export function legalMoves(board: Board, seat: number, hand: Card[]): Move[] {
  const moves = hand.flatMap((card, i) => movesForCard(board, seat, card, i));
  return moves.length > 0 ? moves : burnMoves(hand);
}

export function burnMoves(hand: Card[]): Move[] {
  return hand.map((_, card) => ({ card, kind: 'burn' as const, changes: [], knocked: [] }));
}

/**
 * The numbers on a player's marbles: 0 at Home; a marble that comes out gets the lowest number not used
 * by their other marbles on the board, and keeps it until it is knocked back Home. With three out: 1, 2, 3.
 */
export function renumber(previous: readonly number[], marbles: readonly number[]): number[] {
  const next = marbles.map((pos, i) => (pos === HOME ? 0 : (previous[i] ?? 0)));
  next.forEach((n, i) => {
    if (n !== 0 || marbles[i] === HOME) return;
    let free = 1;
    while (next.includes(free)) free++;
    next[i] = free;
  });
  return next;
}

/**
 * Which marble a play is picked by on the phone: "seat.marble" for a marble on the board, "home.seat" for
 * bringing one out. A 7 split belongs to both its marbles, a J to the player's own marble; a 10 skip and a
 * burn to none.
 */
export function pickKeys(move: Move): string[] {
  const c = move.changes;
  switch (move.kind) {
    case 'out':
      return [`home.${c[0]!.seat}`];
    case 'split':
      return c.map((x) => `${x.seat}.${x.marble}`);
    case 'forward':
    case 'back':
    case 'swap':
      return [`${c[0]!.seat}.${c[0]!.marble}`];
    default:
      return [];
  }
}
