// Getting Warmer's picture: a thermometer nearly at the top, with the closest guesses beside it.
import { GameArtFrame, LINE } from '@hush/theme/art';

export function GettingWarmerArt() {
  const guess = (y: number, width: number, fill: string) => (
    <g key={y}>
      <rect {...LINE} x="66" y={y} width="80" height="24" rx="9" fill="var(--card-face)" />
      <rect x="68" y={y + 2} width={width} height="20" rx="7" fill={fill} />
      <path d={`M78 ${y + 12} H100`} stroke="var(--ink)" strokeWidth={5} strokeLinecap="round" />
    </g>
  );
  return (
    <GameArtFrame background="var(--yellow)">
      <path {...LINE} d="M26 74 V24 A12 12 0 0 1 50 24 V74 A20 20 0 1 1 26 74 Z" fill="var(--card-face)" />
      <path d="M38 88 V34" stroke="var(--coral)" strokeWidth={10} strokeLinecap="round" />
      <circle cx="38" cy="90" r="13" fill="var(--coral)" />
      {guess(16, 72, 'var(--coral)')}
      {guess(48, 48, 'var(--teal)')}
      {guess(80, 24, 'var(--lavender)')}
    </GameArtFrame>
  );
}
