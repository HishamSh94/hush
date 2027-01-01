// The only place the apps touch the network library (Colyseus).
// The TV and phone apps use these functions, so the transport can be swapped later.
import { ColyseusSDK, type Room } from '@colyseus/sdk';
import {
  JOIN_ERROR_TEXT,
  MSG,
  PORTS,
  RECONNECT_SECONDS,
  checkPlayerName,
  isAvatarId,
  isValidRoomCode,
  isRoomLanguage,
  normalizeRoomCode,
  type ControllerMessage,
  type JoinError,
  type JoinReport,
  type PlayerInfo,
  type RoomPhase,
  type RoomLanguage,
  type RoomSnapshot,
  type ServerEvent,
  type ServerHealth,
  DEFAULT_GAME_SERVER,
} from '@hush/shared';
import { edgeHealth, edgeHost, edgeJoin, edgeRejoin } from './edgeConnection.ts';

/** `connected` = all good. `reconnecting` = the link dropped and we are getting the seat back. */
export type ConnectionStatus = 'connected' | 'reconnecting';

export interface PartyConnection {
  /** The room's 4-letter code. */
  readonly code: string;
  /** This device's id in the room (for a phone: its player id). Stays the same after reconnecting. */
  readonly myId: string;
  /** Latest room state, or null until the first update arrives. */
  snapshot(): RoomSnapshot | null;
  /** Calls `listener` on every room update. Returns an "unsubscribe" function. */
  onChange(listener: (snapshot: RoomSnapshot) => void): () => void;
  /** Called once when the connection ends for good (close code from the server). */
  onClosed(listener: (code: number) => void): () => void;
  /** One-off events from the server (button presses for the TV, press receipts for the phone). */
  onEvent(listener: (event: ServerEvent) => void): () => void;
  status(): ConnectionStatus;
  /** The server's clock (ms), estimated. Use it for countdowns: `phase.endsAt - serverNow()`. */
  serverNow(): number;
  /** Called when the link drops and when it comes back. */
  onStatus(listener: (status: ConnectionStatus) => void): () => void;
  /**
   * A re-entry ticket for this seat. Save it; after a page reload, `rejoinParty(ticket)`
   * puts this device back in the same seat (while the server still holds it).
   * The ticket can change after a reconnect, so read it again on every status change.
   */
  ticket(): string;
  send(message: ControllerMessage): void;
  /** Leave on purpose (the seat is given up). */
  leave(): Promise<void>;
  /** Testing only: cut the connection as if Wi-Fi dropped. Automatic reconnection then kicks in. */
  simulateDrop(): void;
  /** Testing only: cut the connection and make the first retry hang, as it can when a phone wakes up. */
  simulateStuckDrop(): void;
  /**
   * Give up on this connection without leaving the seat: stop its own reconnect attempts and listeners.
   * Used when the page gets the seat back another way (rejoinParty with the ticket).
   */
  abandon(): void;
}

let configuredServer: string | null = null;

/**
 * Online: the pages call this once at start-up with the game server's address
 * (e.g. https://play.hushparty.app). At home it's not called, and the server is the PC itself.
 */
export function configureServer(url: string | null | undefined) {
  configuredServer = url || null;
}

/**
 * Where the game server lives: the configured address, or (at home) the machine name the page
 * was opened with. A full address (https://…) or just a machine name (port 2567 is added).
 */
export function defaultServerHost(): string {
  return configuredServer ?? location.hostname;
}

// ---------- Which game server: Cloudflare (edge) or Render ----------

const SERVER_KEY = 'hush.server';
type GameServer = 'edge' | 'render';

/**
 * The game server this device plays on: DEFAULT_GAME_SERVER, unless a page was opened with ?server=edge or
 * ?server=render (remembered on this device; asking for the default forgets the choice).
 */
export function gameServerChoice(): GameServer {
  try {
    const asked = new URLSearchParams(location.search).get('server');
    if (asked === 'edge' || asked === 'render') {
      if (asked === DEFAULT_GAME_SERVER) localStorage.removeItem(SERVER_KEY);
      else localStorage.setItem(SERVER_KEY, asked);
    }
    const stored = localStorage.getItem(SERVER_KEY);
    return stored === 'edge' || stored === 'render' ? stored : DEFAULT_GAME_SERVER;
  } catch {
    return DEFAULT_GAME_SERVER;
  }
}

