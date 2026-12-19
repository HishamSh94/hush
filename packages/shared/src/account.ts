// Player accounts: what the phone and the server say to each other (apps/edge/src/accounts.ts).
import type { AvatarId } from './avatar.ts';

/** The signed-in player, as their own phone sees them. Other players never get the email. */
export interface AccountInfo {
  email: string;
  /** Null until they choose one (the join form asks). */
  name: string | null;
  avatar: AvatarId | null;
}

/** GET /auth/me: which ways to sign in are set up, and who is signed in on this phone. */
export interface AccountStatus {
  google: boolean;
  email: boolean;
  me: AccountInfo | null;
}

export type AccountError =
  | 'BAD_EMAIL'
  | 'BAD_NAME'
  | 'WRONG_CODE'
  | 'CODE_EXPIRED' // too old, used, or too many wrong tries
  | 'TOO_MANY' // asked too often
  | 'SEND_FAILED'
  | 'NOT_SET_UP'
  | 'SIGN_IN' // not signed in (any more)
  | 'SERVER';
