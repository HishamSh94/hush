// Player accounts (owner decisions #35, #36, #37): sign in with an email address and password, or with Google.
// A new account and a new password both need a code we email, so nobody can use somebody else's address.
//   GET  /auth/me                who am I? { google, email, me, newcomer? }
//   POST /auth/create            { name, birthday, email, password, language }   emails a code; answers { ticket }
//   POST /auth/reset             { email, password, language }   a new password: emails a code; answers { ticket }
//   POST /auth/again             { ticket, language }            one more code
//   POST /auth/verify            { ticket, code }                right code: account made or password changed, signed in
//   POST /auth/signin            { email, password, language }   signed in, or { ticket } when the account wants a code too
//   GET  /auth/security          { password, twoStep }           how this account is protected
//   POST /auth/security          { twoStep }                     a code by email at every password sign-in: on or off
//   POST /auth/profile           { name?, avatar? }              my name and character
//   POST /auth/signout           this phone only
//   POST /auth/delete            deletes the account and everything we keep about it
//   GET  /auth/google?back=/j/…  to Google and back (/auth/google/callback)
//   POST /auth/birthday          { birthday }                    new with Google: account made, signed in
//   POST /auth/google/app        { back, language }              the phone app starts a trip: answers { url } for the browser
//   GET  /auth/google/app?code=  the phone app is back with its code: signed in (see "Google, from the phone app")
// Somebody new with Google has no account until we know they are old enough: who they are waits in google_waiting for
// ten minutes, under a ticket in the same short cookie that the trip to Google used.
// The phone holds a random session token in a cookie that page scripts cannot read; the database only keeps
// its fingerprint (SHA-256), so a copy of the database signs nobody in. Passwords are kept as scrypt hashes.
// The ticket ties a code to the phone that asked for it: without it, somebody could ask for an account with your
// address and their password at the same moment, and your code would make it.
import { scrypt, timingSafeEqual } from 'node:crypto';
import {
  ACCOUNT_AGE,
  PASSWORD_MAX,
  ageOn,
  checkPlayerName,
  isAvatarId,
  onlyDigits,
  passwordOk,
  readBirthday,
  type AccountError,
  type AccountInfo,
  type AccountSecurity,
  type AccountStatus,
} from '@hush/shared';
import { backToAppPage } from './backToApp.ts';
import { networkOf, readSmall, watch, type Watched } from './security.ts';

/** The parts of Cloudflare's D1 database we use (the tests run the same SQL on Node's own SQLite). */
export interface AccountDb {
  prepare(sql: string): AccountStatement;
  batch(statements: AccountStatement[]): Promise<unknown>;
}
export interface AccountStatement {
  bind(...values: unknown[]): AccountStatement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<unknown>;
}

