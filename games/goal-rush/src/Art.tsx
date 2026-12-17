// Goal Rush's picture: the eight-sided arena from above, a goal on each side, four paddles and the ball.
import { GameArtFrame, LINE } from '@hush/theme/art';

export function GoalRushArt() {
  return (
    <GameArtFrame background="var(--yellow)">
      <path {...LINE} d="M61 12 H99 L128 41 V83 L99 112 H61 L32 83 V41 Z" fill="var(--teal)" />
      <circle cx="80" cy="62" r="13" fill="none" stroke="var(--card-face)" strokeWidth={2} opacity={0.7} />
      {/* Goal mouths (white) on the four straight sides. */}
      <path d="M68 12 H92 M68 112 H92 M32 50 V74 M128 50 V74" stroke="var(--card-face)" strokeWidth={6} strokeLinecap="round" />
      {/* Paddles in front of each goal. */}
      <rect {...LINE} x="70" y="20" width="16" height="6" rx="3" fill="var(--coral)" />
      <rect {...LINE} x="76" y="98" width="16" height="6" rx="3" fill="var(--lavender)" />
      <rect {...LINE} x="40" y="56" width="6" height="16" rx="3" fill="var(--yellow)" />
      <rect {...LINE} x="114" y="52" width="6" height="16" rx="3" fill="var(--card-face)" />
      <path d="M68 76 L78 70 M64 84 L74 78" stroke="var(--card-face)" strokeWidth={3} strokeLinecap="round" opacity={0.8} />
      <circle {...LINE} cx="88" cy="62" r="7" fill="var(--card-face)" />
    </GameArtFrame>
  );
}
