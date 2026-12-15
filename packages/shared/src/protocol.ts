// The message rules between the server, the host (TV) and the controllers (phones).
// Kept independent of the network library so the transport can be swapped later.
//
// Golden rule: the server decides everything (who is in the room, scores, timers).
// Phones and the TV only send inputs and draw what the server tells them.

import type { PlayerNameProblem } from './playerName.ts';

/** Players per room in the prototype. Games can ask for less later. */
export const MAX_PLAYERS = 10;

/** How long a disconnected phone keeps its seat before it is given away. */
export const RECONNECT_SECONDS = 60;

// ---------- Room state (server -> everyone, kept in sync automatically) ----------

export type RoomPhase = 'lobby' | 'playing';

export interface PlayerInfo {
  /** Stable id for this seat. Survives reconnects. */
  id: string;
  name: string;
  /** Seat number 1..MAX_PLAYERS, in join order. */
  seat: number;
  /** False while the phone is asleep or offline (seat is being held). */
  connected: boolean;
}

export interface RoomSnapshot {
  code: string;
  phase: RoomPhase;
  players: PlayerInfo[];
  /**
   * Id of the party leader: the first phone to join. Only the leader can start the game,
   * kick players (and later: pick the game, end the game). '' when nobody has joined yet.
   * If the leader leaves for good, the player in the lowest seat becomes leader.
   */
  leaderId: string;
}

// ---------- Joining ----------

/** What a phone sends when it asks to join. */
export interface JoinRequest {
  code: string;
  name: string;
}

/** Why a join was refused. The phone shows a friendly message for each. */
export type JoinError =
  | 'INVALID_CODE' // not 4 allowed letters
  | 'ROOM_NOT_FOUND'
  | 'ROOM_FULL'
  | 'GAME_STARTED'
  | PlayerNameProblem; // 'EMPTY' | 'TOO_LONG'

/** Friendly English text for each join error (product UI is English only). */
export const JOIN_ERROR_TEXT: Record<JoinError, string> = {
  INVALID_CODE: 'Room codes are 4 letters. Check the code on the TV.',
  ROOM_NOT_FOUND: "We can't find that room. Check the code on the TV.",
  ROOM_FULL: 'This room is full.',
  GAME_STARTED: 'This game has already started. Wait for the next round.',
  EMPTY: 'Please enter your name.',
  TOO_LONG: 'That name is too long.',
};

// ---------- Messages ----------

/** Messages a phone may send. `start` and `kick` are accepted from the leader only. */
export type ControllerMessage =
  | { type: 'press'; button: ButtonId }
  | { type: 'start' }
  | { type: 'kick'; playerId: string };

/** Connection close code a kicked phone receives, so it can show "You were removed". */
export const CLOSE_KICKED = 4001;

/** Buttons available on the prototype controller. */
export type ButtonId = 'A' | 'B';

/** One-off events the server sends to the TV (not part of the room state). */
export type HostEvent = { type: 'pressed'; playerId: string; button: ButtonId; at: number };

/** Message type names, shared so nobody mistypes them. */
export const MSG = {
  press: 'press',
  pressed: 'pressed',
  start: 'start',
  kick: 'kick',
} as const;
