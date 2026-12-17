// Who is the Imposter?'s picture: four friends, three alike, and one who is a bit too shifty…
import { GameArtFrame, LINE } from '@hush/theme/art';

function Friend({ x, odd }: { x: number; odd?: boolean }) {
  const face = odd ? 'var(--lavender)' : 'var(--yellow)';
  return (
    <g>
      <path {...LINE} d={`M${x - 17} 120 Q${x - 17} 88 ${x} 88 Q${x + 17} 88 ${x + 17} 120 Z`} fill={odd ? 'var(--teal)' : 'var(--card-face)'} />
      <circle {...LINE} cx={x} cy="66" r="16" fill={face} />
      {odd ? (
        <>
          {/* Eyes looking sideways, one raised eyebrow, a flat mouth. */}
          <circle cx={x - 2} cy="64" r="2.6" fill="var(--ink)" />
          <circle cx={x + 8} cy="64" r="2.6" fill="var(--ink)" />
          <path d={`M${x + 4} 56 L${x + 12} 54`} stroke="var(--ink)" strokeWidth={2.5} strokeLinecap="round" />
          <path d={`M${x - 5} 74 H${x + 6}`} stroke="var(--ink)" strokeWidth={2.5} strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx={x - 6} cy="64" r="2.6" fill="var(--ink)" />
          <circle cx={x + 6} cy="64" r="2.6" fill="var(--ink)" />
          <path d={`M${x - 6} 71 Q${x} 77 ${x + 6} 71`} fill="none" stroke="var(--ink)" strokeWidth={2.5} strokeLinecap="round" />
        </>
      )}
    </g>
  );
}

export function ImposterArt() {
  return (
    <GameArtFrame background="var(--coral)">
      <Friend x={24} />
      <Friend x={61} />
      <Friend x={99} odd />
      <Friend x={136} />
      <text x="99" y="40" textAnchor="middle" fontSize="30" fontWeight="800" fill="var(--card-face)" stroke="var(--ink)" strokeWidth="2">?</text>
    </GameArtFrame>
  );
}
