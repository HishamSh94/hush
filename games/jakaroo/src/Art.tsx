// Jakaroo's picture: the round board with marbles in the four colours, and a 7 card.
import { GameArtFrame, LINE } from '@hush/theme/art';

const HOLES = Array.from({ length: 16 }, (_, i) => {
  const a = (i * Math.PI) / 8;
  return [62 + Math.cos(a) * 34, 62 + Math.sin(a) * 34] as const;
});
const MARBLES: [number, string][] = [
  [1, 'var(--coral)'],
  [6, 'var(--yellow)'],
  [10, 'var(--lavender)'],
  [13, 'var(--teal)'],
];

export function JakarooArt() {
  return (
    <GameArtFrame background="var(--teal)">
      <circle {...LINE} cx="62" cy="62" r="48" fill="var(--card-face)" />
      {HOLES.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="3.5" fill="var(--on-card-faint)" opacity={0.6} />
      ))}
      {MARBLES.map(([i, colour]) => (
        <circle key={i} {...LINE} cx={HOLES[i]![0]} cy={HOLES[i]![1]} r="7.5" fill={colour} />
      ))}
      <circle {...LINE} cx="62" cy="62" r="10" fill="var(--yellow)" />
      <g transform="rotate(12 128 66)">
        <rect {...LINE} x="108" y="36" width="40" height="58" rx="6" fill="var(--card-face)" />
        <text x="128" y="74" textAnchor="middle" fontSize="30" fontWeight="800" fill="var(--card-red)">7</text>
        <path d="M116 44 q3 -4 6 0 q3 -4 6 0 q0 5 -6 9 q-6 -4 -6 -9 Z" fill="var(--card-red)" />
      </g>
    </GameArtFrame>
  );
}
