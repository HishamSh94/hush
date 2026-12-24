// Quick Fix's picture: a generator with a spanner, half its fuses in.
import { GameArtFrame, LINE } from '@hush/theme/art';

export function QuickFixArt() {
  return (
    <GameArtFrame background="var(--teal)">
      <rect {...LINE} x="30" y="98" width="16" height="10" fill="var(--ink)" />
      <rect {...LINE} x="100" y="98" width="16" height="10" fill="var(--ink)" />
      <path {...LINE} d="M46 34 V22 H98 V34" strokeWidth={6} fill="none" />
      <rect {...LINE} x="20" y="34" width="106" height="66" rx="9" fill="var(--lavender)" />
      <rect {...LINE} x="30" y="46" width="86" height="28" rx="5" fill="var(--card-face)" />
      <rect {...LINE} x="37" y="51" width="13" height="18" rx="3" fill="var(--yellow)" />
      <rect {...LINE} x="57" y="51" width="13" height="18" rx="3" fill="var(--coral)" />
      <path d="M77 51 H90 V69 H77 Z M97 51 H110 V69 H97 Z" fill="none" stroke="var(--ink)" strokeWidth={2.5} strokeDasharray="4 3" />
      <circle {...LINE} cx="38" cy="87" r="5" fill="var(--coral)" />
      <path d="M52 87 H108" stroke="var(--ink)" strokeWidth={4} strokeLinecap="round" />
      <path {...LINE} d="M134 16 L122 40 L132 40 L124 62 L148 32 L137 32 L146 16 Z" fill="var(--yellow)" />
    </GameArtFrame>
  );
}
