// Hush realtime server.
// Right now it only answers "I'm alive". Rooms (Colyseus) come in Step 1, part 3.
import { createServer } from 'node:http';
import { APP_NAME, PORTS, type ServerHealth } from '@hush/shared';

const port = Number(process.env.PORT ?? PORTS.server);

const server = createServer((req, res) => {
  // Allow the host and phone pages (on other ports) to call us.
  res.setHeader('Access-Control-Allow-Origin', '*');

  if (req.method === 'GET' && req.url === '/') {
    const body: ServerHealth = { name: `${APP_NAME} server`, status: 'ok', time: new Date().toISOString() };
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not found');
});

// 0.0.0.0 = reachable from other devices on the home Wi-Fi (phones, TV).
server.listen(port, '0.0.0.0', () => {
  console.log(`${APP_NAME} server running on http://localhost:${port}`);
});
