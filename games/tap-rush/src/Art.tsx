// Tap Rush's picture: a big button with a lightning bolt, bursting with speed.
import { GameArtFrame, LINE } from '@hush/theme/art';

const BURST = Array.from({ length: 10 }, (_, i) => {
  const a = (i * Math.PI) / 5 + 0.3;
  return `M${80 + Math.cos(a) * 42} ${62 + Math.sin(a) * 42} L${80 + Math.cos(a) * 54} ${62 + Math.sin(a) * 54}`;
}).join(' ');

export function TapRushArt() {
  return (
    <GameArtFrame background="var(--coral)">
      <path d={BURST} stroke="var(--ink)" strokeWidth={4} strokeLinecap="round" />
      <ellipse {...LINE} cx="80" cy="70" rx="34" ry="30" fill="var(--ink)" />
      <circle {...LINE} cx="80" cy="62" r="32" fill="var(--yellow)" />
      <path {...LINE} d="M86 38 L66 66 H79 L72 88 L96 56 H83 Z" fill="var(--card-face)" />
    </GameArtFrame>
  );
}
