// Fake TVs and fake phones joining real rooms on a real (test) server.
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { boot, type ColyseusTestServer } from '@colyseus/testing';
import { CLOSE_KICKED, MAX_MESSAGES_PER_SECOND, MAX_PLAYERS, isValidRoomCode } from '@hush/shared';
import { createGameServer } from '../app.ts';
import type { PartyRoom } from './PartyRoom.ts';

let colyseus: ColyseusTestServer;

beforeAll(async () => {
  colyseus = await boot(createGameServer(), 2600);
});
afterAll(async () => {
  await colyseus.shutdown();
});
afterEach(async () => {
  await colyseus.cleanup();
});

/** A TV creates a room; returns the server-side room and the TV's connection. */
async function createParty() {
  const tv = await colyseus.sdk.create<PartyRoom>('party', { role: 'host' });
  const room = colyseus.getRoomById<PartyRoom>(tv.roomId);
  return { tv, room, code: tv.roomId };
}

/** A phone joins by code. */
function phoneJoin(code: string, name: string) {
  return colyseus.sdk.joinById<PartyRoom>(code, { name });
}

/** Waits until `check()` is true (state updates arrive over the network a moment later). */
async function waitUntil(check: () => boolean, timeoutMs = 2000) {
  const start = Date.now();
  while (!check()) {
    if (Date.now() - start > timeoutMs) throw new Error('Timed out waiting for state update');
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Runs a join that should fail and returns the error message (our JoinError). */
async function joinErrorOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    return (error as Error).message;
  }
  throw new Error('Expected the join to fail, but it succeeded');
}

describe('creating a room', () => {
  it('gets a valid 4-letter code that is also the room id', async () => {
    const { room, code } = await createParty();
    expect(isValidRoomCode(code)).toBe(true);
    expect(room.state.code).toBe(code);
    expect(room.state.phase).toBe('lobby');
    expect(room.state.players.size).toBe(0); // the TV is not a player
  });

  it('gives every open room a different code', async () => {
    const codes = new Set<string>();
    for (let i = 0; i < 20; i++) codes.add((await createParty()).code);
    expect(codes.size).toBe(20);
  });
});

describe('joining a room', () => {
  it('seats phones in join order with cleaned names (Arabic too)', async () => {
    const { room, code } = await createParty();
    const sara = await phoneJoin(code, '  Sara ');
    const hisham = await phoneJoin(code, 'هِشام');
    await room.waitForNextPatch();

    const players = [...room.state.players.values()];
    expect(players.map((p) => [p.name, p.seat, p.connected])).toEqual([
      ['Sara', 1, true],
      ['هِشام', 2, true],
    ]);
    expect(room.state.players.get(sara.sessionId)?.id).toBe(sara.sessionId);
    expect(room.state.players.get(hisham.sessionId)?.seat).toBe(2);
  });

  it('the TV sees players appear in its copy of the state', async () => {
    const { tv, room, code } = await createParty();
    await phoneJoin(code, 'Noor');
    await waitUntil(() => tv.state.players?.size === 1);
    expect([...tv.state.players.values()].map((p) => p.name)).toEqual(['Noor']);
    expect(room.state.players.size).toBe(1);
  });

  it('reuses the lowest free seat after someone leaves', async () => {
    const { room, code } = await createParty();
    const a = await phoneJoin(code, 'A');
    await phoneJoin(code, 'B');
    await a.leave();
    await room.waitForNextPatch();
    await phoneJoin(code, 'C');
    await room.waitForNextPatch();
    const seats = Object.fromEntries([...room.state.players.values()].map((p) => [p.name, p.seat]));
    expect(seats).toEqual({ B: 2, C: 1 });
  });
});

describe('join errors', () => {
  it('room not found', async () => {
    // Colyseus reports an unknown room id with its own error; the phone turns it into ROOM_NOT_FOUND.
    // 522 = Colyseus "MATCHMAKE_INVALID_ROOM_ID".
    await expect(phoneJoin('ZZZZ', 'Sara')).rejects.toMatchObject({ code: 522 });
  });

  it('empty name', async () => {
    const { code } = await createParty();
    expect(await joinErrorOf(phoneJoin(code, '   '))).toBe('EMPTY');
  });

  it('name too long', async () => {
    const { code } = await createParty();
    expect(await joinErrorOf(phoneJoin(code, 'A'.repeat(17)))).toBe('TOO_LONG');
  });

  it(`room full after ${MAX_PLAYERS} players`, async () => {
    const { code } = await createParty();
    for (let i = 1; i <= MAX_PLAYERS; i++) await phoneJoin(code, `P${i}`);
    expect(await joinErrorOf(phoneJoin(code, 'One too many'))).toBe('ROOM_FULL');
  });

  it('game already started', async () => {
    const { room, code } = await createParty();
    const leader = await phoneJoin(code, 'Early bird');
    leader.send('start', { gameId: 'quick-tap' });
    await waitUntil(() => room.state.phase === 'playing');
    expect(room.state.phase).toBe('playing');
    expect(await joinErrorOf(phoneJoin(code, 'Latecomer'))).toBe('GAME_STARTED');
  });

  it('a second TV cannot take over an existing room', async () => {
    const { code } = await createParty();
    expect(await joinErrorOf(colyseus.sdk.joinById(code, { role: 'host' }))).toBe('HOST_TAKEN');
  });
});

