// One party room, with no network code: the same rules as apps/server/src/rooms/PartyRoom.ts
// (seats, leader, held seats on reconnect, pause, games), so it can run inside a Cloudflare Durable Object
// and be tested with fake phones. The Durable Object (worker.ts) only passes sockets and messages in.
import {
  CLOSE_KICKED,
  LANGUAGE_OPTION,
  MAX_MESSAGES_PER_SECOND,
  MAX_PLAYERS,
  RECONNECT_SECONDS,
  checkPlayerName,
  freeAvatar,
  isAvatarId,
  isButtonId,
  isRoomLanguage,
  type AvatarId,
  type JoinError,
  type PlayerInfo,
  type RoomLanguage,
  type RoomPhase,
  type RoomSnapshot,
  type StatsEvent,
} from '@hush/shared';
import { GameSession, resolveOptions, type GameOptions, type GameRules } from '@hush/sdk/game';
import { EDGE_CLOSE, HEARTBEAT_TIMEOUT_MS, type EdgeServerMessage } from './protocol.ts';

/** One open socket, as the room sees it. */
export interface Peer {
  send(message: EdgeServerMessage): void;
  close(code: number): void;
}

/** What the room needs from the outside world (real in the Durable Object, fake in tests). */
export interface RoomClock {
  now(): number;
  random(): number;
  setTimer(ms: number, fn: () => void): () => void;
}

/** Who is connecting. */
export type JoinRequest =
  | { role: 'host'; language?: unknown }
  | { role: 'player'; name?: unknown; avatar?: unknown; language?: unknown }
  | { role: 'rejoin'; ticket: string };

type Refusal = JoinError | 'SEAT_GONE' | 'HOST_TAKEN';

interface Seat {
  id: string;
  secret: string;
  peer: Peer | null;
  lastSeen: number;
  /** Messages in the current second (flood protection). */
  burst: number;
  burstStart: number;
  /** While dropped: cancels the "give the seat away" timer. */
  cancelHold: (() => void) | null;
}

/** Where a room's play statistics go (the statistics Durable Object; a list in tests). Counts only, no names. */
export type StatsSink = (event: StatsEvent) => void;

/**
 * The part of a room that outlives a server restart (Cloudflare restarts every room some minutes after a new
 * version is published). A running game can't be saved, so the room comes back in the lobby. Plain data.
 */
export interface SavedRoom {
  savedAt: number;
  nextId: number;
  hostSecret: string;
  seats: { id: string; secret: string }[];
  players: PlayerInfo[];
  leaderId: string;
  night: boolean;
  language: RoomLanguage;
  languagePicked: boolean;
  sound: boolean;
  openedAt: number;
  mostPlayers: number;
  gamesPlayed: string[];
  lastOptions: [string, GameOptions][];
  memories: [string, Record<string, unknown>][];
}

/** An open room is saved again at least this often, so an old save means the room is long gone. */
export const SAVE_EVERY_MS = 5 * 60_000;
export const SAVE_VALID_MS = 12 * 60_000;

export interface RoomKeeping {
  /** Keep this for the next start. */
  onSave?: (saved: SavedRoom) => void;
  /** About once a minute while phones are connected: "people are here". */
  onBusy?: (players: number, playing: boolean) => void;
  /** Bring this room back instead of opening a new one. */
  saved?: SavedRoom;
}

/** Far longer than anything our own pages send. */
export const MAX_MESSAGE_LENGTH = 16_000;

export class PartyCore {
  /** How long a dropped phone (or the TV) keeps its place. Tests shorten it. */
  holdMs = RECONNECT_SECONDS * 1000;

  readonly code: string;
  private readonly clock: RoomClock;
  private readonly games: ReadonlyMap<string, GameRules>;
  /** Called once when the room closes for good (the TV left). */
  private readonly onClosed: () => void;

  private phase: RoomPhase = 'lobby';
  private readonly players = new Map<string, PlayerInfo>();
  private leaderId = '';
  private night = false;
  private language: RoomLanguage = 'en';
  private languagePicked = false;
  private sound = true;
  private gameId = '';
  private gamePhase = { name: '', endsAt: 0 };
  private paused = false;
  private gameView: unknown = null;
  private computerWon = false;

