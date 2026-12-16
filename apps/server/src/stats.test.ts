// Play statistics: a real room counts joins, refusals, drops and games; phones' reports come in over HTTP.
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { boot, type ColyseusTestServer } from '@colyseus/testing';
import { MSG, RECONNECT_SECONDS } from '@hush/shared';
import { createGameServer } from './app.ts';
import { PartyRoom } from './rooms/PartyRoom.ts';
import { stats, statsPage } from './stats.ts';

let colyseus: ColyseusTestServer;
const PORT = 2611;

beforeAll(async () => {
  colyseus = await boot(createGameServer(), PORT);
});
afterAll(async () => {
  await colyseus.shutdown();
});
afterEach(async () => {
  PartyRoom.reconnectSeconds = RECONNECT_SECONDS;
  await colyseus.cleanup();
});

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitUntil(check: () => boolean, timeoutMs = 3000) {
  const start = Date.now();
  while (!check()) {
    if (Date.now() - start > timeoutMs) throw new Error('Timed out waiting');
    await sleep(10);
  }
}

describe('play statistics', () => {
  it('counts rooms, joins, refusals, drops, reconnects and games', async () => {
    const before = stats.snapshot();
    const tv = await colyseus.sdk.create('party', { role: 'host' });
    const a = await colyseus.sdk.joinById(tv.roomId, { name: 'Ali' });
    a.reconnection.minUptime = 0;
    await colyseus.sdk.joinById(tv.roomId, { name: 'Sara' });
    // A game, stopped early by the leader.
    a.send(MSG.start, { gameId: 'stopwatch' });
    await waitUntil(() => tv.state.phase === 'playing');
    await expect(colyseus.sdk.joinById(tv.roomId, { name: 'Late' })).rejects.toThrow();
    a.send(MSG.lobby);
    await waitUntil(() => tv.state.phase === 'lobby');
    // Ali's Wi-Fi drops and comes back.
    const back = new Promise<void>((resolve) => a.onReconnect(() => resolve()));
    a.connection.close(4010, 'simulated drop');
    await back;

    const after = stats.snapshot();
    expect(after.rooms.opened - before.rooms.opened).toBe(1);
    expect(after.joins.accepted - before.joins.accepted).toBe(2);
    expect((after.joins.refused.GAME_STARTED ?? 0) - (before.joins.refused.GAME_STARTED ?? 0)).toBe(1);
    expect(after.reconnect.drops - before.reconnect.drops).toBe(1);
    expect(after.reconnect.back - before.reconnect.back).toBe(1);
    expect(after.games.stopwatch!.started - (before.games.stopwatch?.started ?? 0)).toBe(1);
    expect(after.games.stopwatch!.stopped - (before.games.stopwatch?.stopped ?? 0)).toBe(1);
  });

  it('phones report how joining went; the page shows the goals', async () => {
    const before = stats.snapshot().joins;
    const post = (body: string) => colyseus.http.post('/stats/join', { headers: { 'Content-Type': 'text/plain' }, body });
    expect((await post(JSON.stringify({ ok: true, ms: 9000, tries: 1 }))).statusCode).toBe(200);
    await post(JSON.stringify({ ok: false, tries: 2, error: 'ROOM_NOT_FOUND' }));
    await post('not json');
    const after = stats.snapshot().joins;
    expect(after.joined - before.joined).toBe(1);
    expect(after.gaveUp - before.gaveUp).toBe(1);

    const page = String((await colyseus.http.get('/stats')).data);
    expect(page).toContain('Join success (goal: above 95%)');
    expect(statsPage(stats.snapshot())).not.toMatch(/Ali|Sara/); // never names
  });
});