describe('party leader', () => {
  it('is the first phone to join', async () => {
    const { room, code } = await createParty();
    expect(room.state.leaderId).toBe('');
    const first = await phoneJoin(code, 'First');
    await phoneJoin(code, 'Second');
    expect(room.state.leaderId).toBe(first.sessionId);
  });

  it('passes to the lowest seat when the leader leaves', async () => {
    const { room, code } = await createParty();
    const a = await phoneJoin(code, 'A'); // seat 1, leader
    const b = await phoneJoin(code, 'B'); // seat 2
    const c = await phoneJoin(code, 'C'); // seat 3
    await b.leave();
    await a.leave();
    await waitUntil(() => room.state.players.size === 1);
    expect(room.state.leaderId).toBe(c.sessionId);
    await c.leave();
    await waitUntil(() => room.state.players.size === 0);
    expect(room.state.leaderId).toBe('');
  });

  it('only the leader can start the game (not other phones, not the TV)', async () => {
    const { tv, room, code } = await createParty();
    const leader = await phoneJoin(code, 'Leader');
    const other = await phoneJoin(code, 'Other');

    other.send('start', { gameId: 'quick-tap' });
    tv.send('start', { gameId: 'quick-tap' });
    await sleep(150); // give the server time to handle (and ignore) both
    expect(room.state.phase).toBe('lobby');

    leader.send('start', { gameId: 'quick-tap' });
    await waitUntil(() => room.state.phase === 'playing');
  });

  it('can kick a player, who gets the "kicked" close code and cannot hold the seat', async () => {
    const { room, code } = await createParty();
    const leader = await phoneJoin(code, 'Leader');
    const victim = await phoneJoin(code, 'Victim');
    const closeCode = new Promise<number>((resolve) => victim.onLeave((code) => resolve(code)));

    leader.send('kick', { playerId: victim.sessionId });
    expect(await closeCode).toBe(CLOSE_KICKED);
    await waitUntil(() => room.state.players.size === 1);
    expect(room.state.players.has(victim.sessionId)).toBe(false);
  });

  it('other players cannot kick, and the leader cannot kick themselves', async () => {
    const { room, code } = await createParty();
    const leader = await phoneJoin(code, 'Leader');
    const other = await phoneJoin(code, 'Other');

    other.send('kick', { playerId: leader.sessionId });
    leader.send('kick', { playerId: leader.sessionId });
    leader.send('kick', { playerId: 'nobody' });
    await sleep(150); // give the server time to handle (and ignore) all three

    expect(room.state.players.size).toBe(2);
    expect(room.state.leaderId).toBe(leader.sessionId);
  });
});

describe('button presses', () => {
  it('reach the TV with who pressed which button', async () => {
    const { tv, code } = await createParty();
    const phone = await phoneJoin(code, 'Presser');
    const onTv = tv.waitForMessage('pressed');
    phone.send('press', { button: 'B', sentAt: 123 });
    const event = await onTv;
    expect(event).toMatchObject({ playerId: phone.sessionId, button: 'B' });
    expect(typeof event.at).toBe('number');
  });

  it('send a receipt back to the phone with its own timestamp (for round-trip timing)', async () => {
    const { code } = await createParty();
    const phone = await phoneJoin(code, 'Timer');
    const receipt = phone.waitForMessage('pressAck');
    phone.send('press', { button: 'A', sentAt: 4567.5 });
    expect(await receipt).toEqual({ button: 'A', sentAt: 4567.5 });
  });

  it('ignore unknown buttons, and presses from the TV', async () => {
    const { tv, room, code } = await createParty();
    const phone = await phoneJoin(code, 'Hacker');
    let tvGotPress = false;
    tv.onMessage('pressed', () => (tvGotPress = true));

    phone.send('press', { button: 'Z', sentAt: 1 });
    phone.send('press', { button: { evil: true } });
    tv.send('press', { button: 'A', sentAt: 1 });
    await sleep(150); // give the server time to handle (and ignore) all three
    expect(tvGotPress).toBe(false);
  });

  it(`disconnect a phone that floods more than ${MAX_MESSAGES_PER_SECOND} messages a second`, async () => {
    const { room, code } = await createParty();
    const phone = await phoneJoin(code, 'Spammer');
    const left = new Promise<void>((resolve) => phone.onLeave(() => resolve()));
    for (let i = 0; i < MAX_MESSAGES_PER_SECOND * 3; i++) phone.send('press', { button: 'A', sentAt: i });
    await left;
    await waitUntil(() => room.state.players.get(phone.sessionId)?.connected !== true);
  });
});

describe('when the TV leaves', () => {
  it('closes the room and frees its code', async () => {
    const { tv, code } = await createParty();
    const phone = await phoneJoin(code, 'Sara');
    const phoneLeft = new Promise<void>((resolve) => phone.onLeave(() => resolve()));
    await tv.leave();
    await phoneLeft;
    await expect(phoneJoin(code, 'Late')).rejects.toThrow();
  });
});