  private host: Seat | null = null;
  private readonly seats = new Map<string, Seat>();
  private session: GameSession | null = null;
  private readonly lastOptions = new Map<string, GameOptions>();
  private readonly memories = new Map<string, Record<string, unknown>>();
  private closed = false;
  private dirty = false;
  private nextId = 1;
  private readonly stopHeartbeat: () => void;

  // Play statistics (the same counts as the Render server's PartyRoom).
  private readonly stat: StatsSink;
  private readonly openedAt: number;
  private mostPlayers = 0;
  private readonly gamesPlayed: string[] = [];
  /** A game is being played (not yet at its results). */
  private gameRunning = false;
  /** Players who lost connection and haven't come back yet. */
  private readonly droppedIds = new Set<string>();

  private readonly keeping: RoomKeeping;
  private lastSaved = '';
  private lastSavedAt = 0;
  private lastBusyAt = 0;

  constructor(
    code: string,
    clock: RoomClock,
    games: ReadonlyMap<string, GameRules>,
    onClosed: () => void = () => {},
    stat: StatsSink = () => {},
    keeping: RoomKeeping = {},
  ) {
    this.keeping = keeping;
    this.code = code;
    this.clock = clock;
    this.games = games;
    this.onClosed = onClosed;
    this.stat = stat;
    this.openedAt = keeping.saved?.openedAt ?? clock.now();
    if (keeping.saved) this.restore(keeping.saved);
    else stat(['roomOpened']);
    // Every few seconds: a socket that went silent (phone asleep, Wi-Fi gone) counts as dropped.
    const beat = () => {
      const now = this.clock.now();
      for (const seat of this.allSeats()) {
        if (seat.peer && now - seat.lastSeen > HEARTBEAT_TIMEOUT_MS) {
          const peer = seat.peer;
          this.dropped(seat.id, peer);
          peer.close(EDGE_CLOSE.dropped);
        }
      }
      if (now - this.lastSavedAt >= SAVE_EVERY_MS) this.save(true);
      const here = [...this.seats.values()].filter((s) => s.peer).length;
      if (here > 0 && now - this.lastBusyAt >= 60_000) {
        this.lastBusyAt = now;
        this.keeping.onBusy?.(here, this.phase === 'playing');
      }
      if (!this.closed) cancel = this.clock.setTimer(5000, beat);
    };
    let cancel = this.clock.setTimer(5000, beat);
    this.stopHeartbeat = () => cancel();
  }

  get isClosed() {
    return this.closed;
  }

  // ---------- Surviving a server restart ----------

  /** Saves the room if anything worth keeping changed (always with `force`). */
  private save(force = false) {
    if (!this.keeping.onSave || !this.host || this.closed) return;
    const room: Omit<SavedRoom, 'savedAt'> = {
      nextId: this.nextId,
      hostSecret: this.host.secret,
      seats: [...this.seats.values()].map((s) => ({ id: s.id, secret: s.secret })),
      // Scores and who is online change all the time and don't matter after a restart.
      players: [...this.players.values()].map((p) => ({ ...p, connected: false, away: true, awayCount: 0, score: 0 })),
      leaderId: this.leaderId,
      night: this.night,
      language: this.language,
      languagePicked: this.languagePicked,
      sound: this.sound,
      openedAt: this.openedAt,
      mostPlayers: this.mostPlayers,
      gamesPlayed: this.gamesPlayed,
      lastOptions: [...this.lastOptions],
      memories: [...this.memories],
    };
    const text = JSON.stringify(room);
    if (!force && text === this.lastSaved) return;
    this.lastSaved = text;
    this.lastSavedAt = this.clock.now();
    this.keeping.onSave({ ...(JSON.parse(text) as typeof room), savedAt: this.lastSavedAt });
  }

