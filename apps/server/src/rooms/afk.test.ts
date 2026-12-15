// AFK: the phone reports when the player leaves the game page; the TV sees it and a count.
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { boot, type ColyseusTestServer } from '@colyseus/testing';
import { createGameServer } from '../app.ts';
import type { PartyRoom } from './PartyRoom.ts';

let colyseus: ColyseusTestServer;

beforeAll(async () => {
  colyseus = await boot(createGameServer(), 2602);
});
afterAll(async () => {
  await colyseus.shutdown();
});
afterEach(async () => {
  await colyseus.cleanup();
});

async function setup() {
  const tv = await colyseus.sdk.create('party', { role: 'host' });
  const room = colyseus.getRoomById<PartyRoom>(tv.roomId);
  const phone = await colyseus.sdk.joinById(tv.roomId, { name: 'Sneaky' });
  phone.reconnection.enabled = false;
  const player = () => room.state.players.get(phone.sessionId);
  return { tv, room, phone, player };
}

async function waitUntil(check: () => boolean, timeoutMs = 3000) {
  const start = Date.now();
  while (!check()) {
    if (Date.now() - start > timeoutMs) throw new Error('Timed out waiting');
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('AFK (player left the game page)', () => {
  it('starts as not away', async () => {
    const { player } = await setup();
    expect(player()?.away).toBe(false);
    expect(player()?.awayCount).toBe(0);
  });

  it('goes AFK when the page is hidden and back when shown; each leave counts once', async () => {
    const { phone, player } = await setup();

    phone.send('presence', { away: true });
    await waitUntil(() => player()?.away === true);
    phone.send('presence', { away: true }); // repeated report: still one leave
    phone.send('presence', { away: false });
    await waitUntil(() => player()?.away === false);
    phone.send('presence', { away: true });
    await waitUntil(() => player()?.away === true);

    expect(player()?.awayCount).toBe(2);
  });

  it('the TV sees the AFK flag', async () => {
    const { tv, phone } = await setup();
    phone.send('presence', { away: true });
    await waitUntil(() => tv.state.players.get(phone.sessionId)?.away === true);
    expect(tv.state.players.get(phone.sessionId)?.awayCount).toBe(1);
  });

  it('losing the connection also counts as AFK (e.g. switching app on iPhone)', async () => {
    const { phone, player } = await setup();
    phone.connection.close(4010, 'simulated drop');
    await waitUntil(() => player()?.connected === false);
    expect(player()?.away).toBe(true);
    expect(player()?.awayCount).toBe(1);
  });

  it('ignores bad messages and messages from the TV', async () => {
    const { tv, phone, player } = await setup();
    phone.send('presence', { away: 'yes' });
    phone.send('presence', {});
    tv.send('presence', { away: true });
    await sleep(150);
    expect(player()?.away).toBe(false);
    expect(player()?.awayCount).toBe(0);
  });
});