/** True when this device should play on Cloudflare. */
export function edgeServerWanted(): boolean {
  return gameServerChoice() === 'edge';
}

/** For the TV's QR link: '?server=…' when this TV is not on the usual server, so phones follow it. */
export function serverChoiceParam(): string {
  const mine: GameServer = usingEdgeServer() ? 'edge' : 'render';
  return mine === DEFAULT_GAME_SERVER ? '' : `?server=${mine}`;
}

let edgeBase: string | null = null;

/** The Cloudflare room server's address (its /rooms/ live there), or null for the normal server. */
export function configureEdgeServer(base: string | null) {
  edgeBase = base;
}

/** True when this page plays on the Cloudflare room server. */
export function usingEdgeServer(): boolean {
  return edgeBase !== null;
}

/** A server given as a full address or as a machine name -> its full address. */
function serverUrl(server: string): URL {
  if (server.includes('://')) return new URL(server);
  const protocol = typeof location !== 'undefined' ? location.protocol : 'http:';
  return new URL(`${protocol}//${server}:${PORTS.server}`);
}

function sdkFor(server: string) {
  const url = serverUrl(server);
  const secure = url.protocol === 'https:';
  return new ColyseusSDK({ hostname: url.hostname, port: Number(url.port) || (secure ? 443 : 80), secure });
}

export async function fetchServerHealth(server: string = defaultServerHost()): Promise<ServerHealth> {
  if (edgeBase) return edgeHealth(edgeBase);
  const res = await fetch(new URL('/', serverUrl(server)));
  if (!res.ok) throw new Error(`Server answered ${res.status}`);
  return (await res.json()) as ServerHealth;
}

/** The TV creates a new party room. `tryFree`: with the limits of a room without Hush Pro, even while they are switched off. */
export async function hostParty(serverHost: string = defaultServerHost(), language?: RoomLanguage, tryFree?: boolean): Promise<PartyConnection> {
  if (edgeBase) return edgeHost(edgeBase, language, tryFree);
  const room = await sdkFor(serverHost).create('party', { role: 'host', language });
  return wrap(room);
}

/** Why a phone could not join: one of the server's join errors, or the server was not reachable. */
export type JoinFailure = JoinError | 'SERVER_UNREACHABLE';

/** Thrown by joinParty. `reason` says what went wrong in a way the UI can show. */
export class JoinFailedError extends Error {
  readonly reason: JoinFailure;
  constructor(reason: JoinFailure) {
    super(reason);
    this.name = 'JoinFailedError';
    this.reason = reason;
  }
}

const JOIN_ERRORS: readonly JoinError[] = Object.keys(JOIN_ERROR_TEXT) as JoinError[];

/** Colyseus error code: no room with that id. */
const UNKNOWN_ROOM = 522;
/** Colyseus close code meaning "connection lost, please reconnect". */
const CLOSE_MAY_TRY_RECONNECT = 4010;

/**
 * Turns whatever the network library threw into a JoinFailure.
 * - our own rule errors arrive as the message ("ROOM_FULL", "EMPTY", ...)
 * - an unknown code arrives as Colyseus code 522 -> ROOM_NOT_FOUND
 * - anything else (no Wi-Fi, server down) -> SERVER_UNREACHABLE
 */
export function toJoinFailure(error: unknown): JoinFailure {
  const e = error as { message?: unknown; code?: unknown } | null;
  if (e && typeof e.message === 'string' && (JOIN_ERRORS as readonly string[]).includes(e.message)) {
    return e.message as JoinError;
  }
  if (e && e.code === UNKNOWN_ROOM) return 'ROOM_NOT_FOUND';
  return 'SERVER_UNREACHABLE';
}

/**
 * A phone joins a room by code. Checks the code and name first (no network needed),
 * then asks the server. Throws JoinFailedError with a reason the UI can show.
 */
