// Letter Grab's picture: letter tiles from both languages, and a hand taking the golden one.
import { GameArtFrame, LINE } from '@hush/theme/art';

export function LetterGrabArt() {
  const tile = (x: number, y: number, letter: string, fill: string) => (
    <g key={`${x}-${y}`}>
      <rect {...LINE} x={x} y={y} width="34" height="32" rx="8" fill={fill} />
      <text x={x + 17} y={y + 23} textAnchor="middle" fontSize="20" fontWeight="800" fill="var(--ink)">
        {letter}
      </text>
    </g>
  );
  return (
    <GameArtFrame background="var(--yellow)">
      {tile(10, 8, 'A', 'var(--coral)')}
      {tile(48, 8, 'ب', 'var(--card-face)')}
      {tile(86, 8, 'K', 'var(--teal)')}
      {tile(10, 44, 'س', 'var(--card-face)')}
      {tile(86, 44, 'م', 'var(--card-face)')}
      {tile(10, 80, 'R', 'var(--teal)')}
      {tile(48, 80, 'ن', 'var(--coral)')}
      <g transform="rotate(-10 72 58)">
        <rect {...LINE} x="50" y="38" width="42" height="40" rx="10" fill="var(--lavender)" />
        <text x="71" y="67" textAnchor="middle" fontSize="27" fontWeight="800" fill="var(--ink)">
          G
        </text>
      </g>
      <path {...LINE} d="M150 104 L112 104 Q100 100 94 86 L86 72 Q84 64 92 66 L104 80 L104 64 Q108 56 113 64 L114 78 L118 62 Q124 56 127 64 L125 80 L132 68 Q138 64 140 71 L136 92 Q136 98 150 98 Z" fill="var(--card-face)" />
    </GameArtFrame>
  );
}
