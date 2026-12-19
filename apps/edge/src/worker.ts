// Hush Party on Cloudflare (test, 2026-12-17): the website plus the game rooms, in one Worker.
//   /rooms/health           is the server awake? (always: Durable Objects start instantly)
//   /rooms/stats            play statistics page (counts only), /rooms/stats.json the same as data
//   /rooms/busy             how many rooms and phones are connected now (look before publishing an update)
//   /rooms/stats/join       phones report how joining went (POST, once per page visit)
//   /rooms/new?language=en  the TV opens a WebSocket here: a new room with a fresh 4-letter code
//   /rooms/ABCD?name=…      a phone joins room ABCD (or ?ticket=… to get its seat back)
//   /auth/…                 player accounts (accounts.ts), only when they are switched on
// Each room is one Durable Object, named by its code, running PartyCore (room.ts).
// Everything else is the website (apps/controller/dist), served as before.
import { DurableObject } from 'cloudflare:workers';
import { ACCOUNTS, APP_NAME, PORTS, PlayStats, generateRoomCode, isValidRoomCode, normalizeRoomCode, statsPage, type PlayStatsData, type ServerHealth, type StatsEvent } from '@hush/shared';
import { cleanUpAccounts, handleAccounts, isSignedIn, type AccountDeps } from './accounts.ts';
import { CODE_SENDER, codeEmail } from './codeEmail.ts';
import { EDGE_GAMES } from './games.ts';
import { EDGE_CLOSE } from './protocol.ts';
import { PartyCore, SAVE_VALID_MS, type JoinRequest, type Peer, type SavedRoom } from './room.ts';

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  ROOMS: DurableObjectNamespace<PartyRoomObject>;
  STATS: DurableObjectNamespace<StatsObject>;
  /** At home only (npm run dev): this computer's Wi-Fi address, for the TV's QR code. */
  LAN_ADDRESS?: string;
  ACCOUNTS_DB?: D1Database;
  /** Cloudflare's email sender (send_email in wrangler.jsonc). */
  EMAIL?: SendEmail;
  /** Google sign-in keys. The secret is set in the Cloudflare dashboard, never in the repo. */
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  /** At home only: 'on' with npm run dev:accounts, 'off' with npm run dev. */
  DEV_ACCOUNTS?: string;
}

const accountsMode = (env: Env) => (env.DEV_ACCOUNTS === 'on' || env.DEV_ACCOUNTS === 'off' ? env.DEV_ACCOUNTS : ACCOUNTS);

function accountDeps(env: Env, url: URL): AccountDeps | null {
  if (!env.ACCOUNTS_DB) return null;
  const home = env.DEV_ACCOUNTS === 'on';
  const mailer = env.EMAIL;
  let sendCode: AccountDeps['sendCode'] = null;
  if (home) sendCode = async (email, code) => console.log(`[accounts] code for ${email}: ${code}`); // no email at home
  else if (mailer) {
    sendCode = async (email, code, language) => {
      await mailer.send({ from: CODE_SENDER, to: email, ...codeEmail(code, language) });
    };
  }
  return {
    db: env.ACCOUNTS_DB,
    now: () => Date.now(),
    sendCode,
    google:
      env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
        ? { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET, fetch: (...args) => fetch(...args) }
        : null,
    pages: home ? `${url.protocol}//${url.hostname}:${PORTS.controller}` : url.origin,
  };
}

/** Says no to a phone the way a room does, so it can show why. */
function refuseJoin(reason: 'SIGN_IN'): Response {
  const pair = new WebSocketPair();
  pair[1].accept();
  pair[1].send(JSON.stringify({ t: 'error', reason }));
  pair[1].close(EDGE_CLOSE.refused, '');
  return new Response(null, { status: 101, webSocket: pair[0] });
}

