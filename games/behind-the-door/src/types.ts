// What Behind the Door's rules send to the TV and the phones, and what phones send back.

export type Dir = 'ltr' | 'rtl';
export type TeamId = 'coral' | 'teal';
export const TEAM_IDS: readonly TeamId[] = ['coral', 'teal'];

// ---------- Timing (seconds) ----------
export const INTRO_SECONDS = 20;
/** Read your secret clue, and decide about the double door. */
export const SECRET_SECONDS = 10;
/** Each clue stays the newest one this long; the last one a little longer. */
export const CLUE_SECONDS = 7;
export const LAST_CLUE_SECONDS = 10;
/** After "I know!": time to pick one of the 4 answers. */
export const PICK_SECONDS = 6;
export const REVEAL_SECONDS = 15;

// ---------- Points ----------
/** By the number of clues that were showing when you pressed "I know!". */
export const CLUE_POINTS = [500, 400, 300, 200, 100] as const;
/** Double door: a right answer counts twice; a wrong one (or none) costs this. */
export const DOUBLE_MISS = -200;

export interface TeamInfo {
  id: TeamId;
  members: { id: string; name: string }[];
  score: number;
}

/** A player, or a whole team in teams mode. `key` = player id or team id. */
export interface Mark {
  key: string;
  /** The player who pressed "I know!" (in teams mode, for the team). */
  name: string;
  /** picking: choosing an answer now; in: answered (right or wrong stays secret until the door opens). */
  state: 'picking' | 'in';
}

export interface ResultRow {
  key: string;
  /** '' for a team where nobody pressed. */
  name: string;
  /** Clues showing when they pressed (null: never pressed). */
  clue: number | null;
  /** Their answer (null: none, or too slow). */
  guess: string | null;
  right: boolean;
  double: boolean;
  points: number;
}

interface Round {
  round: number;
  total: number;
  category: string;
  dir: Dir;
  /** Teams mode only. */
  teams: TeamInfo[] | null;
}

/** Shared view: never contains the answer before the reveal. */
export type DoorView =
  /** Teams mode: the leader sorts the two teams. */
  | { stage: 'teams'; teams: TeamInfo[]; ready: boolean }
  | { stage: 'intro'; total: number; clues: number; teams: TeamInfo[] | null }
  /** `doubles`: keys (players or teams) that opened the double door. */
  | ({ stage: 'secret'; doubles: string[] } & Round)
  | ({ stage: 'clue'; clues: string[]; of: number; points: number; marks: Mark[]; doubles: string[] } & Round)
  | ({ stage: 'reveal'; answer: string; clues: string[]; rows: ResultRow[]; last: boolean } & Round);

/** Private view: only this phone sees it. */
export interface DoorPrivate {
  round: number;
  secret: string;
  /** The double door: still yours to use, open this round, or already used in this game. */
  double: 'can' | 'on' | 'used';
  /** open: you may press "I know!"; picking: choose now; friend: a teammate is choosing; in: answered. */
  state: 'open' | 'picking' | 'friend' | 'in';
  /** Only while picking. */
  choices: string[] | null;
  /** The answer locked in by you or your team (null: too slow). */
  guess: string | null;
  /** In teams mode: who pressed for your team. */
  by: string | null;
}

export type DoorInput =
  | { next: true }
  /** Teams mode, leader only, before the game: move a player to the other team, mix, start. */
  | { move: string }
  | { mix: true }
  | { go: true }
  | { double: number }
  /** "I know!", and the answer. The number is the round, so a late tap never counts for the next door. */
  | { buzz: number }
  | { pick: string; round: number };
