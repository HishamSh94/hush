// Act It Out's picture: a player striking a pose on a little stage, curtains open, film and music around them.
import { GameArtFrame, LINE } from '@hush/theme/art';

export function ActItOutArt() {
  return (
    <GameArtFrame background="var(--yellow)">
      <rect {...LINE} x="0" y="98" width="160" height="24" fill="var(--teal)" />
      <path {...LINE} d="M0 0 H34 C36 34 26 62 8 84 V104 H0 Z" fill="var(--coral)" />
      <path {...LINE} d="M160 0 H126 C124 34 134 62 152 84 V104 H160 Z" fill="var(--coral)" />
      <path d="M16 4 C17 30 12 52 4 70 M144 4 C143 30 148 52 156 70" stroke="var(--ink)" strokeWidth={2.5} fill="none" strokeLinecap="round" />
      {/* Arms and legs: an ink line with a lighter line on top. */}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M72 58 L54 48 L46 30 M88 58 L104 66 L118 56 M74 82 L64 104 M86 82 L98 104" stroke="var(--ink)" strokeWidth={13} />
        <path d="M72 58 L54 48 L46 30 M88 58 L104 66 L118 56 M74 82 L64 104 M86 82 L98 104" stroke="var(--lavender)" strokeWidth={6.5} />
      </g>
      <rect {...LINE} x="66" y="48" width="28" height="38" rx="10" fill="var(--lavender)" />
      <circle {...LINE} cx="80" cy="32" r="16" fill="var(--card-face)" />
      <circle cx="74" cy="30" r="2.4" fill="var(--ink)" />
      <circle cx="86" cy="30" r="2.4" fill="var(--ink)" />
      <path d="M73 38 H87" stroke="var(--ink)" strokeWidth={3} strokeLinecap="round" />
      <path d="M80 34.5 V41.5" stroke="var(--ink)" strokeWidth={3} strokeLinecap="round" />
      <path {...LINE} d="M106 14 V32 M106 14 L118 11 V28" fill="none" />
      <circle cx="103" cy="33" r="4.5" fill="var(--ink)" />
      <circle cx="115" cy="29" r="4.5" fill="var(--ink)" />
      <rect {...LINE} x="24" y="60" width="26" height="20" rx="3" fill="var(--card-face)" />
      <path {...LINE} d="M24 60 L48 52 L50 58 L26 66 Z" fill="var(--ink)" strokeWidth={2} />
    </GameArtFrame>
  );
}
