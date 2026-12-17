// Quick Quiz's picture: a big question in a speech bubble and four answer tiles, one ticked.
import { GameArtFrame, LINE } from '@hush/theme/art';

export function QuickQuizArt() {
  return (
    <GameArtFrame background="var(--yellow)">
      <path {...LINE} d="M18 16 H86 Q96 16 96 26 V58 Q96 68 86 68 H46 L32 82 L34 68 H28 Q18 68 18 58 V26 Q18 16 28 16 Z" fill="var(--card-face)" />
      <text x="57" y="58" textAnchor="middle" fontSize="44" fontWeight="800" fill="var(--coral)" stroke="var(--ink)" strokeWidth="2">?</text>
      <rect {...LINE} x="98" y="42" width="24" height="24" rx="6" fill="var(--coral)" />
      <rect {...LINE} x="128" y="42" width="24" height="24" rx="6" fill="var(--lavender)" />
      <rect {...LINE} x="98" y="72" width="24" height="24" rx="6" fill="var(--teal)" />
      <rect {...LINE} x="128" y="72" width="24" height="24" rx="6" fill="var(--card-face)" />
      <path {...LINE} d="M103 84 L108 89 L117 78" fill="none" stroke="var(--card-face)" strokeWidth={4} />
      <path {...LINE} d="M40 96 L44 104 L52 106 L44 109 L40 116 L36 109 L28 106 L36 104 Z" fill="var(--card-face)" />
      <path {...LINE} d="M132 14 L134 20 L140 22 L134 24 L132 30 L130 24 L124 22 L130 20 Z" fill="var(--card-face)" />
    </GameArtFrame>
  );
}
