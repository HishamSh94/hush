// Hush Party realtime server: starts the game server on the home network.
import { APP_NAME, PORTS } from '@hush/shared';
import { createGameServer } from './app.ts';
import { reportCrashesThenExit } from './errorReporting.ts';

// A crash is reported to Sentry before the server stops (online only).
reportCrashesThenExit();

const port = Number(process.env.PORT ?? PORTS.server);
const server = createGameServer();

// 0.0.0.0 = reachable from other devices on the home Wi-Fi (phones, TV).
await server.listen(port, '0.0.0.0');
console.log(`${APP_NAME} server running on http://localhost:${port}`);
