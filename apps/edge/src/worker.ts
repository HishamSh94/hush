// Hush Party on Cloudflare (test, 2026-12-17): the website plus the game rooms, in one Worker.
//   /rooms/health           is the server awake? (always: Durable Objects start instantly)
//   /auth/admin?days=7      the owner's dashboard as data (the page is /admin); POST: a report is done, a switch, the message, Hush Pro
//   /auth/admin?content=…   how many questions there are (all), or those of one game (&language=ar)
//   /rooms/busy             how many rooms and phones are connected now (look before publishing an update)
//   /rooms/stats/join       phones report how joining went (POST, once per page visit)
//   /rooms/new?language=en  the TV opens a WebSocket here: a new room with a fresh 4-letter code (&free=try: with the free limits)
//   /rooms/ABCD?name=…      a phone joins room ABCD (or ?ticket=… to get its seat back)
//   /auth/…                 player accounts (accounts.ts), only when they are switched on
// Each room is one Durable Object, named by its code, running PartyCore (room.ts).
// Everything else is the website (apps/controller/dist), served as before.
import { DurableObject } from 'cloudflare:workers';
import { ACCOUNTS, APP_NAME, PORTS, PlayStats, generateRoomCode, isValidRoomCode, normalizeRoomCode, parseJoinReport, type ControlChange, type Controls, type DashboardData, type LiveNow, type PlayStatsData, type QuestionReport, type ServerHealth, type StatsEvent } from '@hush/shared';
import { cleanUpAccounts, countAccounts, handleAccounts, ownerCheck, playerOf, report, type AccountDeps } from './accounts.ts';
import { CODE_SENDER, codeEmail } from './codeEmail.ts';
import { applyChange, cleanControls, countContent, readChange } from './controls.ts';
import { Dashboard, periodOf } from './dashboard.ts';
import { isCodeFile, missingFileCheck } from './files.ts';
import { MAX_NOTES, PIECE, type GameHead, type GameLog, type SavedGame } from './gameRun.ts';
import { EDGE_GAMES } from './games.ts';
import GAME_VERSIONS from './gameVersions.json';
import { EDGE_CLOSE } from './protocol.ts';
import { answerPro, readProRequest } from './proGifts.ts';
import { markPlayerReport, playerReports, savePlayerReport } from './playerReports.ts';
import { PartyCore, SAVE_VALID_MS, type JoinRequest, type Peer, type RoomKeeping, type SavedRoom } from './room.ts';
import { cors, networkOf, originAllowed, readSmall, withSecurityHeaders, type Watched } from './security.ts';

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
  /** How many requests one internet address may send a minute (ratelimits in wrangler.jsonc). */
  LIMIT_AUTH?: RateLimit;
  LIMIT_ROOMS?: RateLimit;
  LIMIT_NEW_ROOMS?: RateLimit;
  /** Fingerprints of the owner's email address (emailFingerprint): who may open the dashboard. */
  OWNERS?: string;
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
    alert:
      mailer && !home
        ? async (subject, text) => {
            await mailer.send({ from: CODE_SENDER, to: CODE_SENDER.email, subject, text }); // hello@ goes to the owner
          }
        : null,
    google:
      env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
        ? { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET, fetch: (...args) => fetch(...args) }
        : null,
    pages: home ? `${url.protocol}//${url.hostname}:${PORTS.controller}` : url.origin,
  };
}

/** The most pieces one game's notes can take. */
const PIECES = Math.ceil(MAX_NOTES / PIECE) + 1;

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

/** Logged, counted and, when it keeps happening, emailed to the owner. */
async function suspicious(env: Env, url: URL, what: Watched) {
  const deps = accountDeps(env, url);
  if (deps) await report(deps, what);
  else console.warn(`[security] ${what}`);
}

/** Each address that is over its limit is reported once a minute, not for every refused request. */
const reported = new Map<string, number>();

