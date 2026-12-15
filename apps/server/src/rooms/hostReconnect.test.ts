// TV refresh: the room survives while the TV page reloads or its Wi-Fi blips.
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { boot, type ColyseusTestServer } from '@colyseus/testing';
import { RECONNECT_SECONDS } from '@hush/shared';
import { createGameServer } from '../app.ts';
import { PartyRoom } from './PartyRoom.ts';

let colyseus: ColyseusTestServer;

beforeAll(async () => {
  colyseus = await boot(createGameServer(), 2603);
});
afterAll(async () => {
  await colyseus.shutdown();
});
afterEach(async () => {
  PartyRoom.reconnectSeconds = RECONNECT_SECONDS;
  await colyseus.cleanup();
});

/** A TV with automatic reconnection off: behaves like a page being refreshed. */
async function setup() {
  const tv = await colyseus.sdk.create('party', { role: 'host' });
  tv.reconnection.enabled = false;
  const room = colyseus.getRoomById<PartyRoom>(tv.roomId);
  const phone = await colyseus.sdk.joinById(tv.roomId, { name: 'Player' });
  return { tv, room, phone, code: tv.roomId };
}

async function waitUntil(check: () => boolean, timeoutMs = 3000) {
  const start = Date.now();
  while (!check()) {
    if (Date.now() - start > timeoutMs) throw new Error('Timed out waiting');
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

describe('TV refresh', () => {
  it('keeps the room and its players while the TV is away, and tells the phones', async () => {
    const { tv, room, phone } = await setup();
    tv.connection.close(4010, 'page refresh');

    await waitUntil(() => room.state.hostConnected === false);
    await waitUntil(() => phone.state.hostConnected === false);
    expect(room.state.players.has(phone.sessionId)).toBe(true);
  });

  it('the refreshed TV gets the same room back and receives presses again', async () => {
    const { tv, room, phone, code } = await setup();
    const token = tv.reconnectionToken;
    tv.connection.close(4010, 'page refresh');
    await waitUntil(() => room.state.hostConnected === false);

    const back = await colyseus.sdk.reconnect(token);
    expect(back.roomId).toBe(code);
    await waitUntil(() => room.state.hostConnected === true);
    await waitUntil(() => back.state?.players?.get(phone.sessionId)?.name === 'Player');

    const pressed = back.waitForMessage('pressed');
    phone.send('press', { button: 'B', sentAt: 1 });
    expect(await pressed).toMatchObject({ playerId: phone.sessionId, button: 'B' });
  });

  it('nobody else can take the TV spot while it is held', async () => {
    const { tv, room, code } = await setup();
    tv.connection.close(4010, 'page refresh');
    await waitUntil(() => room.state.hostConnected === false);
    await expect(colyseus.sdk.joinById(code, { role: 'host' })).rejects.toMatchObject({ message: 'HOST_TAKEN' });
  });

  it('if the TV does not come back in time, the room closes and phones are told', async () => {
    PartyRoom.reconnectSeconds = 1;
    const { tv, phone } = await setup();
    const phoneLeft = new Promise<number>((resolve) => phone.onLeave((code) => resolve(code)));
    tv.connection.close(4010, 'TV switched off');
    expect(typeof (await phoneLeft)).toBe('number');
  });
});
