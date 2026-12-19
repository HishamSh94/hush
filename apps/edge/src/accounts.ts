// Player accounts (owner decisions #35, #36): sign in with an emailed code or with Google. No passwords.
//   GET  /auth/me                who am I? { google, email, me }
//   POST /auth/code              { email, language }          emails a 6-digit code
//   POST /auth/verify            { email, code, name? }       right code: signed in (a new email gets an account)
//   POST /auth/profile           { name?, avatar? }           my name and character
//   POST /auth/signout           this phone only
//   POST /auth/delete            deletes the account and everything we keep about it
//   GET  /auth/google?back=/j/…  to Google and back (/auth/google/callback)
// The phone holds a random session token in a cookie that page scripts cannot read; the database only keeps
// its fingerprint (SHA-256), so a copy of the database signs nobody in.
import { checkPlayerName, isAvatarId, type AccountError, type AccountInfo, type AccountStatus } from '@hush/shared';

/** The parts of Cloudflare's D1 database we use (the tests run the same SQL on Node's own SQLite). */
export interface AccountDb {
  prepare(sql: string): AccountStatement;
  batch(statements: AccountStatement[]): Promise<unknown>;
}
export interface AccountStatement {
  bind(...values: unknown[]): AccountStatement;
  first<T>(): Promise<T | null>;
  run(): Promise<unknown>;
}

export interface AccountDeps {
  db: AccountDb;
  now(): number;
  /** Sends the code; null = email sign-in is not set up (the phone hides it). */
  sendCode: ((email: string, code: string, language: 'en' | 'ar') => Promise<void>) | null;
  /** Null = Google sign-in is not set up (the phone hides it). */
  google: { clientId: string; clientSecret: string; fetch: typeof fetch } | null;
  /** Where the phone pages are, to come back from Google: the same website online, port 5174 at home. */
  pages: string;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const CODE_VALID_MS = 10 * MINUTE;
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
} as const;

// Tables are made by the first request of each server start; "IF NOT EXISTS" makes that harmless.
const TABLES = [
  `CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, google_id TEXT UNIQUE,
    name TEXT, avatar TEXT, created_at INTEGER NOT NULL, seen_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY, account_id TEXT NOT NULL, renewed_at INTEGER NOT NULL, expires_at INTEGER NOT NULL)`,
  'CREATE INDEX IF NOT EXISTS sessions_account ON sessions (account_id)',
  `CREATE TABLE IF NOT EXISTS codes (
    email TEXT PRIMARY KEY, code_hash TEXT NOT NULL, salt TEXT NOT NULL, tries INTEGER NOT NULL,
    sent_at INTEGER NOT NULL, expires_at INTEGER NOT NULL)`,
  'CREATE TABLE IF NOT EXISTS limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, reset_at INTEGER NOT NULL)',
];
const prepared = new WeakMap<AccountDb, Promise<unknown>>();
function ready(db: AccountDb): Promise<unknown> {
  let making = prepared.get(db);
  if (!making) {
    making = db.batch(TABLES.map((sql) => db.prepare(sql)));
    prepared.set(db, making);
    making.catch(() => prepared.delete(db)); // try again on the next request
  }
  return making;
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

/** Codes typed on an Arabic keyboard (٤٨١…) count too. */
function cleanCode(input: unknown): string {
  return String(input ?? '')
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0))
    .replace(/\D/g, '');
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
const cookie = (url: URL, name: string, value: string, seconds: number) =>
  `${name}=${value}; Path=/; Max-Age=${seconds}; HttpOnly; SameSite=Lax${secure(url) ? '; Secure' : ''}`;

class Refused extends Error {
  readonly reason: AccountError;
  constructor(reason: AccountError) {
    super(reason);
    this.reason = reason;
  }
}
const STATUS: Partial<Record<AccountError, number>> = { SIGN_IN: 401, TOO_MANY: 429, SEND_FAILED: 502, NOT_SET_UP: 503 };

/** Counts one more use of `key`; refuses when it is over `max` in this period. */
async function limit(deps: AccountDeps, key: string, max: number, periodMs: number) {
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
  if ((row?.count ?? 1) > max) throw new Refused('TOO_MANY');
}

/** Internet addresses are only kept as a fingerprint, and only until the limit resets. */
const addressKey = async (request: Request) =>
  (await sha256(`address ${request.headers.get('CF-Connecting-IP') ?? 'local'}`)).slice(0, 32);

// ---------- Sessions ----------

