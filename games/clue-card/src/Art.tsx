// Clue Card's picture: the secret word card with a light-bulb idea, a speech bubble and the sand timer.
import { GameArtFrame, LINE } from '@hush/theme/art';

export function ClueCardArt() {
  return (
    <GameArtFrame background="var(--teal)">
      <rect {...LINE} x="16" y="22" width="40" height="28" rx="12" fill="var(--card-face)" />
      <path {...LINE} d="M26 50 L22 60 L34 50" fill="var(--card-face)" />
      <circle cx="27" cy="36" r="3" fill="var(--ink)" />
      <circle cx="36" cy="36" r="3" fill="var(--ink)" />
      <circle cx="45" cy="36" r="3" fill="var(--ink)" />
      <rect {...LINE} x="58" y="12" width="48" height="94" rx="9" fill="var(--card-face)" />
      <path d="M82 16 V22 M66 26 L70 30 M98 26 L94 30" stroke="var(--ink)" strokeWidth={3} strokeLinecap="round" />
      <circle {...LINE} cx="82" cy="46" r="15" fill="var(--yellow)" />
      <rect {...LINE} x="75" y="61" width="14" height="10" rx="3" fill="var(--lavender)" />
      <path d="M68 86 H96 M72 94 H92" stroke="var(--ink-faint)" strokeWidth={4} strokeLinecap="round" />
      <path {...LINE} d="M112 26 H146 M112 98 H146" fill="none" strokeWidth={5} />
      <path {...LINE} d="M116 26 H142 L129 62 L142 98 H116 L129 62 Z" fill="var(--card-face)" />
      <path d="M120 31 H138 L129 52 Z" fill="var(--coral)" />
      <path d="M118 96 H140 L129 80 Z" fill="var(--coral)" />
    </GameArtFrame>
  );
}
