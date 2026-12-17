// Fake Facts' picture: two fact cards, one true (tick), one fake (cross), and a magnifying glass.
import { GameArtFrame, LINE } from '@hush/theme/art';

export function FakeFactsArt() {
  return (
    <GameArtFrame background="var(--lavender)">
      <g transform="rotate(-9 52 60)">
        <rect {...LINE} x="24" y="20" width="56" height="74" rx="8" fill="var(--card-face)" />
        <path d="M33 34 H71 M33 44 H66 M33 54 H70" stroke="var(--ink-faint)" strokeWidth={4} strokeLinecap="round" />
        <circle {...LINE} cx="52" cy="76" r="11" fill="var(--teal)" />
        <path {...LINE} d="M46 76 L50 80 L58 71" fill="none" />
      </g>
      <g transform="rotate(9 108 60)">
        <rect {...LINE} x="80" y="20" width="56" height="74" rx="8" fill="var(--card-face)" />
        <path d="M89 34 H127 M89 44 H122 M89 54 H126" stroke="var(--ink-faint)" strokeWidth={4} strokeLinecap="round" />
        <circle {...LINE} cx="108" cy="76" r="11" fill="var(--coral)" />
        <path {...LINE} d="M103 71 L113 81 M113 71 L103 81" fill="none" />
      </g>
      <circle {...LINE} cx="128" cy="96" r="12" fill="var(--yellow)" fillOpacity={0.85} />
      <path {...LINE} d="M137 105 L150 117" strokeWidth={6} fill="none" />
    </GameArtFrame>
  );
}
