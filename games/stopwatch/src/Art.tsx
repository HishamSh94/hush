// Stopwatch Challenge's picture: a stopwatch, with the part of the minute already gone filled in.
import { GameArtFrame, LINE } from '@hush/theme/art';

const TICKS = Array.from({ length: 12 }, (_, i) => {
  const a = (i * Math.PI) / 6;
  const r1 = i % 3 === 0 ? 27 : 30;
  return `M${80 + Math.sin(a) * r1} ${66 - Math.cos(a) * r1} L${80 + Math.sin(a) * 34} ${66 - Math.cos(a) * 34}`;
}).join(' ');

export function StopwatchArt() {
  return (
    <GameArtFrame background="var(--lavender)">
      <rect {...LINE} x="72" y="10" width="16" height="12" rx="3" fill="var(--coral)" />
      <path {...LINE} d="M110 30 L118 22" strokeWidth={6} fill="none" />
      <circle {...LINE} cx="80" cy="66" r="42" fill="var(--yellow)" />
      <circle {...LINE} cx="80" cy="66" r="35" fill="var(--card-face)" />
      <path d="M80 66 L80 32 A34 34 0 0 1 112 55 Z" fill="var(--teal)" opacity={0.7} />
      <path d={TICKS} stroke="var(--ink)" strokeWidth={2.5} strokeLinecap="round" />
      <path {...LINE} d="M80 66 L106 51" strokeWidth={4} fill="none" />
      <circle cx="80" cy="66" r="4" fill="var(--ink)" />
      <path d="M22 50 H38 M16 66 H36 M22 82 H38 M124 50 H140 M126 66 H146 M124 82 H140" stroke="var(--ink)" strokeWidth={3} strokeLinecap="round" opacity={0.5} />
    </GameArtFrame>
  );
}
