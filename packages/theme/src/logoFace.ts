// The Hush Party logo character: the founder drawn in the avatar "Sticker" style (ink outline, round badge).
// One SVG source for every use: the logo on the website and TV, the app icons, the favicon and the link card.
// viewBox 0 0 120 120. Fixed text (never player input).

const INK = '#2a1b5c';
const YELLOW = '#ffc93c';
const CORAL = '#ff6b5b';
const SKIN = '#f1c09a';
const SKIN_SHADE = '#e0a878';
const HAIR = '#33241c';
const FADE = '#6b5a52';
const FRAME = '#4b4560';
const SHIRT = '#ffffff';
const O = `stroke="${INK}" stroke-width="3" stroke-linejoin="round"`;

const art =
  // White shirt with an open collar
  `<path ${O} d="M12 126 C14 97 34 87 60 87 C86 87 106 97 108 126 Z" fill="${SHIRT}"/>` +
    `<path d="M60 99 L60 126" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>` +
  // Neck
  `<path ${O} d="M51 72 L51 88 L60 97 L69 88 L69 72 Z" fill="${SKIN_SHADE}"/>` +
  // Shirt collar: two pointed flaps
  `<path ${O} d="M51 84 L43 93 L54 102 L60 97 Z" fill="${SHIRT}"/><path ${O} d="M69 84 L77 93 L66 102 L60 97 Z" fill="${SHIRT}"/>` +
  // Ears
  `<ellipse ${O} cx="36.5" cy="58" rx="5" ry="6.5" fill="${SKIN}"/><ellipse ${O} cx="83.5" cy="58" rx="5" ry="6.5" fill="${SKIN}"/>` +
  // Head (a little longer than the avatars')
  `<path ${O} d="M38 50 C38 30 48 24 60 24 C72 24 82 30 82 50 L82 62 C82 78 72 86 60 86 C48 86 38 78 38 62 Z" fill="${SKIN}"/>` +
  // Short faded sides, then the fuller top
  `<path d="M38.5 56 C38 48 38.5 42 41 37 L43 44 C41 47 40 51 40 56 Z M81.5 56 C82 48 81.5 42 79 37 L77 44 C79 47 80 51 80 56 Z" fill="${FADE}" opacity="0.75"/>` +
  `<path ${O} d="M40 42 C37 24 48 15 61 15 C74 15 84 23 80 42 C78 35 74 31 68 30 C63 29 57 29 52 30 C46 31 42 35 40 42 Z" fill="${HAIR}"/>` +
  // Short beard along the jaw and chin, with a moustache
  `<path ${O} d="M40 63 C41 78 50 87 60 87 C70 87 79 78 80 63 C77 72 73 75 68.5 74.5 C65.5 71.5 62.5 70.5 60 70.5 C57.5 70.5 54.5 71.5 51.5 74.5 C47 75 43 72 40 63 Z" fill="${HAIR}"/>` +
  `<path d="M53 71.5 C55.5 68 64.5 68 67 71.5 C64.5 70.8 62 70.8 60 71.5 C58 70.8 55.5 70.8 53 71.5 Z" fill="${HAIR}" stroke="${HAIR}" stroke-width="3" stroke-linejoin="round"/>` +
  // Mouth: a small, calm smile
  `<path d="M55.5 77.5 Q60 79.2 64.5 77.5" fill="none" stroke="#c27a6a" stroke-width="2.6" stroke-linecap="round"/>` +
  // Eyebrows and eyes
  `<path d="M44 45 Q50 42 55 45 M65 45 Q70 42 76 45" fill="none" stroke="${HAIR}" stroke-width="3.4" stroke-linecap="round"/>` +
  `<circle cx="50" cy="54" r="2.9" fill="${INK}"/><circle cx="70" cy="54" r="2.9" fill="${INK}"/>` +
  // Nose
  `<path d="M60 55 Q57.5 62 60 64 Q61.5 64.5 63 63.5" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` +
  // Cheeks (as on every avatar)
  `<circle cx="44" cy="63" r="3.6" fill="${CORAL}" opacity="0.3"/><circle cx="76" cy="63" r="3.6" fill="${CORAL}" opacity="0.3"/>` +
  // Round glasses
  `<circle cx="50" cy="54" r="7.9" fill="#ffffff" fill-opacity="0.28" stroke="${FRAME}" stroke-width="2.6"/>` +
  `<circle cx="70" cy="54" r="7.9" fill="#ffffff" fill-opacity="0.28" stroke="${FRAME}" stroke-width="2.6"/>` +
  `<path d="M57.9 53 Q60 51.4 62.1 53 M42.1 53 L38 52 M77.9 53 L82 52" fill="none" stroke="${FRAME}" stroke-width="2.6" stroke-linecap="round"/>`;

/**
 * The logo face as a full SVG document.
 * - `badge` (default): the round yellow sticker with an ink ring, like the avatars (website, favicon).
 * - `square`: the drawing on a full yellow square, for app icons (the phone rounds the corners itself);
 *   `pad` shrinks the drawing so it survives "maskable" cropping.
 */
export function logoFaceSvg({
  shape = 'badge',
  pad = 0,
  clipId = 'hush-logo-clip',
}: { shape?: 'badge' | 'square'; pad?: number; clipId?: string } = {}): string {
  const s = 1 - pad;
  const off = (120 * pad) / 2;
  const inner =
    shape === 'badge'
      ? `<defs><clipPath id="${clipId}"><circle cx="60" cy="60" r="57"/></clipPath></defs>` +
        `<circle cx="60" cy="60" r="57" fill="${YELLOW}"/><g clip-path="url(#${clipId})">${art}</g>` +
        `<circle cx="60" cy="60" r="57" fill="none" stroke="${INK}" stroke-width="4"/>`
      : `<rect width="120" height="120" fill="${YELLOW}"/>` +
        `<g transform="translate(${off} ${off + 6 * s}) scale(${s})">${art}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">${inner}</svg>`;
}