export interface AccountDeps {
  db: AccountDb;
  now(): number;
  /** Sends the code; null = email sign-in is not set up (the phone hides it). */
  sendCode: ((email: string, code: string, language: 'en' | 'ar') => Promise<void>) | null;
  /** Emails the owner when something suspicious keeps happening; null = only log it. */
  alert?: ((subject: string, text: string) => Promise<void>) | null;
  /** Null = Google sign-in is not set up (the phone hides it). */
  google: { clientId: string; clientSecret: string; fetch: typeof fetch } | null;
  /** Where the phone pages are, to come back from Google: the same website online, port 5174 at home. */
  pages: string;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const CODE_VALID_MS = 10 * MINUTE;
/** From the browser back to the app: it opens at once. */
export const APP_CODE_MS = MINUTE;
export const CODE_TRIES = 5;
export const CODE_PAUSE_MS = 30_000;
const SESSION_MS = 180 * DAY;
/** A session used after this long is extended again (not on every visit: fewer writes). */
const SESSION_RENEW_MS = 7 * DAY;

/** How often, at most. One home's guests share one internet address, so that limit is generous. */
export const LIMITS = {
  codesPerEmailHour: 5,
  codesPerEmailDay: 10,
  codesPerAddressHour: 40,
  /** Everyone together: a ceiling on the email bill if someone attacks the sign-up page. */
  codesPerDay: 1000,
  checksPerAddressHour: 120,
  signInsPerAddressHour: 120,
  /** Password tries for one account from one internet address, and from everywhere together. */
  triesPerEmailHour: 10,
  triesPerEmailDayEverywhere: 100,
} as const;

// Tables are made by the first request of each server start; "IF NOT EXISTS" makes that harmless.
const TABLES = [
  `CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, google_id TEXT UNIQUE,
    name TEXT, avatar TEXT, created_at INTEGER NOT NULL, seen_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY, account_id TEXT NOT NULL, renewed_at INTEGER NOT NULL, expires_at INTEGER NOT NULL)`,
  'CREATE INDEX IF NOT EXISTS sessions_account ON sessions (account_id)',
  // Apart from the accounts, so that reading an account never brings these along by accident.
  'CREATE TABLE IF NOT EXISTS account_secrets (account_id TEXT PRIMARY KEY, password TEXT, birthday TEXT)',
  // Waiting for the right code. name and birthday: a new account; without them: a new password.
  `CREATE TABLE IF NOT EXISTS requests (
    ticket_hash TEXT PRIMARY KEY, email TEXT NOT NULL, name TEXT, birthday TEXT, password TEXT NOT NULL,
    code_hash TEXT NOT NULL, salt TEXT NOT NULL, tries INTEGER NOT NULL, sent_at INTEGER NOT NULL, expires_at INTEGER NOT NULL)`,
  'CREATE INDEX IF NOT EXISTS requests_email ON requests (email)',
  'DROP TABLE IF EXISTS codes', // the first version (a code and no password)
  // New with Google, still to give their birthday.
  `CREATE TABLE IF NOT EXISTS google_waiting (
    ticket_hash TEXT PRIMARY KEY, google_id TEXT NOT NULL, email TEXT NOT NULL, name TEXT, owns_mailbox INTEGER NOT NULL,
    expires_at INTEGER NOT NULL)`,
  // Back from Google in the browser, on the way to the phone app. app_hash: which app may use the code.
  `CREATE TABLE IF NOT EXISTS google_to_app (
    code_hash TEXT PRIMARY KEY, app_hash TEXT NOT NULL, google_id TEXT NOT NULL, email TEXT NOT NULL, name TEXT,
    owns_mailbox INTEGER NOT NULL, expires_at INTEGER NOT NULL)`,
  // Accounts that want a code by email at every password sign-in.
  'CREATE TABLE IF NOT EXISTS two_step (account_id TEXT PRIMARY KEY)',
  // Hush Pro given by the owner (proGifts.ts). Bought Pro will get a table of its own.
  'CREATE TABLE IF NOT EXISTS pro_gifts (account_id TEXT PRIMARY KEY, until INTEGER NOT NULL, given_at INTEGER NOT NULL)',
  // Players reported by others in their room (playerReports.ts).
  `CREATE TABLE IF NOT EXISTS player_reports (
    id INTEGER PRIMARY KEY, account_id TEXT NOT NULL, name TEXT NOT NULL, reason TEXT NOT NULL,
    reported_at INTEGER NOT NULL, done INTEGER NOT NULL)`,
  'CREATE INDEX IF NOT EXISTS player_reports_account ON player_reports (account_id)',
  'CREATE TABLE IF NOT EXISTS limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, reset_at INTEGER NOT NULL)',
];
const prepared = new WeakMap<AccountDb, Promise<unknown>>();
export function ready(db: AccountDb): Promise<unknown> {
  let making = prepared.get(db);
  if (!making) {
    making = db.batch(TABLES.map((sql) => db.prepare(sql)));
    prepared.set(db, making);
    making.catch(() => prepared.delete(db)); // try again on the next request
  }
  return making;
}

/** Removes what has expired: unfinished sign-ups, old sign-ins and try-counts. Runs every hour (wrangler.jsonc), as the privacy policy promises. */
export async function cleanUpAccounts(db: AccountDb, now: number): Promise<void> {
  await ready(db);
  await db.batch([
    db.prepare('DELETE FROM requests WHERE expires_at <= ?1').bind(now),
    db.prepare('DELETE FROM google_waiting WHERE expires_at <= ?1').bind(now),
    db.prepare('DELETE FROM google_to_app WHERE expires_at <= ?1').bind(now),
    db.prepare('DELETE FROM sessions WHERE expires_at <= ?1').bind(now),
    db.prepare('DELETE FROM limits WHERE reset_at <= ?1').bind(now),
    db.prepare('DELETE FROM pro_gifts WHERE until <= ?1').bind(now - 90 * DAY), // ended long ago (KEEP_ENDED_MS)
    db.prepare('DELETE FROM player_reports WHERE reported_at <= ?1').bind(now - 90 * DAY), // the privacy page says 90 days
  ]);
}

// ---------- Small helpers ----------

async function sha256(text: string): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const randomToken = () => base64url(crypto.getRandomValues(new Uint8Array(32)));

/** Six digits, every code equally likely. */
function randomCode(): string {
  const limit = 4_294_000_000; // the largest multiple of a million that fits in 32 bits
  for (;;) {
    const n = crypto.getRandomValues(new Uint32Array(1))[0]!;
    if (n < limit) return String(n % 1_000_000).padStart(6, '0');
  }
}

/** The address in one standard form, or null when it can't be an email address. */
export function cleanEmail(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const email = input.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@<>"(),:;[\]\\]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(email) ? email : null;
}

function readCookie(request: Request, name: string): string | null {
  for (const part of (request.headers.get('Cookie') ?? '').split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key === name) return value.join('=');
  }
  return null;
}

const secure = (url: URL) => url.protocol === 'https:';
/** "__Host-": the browser only accepts the cookie over https, from this exact website. */
const sessionCookieName = (url: URL) => (secure(url) ? '__Host-hush' : 'hush');
const googleCookieName = (url: URL) => (secure(url) ? '__Host-hush-google' : 'hush-google');
const appCookieName = (url: URL) => (secure(url) ? '__Host-hush-app' : 'hush-app');
const cookie = (url: URL, name: string, value: string, seconds: number) =>
  `${name}=${value}; Path=/; Max-Age=${seconds}; HttpOnly; SameSite=Lax${secure(url) ? '; Secure' : ''}`;

class Refused extends Error {
  readonly reason: AccountError;
  constructor(reason: AccountError) {
    super(reason);
    this.reason = reason;
  }
}
const STATUS: Partial<Record<AccountError, number>> = { SIGN_IN: 401, WRONG_LOGIN: 401, TOO_MANY: 429, SEND_FAILED: 502, NOT_SET_UP: 503 };

// ---------- Passwords ----------

// 16 MB and five rounds: one of the settings OWASP recommends, and it fits a Worker's memory.
const SCRYPT = { N: 2 ** 14, r: 8, p: 5 } as const;
const stretch = (password: string, salt: Uint8Array, cost: { N: number; r: number; p: number }) =>
  new Promise<Uint8Array>((resolve, reject) =>
    // NFKC: the same letters typed on two keyboards can be stored in two ways.
    scrypt(password.normalize('NFKC'), salt, 32, cost, (error, key) => (error ? reject(error) : resolve(key))),
  );
const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromBase64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

/** "scrypt$16384$8$5$salt$hash": the settings travel along, so they can be raised later. */
async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await stretch(password, salt, SCRYPT);
  return ['scrypt', SCRYPT.N, SCRYPT.r, SCRYPT.p, toBase64(salt), toBase64(key)].join('$');
}

async function samePassword(password: string, stored: string | null): Promise<boolean> {
  // No such account, or one without a password: work just as long, so the waiting time gives nothing away.
  const [, N, r, p, salt, hash] = (stored ?? `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${'A'.repeat(22)}==$`).split('$');
  const key = await stretch(password, fromBase64(salt!), { N: Number(N), r: Number(r), p: Number(p) });
  const wanted = fromBase64(hash ?? '');
  return stored !== null && wanted.length === key.length && timingSafeEqual(key, wanted);
}

