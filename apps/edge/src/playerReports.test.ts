/// <reference types="node" />
// "Report a player", and a removal that lasts until the room closes.
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { cleanUpAccounts, handleAccounts, ready, type AccountDb, type AccountDeps, type AccountStatement } from './accounts.ts';
import { setup, type FakePhone } from './fakes.ts';
import { EDGE_GAMES } from './games.ts';
import { OPEN_MAX, markPlayerReport, playerReports, savePlayerReport } from './playerReports.ts';

const DAY = 86_400_000;

function party() {
  const room = setup(EDGE_GAMES);
  const join = (name: string, account = '') => room.connect({ role: 'player', name, account });
  return { ...room, join };
}

describe('remove and block', () => {
  it('a blocked account stays out, under another name and after a server restart; others can join', () => {
    const p = party();
    const [sara, omar] = [p.join('Sara', 'a-sara'), p.join('Omar', 'a-omar')];
    p.say(sara, { type: 'kick', playerId: omar.id, block: true });
    expect(omar.closedWith).toBe(4100);
    expect(p.join('Somebody', 'a-omar').error()).toBe('BLOCKED');
    expect(p.join('Lina', 'a-lina').error()).toBeUndefined();
    const again = setup(EDGE_GAMES, p.saves.at(-1));
    expect(again.connect({ role: 'player', name: 'Omar', account: 'a-omar' }).error()).toBe('BLOCKED');
  });
  it('a plain removal lets them come back (a phone that got stuck)', () => {
    const p = party();
    const [sara, omar] = [p.join('Sara', 'a-sara'), p.join('Omar', 'a-omar')];
    p.say(sara, { type: 'kick', playerId: omar.id });
    expect(p.join('Omar', 'a-omar').error()).toBeUndefined();
  });
  it('only the leader can, and never against the leader\'s own account', () => {
    const p = party();
    const [sara, omar, second] = [p.join('Sara', 'a-sara'), p.join('Omar', 'a-omar'), p.join('Sara 2', 'a-sara')];
    p.say(omar, { type: 'kick', playerId: second.id, block: true });
    expect(second.closedWith).toBeNull();
    p.say(sara, { type: 'kick', playerId: second.id, block: true });
    expect(second.closedWith).toBe(4100);
    expect(p.join('Sara 2', 'a-sara').error()).toBeUndefined();
  });
  it('people without an account (at home) are not all blocked together', () => {
    const p = party();
    const [sara, omar] = [p.join('Sara'), p.join('Omar')];
    p.say(sara, { type: 'kick', playerId: omar.id, block: true });
    expect(p.join('Lina').error()).toBeUndefined();
  });
  it('no screen ever gets an account', () => {
    const p = party();
    const phones: FakePhone[] = [p.join('Sara', 'a-sara'), p.join('Omar', 'a-omar'), p.tv];
    p.say(phones[0]!, { type: 'kick', playerId: phones[1]!.id, block: true });
    for (const phone of phones) expect(JSON.stringify(phone.messages)).not.toMatch(/a-sara|a-omar/);
  });
});

describe('report a player', () => {
  it('goes to the owner once for each player who reports', () => {
    const p = party();
    const [sara, omar, lina] = [p.join('Sara', 'a-sara'), p.join('Omar', 'a-omar'), p.join('Lina', 'a-lina')];
    p.say(omar, { type: 'reportPlayer', playerId: sara.id, reason: 'name' });
    p.say(omar, { type: 'reportPlayer', playerId: sara.id, reason: 'bullying' });
    p.say(lina, { type: 'reportPlayer', playerId: sara.id, reason: 'texts' });
    expect(p.playerReports).toEqual([{ account: 'a-sara', name: 'Sara', reason: 'name' }, { account: 'a-sara', name: 'Sara', reason: 'texts' }]);
  });
  it('ignores nonsense', () => {
    const p = party();
    const [sara, omar] = [p.join('Sara', 'a-sara'), p.join('Omar', 'a-omar')];
    for (const bad of [{ playerId: omar.id, reason: 'name' }, { playerId: 'p99', reason: 'name' }, { playerId: sara.id, reason: 'x' }, { reason: 'name' }]) p.say(omar, { type: 'reportPlayer', ...bad });
    p.say(p.tv, { type: 'reportPlayer', playerId: sara.id, reason: 'name' });
    expect(p.playerReports).toEqual([]);
  });
});

describe('the reports the owner sees', () => {
  const now = Date.parse('2027-01-02T12:00:00Z');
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
    for (const id of ['sara', 'omar']) {
      sqlite.prepare('INSERT INTO accounts (id, email, name, created_at, seen_at) VALUES (?, ?, ?, 1, 2)').run(id, `${id}@example.com`, id);
      const hash = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id))).toString('hex');
      sqlite.prepare('INSERT INTO sessions (token_hash, account_id, renewed_at, expires_at) VALUES (?, ?, ?, ?)').run(hash, id, now, now + 400 * DAY);
    }
    return { db, sqlite };
  }

  it('newest first, can be marked as done, and unknown accounts are not kept', async () => {
    const { db } = await accounts();
    await savePlayerReport(db, { account: 'sara', name: 'Bad name', reason: 'name' }, now);
    await savePlayerReport(db, { account: 'omar', name: 'عمر', reason: 'bullying' }, now + 1);
    await savePlayerReport(db, { account: 'gone', name: 'X', reason: 'name' }, now);
    const [first, second] = await playerReports(db);
    expect(first).toEqual({ id: first!.id, name: 'عمر', reason: 'bullying', at: now + 1, status: 'open', account: 'omar', email: 'omar@example.com' });
    await markPlayerReport(db, second!.id, 'done');
    expect((await playerReports(db)).map((r) => r.status)).toEqual(['open', 'done']);
  });
  it('one account cannot fill the list', async () => {
    const { db } = await accounts();
    for (let i = 0; i < OPEN_MAX + 5; i++) await savePlayerReport(db, { account: 'sara', name: 'S', reason: 'other' }, now);
    expect(await playerReports(db)).toHaveLength(OPEN_MAX);
  });
  it('go with the account, and after 90 days', async () => {
    const { db, sqlite } = await accounts();
    await savePlayerReport(db, { account: 'sara', name: 'S', reason: 'name' }, now);
    await savePlayerReport(db, { account: 'omar', name: 'O', reason: 'name' }, now);
    const deps: AccountDeps = { db, now: () => now, sendCode: null, google: null, pages: 'https://hushparty.app' };
    await handleAccounts(new Request('https://hushparty.app/auth/delete', { method: 'POST', headers: { Cookie: '__Host-hush=sara', Origin: 'https://hushparty.app' } }), deps);
    expect(sqlite.prepare('SELECT account_id FROM player_reports').all()).toMatchObject([{ account_id: 'omar' }]);
    await cleanUpAccounts(db, now + 90 * DAY - 1);
    expect(await playerReports(db)).toHaveLength(1);
    await cleanUpAccounts(db, now + 90 * DAY);
    expect(sqlite.prepare('SELECT * FROM player_reports').all()).toEqual([]);
  });
});
