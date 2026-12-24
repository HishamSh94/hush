import { describe, expect, it } from 'vitest';
import { testGame, type TestGame } from '@hush/sdk/testing';
import { TAP_GUARD_MS } from '@hush/sdk/game';
import { tapRush } from './rules.ts';
import { CHALLENGES, GO_WORD_AR, TRAP_WORDS_AR, type Challenge } from './types.ts';

// With ctx.random() = 0.5 (the test default) the order is: go, traps, count, colour, race.
// GO waits 3.5 s; Traps shows 3 fakes ("NOW?"), GO after 8.25 s; Exactly asks for 9 taps; flashes last 0.95 s.

/** Starts a game, skips the how-to-play (Ali is the leader) and the "next challenge" screen. */
function play(names = ['Ali', 'Sara', 'Omar'], rounds = '5') {
  const t = testGame(tapRush, names, { options: { rounds } });
  t.start();
  t.input('Ali', { next: true });
  t.advance(4_000);
  return t;
}

/** Ends the current round's results and the next announce. */
function nextRound(t: TestGame) {
  t.advance(TAP_GUARD_MS); // a Next right as the results appear is ignored (ghost tap)
  t.input('Ali', { next: true });
  t.advance(4_000);
}

/** Lets the current round run out (no taps) until its results show. */
function finishRound(t: TestGame) {
  for (let i = 0; i < 200 && t.view().stage !== 'result'; i++) t.advance(250);
}

const tapMany = (t: TestGame, id: string, round: number, n: number, gapMs = 100) => {
  for (let i = 0; i < n; i++) {
    t.input(id, { tap: round });
    t.advance(gapMs);
  }
};

