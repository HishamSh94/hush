// "Pop Party", the Hush Party look: cream paper, dark ink outlines, hard shadows, four bright tones.
// The colours themselves live in pop.css (CSS variables); this file only holds the helpers code needs.

/** The four bright tones, in the order seats and room-code letters use them. */
export const TONES = ['coral', 'teal', 'yellow', 'lavender'] as const;
export type Tone = (typeof TONES)[number];

/** Seat 1 is coral, seat 2 teal, seat 3 yellow, seat 4 lavender, seat 5 coral again… */
export function seatTone(seat: number): Tone {
  return TONES[(((seat - 1) % TONES.length) + TONES.length) % TONES.length]!;
}

/** CSS class that paints an element in a tone, e.g. "tone-coral". */
export const toneClass = (tone: Tone) => `tone-${tone}`;
