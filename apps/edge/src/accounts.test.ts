/// <reference types="node" />
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  APP_CODE_MS,
  CODE_PAUSE_MS,
  CODE_TRIES,
  CODE_VALID_MS,
  LIMITS,
  cleanEmail,
  cleanUpAccounts,
  handleAccounts,
  isSignedIn,
  type AccountDb,
  type AccountDeps,
  type AccountStatement,
} from './accounts.ts';
import { codeEmail } from './codeEmail.ts';

const SITE = 'https://hushparty.app';
const DAY = 86_400_000;

/** Cloudflare's D1 is SQLite too: the same SQL on Node's own copy. */
function testDb() {
  const sqlite = new DatabaseSync(':memory:');
  const statement = (sql: string, values: unknown[] = []): AccountStatement => ({
    bind: (...v) => statement(sql, v),
    first: async <T>() => (sqlite.prepare(sql).get(...(values as string[])) as T | undefined) ?? null,
    all: async <T>() => ({ results: sqlite.prepare(sql).all(...(values as string[])) as T[] }),
    run: async () => sqlite.prepare(sql).run(...(values as string[])),
  });
  const db: AccountDb = {
    prepare: (sql) => statement(sql),
    batch: async (all) => {
      for (const s of all) await s.run();
    },
  };
  return { db, count: (table: string) => (sqlite.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n, sqlite };
}

/** One phone: keeps its cookies like a browser. */
function phone(deps: AccountDeps, address = '1.2.3.4') {
  const jar = new Map<string, string>();
  const keep = (response: Response) => {
    for (const line of response.headers.getSetCookie()) {
      const [pair] = line.split(';');
      const at = pair!.indexOf('=');
      if (/Max-Age=0(;|$)/.test(line)) jar.delete(pair!.slice(0, at));
      else jar.set(pair!.slice(0, at), pair!.slice(at + 1));
    }
    return response;
  };
  const request = (path: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    headers.set('CF-Connecting-IP', address);
    if (jar.size) headers.set('Cookie', [...jar].map(([k, v]) => `${k}=${v}`).join('; '));
    return new Request(`${SITE}${path}`, { ...init, headers });
  };
  const get = async (path: string) => keep(await handleAccounts(request(path), deps));
  const post = async (path: string, body: unknown = {}) => {
    const response = keep(
      await handleAccounts(request(path, { method: 'POST', body: JSON.stringify(body), headers: { Origin: SITE } }), deps),
    );
    return { status: response.status, body: (await response.json()) as Record<string, unknown>, response };
  };
  return {
    jar,
    get,
    post,
    request,
    me: async () => ((await (await get('/auth/me')).json()) as { me: unknown }).me,
  };
}

let now: number;
let sent: { email: string; code: string; language: string }[];
let store: ReturnType<typeof testDb>;
let deps: AccountDeps;

beforeEach(() => {
  now = 1_800_000_000_000;
  sent = [];
  store = testDb();
  deps = {
    db: store.db,
    now: () => now,
    sendCode: async (email, code, language) => void sent.push({ email, code, language }),
    google: null,
    pages: SITE,
  };
});

const PASSWORD = 'blue-horse-7';
const form = (email = 'sara@example.com', more: object = {}) => ({ name: 'Sara', birthday: '05/03/2000', email, password: PASSWORD, ...more });

/** Asks for a code; gives what "verify" needs. */
async function ask(p: ReturnType<typeof phone>, body: object = form(), path = '/auth/create') {
  now += CODE_PAUSE_MS;
  const result = await p.post(path, body);
  expect(result.body).toEqual({ ticket: expect.any(String) });
  return { ticket: result.body.ticket as string, code: sent.at(-1)!.code };
}

/** Creates the account. */
async function signIn(p: ReturnType<typeof phone>, email = 'sara@example.com', name = 'Sara') {
  const result = await p.post('/auth/verify', await ask(p, form(email, { name })));
  expect(result.status).toBe(200);
  return result;
}

const TABLES = ['google_to_app', 'google_waiting', 'accounts', 'account_secrets', 'two_step', 'sessions', 'requests', 'limits'];
const everything = () => JSON.stringify(TABLES.map((t) => store.sqlite.prepare(`SELECT * FROM ${t}`).all()));
const wrong = (code: string) => (code === '000000' ? '000001' : '000000');

describe('create account', () => {
  it('makes the account after the code, and keeps the phone signed in', async () => {
    const p = phone(deps);
    expect(await p.me()).toBeNull();
    const asked = await ask(p, form('  Sara@Example.com ', { language: 'ar' }));
    expect(sent).toEqual([{ email: 'sara@example.com', code: expect.stringMatching(/^\d{6}$/), language: 'ar' }]);
    expect(store.count('accounts')).toBe(0);
    const done = await p.post('/auth/verify', asked);
    expect(done.body).toEqual({ me: { email: 'sara@example.com', name: 'Sara', avatar: null } });
    expect(await p.me()).toEqual({ email: 'sara@example.com', name: 'Sara', avatar: null });
    expect(await isSignedIn(p.request('/rooms/ABCD'), deps)).toBe(true);
    expect(await isSignedIn(phone(deps).request('/rooms/ABCD'), deps)).toBe(false);
  });

  it.each([
    ['a name not allowed in a room', { name: 'x'.repeat(40) }, 'BAD_NAME'],
    ['no name', { name: undefined }, 'BAD_NAME'],
    ['a day that does not exist', { birthday: '31/02/2000' }, 'BAD_BIRTHDAY'],
    ['no date of birth', { birthday: undefined }, 'BAD_BIRTHDAY'],
    ['a day still to come', { birthday: '01/01/2090' }, 'BAD_BIRTHDAY'],
    ['something that is not an email address', { email: 'sara' }, 'BAD_EMAIL'],
    ['a short password', { password: 'short' }, 'WEAK_PASSWORD'],
    ['a password everybody guesses', { password: 'Password123' }, 'WEAK_PASSWORD'],
    ['no password', { password: undefined }, 'WEAK_PASSWORD'],
  ])('refuses %s', async (_what, change, error) => {
    expect((await phone(deps).post('/auth/create', form(undefined, change))).body).toEqual({ error });
    expect(sent).toHaveLength(0);
  });

  it('is for 13 and up, and keeps nothing about younger children', async () => {
    const today = new Date(now);
    const born = (years: number, days = 0) => {
      const d = new Date(Date.UTC(today.getUTCFullYear() - years, today.getUTCMonth(), today.getUTCDate() + days));
      return [d.getUTCDate(), d.getUTCMonth() + 1].map((n) => String(n).padStart(2, '0')).join('') + d.getUTCFullYear();
    };
    expect((await phone(deps).post('/auth/create', form('kid@b.co', { birthday: born(13, 1) }))).body).toEqual({ error: 'TOO_YOUNG' });
    expect(everything()).toBe(JSON.stringify(TABLES.map(() => [])));
    await ask(phone(deps), form('teen@b.co', { birthday: born(13) }));
  });

  it('keeps the password only as a hash, each with its own salt', async () => {
    await signIn(phone(deps), 'a@b.co');
    await signIn(phone(deps), 'c@d.co');
    expect(everything()).not.toContain(PASSWORD);
    const rows = store.sqlite.prepare('SELECT password, birthday FROM account_secrets').all() as { password: string; birthday: string }[];
    expect(rows.map((r) => r.birthday)).toEqual(['2000-03-05', '2000-03-05']);
    expect(rows[0]!.password).toMatch(/^scrypt\$16384\$8\$5\$/);
    expect(rows[0]!.password).not.toBe(rows[1]!.password);
  });

  it('with an address that has an account, the code makes it the new password and keeps the name', async () => {
    const old = phone(deps);
    await signIn(old);
    const again = await ask(phone(deps), form('sara@example.com', { name: 'Other', password: 'green-horse-8', birthday: '01/01/1990' }));
    expect(await old.me()).not.toBeNull(); // nothing happens before the code
    expect((await phone(deps).post('/auth/verify', again)).body).toMatchObject({ me: { name: 'Sara' } });
    expect(store.count('accounts')).toBe(1);
    expect(await old.me()).toBeNull();
    expect((await phone(deps).post('/auth/signin', { email: 'sara@example.com', password: 'green-horse-8' })).status).toBe(200);
  });

  it("a stranger asking with my address at the same moment can't slip in their password", async () => {
    const mine = await ask(phone(deps));
    const theirs = await ask(phone(deps, '6.6.6.6'), form('sara@example.com', { password: 'stranger-pass-1' }));
    // Both codes are in my mailbox. Whichever I type goes with my own ticket, so only my password can count.
    if (theirs.code !== mine.code) {
      expect((await phone(deps).post('/auth/verify', { ticket: mine.ticket, code: theirs.code })).body).toEqual({ error: 'WRONG_CODE' });
    }
    expect((await phone(deps).post('/auth/verify', mine)).status).toBe(200);
    expect((await phone(deps).post('/auth/signin', { email: 'sara@example.com', password: 'stranger-pass-1' })).status).toBe(401);
    expect((await phone(deps).post('/auth/signin', { email: 'sara@example.com', password: PASSWORD })).status).toBe(200);
  });
});

describe('sign in with a password', () => {
  const login = (p: ReturnType<typeof phone>, password: unknown = PASSWORD, email = 'Sara@example.com') => p.post('/auth/signin', { email, password });

  it('works on a second phone, without an email', async () => {
    await signIn(phone(deps));
    const p = phone(deps);
    expect((await login(p)).body).toEqual({ me: { email: 'sara@example.com', name: 'Sara', avatar: null } });
    expect(await p.me()).not.toBeNull();
    expect(sent).toHaveLength(1);
    expect(store.count('sessions')).toBe(2);
  });

  it('gives the same answer for a wrong password and an unknown address', async () => {
    await signIn(phone(deps));
    const p = phone(deps);
    for (const result of [await login(p, 'wrong-horse-7'), await login(p, PASSWORD, 'nobody@b.co'), await login(p, ''), await login(p, null)]) {
      expect(result).toMatchObject({ status: 401, body: { error: 'WRONG_LOGIN' } });
    }
    expect(await p.me()).toBeNull();
  });

  it('stops somebody guessing, but not the owner at home', async () => {
    await signIn(phone(deps));
    const stranger = phone(deps, '6.6.6.6');
    for (let i = 0; i < LIMITS.triesPerEmailHour; i++) expect((await login(stranger, `guess-number-${i}`)).status).toBe(401);
    expect((await login(stranger)).body).toEqual({ error: 'TOO_MANY' }); // even the right one
    expect((await login(phone(deps))).status).toBe(200);
    now += 3_600_000;
    expect((await login(stranger)).status).toBe(200);
  });

  it('does not count the right password as a try', async () => {
    await signIn(phone(deps));
    for (let i = 0; i < LIMITS.triesPerEmailHour + 2; i++) expect((await login(phone(deps))).status).toBe(200);
  });
});

describe('forgot the password', () => {
  const fresh = { email: 'sara@example.com', password: 'green-horse-8' };

  it('the code makes it the new password and signs the other phones out', async () => {
    const old = phone(deps);
    await signIn(old);
    const p = phone(deps);
    const asked = await ask(p, fresh, '/auth/reset');
    expect((await phone(deps).post('/auth/signin', { ...fresh, password: PASSWORD })).status).toBe(200); // still the old one
    expect((await p.post('/auth/verify', asked)).body).toMatchObject({ me: { name: 'Sara' } });
    expect(await old.me()).toBeNull();
    expect(await p.me()).not.toBeNull();
    expect((await phone(deps).post('/auth/signin', { ...fresh, password: PASSWORD })).status).toBe(401);
    expect((await phone(deps).post('/auth/signin', fresh)).status).toBe(200);
    expect(store.sqlite.prepare('SELECT birthday FROM account_secrets').all()).toEqual([{ birthday: '2000-03-05' }]);
  });

  it('says that there is no account only to the owner of the mailbox', async () => {
    const p = phone(deps);
    const asked = await ask(p, fresh, '/auth/reset');
    expect((await p.post('/auth/verify', asked)).body).toEqual({ error: 'NO_ACCOUNT' });
    expect(store.count('accounts')).toBe(0);
  });

  it('wants a good password too', async () => {
    expect((await phone(deps).post('/auth/reset', { ...fresh, password: '12345678' })).body).toEqual({ error: 'WEAK_PASSWORD' });
  });
});

describe('email codes', () => {
  it('accepts digits typed on an Arabic keyboard', async () => {
    const p = phone(deps);
    const { ticket, code } = await ask(p);
    const arabic = code.replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]!);
    expect((await p.post('/auth/verify', { ticket, code: arabic })).status).toBe(200);
  });

  it('a code works once', async () => {
    const asked = await ask(phone(deps));
    await phone(deps).post('/auth/verify', asked);
    expect((await phone(deps).post('/auth/verify', asked)).body).toEqual({ error: 'CODE_EXPIRED' });
  });

  it('a code stops working after 10 minutes', async () => {
    const asked = await ask(phone(deps));
    now += CODE_VALID_MS;
    expect((await phone(deps).post('/auth/verify', asked)).body).toEqual({ error: 'CODE_EXPIRED' });
    expect((await phone(deps).post('/auth/again', asked)).body).toEqual({ error: 'CODE_EXPIRED' });
  });

  it('after too many wrong tries even the right code is refused', async () => {
    const p = phone(deps);
    const { ticket, code } = await ask(p);
    for (let i = 0; i < CODE_TRIES; i++) {
      expect((await p.post('/auth/verify', { ticket, code: wrong(code) })).body).toEqual({ error: 'WRONG_CODE' });
    }
    expect((await p.post('/auth/verify', { ticket, code })).body).toEqual({ error: 'CODE_EXPIRED' });
    expect(await p.me()).toBeNull();
  });

  it('a code is worth nothing without the ticket of the phone that asked', async () => {
    const { code } = await ask(phone(deps));
    for (const ticket of [undefined, '', 'made-up']) {
      expect((await phone(deps).post('/auth/verify', { ticket, code })).body).toEqual({ error: 'CODE_EXPIRED' });
    }
  });

  it('a new code replaces the old one', async () => {
    const p = phone(deps);
    const { ticket, code: old } = await ask(p);
    expect((await p.post('/auth/again', { ticket })).body).toEqual({ error: 'TOO_MANY' }); // at once
    now += CODE_PAUSE_MS;
    expect((await p.post('/auth/again', { ticket })).status).toBe(200);
    const fresh = sent.at(-1)!.code;
    if (old !== fresh) expect((await p.post('/auth/verify', { ticket, code: old })).body).toEqual({ error: 'WRONG_CODE' });
    expect((await p.post('/auth/verify', { ticket, code: fresh })).status).toBe(200);
  });

  it('limits how many codes one address gets', async () => {
    const p = phone(deps);
    await ask(p);
    expect((await p.post('/auth/create', form())).status).toBe(429); // at once
    for (let i = 1; i < LIMITS.codesPerEmailHour; i++) await ask(p);
    now += CODE_PAUSE_MS;
    expect((await p.post('/auth/create', form())).body).toEqual({ error: 'TOO_MANY' });
    expect(sent).toHaveLength(LIMITS.codesPerEmailHour);
    now += 3_600_000;
    await ask(p);
  });

  it('limits one internet address, but a full party at one home gets in', async () => {
    for (let i = 0; i < LIMITS.codesPerAddressHour; i++) {
      expect((await phone(deps).post('/auth/create', form(`p${i}@b.co`))).status).toBe(200);
    }
    expect((await phone(deps).post('/auth/create', form('more@b.co'))).status).toBe(429);
    expect((await phone(deps, '5.6.7.8').post('/auth/create', form('more@b.co'))).status).toBe(200);
  }, 30_000);

  it('refuses what is not an email address', () => {
    for (const email of ['', 'sara', 'sara@home', 'a b@c.com', 'a@b.co\nBcc: x@y.com', '<a@b.co>', 'a@b.co,c@d.co', 5, null]) {
      expect(cleanEmail(email)).toBeNull();
    }
  });

  it('can be asked again at once when the email could not be sent', async () => {
    const working = deps.sendCode;
    deps.sendCode = async () => {
      throw new Error('mail is down');
    };
    expect((await phone(deps).post('/auth/create', form())).body).toEqual({ error: 'SEND_FAILED' });
    deps.sendCode = working;
    expect((await phone(deps).post('/auth/create', form())).status).toBe(200);
  });

  it('the email has the code and nothing from outside', () => {
    for (const language of ['en', 'ar'] as const) {
      const mail = codeEmail('012345', language);
      for (const part of [mail.subject, mail.text, mail.html]) expect(part).toContain('012345');
    }
  });
});

