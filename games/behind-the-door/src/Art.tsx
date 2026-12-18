// Behind the Door's picture: a door a little open, light behind it, and two eyes peeking out.
import { GameArtFrame, LINE } from '@hush/theme/art';

export function BehindTheDoorArt() {
  return (
    <GameArtFrame background="var(--lavender)">
      <rect {...LINE} x="0" y="104" width="160" height="18" fill="var(--card-face)" />
      <rect {...LINE} x="46" y="14" width="68" height="92" rx="4" fill="var(--card-face)" />
      <rect x="54" y="22" width="52" height="83" fill="var(--ink)" />
      <circle cx="91" cy="56" r="6.5" fill="var(--card-face)" />
      <circle cx="91" cy="56" r="3" fill="var(--ink)" />
      <circle cx="101" cy="56" r="4.5" fill="var(--card-face)" />
      <circle cx="101" cy="56" r="2.4" fill="var(--ink)" />
      <path {...LINE} d="M54 22 L84 30 V114 L54 105 Z" fill="var(--coral)" />
      <path {...LINE} d="M60 33 L78 38 V62 L60 58 Z M60 69 L78 73 V101 L60 95 Z" fill="var(--yellow)" strokeWidth={2.5} />
      <circle {...LINE} cx="80" cy="67" r="2.6" fill="var(--card-face)" strokeWidth={2} />
      <text x="134" y="62" textAnchor="middle" fontSize="38" fontWeight="800" fill="var(--yellow)" stroke="var(--ink)" strokeWidth="2">?</text>
      <text x="25" y="50" textAnchor="middle" fontSize="26" fontWeight="800" fill="var(--card-face)" stroke="var(--ink)" strokeWidth="2">?</text>
    </GameArtFrame>
  );
}
