// One party room, with no network code: the same rules as apps/server/src/rooms/PartyRoom.ts
// (seats, leader, held seats on reconnect, pause, games), so it can run inside a Cloudflare Durable Object
// and be tested with fake phones. The Durable Object (worker.ts) only passes sockets and messages in.
import {
  CLOSE_KICKED,
  ALL_ON,
  FREE_PLAYERS,
  LANGUAGE_OPTION,
  MAX_MESSAGES_PER_SECOND,
  MAX_PLAYERS,
  RECONNECT_PLAYING_SECONDS,
  RECONNECT_SECONDS,
  categoriesOff,
  checkPlayerName,
  freeAvatar,
  freeGames,
  gameIsOff,
  isAvatarId,
  isButtonId,
  isLocked,
  isPlayerReportReason,
  isReportReason,
  isRoomLanguage,
  type AvatarId,
  type Controls,
  type FreeLimits,
  type JoinError,
  type PlayRecord,
  type PlayerInfo,
  type PlayerReportReason,
  type RoomLanguage,
  type RoomPhase,
  type RoomSnapshot,
  type StatsEvent,
} from '@hush/shared';
import { CATEGORY_OPTION, MIX, OFF_OPTION, openChoices, resolveOptions, type ContentItem, type GameOptions, type GameRules } from '@hush/sdk/game';
import { GameRun, type GameHead, type GameLog, type SavedGame } from './gameRun.ts';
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
  | { role: 'host'; language?: unknown; tryFree?: boolean }
  /** `proUntil`: when their account's Hush Pro ends (the worker looks it up; phones can't say it themselves). */
  | { role: 'player'; name?: unknown; avatar?: unknown; language?: unknown; proUntil?: number; account?: string }
  /** `account`: whose phone it is, also from the worker ('' = not signed in). */
  | { role: 'rejoin'; ticket: string; proUntil?: number; account?: string };

type Refusal = JoinError | 'SEAT_GONE' | 'HOST_TAKEN';

interface Seat {
  id: string;
  secret: string;
  peer: Peer | null;
  lastSeen: number;
  /** Messages in the current second (flood protection). */
  burst: number;
  burstStart: number;
  /** When its phone dropped (0 = connected). */
  droppedAt: number;
  /** While dropped: cancels the "give the seat away" timer. */
  cancelHold: (() => void) | null;
}

/** Where a room's play statistics go (the statistics Durable Object; a list in tests). Counts only, no names. */
export type StatsSink = (event: StatsEvent) => void;

/**
 * The part of a room that outlives a server restart (Cloudflare restarts every room some minutes after a new
 * version is published, and now and then by itself). The running game is kept apart (gameRun.ts). Plain data.
 */
export interface SavedRoom {
  savedAt: number;
  nextId: number;
  hostSecret: string;
  seats: { id: string; secret: string }[];
  players: PlayerInfo[];
  leaderId: string;
  /** The real leader, while someone else stands in. */
  leaderAway?: string;
  /** Player id -> when their Hush Pro ends. */
  pro?: Record<string, number>;
  /** Player id -> their account, and the accounts that can't come back. */
  accounts?: Record<string, string>;
  blocked?: string[];
  /** Opened from the dashboard to try the free limits. */
  tryFree?: boolean;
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
  /** Somebody reported a player. */
  onPlayerReport?: (about: { account: string; name: string; reason: PlayerReportReason }) => void;
  /** Bring this room back instead of opening a new one. */
  saved?: SavedRoom;
  /** The running game's notes: a new game starts (head), another piece of notes, or null: no game to keep. */
  onGame?: (what: { head: GameHead } | { n: number; notes: GameLog } | null) => void;
  savedGame?: SavedGame;
  /** The fingerprint of a game's code (see GameHead). */
  version?: (gameId: string) => string;
}

/** The leader's phone is off this long: the next player leads until they are back. */
export const LEADER_AWAY_MS = 45_000;
/** After a restart a game waits for everyone this long at most (from when the TV is back). */
export const COMEBACK_MS = 15_000;

/** A party goes on this long after a player's Hush Pro ran out: nobody is cut off in the middle of an evening. */
export const PRO_GRACE_MS = 12 * 3_600_000;

/** Most reported questions one room can send. */
export const MAX_REPORTS = 40;

