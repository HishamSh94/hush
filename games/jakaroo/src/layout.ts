// Where everything sits on the board drawing (a 1000 x 1000 square, centre 500,500), modelled on a
// real wooden Jakaroo board: an octagon; each player has 19 squares, the unnumbered Base in a corner,
// then 1 to 18: three squares inwards, a straight row, out to the edge, along the edge to the next
// Base. The four Safe holes branch off just before the player's own Base.
// Arm 0 (the first player) is at the bottom; arms go clockwise: bottom, left, top, right, so the
// second arm in 1 v 1 sits opposite at the top. Everything is drawn as the left side, then turned.
import { ARM, HOME, SAFE, TRACK, isSafe, tipOf, type MoveKind } from './engine.ts';

export const SIZE = 1000;
const C = SIZE / 2;
/** Octagon: distance from the centre to the middle of each side. */
export const BOARD_INNER = 465;
/** Hole spacing: straight steps and diagonal steps both 40. */
const V = 40;
const U = V / Math.SQRT2;

export type Point = readonly [number, number];

/** Quarter turns from the left side to arm `arm` (arm 0 is the bottom: three quarters). */
const quarters = (arm: number) => (((arm + 3) % 4) + 4) % 4;

/** Turns a left-side point (relative to the centre) to arm `arm`, clockwise on screen. */
function turn(arm: number, [dx, dy]: Point): Point {
  let x = dx;
  let y = dy;
  for (let i = 0; i < quarters(arm); i++) [x, y] = [-y, x];
  return [C + x, C + y];
}

/** The left side's 19 squares, relative to the centre: Base, then 1 to 18. */
const LEFT: Point[] = (() => {
  // The Base position that makes the four sides join up (see the steps below).
  let x = -8 * U - 3 * V;
  let y = 5 * U + 3 * V;
  const points: Point[] = [[x, y]];
  const step = (dx: number, dy: number, n: number) => {
    for (let i = 0; i < n; i++) points.push([(x += dx), (y += dy)]);
  };
  step(U, -U, 4); // 1-4: inwards
  step(0, -V, 6); // 5-10: the straight row
  step(-U, -U, 5); // 11-15: out to the edge
  step(U, -U, 3); // 16-18: along the edge, towards the next Base
  return points;
})();

/** The 76 track squares, in playing order: arm a's Base is square a * 19. */
export const TRACK_POINTS: Point[] = (() => {
  const points: Point[] = [];
  for (let arm = 0; arm < 4; arm++) for (const p of LEFT) points.push(turn(arm, p));
  if (points.length !== TRACK || LEFT.length !== ARM) throw new Error('board layout');
  return points;
})();

/** The number printed beside a square (Bases have none). */
export const squareNumber = (square: number) => square % ARM;

/** Safe hole `hole` (0 = the first one) of an arm's lane, starting beside the square before its Base. */
export function lanePoint(arm: number, hole: number): Point {
  const [bx, by] = LEFT[0]!;
  return turn(arm, [bx + 3 * U + hole * U, by + U - hole * U]);
}

/** The Home pocket with the marbles: beside the straight row, close to the Base. */
export const pocketPoint = (arm: number): Point => turn(arm, [-372, 60]);

/** Spot `i` of `count` marbles in a Home pocket. */
export function homeSpot(arm: number, i: number, count: number): Point {
  const [x, y] = pocketPoint(arm);
  if (count <= 2) return [x + (i === 0 ? -20 : 20), y];
  return [x + (i % 2 ? 20 : -20), y + (i < 2 ? -20 : 20)];
}

/** Where a marble is drawn. */
export function marblePoint(arm: number, pos: number, index: number, count: number): Point {
  if (pos === HOME) return homeSpot(arm, index, count);
  if (pos >= SAFE) return lanePoint(arm, pos - SAFE);
  return TRACK_POINTS[pos]!;
}

/** The player's name and avatar: under the Home pocket (on the bottom side, beside it: no room below). */
export function labelPoint(arm: number): Point {
  const [x, y] = pocketPoint(arm);
  return quarters(arm) === 3 ? [x - 165, y] : [x, y + 92];
}

/** The octagon's corners. */
export const OCTAGON: Point[] = Array.from({ length: 8 }, (_, i) => {
  const a = Math.PI / 8 + (i * Math.PI) / 4;
  const r = BOARD_INNER / Math.cos(Math.PI / 8);
  return [C + r * Math.cos(a), C + r * Math.sin(a)];
});

/** The tray in the middle, where the played card lands. */
export const TRAY: Point[] = OCTAGON.map(([x, y]) => [C + (x - C) * 0.34, C + (y - C) * 0.34]);

/**
 * The squares a marble hops over, from where it was to where it lands (both included), so the TV can
 * hop it square by square. A marble that comes out of Home or swaps places just slides: [from, to].
 */
export function hopPath(arm: number, from: number, to: number, kind: MoveKind): number[] {
  if (from === HOME || to === HOME || kind === 'out' || kind === 'swap') return [from, to];
  const path = [from];
  let pos = from;
  const dir = kind === 'back' ? -1 : 1;
  for (let i = 0; i < 40 && pos !== to; i++) {
    if (isSafe(pos)) pos += 1;
    else if (dir === 1 && pos === tipOf(arm) && isSafe(to)) pos = SAFE;
    else pos = (pos + dir + TRACK) % TRACK;
    path.push(pos);
  }
  return pos === to ? path : [from, to];
}