interface AccountRow {
  id: string;
  email: string;
  google_id: string | null;
  name: string | null;
  avatar: string | null;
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
      `SELECT a.id, a.email, a.google_id, a.name, a.avatar, s.renewed_at FROM sessions s JOIN accounts a ON a.id = s.account_id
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

const info = (a: AccountRow): AccountInfo => ({ email: a.email, name: a.name, avatar: isAvatarId(a.avatar) ? a.avatar : null });

/** The name if it may be used in a room, else null (the player then types one when joining). */
const usableName = (name: unknown): string | null => {
  if (typeof name !== 'string') return null;
  const checked = checkPlayerName(name.slice(0, 200));
  return checked.ok ? checked.name : null;
};

const ACCOUNT_COLUMNS = 'id, email, google_id, name, avatar';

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
        const status: AccountStatus = {
          google: deps.google !== null,
          email: deps.sendCode !== null,
          me: session ? info(session.account) : null,
        };
        return answer(status);
      }
      if (part === 'google') return await toGoogle(url, deps);
      if (part === 'google/callback') return await fromGoogle(request, url, deps);
      return answer({ error: 'NOT_FOUND' }, 404);
    }
    if (request.method !== 'POST') return answer({ error: 'NOT_FOUND' }, 404);
    // Browsers always say where a POST comes from (the worker already checked that it is one of our pages).
    if (!request.headers.get('Origin')) return answer({ error: 'NOT_FOUND' }, 403);

    let body: Record<string, unknown> = {};
    try {
      const parsed: unknown = JSON.parse((await request.text()).slice(0, 2000));
      if (parsed && typeof parsed === 'object') body = parsed as Record<string, unknown>;
    } catch {
      /* empty */
    }

    if (part === 'code') {
      await sendCode(request, deps, body);
      return answer({ ok: true });
    }
    if (part === 'verify') {
      const account = await checkCode(request, deps, body);
      cookies.push(await startSession(url, deps, account.id));
      return answer({ me: info(account) });
    }

    const session = await findSession(request, deps);
    if (part === 'signout') {
      if (session) await deps.db.prepare('DELETE FROM sessions WHERE token_hash = ?1').bind(session.tokenHash).run();
      cookies.push(cookie(url, sessionCookieName(url), '', 0));
      return answer({ ok: true });
    }
    if (!session) throw new Refused('SIGN_IN');
    const { account } = session;
    if (part === 'profile') {
      const name = body.name === undefined ? account.name : usableName(body.name);
      if (body.name !== undefined && name === null) throw new Refused('BAD_NAME');
      const avatar = isAvatarId(body.avatar) ? body.avatar : account.avatar;
      await deps.db.prepare('UPDATE accounts SET name = ?1, avatar = ?2 WHERE id = ?3').bind(name, avatar, account.id).run();
      return answer({ me: info({ ...account, name, avatar }) });
    }
    if (part === 'delete') {
      await deps.db.batch([
        deps.db.prepare('DELETE FROM sessions WHERE account_id = ?1').bind(account.id),
        deps.db.prepare('DELETE FROM codes WHERE email = ?1').bind(account.email),
        deps.db.prepare('DELETE FROM accounts WHERE id = ?1').bind(account.id),
      ]);
      cookies.push(cookie(url, sessionCookieName(url), '', 0));
      return answer({ ok: true });
    }
    return answer({ error: 'NOT_FOUND' }, 404);
  } catch (error) {
    if (error instanceof Refused) return answer({ error: error.reason }, STATUS[error.reason] ?? 400);
    console.error('[accounts]', part, error instanceof Error ? error.message : 'failed');
    return answer({ error: 'SERVER' }, 500);
  }
}

async function sendCode(request: Request, deps: AccountDeps, body: Record<string, unknown>) {
  if (!deps.sendCode) throw new Refused('NOT_SET_UP');
  const email = cleanEmail(body.email);
  if (!email) throw new Refused('BAD_EMAIL');
  const now = deps.now();
  const last = await deps.db.prepare('SELECT sent_at FROM codes WHERE email = ?1').bind(email).first<{ sent_at: number }>();
  if (last && now - last.sent_at < CODE_PAUSE_MS) throw new Refused('TOO_MANY');
  const emailKey = await sha256(`email ${email}`);
  await limit(deps, `address:${await addressKey(request)}`, LIMITS.codesPerAddressHour, HOUR);
  await limit(deps, `hour:${emailKey}`, LIMITS.codesPerEmailHour, HOUR);
  await limit(deps, `day:${emailKey}`, LIMITS.codesPerEmailDay, DAY);
  await limit(deps, 'all', LIMITS.codesPerDay, DAY);

  const code = randomCode();
  const salt = randomToken();
  await deps.db.batch([
    deps.db.prepare('DELETE FROM codes WHERE expires_at <= ?1').bind(now),
    deps.db.prepare('DELETE FROM limits WHERE reset_at <= ?1').bind(now),
    // A new code replaces the old one.
    deps.db
      .prepare(
        `INSERT INTO codes (email, code_hash, salt, tries, sent_at, expires_at) VALUES (?1, ?2, ?3, 0, ?4, ?5)
         ON CONFLICT (email) DO UPDATE SET code_hash = excluded.code_hash, salt = excluded.salt, tries = 0,
           sent_at = excluded.sent_at, expires_at = excluded.expires_at`,
      )
      .bind(email, await sha256(`${salt} ${code}`), salt, now, now + CODE_VALID_MS),
  ]);
  try {
    await deps.sendCode(email, code, body.language === 'ar' ? 'ar' : 'en');
  } catch (error) {
    console.error('[accounts] could not send a code:', error instanceof Error ? error.message : 'failed');
    await deps.db.prepare('DELETE FROM codes WHERE email = ?1').bind(email).run(); // they may try again at once
    throw new Refused('SEND_FAILED');
  }
}

async function checkCode(request: Request, deps: AccountDeps, body: Record<string, unknown>): Promise<AccountRow> {
  const email = cleanEmail(body.email);
  const code = cleanCode(body.code);
  if (!email || code.length !== 6) throw new Refused('WRONG_CODE');
  await limit(deps, `check:${await addressKey(request)}`, LIMITS.checksPerAddressHour, HOUR);
  // Every look at the code uses up a try, in one step: many guesses at once don't get extra ones.
  const row = await deps.db
    .prepare('UPDATE codes SET tries = tries + 1 WHERE email = ?1 AND expires_at > ?2 AND tries < ?3 RETURNING code_hash, salt')
    .bind(email, deps.now(), CODE_TRIES)
    .first<{ code_hash: string; salt: string }>();
  if (!row) throw new Refused('CODE_EXPIRED');
  if ((await sha256(`${row.salt} ${code}`)) !== row.code_hash) throw new Refused('WRONG_CODE');
  // Works once: whoever deletes it signs in.
  const used = await deps.db
    .prepare('DELETE FROM codes WHERE email = ?1 AND code_hash = ?2 RETURNING email')
    .bind(email, row.code_hash)
    .first();
  if (!used) throw new Refused('CODE_EXPIRED');
  return accountForEmail(deps, email, usableName(body.name));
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
  const memory = [state, verifier, encodeURIComponent(safeBack(url.searchParams.get('back')))].join('.');
  return redirect(google.toString(), [cookie(url, googleCookieName(url), memory, 600)]);
}

async function fromGoogle(request: Request, url: URL, deps: AccountDeps): Promise<Response> {
  const [state, verifier, back] = (readCookie(request, googleCookieName(url)) ?? '').split('.');
  let path = '/join';
  try {
    path = safeBack(decodeURIComponent(back ?? ''));
  } catch {
    /* not ours */
  }
  const forget = cookie(url, googleCookieName(url), '', 0);
  const failed = (why: 'failed' | 'email') => redirect(`${deps.pages}${path}?signin=${why}`, [forget]);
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
    const account = await accountForGoogle(deps, who);
    if (!account) return failed('email');
    return redirect(`${deps.pages}${path}`, [forget, await startSession(url, deps, account.id)]);
  } catch (error) {
    console.error('[accounts] Google sign-in failed:', error instanceof Error ? error.message : 'failed');
    return failed('failed');
  }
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
 * Known Google user: their account. New: an account with that email address, or the one that already has it.
 * Null: the address has an account but Google doesn't run that mailbox, so a code by email must prove it first.
 */
async function accountForGoogle(deps: AccountDeps, who: GoogleUser): Promise<AccountRow | null> {
  const byId = () =>
    deps.db.prepare(`SELECT ${ACCOUNT_COLUMNS} FROM accounts WHERE google_id = ?1`).bind(who.id).first<AccountRow>();
  const known = await byId();
  if (known) return known;
  const taken = await deps.db
    .prepare(`SELECT ${ACCOUNT_COLUMNS} FROM accounts WHERE email = ?1`)
    .bind(who.email)
    .first<AccountRow>();
  if (taken && (!who.ownsMailbox || taken.google_id)) return null;
  const account = taken ?? (await accountForEmail(deps, who.email, who.name));
  await deps.db.prepare('UPDATE accounts SET google_id = ?1 WHERE id = ?2 AND google_id IS NULL').bind(who.id, account.id).run();
  return byId();
}
