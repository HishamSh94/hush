// Running games inside a real room: starting, inputs, private views, results, back to the lobby.
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { boot, type ColyseusTestServer } from '@colyseus/testing';
import type { GameRules } from '@hush/sdk/game';
import { createGameServer } from '../app.ts';
import { GAMES } from '../games.ts';
import type { PartyRoom } from './PartyRoom.ts';

/** A fast made-up game: one 0.3 s round; each tap scores 10; a 'secret' input sets a private view. */
const fastGame: GameRules = {
  info: { id: 'test-fast', name: 'Fast', tagline: 'test', minPlayers: 2, maxPlayers: 3 },
  create() {
    return {
      start(ctx) {
        ctx.setPhase('round', 0.3);
        ctx.setView({ hello: 'everyone' });
      },
      onInput(ctx, playerId, input) {
        if (input === 'secret') ctx.setPrivateView(playerId, { only: 'you' });
        if (input === 'boom') throw new Error('game bug (expected in this test)');
        ctx.addScore(playerId, 10);
      },
      onPhaseEnd(ctx) {
        ctx.endGame();
      },
    };
  },
};

let colyseus: ColyseusTestServer;

beforeAll(async () => {
  GAMES.set(fastGame.info.id, fastGame);
  colyseus = await boot(createGameServer(), 2604);
});
afterAll(async () => {
  GAMES.delete(fastGame.info.id);
  await colyseus.shutdown();
});
afterEach(async () => {
  await colyseus.cleanup();
});

async function setup(playerCount = 2) {
  const tv = await colyseus.sdk.create('party', { role: 'host' });
  const room = colyseus.getRoomById<PartyRoom>(tv.roomId);
  const phones = [];
  for (let i = 1; i <= playerCount; i++) {
    const phone = await colyseus.sdk.joinById(tv.roomId, { name: `P${i}` });
    phone.reconnection.minUptime = 0;
    phones.push(phone);
  }
  return { tv, room, leader: phones[0]!, other: phones[1]!, phones };
}

