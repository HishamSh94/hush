// Where everything sits on the board drawing (a 1000 x 1000 square, centre 500,500).
// Same layout as docs/games/jakaroo-board.svg. Arm 0 points up; arms go clockwise.
import { ARM, HOME, SAFE, TRACK } from './engine.ts';

export const SIZE = 1000;
const C = SIZE / 2;
const GAP = 40; // between holes

export type Point = readonly [number, number];

/** A point on arm `arm`: u = sideways (-1 left, +1 right facing outward), r = distance from the centre. */
export function onArm(arm: number, u: number, r: number): Point {
  const a = (arm * Math.PI) / 2;
  const x = u * GAP;
  const y = -r;
  return [C + x * Math.cos(a) - y * Math.sin(a), C + x * Math.sin(a) + y * Math.cos(a)];
}

const COLUMN = [190, 230, 270, 310, 350, 390, 430];

/** The 76 track squares, in playing order. */
export const TRACK_POINTS: Point[] = (() => {
  const points: Point[] = [];
  for (let arm = 0; arm < 4; arm++) {
    for (const r of COLUMN) points.push(onArm(arm, -1, r));
    points.push(onArm(arm, 0, 430));
    for (const r of [...COLUMN].reverse()) points.push(onArm(arm, 1, r));
    const from = onArm(arm, 1, 190);
    const to = onArm((arm + 1) % 4, -1, 190);
    for (let i = 1; i <= 4; i++) {
      const t = i / 5;
      const mx = from[0] + (to[0] - from[0]) * t;
      const my = from[1] + (to[1] - from[1]) * t;
      const dx = mx - C;
      const dy = my - C;
      const d = Math.hypot(dx, dy);
      const bow = 18 * Math.sin(Math.PI * t);
      points.push([mx + (dx / d) * bow, my + (dy / d) * bow]);
    }
  }
  if (points.length !== TRACK || points.length !== 4 * ARM) throw new Error('board layout');
  return points;
})();

/** Safe hole `hole` (0 = next to the tip) of an arm's lane. */
export const lanePoint = (arm: number, hole: number): Point => onArm(arm, 0, 390 - hole * 40);

/** The Home pocket: in the corner after the arm. */
export function pocketPoint(arm: number): Point {
  const a = (arm * Math.PI) / 2 + Math.PI / 4;
  return [C + 330 * Math.sin(a), C - 330 * Math.cos(a)];
}

/** Spot `i` of `count` marbles in a Home pocket. */
export function homeSpot(arm: number, i: number, count: number): Point {
  const [x, y] = pocketPoint(arm);
  if (count <= 2) return [x + (i === 0 ? -22 : 22), y];
  return [x + (i % 2 ? 22 : -22), y + (i < 2 ? -22 : 22)];
}

/** Where a marble is drawn. */
export function marblePoint(arm: number, pos: number, index: number, count: number): Point {
  if (pos === HOME) return homeSpot(arm, index, count);
  if (pos >= SAFE) return lanePoint(arm, pos - SAFE);
  return TRACK_POINTS[pos]!;
}

/** The name label beside each Safe lane (on the side away from its own pocket). */
export const labelPoint = (arm: number): Point => onArm(arm, -3.9, 392);
