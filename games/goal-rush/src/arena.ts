// Goal Rush's arena and ball physics as plain maths (no timers, no screens), so it can be tested.
// The arena is an octagon in a 1000 x 1000 square (centre 500,500). The four straight sides hold the
// goals: arm 0 at the bottom, 1 on the left, 2 at the top, 3 on the right (clockwise, like Jakaroo).
// The four corner sides are always walls; a goal whose player is out (or has no player) is a wall too.
// Each player's paddle slides along their goal line.

export type Vec = { x: number; y: number };

export const SIZE = 1000;
export const C = 500;
/** Centre to the middle of each side. */
export const APOTHEM = 430;
/** Half a side's length (octagon: apothem x tan 22.5°). */
export const HALF_SIDE = APOTHEM * Math.tan(Math.PI / 8);
/** Half the goal mouth's width. */
export const GOAL_HALF = 125;
/** Where the paddles slide: this far from the centre. */
export const PADDLE_LINE = APOTHEM - 30;
/** Half a paddle's length, and its thickness (a rounded bar: radius). */
export const PADDLE_HALF = 50;
export const PADDLE_RADIUS = 12;
/** How far a paddle may slide from the middle of its goal (it can cover the goal and touch the posts). */
export const PADDLE_RANGE = GOAL_HALF - PADDLE_HALF + 18;
/** Paddle speed, squares per second. */
export const PADDLE_SPEED = 560;
export const BALL_RADIUS = 16;
/** Ball speeds, squares per second. */
export const START_SPEED = 420;
export const MAX_SPEED = 950;
export const SHOT_SPEED = 1080;
/** A Shoot only works when the ball is this close to the middle of your paddle. */
export const SHOT_REACH = 95;

/** Outward direction of an arm's goal side (bottom, left, top, right). */
export const NORMALS: readonly Vec[] = [
  { x: 0, y: 1 },
  { x: -1, y: 0 },
  { x: 0, y: -1 },
  { x: 1, y: 0 },
];
/**
 * The direction a paddle slides for "+1". Everyone looks at the same TV, so it follows the screen:
 * top and bottom goals slide right for +1 (◀ ▶ buttons), left and right goals slide down (▲ ▼ buttons).
 */
export const TANGENTS: readonly Vec[] = [
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
];

export const add = (a: Vec, b: Vec): Vec => ({ x: a.x + b.x, y: a.y + b.y });
export const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y });
export const mul = (a: Vec, k: number): Vec => ({ x: a.x * k, y: a.y * k });
export const dot = (a: Vec, b: Vec) => a.x * b.x + a.y * b.y;
export const len = (a: Vec) => Math.hypot(a.x, a.y);
export const norm = (a: Vec): Vec => {
  const l = len(a) || 1;
  return { x: a.x / l, y: a.y / l };
};
export const rotate = (a: Vec, angle: number): Vec => ({
  x: a.x * Math.cos(angle) - a.y * Math.sin(angle),
  y: a.x * Math.sin(angle) + a.y * Math.cos(angle),
});
const CENTRE: Vec = { x: C, y: C };

/** A point on an arm's side: `along` from the middle of the side, `out` from the centre. */
export function sidePoint(arm: number, along: number, out = APOTHEM): Vec {
  return add(add(CENTRE, mul(NORMALS[arm]!, out)), mul(TANGENTS[arm]!, along));
}

/** The octagon's 8 corners, clockwise from the bottom side's right end. */
export const CORNERS: Vec[] = Array.from({ length: 8 }, (_, i) => {
  const angle = Math.PI / 2 - Math.PI / 8 - (i * Math.PI) / 4; // screen y points down
  const r = APOTHEM / Math.cos(Math.PI / 8);
  return { x: C + r * Math.cos(angle), y: C + r * Math.sin(angle) };
});

export interface Segment {
  a: Vec;
  b: Vec;
}

/** Every wall: the four corner sides, the posts beside each open goal, and closed goals. */
export function walls(open: readonly boolean[]): Segment[] {
  const list: Segment[] = [];
  for (let arm = 0; arm < 4; arm++) {
    const ends = [sidePoint(arm, -HALF_SIDE), sidePoint(arm, HALF_SIDE)];
    if (open[arm]) {
      list.push({ a: ends[0]!, b: sidePoint(arm, -GOAL_HALF) }, { a: sidePoint(arm, GOAL_HALF), b: ends[1]! });
    } else list.push({ a: ends[0]!, b: ends[1]! });
  }
  // The corner sides: from the end of each straight side to the start of the next one.
  const allEnds = [0, 1, 2, 3].map((arm) => [sidePoint(arm, -HALF_SIDE), sidePoint(arm, HALF_SIDE)] as const);
  for (const [i, j] of [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 0],
  ] as const) {
    // Join the nearest ends of the two neighbouring straight sides.
    let best: Segment | null = null;
    for (const a of allEnds[i]!) for (const b of allEnds[j]!) if (!best || len(sub(a, b)) < len(sub(best.a, best.b))) best = { a, b };
    list.push(best!);
  }
  return list;
}

