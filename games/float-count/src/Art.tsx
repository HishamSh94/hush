// Float Count's picture: a balloon, a duck and a star on their way up.
import { GameArtFrame, LINE } from '@hush/theme/art';
import { ObjectPicture } from './Objects.tsx';
import type { Kind } from './types.ts';

const At = ({ kind, x, y, size }: { kind: Kind; x: number; y: number; size: number }) => (
  <svg x={x} y={y} width={size} height={size}>
    <ObjectPicture kind={kind} />
  </svg>
);

export function FloatCountArt() {
  return (
    <GameArtFrame background="var(--teal)">
      <path {...LINE} d="M36 112 V100 M80 114 V106 M124 112 V88" fill="none" strokeDasharray="1 8" />
      <At kind="duck" x={10} y={44} size={50} />
      <At kind="balloon" x={51} y={14} size={60} />
      <At kind="star" x={102} y={34} size={46} />
    </GameArtFrame>
  );
}
