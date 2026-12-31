// Behind the Door's picture: an open door, and someone peeking out of the dark.
import { GameArtFrame } from '@hush/theme/art';

export function BehindTheDoorArt() {
  return (
    <GameArtFrame background="var(--yellow)">
      <rect y="98" width="160" height="22" fill="var(--yellow-edge)" />
      <rect x="54" y="14" width="56" height="88" rx="7" fill="var(--card-ink)" />
      <path d="M64 102 V84 a18 18 0 0 1 36 0 V102 Z" fill="var(--teal)" />
      <circle cx="76" cy="82" r="4.6" fill="var(--card-face)" />
      <circle cx="89" cy="82" r="4.6" fill="var(--card-face)" />
      <circle cx="77.4" cy="82.6" r="2.2" fill="var(--card-ink)" />
      <circle cx="90.4" cy="82.6" r="2.2" fill="var(--card-ink)" />
      <path d="M58 14 L34 8 Q26 7 26 15 V98 Q26 106 34 105 L58 102 Z" fill="var(--coral)" />
      <path d="M26 97 Q26 106 34 105 L58 102 V96 Z" fill="var(--coral-edge)" />
      <circle cx="49" cy="60" r="4" fill="var(--yellow)" />
      <path d="M134 74 C134 58 124 56 125 44 M134 74 C134 54 146 52 145 38" fill="none" stroke="var(--teal-edge)" strokeWidth={4.5} strokeLinecap="round" />
      <rect x="122" y="72" width="24" height="28" rx="5" fill="var(--lavender)" />
      <path d="M122 92 H146 V95 Q146 100 141 100 H127 Q122 100 122 95 Z" fill="var(--lavender-edge)" />
    </GameArtFrame>
  );
}
