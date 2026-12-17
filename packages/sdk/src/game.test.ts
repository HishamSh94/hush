// The engine's own rules, checked with a tiny made-up game.
import { describe, expect, it } from 'vitest';
import { resolveOptions, type GameRules } from './game.ts';
import { testGame } from './testing.ts';

/** "Count": each phase lasts 10 s; every input scores 1; ends after 2 phases. */
const count: GameRules = {
  info: { id: 'count', name: 'Count', tagline: 'test', minPlayers: 1, maxPlayers: 10 },
  create() {
    let round = 0;
    return {
      start(ctx) {
        round = 1;
        ctx.setPhase('round', 10);
        ctx.setView({ round });
      },
      onInput(ctx, playerId, input) {
        if (input === 'boom') throw new Error('game bug');
        ctx.addScore(playerId, 1);
        ctx.setPrivateView(playerId, { mine: ctx.score(playerId) });
      },
      onPhaseEnd(ctx) {
        if (round === 2) return ctx.endGame();
        round++;
        ctx.setPhase('round', 10, { hideTimer: round === 2 });
        ctx.setView({ round });
      },
    };
  },
};

describe('game engine', () => {
  it('runs phases on the timer and ends the game', () => {
    const t = testGame(count, ['Ali']);
    t.start();
    expect(t.phase()).toEqual({ name: 'round', endsAt: t.now() + 10_000 });
    t.advance(9_999);
    expect(t.view()).toEqual({ round: 1 });
    t.advance(1);
    expect(t.view()).toEqual({ round: 2 });
    t.advance(10_000);
    expect(t.ended()).toBe(true);
  });

  it('can hide the countdown but still enforces the timer', () => {
    const t = testGame(count, ['Ali']);
    t.start();
    t.advance(10_000);
    expect(t.phase().endsAt).toBe(0); // hidden
    t.advance(10_000);
    expect(t.ended()).toBe(true);
  });

  it('keeps scores and private views', () => {
    const t = testGame(count, ['Ali', 'Sara']);
    t.start();
    t.input('Ali', 'tap');
    t.input('Ali', 'tap');
    t.input('Sara', 'tap');
    expect([t.score('Ali'), t.score('Sara')]).toEqual([2, 1]);
    expect(t.privateView('Ali')).toEqual({ mine: 2 });
    expect(t.session.privateViewOf('Sara')).toEqual({ mine: 1 });
  });

  it('ignores inputs from strangers, before start and after the end', () => {
    const t = testGame(count, ['Ali']);
    t.input('Ali', 'tap'); // not started
    t.start();
    t.input('Stranger', 'tap');
    t.advance(20_000);
    t.input('Ali', 'tap'); // ended
    expect(t.score('Ali')).toBe(0);
    expect(t.score('Stranger')).toBe(0);
  });

  it('refuses inputs that arrive after the phase timer ran out', () => {
    const t = testGame(count, ['Ali']);
    t.start();
    // Freeze time exactly at the deadline, before the timer has been handled.
    const late = t.now() + 10_000;
    (t.session as any).host.now = () => late;
    t.input('Ali', 'tap');
    expect(t.score('Ali')).toBe(0);
  });

  it('a crash in game code stops the game instead of breaking the room', () => {
    const t = testGame(count, ['Ali']);
    t.start();
    t.input('Ali', 'boom');
    expect(t.crash).toBeInstanceOf(Error);
    expect(t.session.isRunning).toBe(false);
    t.advance(30_000); // no timers left firing
    expect(t.ended()).toBe(false);
  });

  it('stop() cancels the timer', () => {
    const t = testGame(count, ['Ali']);
    t.start();
    t.session.stop();
    t.advance(30_000);
    expect(t.view()).toEqual({ round: 1 });
  });
});

describe('game options (the leader\'s choices)', () => {
  const info = {
    id: 'opt',
    name: 'Opt',
    tagline: '',
    minPlayers: 1,
    maxPlayers: 4,
    options: [
      { id: 'language', label: 'Language', choices: [{ id: 'en', label: 'English' }, { id: 'ar', label: 'Arabic' }] },
      { id: 'category', label: 'Category', choices: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }] },
    ],
  };

  it('fills missing choices with the first one', () => {
    expect(resolveOptions(info, { language: 'ar' })).toEqual({ language: 'ar', category: 'a' });
    expect(resolveOptions(info, undefined)).toEqual({ language: 'en', category: 'a' });
  });

  it('refuses values that are not allowed choices', () => {
    expect(resolveOptions(info, { language: 'fr' })).toBeNull();
    expect(resolveOptions(info, { category: 7 })).toBeNull();
  });

  it('ignores unknown keys; games without options get {}', () => {
    expect(resolveOptions(info, { language: 'en', extra: 'x' })).toEqual({ language: 'en', category: 'a' });
    expect(resolveOptions({ ...info, options: undefined }, { language: 'en' })).toEqual({});
  });
});

