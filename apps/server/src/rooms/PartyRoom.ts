// One party = one room. The TV (host) creates it; phones join it by its 4-letter code.
// The server is the boss: it decides who sits where, and what phase the room is in.
import { logRoom, stats } from '../stats.ts';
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
  freeAvatar,
  isAvatarId,
  generateRoomCode,
  type JoinError,
  isRoomLanguage,
  LANGUAGE_OPTION,
  type RoomLanguage,
  type RoomPhase,
} from '@hush/shared';
import { GameSession, resolveOptions, type GameOptions, type GameRules } from '@hush/sdk/game';
import { GAMES } from '../games.ts';
import { reportServerProblem } from '../errorReporting.ts';

// ---------- Synced state (sent to every screen automatically) ----------

export const PlayerState = schema(
  {
    id: t.string(),
    name: t.string(),
    /** The drawn character the player picked (an AvatarId). */
    avatar: t.string().default('curly'),
    seat: t.uint8(),
    connected: t.boolean().default(true),
    /** Not looking at the game page right now (shown as AFK on the TV). */
    away: t.boolean().default(false),
    /** Times the player left the game page since joining. */
    awayCount: t.uint16().default(0),
    /** Points in the current (or last) game. */
    score: t.uint32().default(0),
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
    /** Night mode for the whole room (leader's choice). */
    night: t.boolean().default(false),
    /** The language every game is played in (leader's choice). */
    language: t.string().default('en'),
    /** Sound effects on the TV (leader's choice). */
    sound: t.boolean().default(true),
    /** The game being played or just finished ('' in the lobby). */
    gameId: t.string().default(''),
    /** The game's current phase name, and when it ends (server ms; 0 = no countdown shown). */
    gamePhase: t.string().default(''),
    phaseEndsAt: t.float64().default(0),
    /** The leader paused the running game. */
    paused: t.boolean().default(false),
    /** The game's shared view, as JSON text (each game decides its shape). */
    gameView: t.string().default(''),
    /** The game just played ended with the computer winning (results name no player as winner). */
    computerWon: t.boolean().default(false),
  },
  'PartyState',
);
export type PartyState = SchemaType<typeof PartyState>;

// ---------- Join options ----------

export type JoinOptions =
  | { role: 'host'; language?: unknown }
  | { role?: 'player'; name?: string; avatar?: unknown; language?: unknown };

