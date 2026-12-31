// A fingerprint of every game's server code: its rules, its questions and the engine that runs it.
// After an update Cloudflare restarts the open rooms. A running game goes on when its fingerprint is still the same,
// so a new font, picture or page never ends anybody's game (owner's game night, 2026-12-31).
// Runs as part of "npm run build:web", so the published fingerprints always belong to the published code.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild'; // comes with wrangler, which bundles the server with it too

export async function gameVersions(root = process.cwd()) {
  const entries = readdirSync(`${root}/games`).map(async (folder) => {
    const id = /\bid: '([\w-]+)'/.exec(readFileSync(`${root}/games/${folder}/src/info.ts`, 'utf8'))[1];
    // The same code the server runs for this game. Without comments and unused parts, so only real changes count.
    const { outputFiles } = await build({
      stdin: { contents: `export * from './games/${folder}/src/rules.ts'; export { GameRun } from './apps/edge/src/gameRun.ts';`, resolveDir: root },
      bundle: true, minify: true, format: 'esm', platform: 'neutral', target: 'es2024', write: false, logLevel: 'error',
    });
    return [id, createHash('sha256').update(outputFiles[0].contents).digest('hex').slice(0, 16)];
  });
  return Object.fromEntries((await Promise.all(entries)).sort(([a], [b]) => (a < b ? -1 : 1)));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  writeFileSync('apps/edge/src/gameVersions.json', `${JSON.stringify(await gameVersions(), null, 2)}\n`);
  console.log('Game fingerprints written.');
}
