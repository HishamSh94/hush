/// <reference types="node" />
// Hush Pro (DECISIONS #46): the free limits, who leads, and Pro given by the owner.
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { ALL_ON, ALWAYS_FREE, FREE_PLAYERS, MAX_PLAYERS, RECONNECT_SECONDS, WEEKLY_FREE, freeGames, gamesOfWeek, weekOf, weekStart, weeklyChoices, type Controls } from '@hush/shared';
import { cleanUpAccounts, handleAccounts, playerOf, ready, type AccountDb, type AccountDeps, type AccountStatement } from './accounts.ts';
import { applyChange, cleanControls, infos, readChange } from './controls.ts';
import { flush, setup as setupWith } from './fakes.ts';
import { EDGE_GAMES } from './games.ts';
import { KEEP_ENDED_MS, answerPro, readProRequest } from './proGifts.ts';
import { LEADER_AWAY_MS, PRO_GRACE_MS, type SavedRoom } from './room.ts';

const DAY = 86_400_000;
const GAMES = infos(EDGE_GAMES);
const LIMITED: Controls = { ...ALL_ON, limits: true, weekly: { [weekOf(1_000_000)]: ['stopwatch', 'tap-rush'] } };
const LATER = 1_000_000 + 30 * DAY;

function party(controls: Controls = LIMITED, saved?: SavedRoom) {
  const room = setupWith(EDGE_GAMES, saved);
  room.room.setControls(controls);
  const join = (name: string, proUntil = 0) => room.connect({ role: 'player', name, proUntil });
  return { ...room, join, now: () => room.tv.state() };
}

describe('the games of the week', () => {
  it('change in the night from Saturday to Sunday, Jordan time', () => {
    const sunday = Date.parse('2027-01-03T00:00:00+03:00');
    expect(weekOf(sunday)).toBe(weekOf(sunday - 1) + 1);
    expect(weekStart(weekOf(sunday + 3 * DAY))).toBe(sunday);
  });
  it('without a choice: two others every week, each game gets its turn, all playable by four', () => {
    const seen = new Set<string>();
    for (let week = 3000; week < 3020; week++) {
      const two = gamesOfWeek(ALL_ON, GAMES, week);
      expect(new Set(two).size).toBe(WEEKLY_FREE);
      expect(gamesOfWeek(ALL_ON, GAMES, week + 1).some((g) => two.includes(g))).toBe(false);
      two.forEach((g) => seen.add(g));
    }
    expect([...seen].sort()).toEqual(weeklyChoices(GAMES));
    expect(seen.has(ALWAYS_FREE)).toBe(false);
  });
  it('the owner chooses them, and a game that is switched off is replaced', () => {
    const week = weekOf(Date.now());
    const change = readChange({ set: 'weekly', week, games: ['jakaroo', 'stopwatch'] }, EDGE_GAMES)!;
    const now = applyChange({ ...ALL_ON, weekly: { [week - 5]: ['tap-rush', 'jakaroo'] } }, change, EDGE_GAMES) as Controls;
    expect(now.weekly).toEqual({ [week]: ['jakaroo', 'stopwatch'] });
    expect(freeGames(now, GAMES, Date.now())).toEqual([ALWAYS_FREE, 'jakaroo', 'stopwatch']);
    const off = { ...now, off: { games: ['jakaroo'], categories: {} } };
    expect(gamesOfWeek(off, GAMES, week)).toHaveLength(WEEKLY_FREE);
    expect(gamesOfWeek(off, GAMES, week)).not.toContain('jakaroo');
    expect(applyChange(now, { set: 'weekly', week, games: [] }, EDGE_GAMES)).toEqual(ALL_ON);
  });
  it('refuses wrong choices, and old saved switches still work', () => {
    for (const games of [['jakaroo'], ['jakaroo', 'jakaroo'], ['jakaroo', 'chess'], [ALWAYS_FREE, 'jakaroo'], 'jakaroo']) expect(readChange({ set: 'weekly', week: 1, games }, EDGE_GAMES)).toBeNull();
    expect(readChange({ set: 'limits', on: 'yes' }, EDGE_GAMES)).toBeNull();
    expect(cleanControls({ off: ALL_ON.off, notice: null } as unknown as Controls, EDGE_GAMES)).toEqual(ALL_ON);
  });
});

