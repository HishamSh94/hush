// The phone's player menu: change your name, hand over the leader role, leave.
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { boot, type ColyseusTestServer } from '@colyseus/testing';
import { createGameServer } from '../app.ts';
import type { PartyRoom } from './PartyRoom.ts';

let colyseus: ColyseusTestServer;

beforeAll(async () => {
  colyseus = await boot(createGameServer(), 2605);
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
  const leader = await colyseus.sdk.joinById(tv.roomId, { name: 'Sara' });
  const other = await colyseus.sdk.joinById(tv.roomId, { name: 'Omar' });
  return { tv, room, leader, other };
}

async function waitUntil(check: () => boolean, timeoutMs = 3000) {
  const start = Date.now();
  while (!check()) {
    if (Date.now() - start > timeoutMs) throw new Error('Timed out waiting');
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('changing your name', () => {
  it('works in the lobby, with the same clean-up as joining', async () => {
    const { tv, room, other } = await setup();
    other.send('rename', { name: '  ليلى‮  ' });
    await waitUntil(() => tv.state.players.get(other.sessionId)?.name === 'ليلى');
    expect(room.state.players.get(other.sessionId)!.seat).toBe(2); // same seat
  });

  it('refuses empty or too-long names, and renames during a game', async () => {
    const { room, leader, other } = await setup();
    other.send('rename', { name: '   ' });
    other.send('rename', { name: 'x'.repeat(40) });
    other.send('rename', { name: 42 });
    await sleep(150);
    expect(room.state.players.get(other.sessionId)!.name).toBe('Omar');

    leader.send('start', { gameId: 'quick-tap' });
    await waitUntil(() => room.state.phase === 'playing');
    other.send('rename', { name: 'Sneaky' });
    await sleep(150);
    expect(room.state.players.get(other.sessionId)!.name).toBe('Omar');
  });
});

describe('handing over the leader role', () => {
  it('the leader can pick another player', async () => {
    const { tv, leader, other } = await setup();
    leader.send('makeLeader', { playerId: other.sessionId });
    await waitUntil(() => tv.state.leaderId === other.sessionId);
  });

  it('non-leaders, unknown players and the TV are refused', async () => {
    const { tv, room, leader, other } = await setup();
    other.send('makeLeader', { playerId: other.sessionId });
    leader.send('makeLeader', { playerId: 'nobody' });
    leader.send('makeLeader', { playerId: tv.sessionId });
    await sleep(150);
    expect(room.state.leaderId).toBe(leader.sessionId);
  });
});

describe('leaving', () => {
  it('frees the seat at once; the leader role passes on', async () => {
    const { tv, room, leader, other } = await setup();
    await leader.leave();
    await waitUntil(() => !tv.state.players.has(leader.sessionId));
    expect(room.state.leaderId).toBe(other.sessionId);
  });
});
