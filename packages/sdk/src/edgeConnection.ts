// Test (2026-12-17): the same PartyConnection, talking to the Cloudflare room server (apps/edge)
// with a plain WebSocket instead of Colyseus. connection.ts uses this when a page was opened with ?server=edge.
import {
  JOIN_ERROR_TEXT,
  RECONNECT_PLAYING_SECONDS,
  checkPlayerName,
  isValidRoomCode,
  normalizeRoomCode,
  type JoinError,
  type RoomLanguage,
  type RoomSnapshot,
  type ServerEvent,
  type ServerHealth,
} from '@hush/shared';
import type { ConnectionStatus, PartyConnection } from './connection.ts';

/** The same reasons as connection.ts's JoinFailedError (kept here to avoid an import loop). */
type Fail = (reason: JoinError | 'SERVER_UNREACHABLE') => Error;

// Matches apps/edge/src/protocol.ts.
const CLOSE_ROOM_CLOSED = 4000;
const CLOSE_REFUSED = 4400;
const CLOSE_REPLACED = 4011;
/** The phone page's code for "automatic retries ran out" (same as Colyseus). */
const CLOSE_FAILED_TO_RECONNECT = 4003;
const HEARTBEAT_MS = 10_000;
/** No answer at all for this long: the socket is a zombie (phone woke up), start again. */
const SILENT_MS = 25_000;

type ServerMessage =
  | { t: 'welcome'; code: string; id: string; ticket: string }
  | { t: 'state'; s: Omit<RoomSnapshot, 'privateView'> }
  | { t: 'patch'; p: Partial<Omit<RoomSnapshot, 'privateView'>> }
  | { t: 'private'; v: unknown }
  | { t: 'pong'; sentAt: number; serverNow: number }
  | { t: 'pressed'; playerId: string; button: 'A' | 'B'; at: number }
  | { t: 'pressAck'; button: 'A' | 'B'; sentAt: number }
  | { t: 'error'; reason: string };

function socketUrl(base: string, path: string, params: Record<string, string | undefined>): string {
  const url = new URL(`/rooms/${path}`, base);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  for (const [key, value] of Object.entries(params)) if (value !== undefined) url.searchParams.set(key, value);
  return url.toString();
}

export async function edgeHealth(base: string): Promise<ServerHealth> {
  const res = await fetch(new URL('/rooms/health', base));
  if (!res.ok) throw new Error(`Server answered ${res.status}`);
  return (await res.json()) as ServerHealth;
}

interface Opened {
  socket: WebSocket;
  welcome: Extract<ServerMessage, { t: 'welcome' }>;
  /** Messages that arrived together with the welcome (the first room state). */
  early: ServerMessage[];
}

/** Opens a socket and waits for "welcome". Rejects with the server's refusal, or 'unreachable'. */
function open(url: string, timeoutMs = 10_000): Promise<Opened> {
  return new Promise((resolve, reject) => {
    let socket: WebSocket;
    try {
      socket = new WebSocket(url);
    } catch {
      reject(new Error('unreachable'));
      return;
    }
    let welcome: Opened['welcome'] | null = null;
    const early: ServerMessage[] = [];
    const timer = setTimeout(() => {
      socket.close();
      reject(new Error('unreachable'));
    }, timeoutMs);
    socket.onmessage = (event) => {
      let m: ServerMessage;
      try {
        m = JSON.parse(String(event.data)) as ServerMessage;
      } catch {
        return;
      }
      if (m.t === 'error') {
        clearTimeout(timer);
        reject(new Error(m.reason));
        return;
      }
      if (m.t === 'welcome') {
        welcome = m;
        return;
      }
      early.push(m);
      // The first state comes right after the welcome: the connection is ready.
      if (welcome && m.t === 'state') {
        clearTimeout(timer);
        socket.onmessage = null;
        socket.onclose = null;
        resolve({ socket, welcome, early });
      }
    };
    socket.onclose = () => {
      clearTimeout(timer);
      reject(new Error('unreachable'));
    };
  });
}

