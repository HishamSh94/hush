// The message rules between the server, the host (TV) and the controllers (phones).
// Kept independent of the network library so the transport can be swapped later.
//
// Golden rule: the server decides everything (who is in the room, scores, timers).
// Phones and the TV only send inputs and draw what the server tells them.

import type { GameSwitches, Notice } from './controls.ts';
import type { FreeLimits } from './pro.ts';
import type { AvatarId } from './avatar.ts';
import type { ReportReason } from './dashboard.ts';
import type { PlayerReportReason } from './playerReport.ts';
import type { PlayerNameProblem } from './playerName.ts';

/** The languages a room can play in (game content: questions, words, prompts). English first: the default. */
export const ROOM_LANGUAGES = ['en', 'ar'] as const;
export type RoomLanguage = (typeof ROOM_LANGUAGES)[number];
export const isRoomLanguage = (value: unknown): value is RoomLanguage => ROOM_LANGUAGES.includes(value as RoomLanguage);
/** A game option with this id is not asked: it is filled in with the room's language. */
export const LANGUAGE_OPTION = 'language';

/** Players per room (12 since 2027-01-02, for Hush Pro). A game can take fewer: maxPlayers in its info.ts. */
export const MAX_PLAYERS = 12;

/**
 * How long a disconnected phone keeps its seat before it is given away.
 * 3 minutes: long enough for a locked phone or a quick trip to the kitchen (owner, 2026-12-16).
 */
export const RECONNECT_SECONDS = 180;
/**
 * While a game runs the seat is held much longer: nobody can join in the middle of a game, so a player whose phone
 * was locked for 4 minutes was out for good (owner's game night, 2026-12-24).
 */
export const RECONNECT_PLAYING_SECONDS = 30 * 60;

// ---------- Room state (server -> everyone, kept in sync automatically) ----------

/** lobby = waiting / picking a game. playing = a game is running. results = final scores of the last game. */
export type RoomPhase = 'lobby' | 'playing' | 'results';

export interface PlayerInfo {
  /** Stable id for this seat. Survives reconnects. */
  id: string;
  name: string;
  /** The drawn character the player picked (AVATARS in avatar.ts). */
  avatar: AvatarId;
  /** Seat number 1..MAX_PLAYERS, in join order. */
  seat: number;
  /** False while the phone is asleep or offline (seat is being held). */
  connected: boolean;
  /**
   * True while the player is not looking at the game page (switched app or tab, phone locked,
   * notification shade open). Shown on the TV as "AFK" to discourage looking up answers.
   */
  away: boolean;
  /** How many times this player has left the game page since joining. */
  awayCount: number;
  /** Points in the current (or last) game. Reset when a new game starts. */
  score: number;
  /** Has Hush Pro: opens everything for the whole room, and always leads the party. */
  pro?: boolean;
}

/** A game phase as the screens see it. */
export interface PhaseInfo {
  /** Chosen by the game, e.g. 'question', 'reveal'. '' before the game sets one. */
  name: string;
  /** Server time (ms) when the phase ends; 0 = no countdown to show. */
  endsAt: number;
}

/** The running (or just finished) game, as every screen sees it. */
export interface GameSnapshot {
  id: string;
  phase: PhaseInfo;
  /** The leader paused the game: timers stand still, moves are ignored, screens show "Paused". */
  paused: boolean;
  /** What the game shows on the TV and every phone (the game decides its shape). */
  view: unknown;
  /** The game ended with the computer beating the players: the results don't name a player as winner. */
  computerWon?: boolean;
  /** How many of the last questions or cards can be reported now (0 to 2). */
  reportable?: number;
}

export interface RoomSnapshot {
  code: string;
  phase: RoomPhase;
  players: PlayerInfo[];
  /**
   * Id of the party leader: the first phone to join. Only the leader can start the game,
   * kick players (and later: pick the game, end the game). '' when nobody has joined yet.
   * A player with Hush Pro takes the lead. If the leader leaves for good, the next one with Pro leads, or else the lowest seat.
   */
  leaderId: string;
  /** False while the TV is refreshing or offline. Phones show "Waiting for the TV…". */
  hostConnected: boolean;
  /** Night mode (dark colours) for the whole room: TV and every phone. Only the leader switches it. */
  night: boolean;
  /** The room's language: every game is played in it (questions, words…). Only the leader picks it. */
  language: RoomLanguage;
  /** Sound effects on the TV. Only the leader switches it (on at the start). */
  sound: boolean;
  /** The lobby: which game each player would like to play next (player id -> game id). The leader still chooses. */
  votes?: Record<string, string>;
  /** Games and categories the owner switched off (null or missing: nothing), and the owner's message for the lobby. */
  off?: GameSwitches | null;
  notice?: Notice | null;
  /** A room without Pro: what it can play, and for how many. Null or missing: everything. */
  free?: FreeLimits | null;
  /** The game being played or just finished; null in the lobby. */
  game: GameSnapshot | null;
  /** What only this phone may see (e.g. a secret clue). Always null on the TV. */
  privateView: unknown;
}

// ---------- Joining ----------

/** What a phone sends when it asks to join. */
export interface JoinRequest {
  code: string;
  name: string;
  /** Optional: the server picks a free one when missing or unknown. */
  avatar?: string;
}