/** Close / error codes. The phone shows friendly text based on the message (a JoinError). */
const ERROR_STATUS: Record<JoinError, number> = {
  INVALID_CODE: 400,
  SIGN_IN: 401, // only the Cloudflare server asks for accounts
  EMPTY: 400,
  TOO_LONG: 400,
  NOT_ALLOWED: 400,
  ROOM_NOT_FOUND: 404,
  ROOM_FULL: 409,
  BLOCKED: 403, // only the Cloudflare server knows accounts
  ROOM_FULL_FREE: 409, // only the Cloudflare server knows Hush Pro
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

  /** True once the leader used the language switch: a new leader's phone language no longer changes it. */
  private languagePicked = false;

  /** Session id of the TV that created the room. */
  private hostSessionId: string | undefined;

  // For the play statistics (counts only).
  private openedAt = Date.now();
  private mostPlayers = 0;
  private gamesPlayed: string[] = [];
  /** A game is being played (not yet at its results). */
  private gameRunning = false;
  /** Players who lost connection and haven't come back yet. */
  private readonly droppedIds = new Set<string>();

  onCreate() {
    stats.roomOpened();
    this.openedAt = Date.now();
    const code = generateRoomCode((c) => codesInUse.has(c));
    codesInUse.add(code);
    this.roomId = code;
    this.state.code = code;

    // Only the party leader can start a game.
    // Only the party leader can start a game, with their choices (language, category…).
    // "Play again" sends no choices: the last ones for that game are used again.
    this.onMessage(MSG.start, (client, message: { gameId?: unknown; options?: unknown }) => {
      if (!this.isLeader(client) || this.state.phase === 'playing') return; // from the lobby or results ('Play again')
      const rules = typeof message?.gameId === 'string' ? GAMES.get(message.gameId) : undefined;
      if (!rules) return;
      const count = this.state.players.size;
      if (count < rules.info.minPlayers || count > rules.info.maxPlayers) return;
      const raw = message.options ?? this.lastOptions.get(rules.info.id);
      // A game's language is the room's: not asked per game. Every game gets it (for its content and
      // for any words its rules write, e.g. Jakaroo's move buttons), whether or not it has the option.
      const withLanguage = { ...(raw && typeof raw === 'object' ? raw : {}), [LANGUAGE_OPTION]: this.state.language };
      const resolved = resolveOptions(rules.info, withLanguage);
      if (!resolved) return;
      const options = { ...resolved, [LANGUAGE_OPTION]: this.state.language };
      this.lastOptions.set(rules.info.id, options);
      this.startGame(rules, options);
    });

    // Only the party leader can stop a game or leave the results screen.
    this.onMessage(MSG.lobby, (client) => {
      if (!this.isLeader(client)) return;
      this.backToLobby();
    });

    // Only the party leader can pause or resume the running game.
    this.onMessage(MSG.pause, (client, message: { on?: unknown }) => {
      if (!this.isLeader(client) || typeof message?.on !== 'boolean' || !this.session) return;
      const changed = message.on ? this.session.pause() : this.session.resume();
      if (changed) this.state.paused = message.on;
    });

    // Only the party leader can switch night mode, at any time (also during a game).
    this.onMessage(MSG.night, (client, message: { on?: unknown }) => {
      if (!this.isLeader(client) || typeof message?.on !== 'boolean') return;
      this.state.night = message.on;
    });

    // Only the party leader picks the room's language; the next game started uses it.
    this.onMessage(MSG.language, (client, message: { language?: unknown }) => {
      if (!this.isLeader(client) || !isRoomLanguage(message?.language)) return;
      this.state.language = message.language;
      this.languagePicked = true;
    });

    // Only the party leader can switch the TV's sound, at any time.
    this.onMessage(MSG.sound, (client, message: { on?: unknown }) => {
      if (!this.isLeader(client) || typeof message?.on !== 'boolean') return;
      this.state.sound = message.on;
    });

    // A player changes their own name, in the lobby only (games keep names steady while they run).
    this.onMessage(MSG.rename, (client, message: { name?: unknown }) => {
      const player = this.state.players.get(client.sessionId);
      if (!player || this.state.phase !== 'lobby' || typeof message?.name !== 'string') return;
      const name = checkPlayerName(message.name);
      if (name.ok) player.name = name.name;
    });

    // A player picks another avatar (any time; only real avatar ids count).
    this.onMessage(MSG.avatar, (client, message: { avatar?: unknown }) => {
      const player = this.state.players.get(client.sessionId);
      if (player && isAvatarId(message?.avatar)) player.avatar = message.avatar;
    });

    // The party leader hands the role to another player (not the TV, not themselves).
    this.onMessage(MSG.makeLeader, (client, message: { playerId?: unknown }) => {
      if (!this.isLeader(client)) return;
      const targetId = message?.playerId;
      if (typeof targetId !== 'string' || targetId === client.sessionId) return;
      if (!this.state.players.has(targetId)) return;
      this.state.leaderId = targetId;
    });

    // A player's move: the game's rules decide what it means.
    this.onMessage(MSG.input, (client, message: { data?: unknown }) => {
      this.session?.input(client.sessionId, message?.data);
    });

    // Clock sync: answer with the server's time so screens can show matching countdowns.
    this.onMessage(MSG.ping, (client, message: { sentAt?: unknown }) => {
      if (typeof message?.sentAt !== 'number') return;
      client.send(MSG.pong, { sentAt: message.sentAt, serverNow: Date.now() });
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
      // The TV's own language until the leader joins (the screen reads it before anyone is in).
      if (isRoomLanguage(options.language) && this.state.players.size === 0) this.state.language = options.language;
      return { role: 'host' as const };
    }

    const name = checkPlayerName(options.name ?? '');
    const refuse = (error: Parameters<typeof joinError>[0]) => {
      stats.joinRefused(error);
      return joinError(error);
    };
    if (!name.ok) throw refuse(name.problem);
    if (this.state.phase !== 'lobby') throw refuse('GAME_STARTED');
    if (this.state.players.size >= MAX_PLAYERS) throw refuse('ROOM_FULL');
    // An unknown avatar is not an error: the player just gets a free one.
    return {
      role: 'player' as const,
      name: name.name,
      avatar: isAvatarId(options.avatar) ? options.avatar : null,
      language: isRoomLanguage(options.language) ? options.language : null,
    };
  }

  onJoin(client: Client, _options: JoinOptions, auth: { role: 'host' } | { role: 'player'; name: string; avatar: string | null; language: RoomLanguage | null }) {
    if (auth.role === 'host') {
      this.hostSessionId = client.sessionId;
      return;
    }
    // The session id stays the same when a phone reconnects, so it is the seat's id.
    const player = new PlayerState();
    player.id = client.sessionId;
    player.name = auth.name;
    player.avatar = auth.avatar ?? freeAvatar([...this.state.players.values()].map((p) => p.avatar));
    player.seat = this.lowestFreeSeat();
    this.state.players.set(player.id, player);
    if (this.state.leaderId === '') {
      this.state.leaderId = player.id;
      // The first leader's phone language becomes the room's, until someone picks one with the switch.
      if (auth.language && !this.languagePicked) this.state.language = auth.language;
    }
    stats.joinAccepted();
    this.mostPlayers = Math.max(this.mostPlayers, this.state.players.size);
  }

  /** After a join or reconnect: send the phone its private game view again. */
  private resendPrivateView(client: Client) {
    const view = this.session?.privateViewOf(client.sessionId);
    if (view !== undefined && view !== null) client.send(MSG.privateView, { json: JSON.stringify(view) });
  }

  /** Phone or TV lost connection without saying goodbye: hold the seat for a while. */
  async onDrop(client: Client) {
    const player = this.state.players.get(client.sessionId);
    const isHost = client.sessionId === this.hostSessionId;
    // No seat to hold (e.g. the player was kicked): let them go.
    if (!player && !isHost) return;
    if (player) {
      stats.dropped();
      this.droppedIds.add(player.id);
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
    if (player && this.droppedIds.delete(player.id)) stats.reconnected();
    if (client.sessionId === this.hostSessionId) this.state.hostConnected = true;
    this.resendPrivateView(client);
  }

  /** Left for good (pressed leave, or did not come back in time). */
  onLeave(client: Client) {
    if (client.sessionId === this.hostSessionId) {
      // The TV closed the room on purpose, or did not come back in time: no TV, no party.
      this.hostSessionId = undefined;
      this.disconnect();
      return;
    }
    if (this.droppedIds.delete(client.sessionId)) stats.lostAfterDrop();
    this.removePlayer(client.sessionId);
  }

  onDispose() {
    if (this.gameRunning) stats.gameStopped(this.state.gameId);
    this.gameRunning = false;
    this.session?.stop();
    logRoom({ minutes: Math.round((Date.now() - this.openedAt) / 6000) / 10, maxPlayers: this.mostPlayers, games: this.gamesPlayed });
    codesInUse.delete(this.roomId);
  }

  // ---------- Games ----------

  /** The game being played, or null. */
  private session: GameSession | null = null;

  /** The leader's last choices per game, for "Play again". */
  private readonly lastOptions = new Map<string, GameOptions>();
  /** Each game's notebook for this room (e.g. questions already asked), kept until the room closes. */
  private readonly memories = new Map<string, Record<string, unknown>>();

  private gameMemory(gameId: string): Record<string, unknown> {
    let memory = this.memories.get(gameId);
    if (!memory) this.memories.set(gameId, (memory = {}));
    return memory;
  }

  private startGame(rules: GameRules, options: GameOptions) {
    for (const p of this.state.players.values()) p.score = 0;
    this.state.gameId = rules.info.id;
    this.state.gamePhase = '';
    this.state.phaseEndsAt = 0;
    this.state.gameView = '';
    this.state.paused = false;
    this.state.computerWon = false;
    this.setPhase('playing');
    stats.gameStarted(rules.info.id);
    this.gameRunning = true;
    this.gamesPlayed.push(rules.info.id);

    const timers = new Set<ReturnType<typeof setTimeout>>();
    const session = new GameSession(rules, {
      now: () => Date.now(),
      random: () => Math.random(),
      setTimer: (ms, fn) => {
        const timer = setTimeout(() => {
          timers.delete(timer);
          fn();
        }, ms);
        timers.add(timer);
        return () => {
          clearTimeout(timer);
          timers.delete(timer);
        };
      },
      players: () =>
        [...this.state.players.values()]
          .sort((a, b) => a.seat - b.seat)
          .map((p) => ({ id: p.id, name: p.name, seat: p.seat, connected: p.connected })),
      leaderId: () => this.state.leaderId,
      onPhase: (phase) => {
        this.state.gamePhase = phase.name;
        this.state.phaseEndsAt = phase.endsAt;
      },
      onView: (view) => {
        this.state.gameView = JSON.stringify(view ?? null);
      },
      onPrivateView: (playerId, view) => {
        this.clients.getById(playerId)?.send(MSG.privateView, { json: JSON.stringify(view ?? null) });
      },
      onScore: (playerId, total) => {
        const player = this.state.players.get(playerId);
        if (player) player.score = total;
      },
      onEnd: (result) => {
        this.state.computerWon = result.computerWon === true;
        stats.gameFinished(rules.info.id);
        this.gameRunning = false;
        this.state.paused = false;
        this.state.gamePhase = '';
        this.state.phaseEndsAt = 0;
        this.setPhase('results');
      },
      onCrash: (error) => {
        console.error(`[${this.roomId}] game "${rules.info.id}" crashed:`, error);
        void reportServerProblem(error, `game:${rules.info.id}`, { game: rules.info.id });
        stats.gameCrashed(rules.info.id);
        this.gameRunning = false;
        this.backToLobby();
      },
    }, options, this.gameMemory(rules.info.id));
    this.session = session;
    session.start();
  }

  private backToLobby() {
    // The leader stopped a game before its end.
    if (this.gameRunning) stats.gameStopped(this.state.gameId);
    this.gameRunning = false;
    this.session?.stop();
    this.session = null;
    this.state.gameId = '';
    this.state.gamePhase = '';
    this.state.phaseEndsAt = 0;
    this.state.gameView = '';
    this.state.paused = false;
    this.state.computerWon = false;
    this.setPhase('lobby');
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
    this.session?.playerLeft(playerId);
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