/** Counts one more use of `key`; says how many there are in this period. */
async function countUse(deps: Pick<AccountDeps, 'db' | 'now'>, key: string, periodMs: number): Promise<number> {
  const now = deps.now();
  const row = await deps.db
    .prepare(
      `INSERT INTO limits (key, count, reset_at) VALUES (?1, 1, ?2)
       ON CONFLICT (key) DO UPDATE SET
         count = CASE WHEN reset_at <= ?3 THEN 1 ELSE count + 1 END,
         reset_at = CASE WHEN reset_at <= ?3 THEN ?2 ELSE reset_at END
       RETURNING count`,
    )
    .bind(key, now + periodMs, now)
    .first<{ count: number }>();
  return row?.count ?? 1;
}

/** Counts one more use of `key`; refuses when it is over `max` in this period. */
async function limit(deps: AccountDeps, key: string, max: number, periodMs: number) {
  if ((await countUse(deps, key, periodMs)) > max) throw new Refused('TOO_MANY');
}

/** Something suspicious: logged, and emailed to the owner when it keeps happening (security.ts). */
export async function report(deps: Pick<AccountDeps, 'db' | 'now' | 'alert'>, what: Watched, who = ''): Promise<void> {
  await watch(
    {
      count: async (key, periodMs) => {
        await ready(deps.db);
        return countUse(deps, key, periodMs);
      },
      alert: deps.alert ?? null,
    },
    what,
    who,
  );
}

/** Internet addresses are only kept as a fingerprint, and only until the limit resets. */
const addressKey = async (request: Request) =>
  (await sha256(`address ${networkOf(request.headers.get('CF-Connecting-IP') ?? 'local')}`)).slice(0, 32);

// ---------- Sessions ----------

interface AccountRow {
  id: string;
  email: string;
  google_id: string | null;
  name: string | null;
  avatar: string | null;
  /** Hush Pro ends then (it may be over); null = never had it. */
  pro_until: number | null;
}

interface Session {
  account: AccountRow;
  token: string;
  tokenHash: string;
  renew: boolean;
}

async function findSession(request: Request, deps: AccountDeps): Promise<Session | null> {
  const token = readCookie(request, sessionCookieName(new URL(request.url)));
  if (!token || token.length > 100) return null;
  await ready(deps.db);
  const tokenHash = await sha256(token);
  const row = await deps.db
    .prepare(
      `SELECT a.id, a.email, a.google_id, a.name, a.avatar, s.renewed_at,
         (SELECT until FROM pro_gifts WHERE account_id = a.id) AS pro_until FROM sessions s JOIN accounts a ON a.id = s.account_id
       WHERE s.token_hash = ?1 AND s.expires_at > ?2`,
    )
    .bind(tokenHash, deps.now())
    .first<AccountRow & { renewed_at: number }>();
  return row ? { account: row, token, tokenHash, renew: deps.now() - row.renewed_at > SESSION_RENEW_MS } : null;
}

/** For the rooms: may this phone join when accounts are required? */
export async function isSignedIn(request: Request, deps: AccountDeps): Promise<boolean> {
  return (await findSession(request, deps)) !== null;
}

/** For the rooms: who is this phone? Null = not signed in. `proUntil`: when their Hush Pro ends, 0 = they have none. */
export async function playerOf(request: Request, deps: AccountDeps): Promise<{ id: string; proUntil: number } | null> {
  const session = await findSession(request, deps);
  return session && { id: session.account.id, proUntil: proUntil(session.account, deps.now()) ?? 0 };
}

/** The fingerprint of an email address, to name the owner's account in wrangler.jsonc without writing the address there. */
export const emailFingerprint = (email: string) => sha256(`owner ${email.toLowerCase()}`);

/** May this browser see the owner's dashboard? The address is proven: an account needs the emailed code or Google. */
export async function ownerCheck(request: Request, deps: AccountDeps, owners: string): Promise<'ok' | 'SIGN_IN' | 'NOT_OWNER'> {
  const session = await findSession(request, deps);
  if (!session) return 'SIGN_IN';
  return owners.split(' ').includes(await emailFingerprint(session.account.email)) ? 'ok' : 'NOT_OWNER';
}

/** For the dashboard: how many accounts there are, and how many are new since `from`. */
export async function countAccounts(db: AccountDb, from: number): Promise<{ total: number; fresh: number }> {
  await ready(db);
  const row = await db.prepare('SELECT COUNT(*) AS total, COUNT(CASE WHEN created_at >= ?1 THEN 1 END) AS fresh FROM accounts').bind(from).first<{ total: number; fresh: number }>();
  return { total: row?.total ?? 0, fresh: row?.fresh ?? 0 };
}

/** Signs the phone in: returns the cookie. */
async function startSession(url: URL, deps: AccountDeps, accountId: string): Promise<string> {
  const now = deps.now();
  const token = randomToken();
  await deps.db.batch([
    deps.db.prepare('DELETE FROM sessions WHERE expires_at <= ?1').bind(now),
    deps.db
      .prepare('INSERT INTO sessions (token_hash, account_id, renewed_at, expires_at) VALUES (?1, ?2, ?3, ?4)')
      .bind(await sha256(token), accountId, now, now + SESSION_MS),
    deps.db.prepare('UPDATE accounts SET seen_at = ?1 WHERE id = ?2').bind(now, accountId),
  ]);
  return cookie(url, sessionCookieName(url), token, SESSION_MS / 1000);
}

const proUntil = (a: AccountRow, now: number) => (a.pro_until && a.pro_until > now ? a.pro_until : undefined);
const info = (a: AccountRow, now: number): AccountInfo => {
  const pro = proUntil(a, now);
  return { email: a.email, name: a.name, avatar: isAvatarId(a.avatar) ? a.avatar : null, ...(pro ? { proUntil: pro } : {}) };
};

/** The name if it may be used in a room, else null (the player then types one when joining). */
const usableName = (name: unknown): string | null => {
  if (typeof name !== 'string') return null;
  const checked = checkPlayerName(name.slice(0, 200));
  return checked.ok ? checked.name : null;
};

const ACCOUNT_COLUMNS = 'id, email, google_id, name, avatar, (SELECT until FROM pro_gifts WHERE account_id = accounts.id) AS pro_until';

