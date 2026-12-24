// The Cloudflare room server's rules, with fake phones and a fake clock (no network).
import { describe, expect, it } from 'vitest';
import { CLOSE_KICKED, MAX_PLAYERS, RECONNECT_SECONDS } from '@hush/shared';
import { stopwatch } from '@hush/game-stopwatch/rules';
import { EDGE_CLOSE, HEARTBEAT_TIMEOUT_MS } from './protocol.ts';
import { flush, setup as setupWith } from './fakes.ts';
import { SAVE_EVERY_MS, type SavedRoom } from './room.ts';

const setup = (saved?: SavedRoom) => setupWith(new Map([[stopwatch.info.id, stopwatch]]), saved);

describe('Cloudflare room: the server restarts (a new version was published)', () => {
  it('in the middle of a game: every ticket gets the same seat back, in the lobby, and they can play again', async () => {
    const before = setup();
    const ali = before.connect({ role: 'player', name: 'Ali', language: 'ar' });
    const sara = before.connect({ role: 'player', name: 'Sara' });
    before.say(ali, { type: 'makeLeader', playerId: sara.id });
    before.say(sara, { type: 'night', on: true });
    before.say(sara, { type: 'start', gameId: 'stopwatch', options: { rounds: '5' } });
    await flush();
    expect(before.tv.state().phase).toBe('playing');

    const after = setup(before.saves.at(-1));
    const tv = after.connect({ role: 'rejoin', ticket: before.tv.ticket() });
    const ali2 = after.connect({ role: 'rejoin', ticket: ali.ticket() });
    const sara2 = after.connect({ role: 'rejoin', ticket: sara.ticket() });
    await flush();
    const s = tv.state();
    expect(s).toMatchObject({ code: 'ABCD', phase: 'lobby', game: null, hostConnected: true, night: true, language: 'ar', leaderId: sara.id });
    expect(s.players.map((p) => [p.id, p.name, p.seat, p.connected])).toEqual([[ali.id, 'Ali', 1, true], [sara.id, 'Sara', 2, true]]);
    expect(after.events).not.toContainEqual(['roomOpened']);

    const omar = after.connect({ role: 'player', name: 'Omar' });
    expect([ali.id, sara.id, before.tv.id]).not.toContain(omar.id);
    after.say(sara2, { type: 'start', gameId: 'stopwatch' });
    await flush();
    expect(ali2.state().phase).toBe('playing');
  });

  it('a wrong ticket is still refused, and a room nobody comes back to closes', async () => {
    const before = setup();
    const ali = before.connect({ role: 'player', name: 'Ali' });
    await flush();
    const after = setup(before.saves.at(-1));
    expect(after.connect({ role: 'rejoin', ticket: ali.ticket().replace(/\.\w+$/, '.wrong') }).error()).toBe('SEAT_GONE');
    await after.wait(RECONNECT_SECONDS * 1000 + 1);
    expect(after.isClosed()).toBe(true);
  });

  it('someone who left stays gone, and a quiet room is saved again now and then', async () => {
    const room = setup();
    const ali = room.connect({ role: 'player', name: 'Ali' });
    room.connect({ role: 'player', name: 'Sara' });
    room.say(ali, { type: 'leave' });
    await flush();
    expect(room.saves.at(-1)!.players.map((p) => p.name)).toEqual(['Sara']);
    const count = room.saves.length;
    await room.wait(SAVE_EVERY_MS + 10_000);
    expect(room.saves.length).toBe(count + 1);
  });
});

