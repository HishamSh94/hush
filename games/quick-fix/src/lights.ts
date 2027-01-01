// The party lights: the TV flashes a row of shapes. Each shape means one coloured button; the clues on the phones
// say which. The buttons must be pressed in the order of the row.
import { FUSES, type Fuse } from './generator.ts';
import { deal, shuffle, type Hand, type Rnd } from './hands.ts';

/** The flashing shapes are the same five as the fuses (drawn without colour, so they do not hint at a button). */
export type Shape = Fuse;
export const COLOURS = ['red', 'green', 'yellow', 'purple', 'white'] as const;
export type Colour = (typeof COLOURS)[number];

export interface LightClue {
  kind: 'means';
  a: Shape;
  colour: Colour;
}

export interface Lights {
  /** What the TV flashes, in order. Never the same shape twice in a row. */
  row: Shape[];
  /** The buttons to press, in order (never sent to a screen while playing). */
  answer: Colour[];
  clues: LightClue[];
}

/** How many flashes, by level (0 easy, 1 hard). */
export const ROW_LENGTH = [4, 6] as const;

/**
 * New lights. On the hard level one shape has no clue: it is the colour nobody mentions. (Not with 10 players or
 * more, who would not all have something then. With 11 and 12, one or two clues are on two phones.)
 */
export function makeLights(level: number, players: number, rnd: Rnd): Lights {
  const hard = level > 0;
  const colours = shuffle(COLOURS, rnd);
  const colourOf = new Map(FUSES.map((shape, i) => [shape, colours[i]!]));
  const missing = hard && players + 1 <= FUSES.length + COLOURS.length ? FUSES[Math.min(4, Math.floor(rnd() * 5))]! : null;
  const spare = Math.max(0, players - FUSES.length - COLOURS.length);
  const length = ROW_LENGTH[hard ? 1 : 0];
  // First different shapes (the one without a clue always among them), then any that is not the same as its neighbours.
  const first = shuffle(FUSES, rnd).slice(0, Math.min(length, FUSES.length));
  if (missing && !first.includes(missing)) first[0] = missing;
  const row = [...first];
  while (row.length < length) row.push(shuffle(FUSES.filter((s) => s !== row.at(-1)), rnd)[0]!);
  return {
    row,
    answer: row.map((s) => colourOf.get(s)!),
    clues: shuffle([...FUSES.filter((s) => s !== missing), ...shuffle(FUSES, rnd).slice(0, spare)].map((a) => ({ kind: 'means' as const, a, colour: colourOf.get(a)! })), rnd),
  };
}

/** Knowing which button your own clue is about makes talking unnecessary: avoid it. */
const cost = (h: Hand) => h.clues.filter((c) => c.kind === 'means' && h.colours.includes(c.colour)).length;

export const dealLights = (clues: readonly LightClue[], ids: readonly string[], rnd: Rnd) =>
  deal(clues, COLOURS.map((colour) => ({ colour })), ids, rnd, cost);
