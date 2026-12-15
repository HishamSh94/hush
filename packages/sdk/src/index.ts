// Game SDK: the interface every mini-game will implement.
// This is a placeholder. The real v0 (init, start, input, tick, end, scoring,
// content access) is built in Step 2. Games must only talk to the server
// through this package so the network layer can be swapped later.

export interface GameInfo {
  /** Stable id, e.g. "quick-quiz". */
  id: string;
  /** Name shown on the TV. */
  name: string;
  minPlayers: number;
  maxPlayers: number;
}