/** The account with this (proven) email address, made now if it is new. */
async function accountForEmail(deps: AccountDeps, email: string, name: string | null): Promise<AccountRow> {
  const row = await deps.db
    .prepare(
      `INSERT INTO accounts (id, email, name, created_at, seen_at) VALUES (?1, ?2, ?3, ?4, ?4)
       ON CONFLICT (email) DO UPDATE SET name = COALESCE(accounts.name, excluded.name)
       RETURNING ${ACCOUNT_COLUMNS}`,
    )
    .bind(crypto.randomUUID(), email, name, deps.now())
    .first<AccountRow>();
  return row!;
}

// ---------- The requests ----------

export async function handleAccounts(request: Request, deps: AccountDeps): Promise<Response> {
  const url = new URL(request.url);
  const part = url.pathname.slice('/auth/'.length);
  const cookies: string[] = [];
  const answer = (body: unknown, status = 200) => {
    const response = Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
    for (const c of cookies) response.headers.append('Set-Cookie', c);
    return response;
  };
  try {
    await ready(deps.db);
    if (request.method === 'GET') {
      if (part === 'me') {
        const session = await findSession(request, deps);
        if (session?.renew) {
          const now = deps.now();
          await deps.db
            .prepare('UPDATE sessions SET renewed_at = ?1, expires_at = ?2 WHERE token_hash = ?3')
            .bind(now, now + SESSION_MS, session.tokenHash)
            .run();
          cookies.push(cookie(url, sessionCookieName(url), session.token, SESSION_MS / 1000));
        }
        const newcomer = session ? null : await findNewcomer(request, url, deps);
        const status: AccountStatus = {
          google: deps.google !== null,
          email: deps.sendCode !== null,
          me: session ? info(session.account, deps.now()) : null,
          ...(newcomer ? { newcomer: newcomer.email } : {}),
        };
        return answer(status);
      }
      if (part === 'security') {
        const session = await findSession(request, deps);
        if (!session) throw new Refused('SIGN_IN');
        return answer(await securityOf(deps, session.account.id));
      }
      if (part === 'google') return await toGoogle(url, deps);
      if (part === 'google/callback') return await fromGoogle(request, url, deps);
      if (part === 'google/app') return await finishInApp(request, url, deps);
      return answer({ error: 'NOT_FOUND' }, 404);
    }
    if (request.method !== 'POST') return answer({ error: 'NOT_FOUND' }, 404);
    // Browsers always say where a POST comes from (the worker already checked that it is one of our pages).
    if (!request.headers.get('Origin')) return answer({ error: 'NOT_FOUND' }, 403);

    const sent = await readSmall(request, MAX_FORM_BYTES);
    if (sent === null) return answer({ error: 'SERVER' }, 413);
    let body: Record<string, unknown> = {};
    try {
      const parsed: unknown = JSON.parse(sent);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) body = parsed as Record<string, unknown>;
    } catch {
      /* empty */
    }

    if (part === 'create' || part === 'reset') return answer({ ticket: await askForCode(request, deps, body, part === 'create') });
    if (part === 'google/app') {
      const started = await startInApp(url, deps, body);
      cookies.push(started.cookie);
      return answer({ url: started.google });
    }
    if (part === 'again') {
      await sendAgain(request, deps, body);
      return answer({ ok: true });
    }
    if (part === 'verify' || part === 'signin') {
      const account = part === 'verify' ? await checkCode(request, deps, body) : await checkPassword(request, deps, body);
      // Right password, and this account wants a code as well: not signed in yet.
      if (part === 'signin' && (await securityOf(deps, account.id)).twoStep) {
        return answer({ ticket: await emailCode(request, deps, { email: account.email, language: languageOf(body) }) });
      }
      cookies.push(await startSession(url, deps, account.id));
      return answer({ me: info(account, deps.now()) });
    }
    if (part === 'birthday') {
      const forget = cookie(url, googleCookieName(url), '', 0);
      try {
        const account = await finishGoogle(request, url, deps, body);
        cookies.push(forget, await startSession(url, deps, account.id));
        return answer({ me: info(account, deps.now()) });
      } catch (error) {
        // A date that can't be right may be corrected; anything else ends here.
        if (error instanceof Refused && error.reason !== 'BAD_BIRTHDAY') cookies.push(forget);
        throw error;
      }
    }

    const session = await findSession(request, deps);
    if (part === 'signout') {
      if (session) await deps.db.prepare('DELETE FROM sessions WHERE token_hash = ?1').bind(session.tokenHash).run();
      cookies.push(cookie(url, sessionCookieName(url), '', 0));
      // "Back" at the birthday question: forget who Google said they are.
      if (await dropNewcomer(request, url, deps)) cookies.push(cookie(url, googleCookieName(url), '', 0));
      return answer({ ok: true });
    }
    if (!session) throw new Refused('SIGN_IN');
    const { account } = session;
    if (part === 'profile') {
      const name = body.name === undefined ? account.name : usableName(body.name);
      if (body.name !== undefined && name === null) throw new Refused('BAD_NAME');
      const avatar = isAvatarId(body.avatar) ? body.avatar : account.avatar;
      await deps.db.prepare('UPDATE accounts SET name = ?1, avatar = ?2 WHERE id = ?3').bind(name, avatar, account.id).run();
      return answer({ me: info({ ...account, name, avatar }, deps.now()) });
    }
    if (part === 'security') {
      const now = await securityOf(deps, account.id);
      if (typeof body.twoStep === 'boolean' && body.twoStep !== now.twoStep) {
        if (body.twoStep && (!now.password || !deps.sendCode)) throw new Refused('NOT_SET_UP');
        await deps.db
          .prepare(body.twoStep ? 'INSERT OR IGNORE INTO two_step (account_id) VALUES (?1)' : 'DELETE FROM two_step WHERE account_id = ?1')
          .bind(account.id)
          .run();
        await report(deps, 'two-step sign-in changed', account.id.slice(0, 8));
      }
      return answer(await securityOf(deps, account.id));
    }
    if (part === 'delete') {
      await deps.db.batch([
        deps.db.prepare('DELETE FROM two_step WHERE account_id = ?1').bind(account.id),
        deps.db.prepare('DELETE FROM pro_gifts WHERE account_id = ?1').bind(account.id),
        deps.db.prepare('DELETE FROM player_reports WHERE account_id = ?1').bind(account.id),
        deps.db.prepare('DELETE FROM sessions WHERE account_id = ?1').bind(account.id),
        deps.db.prepare('DELETE FROM requests WHERE email = ?1').bind(account.email),
        deps.db.prepare('DELETE FROM account_secrets WHERE account_id = ?1').bind(account.id),
        deps.db.prepare('DELETE FROM accounts WHERE id = ?1').bind(account.id),
      ]);
      await report(deps, 'account deleted', account.id.slice(0, 8));
      cookies.push(cookie(url, sessionCookieName(url), '', 0));
      return answer({ ok: true });
    }
    return answer({ error: 'NOT_FOUND' }, 404);
  } catch (error) {
    if (error instanceof Refused) return answer({ error: error.reason }, STATUS[error.reason] ?? 400);
    console.error('[accounts]', part, error instanceof Error ? error.message : 'failed');
    await report(deps, 'server error');
    return answer({ error: 'SERVER' }, 500);
  }
}

