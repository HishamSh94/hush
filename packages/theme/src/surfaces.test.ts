// The Toy box look has three kinds of ground (page, card, tone), each with its own text colours (see pop.css).
// These tests catch the two ways to break it: dark text left on a dark ground, and colours too close to read from the sofa.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const read = (file: string) => readFileSync(root + file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const files = [
  'packages/theme/src/pop.css',
  'apps/host/src/style.css',
  'apps/controller/src/style.css',
  'apps/controller/src/admin/admin.css',
  ...readdirSync(root + 'games').flatMap((game) =>
    readdirSync(`${root}games/${game}/src`)
      .filter((name) => name.endsWith('.css'))
      .map((name) => `games/${game}/src/${name}`),
  ),
];

function colours(block: string) {
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1]!, m[2]!]));
}
const pop = read('packages/theme/src/pop.css');
const day = colours(pop.match(/:root \{([^}]*)\}/)![1]!);
const night = { ...day, ...colours(pop.match(/:root\[data-theme='night'\] \{([^}]*)\}/)![1]!) };

function light(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string) {
  const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

describe.each([['day', day], ['night', night]] as const)('the colours in %s mode', (_mode, c) => {
  const pairs = [
    ...['page', 'shelf'].flatMap((ground) => ['on-page', 'on-page-soft', 'on-page-faint', 'on-page-danger'].map((text) => [text, ground])),
    ...['paper', 'butter', 'mist', 'chip'].flatMap((ground) => ['on-card', 'on-card-soft'].map((text) => [text, ground])),
    ...['paper', 'butter', 'mist'].flatMap((ground) => ['on-card-faint', 'on-card-danger'].map((text) => [text, ground])),
    ...['coral', 'teal', 'yellow', 'lavender'].map((ground) => ['on-tone', ground]),
  ] as [string, string][];
  it.each(pairs)('%s reads well on %s', (text, ground) => {
    expect(contrast(c[text]!, c[ground]!)).toBeGreaterThanOrEqual(4.5);
  });
});

it.each(files)('%s: a card or tone background brings its own text colours', (file) => {
  const wrong = [...read(file).matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    // Steps of an animation (0%, 45%…) only change a colour for a moment: no text of their own.
    .filter(([, selector]) => !/^\s*(\d+%|from|to)/.test(selector!))
    .filter(([, , body]) => /background(-color)?:\s*var\(--(paper|butter|mist|coral|teal|yellow|lavender)\)/.test(body!) && !/--text:/.test(body!))
    .map(([, selector]) => selector!.trim());
  expect(wrong).toEqual([]);
});

it.each(files)('%s: a ground never takes its text colour from the ground around it', (file) => {
  const wrong = [...read(file).matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, , body]) => /--text:/.test(body!) && /(^|[;\s])color:\s*inherit/.test(body!))
    .map(([, selector]) => selector!.trim());
  expect(wrong).toEqual([]);
});
