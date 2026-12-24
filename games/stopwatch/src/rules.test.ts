import { describe, expect, it } from 'vitest';
import { testGame } from '@hush/sdk/testing';
import { TAP_GUARD_MS } from '@hush/sdk/game';
import { stopwatch } from './rules.ts';
import { pointsFor } from './types.ts';

// First random 0 -> round 1 is the long one; then 0.098 -> target = 1001 + floor(0.098 * 500) = 1050 = 10.50 s.
const TARGET = 1050;
const RANDOM = [0, 0.098];

/** Starts a game and skips the how-to-play (Ali is the leader). */
function play(names = ['Ali', 'Sara', 'Omar'], rounds = '5') {
  const t = testGame(stopwatch, names, { options: { rounds }, random: RANDOM });
  t.start();
  t.input('Ali', { next: true });
  return t;
}

describe('Stopwatch Challenge', () => {
  it('shows how to play, then a target time with no clock on screen', () => {
    const t = testGame(stopwatch, ['Ali', 'Sara'], { random: RANDOM });
    t.start();
    expect(t.view()).toMatchObject({ stage: 'intro', total: 5 });
    t.input('Sara', { next: true }); // not the leader: ignored
    expect(t.view().stage).toBe('intro');
    t.advance(600_000); // no timer: the rules stay until the leader starts
    expect(t.view().stage).toBe('intro');
    t.letsPlay();
    expect(t.view()).toMatchObject({ stage: 'play', round: 1, total: 5, target: TARGET });
    expect(t.phase().endsAt).toBe(0); // hidden: nothing to count with
    expect(t.privateView('Sara')).toEqual({ round: 1, state: 'waiting' });
  });

  it('targets are 1.00 to 10.00 seconds, or 10.01 to 15.00 in the long round', () => {
    expect(testTarget([0.5, 0])).toBe(100);
    expect(testTarget([0.5, 0.9999])).toBe(1000);
    expect(testTarget([0, 0])).toBe(1001);
    expect(testTarget([0, 0.9999])).toBe(1500);
  });

  it('exactly one round of every 5 is a long one, not always the same', () => {
    let seed = 7;
    const random = Array.from({ length: 400 }, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
    const places = new Set<number>();
    for (let game = 0; game < 12; game++) {
      const t = testGame(stopwatch, ['Ali'], { options: { rounds: '15' }, random: random.slice(game * 20) });
      t.start();
      t.input('Ali', { next: true });
      const long: boolean[] = [];
      for (let round = 1; round <= 15; round++) {
        expect(t.view()).toMatchObject({ stage: 'play', round });
        expect(t.view().target).toBeLessThanOrEqual(1500);
        long.push(t.view().target > 1000);
        t.input('Ali', { start: round });
        t.input('Ali', { stop: round, ms: 0 });
        t.advance(TAP_GUARD_MS);
        t.input('Ali', { next: true });
      }
      for (let i = 0; i < 15; i += 5) {
        const five = long.slice(i, i + 5);
        expect(five.filter(Boolean)).toHaveLength(1);
        places.add(five.indexOf(true));
      }
    }
    expect(places.size).toBe(5);
  });

  it('scores by distance: exact to the hundredth = PERFECT, closest first', () => {
    const t = play();
    t.input('Ali', { start: 1 });
    t.input('Sara', { start: 1 });
    t.input('Omar', { start: 1 });
    expect(t.view().players.map((p: { state: string }) => p.state)).toEqual(['counting', 'counting', 'counting']);
    t.advance(12_000);
    t.input('Ali', { stop: 1, ms: 10_500 }); // exactly 10.50
    t.input('Sara', { stop: 1, ms: 10_754 }); // 0.25 late
    expect(t.view().stage).toBe('play'); // Omar still counting
    t.input('Omar', { stop: 1, ms: 9_000 }); // 1.50 early
    const view = t.view();
    expect(view.stage).toBe('reveal');
    expect(view.perfect).toEqual(['Ali']);
    expect(view.results.map((r: { name: string; cs: number; offCs: number; points: number }) => [r.name, r.cs, r.offCs, r.points])).toEqual([
      ['Ali', 1050, 0, 1500],
      ['Sara', 1075, 25, 900],
      ['Omar', 900, -150, 400],
    ]);
    expect([t.score('Ali'), t.score('Sara'), t.score('Omar')]).toEqual([1500, 900, 400]);
  });

  it('the TV never shows who has stopped (a clue about the target)', () => {
    const t = play(['Ali', 'Sara']);
    expect(t.view().players.map((p: { state: string }) => p.state)).toEqual(['waiting', 'waiting']);
    t.input('Ali', { start: 1 });
    t.input('Sara', { start: 1 });
    const before = JSON.stringify(t.view());
    t.advance(3_000);
    t.input('Ali', { stop: 1, ms: 3_000 });
    expect(JSON.stringify(t.view())).toBe(before); // nothing changed for the TV
    expect(t.privateView('Ali')).toEqual({ round: 1, state: 'stopped' }); // only Ali's phone knows
  });

  it('points: 40 fewer per 0.1 s off, never below 0', () => {
    expect(pointsFor(0, false)).toBe(1500);
    expect(pointsFor(1, false)).toBe(996);
    expect(pointsFor(-10, false)).toBe(960);
    expect(pointsFor(250, false)).toBe(0);
    expect(pointsFor(900, false)).toBe(0);
    expect(pointsFor(5, true)).toBe(0);
  });

  it('a stopwatch past 25 seconds is stopped for you: 25.00 s and 0 points', () => {
    const t = play(['Ali', 'Sara']);
    t.input('Ali', { start: 1 });
    t.input('Sara', { start: 1 });
    t.advance(26_000);
    t.input('Ali', { stop: 1, ms: 25_000 }); // the phone stops itself at 25 s
    t.input('Sara', { stop: 1, ms: 10_450 });
    const ali = t.view().results.find((r: { id: string }) => r.id === 'Ali');
    expect(ali).toMatchObject({ cs: 2500, points: 0, timedOut: true });
    expect(t.score('Ali')).toBe(0);
  });

  it('a phone that never stops (or never starts) gets 25.00 s when the round runs out', () => {
    const t = play(['Ali', 'Sara']);
    t.input('Ali', { start: 1 });
    t.advance(45_000);
    expect(t.view().stage).toBe('reveal');
    expect(t.view().results).toEqual([
      expect.objectContaining({ id: 'Ali', cs: 2500, points: 0, timedOut: true, missed: false }),
      expect.objectContaining({ id: 'Sara', cs: 2500, points: 0, timedOut: true, missed: true }),
    ]);
  });

  it("the phone's time can't be longer than the server saw (no cheating by sending a bigger number)", () => {
    const t = play(['Ali']);
    t.input('Ali', { start: 1 });
    t.advance(3_000);
    t.input('Ali', { stop: 1, ms: 10_500 });
    expect(t.view().results[0]).toMatchObject({ cs: 350 }); // 3 s + 0.5 s slack at most
  });

  it('a reloaded phone without its own time uses the server clock', () => {
    const t = play(['Ali']);
    t.input('Ali', { start: 1 });
    t.advance(10_500);
    t.input('Ali', { stop: 1 });
    expect(t.view().results[0]).toMatchObject({ cs: 1050, perfect: true });
  });

  it('ignores stop before start, double taps and taps from an old round', () => {
    const t = play(['Ali', 'Sara']);
    t.input('Ali', { stop: 1, ms: 1000 }); // never started
    t.input('Ali', { start: 2 }); // wrong round
    expect(t.privateView('Ali')).toEqual({ round: 1, state: 'waiting' });
    t.input('Ali', { start: 1 });
    t.advance(5_000);
    t.input('Ali', { stop: 1, ms: 5_000 });
    t.input('Ali', { stop: 1, ms: 4_000 }); // second stop: ignored
    expect(t.privateView('Ali')).toEqual({ round: 1, state: 'stopped' });
    t.input('Sara', { start: 1 });
    t.input('Sara', { stop: 1, ms: 100 });
    expect(t.view().results.find((r: { id: string }) => r.id === 'Ali').cs).toBe(500);
  });

  it('plays the chosen number of rounds, then ends; the leader can skip the results', () => {
    const t = play(['Ali'], '10');
    for (let round = 1; round <= 10; round++) {
      expect(t.view()).toMatchObject({ stage: 'play', round, total: 10 });
      t.input('Ali', { start: round });
      t.advance(1_000);
      t.input('Ali', { stop: round, ms: 1_000 });
      expect(t.view().stage).toBe('reveal');
      if (round % 2) {
        t.advance(TAP_GUARD_MS);
        t.input('Ali', { next: true });
      }
      else t.advance(12_000);
    }
    expect(t.ended()).toBe(true);
  });

  it('a Next right as the results appear is ignored (the finger lifting from STOP)', () => {
    const t = play(['Ali']);
    t.input('Ali', { start: 1 });
    t.advance(2_000);
    t.input('Ali', { stop: 1, ms: 2_000 });
    expect(t.view().stage).toBe('reveal');
    t.advance(300);
    t.input('Ali', { next: true }); // ghost tap
    expect(t.view()).toMatchObject({ stage: 'reveal', round: 1 });
    t.advance(TAP_GUARD_MS);
    t.input('Ali', { next: true }); // a real tap
    expect(t.view()).toMatchObject({ stage: 'play', round: 2 });
  });

  it('a player who leaves mid-round does not hold up the others', () => {
    const t = play(['Ali', 'Sara']);
    t.input('Ali', { start: 1 });
    t.input('Ali', { stop: 1, ms: 0 });
    expect(t.view().stage).toBe('play');
    t.leave('Sara');
    expect(t.view().stage).toBe('reveal');
    expect(t.view().results).toHaveLength(1);
  });
});

function testTarget(random: number[]) {
  const t = testGame(stopwatch, ['Ali'], { random });
  t.start();
  t.input('Ali', { next: true });
  return t.view().target;
}