describe('Cloudflare room: joining', () => {
  it('gives seats in order, makes the first phone the leader, and tells everyone', async () => {
    const { connect, tv } = setup();
    const ali = connect({ role: 'player', name: 'Ali' });
    const sara = connect({ role: 'player', name: 'Sara' });
    await flush();
    const s = tv.state();
    expect(s.code).toBe('ABCD');
    expect(s.players.map((p) => [p.name, p.seat])).toEqual([['Ali', 1], ['Sara', 2]]);
    expect(s.leaderId).toBe(ali.id);
    expect(sara.state().players).toHaveLength(2);
  });

  it('refuses bad names, a second TV, a full room, and joining during a game', async () => {
    const { connect, say } = setup();
    expect(connect({ role: 'player', name: '' }).error()).toBe('EMPTY');
    expect(connect({ role: 'host' }).error()).toBe('HOST_TAKEN');
    const players = Array.from({ length: MAX_PLAYERS }, (_, i) => connect({ role: 'player', name: `P${i}` }));
    const late = connect({ role: 'player', name: 'Late' });
    expect(late.error()).toBe('ROOM_FULL');
    expect(late.closedWith).toBe(EDGE_CLOSE.refused);
    say(players[0]!, { type: 'kick', playerId: players[1]!.id });
    say(players[0]!, { type: 'start', gameId: 'stopwatch', options: { rounds: '5' } });
    expect(connect({ role: 'player', name: 'Later' }).error()).toBe('GAME_STARTED');
  });
});

describe('Cloudflare room: everyone leaves', () => {
  it('during a game or on the last screen: back to the lobby, so new players can join', async () => {
    const { connect, say, drop, wait, tv } = setup();
    const ali = connect({ role: 'player', name: 'Ali' });
    say(ali, { type: 'start', gameId: 'stopwatch', options: { rounds: '5' } });
    say(ali, { type: 'leave' });
    await flush();
    expect(tv.state()).toMatchObject({ phase: 'lobby', game: null });

    const sara = connect({ role: 'player', name: 'Sara' });
    say(sara, { type: 'start', gameId: 'stopwatch', options: { rounds: '5' } });
    await flush();
    say(sara, { type: 'input', data: { next: true } }); // the leader has read the rules
    await wait(30 * 60_000);
    expect(tv.state().phase).toBe('results');
    drop(sara);
    await wait(RECONNECT_SECONDS * 1000 + 1);
    const omar = connect({ role: 'player', name: 'Omar' });
    expect(omar.error()).toBeUndefined();
    await flush();
    expect(tv.state()).toMatchObject({ phase: 'lobby', leaderId: omar.id });
  });
});

describe('Cloudflare room: reconnect', () => {
  it('holds a dropped seat, and the ticket gets it back with the same id', async () => {
    const { drop, connect, tv } = setup();
    const ali = connect({ role: 'player', name: 'Ali' });
    drop(ali);
    await flush();
    expect(tv.state().players[0]).toMatchObject({ connected: false, away: true });
    const back = connect({ role: 'rejoin', ticket: ali.ticket() });
    await flush();
    expect(back.id).toBe(ali.id);
    expect(tv.state().players[0]!.connected).toBe(true);
  });

  it('gives the seat away after the hold time, and a wrong ticket is refused', async () => {
    const { drop, wait, connect, tv } = setup();
    const ali = connect({ role: 'player', name: 'Ali' });
    connect({ role: 'player', name: 'Sara' });
    expect(connect({ role: 'rejoin', ticket: ali.ticket().replace(/\.\w+$/, '.wrong') }).error()).toBe('SEAT_GONE');
    drop(ali);
    await wait(RECONNECT_SECONDS * 1000 + 1);
    expect(tv.state().players.map((p) => p.name)).toEqual(['Sara']);
    expect(tv.state().leaderId).not.toBe(ali.id); // Sara leads now
    expect(connect({ role: 'rejoin', ticket: ali.ticket() }).error()).toBe('SEAT_GONE');
  });

  it('a reloaded page takes the seat over from the old socket', () => {
    const { connect } = setup();
    const ali = connect({ role: 'player', name: 'Ali' });
    const again = connect({ role: 'rejoin', ticket: ali.ticket() });
    expect(again.id).toBe(ali.id);
    expect(ali.closedWith).toBe(EDGE_CLOSE.replaced);
  });

  it('a silent socket (phone asleep) counts as dropped', async () => {
    const { clock, connect, tv } = setup();
    const ali = connect({ role: 'player', name: 'Ali' });
    await clock.advance(HEARTBEAT_TIMEOUT_MS + 6000);
    expect(ali.closedWith).toBe(EDGE_CLOSE.dropped);
    expect(tv.closedWith).toBe(EDGE_CLOSE.dropped);
  });

  it('the TV leaving for good closes the room for every phone', async () => {
    const { drop, wait, connect, tv, isClosed } = setup();
    const ali = connect({ role: 'player', name: 'Ali' });
    drop(tv);
    await flush();
    expect(ali.state().hostConnected).toBe(false);
    await wait(RECONNECT_SECONDS * 1000 + 1);
    expect(isClosed()).toBe(true);
    expect(ali.closedWith).toBe(EDGE_CLOSE.roomClosed);
    expect(connect({ role: 'player', name: 'New' }).error()).toBe('ROOM_NOT_FOUND');
  });
});

