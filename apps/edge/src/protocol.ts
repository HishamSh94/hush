// The messages of the Cloudflare room server (test, 2026-12-17). Plain JSON over one WebSocket.
// Phones and the TV send the same messages as before (ControllerMessage, plus ping and leave).
import type { ButtonId, JoinError, RoomSnapshot } from '@hush/shared';

/** Server -> one screen. */
export type EdgeServerMessage =
  /** You are in: your id in the room and your re-entry ticket. */
  | { t: 'welcome'; code: string; id: string; ticket: string }
  /** The whole room as everyone sees it (no private view): on joining and reconnecting. */
  | { t: 'state'; s: Omit<RoomSnapshot, 'privateView'> }
  /** Only the parts of the room that changed since the last message (e.g. just the game, 30 times a second). */
  | { t: 'patch'; p: Partial<Omit<RoomSnapshot, 'privateView'>> }
  /** What only this phone sees. */
  | { t: 'private'; v: unknown }
  | { t: 'pong'; sentAt: number; serverNow: number }
  | { t: 'pressed'; playerId: string; button: ButtonId; at: number }
  | { t: 'pressAck'; button: ButtonId; sentAt: number }
  /** Join refused (the socket closes right after). SEAT_GONE: the ticket's seat is no longer held. */
  | { t: 'error'; reason: JoinError | 'SEAT_GONE' | 'HOST_TAKEN' };

/** Close codes (the browser shows them to the page). */
export const EDGE_CLOSE = {
  /** The room closed (the TV left for good). */
  roomClosed: 4000,
  /** Join refused: see the error message just before. */
  refused: 4400,
  /** Too many messages, or no sign of life: the phone reconnects. */
  dropped: 4010,
  /** The same seat connected again from elsewhere (page reload): this old socket is closed. */
  replaced: 4011,
} as const;

/** Phones and the TV say "ping" this often; silent for HEARTBEAT_TIMEOUT_MS = the link is dead. */
export const HEARTBEAT_MS = 10_000;
export const HEARTBEAT_TIMEOUT_MS = 35_000;