describe('pause (leader)', () => {
  it('stops the timer and the clock; resume goes on with the time that was left', () => {
    const t = testGame(count, ['Ali']);
    t.start();
    t.advance(4_000);
    expect(t.session.pause()).toBe(true);
    expect(t.session.isPaused).toBe(true);
    expect(t.phase()).toEqual({ name: 'round', endsAt: 0 }); // no countdown while paused
    t.advance(60_000);
    expect(t.view()).toEqual({ round: 1 }); // nothing happened during the pause
    expect(t.session.resume()).toBe(true);
    expect(t.phase()).toEqual({ name: 'round', endsAt: t.now() + 6_000 });
    t.advance(5_999);
    expect(t.view()).toEqual({ round: 1 });
    t.advance(1);
    expect(t.view()).toEqual({ round: 2 });
  });

  it('ignores moves while paused; pausing twice or resuming when not paused does nothing', () => {
    const t = testGame(count, ['Ali']);
    t.start();
    expect(t.session.resume()).toBe(false);
    t.session.pause();
    expect(t.session.pause()).toBe(false);
    t.input('Ali', 'tap');
    expect(t.score('Ali')).toBe(0);
    t.session.resume();
    t.input('Ali', 'tap');
    expect(t.score('Ali')).toBe(1);
  });

  it('a hidden timer stays hidden after resume', () => {
    const t = testGame(count, ['Ali']);
    t.start();
    t.advance(10_000); // round 2 has a hidden timer
    t.advance(3_000);
    t.session.pause();
    t.session.resume();
    expect(t.phase()).toEqual({ name: 'round', endsAt: 0 });
    t.advance(6_999);
    expect(t.ended()).toBe(false);
    t.advance(1);
    expect(t.ended()).toBe(true);
  });

  it("the game's clock does not count the pause", () => {
    let seen: number[] = [];
    const clocked: GameRules = {
      info: { id: 'clocked', name: 'Clocked', tagline: 'test', minPlayers: 1, maxPlayers: 2 },
      create: () => ({
        start(ctx) {
          seen = [ctx.now()];
        },
        onInput(ctx) {
          seen.push(ctx.now());
        },
      }),
    };
    const t = testGame(clocked, ['Ali']);
    t.start();
    t.advance(1_000);
    t.session.pause();
    t.advance(30_000);
    t.session.resume();
    t.advance(500);
    t.input('Ali', 'x');
    expect(seen[1]! - seen[0]!).toBe(1_500);
  });
});

describe('every (live action games)', () => {
  /** "Ticks": counts a tick every 100 ms; the phase timer still works beside it; ends after 1 s. */
  const ticks: GameRules = {
    info: { id: 'ticks', name: 'Ticks', tagline: 'test', minPlayers: 1, maxPlayers: 10 },
    create() {
      let n = 0;
      let stop: () => void = () => {};
      return {
        start(ctx) {
          ctx.setPhase('play', 1);
          stop = ctx.every(100, () => ctx.setView({ n: ++n }));
        },
        onInput(ctx, _id, input) {
          if (input === 'stop') stop();
          if (input === 'phase') ctx.setPhase('other', 5);
        },
        onPhaseEnd(ctx) {
          ctx.endGame();
        },
      };
    },
  };

  it('ticks beside the phase timer, a new phase does not stop it, and the game end does', () => {
    const t = testGame(ticks, ['Ali']);
    t.start();
    t.advance(350);
    expect(t.view()).toEqual({ n: 3 });
    t.input('Ali', 'phase');
    t.advance(300);
    expect(t.view()).toEqual({ n: 6 });
    t.advance(5000);
    expect(t.ended()).toBe(true);
    const at = t.view();
    t.advance(1000);
    expect(t.view()).toEqual(at);
  });

  it('skips ticks while paused, and can be stopped', () => {
    const t = testGame(ticks, ['Ali']);
    t.start();
    t.advance(200);
    t.session.pause();
    t.advance(500);
    expect(t.view()).toEqual({ n: 2 });
    t.session.resume();
    t.advance(200);
    expect(t.view()).toEqual({ n: 4 });
    t.input('Ali', 'stop');
    t.advance(300);
    expect(t.view()).toEqual({ n: 4 });
  });
});