/** The longest form is far shorter than this. */
const MAX_FORM_BYTES = 8_000;

/** Has this account a password, and does it want a code as well? */
async function securityOf(deps: AccountDeps, accountId: string): Promise<AccountSecurity> {
  const row = await deps.db
    .prepare(
      `SELECT (SELECT password FROM account_secrets WHERE account_id = ?1) IS NOT NULL AS password,
              EXISTS (SELECT 1 FROM two_step WHERE account_id = ?1) AS two_step`,
    )
    .bind(accountId)
    .first<{ password: number; two_step: number }>();
  return { password: Boolean(row?.password), twoStep: Boolean(row?.two_step) };
}

type Body = Record<string, unknown>;
const textOf = (value: unknown) => (typeof value === 'string' ? value : '');
const languageOf = (body: Body) => (body.language === 'ar' ? 'ar' : 'en');

/** Before every email: how often may this address, this phone's network, and everyone together, get one? */
async function mayEmail(request: Request, deps: AccountDeps, email: string) {
  const last = await deps.db
    .prepare('SELECT MAX(sent_at) AS sent_at FROM requests WHERE email = ?1')
    .bind(email)
    .first<{ sent_at: number | null }>();
  if (last?.sent_at && deps.now() - last.sent_at < CODE_PAUSE_MS) throw new Refused('TOO_MANY');
  const emailKey = await sha256(`email ${email}`);
  await limit(deps, `address:${await addressKey(request)}`, LIMITS.codesPerAddressHour, HOUR);
  await limit(deps, `hour:${emailKey}`, LIMITS.codesPerEmailHour, HOUR);
  await limit(deps, `day:${emailKey}`, LIMITS.codesPerEmailDay, DAY);
  await limit(deps, 'all', LIMITS.codesPerDay, DAY);
}

async function newCode() {
  const [code, salt] = [randomCode(), randomToken()];
  return { code, salt, hash: await sha256(`${salt} ${code}`) };
}

/** In `requests.password`: this code changes nothing, it only finishes a sign-in. */
const SIGN_IN_ONLY = '';

/** The birthday in the form, if they are old enough for an account. */
function oldEnough(deps: AccountDeps, body: Body): string {
  const birthday = readBirthday(textOf(body.birthday));
  const age = birthday ? ageOn(birthday, deps.now()) : -1;
  if (!birthday || age < 0) throw new Refused('BAD_BIRTHDAY');
  if (age < ACCOUNT_AGE) throw new Refused('TOO_YOUNG'); // and we keep nothing about them
  return birthday;
}

/** A new account (the whole form) or a new password (email and password). Nothing is made or changed before the code. */
async function askForCode(request: Request, deps: AccountDeps, body: Body, create: boolean): Promise<string> {
  if (!deps.sendCode) throw new Refused('NOT_SET_UP');
  const name = create ? usableName(body.name) : null;
  if (create && !name) throw new Refused('BAD_NAME');
  const birthday = create ? oldEnough(deps, body) : null;
  const email = cleanEmail(body.email);
  if (!email) throw new Refused('BAD_EMAIL');
  const password = textOf(body.password);
  if (!passwordOk(password, email)) throw new Refused('WEAK_PASSWORD');
  return emailCode(request, deps, { email, name, birthday, password, language: languageOf(body) });
}

interface CodeWanted {
  email: string;
  name?: string | null;
  birthday?: string | null;
  /** The password the code will set; none when the code only finishes a sign-in. */
  password?: string;
  language: 'en' | 'ar';
}

/** Emails a code and remembers what it is for. Gives the ticket that has to come back with the code. */
async function emailCode(request: Request, deps: AccountDeps, wanted: CodeWanted): Promise<string> {
  if (!deps.sendCode) throw new Refused('NOT_SET_UP');
  const { email, name = null, birthday = null, password, language } = wanted;
  await mayEmail(request, deps, email);

  const now = deps.now();
  const { code, salt, hash } = await newCode();
  const ticket = randomToken();
  const ticketHash = await sha256(ticket);
  await deps.db.batch([
    deps.db.prepare('DELETE FROM requests WHERE expires_at <= ?1').bind(now),
    deps.db.prepare('DELETE FROM limits WHERE reset_at <= ?1').bind(now),
    deps.db
      .prepare(
        `INSERT INTO requests (ticket_hash, email, name, birthday, password, code_hash, salt, tries, sent_at, expires_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 0, ?8, ?9)`,
      )
      .bind(ticketHash, email, name, birthday, password === undefined ? SIGN_IN_ONLY : await hashPassword(password), hash, salt, now, now + CODE_VALID_MS),
  ]);
  try {
    await deps.sendCode(email, code, language);
  } catch (error) {
    console.error('[accounts] could not send a code:', error instanceof Error ? error.message : 'failed');
    await deps.db.prepare('DELETE FROM requests WHERE ticket_hash = ?1').bind(ticketHash).run(); // they may try again at once
    await report(deps, 'email could not be sent');
    throw new Refused('SEND_FAILED');
  }
  return ticket;
}

