// Makes the pictures from the logo face (packages/theme/src/logo-face.webp), using Chrome to draw them:
//   TV home-screen banner 320x180 (face + "hush party!"), app icons, the face for the opening screen, and the website's icons.
// All on the blue of the page (owner 2027-01-02).
// Run from the project folder: node apps/tv-android/art/make-art.mjs
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../../..');
const res = join(here, '../app/src/main/res');
const face = pathToFileURL(join(root, 'packages/theme/src/logo-face.webp')).href;
const font = pathToFileURL(join(root, 'node_modules/@fontsource/alexandria/files/alexandria-latin-700-normal.woff2')).href;

const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe']
  .find(existsSync);
if (!chrome) throw new Error('Chrome or Edge is needed to draw the pictures');

const work = join(here, '.work');
mkdirSync(work, { recursive: true });

function draw(name, width, height, body, out) {
  const page = join(work, `${name}.html`);
  writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>
    @font-face { font-family: Alexandria; src: url(${font}); font-weight: 700; }
    html, body { margin: 0; width: ${width}px; height: ${height}px; overflow: hidden; background: transparent; }
  </style>${body}<script>document.fonts.ready.then(() => document.title = 'ready')</script>`);
  mkdirSync(dirname(out), { recursive: true });
  execFileSync(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
    '--default-background-color=00000000', '--virtual-time-budget=3000', `--window-size=${width},${height}`,
    `--screenshot=${out}`, pathToFileURL(page).href], { stdio: 'ignore' });
  console.log('made', out);
}

const BLUE = '#2857e0'; // --page in packages/theme/src/pop.css

// TV banner: the face and the name, as at the top of the TV lobby.
draw('banner', 320, 180, `<div style="width:320px;height:180px;background:${BLUE};display:flex;align-items:center;justify-content:center;gap:12px;font-family:Alexandria">
  <img src="${face}" style="width:88px;height:88px">
  <span style="font-weight:700;font-size:33px;color:#ffd23f;white-space:nowrap">hush party!</span>
</div>`, join(res, 'drawable-xhdpi/banner.png'));

// App icons (settings, app list): the round face.
for (const [folder, px] of [['mipmap-mdpi', 48], ['mipmap-hdpi', 72], ['mipmap-xhdpi', 96], ['mipmap-xxhdpi', 144], ['mipmap-xxxhdpi', 192]]) {
  draw(`icon-${px}`, px, px, `<img src="${face}" style="width:${px}px;height:${px}px;display:block">`, join(res, folder, 'ic_launcher.png'));
}

// The website's icons: the same as the app icon. The phone cuts them into its own shape; the face stays inside the safe circle (80%).
for (const [file, px] of [['icon-192.png', 192], ['icon-512.png', 512], ['icon-maskable-512.png', 512], ['apple-touch-icon.png', 180]]) {
  const width = Math.round(px * 0.78);
  draw(`web-${file}`, px, px, `<div style="width:${px}px;height:${px}px;background:${BLUE};display:flex;align-items:center;justify-content:center"><img src="${face}" style="width:${width}px;height:${width}px"></div>`,
    join(root, 'apps/controller/public', file));
}

// The face for the opening screen, as it is.
mkdirSync(join(res, 'drawable-nodpi'), { recursive: true });
copyFileSync(join(root, 'packages/theme/src/logo-face.webp'), join(res, 'drawable-nodpi/logo_face.webp'));
rmSync(work, { recursive: true, force: true });