  /** The same room after a restart: everyone's seat is held until their screen reconnects (by itself). */
  private restore(saved: SavedRoom) {
    this.nextId = saved.nextId;
    this.leaderId = saved.leaderId;
    this.night = saved.night;
    this.language = saved.language;
    this.languagePicked = saved.languagePicked;
    this.sound = saved.sound;
    this.mostPlayers = saved.mostPlayers;
    this.gamesPlayed.push(...saved.gamesPlayed);
    for (const [id, options] of saved.lastOptions) this.lastOptions.set(id, options);
    for (const [id, memory] of saved.memories) this.memories.set(id, memory);
    for (const p of saved.players) this.players.set(p.id, p);
    const held = (id: string, secret: string): Seat => ({
      ...this.newSeat(id),
      secret,
      cancelHold: this.clock.setTimer(this.holdMs, () => this.leave(id)),
    });
    this.host = held('tv', saved.hostSecret);
    this.hostConnected = false;
    for (const s of saved.seats) this.seats.set(s.id, held(s.id, s.secret));
  }

  // ---------- Sockets coming and going ----------

  /** A new socket. Returns its seat id, or sends an error and closes it. */
  connect(peer: Peer, request: JoinRequest): string | null {
    const refuse = (reason: Refusal) => {
      peer.send({ t: 'error', reason });
      peer.close(EDGE_CLOSE.refused);
      return null;
    };
    if (this.closed) return refuse('ROOM_NOT_FOUND');

    if (request.role === 'rejoin') {
      const [, rest = ''] = request.ticket.split(':');
      const [id = '', secret = ''] = rest.split('.');
      const seat = this.seatOf(id);
      if (!seat || seat.secret !== secret) return refuse('SEAT_GONE');
      // The same seat from a reloaded page while the old socket still looks alive: the new one wins.
      if (seat.peer) {
        const old = seat.peer;
        seat.peer = null;
        old.close(EDGE_CLOSE.replaced);
      }
      this.attach(seat, peer);
      return seat.id;
    }

    if (request.role === 'host') {
      if (this.host) return refuse('HOST_TAKEN');
      if (isRoomLanguage(request.language) && this.players.size === 0) this.language = request.language;
      this.host = this.newSeat('tv');
      this.attach(this.host, peer);
      return this.host.id;
    }

    const refuseCounted = (reason: JoinError) => {
      this.stat(['joinRefused', reason]);
      return refuse(reason);
    };
    const name = checkPlayerName(typeof request.name === 'string' ? request.name : '');
    if (!name.ok) return refuseCounted(name.problem);
    if (this.phase !== 'lobby') return refuseCounted('GAME_STARTED');
    if (this.players.size >= MAX_PLAYERS) return refuseCounted('ROOM_FULL');

    const seat = this.newSeat(`p${this.nextId++}`);
    this.seats.set(seat.id, seat);
    const avatar: AvatarId = isAvatarId(request.avatar) ? request.avatar : freeAvatar([...this.players.values()].map((p) => p.avatar));
    this.players.set(seat.id, {
      id: seat.id,
      name: name.name,
      avatar,
      seat: this.lowestFreeSeat(),
      connected: true,
      away: false,
      awayCount: 0,
      score: 0,
    });
    if (this.leaderId === '') {
      this.leaderId = seat.id;
      if (isRoomLanguage(request.language) && !this.languagePicked) this.language = request.language;
    }
    this.stat(['joinAccepted']);
    this.mostPlayers = Math.max(this.mostPlayers, this.players.size);
    this.attach(seat, peer);
    return seat.id;
  }

  /** The socket closed without "leave" (lost Wi-Fi, page closed, phone asleep): hold the seat. */
  dropped(id: string, peer: Peer) {
    const seat = this.seatOf(id);
    if (!seat || seat.peer !== peer || this.closed) return;
    seat.peer = null;
    const player = this.players.get(id);
    if (player) {
      this.stat(['dropped']);
      this.droppedIds.add(id);
      player.connected = false;
      this.setAway(player, true);
    }
    if (seat === this.host) this.hostConnected = false;
    seat.cancelHold = this.clock.setTimer(this.holdMs, () => this.leave(id));
    this.changed();
  }

  /** Left for good (pressed leave, kicked, or did not come back in time). */
  leave(id: string) {
    const seat = this.seatOf(id);
    if (!seat) return;
    seat.cancelHold?.();
    if (seat === this.host) {
      this.close();
      return;
    }
    if (this.droppedIds.delete(id)) this.stat(['lostAfterDrop']);
    this.seats.delete(id);
    this.removePlayer(id);
  }