/** The one statistics object every room reports to. */
const statsOf = (env: Env) => env.STATS.get(env.STATS.idFromName('all'));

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
  /** Every hour (triggers in wrangler.jsonc). */
  async scheduled(_event: unknown, env: Env): Promise<void> {
    if (env.ACCOUNTS_DB && accountsMode(env) !== 'off') await cleanUpAccounts(env.ACCOUNTS_DB, Date.now());
  },

  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/auth/')) {
      const deps = accountsMode(env) === 'off' ? null : accountDeps(env, url);
      if (!deps) return new Response('Not found', { status: 404 });
      if (!originAllowed(request, url)) return new Response('Not allowed', { status: 403 });
      const response = cors(request, await handleAccounts(request, deps));
      // At home the phone page is on another port: let it send its cookie along.
      if (request.headers.get('Origin')) response.headers.set('Access-Control-Allow-Credentials', 'true');
      return response;
    }
    if (!url.pathname.startsWith('/rooms/')) return env.ASSETS.fetch(request);
    if (!originAllowed(request, url)) return new Response('Not allowed', { status: 403 });

    const part = url.pathname.slice('/rooms/'.length);
    if (part === 'health') {
      const body: ServerHealth = { name: `${APP_NAME} rooms`, status: 'ok', time: new Date().toISOString(), lanAddress: env.LAN_ADDRESS ?? null };
      return cors(request, Response.json(body));
    }
    if (part === 'busy') return cors(request, Response.json(await statsOf(env).busyNow()));
    if (part === 'stats' || part === 'stats.json') {
      const snapshot = await statsOf(env).snapshot();
      if (part === 'stats.json') return cors(request, Response.json(snapshot));
      return new Response(statsPage(snapshot, 'Counting since'), { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }
    if (part === 'stats/join' && request.method === 'POST') {
      // Plain text JSON (no "may I?" request first); sendBeacon delivers it even while the page closes.
      let report: unknown = null;
      try {
        report = JSON.parse((await request.text()).slice(0, 500));
      } catch {
        /* not a report */
      }
      await statsOf(env).joinReport(report);
      return cors(request, Response.json({ ok: true }));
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
    // Coming back to a seat (ticket) needs no second check.
    if (accountsMode(env) === 'on' && !url.searchParams.get('ticket')) {
      const deps = accountDeps(env, url);
      if (!deps || !(await isSignedIn(request, deps))) return refuseJoin('SIGN_IN');
    }
    return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(new Request(`${url.origin}/join?code=${code}&${url.searchParams}`, request));
  },
} satisfies ExportedHandler<Env>;

/**
 * One party room. Lives in memory while the TV or a phone is connected (sockets keep it awake).
 * Cloudflare restarts it after every published update: the players and settings are saved, so the screens'
 * automatic reconnect finds the same room (in the lobby: a running game is lost).
 */
export class PartyRoomObject extends DurableObject<Env> {
  private core: PartyCore | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    void ctx.blockConcurrencyWhile(async () => {
      const kept = await ctx.storage.get<{ code: string; room: SavedRoom }>('room');
      if (!kept) return;
      if (Date.now() - kept.room.savedAt > SAVE_VALID_MS) {
        await ctx.storage.deleteAll();
        return;
      }
      console.log(`[rooms] ${kept.code} is back after a restart`);
      this.core = this.makeCore(kept.code, kept.room);
    });
  }

  private makeCore(code: string, saved?: SavedRoom): PartyCore {
    return new PartyCore(code, realClock(), EDGE_GAMES, () => void this.ctx.storage.deleteAll(), this.statsSink(), {
      saved,
      onSave: (room) => {
        // Saving must never stop a party.
        Promise.all([
          this.ctx.storage.put('room', { code, room }),
          this.ctx.storage.setAlarm(Date.now() + SAVE_VALID_MS + 60_000), // an open room saves again long before this
        ]).catch((error: unknown) => console.error(`[${code}] could not save`, error));
      },
      onBusy: (players, playing) => void statsOf(this.env).busy(code, players, playing).catch(() => {}),
    });
  }

  /** Cut off by a restart and nobody came back: the saved names must not stay behind. */
  async alarm(): Promise<void> {
    if (this.core && !this.core.isClosed) return;
    await this.ctx.storage.deleteAll();
  }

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
      core = this.core = this.makeCore(params.get('code') ?? '');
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

  /** Statistics events go to the statistics object in small batches (one call per burst of events). */
  private statsSink() {
    let waiting: StatsEvent[] = [];
    return (event: StatsEvent) => {
      if (waiting.length === 0) {
        queueMicrotask(() => {
          const batch = waiting;
          waiting = [];
          void statsOf(this.env).record(batch).catch(() => {}); // statistics never get in the way of playing
        });
      }
      waiting.push(event);
    };
  }
}

/** Most join reports accepted per hour (a little protection against someone flooding the counts). */
const REPORTS_PER_HOUR = 2000;

/**
 * Play statistics for every room, saved in this object's own storage: unlike the Render server, the counts
 * survive restarts and new versions. Counts only, never names. Each closed room is also logged ("[stats]").
 */
export class StatsObject extends DurableObject<Env> {
  private stats: PlayStats | null = null;
  private reportWindow = { start: 0, count: 0 };

  private async load(): Promise<PlayStats> {
    if (!this.stats) {
      const saved = await this.ctx.storage.get<PlayStatsData>('stats');
      this.stats = saved ? PlayStats.fromData(saved) : new PlayStats();
    }
    return this.stats;
  }

  async record(events: unknown[]) {
    const stats = await this.load();
    for (const event of events.slice(0, 100)) {
      stats.apply(event);
      if (Array.isArray(event) && event[0] === 'roomClosed') console.log(`[stats] room ${JSON.stringify(event[1])}`);
    }
    await this.ctx.storage.put('stats', stats.toData());
  }

  async joinReport(report: unknown) {
    const now = Date.now();
    if (now - this.reportWindow.start > 3_600_000) this.reportWindow = { start: now, count: 0 };
    if (++this.reportWindow.count > REPORTS_PER_HOUR) return;
    await this.record([['joinReport', report]]);
  }

  /** Rooms with people in them (memory only; every such room reports about once a minute). */
  private readonly rooms = new Map<string, { at: number; players: number; playing: boolean }>();

  async busy(code: string, players: number, playing: boolean) {
    this.rooms.set(code, { at: Date.now(), players, playing });
  }

  async busyNow() {
    for (const [code, room] of this.rooms) if (Date.now() - room.at > 130_000) this.rooms.delete(code);
    const rooms = [...this.rooms.values()];
    return { rooms: rooms.length, playing: rooms.filter((r) => r.playing).length, players: rooms.reduce((sum, r) => sum + r.players, 0) };
  }

  async snapshot() {
    return (await this.load()).snapshot();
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
