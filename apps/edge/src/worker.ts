// Hush Party on Cloudflare (test, 2026-12-17): the website plus the game rooms, in one Worker.
//   /rooms/health           is the server awake? (always: Durable Objects start instantly)
//   /rooms/new?language=en  the TV opens a WebSocket here: a new room with a fresh 4-letter code
//   /rooms/ABCD?name=…      a phone joins room ABCD (or ?ticket=… to get its seat back)
// Each room is one Durable Object, named by its code, running PartyCore (room.ts).
// Everything else is the website (apps/controller/dist), served as before.
import { DurableObject } from 'cloudflare:workers';
import { APP_NAME, generateRoomCode, isValidRoomCode, normalizeRoomCode, type ServerHealth } from '@hush/shared';
import { EDGE_GAMES } from './games.ts';
import { PartyCore, type JoinRequest, type Peer } from './room.ts';

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  ROOMS: DurableObjectNamespace<PartyRoomObject>;
}

/** Only our own pages may open rooms (and, while testing, pages on this computer or Wi-Fi). */
function originAllowed(request: Request, url: URL): boolean {
  const origin = request.headers.get('Origin');
  if (!origin) return true; // not a browser
  try {
    const from = new URL(origin);
    if (from.host === url.host) return true;
    const local = (host: string) => host === 'localhost' || host === '127.0.0.1' || /^(10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(host);
    return local(url.hostname) && local(from.hostname);
  } catch {
    return false;
  }
}

function cors(request: Request, response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set('Access-Control-Allow-Origin', request.headers.get('Origin') ?? '*');
  headers.set('Vary', 'Origin');
  return new Response(response.body, { status: response.status, headers });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/rooms/')) return env.ASSETS.fetch(request);
    if (!originAllowed(request, url)) return new Response('Not allowed', { status: 403 });

    const part = url.pathname.slice('/rooms/'.length);
    if (part === 'health') {
      const body: ServerHealth = { name: `${APP_NAME} rooms`, status: 'ok', time: new Date().toISOString(), lanAddress: null };
      return cors(request, Response.json(body));
    }
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });

    if (part === 'new') {
      // A fresh code nobody is using: the room's Durable Object says no if its code is taken.
      for (let i = 0; i < 20; i++) {
        const code = generateRoomCode(() => false);
        const response = await env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(new Request(`${url.origin}/open?code=${code}&${url.searchParams}`, request));
        if (response.status !== 409) return response;
      }
      return new Response('No free room code', { status: 503 });
    }

    if (!isValidRoomCode(part)) return new Response('Bad room code', { status: 404 });
    const code = normalizeRoomCode(part);
    return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(new Request(`${url.origin}/join?code=${code}&${url.searchParams}`, request));
  },
} satisfies ExportedHandler<Env>;

/** One party room. Lives in memory while the TV or a phone is connected (sockets keep it awake). */
export class PartyRoomObject extends DurableObject<Env> {
  private core: PartyCore | null = null;

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const opening = url.pathname === '/open';
    const params = url.searchParams;

    if (opening) {
      if (this.core && !this.core.isClosed) return new Response('Code in use', { status: 409 });
    }

    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    server.accept();
    const peer: Peer = {
      send: (message) => {
        try {
          server.send(JSON.stringify(message));
        } catch {
          /* already closed */
        }
      },
      close: (code) => {
        try {
          server.close(code, '');
        } catch {
          /* already closed */
        }
      },
    };

    let core = this.core && !this.core.isClosed ? this.core : null;
    if (opening) {
      core = this.core = new PartyCore(params.get('code') ?? '', realClock(), EDGE_GAMES);
    }

    let request_: JoinRequest;
    const ticket = params.get('ticket');
    if (opening) request_ = { role: 'host', language: params.get('language') ?? undefined };
    else if (ticket) request_ = { role: 'rejoin', ticket };
    else request_ = { role: 'player', name: params.get('name') ?? '', avatar: params.get('avatar') ?? undefined, language: params.get('language') ?? undefined };

    if (!core) {
      peer.send({ t: 'error', reason: ticket ? 'SEAT_GONE' : 'ROOM_NOT_FOUND' });
      peer.close(4400);
      return new Response(null, { status: 101, webSocket: client });
    }

    const id = core.connect(peer, request_);
    if (id !== null) {
      const room = core;
      server.addEventListener('message', (event) => room.message(id, typeof event.data === 'string' ? event.data : ''));
      server.addEventListener('close', () => room.dropped(id, peer));
      server.addEventListener('error', () => room.dropped(id, peer));
    }
    return new Response(null, { status: 101, webSocket: client });
  }
}

function realClock() {
  return {
    now: () => Date.now(),
    random: () => Math.random(),
    setTimer(ms: number, fn: () => void) {
      const timer = setTimeout(fn, ms);
      return () => clearTimeout(timer);
    },
  };
}