/** The closest point to `p` on a segment. */
export function closest(p: Vec, s: Segment): Vec {
  const ab = sub(s.b, s.a);
  const t = Math.max(0, Math.min(1, dot(sub(p, s.a), ab) / (dot(ab, ab) || 1)));
  return add(s.a, mul(ab, t));
}

/** A paddle as a segment (its middle at `pos` along its goal). */
export function paddleSegment(arm: number, pos: number): Segment {
  return { a: sidePoint(arm, pos - PADDLE_HALF, PADDLE_LINE), b: sidePoint(arm, pos + PADDLE_HALF, PADDLE_LINE) };
}

export interface Ball {
  id: number;
  p: Vec;
  v: Vec;
  /** The arm that touched it last (-1: nobody yet). */
  last: number;
}

/**
 * Bounces a ball off a wall (a segment with thickness `radius`). Returns true if it hit.
 * Only when moving into the wall, so a ball can never get stuck inside one.
 */
export function bounce(ball: Ball, s: Segment, radius = 0): boolean {
  const q = closest(ball.p, s);
  const d = sub(ball.p, q);
  const dist = len(d);
  const reach = BALL_RADIUS + radius;
  if (dist >= reach) return false;
  const n = dist > 0.001 ? mul(d, 1 / dist) : mul(norm(sub({ x: C, y: C }, ball.p)), 1);
  ball.p = add(q, mul(n, reach));
  const into = dot(ball.v, n);
  if (into < 0) ball.v = sub(ball.v, mul(n, 2 * into));
  return true;
}

/**
 * A paddle hit: the ball goes back into the arena. Where it hits the paddle sets the angle (the middle
 * sends it straight, the ends send it off at up to 55°), a little faster each time. `spin`: a small random
 * turn (radians), so two paddles that stand still can never rally the ball straight back and forth for ever.
 */
export function paddleBounce(ball: Ball, arm: number, pos: number, speed: number, spin = 0): boolean {
  const seg = paddleSegment(arm, pos);
  const q = closest(ball.p, seg);
  if (len(sub(ball.p, q)) >= BALL_RADIUS + PADDLE_RADIUS) return false;
  const n = NORMALS[arm]!;
  // Coming from behind the paddle (inside the goal): just a wall.
  if (dot(sub(ball.p, sidePoint(arm, 0, PADDLE_LINE)), n) > 0) return bounce(ball, seg, PADDLE_RADIUS);
  const offset = Math.max(-1, Math.min(1, dot(sub(ball.p, sidePoint(arm, pos, PADDLE_LINE)), TANGENTS[arm]!) / PADDLE_HALF));
  const angle = offset * 0.96 + spin;
  const dir = norm(add(mul(n, -Math.cos(angle)), mul(TANGENTS[arm]!, Math.sin(angle))));
  ball.v = mul(dir, Math.min(MAX_SPEED, Math.max(speed, len(ball.v) * 1.04)));
  ball.p = add(q, mul(n, -(BALL_RADIUS + PADDLE_RADIUS + 0.5)));
  ball.last = arm;
  return true;
}

/** Which open goal a ball has gone into (fully past the goal line), or -1. */
export function goalOf(ball: Ball, open: readonly boolean[]): number {
  for (let arm = 0; arm < 4; arm++) {
    if (!open[arm]) continue;
    const rel = sub(ball.p, { x: C, y: C });
    if (dot(rel, NORMALS[arm]!) > APOTHEM + BALL_RADIUS && Math.abs(dot(rel, TANGENTS[arm]!)) < GOAL_HALF + BALL_RADIUS) return arm;
  }
  return -1;
}

/** True if the ball escaped the arena somehow (it should never): it is put back in the middle. */
export function lost(ball: Ball): boolean {
  return len(sub(ball.p, { x: C, y: C })) > APOTHEM / Math.cos(Math.PI / 8) + 120;
}

/**
 * Where a ball will cross an arm's paddle line, along the goal (for the computer), if it is heading
 * that way; null if not. Ignores bounces.
 */
export function crossing(ball: Ball, arm: number): { along: number; time: number } | null {
  const n = NORMALS[arm]!;
  const towards = dot(ball.v, n);
  if (towards <= 1) return null;
  const rel = sub(ball.p, { x: C, y: C });
  const time = (PADDLE_LINE - BALL_RADIUS - dot(rel, n)) / towards;
  if (time < 0) return null;
  return { along: dot(add(rel, mul(ball.v, time)), TANGENTS[arm]!), time };
}
