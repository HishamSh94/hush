// Cloudflare restarts a room by itself now and then. The game must go on where it was (owner's game night: Stopwatch
// ended after round 1).
import { describe, expect, it } from 'vitest';
import { RECONNECT_PLAYING_SECONDS, RECONNECT_SECONDS } from '@hush/shared';
import { EDGE_GAMES } from './games.ts';
import { tap } from './careless.ts';
import { flush, setup } from './fakes.ts';
import { COMEBACK_MS, LEADER_AWAY_MS } from './room.ts';

const NAMES = ['Ali', 'Sara', 'Omar', 'Lina'];

type Room = ReturnType<typeof setup>;
/** The notes are written up to 0.4 s late (WRITE_MS in gameRun.ts): go on to a moment when the TV has not changed for that long. */
async function settle(room: Room, tv: Room['tv']) {
  const shown = () => JSON.stringify(tv.state().game?.view);
  for (let last = shown(), quiet = 0, i = 0; quiet < 450 && i < 60; i++) {
    await room.clock.advance(50);
    quiet = shown() === last ? quiet + 50 : 0;
    last = shown();
  }
}

async function playFor(id: string, ms: number) {
  const room = setup(EDGE_GAMES);
  const phones = NAMES.map((name) => room.connect({ role: 'player', name }));
  room.say(phones[0]!, { type: 'start', gameId: id });
  await flush();
  let n = 7;
  const rnd = () => ((n = (n * 16807) % 2147483647) / 2147483647);
  for (let t = 0; t < ms && room.tv.state().phase === 'playing'; t += 500) {
    for (const phone of [...phones, room.tv]) room.say(phone, { type: 'ping', sentAt: 0 });
    phones.forEach((phone, i) => {
      if (i === 0) room.say(phone, { type: 'input', data: { next: true } });
      if (i === 0) room.say(phone, { type: 'input', data: { go: true } });
      const ids = phones.map((p) => p.id!);
      for (let k = 0; k < 4; k++) room.say(phone, { type: 'input', data: tap(rnd, room.tv.state().game?.view, phone.privateView(), ids) });
    });
    await room.clock.advance(500);
  }
  await room.wait(500);
  await settle(room, room.tv);
  return { room, phones };
}

describe('the server restarts in the middle of a game', () => {
  for (const [id, rules] of EDGE_GAMES) {
    if (id === 'goal-rush') continue; // 30 timers a second: too much to keep, see below
    it(`${rules.info.name}: the same game goes on`, async () => {
      // The longest stretch that is still in the middle of the game.
      let before = await playFor(id, 40_000);
      for (const ms of [15_000, 4000, 1000]) if (before.room.tv.state().phase !== 'playing') before = await playFor(id, ms);
      const { room, phones } = before;
      const old = room.tv.state();
      expect(old.phase).toBe('playing');

      const after = setup(EDGE_GAMES, room.saves.at(-1), room.savedGameNow());
      const tv = after.connect({ role: 'rejoin', ticket: room.tv.ticket() });
      await flush();
      expect(tv.state().game).toMatchObject({ id, paused: true, view: old.game!.view });
      const back = phones.map((p) => after.connect({ role: 'rejoin', ticket: p.ticket() }));
      await flush();
      const now = tv.state();
      expect(now.game).toMatchObject({ id, paused: false, view: old.game!.view, phase: { name: old.game!.phase.name } });
      expect(now.players).toEqual(old.players.map((p) => ({ ...p, away: true })));
      expect(back.map((p) => p.privateView())).toEqual(phones.map((p) => p.privateView()));
      if (old.game!.phase.endsAt) expect(now.game!.phase.endsAt).toBeGreaterThan(after.clock.now());
      await after.wait(5000);
      expect(tv.state().phase).not.toBe('lobby');

      // And once more.
      await settle(after, tv);
      if (tv.state().phase !== 'playing') return;
      const again = setup(EDGE_GAMES, after.saves.at(-1), after.savedGameNow());
      const tv2 = again.connect({ role: 'rejoin', ticket: room.tv.ticket() });
      await flush();
      expect(tv2.state().game!.view).toEqual(tv.state().game!.view);
    });
  }

  it('an update that changed another game: this one goes on', async () => {
    const { room } = await playFor('quick-quiz', 4000);
    const after = setup(EDGE_GAMES, room.saves.at(-1), room.savedGameNow(), (id) => (id === 'stopwatch' ? 'v2' : 'v1'));
    const tv = after.connect({ role: 'rejoin', ticket: room.tv.ticket() });
    await flush();
    expect(tv.state()).toMatchObject({ phase: 'playing', game: { id: 'quick-quiz' } });
  });

  it('Goal Rush is not kept, and neither is a game whose code changed: back to the lobby', async () => {
    const rush = await playFor('goal-rush', 260_000);
    if (rush.room.tv.state().phase === 'playing') expect(rush.room.savedGameNow()).toBeUndefined();
    const { room } = await playFor('stopwatch', 3000);
    const after = setup(EDGE_GAMES, room.saves.at(-1), room.savedGameNow(), () => 'v2');
    const tv = after.connect({ role: 'rejoin', ticket: room.tv.ticket() });
    await flush();
    expect(tv.state()).toMatchObject({ phase: 'lobby', game: null });
  });

  it('waits a little for a player who does not come back, then goes on without them', async () => {
    const { room, phones } = await playFor('stopwatch', 3000);
    const after = setup(EDGE_GAMES, room.saves.at(-1), room.savedGameNow());
    const tv = after.connect({ role: 'rejoin', ticket: room.tv.ticket() });
    after.connect({ role: 'rejoin', ticket: phones[1]!.ticket() });
    await after.wait(COMEBACK_MS - 6000);
    expect(tv.state().game!.paused).toBe(true);
    await after.wait(12_000);
    expect(tv.state().game!.paused).toBe(false);
  });
});

