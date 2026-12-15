// One party = one room. The TV (host) creates it; phones join it by its 4-letter code.
// The server is the boss: it decides who sits where, and what phase the room is in.
import { Room, ServerError, type Client } from '@colyseus/core';
import { schema, t, type SchemaType } from '@colyseus/schema';
import {
  MAX_PLAYERS,
  RECONNECT_SECONDS,
  checkPlayerName,
  generateRoomCode,
  type JoinError,
  type RoomPhase,
} from '@hush/shared';

// ---------- Synced state (sent to every screen automatically) ----------

export const PlayerState = schema(
  {
    id: t.string(),
    name: t.string(),
    seat: t.uint8(),
    connected: t.boolean().default(true),
  },
  'PlayerState',
);
export type PlayerState = SchemaType<typeof PlayerState>;

export const PartyState = schema(
  {
    code: t.string(),
    phase: t.string().default('lobby'),
    /** Players by id (the TV is not a player). */
    players: t.map(PlayerState),
  },
  'PartyState',
);
export type PartyState = SchemaType<typeof PartyState>;

// ---------- Join options ----------

export type JoinOptions = { role: 'host' } | { role?: 'player'; name?: string };

/** Close / error codes. The phone shows friendly text based on the message (a JoinError). */
const ERROR_STATUS: Record<JoinError, number> = {
  INVALID_CODE: 400,
  EMPTY: 400,
  TOO_LONG: 400,
  ROOM_NOT_FOUND: 404,
  ROOM_FULL: 409,
  GAME_STARTED: 409,
};

export function joinError(error: JoinError): ServerError {
  return new ServerError(ERROR_STATUS[error], error);
}

/** Codes of rooms that are open on this server right now. */
const codesInUse = new Set<string>();

export class PartyRoom extends Room<{ state: PartyState }> {
  // Extra room above MAX_PLAYERS for the TV and phones mid-reconnect.
  // The real "room is full" rule is checked in onAuth with a friendly error.
  maxClients = MAX_PLAYERS + 5;

  state = new PartyState();

  /** Session id of the TV that created the room. */
  private hostSessionId: string | undefined;

  onCreate() {
    const code = generateRoomCode((c) => codesInUse.has(c));
    codesInUse.add(code);
    this.roomId = code;
    this.state.code = code;

    // Prototype only: the TV starts the game. Used to test the "game already started" rule.
    this.onMessage('start', (client) => {
      if (client.sessionId !== this.hostSessionId) return;
      this.setPhase('playing');
    });
  }

  onAuth(_client: Client, options: JoinOptions = {}) {
    if (options.role === 'host') {
      // Only the creator can be the TV, and only once.
      if (this.hostSessionId !== undefined) throw new ServerError(403, 'HOST_TAKEN');
      return { role: 'host' as const };
    }

    const name = checkPlayerName(options.name ?? '');
    if (!name.ok) throw joinError(name.problem);
    if (this.state.phase !== 'lobby') throw joinError('GAME_STARTED');
    if (this.state.players.size >= MAX_PLAYERS) throw joinError('ROOM_FULL');
    return { role: 'player' as const, name: name.name };
  }

  onJoin(client: Client, _options: JoinOptions, auth: { role: 'host' } | { role: 'player'; name: string }) {
    if (auth.role === 'host') {
      this.hostSessionId = client.sessionId;
      return;
    }
    // The session id stays the same when a phone reconnects, so it is the seat's id.
    const player = new PlayerState();
    player.id = client.sessionId;
    player.name = auth.name;
    player.seat = this.lowestFreeSeat();
    this.state.players.set(player.id, player);
  }

  /** Phone or TV lost connection without saying goodbye: hold the seat for a while. */
  async onDrop(client: Client) {
    const player = this.state.players.get(client.sessionId);
    if (player) player.connected = false;
    this.allowReconnection(client, RECONNECT_SECONDS);
  }

  onReconnect(client: Client) {
    const player = this.state.players.get(client.sessionId);
    if (player) player.connected = true;
  }

  /** Left for good (pressed leave, or did not come back in time). */
  onLeave(client: Client) {
    if (client.sessionId === this.hostSessionId) {
      // No TV, no party. (Host reconnect comes in Step 2.)
      this.hostSessionId = undefined;
      this.disconnect();
      return;
    }
    this.state.players.delete(client.sessionId);
  }

  onDispose() {
    codesInUse.delete(this.roomId);
  }

  private setPhase(phase: RoomPhase) {
    this.state.phase = phase;
  }

  private lowestFreeSeat(): number {
    const taken = new Set([...this.state.players.values()].map((p) => p.seat));
    let seat = 1;
    while (taken.has(seat)) seat++;
    return seat;
  }
}
