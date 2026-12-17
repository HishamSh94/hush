// The frame for a game's picture (the phone's game grid and the TV lobby slideshow).
// Each game draws its own picture in games/<id>/src/Art.tsx, inside this frame, in the "Sticker" style:
// ink outlines, theme colours only (CSS variables, so night mode works), no words (they would need two languages).
import type { ReactNode } from 'react';

/** Outline props for shapes: <circle {...LINE} …/>. */
export const LINE = {
  stroke: 'var(--ink)',
  strokeWidth: 3,
  strokeLinejoin: 'round',
  strokeLinecap: 'round',
} as const;

/** A 160 × 120 picture on a coloured background. Decorative: the game's name is always written next to it. */
export function GameArtFrame({ background, children }: { background: string; children: ReactNode }) {
  return (
    <svg className="game-art" viewBox="0 0 160 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <rect width="160" height="120" fill={background} />
      {children}
    </svg>
  );
}