/** Why a join was refused. The phone shows a friendly message for each. */
export type JoinError =
  | 'INVALID_CODE' // not 4 allowed letters
  | 'ROOM_NOT_FOUND'
  | 'ROOM_FULL'
  | 'ROOM_FULL_FREE' // a room without Hush Pro, with as many players as it can have
  | 'GAME_STARTED'
  | 'BLOCKED' // the party leader removed this account for as long as the room is open
  | 'SIGN_IN' // accounts are required and this phone is not signed in
  | PlayerNameProblem; // 'EMPTY' | 'TOO_LONG' | 'NOT_ALLOWED'

/** Friendly English text for each join error (product UI is English only). */
export const JOIN_ERROR_TEXT: Record<JoinError, string> = {
  INVALID_CODE: 'Room codes are 4 letters. Check the code on the TV.',
  ROOM_NOT_FOUND: "We can't find that room. Check the code on the TV.",
  ROOM_FULL: 'This room is full.',
  ROOM_FULL_FREE: 'This room is full: free parties are for up to 4 players. With Hush Pro, 12 can play.',
  GAME_STARTED: 'This game has already started. Wait for the next round.',
  BLOCKED: "The party leader removed you. You can't come back to this room.",
  SIGN_IN: 'Sign in to join the party.',
  EMPTY: 'Please enter your name.',
  TOO_LONG: 'That name is too long.',
  NOT_ALLOWED: "Let's keep names friendly. Try another one.",
};

// ---------- Messages ----------

/** Messages a phone may send. `start` and `kick` are accepted from the leader only. */
export type ControllerMessage =
  /** `sentAt` is the phone's own clock (ms); the server echoes it back so the phone can time the round trip. */
  | { type: 'press'; button: ButtonId; sentAt: number }
  /** Leader only: start a game from the lobby. */
  | { type: 'start'; gameId: string; options?: Record<string, string> }
  /** Leader only: stop the game, or leave the results screen, and go back to the lobby. */
  | { type: 'lobby' }
  /** A player's move in the current game (the game decides its shape). */
  | { type: 'input'; data: unknown }
  /** Leader only. `block`: this account can't come back while the room is open. */
  | { type: 'kick'; playerId: string; block?: boolean }
  /** Tell the owner about a player in this room. */
  | { type: 'reportPlayer'; playerId: string; reason: PlayerReportReason }
  /** Change your own name (lobby only). Same rules as joining. */
  | { type: 'rename'; name: string }
  /** Change your own avatar (any time). */
  | { type: 'avatar'; avatar: AvatarId }
  /** Leader only: hand the leader role to another player. */
  | { type: 'makeLeader'; playerId: string }
  /** In the lobby: the game you would like to play ('' = none). */
  | { type: 'vote'; gameId: string }
  /** Something is wrong with the last question or card (back: 0), or the one before it (1). The server knows which it was. */
  | { type: 'report'; reason: ReportReason; back: 0 | 1 }
  /** Leader only: night mode on or off for the whole room. */
  | { type: 'night'; on: boolean }
  /** Leader only: the language every game is played in. */
  | { type: 'language'; language: RoomLanguage }
  /** Leader only: pause or resume the running game. */
  | { type: 'pause'; on: boolean }
  /** Leader only: sound effects on the TV on or off. */
  | { type: 'sound'; on: boolean }
  /** Sent when the game page is hidden / shown again on the phone. */
  | { type: 'presence'; away: boolean };

/**
 * Connection close code a kicked phone receives, so it can show "You were removed".
 * (4000-4010 are taken by Colyseus, e.g. 4001 = server shutdown; ours start at 4100.)
 */
export const CLOSE_KICKED = 4100;

/** Buttons available on the prototype controller. */
export const BUTTONS = ['A', 'B'] as const;
export type ButtonId = (typeof BUTTONS)[number];

export function isButtonId(value: unknown): value is ButtonId {
  return typeof value === 'string' && (BUTTONS as readonly string[]).includes(value);
}

/** Most messages one phone may send per second. More than this and the server disconnects it. */
export const MAX_MESSAGES_PER_SECOND = 40;

/**
 * One-off events from the server (not part of the room state).
 * - `pressed` goes to the TV: a player pressed a button (`at` = server time in ms).
 * - `pressAck` goes back to the phone that pressed, echoing its `sentAt`.
 */
export type ServerEvent =
  | { type: 'pressed'; playerId: string; button: ButtonId; at: number }
  | { type: 'pressAck'; button: ButtonId; sentAt: number };
/** Message type names, shared so nobody mistypes them. */
export const MSG = {
  press: 'press',
  pressed: 'pressed',
  pressAck: 'pressAck',
  start: 'start',
  kick: 'kick',
  presence: 'presence',
  report: 'report',
  lobby: 'lobby',
  night: 'night',
  language: 'language',
  pause: 'pause',
  sound: 'sound',
  rename: 'rename',
  avatar: 'avatar',
  makeLeader: 'makeLeader',
  input: 'input',
  /** Server -> one phone: its private view (JSON text). */
  privateView: 'privateView',
  /** Clock sync: phone/TV sends { sentAt }, server answers { sentAt, serverNow }. */
  ping: 'ping',
  pong: 'pong',
} as const;
