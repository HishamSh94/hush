// Hush Deals' picture: a corner of the board with coloured places, a little tower and two dice.
import { GameArtFrame, LINE } from '@hush/theme/art';

export function HushDealsArt() {
  return (
    <GameArtFrame background="var(--yellow)">
      <rect {...LINE} x="22" y="22" width="116" height="80" rx="8" fill="var(--card-face)" />
      {['var(--lavender)', 'var(--teal)', 'var(--coral)', 'var(--yellow)'].map((fill, i) => (
        <rect key={i} {...LINE} x={22 + i * 29} y="22" width="29" height="14" fill={fill} />
      ))}
      <path {...LINE} d="M48 92 V62 l10 -10 l10 10 V92 Z" fill="var(--coral)" />
      <path {...LINE} d="M70 92 V48 l12 -12 l12 12 V92 Z" fill="var(--lavender)" />
      <rect {...LINE} x="104" y="64" width="26" height="26" rx="5" fill="var(--card-face)" transform="rotate(-12 117 77)" />
      <circle cx="111" cy="71" r="2.6" fill="var(--ink)" transform="rotate(-12 117 77)" />
      <circle cx="123" cy="83" r="2.6" fill="var(--ink)" transform="rotate(-12 117 77)" />
      <circle cx="117" cy="77" r="2.6" fill="var(--ink)" transform="rotate(-12 117 77)" />
    </GameArtFrame>
  );
}
