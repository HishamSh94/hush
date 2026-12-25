// What Jakaroo's rules send to the TV and the phones, and what phones send back.
import type { Tone } from '@hush/theme';
import type { Card, Change, MarbleRef, MoveKind } from './engine.ts';

export type { Card, Change, MarbleRef, MoveKind } from './engine.ts';

/** 1 player: against the computer; 2: one against one; 3 or 4: two against two. */
export type Mode = 'cpu' | '1v1' | '2v2';

/** Seconds per turn; then the server plays for you. */
export const TURN_SECONDS = 30;
/** How long the computer "thinks", so everyone can follow its move. */
export const CPU_SECONDS = 1.6;
/** The winners' screen, before the platform's results. */
export const OVER_SECONDS = 7;

export interface SetupChoice {
  id: string;
  name: string;
  tone: Tone | null;
  team: 0 | 1 | null;
}

export interface SeatView {
  id: string;
  name: string;
  arm: number;
  team: 0 | 1;
  tone: Tone;
  bot: boolean;
  marbles: number[];
  /** The number on each marble while it is on the board (1, 2, 3…); 0 at Home. */
  numbers: number[];
  /** Cards left in hand (the TV never sees which). */
  cards: number;
  /** Will lose their next turn (a 10 was played on them). */
  skipped: boolean;
  knocks: number;
}

/** The last play, for the TV to show and animate. */
export interface LastPlay {
  /** Counts up with every play, so screens know a new one came. */
  id: number;
  seat: number;
  card: Card;
  kind: MoveKind;
  changes: Change[];
  knocked: MarbleRef[];
  /** The track squares the knocked marbles were on (for the knock-out effect). */
  hitAt: number[];
  /** e.g. "Ali played 8", "Sara burned a card". */
  text: string;
  /** Set for 'skip': who loses a turn. */
  skip?: number;
  /** Set when the turn timer ran out and the server played. */
  auto?: boolean;
}

export type JakarooView =
  | { stage: 'setup'; mode: Mode; holes: number; computer: boolean; choices: SetupChoice[]; ready: boolean }
  | {
      stage: 'play';
      mode: Mode;
      holes: number;
      seats: SeatView[];
      /** Seat whose turn it is. */
      turn: number;
      /** Deals so far (1 = the first). A deck lasts three deals: 4, 4, then 5 cards each. */
      deal: number;
      /** The seat that started this deal. */
      starter: number;
      last: LastPlay | null;
      /** The marbles the player is looking at on their phone (highlighted on the TV). */
      preview: { changes: Change[]; knocked: MarbleRef[] } | null;
    }
  | { stage: 'over'; mode: Mode; holes: number; seats: SeatView[]; winner: 0 | 1; last: LastPlay | null; /** Two against two only (the results show teams). */ teams?: { id: string; members: { id: string }[]; won: boolean }[] };

export interface MoveOption {
  id: number;
  /** Index in the hand. */
  card: number;
  kind: MoveKind;
  label: string;
  /** The marbles this play is picked by on the phone ("seat.marble", or "home.seat" to bring one out). */
  picks: string[];
  /** J: the two marbles, so the phone can ask "which of yours?", then "with which?". */
  swap?: { mine: string; theirs: string };
}

export type JakarooPrivate =
  | { stage: 'setup'; tone: Tone | null; team: 0 | 1 | null }
  | {
      stage: 'play';
      seat: number;
      hand: Card[];
      /** Counts up every turn; moves must name it, so an old tap can't land in a new turn. */
      turn: number;
      myTurn: boolean;
      /** 'stuck': no card can move, pick one to burn. 'skipped': a 10 made you skip, pick one to burn. */
      burn: 'none' | 'stuck' | 'skipped';
      options: MoveOption[];
      selected: number | null;
    };

export type JakarooInput =
  | { tone: Tone }
  | { team: 0 | 1 }
  | { start: true }
  | { select: number; turn: number }
  | { play: number; turn: number };

export const TEAM_NAMES = ['Team 1', 'Team 2'] as const;
export const TEAM_NAMES_AR = ['الفريق 1', 'الفريق 2'] as const;

/** How cards show: "10", "K"… and the suit as a symbol. */
export const SUIT_SYMBOL = { S: '♠', H: '♥', D: '♦', C: '♣' } as const;
