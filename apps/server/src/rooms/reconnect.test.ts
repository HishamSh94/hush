// Reconnect: a phone that sleeps, loses Wi-Fi or reloads the page gets its same seat back.
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { boot, type ColyseusTestServer } from '@colyseus/testing';
import type { Room as ClientRoom } from '@colyseus/sdk';
import { MAX_PLAYERS, RECONNECT_SECONDS } from '@hush/shared';
import { createGameServer } from '../app.ts';
import { PartyRoom } from './PartyRoom.ts';

let colyseus: ColyseusTestServer;

beforeAll(async () => {
  colyseus = await boot(createGameServer(), 2601);
});
afterAll(async () => {
  await colyseus.shutdown();
});
afterEach(async () => {
  PartyRoom.reconnectSeconds = RECONNECT_SECONDS;
  await colyseus.cleanup();
});

async function createParty() {
  const tv = await colyseus.sdk.create('party', { role: 'host' });
  const room = colyseus.getRoomById<PartyRoom>(tv.roomId);
  return { tv, room, code: tv.roomId };
}

/** A fake phone. `autoReconnect: false` behaves like a page that was closed or reloaded. */
async function phoneJoin(code: string, name: string, { autoReconnect = true } = {}) {
  const phone = await colyseus.sdk.joinById(code, { name });
  phone.reconnection.minUptime = 0; // same setting the real phone app uses
  phone.reconnection.enabled = autoReconnect;
  return phone;
}

/**
 * Cut the phone's connection the way a lost connection looks (Wi-Fi lost / phone asleep / tab closed).
 * 4010 = Colyseus "may try reconnect": the server holds the seat; the phone retries if allowed.
 */
async function drop(phone: ClientRoom) {
  phone.connection.close(4010, 'simulated drop');
}

async function waitUntil(check: () => boolean, timeoutMs = 3000) {
  const start = Date.now();
  while (!check()) {
    if (Date.now() - start > timeoutMs) throw new Error('Timed out waiting');
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('short drop (page still open)', () => {
  it('marks the player as away, then reconnects automatically into the same seat', async () => {
    const { room, code } = await createParty();
    await phoneJoin(code, 'First');
    const phone = await phoneJoin(code, 'Wobbly Wi-Fi');
    const id = phone.sessionId;
    const reconnected = new Promise<void>((resolve) => phone.onReconnect(() => resolve()));

    await drop(phone);
    await waitUntil(() => room.state.players.get(id)?.connected === false);
    expect(room.state.players.get(id)?.seat).toBe(2); // seat held

    await reconnected;
    await waitUntil(() => room.state.players.get(id)?.connected === true);
    expect(phone.sessionId).toBe(id);
    expect(room.state.players.get(id)?.seat).toBe(2);
    expect(room.state.players.size).toBe(2);
  });

  it('button presses work again after reconnecting', async () => {
    const { tv, code } = await createParty();
    const phone = await phoneJoin(code, 'Presser');
    const reconnected = new Promise<void>((resolve) => phone.onReconnect(() => resolve()));
    await drop(phone);
    await reconnected;

    const onTv = tv.waitForMessage('pressed');
    phone.send('press', { button: 'A', sentAt: 1 });
    expect(await onTv).toMatchObject({ playerId: phone.sessionId, button: 'A' });
  });
});

describe('page reload / phone asleep (re-entry ticket)', () => {
  it('a phone that sleeps 3 seconds gets the same seat, name and leader role back', async () => {
    const { room, code } = await createParty();
    const leader = await phoneJoin(code, 'Sleepy Leader', { autoReconnect: false });
    await phoneJoin(code, 'Other');
    const { sessionId, reconnectionToken } = leader;

    await drop(leader);
    await waitUntil(() => room.state.players.get(sessionId)?.connected === false);
    expect(room.state.leaderId).toBe(sessionId); // still the leader while away
    await sleep(3000);

    const back = await colyseus.sdk.reconnect(reconnectionToken);
    await waitUntil(() => room.state.players.get(sessionId)?.connected === true);
    expect(back.sessionId).toBe(sessionId);
    const me = room.state.players.get(sessionId)!;
    expect([me.name, me.seat]).toEqual(['Sleepy Leader', 1]);
    expect(room.state.leaderId).toBe(sessionId);
    expect(room.state.players.size).toBe(2);
  }, 10_000);

  it('works again after a second drop (the ticket is refreshed)', async () => {
    const { room, code } = await createParty();
    const phone = await phoneJoin(code, 'Twice', { autoReconnect: false });
    const id = phone.sessionId;

    await drop(phone);
    const back = await colyseus.sdk.reconnect(phone.reconnectionToken);
    back.reconnection.enabled = false;
    await drop(back);
    const again = await colyseus.sdk.reconnect(back.reconnectionToken);

    expect(again.sessionId).toBe(id);
    await waitUntil(() => room.state.players.get(id)?.connected === true);
  });
});

describe('when the seat is not held any more', () => {
  it('after the hold time the player is removed and leadership passes on', async () => {
    PartyRoom.reconnectSeconds = 1;
    const { room, code } = await createParty();
    const leader = await phoneJoin(code, 'Gone', { autoReconnect: false });
    const next = await phoneJoin(code, 'Next');
    const token = leader.reconnectionToken;

    await drop(leader);
    await waitUntil(() => room.state.players.size === 1, 3000);
    expect(room.state.leaderId).toBe(next.sessionId);

    // The old ticket no longer works.
    await expect(colyseus.sdk.reconnect(token)).rejects.toBeTruthy();
  });

  it('a kicked phone cannot use its ticket to come back', async () => {
    const { room, code } = await createParty();
    const leader = await phoneJoin(code, 'Boss');
    const victim = await phoneJoin(code, 'Kicked', { autoReconnect: false });
    const token = victim.reconnectionToken;
    const left = new Promise<void>((resolve) => victim.onLeave(() => resolve()));

    leader.send('kick', { playerId: victim.sessionId });
    await left;
    await expect(colyseus.sdk.reconnect(token)).rejects.toBeTruthy();
    expect(room.state.players.has(victim.sessionId)).toBe(false);
  });

  it('a held seat still counts, so a full room stays full while someone is away', async () => {
    const { room, code } = await createParty();
    const phones: ClientRoom[] = [];
    for (let i = 1; i <= MAX_PLAYERS; i++) phones.push(await phoneJoin(code, `P${i}`, { autoReconnect: false }));
    await drop(phones[0]!);
    await waitUntil(() => room.state.players.get(phones[0]!.sessionId)?.connected === false);
    await expect(phoneJoin(code, 'Sneaky')).rejects.toMatchObject({ message: 'ROOM_FULL' });
  });
});
