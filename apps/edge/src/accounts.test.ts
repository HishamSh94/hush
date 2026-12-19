/// <reference types="node" />
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  CODE_PAUSE_MS,
  CODE_TRIES,
  CODE_VALID_MS,
  LIMITS,
  cleanEmail,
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

async function signIn(p: ReturnType<typeof phone>, email = 'sara@example.com', name?: string) {
  now += CODE_PAUSE_MS;
  expect((await p.post('/auth/code', { email })).status).toBe(200);
  const result = await p.post('/auth/verify', { email, code: sent.at(-1)!.code, name });
  expect(result.status).toBe(200);
  return result;
}

const wrong = (code: string) => (code === '000000' ? '000001' : '000000');

describe('email codes', () => {
  it('creates an account and keeps the phone signed in', async () => {
    const p = phone(deps);
    expect(await p.me()).toBeNull();
    await p.post('/auth/code', { email: '  Sara@Example.com ', language: 'ar' });
    expect(sent).toEqual([{ email: 'sara@example.com', code: expect.stringMatching(/^\d{6}$/), language: 'ar' }]);
    const done = await p.post('/auth/verify', { email: 'sara@example.com', code: sent[0]!.code, name: 'Sara' });
    expect(done.body).toEqual({ me: { email: 'sara@example.com', name: 'Sara', avatar: null } });
    expect(await p.me()).toEqual({ email: 'sara@example.com', name: 'Sara', avatar: null });
    expect(await isSignedIn(p.request('/rooms/ABCD'), deps)).toBe(true);
    expect(await isSignedIn(phone(deps).request('/rooms/ABCD'), deps)).toBe(false);
  });

  it('signs the same email in on a second phone, keeping the name', async () => {
    await signIn(phone(deps), 'sara@example.com', 'Sara');
    const second = await signIn(phone(deps), 'SARA@example.com', 'Someone else');
    expect(second.body).toMatchObject({ me: { name: 'Sara' } });
    expect(store.count('accounts')).toBe(1);
    expect(store.count('sessions')).toBe(2);
  });

  it('accepts digits typed on an Arabic keyboard', async () => {
    const p = phone(deps);
    await p.post('/auth/code', { email: 'a@b.co' });
    const arabic = sent[0]!.code.replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]!);
    expect((await p.post('/auth/verify', { email: 'a@b.co', code: arabic })).status).toBe(200);
  });

  it('a code works once', async () => {
    const p = phone(deps);
    await p.post('/auth/code', { email: 'a@b.co' });
    const { code } = sent[0]!;
    await p.post('/auth/verify', { email: 'a@b.co', code });
    expect((await phone(deps).post('/auth/verify', { email: 'a@b.co', code })).body).toEqual({ error: 'CODE_EXPIRED' });
  });

  it('a code stops working after 10 minutes', async () => {
    const p = phone(deps);
    await p.post('/auth/code', { email: 'a@b.co' });
    now += CODE_VALID_MS;
    expect((await p.post('/auth/verify', { email: 'a@b.co', code: sent[0]!.code })).body).toEqual({ error: 'CODE_EXPIRED' });
  });

  it('after too many wrong tries even the right code is refused', async () => {
    const p = phone(deps);
    await p.post('/auth/code', { email: 'a@b.co' });
    const { code } = sent[0]!;
    for (let i = 0; i < CODE_TRIES; i++) {
      expect((await p.post('/auth/verify', { email: 'a@b.co', code: wrong(code) })).body).toEqual({ error: 'WRONG_CODE' });
    }
    expect((await p.post('/auth/verify', { email: 'a@b.co', code })).body).toEqual({ error: 'CODE_EXPIRED' });
    expect(await p.me()).toBeNull();
  });

  it("one person's code does not open another account", async () => {
    const p = phone(deps);
    await p.post('/auth/code', { email: 'me@b.co' });
    const mine = sent[0]!.code;
    await p.post('/auth/code', { email: 'victim@b.co' });
    const victims = sent[1]!.code;
    if (mine !== victims) {
      expect((await p.post('/auth/verify', { email: 'victim@b.co', code: mine })).body).toEqual({ error: 'WRONG_CODE' });
    }
  });

  it('a new code replaces the old one', async () => {
    const p = phone(deps);
    await p.post('/auth/code', { email: 'a@b.co' });
    now += CODE_PAUSE_MS;
    await p.post('/auth/code', { email: 'a@b.co' });
    const [old, fresh] = sent.map((s) => s.code);
    if (old !== fresh) expect((await p.post('/auth/verify', { email: 'a@b.co', code: old })).body).toEqual({ error: 'WRONG_CODE' });
    expect((await p.post('/auth/verify', { email: 'a@b.co', code: fresh })).status).toBe(200);
  });

  it('limits how many codes one address gets', async () => {
    const p = phone(deps);
    await p.post('/auth/code', { email: 'a@b.co' });
    expect((await p.post('/auth/code', { email: 'a@b.co' })).status).toBe(429); // at once
    for (let i = 1; i < LIMITS.codesPerEmailHour; i++) {
      now += CODE_PAUSE_MS;
      expect((await p.post('/auth/code', { email: 'a@b.co' })).status).toBe(200);
    }
    now += CODE_PAUSE_MS;
    expect((await p.post('/auth/code', { email: 'a@b.co' })).body).toEqual({ error: 'TOO_MANY' });
    expect(sent).toHaveLength(LIMITS.codesPerEmailHour);
    now += 3_600_000;
    expect((await p.post('/auth/code', { email: 'a@b.co' })).status).toBe(200);
  });

  it('limits one internet address, but a full party at one home gets in', async () => {
    for (let i = 0; i < LIMITS.codesPerAddressHour; i++) {
      expect((await phone(deps).post('/auth/code', { email: `p${i}@b.co` })).status).toBe(200);
    }
    expect((await phone(deps).post('/auth/code', { email: 'more@b.co' })).status).toBe(429);
    expect((await phone(deps, '5.6.7.8').post('/auth/code', { email: 'more@b.co' })).status).toBe(200);
  });

  it('refuses what is not an email address', async () => {
    for (const email of ['', 'sara', 'sara@home', 'a b@c.com', 'a@b.co\nBcc: x@y.com', '<a@b.co>', 'a@b.co,c@d.co', 5, null]) {
      expect(cleanEmail(email)).toBeNull();
    }
    expect((await phone(deps).post('/auth/code', { email: 'sara' })).body).toEqual({ error: 'BAD_EMAIL' });
  });

  it('can be asked again at once when the email could not be sent', async () => {
    const working = deps.sendCode;
    deps.sendCode = async () => {
      throw new Error('mail is down');
    };
    expect((await phone(deps).post('/auth/code', { email: 'a@b.co' })).body).toEqual({ error: 'SEND_FAILED' });
    deps.sendCode = working;
    expect((await phone(deps).post('/auth/code', { email: 'a@b.co' })).status).toBe(200);
  });

  it('leaves out a name that is not allowed in a room', async () => {
    const result = await signIn(phone(deps), 'a@b.co', 'x'.repeat(40));
    expect(result.body).toMatchObject({ me: { name: null } });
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
    const everything = JSON.stringify(['accounts', 'sessions', 'codes', 'limits'].map((t) => store.sqlite.prepare(`SELECT * FROM ${t}`).all()));
    expect(everything).not.toContain(token);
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
    await signIn(b);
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
    await signIn(b, 'sara@example.com');
    await signIn(other, 'omar@example.com', 'Omar');
    now += CODE_PAUSE_MS;
    await a.post('/auth/code', { email: 'sara@example.com' });
    expect((await a.post('/auth/delete')).status).toBe(200);
    expect(await a.me()).toBeNull();
    expect(await b.me()).toBeNull();
    expect(await other.me()).toMatchObject({ name: 'Omar' });
    const everything = JSON.stringify(['accounts', 'sessions', 'codes', 'limits'].map((t) => store.sqlite.prepare(`SELECT * FROM ${t}`).all()));
    expect(everything).not.toContain('sara');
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

  it('signs in and comes back to the room', async () => {
    const p = phone(deps);
    expect(await trip(p)).toBe(`${SITE}/j/ABCD`);
    expect(await p.me()).toEqual({ email: 'sara@gmail.com', name: 'سارة', avatar: null });
    expect(asked?.get('code_verifier')).toMatch(/^[\w-]{43}$/);
    expect(asked?.get('client_secret')).toBe('secret');
  });

  it('finds the same account again, even after the Google email changed', async () => {
    await trip(phone(deps));
    claims.email = 'new@gmail.com';
    await trip(phone(deps));
    expect(store.count('accounts')).toBe(1);
  });

  it('opens the account made with an email code for the same Gmail address', async () => {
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

  it('only ever comes back to our own pages', async () => {
    for (const bad of ['//evil.example', 'https://evil.example', '/\\evil.example', '/j/../../x?y']) {
      expect(await trip(phone(deps), bad)).toBe(`${SITE}/join`);
    }
  });
});