const JOIN_ERRORS = Object.keys(JOIN_ERROR_TEXT);

function failureOf(error: unknown): JoinError | 'SERVER_UNREACHABLE' {
  const message = (error as Error | null)?.message ?? '';
  return JOIN_ERRORS.includes(message) ? (message as JoinError) : 'SERVER_UNREACHABLE';
}

export async function edgeHost(base: string, language?: RoomLanguage, tryFree?: boolean): Promise<PartyConnection> {
  return wrap(base, await open(socketUrl(base, 'new', { language, free: tryFree ? 'try' : undefined })));
}

export async function edgeJoin(base: string, code: string, name: string, fail: Fail, avatar?: string, language?: RoomLanguage): Promise<PartyConnection> {
  if (!isValidRoomCode(code)) throw fail('INVALID_CODE');
  const clean = checkPlayerName(name);
  if (!clean.ok) throw fail(clean.problem);
  try {
    return wrap(base, await open(socketUrl(base, normalizeRoomCode(code), { name: clean.name, avatar, language })));
  } catch (error) {
    throw fail(failureOf(error));
  }
}

/** Null when the seat is gone; throws (via fail) when the server can't be reached. */
export async function edgeRejoin(base: string, ticket: string, fail: Fail): Promise<PartyConnection | null> {
  const code = ticket.split(':')[0] ?? '';
  if (!isValidRoomCode(code) || !ticket.includes('.')) return null; // a ticket from the other server
  try {
    return wrap(base, await open(socketUrl(base, code, { ticket })));
  } catch (error) {
    const message = (error as Error | null)?.message ?? '';
    if (message === 'unreachable') throw fail('SERVER_UNREACHABLE');
    return null; // SEAT_GONE, ROOM_NOT_FOUND
  }
}

