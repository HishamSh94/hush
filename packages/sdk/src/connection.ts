// The only place the apps touch the network library (Colyseus).
// The TV and phone apps use these functions, so the transport can be swapped later.
import { ColyseusSDK, type Room } from '@colyseus/sdk';
import {
  PORTS,
  type ControllerMessage,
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
  send(message: ControllerMessage): void;
  /** Leave on purpose. */
  leave(): Promise<void>;
}

/** Where the game server lives: same machine name the page was opened with. */
export function defaultServerHost(): string {
  return location.hostname;
}

function sdkFor(serverHost: string) {
  return new ColyseusSDK({ hostname: serverHost, port: PORTS.server, secure: location.protocol === 'https:' });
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
    send(message) {
      const { type, ...payload } = message;
      room.send(type, payload);
    },
    async leave() {
      await room.leave();
    },
  };
}