describe('Cloudflare room: leader powers', () => {
  it('only the leader starts, kicks, and hands over the role', async () => {
    const { connect, say, tv } = setup();
    const ali = connect({ role: 'player', name: 'Ali' });
    const sara = connect({ role: 'player', name: 'Sara' });
    const omar = connect({ role: 'player', name: 'Omar' });
    say(sara, { type: 'kick', playerId: omar.id });
    say(sara, { type: 'night', on: true });
    await flush();
    expect(tv.state().players).toHaveLength(3);
    expect(tv.state().night).toBe(false);
    say(ali, { type: 'kick', playerId: omar.id });
    say(ali, { type: 'makeLeader', playerId: sara.id });
    await flush();
    expect(omar.closedWith).toBe(CLOSE_KICKED);
    expect(tv.state().players).toHaveLength(2);
    expect(tv.state().leaderId).toBe(sara.id);
  });

  it('floods are cut off (the seat is held)', async () => {
    const { connect, say, tv } = setup();
    const ali = connect({ role: 'player', name: 'Ali' });
    for (let i = 0; i < 50; i++) say(ali, { type: 'presence', away: false });
    await flush();
    expect(ali.closedWith).toBe(EDGE_CLOSE.dropped);
    expect(tv.state().players[0]!.connected).toBe(false);
  });
});