describe('a room without Pro', () => {
  it('while the limits are off: every game and twelve players, as before', async () => {
    const p = party(ALL_ON);
    const ali = p.join('Ali');
    for (let i = 2; i <= MAX_PLAYERS; i++) expect(p.join(`P ${i}`).error()).toBeUndefined();
    expect(p.join('Late').error()).toBe('ROOM_FULL');
    p.say(ali, { type: 'start', gameId: 'fake-facts' });
    await flush();
    expect(p.now()).toMatchObject({ phase: 'playing', free: null });
  });
  it('four players, Quick Quiz and the two games of the week', async () => {
    const p = party();
    const ali = p.join('Ali');
    for (let i = 2; i <= FREE_PLAYERS; i++) p.join(`P ${i}`);
    expect(p.join('Fifth').error()).toBe('ROOM_FULL_FREE');
    await flush();
    expect(p.now().free).toEqual({ games: [ALWAYS_FREE, 'stopwatch', 'tap-rush'], players: FREE_PLAYERS });
    p.say(ali, { type: 'vote', gameId: 'fake-facts' });
    p.say(ali, { type: 'start', gameId: 'fake-facts' });
    await flush();
    expect(p.now()).toMatchObject({ phase: 'lobby', votes: {} });
    p.say(ali, { type: 'start', gameId: 'tap-rush' });
    await flush();
    expect(p.now().phase).toBe('playing');
  });
  it('a test room has the limits while nobody else does', async () => {
    const p = setupWith(EDGE_GAMES);
    const core = new (p.room.constructor as new (...a: unknown[]) => typeof p.room)('EFGH', p.clock, EDGE_GAMES);
    const tv = { messages: [] as { t: string; s?: { free: unknown } }[], send(m: never) { this.messages.push(m); }, close() {} };
    core.connect(tv, { role: 'host', tryFree: true });
    expect(tv.messages.find((m) => m.t === 'state')!.s!.free).toMatchObject({ players: FREE_PLAYERS });
  });
});

