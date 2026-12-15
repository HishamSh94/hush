// One party = one room. The TV (host) creates it; phones join it by its 4-letter code.
// The server is the boss: it decides who sits where, and what phase the room is in.
import { Room, ServerError, type Client } from '@colyseus/core';
import { schema, t, type SchemaType } from '@colyseus/schema';
import {
  CLOSE_KICKED,
  MAX_MESSAGES_PER_SECOND,
  MAX_PLAYERS,
  MSG,
  isButtonId,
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
    /** Not looking at the game page right now (shown as AFK on the TV). */
    away: t.boolean().default(false),
    /** Times the player left the game page since joining. */
    awayCount: t.uint16().default(0),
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
    /** The first phone to join. '' while the room is empty. */
    leaderId: t.string().default(''),
    /** False while the TV is refreshing or offline (its place is held, phones are told to wait). */
    hostConnected: t.boolean().default(true),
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
  /** How long a dropped phone keeps its seat. Tests shorten it; the game uses RECONNECT_SECONDS. */
  static reconnectSeconds: number = RECONNECT_SECONDS;

  // Extra room above MAX_PLAYERS for the TV and phones mid-reconnect.
  // The real "room is full" rule is checked in onAuth with a friendly error.
  maxClients = MAX_PLAYERS + 5;

  // Flood protection: a phone sending more than this per second is disconnected.
  maxMessagesPerSecond = MAX_MESSAGES_PER_SECOND;

  state = new PartyState();

  /** Session id of the TV that created the room. */
  private hostSessionId: string | undefined;

  onCreate() {
    const code = generateRoomCode((c) => codesInUse.has(c));
    codesInUse.add(code);
    this.roomId = code;
    this.state.code = code;

    // Only the party leader can start the game.
    this.onMessage(MSG.start, (client) => {
      if (!this.isLeader(client)) return;
      this.setPhase('playing');
    });

    // Only the party leader can remove a player (not themselves, not the TV).
    this.onMessage(MSG.kick, (client, message: { playerId?: unknown }) => {
      if (!this.isLeader(client)) return;
      const targetId = message?.playerId;
      if (typeof targetId !== 'string' || targetId === client.sessionId) return;
      if (!this.state.players.has(targetId)) return;
      this.removePlayer(targetId);
      this.clients.getById(targetId)?.leave(CLOSE_KICKED);
    });

    // The phone reports when the game page is hidden (app/tab switch, lock screen) or shown again.
    this.onMessage(MSG.presence, (client, message: { away?: unknown }) => {
      const player = this.state.players.get(client.sessionId);
      if (!player || typeof message?.away !== 'boolean') return;
      this.setAway(player, message.away);
    });

    // A player pressed a button: tell the TV right away, and echo the phone's
    // timestamp back so the phone can measure the round trip.
    this.onMessage(MSG.press, (client, message: { button?: unknown; sentAt?: unknown }) => {
      if (!this.state.players.has(client.sessionId)) return; // the TV and strangers can't press
      const button = message?.button;
      if (!isButtonId(button)) return;

      const host = this.hostSessionId ? this.clients.getById(this.hostSessionId) : undefined;
      host?.send(MSG.pressed, { playerId: client.sessionId, button, at: Date.now() });

      const sentAt = message.sentAt;
      if (typeof sentAt === 'number' && Number.isFinite(sentAt)) {
        client.send(MSG.pressAck, { button, sentAt });
      }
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
    if (this.state.leaderId === '') this.state.leaderId = player.id;
  }

  /** Phone or TV lost connection without saying goodbye: hold the seat for a while. */
  async onDrop(client: Client) {
    const player = this.state.players.get(client.sessionId);
    const isHost = client.sessionId === this.hostSessionId;
    // No seat to hold (e.g. the player was kicked): let them go.
    if (!player && !isHost) return;
    if (player) {
      player.connected = false;
      // Losing the connection usually means the player left the page (e.g. switched app on iPhone).
      this.setAway(player, true);
    }
    // The TV refreshing its page looks the same: hold its place so the room survives.
    if (isHost) this.state.hostConnected = false;
    this.allowReconnection(client, PartyRoom.reconnectSeconds);
  }

  onReconnect(client: Client) {
    const player = this.state.players.get(client.sessionId);
    if (player) player.connected = true;
    if (client.sessionId === this.hostSessionId) this.state.hostConnected = true;
  }

  /** Left for good (pressed leave, or did not come back in time). */
  onLeave(client: Client) {
    if (client.sessionId === this.hostSessionId) {
      // The TV closed the room on purpose, or did not come back in time: no TV, no party.
      this.hostSessionId = undefined;
      this.disconnect();
      return;
    }
    this.removePlayer(client.sessionId);
  }

  onDispose() {
    codesInUse.delete(this.roomId);
  }

  /** Marks a player away / back. Each time they leave the page counts once. */
  private setAway(player: PlayerState, away: boolean) {
    if (player.away === away) return;
    player.away = away;
    if (away) player.awayCount++;
  }

  private isLeader(client: Client): boolean {
    return client.sessionId === this.state.leaderId;
  }

  /** Removes a player; if they were the leader, the lowest seat takes over. */
  private removePlayer(playerId: string) {
    this.state.players.delete(playerId);
    if (this.state.leaderId !== playerId) return;
    const next = [...this.state.players.values()].sort((a, b) => a.seat - b.seat)[0];
    this.state.leaderId = next?.id ?? '';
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
