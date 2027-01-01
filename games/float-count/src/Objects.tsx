// The twelve objects, drawn in the "Sticker" style. Each has its own shape and colour, so nobody mixes them up from the sofa.
import type { ReactNode } from 'react';
import { LINE } from '@hush/theme/art';
import type { Kind } from './types.ts';

const O = { ...LINE, strokeWidth: 4 };
const eye = (cx: number, cy: number) => <circle cx={cx} cy={cy} r={3.6} fill="var(--card-ink)" />;

const PICTURES: Record<Kind, ReactNode> = {
  balloon: (
    <>
      <path {...O} d="M50 72 q-8 10 0 14 q8 5 0 12" fill="none" />
      <path {...O} d="M50 4 C76 4 82 26 78 40 C74 56 60 66 50 69 C40 66 26 56 22 40 C18 26 24 4 50 4 Z" fill="var(--coral)" />
      <path {...O} d="M44 76 L50 68 L56 76 Z" fill="var(--coral)" />
      <path d="M34 34 Q34 20 45 16" {...O} stroke="var(--card-face)" fill="none" />
    </>
  ),
  rocket: (
    <>
      <path {...O} d="M41 74 L50 97 L59 74 Z" fill="var(--yellow)" />
      <path {...O} d="M34 50 L18 74 L36 72 Z M66 50 L82 74 L64 72 Z" fill="var(--coral)" />
      <path {...O} d="M50 3 C68 18 70 46 64 76 H36 C30 46 32 18 50 3 Z" fill="var(--card-face)" />
      <circle {...O} cx="50" cy="38" r="9" fill="var(--teal)" />
    </>
  ),
  butterfly: (
    <>
      <path {...O} d="M50 48 C38 14 6 12 8 34 C9 48 28 54 50 52 C28 54 16 66 22 80 C30 92 46 76 50 56 C54 76 70 92 78 80 C84 66 72 54 50 52 C72 54 91 48 92 34 C94 12 62 14 50 48 Z" fill="var(--lavender)" />
      <circle cx="25" cy="35" r="6" fill="var(--yellow)" />
      <circle cx="75" cy="35" r="6" fill="var(--yellow)" />
      <path {...O} d="M47 34 L38 16 M53 34 L62 16" fill="none" />
      <rect {...O} x="45" y="33" width="10" height="44" rx="5" fill="var(--card-ink)" />
    </>
  ),
  fish: (
    <>
      <path {...O} d="M66 50 L94 28 V72 Z" fill="var(--yellow)" />
      <path {...O} d="M6 50 C18 22 54 20 74 50 C54 80 18 78 6 50 Z" fill="var(--teal)" />
      <path {...O} d="M34 32 Q44 50 34 68" fill="none" />
      {eye(22, 46)}
      <path {...O} d="M48 44 q6 6 0 12 M59 44 q6 6 0 12" fill="none" />
    </>
  ),
  umbrella: (
    <>
      <path {...O} d="M50 46 V84 q0 11 -11 11 q-9 0 -9 -10" fill="none" strokeWidth={6} />
      <path {...O} d="M5 52 C8 20 30 10 50 10 C70 10 92 20 95 52 Q84 42 73 52 Q61 42 50 52 Q39 42 27 52 Q16 42 5 52 Z" fill="var(--yellow)" />
      <path {...O} d="M50 10 Q28 24 27 52 Q39 42 50 52 Q61 42 73 52 Q72 24 50 10 Z" fill="var(--coral)" />
      <path {...O} d="M50 10 V3" fill="none" />
    </>
  ),
  star: (
    <>
      <path {...O} d="M50 5 L63 35 L96 38 L71 60 L79 93 L50 75 L21 93 L29 60 L4 38 L37 35 Z" fill="var(--yellow)" />
      {eye(41, 48)}
      {eye(59, 48)}
      <path {...O} d="M41 59 Q50 67 59 59" fill="none" />
    </>
  ),
  duck: (
    <>
      <path {...O} d="M10 56 Q24 60 38 52 C30 44 28 34 32 24 C38 8 64 8 68 26 C71 38 64 44 66 50 C90 52 88 90 56 90 H40 C20 90 8 74 10 56 Z" fill="var(--card-face)" />
      <path {...O} d="M67 24 L92 30 L68 40 Z" fill="var(--coral)" />
      <path {...O} d="M30 66 Q44 82 60 66" fill="none" />
      {eye(54, 25)}
    </>
  ),
  icecream: (
    <>
      <path {...O} d="M28 50 L50 97 L72 50 Z" fill="var(--yellow)" />
      <path d="M36 56 L58 80 M64 56 L42 80" {...O} strokeWidth={3} fill="none" />
      <path {...O} d="M22 50 C14 34 24 24 32 25 C34 6 66 6 68 25 C76 24 86 34 78 50 Q71 58 64 50 Q57 60 50 50 Q43 60 36 50 Q29 58 22 50 Z" fill="var(--lavender)" />
      <circle {...O} cx="50" cy="9" r="7" fill="var(--coral)" />
    </>
  ),
  ghost: (
    <>
      <path {...O} d="M16 92 V46 C16 -6 84 -6 84 46 V92 L73 81 L61 92 L50 81 L39 92 L27 81 Z" fill="var(--lavender)" />
      <ellipse cx="38" cy="42" rx="6" ry="8" fill="var(--card-ink)" />
      <ellipse cx="62" cy="42" rx="6" ry="8" fill="var(--card-ink)" />
      <ellipse cx="50" cy="61" rx="7" ry="8" fill="var(--card-ink)" />
    </>
  ),
  cactus: (
    <>
      <path {...O} d="M38 74 V60 H28 C16 60 14 52 14 44 V36 a7 7 0 0 1 14 0 V44 H38 V20 a12 12 0 0 1 24 0 V54 H72 V40 a7 7 0 0 1 14 0 V52 C86 62 82 68 72 68 H62 V74 Z" fill="var(--teal)" />
      <path {...O} strokeWidth={3} d="M50 20 v7 M46 38 v7 M54 52 v7" fill="none" />
      <path {...O} d="M26 72 H74 L68 96 H32 Z" fill="var(--coral)" />
    </>
  ),
  car: (
    <>
      <path {...O} d="M5 70 V54 Q5 46 14 45 L23 43 L32 26 Q34 22 39 22 H63 Q68 22 71 26 L82 43 Q95 46 95 56 V70 Z" fill="var(--coral)" />
      <path {...O} d="M33 43 L40 30 H49 V43 Z M56 43 V30 H63 L71 43 Z" fill="var(--card-face)" />
      <circle {...O} cx="27" cy="71" r="11" fill="var(--card-ink)" />
      <circle {...O} cx="73" cy="71" r="11" fill="var(--card-ink)" />
      <circle cx="27" cy="71" r="4" fill="var(--card-face)" />
      <circle cx="73" cy="71" r="4" fill="var(--card-face)" />
    </>
  ),
  crown: (
    <>
      <path {...O} d="M14 84 L6 30 L30 52 L50 16 L70 52 L94 30 L86 84 Z" fill="var(--yellow)" />
      <path {...O} d="M14 84 L11.5 67 H88.5 L86 84 Z" fill="var(--coral)" />
      <circle {...O} cx="6" cy="26" r="5" fill="var(--lavender)" />
      <circle {...O} cx="50" cy="12" r="6" fill="var(--lavender)" />
      <circle {...O} cx="94" cy="26" r="5" fill="var(--lavender)" />
    </>
  ),
};

export function ObjectPicture({ kind, className }: { kind: Kind; className?: string }) {
  return (
    <svg className={className} viewBox="-2 -2 104 104" aria-hidden="true" focusable="false">
      {PICTURES[kind]}
    </svg>
  );
}
