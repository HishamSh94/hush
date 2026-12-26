// What the platform gives a game's TV and phone screens (React components in games/<id>/).
import type { PhaseInfo, PlayerInfo } from '@hush/shared';

export interface TvScreenProps<View = unknown> {
  /** The game's shared view (what it passed to ctx.setView). */
  view: View;
  phase: PhaseInfo;
  /** Whole seconds left in the phase (rounded up), or null when there is no countdown. */
  secondsLeft: number | null;
  /** Everyone in the room, by seat, with scores. */
  players: PlayerInfo[];
  /** The leader paused the game (the TV shows a cover): only needed by screens that keep moving by themselves. */
  paused?: boolean;
}

export interface PhoneScreenProps<View = unknown, Private = unknown> extends TvScreenProps<View> {
  /** This phone's player. */
  me: PlayerInfo;
  /** True on the party leader's phone (e.g. to show a "Next" button). */
  isLeader: boolean;
  /** What only this phone sees (ctx.setPrivateView), or null. */
  privateView: Private | null;
  /** Send a move to the game's rules (arrives in onInput). */
  send(input: unknown): void;
}
