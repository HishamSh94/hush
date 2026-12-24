// What the Letter Grab rules show to the screens, and what phones send. The rules in words: docs/games/letter-grab-design.md

export const COLUMNS = 5;
export const ROWS = 4;
export const LETTERS = COLUMNS * ROWS;
/** Seconds. */
export const COIN_SECONDS = 5;
export const PICK_SECONDS = 10;
export const ASK_SECONDS = 25;
/** The hint comes this long after the question. */
export const HINT_SECONDS = 12;
export const RESULT_SECONDS = 5;
export const FINAL_SECONDS = 12;
/** A wrong answer: this phone waits. */
export const LOCK_SECONDS = 3;
/** Questions for one letter; nobody knew them: the letter closes. */
export const CHANCES = 2;
export const LETTER_POINTS = 10;
export const GOLD_POINTS = 20;
/** For each letter in a team's biggest group of touching letters. */
export const GROUP_POINTS = 10;
/** The last letters are golden. */
export const GOLDEN = 5;
export const MIN_TEAM = 1;
/** In visible characters. */
export const ANSWER_MAX = 40;

export type TeamId = 'coral' | 'teal';
export const TEAM_IDS: readonly TeamId[] = ['coral', 'teal'];
export const otherTeam = (id: TeamId): TeamId => (id === 'coral' ? 'teal' : 'coral');

export interface Person {
  id: string;
  name: string;
}

export interface TeamInfo {
  id: TeamId;
  members: Person[];
  score: number;
  /** Letters in its biggest group of touching letters (0: no two letters touch). */
  group: number;
}

export interface Cell {
  letter: string;
  state: 'open' | 'closed' | TeamId;
  gold: boolean;
}

/** `team` null: nobody knew it. */
export interface Outcome {
  team: TeamId | null;
  by: string;
  answer: string;
  /** What the team's score grew by. */
  points: number;
  /** Nobody knew it twice: the letter is closed now. */
  closed: boolean;
}

/** Shared view: the TV and every phone see this. The answer is only in it once the question is over. */
export type GrabView =
  | { stage: 'teams'; teams: TeamInfo[]; ready: boolean }
  | { stage: 'coin'; teams: TeamInfo[]; starter: TeamId }
  | {
      stage: 'play';
      step: 'pick' | 'ask' | 'result';
      /** Counts every letter played: phones send it back, so a late tap never lands in the next question. */
      turn: number;
      cells: Cell[];
      teams: TeamInfo[];
      /** Who picks (or picked) the letter. */
      team: TeamId;
      picker: Person;
      /** The letter being played: its place on the board. */
      at: number | null;
      question: string | null;
      /** One entry per letter of the answer: the first two, then '' for each hidden one (' ' = a space). */
      hint: string[] | null;
      /** The last wrong tries: who, never what. */
      tried: { id: number; name: string; team: TeamId }[];
      outcome: Outcome | null;
    }
  /** winner: null = a tie. */
  | { stage: 'final'; cells: Cell[]; teams: TeamInfo[]; winner: TeamId | null };

/** Private view: what this phone's last answer was. LETTER: right thing, but that name starts with another letter. */
export interface GrabPrivate {
  turn: number;
  tries: number;
  verdict: 'WRONG' | 'LETTER' | null;
}

export type GrabInput =
  /** Teams, leader only, before the game. */
  | { move: string }
  | { mix: true }
  | { go: true }
  /** The picker taps a letter. */
  | { letter: number; turn: number }
  /** Anyone, while the question is open. */
  | { answer: string; turn: number }
  /** The leader, at the end. */
  | { next: true };