describe('the session', () => {
  it('lives in a cookie that page scripts cannot read, and not in the database', async () => {
    const p = phone(deps);
    const { response } = await signIn(p);
    const line = response.headers.getSetCookie().find((c) => c.startsWith('__Host-hush='))!;
    for (const flag of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/']) expect(line).toContain(flag);
    const token = p.jar.get('__Host-hush')!;
    expect(everything()).not.toContain(token);
  });

  it('is renewed while in use and ends when unused for long', async () => {
    const p = phone(deps);
    await signIn(p);
    now += 170 * DAY;
    expect(await p.me()).not.toBeNull();
    now += 170 * DAY;
    expect(await p.me()).not.toBeNull();
    now += 181 * DAY;
    expect(await p.me()).toBeNull();
  });

  it('sign out ends it on this phone only', async () => {
    const [a, b] = [phone(deps), phone(deps)];
    await signIn(a);
    await b.post('/auth/signin', { email: 'sara@example.com', password: PASSWORD });
    const stolen = a.jar.get('__Host-hush')!;
    await a.post('/auth/signout');
    expect(await a.me()).toBeNull();
    a.jar.set('__Host-hush', stolen);
    expect(await a.me()).toBeNull(); // the old cookie is worthless
    expect(await b.me()).not.toBeNull();
  });

  it('changes name and character, with the same name rules as a room', async () => {
    const p = phone(deps);
    await signIn(p);
    expect((await p.post('/auth/profile', { name: ' سارة ', avatar: 'hijab' })).body).toEqual({
      me: { email: 'sara@example.com', name: 'سارة', avatar: 'hijab' },
    });
    expect((await p.post('/auth/profile', { name: '' })).body).toEqual({ error: 'BAD_NAME' });
    await p.post('/auth/profile', { avatar: 'nonsense' });
    expect(await p.me()).toMatchObject({ name: 'سارة', avatar: 'hijab' });
  });

  it('needs a signed-in phone for changes', async () => {
    for (const path of ['/auth/profile', '/auth/delete']) expect((await phone(deps).post(path)).status).toBe(401);
  });

  it('refuses a POST that does not say where it comes from', async () => {
    const p = phone(deps);
    await signIn(p);
    const response = await handleAccounts(p.request('/auth/delete', { method: 'POST' }), deps);
    expect(response.status).toBe(403);
    expect(await p.me()).not.toBeNull();
  });

  it('deleting the account removes everything about it, on every phone', async () => {
    const [a, b, other] = [phone(deps), phone(deps), phone(deps)];
    await signIn(a, 'sara@example.com', 'Sara');
    await b.post('/auth/signin', { email: 'sara@example.com', password: PASSWORD });
    await signIn(other, 'omar@example.com', 'Omar');
    await ask(a, { email: 'sara@example.com', password: 'green-horse-8' }, '/auth/reset');
    expect((await a.post('/auth/delete')).status).toBe(200);
    expect(await a.me()).toBeNull();
    expect(await b.me()).toBeNull();
    expect(await other.me()).toMatchObject({ name: 'Omar' });
    expect(store.count('account_secrets')).toBe(1);
    expect(everything()).not.toContain('sara');
  });
});

describe('Google', () => {
  let claims: Record<string, unknown>;
  let asked: URLSearchParams | null;

  beforeEach(() => {
    asked = null;
    claims = {
      iss: 'https://accounts.google.com',
      aud: 'our-id',
      sub: 'g-1',
      email: 'Sara@gmail.com',
      email_verified: true,
      given_name: 'سارة',
      exp: now / 1000 + 3600,
    };
    deps.google = {
      clientId: 'our-id',
      clientSecret: 'secret',
      fetch: (async (_url: unknown, init?: RequestInit) => {
        asked = new URLSearchParams(String(init?.body));
        const payload = Buffer.from(JSON.stringify(claims)).toString('base64url');
        return Response.json({ id_token: `h.${payload}.s` });
      }) as typeof fetch,
    };
  });

  async function trip(p: ReturnType<typeof phone>, back = '/j/ABCD', change?: (url: URL) => void) {
    const away = await p.get(`/auth/google?back=${encodeURIComponent(back)}`);
    const google = new URL(away.headers.get('Location')!);
    expect(google.origin).toBe('https://accounts.google.com');
    const home = new URL(google.searchParams.get('redirect_uri')!);
    expect(home.href).toBe(`${SITE}/auth/google/callback`);
    home.searchParams.set('code', 'from-google');
    home.searchParams.set('state', google.searchParams.get('state')!);
    change?.(home);
    return (await p.get(home.pathname + home.search)).headers.get('Location');
  }

  const birthday = (p: ReturnType<typeof phone>, text = '05/03/2000') => p.post('/auth/birthday', { birthday: text });
  const status = async (p: ReturnType<typeof phone>) => (await p.get('/auth/me')).json();

  it('comes back to the room, and makes the account after the birthday', async () => {
    const p = phone(deps);
    expect(await trip(p)).toBe(`${SITE}/j/ABCD`);
    expect(await status(p)).toMatchObject({ me: null, newcomer: 'sara@gmail.com' });
    expect(await isSignedIn(p.request('/rooms/ABCD'), deps)).toBe(false);
    expect(store.count('accounts')).toBe(0);
    expect((await birthday(p, '31/02/2000')).body).toEqual({ error: 'BAD_BIRTHDAY' }); // may be corrected
    expect((await birthday(p)).body).toEqual({ me: { email: 'sara@gmail.com', name: 'سارة', avatar: null } });
    expect(store.sqlite.prepare('SELECT password, birthday FROM account_secrets').get()).toEqual({ password: null, birthday: '2000-03-05' });
    expect(store.count('google_waiting')).toBe(0);
    expect(await status(p)).not.toHaveProperty('newcomer');
    expect(await p.me()).toEqual({ email: 'sara@gmail.com', name: 'سارة', avatar: null });
    expect(asked?.get('code_verifier')).toMatch(/^[\w-]{43}$/);
    expect(asked?.get('client_secret')).toBe('secret');
  });

  it('is for 13 and up, and keeps nothing about younger children', async () => {
    const p = phone(deps);
    await trip(p);
    expect((await birthday(p, '01/01/2020')).body).toEqual({ error: 'TOO_YOUNG' });
    expect(everything()).not.toContain('sara');
    expect(await status(p)).not.toHaveProperty('newcomer');
    expect((await birthday(p)).body).toEqual({ error: 'GOOGLE_AGAIN' }); // no second guess without starting over
    expect(store.count('accounts')).toBe(0);
  });

  it('waits ten minutes for the birthday, and "back" forgets at once', async () => {
    const [late, back] = [phone(deps), phone(deps)];
    await trip(late);
    now += CODE_VALID_MS + 1;
    expect(await status(late)).not.toHaveProperty('newcomer');
    expect((await birthday(late)).body).toEqual({ error: 'GOOGLE_AGAIN' });
    await cleanUpAccounts(store.db, now);
    expect(store.count('google_waiting')).toBe(0);
    claims.exp = now / 1000 + 3600;
    await trip(back);
    await back.post('/auth/signout');
    expect(store.count('google_waiting')).toBe(0);
    expect([...back.jar.keys()]).toEqual([]);
  });

  it('a birthday without a trip to Google makes no account', async () => {
    expect((await birthday(phone(deps))).body).toEqual({ error: 'GOOGLE_AGAIN' });
    await trip(phone(deps));
    const other = phone(deps);
    other.jar.set('__Host-hush-google', 'x'.repeat(43));
    expect((await birthday(other)).body).toEqual({ error: 'GOOGLE_AGAIN' });
  });

  it('the account was made elsewhere meanwhile: the same one, or the password first', async () => {
    const [a, b] = [phone(deps), phone(deps)];
    await trip(a);
    await signIn(b, 'sara@gmail.com', 'Sara');
    expect((await birthday(a)).body).toMatchObject({ me: { name: 'Sara' } });
    expect(store.count('accounts')).toBe(1);
    Object.assign(claims, { sub: 'g-2', email: 'omar@company.com' });
    await trip(a);
    await signIn(b, 'omar@company.com', 'Omar');
    expect((await birthday(a)).body).toEqual({ error: 'GOOGLE_AGAIN' });
  });

  it('never asks somebody who has an account, also one from before the question', async () => {
    const p = phone(deps);
    await trip(p);
    await birthday(p);
    store.sqlite.exec('DELETE FROM account_secrets');
    const again = phone(deps);
    await trip(again);
    expect(await again.me()).toMatchObject({ email: 'sara@gmail.com' });
  });

  it('finds the same account again, even after the Google email changed', async () => {
    const p = phone(deps);
    await trip(p);
    await birthday(p);
    claims.email = 'new@gmail.com';
    const again = phone(deps);
    await trip(again);
    expect(await again.me()).toMatchObject({ email: 'sara@gmail.com' });
    expect(store.count('accounts')).toBe(1);
  });

  it('opens the account made with a password for the same Gmail address', async () => {
    await signIn(phone(deps), 'sara@gmail.com', 'Sara');
    const p = phone(deps);
    await trip(p);
    expect(await p.me()).toMatchObject({ name: 'Sara' });
    expect(store.count('accounts')).toBe(1);
  });

  it('does not open an existing account when Google does not run the mailbox', async () => {
    await signIn(phone(deps), 'sara@company.com', 'Sara');
    claims.email = 'sara@company.com';
    const p = phone(deps);
    expect(await trip(p)).toBe(`${SITE}/j/ABCD?signin=email`);
    expect(await p.me()).toBeNull();
  });

  it.each([
    ['another app', { aud: 'other-app' }],
    ['another company', { iss: 'https://evil.example' }],
    ['an unconfirmed email', { email_verified: false }],
    ['an old answer', { exp: 1 }],
  ])('refuses an answer for %s', async (_name, change) => {
    Object.assign(claims, change);
    const p = phone(deps);
    expect(await trip(p)).toBe(`${SITE}/j/ABCD?signin=failed`);
    expect(await p.me()).toBeNull();
  });

  it('refuses a trip this phone did not start, and a cancelled one', async () => {
    const p = phone(deps);
    expect(await trip(p, '/j/ABCD', (url) => url.searchParams.set('state', 'other'))).toContain('signin=failed');
    expect(await trip(p, '/j/ABCD', (url) => url.searchParams.delete('code'))).toContain('signin=failed');
    const stranger = await phone(deps).get('/auth/google/callback?code=x&state=y');
    expect(stranger.headers.get('Location')).toContain('signin=failed');
    expect(asked).toBeNull();
  });

  describe('from the phone app', () => {
    /** The app asks for the trip; a browser makes it. Gives the code that the browser hands to the app. */
    async function away(app: ReturnType<typeof phone>, browser = phone(deps), back = '/j/ABCD', change?: (url: URL) => void) {
      const started = await app.post('/auth/google/app', { back, language: 'ar' });
      const link = new URL(started.body.url as string);
      expect(link.origin + link.pathname).toBe(`${SITE}/auth/google`);
      const google = new URL((await browser.get(link.pathname + link.search)).headers.get('Location')!);
      const home = new URL(google.searchParams.get('redirect_uri')!);
      home.searchParams.set('code', 'from-google');
      home.searchParams.set('state', google.searchParams.get('state')!);
      change?.(home);
      const response = await browser.get(home.pathname + home.search);
      const page = await response.text();
      return { browser, link, page, code: /signed-in\?code=([\w-]{43})#Intent;scheme=hushparty;package=app\.hushparty;end"/.exec(page)?.[1] ?? null };
    }
    const arrive = async (app: ReturnType<typeof phone>, code: string | null) =>
      (await app.get(`/auth/google/app?code=${code ?? ''}`)).headers.get('Location');
    /** Sara already has an account with Google. */
    const sara = async () => {
      const p = phone(deps);
      await trip(p);
      await birthday(p);
    };

    it('signs the app in, and not the browser', async () => {
      await sara();
      const app = phone(deps);
      const { browser, code, page } = await away(app);
      expect(page).toContain('dir="rtl"');
      expect(await app.me()).toBeNull();
      expect(await arrive(app, code)).toBe(`${SITE}/j/ABCD`);
      expect(await app.me()).toMatchObject({ email: 'sara@gmail.com' });
      expect(await browser.me()).toBeNull();
      expect([...browser.jar.keys()]).toEqual([]);
      expect(store.count('google_to_app')).toBe(0);
    });

    it('asks somebody new for their birthday, in the app', async () => {
      const app = phone(deps);
      const { browser, code } = await away(app);
      expect(await arrive(app, code)).toBe(`${SITE}/j/ABCD`);
      expect(await status(app)).toMatchObject({ me: null, newcomer: 'sara@gmail.com' });
      expect(await status(browser)).not.toHaveProperty('newcomer');
      expect((await birthday(app)).status).toBe(200);
      expect(await app.me()).toMatchObject({ email: 'sara@gmail.com' });
    });

    it('a code works once, and for one minute', async () => {
      await sara();
      const app = phone(deps);
      const first = await away(app);
      const secret = app.jar.get('__Host-hush-app')!;
      await arrive(app, first.code);
      const again = phone(deps);
      again.jar.set('__Host-hush-app', secret); // even with the right secret
      expect(await arrive(again, first.code)).toContain('signin=failed');
      expect(await again.me()).toBeNull();

      const late = phone(deps);
      const { code } = await away(late);
      now += APP_CODE_MS;
      expect(await arrive(late, code)).toContain('signin=failed');
      expect(await late.me()).toBeNull();
    });

    it('a stolen code is worth nothing, with no secret or with another one', async () => {
      await sara();
      for (const thiefStartedToo of [false, true]) {
        const app = phone(deps);
        const { code } = await away(app);
        const thief = phone(deps, '6.6.6.6');
        if (thiefStartedToo) await thief.post('/auth/google/app', { back: '/join' });
        await arrive(thief, code);
        expect(await thief.me()).toBeNull();
        expect(await (await thief.get('/auth/me')).json()).not.toHaveProperty('newcomer');
      }
    });

    it("somebody else's code does not sign you in to their account, or out of yours", async () => {
      const [attacker, victim] = [phone(deps, '6.6.6.6'), phone(deps)];
      await signIn(victim, 'omar@example.com', 'Omar');
      const { code } = await away(attacker);
      expect(await arrive(victim, code)).toBe(`${SITE}/join`); // no trip under way: nothing happens
      expect(await victim.me()).toMatchObject({ email: 'omar@example.com' });
      const waiting = phone(deps);
      await waiting.post('/auth/google/app', { back: '/join' });
      expect(await arrive(waiting, (await away(attacker)).code)).toContain('signin=failed');
      expect(await waiting.me()).toBeNull();
    });

    it('the browser never sees the secret, and the secret is not readable by scripts', async () => {
      const app = phone(deps);
      const { link, page } = await away(app);
      const secret = app.jar.get('__Host-hush-app')!.split('.')[0]!;
      expect(secret).toMatch(/^[\w-]{43}$/);
      expect(link.href + page).not.toContain(secret);
      const started = await app.post('/auth/google/app', {});
      expect(started.response.headers.get('Set-Cookie')).toMatch(/HttpOnly; SameSite=Lax; Secure$/);
      expect(JSON.stringify(started.body)).not.toContain(app.jar.get('__Host-hush-app')!.split('.')[0]!);
    });

    it('cancelled, or not the trip we started: back to the app, which says so', async () => {
      for (const change of [(u: URL) => u.searchParams.delete('code'), (u: URL) => u.searchParams.set('state', 'other')]) {
        const app = phone(deps);
        const { code, page } = await away(app, undefined, '/j/ABCD', change);
        expect(code).toBeNull();
        expect(page).toContain('intent://signed-in#Intent');
        expect(await arrive(app, null)).toBe(`${SITE}/j/ABCD?signin=failed`);
      }
      expect(store.count('google_to_app')).toBe(0);
    });

    it('still asks for the password when Google does not run the mailbox', async () => {
      await signIn(phone(deps), 'sara@example.com');
      claims = { ...claims, email: 'sara@example.com' };
      const app = phone(deps);
      expect(await arrive(app, (await away(app)).code)).toBe(`${SITE}/j/ABCD?signin=email`);
      expect(await app.me()).toBeNull();
    });

    it('only comes back to our own pages, and refuses a crooked link', async () => {
      const app = phone(deps);
      expect(await arrive(app, (await away(app, undefined, '//evil.example')).code)).toBe(`${SITE}/join`);
      for (const bad of ['', 'x', '"><script>', 'A'.repeat(64)]) {
        expect((await phone(deps).get(`/auth/google?app=${encodeURIComponent(bad)}`)).status).toBe(503);
      }
    });

    it('a forgotten code is cleaned up', async () => {
      await away(phone(deps));
      expect(store.count('google_to_app')).toBe(1);
      now += APP_CODE_MS;
      await cleanUpAccounts(store.db, now);
      expect(store.count('google_to_app')).toBe(0);
    });
  });

  it('only ever comes back to our own pages', async () => {
    for (const bad of ['//evil.example', 'https://evil.example', '/\\evil.example', '/j/../../x?y']) {
      expect(await trip(phone(deps), bad)).toBe(`${SITE}/join`);
    }
  });
});

describe('the hourly clean-up', () => {
  it('removes unfinished sign-ups, try-counts and old sign-ins, and keeps the accounts', async () => {
    const p = phone(deps);
    await signIn(p);
    await ask(phone(deps), form('omar@example.com'));
    await cleanUpAccounts(store.db, now);
    expect([store.count('requests'), store.count('sessions')]).toEqual([1, 1]); // still valid: kept
    now += DAY + 1;
    await cleanUpAccounts(store.db, now);
    expect([store.count('requests'), store.count('limits')]).toEqual([0, 0]);
    expect(await p.me()).not.toBeNull();
    now += 181 * DAY;
    await cleanUpAccounts(store.db, now);
    expect([store.count('sessions'), store.count('accounts'), store.count('account_secrets')]).toEqual([0, 1, 1]);
  });
});

describe('two-step sign-in', () => {
  const login = (p: ReturnType<typeof phone>) => p.post('/auth/signin', { email: 'sara@example.com', password: PASSWORD, language: 'ar' });

  it('when switched on, the right password only gets a code, and the code signs in', async () => {
    const owner = phone(deps);
    await signIn(owner);
    expect((await owner.post('/auth/security', { twoStep: true })).body).toEqual({ password: true, twoStep: true });
    now += CODE_PAUSE_MS;
    const other = phone(deps);
    const answer = await login(other);
    expect(answer.body).toEqual({ ticket: expect.any(String) });
    expect(other.jar.size).toBe(0);
    expect(await other.me()).toBeNull();
    expect(sent.at(-1)).toMatchObject({ email: 'sara@example.com', language: 'ar' });
    const ticket = answer.body.ticket as string;
    expect((await other.post('/auth/verify', { ticket, code: wrong(sent.at(-1)!.code) })).body).toEqual({ error: 'WRONG_CODE' });
    expect((await other.post('/auth/verify', { ticket, code: sent.at(-1)!.code })).body).toMatchObject({ me: { name: 'Sara' } });
    expect(await owner.me()).not.toBeNull(); // the other phones stay signed in
    expect((await owner.post('/auth/security', { twoStep: false })).body).toEqual({ password: true, twoStep: false });
    expect((await login(phone(deps))).body).toHaveProperty('me');
  });

  it('a wrong password sends no code, and only a signed-in phone can switch it', async () => {
    const owner = phone(deps);
    await signIn(owner);
    await owner.post('/auth/security', { twoStep: true });
    const before = sent.length;
    expect((await phone(deps).post('/auth/signin', { email: 'sara@example.com', password: 'wrong-horse-7' })).status).toBe(401);
    expect(sent).toHaveLength(before);
    expect((await phone(deps).post('/auth/security', { twoStep: false })).status).toBe(401);
    expect((await phone(deps).get('/auth/security')).status).toBe(401);
    expect((await owner.post('/auth/security', { twoStep: 'no' })).body).toMatchObject({ twoStep: true });
    await owner.post('/auth/delete');
    expect(store.count('two_step')).toBe(0);
  });
});

describe('attacks', () => {
  it('a new password makes every other code for that address worthless', async () => {
    await signIn(phone(deps));
    const fresh = { email: 'sara@example.com', password: 'green-horse-8' };
    const first = await ask(phone(deps), fresh, '/auth/reset');
    const second = await ask(phone(deps), { ...fresh, password: 'red-horse-9' }, '/auth/reset');
    expect((await phone(deps).post('/auth/verify', second)).status).toBe(200);
    expect((await phone(deps).post('/auth/verify', first)).body).toEqual({ error: 'CODE_EXPIRED' });
  });

  it('SQL in any field is just text', async () => {
    await signIn(phone(deps));
    const evil = ["' OR 1=1 --", "x'; DROP TABLE accounts; --", '" OR ""="', "sara@example.com' --"];
    for (const text of evil) {
      const p = phone(deps);
      await p.post('/auth/signin', { email: text, password: text });
      await p.post('/auth/signin', { email: 'sara@example.com', password: text });
      await p.post('/auth/verify', { ticket: text, code: text });
      await p.post('/auth/again', { ticket: text });
      p.jar.set('__Host-hush', encodeURIComponent(text));
      expect(await p.me()).toBeNull();
    }
    expect(store.count('accounts')).toBe(1);
  });

  it('wrong types are refused without a server error', async () => {
    const odd: unknown[] = [null, 5, [], {}, true, { toString: 'x' }, 'x'.repeat(5000)];
    for (const value of odd) {
      for (const path of ['create', 'reset', 'signin', 'verify', 'again', 'profile', 'security']) {
        const body = { name: value, birthday: value, email: value, password: value, ticket: value, code: value, twoStep: value };
        const result = await phone(deps).post(`/auth/${path}`, body);
        expect([400, 401, 413, 429], `${path} ${String(JSON.stringify(value)).slice(0, 20)}`).toContain(result.status);
      }
    }
  });

  it('refuses a huge form without reading it all', async () => {
    const result = await phone(deps).post('/auth/signin', { email: 'sara@example.com', password: 'x'.repeat(100_000) });
    expect(result.status).toBe(413);
  });

  it("changing one's own account never touches another", async () => {
    const [sara, omar] = [phone(deps), phone(deps)];
    await signIn(sara);
    await signIn(omar, 'omar@example.com', 'Omar');
    const id = (store.sqlite.prepare("SELECT id FROM accounts WHERE email = 'sara@example.com'").get() as { id: string }).id;
    await omar.post('/auth/profile', { name: 'Hacked', id, account_id: id, email: 'sara@example.com' });
    await omar.post('/auth/security', { twoStep: true, account_id: id });
    await omar.post('/auth/delete', { id, account_id: id, email: 'sara@example.com' });
    expect(await sara.me()).toMatchObject({ name: 'Sara', email: 'sara@example.com' });
    expect(store.count('accounts')).toBe(1);
  });

  it('a new address in the same IPv6 home gives no fresh tries', async () => {
    await signIn(phone(deps));
    const guess = (i: number) => phone(deps, `2001:db8:1:2::${i.toString(16)}`).post('/auth/signin', { email: 'sara@example.com', password: `guess-no-${i}` });
    for (let i = 1; i <= LIMITS.triesPerEmailHour; i++) expect((await guess(i)).status).toBe(401);
    expect((await guess(99)).status).toBe(429);
  });

  it('emails the owner once when wrong passwords keep coming, without saying whose', async () => {
    const mails: string[] = [];
    deps.alert = async (subject, text) => void mails.push(`${subject} ${text}`);
    await signIn(phone(deps));
    for (let i = 0; i < 60; i++) await phone(deps, `9.9.9.${i}`).post('/auth/signin', { email: 'sara@example.com', password: `guess-no-${i}` });
    expect(mails).toHaveLength(1);
    expect(mails[0]).toContain('wrong password');
    expect(mails[0]).not.toMatch(/sara|guess-no/);
  }, 30_000);
});