describe('Cloudflare room: a whole Stopwatch game', () => {
  it('plays rounds, scores, pauses, and ends on the results', async () => {
    const { clock, connect, say, tv } = setup();
    // Phones ping every few seconds during the game, like the real pages.
    const ping = () => [tv, ali, sara].forEach((p) => say(p, { type: 'ping', sentAt: 0 }));
    const ali = connect({ role: 'player', name: 'Ali' });
    const sara = connect({ role: 'player', name: 'Sara' });
    say(ali, { type: 'start', gameId: 'stopwatch', options: { rounds: '5' } });
    await flush();
    expect(tv.state().phase).toBe('playing');
    expect(tv.state().game?.view).toMatchObject({ stage: 'intro' });

    say(ali, { type: 'input', data: { next: true } }); // skip the how-to
    await flush();
    for (let round = 1; round <= 5; round++) {
      const target = (tv.state().game!.view as { target: number }).target * 10; // ms
      expect(tv.state().game!.phase.name).toBe('play');
      expect(ali.privateView()).toMatchObject({ round, state: 'waiting' });
      say(ali, { type: 'input', data: { start: round } });
      say(sara, { type: 'input', data: { start: round } });
      ping();
      await clock.advance(target);
      ping();
      say(ali, { type: 'input', data: { stop: round, ms: target } }); // perfect
      await clock.advance(800);
      if (round === 2) {
        // The leader pauses: Sara's stopwatch can't be stopped while paused.
        say(ali, { type: 'pause', on: true });
        await flush();
        expect(tv.state().game!.paused).toBe(true);
        say(ali, { type: 'pause', on: false });
      }
      say(sara, { type: 'input', data: { stop: round, ms: target + 800 } });
      await flush();
      expect(tv.state().game!.view).toMatchObject({ stage: 'reveal', round });
      await clock.advance(1600); // the leader skips the results (after the ghost-tap guard)
      say(ali, { type: 'input', data: { next: true } });
      await flush();
    }
    const end = tv.state();
    expect(end.phase).toBe('results');
    const ali_ = end.players.find((p) => p.name === 'Ali')!;
    const sara_ = end.players.find((p) => p.name === 'Sara')!;
    expect(ali_.score).toBeGreaterThan(sara_.score);

    // Play again with the same choices, then back to the lobby.
    say(ali, { type: 'start', gameId: 'stopwatch' });
    await flush();
    expect(tv.state().phase).toBe('playing');
    say(ali, { type: 'lobby' });
    await flush();
    expect(tv.state().phase).toBe('lobby');
    expect(tv.state().game).toBeNull();
  });

  it('a phone that reconnects mid-game gets its private view back', async () => {
    const { room, connect, say } = setup();
    const ali = connect({ role: 'player', name: 'Ali' });
    connect({ role: 'player', name: 'Sara' });
    say(ali, { type: 'start', gameId: 'stopwatch', options: { rounds: '5' } });
    say(ali, { type: 'input', data: { next: true } });
    say(ali, { type: 'input', data: { start: 1 } });
    room.dropped(ali.id!, ali);
    const back = connect({ role: 'rejoin', ticket: ali.ticket() });
    expect(back.privateView()).toMatchObject({ round: 1, state: 'running' });
  });

  it('answers pings with the server clock', () => {
    const { clock, connect, say } = setup();
    const ali = connect({ role: 'player', name: 'Ali' });
    say(ali, { type: 'ping', sentAt: 42 });
    expect(ali.messages.at(-1)).toEqual({ t: 'pong', sentAt: 42, serverNow: clock.now() });
  });
});

describe('Cloudflare room: play statistics (counts only)', () => {
  it('reports the same counts as the Render server', async () => {
    const { connect, say, drop, wait, events, tv } = setup();
    const ali = connect({ role: 'player', name: 'Ali' });
    const sara = connect({ role: 'player', name: 'Sara' });
    connect({ role: 'player', name: '' }); // refused: no name
    say(ali, { type: 'start', gameId: 'stopwatch', options: { rounds: '5' } });
    say(ali, { type: 'lobby' }); // stopped early
    drop(sara);
    connect({ role: 'rejoin', ticket: sara.ticket() }); // back
    drop(ali); // never comes back
    await wait(RECONNECT_SECONDS * 1000 + 1);
    drop(tv);
    await wait(RECONNECT_SECONDS * 1000 + 1); // no TV: the room closes
    const kinds = events.map((e) => e[0]);
    expect(kinds[0]).toBe('roomOpened');
    expect(events).toContainEqual(['joinRefused', 'EMPTY']);
    expect(kinds.filter((k) => k === 'joinAccepted')).toHaveLength(2);
    expect(events).toContainEqual(['gameStarted', 'stopwatch']);
    expect(events).toContainEqual(['gameStopped', 'stopwatch']);
    expect(kinds.filter((k) => k === 'dropped')).toHaveLength(2);
    expect(kinds).toContain('reconnected');
    expect(kinds).toContain('lostAfterDrop');
    const closed = events.find((e) => e[0] === 'roomClosed');
    expect(closed?.[1]).toMatchObject({ maxPlayers: 2, games: ['stopwatch'] });
    // Never a name in the statistics.
    expect(JSON.stringify(events)).not.toMatch(/Ali|Sara/);
  });
});
