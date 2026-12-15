// Game SDK. Two parts:
// 1. connection.ts: how the TV and phones talk to the server (the only file that knows about Colyseus).
// 2. GameInfo below: placeholder for the mini-game interface. The real v0 (init, start, input, tick,
//    end, scoring, content access) is built in Step 2.

export * from './connection.ts';

export interface GameInfo {
  /** Stable id, e.g. "quick-quiz". */
  id: string;
  /** Name shown on the TV. */
  name: string;
  minPlayers: number;
  maxPlayers: number;
}
