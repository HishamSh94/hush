// The avatar drawings ("Sticker" style: ink outline, bright circle), as inline SVG.
// Original characters drawn for Hush Party. Ids and names: AVATARS in @hush/shared.
import { useId } from 'react';
import { isAvatarId, AVATARS, type AvatarId } from '@hush/shared';

const INK = '#10214f';
const TONE = { coral: '#ff6b5b', teal: '#2ec4b6', yellow: '#ffc93c', lavender: '#b9a6ff' };
const SKIN = { light: '#f8d5b8', fair: '#f1c09a', medium: '#e0a878', tan: '#c98a5a', dark: '#8d5a3b' };
const O = `stroke="${INK}" stroke-width="3" stroke-linejoin="round"`;

const body = (c: string) => `<path ${O} d="M14 126 C16 96 36 86 60 86 C84 86 104 96 106 126 Z" fill="${c}"/>`;
const neck = (s: string) => `<rect ${O} x="51" y="70" width="18" height="20" rx="6" fill="${s}"/>`;
const ears = (s: string) => `<circle ${O} cx="37" cy="57" r="5" fill="${s}"/><circle ${O} cx="83" cy="57" r="5" fill="${s}"/>`;
const head = (s: string) => `<ellipse ${O} cx="60" cy="54" rx="23" ry="25" fill="${s}"/>`;
const eyes = (y: number) => `<circle cx="51" cy="${y}" r="3.2" fill="${INK}"/><circle cx="69" cy="${y}" r="3.2" fill="${INK}"/>`;
const face = (y = 55, mouth = INK) =>
  eyes(y) +
  `<circle cx="45" cy="${y + 8}" r="4" fill="${TONE.coral}" opacity="0.35"/><circle cx="75" cy="${y + 8}" r="4" fill="${TONE.coral}" opacity="0.35"/>` +
  `<path d="M52 ${y + 10} Q60 ${y + 17} 68 ${y + 10}" fill="none" stroke="${mouth}" stroke-width="3" stroke-linecap="round"/>`;

