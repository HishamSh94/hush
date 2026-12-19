// npm run dev:accounts: the same as npm run dev, with player accounts switched on (on this computer only).
// Nothing is emailed: the sign-in codes appear in this window ("[accounts] code for …").
import { spawn } from 'node:child_process';

const child = spawn('npm run dev', { stdio: 'inherit', shell: true, env: { ...process.env, VITE_ACCOUNTS: 'on' } });
child.on('exit', (code) => process.exit(code ?? 0));
