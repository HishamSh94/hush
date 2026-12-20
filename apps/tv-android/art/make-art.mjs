// Makes the TV app's pictures from the logo face (packages/theme/src/logo-face.webp), using Chrome to draw them:
//   TV home-screen banner 320x180 (face + "hush party!" badge), app icons, and the face for the opening screen.
// Run from the project folder: node apps/tv-android/art/make-art.mjs
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../../..');
const res = join(here, '../app/src/main/res');
const face = pathToFileURL(join(root, 'packages/theme/src/logo-face.webp')).href;
const font = pathToFileURL(join(root, 'node_modules/@fontsource/baloo-bhaijaan-2/files/baloo-bhaijaan-2-latin-800-normal.woff2')).href;

const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe']
  .find(existsSync);
if (!chrome) throw new Error('Chrome or Edge is needed to draw the pictures');

const work = join(here, '.work');
mkdirSync(work, { recursive: true });

function draw(name, width, height, body, out) {
  const page = join(work, `${name}.html`);
  writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>
    @font-face { font-family: Baloo; src: url(${font}); font-weight: 800; }
    html, body { margin: 0; width: ${width}px; height: ${height}px; overflow: hidden; background: transparent; }
  </style>${body}<script>document.fonts.ready.then(() => document.title = 'ready')</script>`);
  mkdirSync(dirname(out), { recursive: true });
  execFileSync(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
    '--default-background-color=00000000', '--virtual-time-budget=3000', `--window-size=${width},${height}`,
    `--screenshot=${out}`, pathToFileURL(page).href], { stdio: 'ignore' });
  console.log('made', out);
}

// TV banner: night colour, the face with its ink shadow, and the tilted yellow badge (same style as the TV lobby).
draw('banner', 320, 180, `<div style="width:320px;height:180px;background:#1a1238;display:flex;align-items:center;justify-content:center;gap:10px;font-family:Baloo">
  <img src="${face}" style="width:104px;height:104px;filter:drop-shadow(4px 4px 0 #0b061d)">
  <span style="font-weight:800;font-size:31px;line-height:1.3;padding:0 14px;border:3px solid #0b061d;border-radius:99px;background:#ffc93c;color:#2a1b5c;transform:rotate(-3deg);box-shadow:4px 4px 0 #0b061d;white-space:nowrap">hush party!</span>
</div>`, join(res, 'drawable-xhdpi/banner.png'));

// App icons (settings, app list): the round face.
for (const [folder, px] of [['mipmap-mdpi', 48], ['mipmap-hdpi', 72], ['mipmap-xhdpi', 96], ['mipmap-xxhdpi', 144], ['mipmap-xxxhdpi', 192]]) {
  draw(`icon-${px}`, px, px, `<img src="${face}" style="width:${px}px;height:${px}px;display:block">`, join(res, folder, 'ic_launcher.png'));
}

// The face for the opening screen, as it is.
mkdirSync(join(res, 'drawable-nodpi'), { recursive: true });
copyFileSync(join(root, 'packages/theme/src/logo-face.webp'), join(res, 'drawable-nodpi/logo_face.webp'));
rmSync(work, { recursive: true, force: true });
