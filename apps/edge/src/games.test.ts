// Every game in a Cloudflare room, with fake phones: it starts, takes moves for minutes of game time without
// crashing, and the room only sends what changed.
import { describe, expect, it } from 'vitest';
import { EDGE_GAMES } from './games.ts';
import { flush, setup } from './fakes.ts';

/** Moves the games understand (each game ignores the ones that aren't its own). */
const MOVES: unknown[] = [
  { next: true },
  { tap: true },
  { move: 1 },
  { move: -1 },
  { shoot: true },
  { answer: 0 },
  { answer: 1 },
  { choice: 0 },
  { vote: 0 },
  { start: 1 },
  { stop: 1, ms: 3000 },
  { text: 'banana' },
  { guess: 'apple' },
  { pick: 0 },
  { ready: true },
];

describe('every game runs in a Cloudflare room', () => {
  for (const [id, rules] of EDGE_GAMES) {
    it(`${rules.info.name}`, async () => {
      const room = setup(EDGE_GAMES);
      const count = Math.max(rules.info.minPlayers, Math.min(4, rules.info.maxPlayers));
      const phones = Array.from({ length: count }, (_, i) => room.connect({ role: 'player', name: `P${i + 1}` }));
      room.say(phones[0]!, { type: 'start', gameId: id });
      await flush();
      expect(room.tv.state().phase, 'the game should start').toBe('playing');

      // Five minutes of play: every phone sends a few moves every half second (the leader also presses "next").
      let step = 0;
      for (let t = 0; t < 5 * 60_000 && room.tv.state().phase === 'playing'; t += 500) {
        for (const phone of phones) {
          room.say(phone, { type: 'ping', sentAt: 0 });
          room.say(phone, { type: 'input', data: MOVES[step++ % MOVES.length] });
          room.say(phone, { type: 'input', data: MOVES[(step * 7) % MOVES.length] });
        }
        room.say(room.tv, { type: 'ping', sentAt: 0 });
        await room.clock.advance(500);
      }
      // Played to the end, or still playing: never thrown back to the lobby by a crash.
      expect(room.tv.state().phase).not.toBe('lobby');
      expect(phones.every((p) => p.closedWith === null)).toBe(true);
    });
  }
});

/** Things no real phone sends: wrong types, odd numbers, huge lists, names of built-in properties. */
const ODD: unknown[] = [null, undefined, NaN, Infinity, -1, 1e308, 0.5, 99999, '', '<img src=x onerror=alert(1)>', 'x'.repeat(5000), '__proto__', 'constructor', [], [null], {}, { length: -1 }, true];
const FIELDS = ['next', 'tap', 'move', 'shoot', 'answer', 'choice', 'vote', 'start', 'stop', 'ms', 'text', 'guess', 'pick', 'ready', 'card', 'marble', 'team', 'teams', 'x', 'y', 'name', 'rename', 'go', 'shuffle', 'clue', 'skip', 'done', 'button', 'playerId', 'target', 'word', 'index', 'id'];

describe('a cheating phone cannot crash a game', () => {
  for (const [id, rules] of EDGE_GAMES) {
    it(`${rules.info.name}`, async () => {
      const room = setup(EDGE_GAMES);
      const count = Math.max(rules.info.minPlayers, Math.min(4, rules.info.maxPlayers));
      const phones = Array.from({ length: count }, (_, i) => room.connect({ role: 'player', name: `P${i + 1}` }));
      room.say(phones[0]!, { type: 'start', gameId: id });
      await flush();
      let step = 0;
      for (let t = 0; t < 4 * 60_000 && room.tv.state().phase === 'playing'; t += 250) {
        for (const phone of phones) {
          room.say(phone, { type: 'ping', sentAt: 0 });
          const odd = ODD[step % ODD.length];
          const field = FIELDS[(step * 7) % FIELDS.length]!;
          room.say(phone, { type: 'input', data: step % 11 === 0 ? odd : { [field]: odd, [FIELDS[(step * 13) % FIELDS.length]!]: ODD[(step * 5) % ODD.length] } });
          room.say(phone, { type: 'input', data: MOVES[step % MOVES.length] }); // real moves too, so the game goes on
          step++;
        }
        room.say(room.tv, { type: 'ping', sentAt: 0 });
        await room.clock.advance(250);
      }
      expect(room.tv.state().phase, 'a crash sends everyone to the lobby').not.toBe('lobby');
    });
  }
});

describe('sending only what changed', () => {
  it('during Goal Rush the 30-times-a-second updates carry only the game', async () => {
    const room = setup(EDGE_GAMES);
    const ali = room.connect({ role: 'player', name: 'Ali' });
    room.say(ali, { type: 'start', gameId: 'goal-rush' });
    room.say(ali, { type: 'ping', sentAt: 0 });
    await room.clock.advance(2000);
    room.say(ali, { type: 'input', data: { next: true } });
    await room.clock.advance(500);
    room.tv.messages.length = 0;
    room.say(ali, { type: 'ping', sentAt: 0 });
    await room.clock.advance(1000);
    const patches = room.tv.messages.filter((m) => m.t === 'patch');
    expect(patches.length).toBeGreaterThan(10);
    for (const m of patches) if (m.t === 'patch') expect(Object.keys(m.p)).toEqual(['game']);
  });

  it('a phone joining in the middle of a change starts from what everyone else has', async () => {
    const room = setup(EDGE_GAMES);
    const ali = room.connect({ role: 'player', name: 'Ali' });
    await flush();
    room.say(ali, { type: 'night', on: true });
    const sara = room.connect({ role: 'player', name: 'Sara' }); // before the night change went out
    room.say(ali, { type: 'night', on: false });
    await flush();
    expect(sara.state().night).toBe(false);
    expect(room.tv.state().night).toBe(false);
    expect(sara.state().players.map((p) => p.name)).toEqual(['Ali', 'Sara']);
  });
});
