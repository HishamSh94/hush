// npm run dev: the Cloudflare game server on this computer (port 8787), reachable from phones on the Wi-Fi.
// The TV page asks it for this computer's Wi-Fi address, to put in the QR code.
import { spawn } from 'node:child_process';
import { findLanAddress } from '../server/src/lanAddress.ts';

const lan = findLanAddress();
const args = ['wrangler', 'dev', '--config', '../../wrangler.jsonc', '--port', '8787', '--ip', '0.0.0.0'];
if (lan) args.push('--var', `LAN_ADDRESS:${lan}`);
// npm run dev:accounts: everyone must sign in; the codes appear in this window instead of an inbox.
// npm run dev: nobody needs an account, whatever the website does.
args.push('--var', `DEV_ACCOUNTS:${process.env.VITE_ACCOUNTS === 'on' ? 'on' : 'off'}`);
const child = spawn('npx', args, { stdio: 'inherit', shell: true });
child.on('exit', (code) => process.exit(code ?? 0));
