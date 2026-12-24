// The five fuses: each has its own drawing and colour, so nobody has to rely on colour alone.
import type { Fuse } from './generator.ts';

const FACE: Record<Fuse, { fill: string; d: string }> = {
  star: { fill: 'var(--yellow)', d: 'M50 9 L62 37 L92 40 L69 60 L76 90 L50 74 L24 90 L31 60 L8 40 L38 37 Z' },
  moon: { fill: 'var(--lavender)', d: 'M62 10 A41 41 0 1 0 90 68 A34 34 0 0 1 62 10 Z' },
  heart: { fill: 'var(--coral)', d: 'M50 88 C10 60 6 40 12 27 C20 11 42 12 50 30 C58 12 80 11 88 27 C94 40 90 60 50 88 Z' },
  drop: { fill: 'var(--teal)', d: 'M50 8 C64 32 80 46 80 63 A30 30 0 0 1 20 63 C20 46 36 32 50 8 Z' },
  cloud: { fill: 'var(--card-face)', d: 'M28 80 A20 20 0 0 1 23 41 A25 25 0 0 1 70 34 A23 23 0 0 1 75 80 Z' },
};

/** `plain`: without its colour (the party lights: there a shape's colour would look like a clue). */
export function FuseIcon({ fuse, plain }: { fuse: Fuse; plain?: boolean }) {
  const { fill, d } = FACE[fuse];
  return (
    <svg className="qf-icon" viewBox="0 0 100 100" aria-hidden="true">
      <path d={d} fill={plain ? 'var(--on-tone)' : fill} stroke="var(--ink)" strokeWidth="6" strokeLinejoin="round" />
    </svg>
  );
}

export function StarIcon({ on }: { on: boolean }) {
  return (
    <svg className={`qf-star ${on ? 'on' : ''}`} viewBox="0 0 100 100" aria-hidden="true">
      <path d={FACE.star.d} fill={on ? 'var(--yellow)' : 'none'} stroke={on ? 'var(--ink)' : 'var(--ink-faint)'} strokeWidth="6" strokeLinejoin="round" />
    </svg>
  );
}