describe('a player with Pro', () => {
  it('can be the fifth, opens everything for everybody, and leads', async () => {
    const p = party();
    const ali = p.join('Ali');
    for (let i = 2; i <= FREE_PLAYERS; i++) p.join(`P ${i}`);
    const sara = p.join('Sara', LATER);
    await flush();
    expect(p.now()).toMatchObject({ leaderId: sara.id, free: null });
    expect(p.now().players.filter((x) => x.pro).map((x) => x.name)).toEqual(['Sara']);
    for (let i = 6; i <= MAX_PLAYERS; i++) expect(p.join(`P ${i}`).error()).toBeUndefined();
    p.say(sara, { type: 'makeLeader', playerId: ali.id });
    await flush();
    expect(p.now().leaderId).toBe(sara.id);
    p.say(sara, { type: 'start', gameId: 'fake-facts' });
    await flush();
    expect(p.now().phase).toBe('playing');
  });
  it('an ended Pro does not count', () => {
    const p = party();
    for (let i = 1; i <= FREE_PLAYERS; i++) p.join(`P ${i}`);
    expect(p.join('Old', 999_999).error()).toBe('ROOM_FULL_FREE');
  });
  it('two with Pro: the first one leads, and can hand it to the other', async () => {
    const p = party();
    const sara = p.join('Sara', LATER);
    const omar = p.join('Omar', LATER);
    await flush();
    expect(p.now().leaderId).toBe(sara.id);
    p.say(sara, { type: 'makeLeader', playerId: omar.id });
    await flush();
    expect(p.now().leaderId).toBe(omar.id);
    p.say(omar, { type: 'leave' });
    await flush();
    expect(p.now().leaderId).toBe(sara.id);
  });
  it('phone off: somebody stands in, everything stays open, and they get the lead back', async () => {
    const p = party();
    const ali = p.join('Ali');
    const sara = p.join('Sara', LATER);
    p.drop(sara);
    await p.wait(LEADER_AWAY_MS + 10_000);
    expect(p.now()).toMatchObject({ leaderId: ali.id, free: null });
    p.connect({ role: 'rejoin', ticket: sara.ticket(), proUntil: LATER });
    await flush();
    expect(p.now().leaderId).toBe(sara.id);
  });
  it('left for good: the limits are back, but a running game goes on', async () => {
    const p = party();
    for (let i = 1; i <= 5; i++) p.join(`P ${i}`, i === 1 ? LATER : 0);
    const ticket = p.tv.state().leaderId;
    p.room.message(ticket, JSON.stringify({ type: 'start', gameId: 'fake-facts' }));
    p.room.message(ticket, JSON.stringify({ type: 'leave' }));
    await flush();
    expect(p.now().phase).toBe('playing');
    expect(p.now().free).toMatchObject({ players: FREE_PLAYERS });
  });
  it('got Pro during the party: reconnecting is enough. It runs out: the evening goes on, not forever', async () => {
    const p = party();
    p.join('Ali');
    const sara = p.join('Sara');
    const until = p.clock.now() + 60_000;
    p.drop(sara);
    const back = p.connect({ role: 'rejoin', ticket: sara.ticket(), proUntil: until });
    await flush();
    expect(p.now()).toMatchObject({ leaderId: sara.id, free: null });
    await p.wait(10 * 60_000);
    p.say(back, { type: 'avatar', avatar: 'cat' });
    p.room.setControls(LIMITED);
    await flush();
    expect(p.now().free).toBeNull();
    await p.wait(PRO_GRACE_MS);
    p.room.setControls(LIMITED);
    await flush();
    expect(p.now().free).not.toBeNull();
  });
  it('survives a server restart', async () => {
    const before = party();
    before.join('Ali');
    const sara = before.join('Sara', LATER);
    await flush();
    const after = setupWith(EDGE_GAMES, before.saves.at(-1));
    after.room.setControls(LIMITED);
    const tv = after.connect({ role: 'rejoin', ticket: before.tv.ticket() });
    await flush();
    expect(tv.state()).toMatchObject({ leaderId: sara.id, free: null });
    await after.wait(RECONNECT_SECONDS * 1000 + 5000); // nobody came back: no Pro in the room any more
    expect(tv.state().free).not.toBeNull();
  });
});

