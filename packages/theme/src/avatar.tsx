// The avatar drawings ("Sticker" style: ink outline, bright circle), as inline SVG.
// Original characters drawn for Hush Party. Ids and names: AVATARS in @hush/shared.
import { useId } from 'react';
import { isAvatarId, AVATARS, type AvatarId } from '@hush/shared';

const INK = '#2a1b5c';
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