describe('a phone that is locked during a game', () => {
  it('keeps its seat for half an hour, but not in the lobby', async () => {
    const { room, phones } = await playFor('stopwatch', 0);
    room.drop(phones[2]!);
    await room.wait(RECONNECT_SECONDS * 1000 * 3);
    expect(room.tv.state().players).toHaveLength(4);
    room.say(phones[0]!, { type: 'lobby' });
    await room.wait(40_000);
    expect(room.tv.state().players).toHaveLength(3);
  });

  it('is given up in the end', async () => {
    const { room, phones } = await playFor('stopwatch', 0);
    room.drop(phones[2]!);
    await room.wait(RECONNECT_PLAYING_SECONDS * 1000 + 31_000);
    expect(room.tv.state().players).toHaveLength(3);
  });

  it('the leader: someone stands in, and the leader gets the role back', async () => {
    const { room, phones } = await playFor('stopwatch', 0);
    room.drop(phones[0]!);
    await room.wait(LEADER_AWAY_MS + 6000);
    expect(room.tv.state().leaderId).toBe(phones[1]!.id);
    room.connect({ role: 'rejoin', ticket: phones[0]!.ticket() });
    await flush();
    expect(room.tv.state().leaderId).toBe(phones[0]!.id);
  });
});

describe('votes in the lobby', () => {
  it('one each, can change or take back; gone when a game starts or the player leaves', async () => {
    const room = setup(EDGE_GAMES);
    const [ali, sara] = NAMES.slice(0, 2).map((name) => room.connect({ role: 'player', name })) as [ReturnType<typeof room.connect>, ReturnType<typeof room.connect>];
    room.say(ali, { type: 'vote', gameId: 'stopwatch' });
    room.say(sara, { type: 'vote', gameId: 'quick-quiz' });
    room.say(sara, { type: 'vote', gameId: 'stopwatch' });
    room.say(sara, { type: 'vote', gameId: 'no-such-game' });
    await flush();
    expect(room.tv.state().votes).toEqual({ [ali.id!]: 'stopwatch', [sara.id!]: 'stopwatch' });
    room.say(ali, { type: 'vote', gameId: '' });
    await flush();
    expect(room.tv.state().votes).toEqual({ [sara.id!]: 'stopwatch' });
    room.say(ali, { type: 'start', gameId: 'quick-quiz' });
    await flush();
    expect(room.tv.state().votes).toEqual({});
  });
});