async function tooMany(request: Request, env: Env, url: URL): Promise<Response | null> {
  const auth = url.pathname.startsWith('/auth/');
  const limiter = auth ? env.LIMIT_AUTH : url.pathname === '/rooms/new' ? env.LIMIT_NEW_ROOMS : env.LIMIT_ROOMS;
  const from = networkOf(request.headers.get('CF-Connecting-IP') ?? 'local');
  if (!limiter || (await limiter.limit({ key: from })).success) return null;
  const now = Date.now();
  if (now - (reported.get(from) ?? 0) > 60_000) {
    if (reported.size > 1000) reported.clear();
    reported.set(from, now);
    await suspicious(env, url, 'too many requests');
  }
  return Response.json({ error: 'TOO_MANY' }, { status: 429, headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' } });
}

export default {
  /** Every hour (triggers in wrangler.jsonc). */
  async scheduled(_event: unknown, env: Env): Promise<void> {
    if (env.ACCOUNTS_DB && accountsMode(env) !== 'off') await cleanUpAccounts(env.ACCOUNTS_DB, Date.now());
  },

  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (isCodeFile(url.pathname)) return missingFileCheck(await env.ASSETS.fetch(request));
    if (!url.pathname.startsWith('/auth/') && !url.pathname.startsWith('/rooms/')) return env.ASSETS.fetch(request);
    try {
      if (!originAllowed(request, url)) {
        const refused = await tooMany(request, env, url);
        if (!refused) await suspicious(env, url, 'request from another website');
        return withSecurityHeaders(refused ?? new Response('Not allowed', { status: 403 }));
      }
      const refused = await tooMany(request, env, url);
      return withSecurityHeaders(refused ? cors(request, refused) : await answer(request, env, url));
    } catch (error) {
      // Never show what went wrong inside.
      console.error('[worker]', url.pathname.split('/')[1], error instanceof Error ? error.message : 'failed');
      await suspicious(env, url, 'server error');
      return withSecurityHeaders(new Response('Something went wrong', { status: 500 }));
    }
  },
} satisfies ExportedHandler<Env>;

/** The owner's dashboard. At home without accounts (npm run dev) it is open. */
async function admin(request: Request, env: Env, url: URL): Promise<Response> {
  const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
  const deps = accountsMode(env) === 'off' ? null : accountDeps(env, url);
  if (env.DEV_ACCOUNTS !== 'off') {
    const who = deps ? await ownerCheck(request, deps, env.OWNERS ?? '') : 'NOT_OWNER';
    if (who !== 'ok') return reply({ error: who }, who === 'SIGN_IN' ? 401 : 403);
  }
  if (request.method === 'POST') {
    // Browsers always say where a POST comes from; originAllowed checked it.
    if (!request.headers.get('Origin')) return reply({ error: 'BAD_REQUEST' }, 403);
    type Asked = Partial<QuestionReport> & { set?: unknown; pro?: unknown; player?: unknown };
    let asked = null as Asked | null;
    try {
      asked = JSON.parse((await readSmall(request, 2500)) ?? '') as Asked | null;
    } catch {
      /* not a request of ours */
    }
    if (asked?.pro !== undefined) {
      if (!deps) return reply({ error: 'NOT_SET_UP' }, 503);
      const wanted = readProRequest(asked, Date.now());
      if (!wanted) return reply({ error: 'BAD_REQUEST' }, 400);
      const answer = await answerPro(deps.db, wanted, Date.now());
      return answer ? reply(answer) : reply({ error: 'NO_ACCOUNT' }, 404);
    }
    if (asked?.set !== undefined) {
      const change = readChange(asked, EDGE_GAMES);
      if (!change) return reply({ error: 'BAD_REQUEST' }, 400);
      const controls = await statsOf(env).change(change);
      return controls === 'LAST_ONE' ? reply({ error: controls }, 409) : reply({ controls });
    }
    const { game, language, item, status } = asked ?? {};
    if (asked?.player !== undefined) {
      if (!deps) return reply({ error: 'NOT_SET_UP' }, 503);
      if (!Number.isSafeInteger(asked.player) || (status !== 'open' && status !== 'done')) return reply({ error: 'BAD_REQUEST' }, 400);
      await markPlayerReport(deps.db, asked.player as number, status);
      return reply({ ok: true });
    }
    if (typeof game !== 'string' || typeof language !== 'string' || typeof item !== 'string' || (status !== 'open' && status !== 'done')) return reply({ error: 'BAD_REQUEST' }, 400);
    return reply({ ok: await statsOf(env).markReport(game, language, item, status) });
  }
  const content = url.searchParams.get('content');
  if (content === 'all') return reply(countContent(EDGE_GAMES));
  if (content !== null) return reply(EDGE_GAMES.get(content)?.content?.(url.searchParams.get('language') === 'en' ? 'en' : 'ar') ?? []);
  const days = periodOf(url.searchParams.get('days'));
  const [data, accounts, players] = await Promise.all([
    statsOf(env).dashboard(days),
    deps ? countAccounts(deps.db, days ? Date.now() - days * 86_400_000 : 0) : null,
    deps ? playerReports(deps.db) : [],
  ]);
  return reply({ ...data, accounts, players } satisfies DashboardData);
}

async function answer(request: Request, env: Env, url: URL): Promise<Response> {
  if (url.pathname === '/auth/admin') {
    const response = cors(request, await admin(request, env, url));
    if (request.headers.get('Origin')) response.headers.set('Access-Control-Allow-Credentials', 'true');
    return response;
  }
  if (url.pathname.startsWith('/auth/')) {
    const deps = accountsMode(env) === 'off' ? null : accountDeps(env, url);
    if (!deps) return new Response('Not found', { status: 404 });
    const response = cors(request, await handleAccounts(request, deps));
    // At home the phone page is on another port: let it send its cookie along.
    if (request.headers.get('Origin')) response.headers.set('Access-Control-Allow-Credentials', 'true');
    return response;
  }
  const part = url.pathname.slice('/rooms/'.length);
  if (part === 'health') {
    const body: ServerHealth = { name: `${APP_NAME} rooms`, status: 'ok', time: new Date().toISOString(), lanAddress: env.LAN_ADDRESS ?? null };
    return cors(request, Response.json(body));
  }
  if (part === 'busy') return cors(request, Response.json(await statsOf(env).busyNow()));
  // The open statistics page of before: private now.
  if (part === 'stats' || part === 'stats.json') return new Response(null, { status: 302, headers: { Location: '/admin' } });
  if (part === 'stats/join' && request.method === 'POST') {
    // Plain text JSON (no "may I?" request first); sendBeacon delivers it even while the page closes.
    let report: unknown = null;
    try {
      report = JSON.parse((await readSmall(request, 500)) ?? '');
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
  const back = url.searchParams.has('ticket');
  const deps = accountsMode(env) === 'off' ? null : accountDeps(env, url);
  let player: Awaited<ReturnType<typeof playerOf>> = null;
  try {
    player = deps && (await playerOf(request, deps));
  } catch (error) {
    if (!back) throw error; // somebody with a seat always gets back in
  }
  // Coming back to a seat (ticket) needs no sign-in; it only brings Hush Pro along if they got it meanwhile.
  if (accountsMode(env) === 'on' && !back && !player) return refuseJoin('SIGN_IN');
  // Only the account says who this is and who has Pro, never the address the phone asked for.
  const params = new URLSearchParams(url.searchParams);
  params.set('code', code);
  params.set('pro', String(player?.proUntil ?? 0));
  params.set('account', player?.id ?? '');
  return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(new Request(`${url.origin}/join?${params}`, request));
}

/**
 * One party room. Lives in memory while the TV or a phone is connected (sockets keep it awake).
 * Cloudflare restarts it after every published update: the players and settings are saved, so the screens'
 * automatic reconnect finds the same room. A running game goes on too, unless the update changed that game.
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
      const head = await ctx.storage.get<GameHead>('game');
      // Games started before the fingerprints (2026-12-31): that version had the same games as this one. Can go later.
      if (head?.version === 'a71aaa50-a53c-4342-b81c-042c5ac549d9') head.version = (GAME_VERSIONS as Record<string, string>)[head.gameId] ?? '';
      const log = head ? [...(await ctx.storage.list<GameLog>({ prefix: 'log:' })).values()].flat() : [];
      this.core = this.makeCore(kept.code, kept.room, head && log.length ? { head, log } : undefined);
    });
  }

  /** The running game's notes, in the order they come (storage does its work in order). */
  private async keepGame(what: Parameters<NonNullable<RoomKeeping['onGame']>>[0]) {
    if (what && 'n' in what) return this.ctx.storage.put(`log:${String(what.n).padStart(4, '0')}`, what.notes);
    const old = Array.from({ length: PIECES }, (_, n) => `log:${String(n).padStart(4, '0')}`);
    await Promise.all([this.ctx.storage.delete(['game', ...old]), what ? this.ctx.storage.put('game', what.head) : null]);
  }

  private makeCore(code: string, saved?: SavedRoom, savedGame?: SavedGame): PartyCore {
    const core: PartyCore = new PartyCore(code, realClock(), EDGE_GAMES, () => void this.ctx.storage.deleteAll(), this.statsSink(), {
      saved,
      savedGame,
      version: (gameId) => (GAME_VERSIONS as Record<string, string>)[gameId] ?? '',
      onGame: (what) => void this.keepGame(what).catch((error: unknown) => console.error(`[${code}] could not keep the game`, error)),
      onSave: (room) => {
        // Saving must never stop a party.
        Promise.all([
          this.ctx.storage.put('room', { code, room }),
          this.ctx.storage.setAlarm(Date.now() + SAVE_VALID_MS + 60_000), // an open room saves again long before this
        ]).catch((error: unknown) => console.error(`[${code}] could not save`, error));
      },
      onPlayerReport: (about) => {
        if (this.env.ACCOUNTS_DB) void savePlayerReport(this.env.ACCOUNTS_DB, about, Date.now()).catch((error: unknown) => console.error(`[${code}] could not keep a player report`, error instanceof Error ? error.message : 'failed'));
      },
      // About once a minute; the answer brings the owner's switches, so open rooms follow a change too.
      onBusy: (players, playing) => learn(statsOf(this.env).busy(code, players, playing)),
    });
    // The room opens at once. Should this fail, everything can be played until the next try.
    const learn = (controls: Promise<Controls>) => void controls.then((c) => core.setControls(c)).catch(() => {});
    learn(statsOf(this.env).controls());
    return core;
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
    const proUntil = Number(params.get('pro')) || 0;
    const account = params.get('account') ?? '';
    if (opening) request_ = { role: 'host', language: params.get('language') ?? undefined, tryFree: params.get('free') === 'try' };
    else if (ticket) request_ = { role: 'rejoin', ticket, proUntil, account };
    else request_ = { role: 'player', name: params.get('name') ?? '', avatar: params.get('avatar') ?? undefined, language: params.get('language') ?? undefined, proUntil, account };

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
  private readonly details = new Dashboard(this.ctx.storage.sql, Date.now());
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
      try {
        this.details.record(event, Date.now());
      } catch (error) {
        console.error('[stats] not kept:', error instanceof Error ? error.message : 'failed');
      }
      if (Array.isArray(event) && event[0] === 'roomClosed') console.log(`[stats] room ${JSON.stringify(event[1])}`);
    }
    await this.ctx.storage.put('stats', stats.toData());
  }

  async joinReport(report: unknown) {
    const now = Date.now();
    if (now - this.reportWindow.start > 3_600_000) this.reportWindow = { start: now, count: 0 };
    if (++this.reportWindow.count > REPORTS_PER_HOUR) return;
    const checked = parseJoinReport(report);
    if (checked) await this.record([['joinReport', checked]]);
  }

  /** Rooms with people in them (memory only; every such room reports about once a minute). */
  private readonly rooms = new Map<string, { at: number; players: number; playing: boolean }>();

  async busy(code: string, players: number, playing: boolean): Promise<Controls> {
    this.rooms.set(code, { at: Date.now(), players, playing });
    return this.controls();
  }

  async controls(): Promise<Controls> {
    return cleanControls(await this.ctx.storage.get<Controls>('controls'), EDGE_GAMES);
  }

  async change(change: ControlChange): Promise<Controls | 'LAST_ONE'> {
    const next = applyChange(await this.controls(), change, EDGE_GAMES);
    if (next !== 'LAST_ONE') await this.ctx.storage.put('controls', next);
    return next;
  }

  async busyNow(): Promise<LiveNow> {
    for (const [code, room] of this.rooms) if (Date.now() - room.at > 130_000) this.rooms.delete(code);
    const rooms = [...this.rooms.values()];
    return { rooms: rooms.length, playing: rooms.filter((r) => r.playing).length, players: rooms.reduce((sum, r) => sum + r.players, 0) };
  }

  async dashboard(days: number) {
    return { ...this.details.data(days, Date.now(), (await this.load()).snapshot()), controls: await this.controls(), live: await this.busyNow() };
  }

  async markReport(game: string, language: string, item: string, status: QuestionReport['status']) {
    return this.details.mark(game, language, item, status);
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