export async function joinParty(
  code: string,
  name: string,
  serverHost: string = defaultServerHost(),
  avatar?: string,
  language?: RoomLanguage,
): Promise<PartyConnection> {
  if (edgeBase) {
    joinTracker.tried(new URL('/rooms/stats/join', edgeBase).toString());
    try {
      const connection = await edgeJoin(edgeBase, code, name, (reason) => new JoinFailedError(reason), avatar, language);
      joinTracker.joined();
      return connection;
    } catch (error) {
      // Switch-over (2026-12-17): a TV page opened before the switch still has its room on Render.
      // Not on Cloudflare? Ask Render quickly; if it doesn't know the code either, say "room not found".
      if (error instanceof JoinFailedError && error.reason === 'ROOM_NOT_FOUND' && configuredServer) {
        const asking = renderJoin(code, name, configuredServer, avatar, language);
        const old = await withTimeout(asking, RENDER_FALLBACK_MS).catch(() => {
          asking.then((late) => late.leave(), () => {}); // answered too late: don't leave a ghost player there
          return null;
        });
        if (old) {
          joinTracker.joined();
          return old;
        }
      }
      throw error instanceof JoinFailedError ? joinTracker.failed(error) : error;
    }
  }
  joinTracker.tried(new URL('/stats/join', serverUrl(serverHost)).toString());
  if (!isValidRoomCode(code)) throw joinTracker.failed(new JoinFailedError('INVALID_CODE'));
  const cleanName = checkPlayerName(name);
  if (!cleanName.ok) throw joinTracker.failed(new JoinFailedError(cleanName.problem));

  try {
    const connection = await renderJoin(code, cleanName.name, serverHost, avatar, language);
    joinTracker.joined();
    return connection;
  } catch (error) {
    throw joinTracker.failed(new JoinFailedError(toJoinFailure(error)));
  }
}

/** Joining a room on the Render (Colyseus) server. Throws the library's error. */
async function renderJoin(code: string, name: string, serverHost: string, avatar?: string, language?: RoomLanguage): Promise<PartyConnection> {
  const room = await sdkFor(serverHost).joinById(normalizeRoomCode(code), { name, avatar, language });
  return wrap(room);
}

/** How long a phone on Cloudflare asks Render about a code it can't find (Render may be asleep: don't wait). */
const RENDER_FALLBACK_MS = 4000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/**
 * Play statistics: once per page visit, tells the server how joining went (counts only, no name):
 * joined after how long and how many tries, or gave up (closed the page without getting in).
 * Rejoining a saved seat after a reload doesn't count.
 */
const joinTracker = (() => {
  let tries = 0;
  let lastError: string | undefined;
  /** Where to send the report (each server has its own address for it). */
  let reportUrl: string | null = null;
  let sent = false;
  const send = (report: JoinReport) => {
    if (sent || !reportUrl || typeof navigator === 'undefined') return;
    sent = true;
    try {
      const url = reportUrl;
      // Plain text: no extra "may I?" request; sendBeacon still delivers while the page closes.
      const body = new Blob([JSON.stringify(report)], { type: 'text/plain' });
      if (!navigator.sendBeacon?.(url, body)) void fetch(url, { method: 'POST', body, keepalive: true, mode: 'no-cors' }).catch(() => {});
    } catch {
      // Statistics must never get in the way of playing.
    }
  };
  if (typeof addEventListener === 'function') {
    addEventListener('pagehide', () => {
      if (tries > 0) send({ ok: false, tries, ...(lastError ? { error: lastError } : {}) });
    });
  }
  return {
    tried(url: string) {
      reportUrl = url;
      tries++;
    },
    failed(error: JoinFailedError) {
      lastError = error.reason;
      return error;
    },
    joined() {
      const ms = typeof performance !== 'undefined' ? Math.round(performance.now()) : undefined;
      send({ ok: true, tries, ...(ms !== undefined ? { ms } : {}), ...(lastError ? { error: lastError } : {}) });
    },
  };
})();

/** The room code a ticket belongs to (tickets look like "ABCD:xyz"). */
export function ticketRoomCode(ticket: string): string {
  return ticket.split(':')[0] ?? '';
}