async function waitUntil(check: () => boolean, timeoutMs = 3000) {
  const start = Date.now();
  while (!check()) {
    if (Date.now() - start > timeoutMs) throw new Error('Timed out waiting');
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('starting a game', () => {
  it('the leader starts a game by id; everyone sees it', async () => {
    const { tv, room, leader } = await setup();
    leader.send('start', { gameId: 'test-fast' });
    await waitUntil(() => room.state.phase === 'playing');
    expect(room.state.gameId).toBe('test-fast');
    await waitUntil(() => tv.state.gameView === JSON.stringify({ hello: 'everyone' }));
    expect(tv.state.gamePhase).toBe('round');
    expect(tv.state.phaseEndsAt).toBeGreaterThan(Date.now());
  });

  it('refuses unknown games, too few or too many players, and non-leaders', async () => {
    const solo = await setup(1);
    solo.leader.send('start', { gameId: 'test-fast' }); // needs 2
    solo.leader.send('start', { gameId: 'no-such-game' });
    solo.leader.send('start', {});

    const crowd = await setup(4);
    crowd.leader.send('start', { gameId: 'test-fast' }); // max 3
    crowd.other.send('start', { gameId: 'tap-rush' }); // not the leader

    await sleep(150);
    expect(solo.room.state.phase).toBe('lobby');
    expect(crowd.room.state.phase).toBe('lobby');
  });
});

describe('playing', () => {
  it('inputs reach the game; scores show for everyone; the game ends with results', async () => {
    const { tv, room, leader, other } = await setup();
    leader.send('start', { gameId: 'test-fast' });
    await waitUntil(() => room.state.phase === 'playing');
    leader.send('input', { data: 'tap' });
    leader.send('input', { data: 'tap' });
    other.send('input', { data: 'tap' });
    await waitUntil(() => tv.state.players.get(leader.sessionId)?.score === 20);
    expect(tv.state.players.get(other.sessionId)?.score).toBe(10);

    await waitUntil(() => room.state.phase === 'results', 2000);
    // Inputs after the end do nothing.
    other.send('input', { data: 'tap' });
    await sleep(100);
    expect(room.state.players.get(other.sessionId)?.score).toBe(10);
  });

  it('the TV cannot send moves', async () => {
    const { tv, room, leader } = await setup();
    leader.send('start', { gameId: 'test-fast' });
    await waitUntil(() => room.state.phase === 'playing');
    tv.send('input', { data: 'tap' });
    await sleep(100);
    expect([...room.state.players.values()].every((p) => p.score === 0)).toBe(true);
  });

  it('private views go only to that phone, and come back after a reconnect', async () => {
    const { room, leader, other } = await setup();
    let otherGotOne = false;
    other.onMessage('privateView', () => (otherGotOne = true));
    leader.send('start', { gameId: 'test-fast' });
    await waitUntil(() => room.state.phase === 'playing');

    const mine = leader.waitForMessage('privateView');
    leader.send('input', { data: 'secret' });
    expect(JSON.parse((await mine).json)).toEqual({ only: 'you' });

    // Drop and reconnect: the private view is sent again.
    const again = new Promise<{ json: string }>((resolve) => leader.onMessage('privateView', resolve));
    leader.connection.close(4010, 'simulated drop');
    expect(JSON.parse((await again).json)).toEqual({ only: 'you' });
    expect(otherGotOne).toBe(false);
  });

  it('a new game resets the scores', async () => {
    const { room, leader } = await setup();
    leader.send('start', { gameId: 'test-fast' });
    await waitUntil(() => room.state.phase === 'playing');
    leader.send('input', { data: 'tap' });
    await waitUntil(() => room.state.phase === 'results', 2000);
    expect(room.state.players.get(leader.sessionId)?.score).toBe(10);
    leader.send('lobby');
    await waitUntil(() => room.state.phase === 'lobby');
    leader.send('start', { gameId: 'test-fast' });
    await waitUntil(() => room.state.phase === 'playing');
    expect(room.state.players.get(leader.sessionId)?.score).toBe(0);
  });
});

describe('ending', () => {
  it('the leader can stop a game early; back to the lobby', async () => {
    const { room, leader, other } = await setup();
    leader.send('start', { gameId: 'test-fast' });
    await waitUntil(() => room.state.phase === 'playing');
    other.send('lobby'); // not the leader
    await sleep(100);
    expect(room.state.phase).toBe('playing');
    leader.send('lobby');
    await waitUntil(() => room.state.phase === 'lobby');
    expect(room.state.gameId).toBe('');
    await sleep(400); // the stopped game's timer must not fire
    expect(room.state.phase).toBe('lobby');
  });

  it('a bug in a game sends everyone back to the lobby instead of breaking the room', async () => {
    const { room, leader } = await setup();
    leader.send('start', { gameId: 'test-fast' });
    await waitUntil(() => room.state.phase === 'playing');
    leader.send('input', { data: 'boom' });
    await waitUntil(() => room.state.phase === 'lobby');
  });
});

describe('clock sync', () => {
  it('answers a ping with the server time', async () => {
    const { leader } = await setup(1);
    const pong = leader.waitForMessage('pong');
    leader.send('ping', { sentAt: 123 });
    const answer = await pong;
    expect(answer.sentAt).toBe(123);
    expect(Math.abs(answer.serverNow - Date.now())).toBeLessThan(1000);
  });
});

describe('sound on the TV', () => {
  it('is on at the start; only the leader switches it', async () => {
    const { tv, room, leader, other } = await setup();
    expect(room.state.sound).toBe(true);
    other.send('sound', { on: false }); // not the leader: ignored
    await sleep(150);
    expect(room.state.sound).toBe(true);
    leader.send('sound', { on: 'off' }); // not a true/false value: ignored
    leader.send('sound', { on: false });
    await waitUntil(() => tv.state.sound === false);
  });
});

describe('night mode', () => {
  it('only the leader switches it, for everyone, also during a game', async () => {
    const { tv, room, leader, other } = await setup();
    expect(room.state.night).toBe(false);

    other.send('night', { on: true }); // not the leader: ignored
    await sleep(150);
    expect(room.state.night).toBe(false);

    leader.send('night', { on: true });
    await waitUntil(() => tv.state.night === true && other.state.night === true);

    leader.send('start', { gameId: 'test-fast' });
    await waitUntil(() => room.state.phase === 'playing');
    leader.send('night', { on: 'yes' }); // not a true/false value: ignored
    leader.send('night', { on: false });
    await waitUntil(() => tv.state.night === false);
  });
});

describe('room language', () => {
  it('only the leader picks it; games with a language option are played in it', async () => {
    const { tv, room, leader, other } = await setup();
    expect(room.state.language).toBe('en');
    other.send('language', { language: 'ar' }); // not the leader: ignored
    leader.send('language', { language: 'fr' }); // not a room language: ignored
    await sleep(150);
    expect(room.state.language).toBe('en');
    leader.send('language', { language: 'ar' });
    await waitUntil(() => tv.state.language === 'ar' && other.state.language === 'ar');
    // The leader's phone sends no language (or an old one): the room's wins.
    leader.send('start', { gameId: 'quick-quiz', options: { language: 'en', category: 'general' } });
    await waitUntil(() => room.state.phase === 'playing');
    expect(JSON.parse(room.state.gameView || 'null')?.dir).toBe('rtl');
  });

  it("starts in the TV's language, then the first leader's phone language, until the switch is used", async () => {
    const tv = await colyseus.sdk.create('party', { role: 'host', language: 'ar' });
    const room = colyseus.getRoomById<PartyRoom>(tv.roomId);
    expect(room.state.language).toBe('ar');
    const leader = await colyseus.sdk.joinById(tv.roomId, { name: 'Lead', language: 'en' });
    await waitUntil(() => room.state.language === 'en'); // the leader's phone is in English
    const second = await colyseus.sdk.joinById(tv.roomId, { name: 'Two', language: 'ar' });
    await sleep(100);
    expect(room.state.language).toBe('en'); // only the leader's phone counts
    leader.send('language', { language: 'ar' });
    await waitUntil(() => room.state.language === 'ar');
    // The leader leaves: the next leader's phone language does not undo the switch.
    await leader.leave();
    await waitUntil(() => room.state.leaderId === second.sessionId);
    expect(room.state.language).toBe('ar');
  });

  it('every game gets the room language, even one without a language option', async () => {
    const { room, leader } = await setup();
    leader.send('language', { language: 'ar' });
    await waitUntil(() => room.state.language === 'ar');
    leader.send('start', { gameId: 'jakaroo' });
    await waitUntil(() => room.state.phase === 'playing');
    const lastOptions = (room as unknown as { lastOptions: Map<string, Record<string, string>> }).lastOptions;
    expect(lastOptions.get('jakaroo')?.language).toBe('ar');
  });
});

describe('pause', () => {
  it('only the leader pauses; the round waits, moves are ignored; resume finishes it', async () => {
    const { tv, room, leader, other } = await setup();
    leader.send('pause', { on: true }); // no game running: nothing to pause
    await sleep(100);
    expect(room.state.paused).toBe(false);

    leader.send('start', { gameId: 'test-fast' });
    await waitUntil(() => room.state.phase === 'playing');
    other.send('pause', { on: true }); // not the leader: ignored
    await sleep(50);
    expect(room.state.paused).toBe(false);

    leader.send('pause', { on: true });
    await waitUntil(() => tv.state.paused === true && tv.state.phaseEndsAt === 0);
    other.send('input', { data: 'tap' });
    await sleep(500); // longer than the 0.3 s round
    expect(room.state.phase).toBe('playing');
    expect(room.state.players.get(other.sessionId)!.score).toBe(0);

    leader.send('pause', { on: false });
    await waitUntil(() => tv.state.paused === false && tv.state.phaseEndsAt > 0);
    await waitUntil(() => room.state.phase === 'results');
  });

  it('going back to the lobby clears the pause', async () => {
    const { room, leader } = await setup();
    leader.send('start', { gameId: 'test-fast' });
    await waitUntil(() => room.state.phase === 'playing');
    leader.send('pause', { on: true });
    await waitUntil(() => room.state.paused === true);
    leader.send('lobby', {});
    await waitUntil(() => room.state.phase === 'lobby' && room.state.paused === false);
  });
});

describe('game options (language, category…)', () => {
  /** Shows the options it got, then ends after 0.2 s. */
  const optGame: GameRules = {
    info: {
      id: 'test-opt',
      name: 'Opt',
      tagline: 'test',
      minPlayers: 1,
      maxPlayers: 4,
      options: [
        { id: 'language', label: 'Language', choices: [{ id: 'en', label: 'English' }, { id: 'ar', label: 'Arabic' }] },
        { id: 'size', label: 'Size', choices: [{ id: 'small', label: 'Small' }, { id: 'big', label: 'Big' }] },
      ],
    },
    create(options) {
      return {
        start(ctx) {
          ctx.setView({ options });
          ctx.setPhase('only', 0.2);
        },
        onPhaseEnd(ctx) {
          ctx.endGame();
        },
      };
    },
  };
  beforeAll(() => GAMES.set(optGame.info.id, optGame));
  afterAll(() => GAMES.delete(optGame.info.id));

  it('the leader\'s choices reach the game; Play again reuses them; bad choices are refused', async () => {
    const { tv, room, leader } = await setup(1);
    leader.send('start', { gameId: 'test-opt', options: { size: 'huge' } });
    await sleep(150);
    expect(room.state.phase).toBe('lobby');

    // The language is the room's (English here), whatever the phone sends.
    leader.send('start', { gameId: 'test-opt', options: { size: 'big', language: 'ar' } });
    await waitUntil(() => tv.state.gameView === JSON.stringify({ options: { language: 'en', size: 'big' } }));
    await waitUntil(() => room.state.phase === 'results');

    // "Play again" after the leader switched the room to Arabic: same size, the new language.
    leader.send('language', { language: 'ar' });
    await sleep(100);
    leader.send('start', { gameId: 'test-opt' });
    await waitUntil(() => room.state.phase === 'playing');
    await waitUntil(() => tv.state.gameView === JSON.stringify({ options: { language: 'ar', size: 'big' } }));
  });
});