/** Each avatar: its circle colour and the drawing inside (viewBox 0 0 120 120). */
const DRAWINGS: Record<AvatarId, { bg: string; art: string }> = {
  curly: {
    bg: TONE.yellow,
    art: (() => {
      const s = SKIN.tan;
      const curls = [[40, 42], [44, 33], [52, 27], [61, 25], [70, 27], [77, 33], [81, 42]]
        .map(([x, y]) => `<circle ${O} cx="${x}" cy="${y}" r="9" fill="#3b2a20"/>`)
        .join('');
      return body(TONE.coral) + neck(s) + ears(s) + head(s) + curls + face();
    })(),
  },
  cap: {
    bg: TONE.lavender,
    art: (() => {
      const s = SKIN.medium;
      return (
        body(TONE.yellow) + neck(s) + ears(s) + head(s) +
        `<path ${O} d="M37 56 C38 77 48 83 60 83 C72 83 82 77 83 56 C78 67 70 70 60 70 C50 70 42 67 37 56 Z" fill="#3b2a20"/>` +
        `<path ${O} d="M36 46 C35 24 85 24 84 46 Z" fill="${TONE.teal}"/><path ${O} d="M72 44 Q92 41 100 48 Q86 51 72 48 Z" fill="${TONE.teal}"/>` +
        eyes(56) +
        `<path d="M53 72 Q60 77 67 72" fill="none" stroke="#fff1cc" stroke-width="3" stroke-linecap="round"/>`
      );
    })(),
  },
  glasses: {
    bg: TONE.teal,
    art: (() => {
      const s = SKIN.light, h = '#8a5a2b';
      return (
        body(TONE.lavender) + neck(s) + ears(s) + head(s) +
        `<path ${O} d="M44 34 C46 14 74 12 78 30 Z" fill="${h}"/>` +
        `<path ${O} d="M37 52 C33 30 50 22 62 24 C76 22 88 32 83 52 C78 42 70 37 60 39 C52 36 43 42 37 52 Z" fill="${h}"/>` +
        face(56) +
        `<circle cx="51" cy="56" r="8" fill="#ffffff" fill-opacity="0.35" stroke="${INK}" stroke-width="3"/>` +
        `<circle cx="69" cy="56" r="8" fill="#ffffff" fill-opacity="0.35" stroke="${INK}" stroke-width="3"/>` +
        `<path d="M59 56 L61 56" stroke="${INK}" stroke-width="3"/>`
      );
    })(),
  },
  'long-hair': {
    bg: TONE.coral,
    art: (() => {
      const s = SKIN.fair, h = '#5a3420';
      return (
        body(TONE.teal) +
        `<path ${O} d="M33 58 C28 22 92 22 87 58 L86 94 C76 100 44 100 34 94 Z" fill="${h}"/>` +
        neck(s) + head(s) +
        `<path ${O} d="M37 52 C37 30 55 24 66 28 C79 28 87 39 83 53 C77 42 67 36 57 40 C49 44 43 46 37 52 Z" fill="${h}"/>` +
        face()
      );
    })(),
  },
  hijab: {
    bg: TONE.teal,
    art: (() => {
      const s = SKIN.medium, w = TONE.lavender;
      return (
        `<path ${O} d="M26 74 C22 30 98 30 94 74 L100 126 L20 126 Z" fill="${w}"/>` +
        `<ellipse ${O} cx="60" cy="58" rx="20" ry="23" fill="${s}"/>` +
        face(57) +
        `<path ${O} fill-rule="evenodd" d="M60 26 C36 26 31 50 35 66 C39 82 50 88 60 88 C70 88 81 82 85 66 C89 50 84 26 60 26 Z M60 35 C47 35 40 46 40 58 C40 72 50 81 60 81 C70 81 80 72 80 58 C80 46 73 35 60 35 Z" fill="${w}"/>`
      );
    })(),
  },
  buns: {
    bg: TONE.coral,
    art: (() => {
      const s = SKIN.dark, h = '#1f1530';
      return (
        body(TONE.yellow) + neck(s) +
        `<circle ${O} cx="39" cy="30" r="11" fill="${h}"/><circle ${O} cx="81" cy="30" r="11" fill="${h}"/>` +
        ears(s) + head(s) +
        `<path ${O} d="M37 52 C36 33 48 27 60 27 C72 27 84 33 83 52 C76 42 68 38 60 38 C52 38 44 42 37 52 Z" fill="${h}"/>` +
        `<circle ${O} cx="37" cy="67" r="3.5" fill="${TONE.yellow}"/><circle ${O} cx="83" cy="67" r="3.5" fill="${TONE.yellow}"/>` +
        face(56, '#fff1cc')
      );
    })(),
  },
  // A red-and-white shemagh with a black agal, dark sunglasses and a moustache.
  shemagh: {
    bg: TONE.yellow,
    art: (() => {
      const s = SKIN.tan, red = '#d7263d';
      const cloth = 'M60 17 C34 17 27 38 28 58 C28 78 20 98 14 126 L45 126 C41 104 38 86 38 64 C38 50 46 43 60 43 C74 43 82 50 82 64 C82 86 79 104 75 126 L106 126 C100 98 92 78 92 58 C93 38 86 17 60 17 Z';
      // The check pattern: crossing red lines, kept inside the cloth by drawing short pieces that follow it.
      const check = [
        'M46 21 L43 45', 'M60 18 L60 42', 'M74 21 L77 45', 'M34 29 Q60 21 86 29', 'M30 42 Q60 31 90 42',
        'M30 64 L37 64', 'M28 78 L38 78', 'M24 92 L40 92', 'M20 106 L42 106', 'M33 50 L33 78 L25 120', 'M36 84 L34 122',
        'M90 64 L83 64', 'M92 78 L82 78', 'M96 92 L80 92', 'M100 106 L78 106', 'M87 50 L87 78 L95 120', 'M84 84 L86 122',
      ].map((d) => `<path d="${d}" fill="none" stroke="${red}" stroke-width="3" stroke-linecap="round"/>`).join('');
      return (
        body('#ffffff') + neck(s) + head(s) +
        `<path d="${cloth}" fill="#ffffff"/>` + check + `<path ${O} d="${cloth}" fill="none"/>` +
        `<path d="M31 37 Q60 24 89 37" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>` +
        `<path ${O} d="M41 49 L58 49 C58 58 54 61 49 61 C44 61 41 57 41 49 Z M62 49 L79 49 C79 57 76 61 71 61 C66 61 62 58 62 49 Z" fill="${INK}"/><path d="M57 50 L63 50" stroke="${INK}" stroke-width="3"/>` +
        `<path d="M45 52 L49 52 M66 52 L70 52" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/>` +
        `<path d="M47 70 Q54 63 60 66.5 Q66 63 73 70 Q66 71 60 69.5 Q54 71 47 70 Z" fill="#3b2a20" stroke="#3b2a20" stroke-width="2" stroke-linejoin="round"/>` +
        `<path d="M54 73 Q60 77 66 73" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`
      );
    })(),
  },
  // An orange cat with big ears, stripes and a green collar.
  cat: {
    bg: TONE.lavender,
    art: (() => {
      const fur = '#ff9f43', dark = '#c9641a', pink = '#ff9aa2';
      return (
        body(fur) +
        `<path ${O} d="M28 52 L25 17 Q27 13 31 16 L53 32 Z M92 52 L95 17 Q93 13 89 16 L67 32 Z" fill="${fur}"/><path d="M33 38 L32 25 L42 33 Z M87 38 L88 25 L78 33 Z" fill="${pink}"/>` +
        `<path ${O} d="M40 88 Q60 100 80 88 L81 97 Q60 109 39 97 Z" fill="#63d98a"/><circle ${O} cx="60" cy="104" r="6" fill="${TONE.yellow}"/>` +
        `<path ${O} d="M60 28 C82 28 96 42 96 61 C96 82 80 93 60 93 C40 93 24 82 24 61 C24 42 38 28 60 28 Z" fill="${fur}"/>` +
        `<path d="M60 31 L60 43 M49 33 L51 42 M71 33 L69 42" stroke="${dark}" stroke-width="5" stroke-linecap="round"/>` +
        `<ellipse cx="51.5" cy="75" rx="11" ry="9.5" fill="#fff1cc"/><ellipse cx="68.5" cy="75" rx="11" ry="9.5" fill="#fff1cc"/>` +
        `<ellipse cx="43" cy="59" rx="6" ry="7.5" fill="${INK}"/><ellipse cx="77" cy="59" rx="6" ry="7.5" fill="${INK}"/><circle cx="45" cy="56" r="2.2" fill="#fff"/><circle cx="79" cy="56" r="2.2" fill="#fff"/>` +
        `<path d="M55 67 L65 67 L60 73 Z" fill="${INK}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M60 73 Q59 80 51 79 M60 73 Q61 80 69 79" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>` +
        `<path d="M17 67 L35 70 M18 80 L35 77 M103 67 L85 70 M102 80 L85 77" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>`
      );
    })(),
  },
  // A square robot with a dark screen for a face.
  robot: {
    bg: TONE.coral,
    art: (() => {
      const steel = '#cfdcff', glow = '#63d98a';
      return (
        `<path ${O} d="M20 126 L20 108 Q20 97 31 97 L89 97 Q100 97 100 108 L100 126 Z" fill="#2857e0"/><rect ${O} x="50" y="84" width="20" height="14" fill="#8fa3d9"/>` +
        `<path d="M60 30 L60 17" stroke="${INK}" stroke-width="4"/><circle ${O} cx="60" cy="14" r="6" fill="${TONE.yellow}"/>` +
        `<rect ${O} x="17" y="49" width="13" height="22" rx="5" fill="${TONE.yellow}"/><rect ${O} x="90" y="49" width="13" height="22" rx="5" fill="${TONE.yellow}"/>` +
        `<rect ${O} x="26" y="29" width="68" height="58" rx="15" fill="${steel}"/><rect x="34" y="38" width="52" height="40" rx="10" fill="${INK}"/>` +
        `<path d="M43 56 Q48 47 53 56 M67 56 Q72 47 77 56" fill="none" stroke="${glow}" stroke-width="4.5" stroke-linecap="round"/><path d="M50 65 Q60 74 70 65" fill="none" stroke="${glow}" stroke-width="4" stroke-linecap="round"/>` +
        `<circle cx="48" cy="111" r="4" fill="${TONE.yellow}"/><circle cx="60" cy="111" r="4" fill="${glow}"/><circle cx="72" cy="111" r="4" fill="${TONE.coral}"/>`
      );
    })(),
  },
};

