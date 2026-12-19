// Player accounts: what the phone and the server say to each other (apps/edge/src/accounts.ts), and the rules
// for the form that both of them check.
import type { AvatarId } from './avatar.ts';

/** Everyone who plays is at least this old (DECISIONS #35). */
export const ACCOUNT_AGE = 13;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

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
  | 'BAD_BIRTHDAY' // not a real date
  | 'TOO_YOUNG'
  | 'WEAK_PASSWORD' // too short, too long, or one everybody guesses first
  | 'WRONG_LOGIN' // email or password; we never say which
  | 'NO_ACCOUNT' // a new password for an email address without an account
  | 'WRONG_CODE'
  | 'CODE_EXPIRED' // too old, used, or too many wrong tries
  | 'TOO_MANY' // asked too often
  | 'SEND_FAILED'
  | 'NOT_SET_UP'
  | 'SIGN_IN' // not signed in (any more)
  | 'SERVER';

/** Only the digits, as 0-9, whatever keyboard they came from (٤٨١, ۴۸۱). */
export const onlyDigits = (text: string): string =>
  text
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0))
    .replace(/\D/g, '');

/** "31/12/2009" or "31122009" (day, month, year) as "2009-12-31"; null when there is no such day. */
export function readBirthday(text: string): string | null {
  const digits = onlyDigits(text);
  if (digits.length !== 8) return null;
  const [day, month, year] = [Number(digits.slice(0, 2)), Number(digits.slice(2, 4)), Number(digits.slice(4))];
  const date = new Date(Date.UTC(year, month - 1, day));
  const real = year >= 1900 && date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return real ? date.toISOString().slice(0, 10) : null;
}

/** Full years on this day; below 0 for a day that is still to come. */
export function ageOn(birthday: string, now: number): number {
  const today = new Date(now).toISOString();
  const years = Number(today.slice(0, 4)) - Number(birthday.slice(0, 4));
  return today.slice(5, 10) < birthday.slice(5) ? years - 1 : years;
}

const COMMON = new Set(
  ('password password1 password123 passw0rd 12345678 123456789 1234567890 87654321 11223344 12341234 qwertyui qwerty123 ' +
    'qwertyuiop 1q2w3e4r 1qaz2wsx iloveyou sunshine princess football baseball superman letmein1 welcome1 admin123 ' +
    'abcd1234 abc12345 asdfghjk asdf1234 hushparty hushparty1').split(' '),
);

/** May this be a password? Long enough, not one everybody guesses first, not the email address itself. */
export function passwordOk(password: string, email: string): boolean {
  const low = password.toLowerCase();
  return (
    password.length >= PASSWORD_MIN &&
    password.length <= PASSWORD_MAX &&
    !COMMON.has(low) &&
    !/^(.)\1*$/u.test(password) &&
    low !== email.trim().toLowerCase()
  );
}