function wrap(base: string, first: Opened): PartyConnection {
  const code = first.welcome.code;
  const myId = first.welcome.id;
  let ticket = first.welcome.ticket;
  let socket: WebSocket | null = null;
  let state: Omit<RoomSnapshot, 'privateView'> | null = null;
  let privateView: unknown = null;
  let latest: RoomSnapshot | null = null;
  let status: ConnectionStatus = 'connected';
  let finished = false;
  let hangNext = false;
  let lastHeard = Date.now();
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  /** Clock sync: server time - performance.now(), from the fastest ping. */
  let offset: number | null = null;
  let bestRoundTrip = Infinity;

  const changeListeners = new Set<(s: RoomSnapshot) => void>();
  const closeListeners = new Set<(code: number) => void>();
  const statusListeners = new Set<(s: ConnectionStatus) => void>();
  const eventListeners = new Set<(e: ServerEvent) => void>();

  const publish = () => {
    if (!state) return;
    latest = { ...state, privateView };
    for (const l of changeListeners) l(latest);
  };
  const setStatus = (next: ConnectionStatus) => {
    if (status === next) return;
    status = next;
    for (const l of statusListeners) l(next);
  };
  const end = (closeCode: number) => {
    if (finished) return;
    finished = true;
    clearTimeout(retryTimer);
    clearInterval(heartbeat);
    for (const l of closeListeners) l(closeCode);
  };

  const raw = (message: object) => {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  };
  const pingBurst = () => {
    bestRoundTrip = Infinity;
    for (let i = 0; i < 5; i++) setTimeout(() => raw({ type: 'ping', sentAt: performance.now() }), i * 250);
  };

  const handle = (m: ServerMessage) => {
    lastHeard = Date.now();
    switch (m.t) {
      case 'welcome':
        ticket = m.ticket;
        return;
      case 'state':
        state = m.s;
        publish();
        return;
      case 'patch':
        if (!state) return;
        state = { ...state, ...m.p };
        publish();
        return;
      case 'private':
        privateView = m.v;
        publish();
        return;
      case 'pong': {
        const roundTrip = performance.now() - m.sentAt;
        if (roundTrip > bestRoundTrip) return;
        bestRoundTrip = roundTrip;
        offset = m.serverNow + roundTrip / 2 - performance.now();
        return;
      }
      case 'pressed':
        for (const l of eventListeners) l({ type: 'pressed', playerId: m.playerId, button: m.button, at: m.at });
        return;
      case 'pressAck':
        for (const l of eventListeners) l({ type: 'pressAck', button: m.button, sentAt: m.sentAt });
        return;
    }
  };

  const use = (opened: Opened) => {
    socket = opened.socket;
    lastHeard = Date.now();
    ticket = opened.welcome.ticket;
    const mine = opened.socket;
    mine.onmessage = (event) => {
      try {
        handle(JSON.parse(String(event.data)) as ServerMessage);
      } catch {
        /* not ours */
      }
    };
    mine.onclose = (event) => {
      if (socket !== mine || finished) return;
      socket = null;
      if (event.code === CLOSE_ROOM_CLOSED || event.code === CLOSE_REFUSED || event.code === 4100 /* kicked */) end(event.code);
      else if (event.code === CLOSE_REPLACED) end(CLOSE_FAILED_TO_RECONNECT);
      else reconnect();
    };
    for (const m of opened.early) handle(m);
    pingBurst();
  };

  /** Get the seat back: 0.2 s, 0.4 s, 0.8 s, 1.6 s, then every 3 s, for as long as the server holds it. */
  const reconnect = () => {
    setStatus('reconnecting');
    const giveUpAt = Date.now() + (RECONNECT_PLAYING_SECONDS + 15) * 1000;
    let delay = 200;
    const attempt = async () => {
      if (finished) return;
      if (Date.now() > giveUpAt) return end(CLOSE_FAILED_TO_RECONNECT);
      if (hangNext) {
        hangNext = false; // testing: this try never answers (the phone page's watchdog takes over)
        return;
      }
      try {
        const opened = await open(socketUrl(base, code, { ticket }), 8000);
        if (finished) {
          opened.socket.close(1000);
          return;
        }
        use(opened);
        setStatus('connected');
      } catch (error) {
        if ((error as Error).message !== 'unreachable') return end(CLOSE_FAILED_TO_RECONNECT); // seat gone
        delay = Math.min(delay * 2, 3000);
        retryTimer = setTimeout(() => void attempt(), delay);
      }
    };
    retryTimer = setTimeout(() => void attempt(), delay);
  };

  // Heartbeat: tells the server we are alive, and notices a dead link the browser didn't report.
  const heartbeat = setInterval(() => {
    if (finished) return;
    raw({ type: 'ping', sentAt: performance.now() });
    if (socket && Date.now() - lastHeard > SILENT_MS) {
      const dead = socket;
      socket = null;
      dead.onclose = null;
      dead.close();
      reconnect();
    }
  }, HEARTBEAT_MS);

  use(first);

  return {
    code,
    myId,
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
    serverNow: () => (offset === null ? Date.now() : performance.now() + offset),
    onStatus(listener) {
      statusListeners.add(listener);
      return () => statusListeners.delete(listener);
    },
    ticket: () => ticket,
    send(message) {
      raw(message);
    },
    async leave() {
      raw({ type: 'leave' });
      const s = socket;
      socket = null;
      finished = true;
      clearTimeout(retryTimer);
      clearInterval(heartbeat);
      if (s) s.onclose = null;
      // Give the "leave" a moment to go out before closing.
      setTimeout(() => s?.close(1000), 100);
    },
    abandon() {
      changeListeners.clear();
      closeListeners.clear();
      statusListeners.clear();
      eventListeners.clear();
      finished = true;
      clearTimeout(retryTimer);
      clearInterval(heartbeat);
      const s = socket;
      socket = null;
      if (s) {
        s.onclose = null;
        s.close(1000);
      }
    },
    simulateDrop() {
      const s = socket;
      if (!s) return;
      socket = null;
      s.onclose = null;
      s.close(4010);
      reconnect();
    },
    simulateStuckDrop() {
      hangNext = true;
      this.simulateDrop();
    },
  };
}