/**
 * After a page reload: get back into the same seat with a saved ticket.
 * Returns null if the seat is gone (held too long, kicked, or the room closed);
 * the phone should then show the normal join form.
 * Throws JoinFailedError('SERVER_UNREACHABLE') if the server can't be reached at all.
 */
export async function rejoinParty(
  ticket: string,
  serverHost: string = defaultServerHost(),
): Promise<PartyConnection | null> {
  // A Cloudflare ticket looks like "ABCD:p1.secret"; a Render one has no dot. A seat taken on Render before
  // the switch is taken back on Render.
  if (edgeBase && ticket.includes('.')) return edgeRejoin(edgeBase, ticket, (reason) => new JoinFailedError(reason));
  if (edgeBase && !configuredServer) return null;
  if (edgeBase) serverHost = configuredServer!;
  try {
    const room = await sdkFor(serverHost).reconnect(ticket);
    return wrap(room);
  } catch (error) {
    // The server answered with an error code (e.g. 524 seat expired, 522 room gone): the seat is gone.
    // No code at all means we never reached the server.
    const code = (error as { code?: unknown } | null)?.code;
    if (typeof code === 'number') return null;
    throw new JoinFailedError('SERVER_UNREACHABLE');
  }
}

// ---------- internals ----------

/** The game view arrives as JSON text; parse it only when it changes. */
function viewParser() {
  let lastText = '';
  let lastView: unknown = null;
  return (text: string): unknown => {
    if (text !== lastText) {
      lastText = text;
      try {
        lastView = text ? JSON.parse(text) : null;
      } catch {
        lastView = null;
      }
    }
    return lastView;
  };
}

/** Turns the synced state into plain data (players sorted by seat). */
function toSnapshot(state: any, parseView: (text: string) => unknown, privateView: unknown): RoomSnapshot {
  const players: PlayerInfo[] = [];
  state.players?.forEach((p: any) => {
    players.push({
      id: p.id,
      name: p.name,
      avatar: isAvatarId(p.avatar) ? p.avatar : 'curly',
      seat: p.seat,
      connected: p.connected,
      away: p.away ?? false,
      awayCount: p.awayCount ?? 0,
      score: p.score ?? 0,
    });
  });
  players.sort((a, b) => a.seat - b.seat);
  return {
    code: state.code,
    phase: state.phase as RoomPhase,
    players,
    leaderId: state.leaderId ?? '',
    hostConnected: state.hostConnected ?? true,
    night: state.night ?? false,
    language: isRoomLanguage(state.language) ? state.language : 'en',
    sound: state.sound ?? true,
    game: state.gameId
      ? {
          id: state.gameId,
          phase: { name: state.gamePhase ?? '', endsAt: state.phaseEndsAt ?? 0 },
          paused: state.paused ?? false,
          view: parseView(state.gameView ?? ''),
          computerWon: state.computerWon ?? false,
        }
      : null,
    privateView,
  };
}

/**
 * Keeps an estimate of the server's clock, so countdowns on the TV and phones match.
 * Sends a few pings; the answer with the shortest round trip gives the best estimate.
 */
function clockSync(room: Room<any>) {
  let offset: number | null = null; // serverTime - performance.now()
  let bestRoundTrip = Infinity;
  room.onMessage(MSG.pong, (m: { sentAt: number; serverNow: number }) => {
    const roundTrip = performance.now() - m.sentAt;
    if (roundTrip > bestRoundTrip) return;
    bestRoundTrip = roundTrip;
    offset = m.serverNow + roundTrip / 2 - performance.now();
  });
  const burst = () => {
    bestRoundTrip = Infinity;
    for (let i = 0; i < 5; i++) {
      setTimeout(() => {
        try {
          room.send(MSG.ping, { sentAt: performance.now() });
        } catch {
          /* not connected right now */
        }
      }, i * 250);
    }
  };
  burst();
  return {
    resync: burst,
    serverNow: () => (offset === null ? Date.now() : performance.now() + offset),
  };
}

/**
 * Keep retrying for the whole time the server holds the seat:
 * waits 0.2s, 0.4s, 0.8s, 1.6s, then every 3s, until just after the seat would be given away.
 * minUptime 0: reconnect even if the drop happens right after joining.
 * (A try can hang when a phone wakes up; the phone page then gets the seat back with rejoinParty.)
 */
