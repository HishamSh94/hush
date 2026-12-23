// Line It Up's picture: six places on a board, some open, and a big question mark waiting for its spot.
import { GameArtFrame, LINE } from '@hush/theme/art';

export function LineItUpArt() {
  const row = (x: number, y: number, fill: string, open: boolean) => (
    <g key={`${x}-${y}`}>
      <rect {...LINE} x={x} y={y} width="50" height="22" rx="8" fill={fill} />
      <circle {...LINE} strokeWidth={2.4} cx={x + 12} cy={y + 11} r="6" fill="var(--yellow)" />
      {open ? (
        <path d={`M${x + 24} ${y + 11} H${x + 42}`} stroke="var(--ink)" strokeWidth={5} strokeLinecap="round" />
      ) : (
        [26, 34, 42].map((dx) => <circle key={dx} cx={x + dx} cy={y + 11} r="2.4" fill="var(--ink)" />)
      )}
    </g>
  );
  return (
    <GameArtFrame background="var(--lavender)">
      {row(12, 14, 'var(--teal)', true)}
      {row(12, 48, 'var(--card-face)', false)}
      {row(12, 82, 'var(--coral)', true)}
      {row(98, 14, 'var(--card-face)', false)}
      {row(98, 82, 'var(--card-face)', false)}
      <g transform="rotate(8 118 60)">
        <rect {...LINE} x="80" y="42" width="66" height="36" rx="12" fill="var(--yellow)" />
        <path d="M107 55 C107 47 120 47 120 55 C120 60 113 59 113 64" fill="none" stroke="var(--ink)" strokeWidth={5} strokeLinecap="round" />
        <circle cx="113" cy="71" r="3" fill="var(--ink)" />
      </g>
    </GameArtFrame>
  );
}
