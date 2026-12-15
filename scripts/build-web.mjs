// Builds the website for Cloudflare Pages: one folder (apps/controller/dist) with
//   /          the home page and the phone pages
//   /tv/       the TV page
// Run: npm run build:web
import { execSync } from 'node:child_process';
import { cpSync, existsSync, rmSync } from 'node:fs';

const run = (command) => execSync(command, { stdio: 'inherit' });

run('npm run build -w @hush/controller');
run('npm run build -w @hush/host');

const site = 'apps/controller/dist';
const tv = `${site}/tv`;
if (existsSync(tv)) rmSync(tv, { recursive: true });
cpSync('apps/host/dist', tv, { recursive: true });
console.log(`\nWebsite ready in ${site} (TV page in ${tv}).`);
