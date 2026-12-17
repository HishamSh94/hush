// The logo character (the founder in the avatar style), shown above the "hush party!" badge.
import { useId } from 'react';
import { logoFaceSvg } from './logoFace.ts';

/** The round logo face. Size it with CSS (width); it keeps its square shape. */
export function LogoFace({ className }: { className?: string }) {
  const clip = `hl${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  // Fixed drawing from logoFace.ts (never player input), so setting it as HTML is safe.
  const svg = logoFaceSvg({ clipId: clip });
  return (
    <span
      className={className ? `logo-face ${className}` : 'logo-face'}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
