import { describe, expect, it } from 'vitest';
import { testGame } from '@hush/sdk/testing';
import { quickTap } from './rules.ts';

// random 0.5 -> the surprise wait is 2 + 0.5 * 3 = 3.5 seconds.
const WAIT = 3500;

describe('Quick Tap', () => {
  it('waits a hidden amount of time, then shows GO', () => {
    const t = testGame(quickTap, ['Ali', 'Sara']);
    t.start();
    expect(t.view()).toMatchObject({ stage: 'ready', round: 1, rounds: 3 });
    expect(t.phase().endsAt).toBe(0); // no countdown on screen
    t.advance(WAIT);
    expect(t.view()).toMatchObject({ stage: 'go', round: 1 });
  });

  it('the first tap after GO wins the round and 100 points, with the reaction time', () => {
    const t = testGame(quickTap, ['Ali', 'Sara']);
    t.start();
    t.advance(WAIT + 250);
    t.input('Sara', { tap: true });
    t.input('Ali', { tap: true }); // too slow
    expect(t.view()).toMatchObject({ stage: 'result', winnerId: 'Sara', winnerName: 'Sara', reactionMs: 250 });
    expect([t.score('Sara'), t.score('Ali')]).toEqual([100, 0]);
  });

  it('tapping before GO is a false start: locked out for that round', () => {
    const t = testGame(quickTap, ['Ali', 'Sara']);
    t.start();
    t.advance(1000);
    t.input('Ali', { tap: true });
    expect(t.privateView('Ali')).toEqual({ falseStart: true });
    expect(t.view()).toMatchObject({ stage: 'ready', early: ['Ali'] });
    t.advance(WAIT);
    t.input('Ali', { tap: true }); // ignored
    expect(t.view().stage).toBe('go');
    t.input('Sara', { tap: true });
    expect(t.view()).toMatchObject({ stage: 'result', winnerId: 'Sara' });
  });

  it('the lock-out ends with the round', () => {
    const t = testGame(quickTap, ['Ali']);
    t.start();
    t.input('Ali', { tap: true }); // false start in round 1
    t.advance(WAIT + 5000 + 3000); // GO times out, result shows, round 2 starts
    expect(t.view()).toMatchObject({ stage: 'ready', round: 2 });
    expect(t.privateView('Ali')).toEqual({ falseStart: false });
  });

  it('nobody tapping in time: no winner', () => {
    const t = testGame(quickTap, ['Ali']);
    t.start();
    t.advance(WAIT + 5000);
    expect(t.view()).toMatchObject({ stage: 'result', winnerId: '' });
  });

  it('ends after 3 rounds', () => {
    const t = testGame(quickTap, ['Ali']);
    t.start();
    for (let round = 1; round <= 3; round++) {
      t.advance(WAIT);
      t.input('Ali', { tap: true });
      t.advance(3000);
    }
    expect(t.ended()).toBe(true);
    expect(t.score('Ali')).toBe(300);
  });

  it('ignores junk input', () => {
    const t = testGame(quickTap, ['Ali']);
    t.start();
    t.advance(WAIT);
    t.input('Ali', 'tap');
    t.input('Ali', { tap: 'yes' });
    t.input('Ali', null);
    expect(t.view().stage).toBe('go');
  });
});