/** Most reports about players, and most blocked accounts, in one room. */
export const MAX_PLAYER_REPORTS = 40;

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
  /** The leader whose phone is off, while someone stands in ('' = nobody). */
  private leaderAway = '';
  /** Player id -> when their Hush Pro ends. */
  private pro: Record<string, number> = {};
  /** The free limits hold here, even while they are off for everybody. */
  private tryFree = false;
  /** Player id -> their account; never sent to any screen. */
  private accounts: Record<string, string> = {};
  /** Accounts the leader removed for as long as this room is open. */
  private blocked: string[] = [];
  private readonly reportedPlayers = new Set<string>();
  private votes: Record<string, string> = {};
  /** What the owner switched off for every room, and the owner's message (worker.ts brings it). */
  private controls: Controls = ALL_ON;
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
  private session: GameRun | null = null;
  /** Back after a restart: the game waits for these players, and since when the TV is back (0 = not yet). */
  private comeback: { waitFor: Set<string>; tvSince: number } | null = null;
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
  /** The game being played, for the dashboard (from: when its first round began, 0 = not yet). */
  private play = { from: 0, rounds: 0, players: 0, options: {} as GameOptions };
  /** The last two questions or cards of this game, which players can report, and who reported what already. */
  private items: ContentItem[] = [];
  private readonly reported = new Set<string>();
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
    if (keeping.saved) this.restore(keeping.saved, keeping.savedGame);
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
      this.watchLeader(now);
      this.watchComeback();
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
      leaderAway: this.leaderAway,
      pro: this.pro,
      accounts: this.accounts,
      blocked: this.blocked,
      tryFree: this.tryFree,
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

  private versionOf(gameId: string) {
    return this.keeping.version?.(gameId) ?? '';
  }

  /** The same room after a restart: everyone's seat is held until their screen reconnects (by itself). */
  private restore(saved: SavedRoom, game?: SavedGame) {
    this.nextId = saved.nextId;
    this.leaderId = saved.leaderId;
    this.leaderAway = saved.leaderAway ?? '';
    this.pro = saved.pro ?? {};
    this.accounts = saved.accounts ?? {};
    this.blocked = saved.blocked ?? [];
    this.tryFree = saved.tryFree === true;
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
      droppedAt: this.clock.now(),
    });
    this.host = held('tv', saved.hostSecret);
    this.hostConnected = false;
    this.hold(this.host);
    for (const s of saved.seats) {
      const seat = held(s.id, s.secret);
      this.seats.set(s.id, seat);
      this.hold(seat);
    }
    if (game && game.head.version === this.versionOf(game.head.gameId)) this.continueGame(game);
    else if (game) {
      console.warn(`[${this.code}] game "${game.head.gameId}" ended: an update changed this game`);
      this.keeping.onGame?.(null);
    }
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
      this.knowPro(seat.id, request.proUntil);
      if (this.players.has(seat.id) && request.account) this.accounts[seat.id] ??= request.account;
      this.attach(seat, peer);
      return seat.id;
    }

    if (request.role === 'host') {
      this.tryFree = request.tryFree === true;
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
    if (request.account && this.blocked.includes(request.account)) return refuseCounted('BLOCKED');
    const name = checkPlayerName(typeof request.name === 'string' ? request.name : '');
    if (!name.ok) return refuseCounted(name.problem);
    if (this.phase !== 'lobby') return refuseCounted('GAME_STARTED');
    if (this.players.size >= MAX_PLAYERS) return refuseCounted('ROOM_FULL');
    const free = (request.proUntil ?? 0) > this.clock.now() ? null : this.freeLimits();
    if (free && this.players.size >= free.players) return refuseCounted('ROOM_FULL_FREE');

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
    this.knowPro(seat.id, request.proUntil);
    if (request.account) this.accounts[seat.id] = request.account;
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
    seat.droppedAt = this.clock.now();
    this.hold(seat);
    this.changed();
  }

  /** Keeps a dropped seat for a while, and a phone's much longer while a game runs. */
  private hold(seat: Seat) {
    const check = () => {
      const longer = seat !== this.host && this.phase === 'playing' && this.clock.now() - seat.droppedAt < RECONNECT_PLAYING_SECONDS * 1000;
      if (longer) seat.cancelHold = this.clock.setTimer(30_000, check);
      else this.leave(seat.id);
    };
    seat.cancelHold = this.clock.setTimer(this.holdMs, check);
  }

  /** The leader's phone is off: somebody must be able to press "Next". The leader gets the role back on return. */
  private watchLeader(now: number) {
    const seat = this.seats.get(this.leaderId);
    if (!seat || seat.peer || now - seat.droppedAt < LEADER_AWAY_MS) return;
    const next = this.inLine().find((p) => p.connected);
    if (!next) return;
    this.set(() => {
      this.leaderAway ||= this.leaderId;
      this.leaderId = next.id;
    });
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
        if (!rules || gameIsOff(this.controls.off, rules.info.id)) return;
        const count = this.players.size;
        const free = this.freeLimits();
        if (isLocked(free, rules.info.id) || (free && count > free.players)) return;
        if (count < rules.info.minPlayers || count > rules.info.maxPlayers) return;
        const raw = m.options ?? this.lastOptions.get(rules.info.id);
        const withLanguage = { ...(raw && typeof raw === 'object' ? raw : {}), [LANGUAGE_OPTION]: this.language };
        const resolved = resolveOptions(rules.info, withLanguage);
        if (!resolved) return;
        const options: Record<string, string> = { ...resolved, [LANGUAGE_OPTION]: this.language };
        const off = categoriesOff(this.controls.off, rules.info.id);
        // "Play again" with a category that was switched off meanwhile: Mix (or the only one left).
        const category = rules.info.options?.find((o) => o.id === CATEGORY_OPTION);
        if (category && off.includes(options[CATEGORY_OPTION]!)) {
          const open = openChoices(category, off);
          options[CATEGORY_OPTION] = (open.find((c) => c.id === MIX) ?? open[0] ?? category.choices[0]!).id;
        }
        this.lastOptions.set(rules.info.id, options);
        this.startGame(rules, off.length > 0 ? { ...options, [OFF_OPTION]: off.join(',') } : options);
        return;
      }
      case 'lobby':
        if (isLeader) this.backToLobby();
        return;
      case 'vote':
        if (player && this.phase === 'lobby' && typeof m.gameId === 'string' && (m.gameId === '' || (this.games.has(m.gameId) && !gameIsOff(this.controls.off, m.gameId) && !isLocked(this.freeLimits(), m.gameId)))) {
          const { [id]: _old, ...others } = this.votes;
          this.votes = m.gameId ? { ...others, [id]: m.gameId } : others;
          this.changed();
        }
        return;
      case 'pause':
        if (!isLeader || typeof m.on !== 'boolean' || !this.session) return;
        if (m.on ? this.session.pause() : this.session.resume()) {
          this.comeback = null;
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
          // Whoever has Pro leads: only another player with Pro can take over.
          if (!this.hasPro(target) && this.inLine().some((p) => this.hasPro(p.id))) return;
          this.set(() => {
            this.leaderId = target;
            this.leaderAway = '';
          });
        }
        return;
      case 'kick': {
        if (!isLeader || typeof m.playerId !== 'string' || m.playerId === id || !this.players.has(m.playerId)) return;
        // Not the leader's own account (their second phone): they could not come back themselves.
        const account = this.accounts[m.playerId];
        if (m.block === true && account && account !== this.accounts[id] && !this.blocked.includes(account)) this.blocked = [...this.blocked, account].slice(-MAX_PLAYER_REPORTS);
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
      case 'report': {
        const item = this.items.at(m.back === 1 ? -2 : -1);
        if (!player || !item || !isReportReason(m.reason)) return;
        const key = `${id} ${this.gameId} ${item.id}`;
        if (this.reported.has(key) || this.reported.size >= MAX_REPORTS) return;
        this.reported.add(key);
        const language = this.play.options[LANGUAGE_OPTION] ?? this.language;
        this.stat(['report', { game: this.gameId, language, item: item.id, text: item.text, ...(item.answer ? { answer: item.answer } : {}), reason: m.reason }]);
        return;
      }
      case 'reportPlayer': {
        const about = typeof m.playerId === 'string' && m.playerId !== id ? this.players.get(m.playerId) : undefined;
        if (!player || !about || !isPlayerReportReason(m.reason)) return;
        const key = `${id} ${about.id}`;
        if (this.reportedPlayers.has(key) || this.reportedPlayers.size >= MAX_PLAYER_REPORTS) return;
        this.reportedPlayers.add(key);
        const account = this.accounts[about.id];
        if (account) this.keeping.onPlayerReport?.({ account, name: about.name, reason: m.reason });
        return;
      }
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
      players: [...this.players.values()].sort((a, b) => a.seat - b.seat).map((p) => ({ ...p, ...(this.hasPro(p.id) ? { pro: true } : {}) })),
      leaderId: this.leaderId,
      hostConnected: this.hostConnected,
      night: this.night,
      language: this.language,
      sound: this.sound,
      votes: this.votes,
      off: this.controls.off.games.length > 0 || Object.keys(this.controls.off.categories).length > 0 ? this.controls.off : null,
      notice: this.controls.notice,
      free: this.freeLimits(),
      game: this.gameId
        ? { id: this.gameId, phase: { ...this.gamePhase }, paused: this.paused, view: this.gameView, computerWon: this.computerWon, reportable: this.items.length }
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

  /** The owner's switches and message, when the room opens and whenever they change. A running game goes on. */
  setControls(controls: Controls) {
    this.set(() => {
      this.controls = controls;
      this.tidyVotes();
    });
  }

  // ---------- Hush Pro ----------

  private hasPro(id: string) {
    const until = this.pro[id];
    return until !== undefined && until + PRO_GRACE_MS > this.clock.now();
  }

  /** What this room can do without Pro; null = everything. */
  private freeLimits(): FreeLimits | null {
    if (!(this.controls.limits || this.tryFree) || [...this.players.keys()].some((id) => this.hasPro(id))) return null;
    return { games: freeGames(this.controls, [...this.games.values()].map((g) => g.info), this.clock.now()), players: FREE_PLAYERS };
  }

  /** Somebody joined or came back: with Pro they lead, unless somebody with Pro leads already. It is never taken away here. */
  private knowPro(id: string, until = 0) {
    if (!this.players.has(id)) return;
    if (until > this.clock.now() && until > (this.pro[id] ?? 0)) this.pro = { ...this.pro, [id]: until };
    if (!this.hasPro(id) || this.hasPro(this.leaderId)) return;
    this.leaderId = id;
    // Another player with Pro, whose phone is off now, still gets the lead back.
    if (this.leaderAway === id || !this.hasPro(this.leaderAway)) this.leaderAway = '';
  }

  /** Who leads next: players with Pro first, then by seat. */
  private inLine() {
    return [...this.players.values()].sort((a, b) => Number(this.hasPro(b.id)) - Number(this.hasPro(a.id)) || a.seat - b.seat);
  }

  /** Votes for games that can't be played any more go. */
  private tidyVotes() {
    const free = this.freeLimits();
    this.votes = Object.fromEntries(Object.entries(this.votes).filter(([, game]) => !gameIsOff(this.controls.off, game) && !isLocked(free, game)));
  }

  /** A game ended, one way or another: its details for the dashboard. */
  private playEnded(outcome: PlayRecord['outcome']) {
    const { from, rounds, players, options } = this.play;
    const { [LANGUAGE_OPTION]: language = this.language, [OFF_OPTION]: _off, ...choices } = options;
    const seconds = from ? Math.max(0, Math.round((this.clock.now() - from) / 1000)) : 0;
    this.stat(['gamePlayed', { game: this.gameId, outcome, seconds, rounds, players, language, options: choices }]);
  }

  private startGame(rules: GameRules, options: GameOptions) {
    for (const p of this.players.values()) p.score = 0;
    this.gameId = rules.info.id;
    this.gamePhase = { name: '', endsAt: 0 };
    this.gameView = null;
    this.paused = false;
    this.computerWon = false;
    this.phase = 'playing';
    this.votes = {};
    this.changed();
    this.stat(['gameStarted', rules.info.id]);
    this.gameRunning = true;
    this.gamesPlayed.push(rules.info.id);

    let memory = this.memories.get(rules.info.id);
    if (!memory) this.memories.set(rules.info.id, (memory = {}));
    const head: GameHead = {
      gameId: rules.info.id,
      options,
      memory: JSON.parse(JSON.stringify(memory)) as Record<string, unknown>,
      seed: Math.floor(this.clock.random() * 2 ** 32),
      version: this.versionOf(rules.info.id),
    };
    this.keeping.onGame?.({ head });
    const session = this.makeRun(rules, head, memory);
    this.session = session;
    session.start();
  }

  private makeRun(rules: GameRules, head: GameHead, memory: Record<string, unknown>): GameRun {
    this.play = { from: 0, rounds: 0, players: this.players.size, options: head.options };
    this.items = [];
    const session: GameRun = new GameRun(
      rules,
      head,
      this.clock,
      {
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
        onRound: (at) => {
          this.play.from ||= at;
          this.play.rounds++;
        },
        onItem: (item) => this.set(() => (this.items = [...this.items, item].slice(-2))),
        onEnd: (result) =>
          this.set(() => {
            this.stat(['gameFinished', rules.info.id]);
            this.playEnded('finished');
            this.gameRunning = false;
            this.computerWon = result.computerWon === true;
            this.paused = false;
            this.gamePhase = { name: '', endsAt: 0 };
            this.phase = 'results';
          }),
        onCrash: (error) => {
          console.error(`[${this.code}] game "${rules.info.id}" crashed:`, error);
          this.stat(['gameCrashed', rules.info.id]);
          this.playEnded('crashed');
          this.gameRunning = false;
          if (this.session === session) this.backToLobby();
        },
        keep: (piece) => this.keeping.onGame?.(piece),
      },
      memory,
    );
    return session;
  }

  /** After a restart: the same game, as far as it was, paused until the TV and the players are back. */
  private continueGame({ head, log }: SavedGame) {
    const rules = this.games.get(head.gameId);
    if (!rules) return;
    const memory = JSON.parse(JSON.stringify(head.memory)) as Record<string, unknown>;
    this.gameId = head.gameId;
    this.phase = 'playing';
    this.gameRunning = true;
    const run = this.makeRun(rules, head, memory);
    this.session = run;
    if (!run.replay(log)) {
      console.warn(`[${this.code}] game "${head.gameId}" could not go on after a restart`);
      this.backToLobby();
      return;
    }
    this.memories.set(head.gameId, memory);
    this.paused = true;
    const pausedByLeader = [...log].reverse().find((n) => n[0] === 'p')?.[2] === true;
    const here = [...log].reverse().find((n) => n[0] === 's')?.[2] as { id: string; connected: boolean }[] | undefined;
    if (!pausedByLeader) this.comeback = { waitFor: new Set(here?.filter((p) => p.connected).map((p) => p.id)), tvSince: 0 };
  }

  private watchComeback() {
    const c = this.comeback;
    if (!c || !this.hostConnected) return;
    c.tvSince ||= this.clock.now();
    const missing = [...this.players.values()].some((p) => c.waitFor.has(p.id) && !p.connected);
    if (missing && this.clock.now() - c.tvSince < COMEBACK_MS) return;
    this.comeback = null;
    if (this.session?.resume()) this.set(() => (this.paused = false));
  }

  private backToLobby() {
    // The leader stopped a game before its end.
    if (this.gameRunning) {
      this.stat(['gameStopped', this.gameId]);
      this.playEnded('stopped');
    }
    this.gameRunning = false;
    this.items = [];
    this.session?.stop();
    this.session = null;
    this.gameId = '';
    this.gamePhase = { name: '', endsAt: 0 };
    this.gameView = null;
    this.comeback = null;
    this.paused = false;
    this.computerWon = false;
    this.phase = 'lobby';
    this.changed();
  }

  // ---------- Helpers ----------

  private newSeat(id: string): Seat {
    // Whoever knows it can take the seat: real randomness, never the games' own (predictable) numbers.
    const secret = [...crypto.getRandomValues(new Uint32Array(4))].map((n) => n.toString(36)).join('');
    return { id, secret, peer: null, lastSeen: this.clock.now(), burst: 0, burstStart: 0, droppedAt: 0, cancelHold: null };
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
    if (seat.id === this.leaderAway) {
      this.leaderId = seat.id;
      this.leaderAway = '';
    }
    peer.send({ t: 'welcome', code: this.code, id: seat.id, ticket: `${this.code}:${seat.id}.${seat.secret}` });
    // The full room as it is now; from here on it gets the same changes as everyone.
    peer.send({ t: 'state', s: this.snapshot() });
    const privateView = this.session?.privateViewOf(seat.id);
    if (privateView !== undefined && privateView !== null) peer.send({ t: 'private', v: privateView });
    this.watchComeback();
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
    delete this.accounts[id];
    if (this.leaderAway === id) this.leaderAway = '';
    if (this.votes[id]) {
      const { [id]: _gone, ...others } = this.votes;
      this.votes = others;
    }
    if (this.pro[id]) {
      const { [id]: _gone, ...others } = this.pro;
      this.pro = others;
      this.tidyVotes();
    }
    this.session?.playerLeft(id);
    if (this.leaderId === id) {
      const next = this.inLine()[0];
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
    if (this.gameRunning) {
      this.stat(['gameStopped', this.gameId]);
      this.playEnded('stopped');
    }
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
