// The sounds of Quick Fix, as notes (played on the TV only). Kept in the middle of the range: small TV speakers have no bass.
import type { Note } from '@hush/sdk/sound';
import type { MachineKind } from './types.ts';

/** The last part of the clock: a warning once, then a soft tock. */
export const HURRY_SECONDS = 30;

/** Two fuses change places: clack, clunk. */
export const SWAP: readonly Note[] = [
  { freq: 420, at: 0, length: 0.06, wave: 'square', level: 0.14, slideTo: 210 },
  { freq: 240, at: 0.1, length: 0.1, wave: 'square', level: 0.18, slideTo: 110 },
  { freq: 900, at: 0.1, length: 0.04, wave: 'triangle', level: 0.16 },
];

/** Each bulb that comes on sings one step higher than the one before. */
const STEPS = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];
export function litNotes(bulb: number): Note[] {
  const freq = STEPS[Math.min(Math.max(bulb, 1), STEPS.length) - 1]!;
  return [
    { freq, at: 0, length: 0.3, wave: 'triangle', level: 0.32 },
    { freq: freq * 2, at: 0.05, length: 0.25, wave: 'sine', level: 0.12 },
  ];
}

export const WRONG: Record<MachineKind, readonly Note[]> = {
  // The engine coughs three times and dies.
  generator: [
    { freq: 170, at: 0, length: 0.14, wave: 'sawtooth', level: 0.26, slideTo: 100 },
    { freq: 150, at: 0.2, length: 0.14, wave: 'sawtooth', level: 0.24, slideTo: 90 },
    { freq: 130, at: 0.42, length: 0.45, wave: 'sawtooth', level: 0.24, slideTo: 55 },
  ],
  // All the bulbs go out, one after another.
  lights: [659.25, 523.25, 415.3, 311.13].map((freq, i) => ({ freq, at: i * 0.09, length: 0.16, wave: 'square' as const, level: 0.2, slideTo: freq * 0.8 })),
};

export const FIXED: Record<MachineKind, readonly Note[]> = {
  // The engine catches, speeds up, and a bell.
  generator: [
    ...[0, 1, 2, 3, 4, 5, 6].map((i) => ({ freq: 110 + i * 22, at: i * 0.1, length: 0.12, wave: 'sawtooth' as const, level: 0.2, slideTo: 150 + i * 26 })),
    { freq: 1046.5, at: 0.75, length: 0.25, wave: 'sine', level: 0.32 },
    { freq: 1567.98, at: 0.87, length: 0.5, wave: 'sine', level: 0.3 },
  ],
  // The whole string twinkles.
  lights: [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.51, 1567.98].map((freq, i) => ({ freq, at: i * 0.08, length: 0.28, wave: 'triangle' as const, level: 0.22 })),
};

export const HURRY: readonly Note[] = [0, 0.32].flatMap((at) => [
  { freq: 880, at, length: 0.12, wave: 'triangle' as const, level: 0.35 },
  { freq: 698.46, at: at + 0.13, length: 0.14, wave: 'triangle' as const, level: 0.35 },
]);
export const TOCK: readonly Note[] = [{ freq: 260, at: 0, length: 0.08, wave: 'sine', level: 0.3, slideTo: 130 }];

/** When each star pops up on the last screen; quickFix.css uses the same times (0.3s, then every 0.45s). */
const starAt = (star: number) => 0.3 + (star - 1) * 0.45;
/** A bell for each star, then a short fanfare, and a twinkle on top for a new best time. */
export function wonNotes(stars: 1 | 2 | 3, newBest: boolean): Note[] {
  const notes: Note[] = [];
  for (let star = 1; star <= stars; star++) notes.push({ freq: [783.99, 987.77, 1174.66][star - 1]!, at: starAt(star), length: 0.4, wave: 'sine', level: 0.34 });
  const end = starAt(stars) + 0.45;
  [523.25, 659.25, 783.99].forEach((freq, i) => notes.push({ freq, at: end + i * 0.12, length: 0.16, wave: 'triangle', level: 0.28 }));
  [1046.5, 659.25, 783.99].forEach((freq) => notes.push({ freq, at: end + 0.38, length: 0.9, wave: 'triangle', level: 0.18 }));
  if (newBest) [1318.51, 1567.98, 2093].forEach((freq, i) => notes.push({ freq, at: end + 0.75 + i * 0.1, length: 0.3, wave: 'sine', level: 0.16 }));
  return notes;
}

/** Out of time: the power runs down. */
export const LOST: readonly Note[] = [
  { freq: 440, at: 0, length: 1.1, wave: 'triangle', level: 0.3, slideTo: 90 },
  { freq: 330, at: 0.05, length: 1.05, wave: 'sawtooth', level: 0.09, slideTo: 68 },
  { freq: 196, at: 1.2, length: 0.35, wave: 'triangle', level: 0.28 },
];