  // ---------- Messages ----------

  message(id: string, raw: string) {
    const seat = this.seatOf(id);
    if (!seat || this.closed) return;
    const now = this.clock.now();
    seat.lastSeen = now;
    if (now - seat.burstStart >= 1000) {
      seat.burstStart = now;
      seat.burst = 0;
    }
    if (++seat.burst > MAX_MESSAGES_PER_SECOND || raw.length > MAX_MESSAGE_LENGTH) {
      // Flooding: cut the socket (the phone reconnects; its seat is held).
      const peer = seat.peer;
      if (peer) {
        this.dropped(id, peer);
        peer.close(EDGE_CLOSE.dropped);
      }
      return;
    }
    let m: Record<string, unknown>;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return;
      m = parsed as Record<string, unknown>;
    } catch {
      return;
    }
    this.handle(seat, m);
  }

  private handle(seat: Seat, m: Record<string, unknown>) {
    const id = seat.id;
    const isLeader = id === this.leaderId;
    const player = this.players.get(id);

    switch (m.type) {
      case 'ping':
        if (typeof m.sentAt === 'number') seat.peer?.send({ t: 'pong', sentAt: m.sentAt, serverNow: this.clock.now() });
        return;
      case 'leave': {
        const peer = seat.peer;
        this.leave(id);
        peer?.close(1000);
        return;
      }
      case 'start': {
        if (!isLeader || this.phase === 'playing') return;
        const rules = typeof m.gameId === 'string' ? this.games.get(m.gameId) : undefined;
        if (!rules) return;
        const count = this.players.size;
        if (count < rules.info.minPlayers || count > rules.info.maxPlayers) return;
        const raw = m.options ?? this.lastOptions.get(rules.info.id);
        const withLanguage = { ...(raw && typeof raw === 'object' ? raw : {}), [LANGUAGE_OPTION]: this.language };
        const resolved = resolveOptions(rules.info, withLanguage);
        if (!resolved) return;
        const options = { ...resolved, [LANGUAGE_OPTION]: this.language };
        this.lastOptions.set(rules.info.id, options);
        this.startGame(rules, options);
        return;
      }
      case 'lobby':
        if (isLeader) this.backToLobby();
        return;
      case 'pause':
        if (!isLeader || typeof m.on !== 'boolean' || !this.session) return;
        if (m.on ? this.session.pause() : this.session.resume()) {
          this.paused = m.on;
          this.changed();
        }
        return;
      case 'night':
        if (isLeader && typeof m.on === 'boolean') this.set(() => (this.night = m.on as boolean));
        return;
      case 'sound':
        if (isLeader && typeof m.on === 'boolean') this.set(() => (this.sound = m.on as boolean));
        return;
      case 'language':
        if (isLeader && isRoomLanguage(m.language)) {
          const language = m.language;
          this.set(() => {
            this.language = language;
            this.languagePicked = true;
          });
        }
        return;
      case 'rename': {
        if (!player || this.phase !== 'lobby' || typeof m.name !== 'string') return;
        const name = checkPlayerName(m.name);
        if (name.ok) this.set(() => (player.name = name.name));
        return;
      }
      case 'avatar':
        if (player && isAvatarId(m.avatar)) {
          const avatar = m.avatar;
          this.set(() => (player.avatar = avatar));
        }
        return;
      case 'makeLeader':
        if (isLeader && typeof m.playerId === 'string' && m.playerId !== id && this.players.has(m.playerId)) {
          const target = m.playerId;
          this.set(() => (this.leaderId = target));
        }
        return;
      case 'kick': {
        if (!isLeader || typeof m.playerId !== 'string' || m.playerId === id || !this.players.has(m.playerId)) return;
        const target = this.seats.get(m.playerId);
        const peer = target?.peer;
        target?.cancelHold?.();
        this.droppedIds.delete(m.playerId);
        this.seats.delete(m.playerId);
        this.removePlayer(m.playerId);
        peer?.close(CLOSE_KICKED);
        return;
      }
      case 'presence':
        if (player && typeof m.away === 'boolean') {
          const away = m.away;
          this.set(() => this.setAway(player, away));
        }
        return;
      case 'input':
        this.session?.input(id, m.data);
        return;
      case 'press': {
        if (!player || !isButtonId(m.button)) return;
        this.host?.peer?.send({ t: 'pressed', playerId: id, button: m.button, at: this.clock.now() });
        if (typeof m.sentAt === 'number' && Number.isFinite(m.sentAt)) seat.peer?.send({ t: 'pressAck', button: m.button, sentAt: m.sentAt });
        return;
      }
    }
  }

  // ---------- What every screen sees ----------

  private hostConnected = true;

  snapshot(): Omit<RoomSnapshot, 'privateView'> {
    return {
      code: this.code,
      phase: this.phase,
      players: [...this.players.values()].sort((a, b) => a.seat - b.seat).map((p) => ({ ...p })),
      leaderId: this.leaderId,
      hostConnected: this.hostConnected,
      night: this.night,
      language: this.language,
      sound: this.sound,
      game: this.gameId
        ? { id: this.gameId, phase: { ...this.gamePhase }, paused: this.paused, view: this.gameView, computerWon: this.computerWon }
        : null,
    };
  }

  /** Each part of the room as last sent to everyone (JSON text), to send only what changed. */
  private sent: Record<string, string> = {};

  /**
   * Something everyone sees changed: once the current message is handled, send the parts that changed
   * (players, game, night…). During Goal Rush that is just the game, 30 times a second.
   */
  private changed() {
    if (this.dirty || this.closed) return;
    this.dirty = true;
    queueMicrotask(() => this.flush());
  }

  /** Sends the waiting changes now. Also before a socket joins, so it starts from what everyone else has. */
  private flush() {
    if (!this.dirty) return;
    {
      this.dirty = false;
      if (this.closed) return;
      const patch: Record<string, unknown> = {};
      let any = false;
      for (const [key, value] of Object.entries(this.snapshot())) {
        const text = JSON.stringify(value);
        if (this.sent[key] === text) continue;
        this.sent[key] = text;
        patch[key] = value;
        any = true;
      }
      if (!any) return;
      // Not for the game's own changes (up to 30 a second): they are not part of what is saved.
      if (Object.keys(patch).some((key) => key !== 'game')) this.save();
      const message: EdgeServerMessage = { t: 'patch', p: patch };
      for (const seat of this.allSeats()) seat.peer?.send(message);
    }
  }

  private set(change: () => void) {
    change();
    this.changed();
  }

  // ---------- Games ----------

  private startGame(rules: GameRules, options: GameOptions) {
    for (const p of this.players.values()) p.score = 0;
    this.gameId = rules.info.id;
    this.gamePhase = { name: '', endsAt: 0 };
    this.gameView = null;
    this.paused = false;
    this.computerWon = false;
    this.phase = 'playing';
    this.changed();
    this.stat(['gameStarted', rules.info.id]);
    this.gameRunning = true;
    this.gamesPlayed.push(rules.info.id);

    let memory = this.memories.get(rules.info.id);
    if (!memory) this.memories.set(rules.info.id, (memory = {}));
    const session: GameSession = new GameSession(
      rules,
      {
        now: () => this.clock.now(),
        random: () => this.clock.random(),
        setTimer: (ms, fn) => this.clock.setTimer(ms, fn),
        players: () =>
          [...this.players.values()].sort((a, b) => a.seat - b.seat).map((p) => ({ id: p.id, name: p.name, seat: p.seat, connected: p.connected })),
        leaderId: () => this.leaderId,
        onPhase: (phase) => this.set(() => (this.gamePhase = { ...phase })),
        onView: (view) => this.set(() => (this.gameView = view ?? null)),
        onPrivateView: (playerId, view) => this.seats.get(playerId)?.peer?.send({ t: 'private', v: view ?? null }),
        onScore: (playerId, total) => {
          const player = this.players.get(playerId);
          if (player) this.set(() => (player.score = total));
        },
        onEnd: (result) =>
          this.set(() => {
            this.stat(['gameFinished', rules.info.id]);
            this.gameRunning = false;
            this.computerWon = result.computerWon === true;
            this.paused = false;
            this.gamePhase = { name: '', endsAt: 0 };
            this.phase = 'results';
          }),
        onCrash: (error) => {
          console.error(`[${this.code}] game "${rules.info.id}" crashed:`, error);
          this.stat(['gameCrashed', rules.info.id]);
          this.gameRunning = false;
          if (this.session === session) this.backToLobby();
        },
      },
      options,
      memory,
    );
    this.session = session;
    session.start();
  }

  private backToLobby() {
    // The leader stopped a game before its end.
    if (this.gameRunning) this.stat(['gameStopped', this.gameId]);
    this.gameRunning = false;
    this.session?.stop();
    this.session = null;
    this.gameId = '';
    this.gamePhase = { name: '', endsAt: 0 };
    this.gameView = null;
    this.paused = false;
    this.computerWon = false;
    this.phase = 'lobby';
    this.changed();
  }

  // ---------- Helpers ----------

  private newSeat(id: string): Seat {
    // Whoever knows it can take the seat: real randomness, never the games' own (predictable) numbers.
    const secret = [...crypto.getRandomValues(new Uint32Array(4))].map((n) => n.toString(36)).join('');
    return { id, secret, peer: null, lastSeen: this.clock.now(), burst: 0, burstStart: 0, cancelHold: null };
  }

  private attach(seat: Seat, peer: Peer) {
    this.flush();
    seat.peer = peer;
    seat.lastSeen = this.clock.now();
    seat.cancelHold?.();
    seat.cancelHold = null;
    const player = this.players.get(seat.id);
    if (player) player.connected = true;
    if (this.droppedIds.delete(seat.id)) this.stat(['reconnected']);
    if (seat === this.host) this.hostConnected = true;
    peer.send({ t: 'welcome', code: this.code, id: seat.id, ticket: `${this.code}:${seat.id}.${seat.secret}` });
    // The full room as it is now; from here on it gets the same changes as everyone.
    peer.send({ t: 'state', s: this.snapshot() });
    const privateView = this.session?.privateViewOf(seat.id);
    if (privateView !== undefined && privateView !== null) peer.send({ t: 'private', v: privateView });
    this.changed();
  }

  private seatOf(id: string): Seat | undefined {
    return this.host?.id === id ? this.host : this.seats.get(id);
  }

  private allSeats(): Seat[] {
    return this.host ? [this.host, ...this.seats.values()] : [...this.seats.values()];
  }

  private setAway(player: PlayerInfo, away: boolean) {
    if (player.away === away) return;
    player.away = away;
    if (away) player.awayCount++;
  }

  private removePlayer(id: string) {
    this.players.delete(id);
    this.session?.playerLeft(id);
    if (this.leaderId === id) {
      const next = [...this.players.values()].sort((a, b) => a.seat - b.seat)[0];
      this.leaderId = next?.id ?? '';
    }
    // Nobody left to play or to press "Back to the lobby": show the room code again, so new players can join.
    if (this.players.size === 0 && this.phase !== 'lobby') this.backToLobby();
    this.changed();
  }

  private lowestFreeSeat(): number {
    const taken = new Set([...this.players.values()].map((p) => p.seat));
    let seat = 1;
    while (taken.has(seat)) seat++;
    return seat;
  }

  /** No TV, no party: every phone is told the room closed. */
  private close() {
    if (this.closed) return;
    this.closed = true;
    if (this.gameRunning) this.stat(['gameStopped', this.gameId]);
    this.gameRunning = false;
    const minutes = Math.round((this.clock.now() - this.openedAt) / 6000) / 10;
    this.stat(['roomClosed', { minutes, maxPlayers: this.mostPlayers, games: this.gamesPlayed }]);
    this.session?.stop();
    this.session = null;
    this.stopHeartbeat();
    for (const seat of this.allSeats()) {
      seat.cancelHold?.();
      seat.peer?.close(EDGE_CLOSE.roomClosed);
      seat.peer = null;
    }
    this.seats.clear();
    this.host = null;
    this.onClosed();
  }
}
