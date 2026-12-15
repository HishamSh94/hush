// The only place the apps touch the network library (Colyseus).
// The TV and phone apps use these functions, so the transport can be swapped later.
import { ColyseusSDK, type Room } from '@colyseus/sdk';
import {
  JOIN_ERROR_TEXT,
  MSG,
  PORTS,
  type ServerEvent,
  checkPlayerName,
  isValidRoomCode,
  normalizeRoomCode,
  type ControllerMessage,
  type JoinError,
  type PlayerInfo,
  type RoomPhase,
  type RoomSnapshot,
  type ServerHealth,
} from '@hush/shared';

export interface PartyConnection {
  /** The room's 4-letter code. */
  readonly code: string;
  /** This device's id in the room (for a phone: its player id). */
  readonly myId: string;
  /** Latest room state, or null until the first update arrives. */
  snapshot(): RoomSnapshot | null;
  /** Calls `listener` on every room update. Returns an "unsubscribe" function. */
  onChange(listener: (snapshot: RoomSnapshot) => void): () => void;
  /** Called once when the connection ends for good (close code from the server). */
  onClosed(listener: (code: number) => void): () => void;
  /** One-off events from the server (button presses for the TV, press receipts for the phone). */
  onEvent(listener: (event: ServerEvent) => void): () => void;
  send(message: ControllerMessage): void;
  /** Leave on purpose. */
  leave(): Promise<void>;
}

/** Where the game server lives: same machine name the page was opened with. */
export function defaultServerHost(): string {
  return location.hostname;
}

function sdkFor(serverHost: string) {
  const secure = typeof location !== 'undefined' && location.protocol === 'https:';
  return new ColyseusSDK({ hostname: serverHost, port: PORTS.server, secure });
}

export async function fetchServerHealth(serverHost: string = defaultServerHost()): Promise<ServerHealth> {
  const res = await fetch(`${location.protocol}//${serverHost}:${PORTS.server}/`);
  if (!res.ok) throw new Error(`Server answered ${res.status}`);
  return (await res.json()) as ServerHealth;
}

/** The TV creates a new party room. */
export async function hostParty(serverHost: string = defaultServerHost()): Promise<PartyConnection> {
  const room = await sdkFor(serverHost).create('party', { role: 'host' });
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

/** Colyseus error code for "no room with that id". */
const UNKNOWN_ROOM = 522;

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
): Promise<PartyConnection> {
  if (!isValidRoomCode(code)) throw new JoinFailedError('INVALID_CODE');
  const cleanName = checkPlayerName(name);
  if (!cleanName.ok) throw new JoinFailedError(cleanName.problem);

  try {
    const room = await sdkFor(serverHost).joinById(normalizeRoomCode(code), { name: cleanName.name });
    return wrap(room);
  } catch (error) {
    throw new JoinFailedError(toJoinFailure(error));
  }
}

// ---------- internals ----------

/** Turns the synced state into plain data (players sorted by seat). */
function toSnapshot(state: any): RoomSnapshot {
  const players: PlayerInfo[] = [];
  state.players?.forEach((p: any) => {
    players.push({ id: p.id, name: p.name, seat: p.seat, connected: p.connected });
  });
  players.sort((a, b) => a.seat - b.seat);
  return {
    code: state.code,
    phase: state.phase as RoomPhase,
    players,
    leaderId: state.leaderId ?? '',
  };
}

function wrap(room: Room<any>): PartyConnection {
  let latest: RoomSnapshot | null = null;
  const changeListeners = new Set<(s: RoomSnapshot) => void>();
  const closeListeners = new Set<(code: number) => void>();

  room.onStateChange((state) => {
    latest = toSnapshot(state);
    for (const l of changeListeners) l(latest);
  });
  room.onLeave((code) => {
    for (const l of closeListeners) l(code);
  });

  const eventListeners = new Set<(e: ServerEvent) => void>();
  const emit = (event: ServerEvent) => {
    for (const l of eventListeners) l(event);
  };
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
    send(message) {
      const { type, ...payload } = message;
      room.send(type, payload);
    },
    async leave() {
      await room.leave();
    },
  };
}
