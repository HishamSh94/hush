// Builds the website for Cloudflare Pages: one folder (apps/controller/dist) with
//   /          the home page and the phone pages
//   /tv/       the TV page
// Run: npm run build:web
import { execSync } from 'node:child_process';
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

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
    ...['/assets/*', '/tv/assets/*'].map((path) => `${path}\n  Cache-Control: public, max-age=31536000, immutable\n`),
  ].join('\n'),
);
console.log(`\nWebsite ready in ${site} (TV page in ${tv}).`);
