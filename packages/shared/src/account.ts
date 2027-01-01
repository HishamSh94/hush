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
  /** Has Hush Pro until this moment (ms); missing = no Pro. */
  proUntil?: number;
}

/** GET /auth/me: which ways to sign in are set up, and who is signed in on this phone. */
export interface AccountStatus {
  google: boolean;
  email: boolean;
  me: AccountInfo | null;
  /** New here with Google, and not asked for a birthday yet: their Google email address. No account until then. */
  newcomer?: string;
}

/** GET /auth/security: how the account is protected. */
export interface AccountSecurity {
  /** False for an account that only uses Google. */
  password: boolean;
  /** A password sign-in also needs a code we email. */
  twoStep: boolean;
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
  | 'GOOGLE_AGAIN' // the birthday came too late after Google: start over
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

/** Words that so many people use that "word + a few numbers" is guessed at once. */
const COMMON_WORDS = new Set(
  ('password passwort parola qwerty qwertyuiop azerty asdfgh asdfghjkl zxcvbn zxcvbnm iloveyou welcome letmein admin administrator ' +
    'login master secret monkey dragon sunshine princess football soccer baseball basketball superman batman pokemon minecraft ' +
    'fortnite liverpool barcelona realmadrid arsenal chelsea ronaldo messi hushparty hush party test tester guest user changeme ' +
    'summer winter spring autumn january february march april june july august september october november december ' +
    'habibi habibti allah mohammad mohammed muhammad ahmad ahmed palestine jordan amman').split(' '),
);
/** Letters people swap for look-alikes: "P@ssw0rd" is still "password". */
const LOOKALIKE: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's', '!': 'i' };

const COMMON = new Set(
  ('password password1 password123 passw0rd 12345678 123456789 1234567890 87654321 11223344 12341234 qwertyui qwerty123 ' +
    'qwertyuiop 1q2w3e4r 1qaz2wsx iloveyou sunshine princess football baseball superman letmein1 welcome1 admin123 ' +
    'abcd1234 abc12345 asdfghjk asdf1234 hushparty hushparty1').split(' '),
);

/** One of the passwords that guessing programs try first? */
function easyToGuess(low: string, email: string): boolean {
  if (COMMON.has(low) || new Set(low).size < 5) return true; // also "aaaaaaaa", "12121212"
  if (/^\d+$/.test(low) && low.length < 12) return true; // a birthday or a phone number
  const ends = /^[^\p{L}]+|[^\p{L}]+$/gu;
  const plain = (text: string) => text.replace(/[013457@$!]/g, (c) => LOOKALIKE[c]!);
  if (COMMON_WORDS.has(low.replace(ends, '')) || COMMON_WORDS.has(plain(low.replace(/[\d\W_]+$/u, '')))) return true;
  // The email address, or its first part with little around it.
  const [address, mine = ''] = [email.trim().toLowerCase(), email.trim().toLowerCase().split('@')[0]];
  return low === address || (mine.length >= 4 && low.includes(mine) && low.length - mine.length < 4);
}

/** May this be a password? Long enough, and not one that is easy to guess. */
export function passwordOk(password: string, email: string): boolean {
  return (
    password.length >= PASSWORD_MIN &&
    password.length <= PASSWORD_MAX &&
    !easyToGuess(password.toLowerCase(), email)
  );
}
