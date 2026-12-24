// What Hush Deals' referee sends to the TV and phones (one shared view: in this game nothing is secret),
// and what phones send back.
import type { Deck } from './board.ts';
import type { Owned } from './engine.ts';

/** Seconds for each step; when one runs out, the referee does the safe thing for the player. */
export const ROLL_SECONDS = 30; // then the dice are rolled for you
export const BUY_SECONDS = 25; // then the place goes to auction
export const AUCTION_SECONDS = 12;
/** A bid with less than this left gives everyone this long again. */
export const AUCTION_EXTRA = 6;
export const AFTER_SECONDS = 40; // then your turn ends (or you roll again after a double)
export const DEBT_SECONDS = 60; // then the referee sells and borrows for you, or you are out
export const TRADE_SECONDS = 30; // then the offer is declined
export const OVER_SECONDS = 9;
/** A drawn Wasta or Souq card shows this long (after the piece arrives), then it happens. */
export const CARD_SECONDS = 5;
/** The computer waits this long before each thing it does (after its piece arrives), so everyone can follow. */
export const CPU_SECONDS = 1.3;
/** ...this long between loans and sales when it raises money for a debt... */
export const CPU_DEBT_SECONDS = 0.7;
/** ...and this long before it answers a deal. */
export const CPU_ANSWER_SECONDS = 3;
/** How the TV moves a piece: the dice tumble this long, then the piece walks this long per space. */
export const DICE_MS = 1000;
export const STEP_MS = 260;

/** The step of the current turn. */
export type Step = 'roll' | 'buy' | 'card' | 'auction' | 'after' | 'debt' | 'trade';

export interface PlayerView {
  id: string;
  name: string;
  /** Their colour and number on the board. */
  seat: number;
  /** Played by the computer. */
  cpu: boolean;
  cash: number;
  pos: number;
  /** In the traffic jam: how many turns tried so far (0..2), or -1 when not in it. */
  jam: number;
  /** "Leave the traffic jam free" cards held. */
  free: Deck[];
  out: boolean;
  worth: number;
}

export interface DeedView extends Owned {
  space: number;
}

export interface TradeOffer {
  from: string;
  to: string;
  give: number[];
  get: number[];
  giveCash: number;
  getCash: number;
}

/** Something that happened, for the TV's news line (the screens word it in the room's language). */
export type DealEvent = { id: number } & (
  | { kind: 'roll'; who: string; dice: [number, number] }
  | { kind: 'salary'; who: string }
  | { kind: 'buy'; who: string; space: number; price: number }
  | { kind: 'auction'; who: string | null; space: number; price: number }
  | { kind: 'rent'; who: string; to: string; space: number; amount: number }
  | { kind: 'pay'; who: string; to: string | null; amount: number }
  | { kind: 'collect'; who: string; amount: number }
  | { kind: 'card'; who: string; deck: Deck; card: number }
  | { kind: 'jam'; who: string; why: 'camera' | 'card' | 'doubles' }
  | { kind: 'leaveJam'; who: string; how: 'paid' | 'card' | 'doubles' }
  | { kind: 'build'; who: string; space: number; floors: number }
  | { kind: 'sell'; who: string; space: number; floors: number }
  | { kind: 'loan'; who: string; space: number }
  | { kind: 'repay'; who: string; space: number }
  | { kind: 'trade'; who: string; to: string; done: boolean }
  | { kind: 'out'; who: string; to: string | null }
);

/** How to play, before the game: no timer, the party leader starts it. */
export interface DealsIntro {
  stage: 'intro';
  /** Everyone's money at the start. */
  cash: number;
  /** The game's time limit in minutes (null = none). */
  minutes: number | null;
}

export interface DealsView {
  stage: 'play' | 'over';
  players: PlayerView[];
  deeds: DeedView[];
  /** Whose turn it is. */
  turn: string;
  step: Step;
  /** The last roll (null before the first roll of a turn). */
  dice: [number, number] | null;
  /** Counts every roll, so the TV knows to shake the dice again. */
  rollId: number;
  /** The player rolled a double and rolls again after this step. */
  again: boolean;
  /** The card just drawn. */
  card: { deck: Deck; card: number; id: number } | null;
  /** The place waiting for "Buy" or "Auction". */
  offer: number | null;
  auction: { space: number; high: number; by: string | null } | null;
  /** Who owes whom: `to` null = the bank. */
  debt: { from: string; to: string | null; amount: number } | null;
  trade: TradeOffer | null;
  /** The latest things that happened (up to 14). */
  events: DealEvent[];
  /** Events with a higher id happened in the current turn. */
  turnFrom: number;
  /** Minutes left in a game with a time limit (null = no limit). */
  minutesLeft: number | null;
  /** The game is over: who won. */
  winner: string | null;
}

export type DealsInput =
  | { next: true }
  | { roll: true }
  | { buy: true }
  | { pass: true }
  | { bid: number }
  | { end: true }
  | { payJam: true }
  | { useCard: true }
  | { build: number }
  | { sell: number }
  | { loan: number }
  | { repay: number }
  | { pay: true }
  | { giveUp: true }
  | { offer: Omit<TradeOffer, 'from'> }
  | { answer: boolean };