interface Props {
  /** An avatar id; anything unknown or missing (e.g. the computer player) shows the first avatar. */
  avatar: string | undefined;
  /** Width and height (any CSS length). Default 1em, so it follows the text size. */
  size?: string | number;
  /** Screen readers: say the avatar's name (default), or nothing when the name next to it is enough. */
  decorative?: boolean;
  className?: string;
}

/** A player's avatar in its round sticker. */
export function Avatar({ avatar, size = '1em', decorative = false, className }: Props) {
  const clip = `av${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const id: AvatarId = isAvatarId(avatar) ? avatar : AVATARS[0].id;
  const { bg, art } = DRAWINGS[id];
  const name = AVATARS.find((a) => a.id === id)!.name;
  // The drawings are fixed text written above (never player input), so setting them as HTML is safe.
  const inner =
    `<defs><clipPath id="${clip}"><circle cx="60" cy="60" r="57"/></clipPath></defs>` +
    `<circle cx="60" cy="60" r="57" fill="${bg}"/><g clip-path="url(#${clip})">${art}</g>` +
    `<circle cx="60" cy="60" r="57" fill="none" stroke="${INK}" stroke-width="4"/>`;
  return (
    <svg
      className={className ? `avatar ${className}` : 'avatar'}
      width={size}
      height={size}
      viewBox="0 0 120 120"
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : name}
      aria-hidden={decorative ? true : undefined}
      style={{ flex: 'none', display: 'inline-block', verticalAlign: 'middle' }}
      dangerouslySetInnerHTML={{ __html: inner }}
    />
  );
}