/** One more code for the same request; the old one stops working. */
async function sendAgain(request: Request, deps: AccountDeps, body: Body) {
  if (!deps.sendCode) throw new Refused('NOT_SET_UP');
  const ticketHash = await sha256(textOf(body.ticket));
  const row = await deps.db
    .prepare('SELECT email FROM requests WHERE ticket_hash = ?1 AND expires_at > ?2')
    .bind(ticketHash, deps.now())
    .first<{ email: string }>();
  if (!row) throw new Refused('CODE_EXPIRED');
  await mayEmail(request, deps, row.email);
  const { code, salt, hash } = await newCode();
  try {
    await deps.sendCode(row.email, code, languageOf(body));
  } catch (error) {
    console.error('[accounts] could not send a code:', error instanceof Error ? error.message : 'failed');
    throw new Refused('SEND_FAILED');
  }
  const now = deps.now();
  await deps.db
    .prepare('UPDATE requests SET code_hash = ?1, salt = ?2, tries = 0, sent_at = ?3, expires_at = ?4 WHERE ticket_hash = ?5')
    .bind(hash, salt, now, now + CODE_VALID_MS, ticketHash)
    .run();
}

async function checkCode(request: Request, deps: AccountDeps, body: Body): Promise<AccountRow> {
  const ticketHash = await sha256(textOf(body.ticket));
  const code = onlyDigits(textOf(body.code));
  if (code.length !== 6) throw new Refused('WRONG_CODE');
  await limit(deps, `check:${await addressKey(request)}`, LIMITS.checksPerAddressHour, HOUR);
  // Every look at the code uses up a try, in one step: many guesses at once don't get extra ones.
  const row = await deps.db
    .prepare('UPDATE requests SET tries = tries + 1 WHERE ticket_hash = ?1 AND expires_at > ?2 AND tries < ?3 RETURNING code_hash, salt')
    .bind(ticketHash, deps.now(), CODE_TRIES)
    .first<{ code_hash: string; salt: string }>();
  if (!row) throw new Refused('CODE_EXPIRED');
  if ((await sha256(`${row.salt} ${code}`)) !== row.code_hash) {
    await report(deps, 'wrong code');
    throw new Refused('WRONG_CODE');
  }
  // Works once: whoever deletes it signs in.
  const asked = await deps.db
    .prepare('DELETE FROM requests WHERE ticket_hash = ?1 AND code_hash = ?2 RETURNING email, name, birthday, password')
    .bind(ticketHash, row.code_hash)
    .first<{ email: string; name: string | null; birthday: string | null; password: string }>();
  if (!asked) throw new Refused('CODE_EXPIRED');

  if (asked.password === SIGN_IN_ONLY) {
    const known = await deps.db.prepare(`SELECT ${ACCOUNT_COLUMNS} FROM accounts WHERE email = ?1`).bind(asked.email).first<AccountRow>();
    if (!known) throw new Refused('CODE_EXPIRED'); // deleted meanwhile
    return known;
  }

  // "Create account" with an address that has one already: it is their mailbox, so it simply becomes the new password.
  const account = asked.birthday
    ? await accountForEmail(deps, asked.email, asked.name)
    : await deps.db.prepare(`SELECT ${ACCOUNT_COLUMNS} FROM accounts WHERE email = ?1`).bind(asked.email).first<AccountRow>();
  if (!account) throw new Refused('NO_ACCOUNT');
  await deps.db.batch([
    deps.db
      .prepare(
        `INSERT INTO account_secrets (account_id, password, birthday) VALUES (?1, ?2, ?3)
         ON CONFLICT (account_id) DO UPDATE SET password = excluded.password, birthday = COALESCE(account_secrets.birthday, excluded.birthday)`,
      )
      .bind(account.id, asked.password, asked.birthday),
    // A new password signs every other phone out.
    deps.db.prepare('DELETE FROM sessions WHERE account_id = ?1').bind(account.id),
    // …and makes every other code for this address worthless.
    deps.db.prepare('DELETE FROM requests WHERE email = ?1').bind(asked.email),
  ]);
  await report(deps, 'password changed', account.id.slice(0, 8));
  return account;
}

async function checkPassword(request: Request, deps: AccountDeps, body: Body): Promise<AccountRow> {
  const email = cleanEmail(body.email);
  if (!email) throw new Refused('BAD_EMAIL');
  const password = textOf(body.password);
  const [emailKey, from] = [await sha256(`email ${email}`), await addressKey(request)];
  await limit(deps, `signin:${from}`, LIMITS.signInsPerAddressHour, HOUR);
  const here = `tries:${emailKey}:${from}`;
  try {
    await limit(deps, here, LIMITS.triesPerEmailHour, HOUR);
    await limit(deps, `tries:${emailKey}`, LIMITS.triesPerEmailDayEverywhere, DAY);
  } catch (error) {
    await report(deps, 'account locked after too many wrong passwords', emailKey.slice(0, 8));
    throw error;
  }
  const row = await deps.db
    .prepare(
      `SELECT a.id, a.email, a.google_id, a.name, a.avatar, s.password,
         (SELECT until FROM pro_gifts WHERE account_id = a.id) AS pro_until FROM accounts a
       LEFT JOIN account_secrets s ON s.account_id = a.id WHERE a.email = ?1`,
    )
    .bind(email)
    .first<AccountRow & { password: string | null }>();
  const right = password.length <= PASSWORD_MAX && (await samePassword(password, row?.password ?? null));
  if (!row || !right) {
    await report(deps, 'wrong password', emailKey.slice(0, 8));
    throw new Refused('WRONG_LOGIN');
  }
  await deps.db.prepare('DELETE FROM limits WHERE key = ?1').bind(here).run(); // only wrong tries add up
  return row;
}

// ---------- Google ----------

/** Only pages of this website: "/j/ABCD", never "//other.site" or a full address. */
const safeBack = (back: string | null) => (back && /^\/(?!\/)[A-Za-z0-9/_-]{0,60}$/.test(back) ? back : '/join');

const redirect = (to: string, setCookies: string[]) => {
  const headers = new Headers({ Location: to, 'Cache-Control': 'no-store' });
  for (const c of setCookies) headers.append('Set-Cookie', c);
  return new Response(null, { status: 302, headers });
};