describe('Pro given by the owner', () => {
  let now = Date.parse('2027-01-02T12:00:00Z');
  async function accounts() {
    const sqlite = new DatabaseSync(':memory:');
    const statement = (sql: string, values: unknown[] = []): AccountStatement => ({
      bind: (...v) => statement(sql, v),
      first: async <T>() => (sqlite.prepare(sql).get(...(values as string[])) as T | undefined) ?? null,
      all: async <T>() => ({ results: sqlite.prepare(sql).all(...(values as string[])) as T[] }),
      run: async () => sqlite.prepare(sql).run(...(values as string[])),
    });
    const db: AccountDb = { prepare: (sql) => statement(sql), batch: async (all) => { for (const s of all) await s.run(); } };
    await ready(db);
    const add = async (id: string, email: string, google: string | null) => {
      sqlite.prepare('INSERT INTO accounts (id, email, google_id, name, created_at, seen_at) VALUES (?, ?, ?, ?, 1, 2)').run(id, email, google, id);
      sqlite.prepare('INSERT INTO account_secrets (account_id, password) VALUES (?, ?)').run(id, google ? null : 'scrypt$');
      const hash = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id))).toString('hex');
      sqlite.prepare('INSERT INTO sessions (token_hash, account_id, renewed_at, expires_at) VALUES (?, ?, ?, ?)').run(hash, id, now, now + 400 * DAY);
    };
    await add('sara', 'sara@gmail.com', 'g1');
    await add('omar', 'omar_x@example.com', null);
    const deps: AccountDeps = { db, now: () => now, sendCode: null, google: null, pages: 'https://hushparty.app' };
    const request = (id: string, path = '/auth/me', method = 'GET') => new Request(`https://hushparty.app${path}`, { method, headers: { Cookie: `__Host-hush=${id}`, Origin: 'https://hushparty.app' } });
    const ask = async (raw: unknown) => answerPro(db, readProRequest(raw, now)!, now);
    return { db, deps, request, ask, sqlite };
  }

  it('finds accounts by a part of the address, made with Google or by email', async () => {
    const { ask } = await accounts();
    expect((await ask({ pro: 'find', email: ' SARA@ ' }))!.found).toMatchObject([{ id: 'sara', google: true, password: false, until: null }]);
    expect((await ask({ pro: 'find', email: 'omar' }))!.found).toMatchObject([{ id: 'omar', google: false, password: true }]);
    expect((await ask({ pro: 'find', email: '%%' }))!.found).toEqual([]);
    expect((await ask({ pro: 'find', email: 'r_x' }))!.found).toHaveLength(1);
  });
  it('a week, then a month more, then an exact day; the player and the rooms know', async () => {
    const { ask, deps, request } = await accounts();
    await ask({ pro: 'give', id: 'sara', period: 'week' });
    const two = await ask({ pro: 'give', id: 'sara', period: 'month' });
    expect(two!.given).toMatchObject([{ id: 'sara', until: now + 37 * DAY, givenAt: now }]);
    expect(await playerOf(request('sara'), deps)).toEqual({ id: 'sara', proUntil: now + 37 * DAY });
    expect(await playerOf(request('omar'), deps)).toEqual({ id: 'omar', proUntil: 0 });
    expect(await playerOf(request('nobody'), deps)).toBeNull();
    expect(await (await handleAccounts(request('sara'), deps)).json()).toMatchObject({ me: { proUntil: now + 37 * DAY } });
    expect((await ask({ pro: 'give', id: 'sara', until: now + DAY }))!.given[0]!.until).toBe(now + DAY);
    now += 2 * DAY;
    expect(await playerOf(request('sara'), deps)).toEqual({ id: 'sara', proUntil: 0 });
    // Given again after it ended: counted from today.
    expect((await ask({ pro: 'give', id: 'sara', period: 'day' }))!.given).toMatchObject([{ until: now + DAY, givenAt: now }]);
  });
  it('can be taken back, goes with the account, and old ones are forgotten', async () => {
    const { ask, db, deps, request, sqlite } = await accounts();
    await ask({ pro: 'give', id: 'sara', period: 'year' });
    expect((await ask({ pro: 'remove', id: 'sara' }))!.given).toEqual([]);
    expect(await ask({ pro: 'give', id: 'gone', period: 'day' })).toBeNull();
    await ask({ pro: 'give', id: 'sara', period: 'year' });
    await ask({ pro: 'give', id: 'omar', period: 'day' });
    await handleAccounts(request('sara', '/auth/delete', 'POST'), deps);
    expect((await ask({ pro: 'list' }))!.given.map((a) => a.id)).toEqual(['omar']);
    await cleanUpAccounts(db, now + DAY + KEEP_ENDED_MS);
    expect(sqlite.prepare('SELECT * FROM pro_gifts').all()).toEqual([]);
  });
  it('refuses nonsense', () => {
    for (const bad of [null, {}, { pro: 'find', email: 'a' }, { pro: 'give', id: 'x' }, { pro: 'give', id: 'x', period: 'toString' }, { pro: 'give', id: 'x', until: now - 1 }, { pro: 'give', id: 'x', until: now + 99 * 365 * DAY }, { pro: 'remove' }, { pro: 'other', id: 'x' }])
      expect(readProRequest(bad, now), JSON.stringify(bad)).toBeNull();
  });
});