function tuneReconnection(room: Room<any>) {
  room.reconnection.minUptime = 0;
  room.reconnection.maxDelay = 3000;
  room.reconnection.maxRetries = Math.ceil(RECONNECT_SECONDS / 3) + 5;
}

function wrap(room: Room<any>): PartyConnection {
  tuneReconnection(room);

  let latest: RoomSnapshot | null = null;
  let status: ConnectionStatus = 'connected';
  const changeListeners = new Set<(s: RoomSnapshot) => void>();
  const closeListeners = new Set<(code: number) => void>();
  const statusListeners = new Set<(s: ConnectionStatus) => void>();
  const eventListeners = new Set<(e: ServerEvent) => void>();

  const setStatus = (next: ConnectionStatus) => {
    status = next;
    for (const l of statusListeners) l(next);
  };
  const emit = (event: ServerEvent) => {
    for (const l of eventListeners) l(event);
  };

  const parseView = viewParser();
  let privateView: unknown = null;
  const publish = () => {
    latest = toSnapshot(room.state, parseView, privateView);
    for (const l of changeListeners) l(latest);
  };
  room.onStateChange(publish);
  // A private view (only this phone sees it) arrives as its own message.
  room.onMessage(MSG.privateView, (m: { json: string }) => {
    try {
      privateView = JSON.parse(m.json);
    } catch {
      privateView = null;
    }
    if (room.state) publish();
  });
  const clock = clockSync(room);
  room.onDrop(() => setStatus('reconnecting'));
  room.onReconnect(() => {
    setStatus('connected');
    clock.resync();
  });
  room.onLeave((code) => {
    for (const l of closeListeners) l(code);
  });
  room.onMessage(MSG.pressed, (m: Omit<Extract<ServerEvent, { type: 'pressed' }>, 'type'>) =>
    emit({ type: 'pressed', ...m }),
  );
  room.onMessage(MSG.pressAck, (m: Omit<Extract<ServerEvent, { type: 'pressAck' }>, 'type'>) =>
    emit({ type: 'pressAck', ...m }),
  );

  return {
    code: room.roomId,
    myId: room.sessionId,
    snapshot: () => latest,
    onChange(listener) {
      changeListeners.add(listener);
      if (latest) listener(latest);
      return () => changeListeners.delete(listener);
    },
    onClosed(listener) {
      closeListeners.add(listener);
      return () => closeListeners.delete(listener);
    },
    onEvent(listener) {
      eventListeners.add(listener);
      return () => eventListeners.delete(listener);
    },
    status: () => status,
    serverNow: () => clock.serverNow(),
    onStatus(listener) {
      statusListeners.add(listener);
      return () => statusListeners.delete(listener);
    },
    ticket: () => room.reconnectionToken,
    send(message) {
      const { type, ...payload } = message;
      room.send(type, payload);
    },
    async leave() {
      await room.leave();
    },
    abandon() {
      changeListeners.clear();
      closeListeners.clear();
      statusListeners.clear();
      eventListeners.clear();
      room.reconnection.enabled = false;
      clearTimeout((room as unknown as { retryTimeout?: ReturnType<typeof setTimeout> }).retryTimeout);
      try {
        room.removeAllListeners();
        room.connection.close();
      } catch {
        /* already closed */
      }
    },
    simulateStuckDrop() {
      const connection = room.connection as unknown as { reconnect: (...args: unknown[]) => unknown };
      const reconnect = connection.reconnect.bind(connection);
      // The first retry goes nowhere and never answers; later ones (if any) work again.
      connection.reconnect = () => {
        connection.reconnect = reconnect;
      };
      room.connection.close(CLOSE_MAY_TRY_RECONNECT, 'simulated stuck drop');
    },
    simulateDrop() {
      // Close the socket the way a lost connection looks (Colyseus "may try reconnect", 4010):
      // the server holds the seat and automatic reconnection kicks in.
      room.connection.close(CLOSE_MAY_TRY_RECONNECT, 'simulated drop');
    },
  };
}