async function toGoogle(url: URL, deps: AccountDeps): Promise<Response> {
  if (!deps.google) throw new Refused('NOT_SET_UP');
  const app = url.searchParams.get('app');
  if (app !== null && !/^[0-9a-f]{64}$/.test(app)) throw new Refused('NOT_SET_UP');
  const [state, verifier] = [randomToken(), randomToken()];
  const challenge = base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  const google = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  google.search = new URLSearchParams({
    client_id: deps.google.clientId,
    redirect_uri: `${url.origin}/auth/google/callback`,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    prompt: 'select_account', // phones are shared: always let the player choose
  }).toString();
  const memory = [state, verifier, encodeURIComponent(safeBack(url.searchParams.get('back'))), ...(app ? [app, languageOf({ language: url.searchParams.get('language') })] : [])].join('.');
  return redirect(google.toString(), [cookie(url, googleCookieName(url), memory, 600)]);
}

async function fromGoogle(request: Request, url: URL, deps: AccountDeps): Promise<Response> {
  const [state, verifier, back, app, language] = (readCookie(request, googleCookieName(url)) ?? '').split('.');
  let path = '/join';
  try {
    path = safeBack(decodeURIComponent(back ?? ''));
  } catch {
    /* not ours */
  }
  const forget = cookie(url, googleCookieName(url), '', 0);
  // From the phone app: nobody is signed in here in the browser. The app says what happened.
  const toApp = (code: string | null) =>
    new Response(backToAppPage(code, languageOf({ language })), {
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Set-Cookie': forget },
    });
  const failed = (why: 'failed' | 'email') => (app ? toApp(null) : redirect(`${deps.pages}${path}?signin=${why}`, [forget]));
  const code = url.searchParams.get('code');
  // No code: the player pressed "Cancel" at Google. A different state: this is not the trip we started.
  if (!deps.google || !code || !state || !verifier || url.searchParams.get('state') !== state) return failed('failed');
  try {
    const response = await deps.google.fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: deps.google.clientId,
        client_secret: deps.google.clientSecret,
        redirect_uri: `${url.origin}/auth/google/callback`,
        grant_type: 'authorization_code',
        code_verifier: verifier,
      }).toString(),
    });
    if (!response.ok) throw new Error(`Google answered ${response.status}`);
    const { id_token } = (await response.json()) as { id_token?: string };
    const who = readIdToken(id_token ?? '', deps.google.clientId, deps.now());
    if (app) return toApp(await codeForApp(deps, who, app));
    const found = await accountForGoogle(deps, who);
    if (found === 'taken') return failed('email');
    // Somebody new: the page they come back to asks for their birthday first (GET /auth/me tells it to).
    if (found === 'new') return redirect(`${deps.pages}${path}`, [await waitForBirthday(url, deps, who)]);
    return redirect(`${deps.pages}${path}`, [forget, await startSession(url, deps, found.id)]);
  } catch (error) {
    console.error('[accounts] Google sign-in failed:', error instanceof Error ? error.message : 'failed');
    return failed('failed');
  }
}

// ---------- Google, from the phone app ----------
// Google refuses its sign-in inside an app, so the app sends the player to the phone's browser and gets them back:
//   1. The app's page asks for the trip. It gets a secret in a cookie that even its own scripts can't read, and a link
//      that carries only the secret's fingerprint.
//   2. The browser goes to Google with that link. Back here, it is not signed in: it gets a code, for our app only
//      (backToApp.ts), that works once and for one minute.
//   3. The app opens /auth/google/app with the code. Only the app that holds the secret is signed in.
// So somebody who catches the code can do nothing with it. And somebody who sends you their own link or code gets
// nothing either: your app has another secret than theirs, or none.

async function startInApp(url: URL, deps: AccountDeps, body: Body): Promise<{ cookie: string; google: string }> {
  if (!deps.google) throw new Refused('NOT_SET_UP');
  const secret = randomToken();
  const back = safeBack(typeof body.back === 'string' ? body.back : null);
  const google = new URL('/auth/google', url.origin);
  google.search = new URLSearchParams({ app: await sha256(secret), language: languageOf(body) }).toString();
  return { google: google.toString(), cookie: cookie(url, appCookieName(url), `${secret}.${encodeURIComponent(back)}`, CODE_VALID_MS / 1000) };
}

async function codeForApp(deps: AccountDeps, who: GoogleUser, app: string): Promise<string> {
  const code = randomToken();
  await deps.db
    .prepare('INSERT INTO google_to_app (code_hash, app_hash, google_id, email, name, owns_mailbox, expires_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)')
    .bind(await sha256(code), app, who.id, who.email, who.name, who.ownsMailbox ? 1 : 0, deps.now() + APP_CODE_MS)
    .run();
  return code;
}

async function finishInApp(request: Request, url: URL, deps: AccountDeps): Promise<Response> {
  const [secret, kept] = (readCookie(request, appCookieName(url)) ?? '').split('.');
  // No trip under way in this app (an old link, or somebody else's): nothing happens.
  if (!secret) return redirect(`${deps.pages}/join`, []);
  let path = '/join';
  try {
    path = safeBack(decodeURIComponent(kept ?? ''));
  } catch {
    /* not ours */
  }
  const forget = cookie(url, appCookieName(url), '', 0);
  const back = (why: 'failed' | 'email' | null, ...more: string[]) => redirect(`${deps.pages}${path}${why ? `?signin=${why}` : ''}`, [forget, ...more]);
  const code = url.searchParams.get('code');
  if (!deps.google || !code) return back('failed');
  // Read and removed in one go: the same code can't be used twice, not even at the same moment.
  const row = await deps.db
    .prepare('DELETE FROM google_to_app WHERE code_hash = ?1 RETURNING app_hash, google_id, email, name, owns_mailbox, expires_at')
    .bind(await sha256(code))
    .first<{ app_hash: string; google_id: string; email: string; name: string | null; owns_mailbox: number; expires_at: number }>();
  if (!row || row.expires_at <= deps.now() || row.app_hash !== (await sha256(secret))) return back('failed');
  const who: GoogleUser = { id: row.google_id, email: row.email, name: row.name, ownsMailbox: row.owns_mailbox === 1 };
  const found = await accountForGoogle(deps, who);
  if (found === 'taken') return back('email');
  if (found === 'new') return back(null, await waitForBirthday(url, deps, who));
  return back(null, await startSession(url, deps, found.id));
}

