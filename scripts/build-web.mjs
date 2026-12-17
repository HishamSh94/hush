// Builds the website for Cloudflare Pages: one folder (apps/controller/dist) with
//   /          the home page and the phone pages
//   /tv/       the TV page
// Run: npm run build:web
import { execSync } from 'node:child_process';
import { cpSync, existsSync, rmSync, writeFileSync } from 'node:fs';

const run = (command) => execSync(command, { stdio: 'inherit' });

run('npm run build -w @hush/controller');
run('npm run build -w @hush/host');

const site = 'apps/controller/dist';
const tv = `${site}/tv`;
if (existsSync(tv)) rmSync(tv, { recursive: true });
cpSync('apps/host/dist', tv, { recursive: true });

// Cache rules for Cloudflare. Files in assets/ get a new name whenever they change (index-AbC123.js),
// so a TV or phone may keep them for a year without asking again: a second visit starts almost instantly.
// The pages themselves (index.html) are still checked every time, so a new version arrives at once.
writeFileSync(
  `${site}/_headers`,
  ['/assets/*', '/tv/assets/*'].map((path) => `${path}\n  Cache-Control: public, max-age=31536000, immutable\n`).join('\n'),
);
console.log(`\nWebsite ready in ${site} (TV page in ${tv}).`);
