// The logo character (the founder, drawn in the avatar style), shown above the "hush party!" badge.
// The picture is packages/theme/src/logo-face.webp (round badge, transparent outside, 320 px, about 20 KB). The app icons, favicons and
// link card in apps/controller/public were made from the same drawing.
import logoFace from './logo-face.webp';

/** The round logo face. Size it with CSS (width); it keeps its square shape. */
export function LogoFace({ className }: { className?: string }) {
  return (
    <img
      className={className ? `logo-face ${className}` : 'logo-face'}
      src={logoFace}
      alt=""
      aria-hidden="true"
      draggable={false}
      decoding="async"
    />
  );
}
