// Builds the website for Cloudflare Pages: one folder (apps/controller/dist) with
//   /          the home page and the phone pages
//   /tv/       the TV page
// Run: npm run build:web
import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { codeFileId } from '../packages/shared/src/errorReport.ts';

const run = (command) => execSync(command, { stdio: 'inherit' });

run('node scripts/game-versions.mjs');
run('npm run build -w @hush/controller');
run('npm run build -w @hush/host');

const site = 'apps/controller/dist';
const tv = `${site}/tv`;
if (existsSync(tv)) rmSync(tv, { recursive: true });
cpSync('apps/host/dist', tv, { recursive: true });

// Source maps: they turn "index-AbC123.js:1:48211" in an error report into our real file and line. They hold our whole
// code, so they never go on the website: they move to a private folder, together with a copy of each code file marked
// with its ID (codeFileId), and from there to our Sentry project. The website's own files stay untouched.
const maps = 'node_modules/.cache/source-maps';
rmSync(maps, { recursive: true, force: true });
for (const folder of ['files', 'tv/files']) {
  mkdirSync(`${maps}/${folder}`, { recursive: true });
  for (const name of readdirSync(`${site}/${folder}`).filter((file) => file.endsWith('.js.map'))) {
    const file = `${folder}/${name.slice(0, -'.map'.length)}`;
    const id = codeFileId(`/${file}`);
    const map = JSON.parse(readFileSync(`${site}/${file}.map`, 'utf8'));
    writeFileSync(`${maps}/${file}.map`, JSON.stringify({ ...map, debug_id: id, debugId: id }));
    const code = readFileSync(`${site}/${file}`, 'utf8').trimEnd();
    writeFileSync(`${maps}/${file}`, `${code}\n//# debugId=${id}\n//# sourceMappingURL=${name}\n`);
    rmSync(`${site}/${file}.map`);
  }
}
const left = readdirSync(site, { recursive: true }).filter((file) => String(file).endsWith('.map'));
if (left.length) throw new Error(`Source maps must not go on the website: ${left.join(', ')}`);

// Only where SENTRY_AUTH_TOKEN is set (Cloudflare's build settings; a secret, never in the repo).
// If Sentry is down the website still goes live; only the error reports are harder to read.
if (process.env.SENTRY_AUTH_TOKEN) {
  try {
    execSync(`npx --yes sentry@4.8.0 sourcemap upload ${maps} --no-rewrite`, {
      stdio: 'inherit',
      timeout: 180_000,
      env: { ...process.env, SENTRY_ORG: 'hushparty', SENTRY_PROJECT: 'hush-party-web' },
    });
  } catch {
    console.warn('\nWARNING: the source maps did not reach Sentry. The website is fine; error reports show unreadable code.');
  }
}

// Cache rules for Cloudflare. Files in files/ get a new name whenever they change (index-AbC123.js),
// so a TV or phone may keep them for a year without asking again: a second visit starts almost instantly.
// The pages themselves (index.html) are still checked every time, so a new version arrives at once.
//
// Security headers for every page: only our own code runs (Content-Security-Policy), nobody can show the site inside
// theirs, and browsers only ever use https. "connect-src" is what the pages talk to: the rooms and the error reports.
const reports = /SENTRY_DSN_WEB = 'https:\/\/\w+@([\w.]+\.sentry\.io)\//.exec(readFileSync('packages/shared/src/errorReport.ts', 'utf8'))?.[1];
if (!reports) throw new Error('No Sentry address found: check SENTRY_DSN_WEB and the Content-Security-Policy');
const policy = [
  "default-src 'self'",
  // Cloudflare adds its own visitor statistics (Web Analytics) to the pages; nothing else from outside may run.
  "script-src 'self' https://static.cloudflareinsights.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  `connect-src 'self' wss://hushparty.app wss://www.hushparty.app https://${reports} https://cloudflareinsights.com`,
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');
const everywhere = {
  'Content-Security-Policy': policy,
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
};
writeFileSync(
  `${site}/_headers`,
  [
    `/*\n${Object.entries(everywhere).map(([name, value]) => `  ${name}: ${value}\n`).join('')}`,
    ...['/files/*', '/tv/files/*'].map((path) => `${path}\n  Cache-Control: public, max-age=31536000, immutable\n`),
  ].join('\n'),
);
// For search engines: the pages worth finding, with one for every game (apps/controller/src/Games.tsx).
const games = readdirSync('games').map((folder) => /\bid: '([\w-]+)'/.exec(readFileSync(`games/${folder}/src/info.ts`, 'utf8'))[1]);
const pages = ['', 'about', 'games', ...games.map((id) => `games/${id}`), 'privacy', 'terms', 'delete-account'];
writeFileSync(
  `${site}/sitemap.xml`,
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((page) => `  <url><loc>https://hushparty.app/${page}</loc></url>\n`).join('')}</urlset>\n`,
);
writeFileSync(`${site}/robots.txt`, 'User-agent: *\nDisallow: /j/\nDisallow: /admin\n\nSitemap: https://hushparty.app/sitemap.xml\n');
console.log(`\nWebsite ready in ${site} (TV page in ${tv}).`);