interface GoogleUser {
  id: string;
  email: string;
  name: string | null;
  /** Google itself runs this mailbox, so its word about who owns the address is enough. */
  ownsMailbox: boolean;
}

/** Reads Google's answer. It comes straight from Google over https, so its signature needs no extra check. */
function readIdToken(token: string, clientId: string, now: number): GoogleUser {
  const payload = token.split('.')[1] ?? '';
  const bytes = Uint8Array.from(atob(payload.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const claims = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
  const email = cleanEmail(claims.email);
  const issuer = claims.iss === 'https://accounts.google.com' || claims.iss === 'accounts.google.com';
  if (!issuer || claims.aud !== clientId || typeof claims.exp !== 'number' || claims.exp * 1000 < now - MINUTE) {
    throw new Error('not for us');
  }
  if (typeof claims.sub !== 'string' || !claims.sub || !email || claims.email_verified !== true) {
    throw new Error('no confirmed email');
  }
  return {
    id: claims.sub,
    email,
    name: usableName(claims.given_name) ?? usableName(claims.name),
    ownsMailbox: email.endsWith('@gmail.com') || typeof claims.hd === 'string',
  };
}

/**
 * Known Google user: their account; or the account that already has this email address.
 * 'new': there is none yet. 'taken': the address has an account but Google doesn't run that mailbox, so the
 * password must prove it first.
 */
async function accountForGoogle(deps: AccountDeps, who: GoogleUser): Promise<AccountRow | 'new' | 'taken'> {
  const known = await googleAccount(deps, who.id);
  if (known) return known;
  const same = await deps.db
    .prepare(`SELECT ${ACCOUNT_COLUMNS} FROM accounts WHERE email = ?1`)
    .bind(who.email)
    .first<AccountRow>();
  if (!same) return 'new';
  if (!who.ownsMailbox || same.google_id) return 'taken';
  await linkGoogle(deps, same.id, who.id).run();
  return (await googleAccount(deps, who.id)) ?? 'taken';
}

const googleAccount = (deps: AccountDeps, googleId: string) =>
  deps.db.prepare(`SELECT ${ACCOUNT_COLUMNS} FROM accounts WHERE google_id = ?1`).bind(googleId).first<AccountRow>();
const linkGoogle = (deps: AccountDeps, accountId: string, googleId: string) =>
  deps.db.prepare('UPDATE accounts SET google_id = ?1 WHERE id = ?2 AND google_id IS NULL').bind(googleId, accountId);

/** Remembers for ten minutes who Google said this is. Returns the cookie with the ticket. */
async function waitForBirthday(url: URL, deps: AccountDeps, who: GoogleUser): Promise<string> {
  const ticket = randomToken();
  await deps.db.batch([
    deps.db.prepare('DELETE FROM google_waiting WHERE expires_at <= ?1 OR google_id = ?2').bind(deps.now(), who.id),
    deps.db
      .prepare('INSERT INTO google_waiting (ticket_hash, google_id, email, name, owns_mailbox, expires_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)')
      .bind(await sha256(ticket), who.id, who.email, who.name, who.ownsMailbox ? 1 : 0, deps.now() + CODE_VALID_MS),
  ]);
  return cookie(url, googleCookieName(url), ticket, CODE_VALID_MS / 1000);
}

/** The fingerprint of this phone's ticket. On the way to Google the same cookie holds something else (with dots). */
async function newcomerTicket(request: Request, url: URL): Promise<string | null> {
  const ticket = readCookie(request, googleCookieName(url));
  return ticket && /^[\w-]{43}$/.test(ticket) ? sha256(ticket) : null;
}

async function findNewcomer(request: Request, url: URL, deps: AccountDeps): Promise<GoogleUser | null> {
  const ticketHash = await newcomerTicket(request, url);
  if (!ticketHash) return null;
  const row = await deps.db
    .prepare('SELECT google_id, email, name, owns_mailbox FROM google_waiting WHERE ticket_hash = ?1 AND expires_at > ?2')
    .bind(ticketHash, deps.now())
    .first<{ google_id: string; email: string; name: string | null; owns_mailbox: number }>();
  return row && { id: row.google_id, email: row.email, name: row.name, ownsMailbox: row.owns_mailbox === 1 };
}

async function dropNewcomer(request: Request, url: URL, deps: AccountDeps): Promise<boolean> {
  const ticketHash = await newcomerTicket(request, url);
  if (ticketHash) await deps.db.prepare('DELETE FROM google_waiting WHERE ticket_hash = ?1').bind(ticketHash).run();
  return ticketHash !== null;
}

/** The birthday of somebody new with Google: old enough, and the account is made. Too young: we forget them. */
async function finishGoogle(request: Request, url: URL, deps: AccountDeps, body: Body): Promise<AccountRow> {
  const who = await findNewcomer(request, url, deps);
  if (!who) throw new Refused('GOOGLE_AGAIN');
  let birthday: string;
  try {
    birthday = oldEnough(deps, body);
  } catch (error) {
    if (error instanceof Refused && error.reason === 'TOO_YOUNG') await dropNewcomer(request, url, deps);
    throw error;
  }
  // Meanwhile, on another phone, they may have made the account already.
  const found = await accountForGoogle(deps, who);
  if (found === 'taken') throw new Refused('GOOGLE_AGAIN'); // Google then sends them to the password form
  const account = found === 'new' ? await accountForEmail(deps, who.email, who.name) : found;
  await deps.db.batch([
    linkGoogle(deps, account.id, who.id),
    deps.db
      .prepare(
        `INSERT INTO account_secrets (account_id, password, birthday) VALUES (?1, NULL, ?2)
         ON CONFLICT (account_id) DO UPDATE SET birthday = COALESCE(account_secrets.birthday, excluded.birthday)`,
      )
      .bind(account.id, birthday),
    deps.db.prepare('DELETE FROM google_waiting WHERE google_id = ?1').bind(who.id),
  ]);
  return account;
}