describe('Tap Rush', () => {
  it('how to play, then "next challenge", then the round; the first round is always GO!', () => {
    const t = testGame(tapRush, ['Ali', 'Sara']);
    t.start();
    expect(t.view()).toMatchObject({ stage: 'intro', total: 5 });
    t.advance(600_000); // no timer: the rules stay until the leader starts
    expect(t.view().stage).toBe('intro');
    t.letsPlay();
    expect(t.view()).toMatchObject({ stage: 'announce', round: 1, challenge: 'go' });
    t.advance(4_000);
    expect(t.view()).toMatchObject({ stage: 'play', challenge: 'go', signal: '' });
    expect(t.phase().endsAt).toBe(0); // no countdown to time the GO with
  });

  it('5 rounds = every challenge once, never the same twice in a row', () => {
    const t = play(['Ali'], '15');
    const seen: Challenge[] = [];
    for (let r = 1; r <= 15; r++) {
      seen.push(t.view().challenge);
      finishRound(t);
      expect(t.view().stage).toBe('result');
      nextRound(t);
    }
    expect(new Set(seen.slice(0, 5))).toEqual(new Set(CHALLENGES));
    for (let i = 1; i < seen.length; i++) expect(seen[i]).not.toBe(seen[i - 1]);
    expect(t.ended()).toBe(true);
  });

  describe('GO!', () => {
    it('fastest after GO wins; points by place; early = out', () => {
      const t = play(['Ali', 'Sara', 'Omar', 'Lina']);
      t.input('Lina', { tap: 1 }); // before GO
      expect(t.privateView('Lina')).toMatchObject({ out: true });
      expect(t.view().out).toEqual(['Lina']);
      t.advance(3_500);
      expect(t.view().signal).toBe('GO!');
      t.advance(200);
      t.input('Sara', { tap: 1 });
      t.advance(100);
      t.input('Ali', { tap: 1 });
      t.input('Ali', { tap: 1 }); // a second tap: ignored
      t.advance(300);
      t.input('Omar', { tap: 1 }); // everyone still in has tapped: results now
      const view = t.view();
      expect(view.stage).toBe('result');
      expect(view.rows.map((r: { name: string; detail: string; points: number; place: number }) => [r.name, r.detail, r.points, r.place])).toEqual([
        ['Sara', '0.20 s', 500, 1],
        ['Ali', '0.30 s', 350, 2],
        ['Omar', '0.60 s', 250, 3],
        ['Lina', 'Out: too early', 0, 4],
      ]);
      expect(t.score('Sara')).toBe(500);
    });

    it('no tap within 3 seconds of GO = 0', () => {
      const t = play(['Ali', 'Sara']);
      t.advance(3_500 + 3_000);
      expect(t.view().rows.map((r: { detail: string }) => r.detail)).toEqual(['No tap', 'No tap']);
    });
  });

  it('Arabic room: the signal is انطلق! and the fake words are Arabic', () => {
    const t = testGame(tapRush, ['Ali', 'Sara'], { options: { rounds: '5', language: 'ar' } });
    t.start();
    t.input('Ali', { next: true });
    t.advance(4_000);
    t.advance(3_500);
    expect(t.view().signal).toBe(GO_WORD_AR);
    finishRound(t);
    nextRound(t);
    t.advance(1_300);
    expect(TRAP_WORDS_AR).toContain(t.view().signal);
    t.input('Sara', { tap: 2 });
    t.advance(8_250 - 1_300);
    expect(t.view().signal).toBe(GO_WORD_AR);
    t.advance(150);
    t.input('Ali', { tap: 2 });
    const sara = t.view().rows.find((r: { name: string }) => r.name === 'Sara');
    expect(sara.detail).toMatch(/^خرج: ضغط على /);
    expect(sara.detail).not.toMatch(/[A-Z]{2}/);
  });

  it('Traps: tapping on a fake word puts you out', () => {
    const t = play(['Ali', 'Sara']);
    finishRound(t);
    nextRound(t);
    expect(t.view()).toMatchObject({ challenge: 'traps', signal: '' });
    t.advance(1_300);
    expect(t.view().signal).toBe('NOW?');
    t.input('Sara', { tap: 2 });
    expect(t.privateView('Sara')).toMatchObject({ round: 2, out: true });
    t.advance(8_250 - 1_300);
    expect(t.view().signal).toBe('GO!');
    t.advance(150);
    t.input('Ali', { tap: 2 });
    expect(t.view().rows.map((r: { name: string; detail: string }) => [r.name, r.detail])).toEqual([
      ['Ali', '0.15 s'],
      ['Sara', 'Out: tapped NOW?'],
    ]);
  });

  it('Exactly: spot on = 400, one off = 150, the rest 0', () => {
    const t = play(['Ali', 'Sara', 'Omar']);
    for (let r = 1; r <= 2; r++) {
      finishRound(t);
      nextRound(t);
    }
    expect(t.view()).toMatchObject({ stage: 'play', challenge: 'count', target: 9 });
    tapMany(t, 'Ali', 3, 9);
    tapMany(t, 'Sara', 3, 10);
    tapMany(t, 'Omar', 3, 3);
    t.advance(8_000);
    expect(t.view().rows.map((r: { name: string; detail: string; points: number }) => [r.name, r.detail, r.points])).toEqual([
      ['Ali', '9 taps', 400],
      ['Sara', '10 taps', 150],
      ['Omar', '3 taps', 0],
    ]);
  });

  it('Your colour: +100 per right flash, −50 per wrong one, never below 0; each flash counts once', () => {
    const t = play(['Ali', 'Sara']); // Ali seat 1 = coral, Sara seat 2 = teal
    for (let r = 1; r <= 3; r++) {
      finishRound(t);
      nextRound(t);
    }
    expect(t.view()).toMatchObject({ stage: 'play', challenge: 'colour', flashNo: 1 });
    expect(t.privateView('Ali')).toMatchObject({ colour: 'coral' });
    let aliRight = 0;
    let sara = 0;
    let previous = '';
    while (t.view().stage === 'play') {
      const { flash } = t.view();
      expect(flash).not.toBe(previous); // never the same colour twice in a row
      previous = flash;
      t.advance(300); // past the grace time
      if (flash === 'coral') {
        t.input('Ali', { tap: 4 });
        t.input('Ali', { tap: 4 }); // same flash: counts once
        aliRight++;
      }
      t.input('Sara', { tap: 4 }); // Sara taps on everything
      sara += flash === 'teal' ? 100 : -50;
      t.advance(950 - 300);
    }
    expect(aliRight).toBeGreaterThanOrEqual(2);
    const rows = t.view().rows;
    expect(rows.find((r: { id: string }) => r.id === 'Ali')).toMatchObject({ points: aliRight * 100, detail: `${aliRight} right, 0 wrong` });
    expect(rows.find((r: { id: string }) => r.id === 'Sara').points).toBe(Math.max(0, sara));
  });

  it('Your colour: a tap right after the colour changes still counts for the one before', () => {
    const t = play(['Ali']);
    for (let r = 1; r <= 3; r++) {
      finishRound(t);
      nextRound(t);
    }
    // Find a coral flash followed by a different one, and tap just after the change.
    while (t.view().stage === 'play') {
      const wasCoral = t.view().flash === 'coral';
      t.advance(950);
      if (wasCoral && t.view().stage === 'play') {
        t.advance(100);
        t.input('Ali', { tap: 4 });
        break;
      }
    }
    finishRound(t);
    expect(t.view().rows[0].detail).toBe('1 right, 0 wrong');
  });

  it('Tap race: most taps wins; super-fast auto-taps are ignored', () => {
    const t = play(['Ali', 'Sara', 'Omar']);
    for (let r = 1; r <= 4; r++) {
      finishRound(t);
      nextRound(t);
    }
    expect(t.view()).toMatchObject({ stage: 'play', challenge: 'race' });
    tapMany(t, 'Ali', 5, 30, 60);
    // Sara's "taps" 10 ms apart: only every 5th counts.
    for (let i = 0; i < 50; i++) {
      t.input('Sara', { tap: 5 });
      t.advance(10);
    }
    expect(t.view().taps.find((x: { id: string }) => x.id === 'Ali').count).toBe(30); // live bars on the TV
    t.advance(5_000);
    expect(t.view().rows.map((r: { name: string; detail: string; points: number }) => [r.name, r.detail, r.points])).toEqual([
      ['Ali', '30 taps', 500],
      ['Sara', '10 taps', 350],
      ['Omar', '0 taps', 0],
    ]);
  });

  it('only the leader skips; taps from an old round are ignored', () => {
    const t = testGame(tapRush, ['Ali', 'Sara']);
    t.start();
    t.input('Sara', { next: true });
    expect(t.view().stage).toBe('intro');
    t.input('Ali', { next: true });
    t.advance(4_000);
    t.input('Sara', { tap: 0 }); // wrong round
    expect(t.privateView('Sara')).toMatchObject({ out: false });
  });

  it('a player who leaves does not hold up GO', () => {
    const t = play(['Ali', 'Sara']);
    t.advance(3_600);
    t.input('Ali', { tap: 1 });
    expect(t.view().stage).toBe('play');
    t.leave('Sara');
    expect(t.view().stage).toBe('result');
  });
});
