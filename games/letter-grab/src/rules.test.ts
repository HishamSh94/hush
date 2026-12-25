import { describe, expect, it } from 'vitest';
import { testGame, type TestGame } from '@hush/sdk/testing';
import { biggestGroup, face, firstLetter, hintFor } from './letters.ts';
import { QUESTION_FILES } from './questions.ts';
import { letterGrab } from './rules.ts';
import type { Cell, GrabPrivate, GrabView, TeamId } from './types.ts';

type Play = Extract<GrabView, { stage: 'play' }>;
const play = (t: TestGame) => t.view<Play>();
const asked = (t: TestGame, language: 'en' | 'ar' = 'en') => QUESTION_FILES[language].questions.find((q) => q.question === play(t).question)!;
const NAMES = ['Ali', 'Sara', 'Omar', 'Lina']; // coral: Ali, Omar. teal: Sara, Lina. Ali leads.

/** random 0.1: coral wins the coin. Up to the first pick. */
function begin(options: Record<string, string> = {}, names = NAMES) {
  const t = testGame(letterGrab, names, { random: [0.1], options });
  t.start();
  t.input('Ali', { go: true });
  t.advance(5000);
  expect(play(t).step).toBe('pick');
  return t;
}
const firstOpen = (t: TestGame) => play(t).cells.findIndex((c) => c.state === 'open');
const pick = (t: TestGame, at = firstOpen(t)) => t.input(play(t).picker.id, { letter: at, turn: play(t).turn });
const say = (t: TestGame, who: string, text: string) => t.input(who, { answer: text, turn: play(t).turn });
const priv = (t: TestGame, id: string) => t.privateView<GrabPrivate>(id);
const score = (t: TestGame, team: TeamId) => play(t).teams.find((x) => x.id === team)!.score;

describe('Letter Grab letters', () => {
  it('knows the first letter without "the", "ال" and hamza', () => {
    expect(['The Nile', 'apple', 'النيل', 'أسد', 'إيطاليا', 'آسيا', 'ألمانيا', 'اللوفر'].map(firstLetter)).toEqual(['N', 'A', 'ن', 'ا', 'ا', 'ا', 'ا', 'ل']);
    expect(['ه', 'ا', 'ب', 'A'].map(face)).toEqual(['هـ', 'أ', 'ب', 'A']);
  });
  it('gives two letters and the length as a hint', () => {
    expect(hintFor('Ice cream')).toEqual(['I', 'c', '', ' ', '', '', '', '', '']);
    expect(hintFor('القدس')).toEqual(['ق', 'د', '']);
  });
  it('finds the biggest group: side by side and above, never around the edge or corners', () => {
    const board = (...mine: number[]): Cell[] => Array.from({ length: 20 }, (_, i) => ({ letter: '', gold: false, state: mine.includes(i) ? 'coral' : 'open' }));
    expect(biggestGroup(board(0, 1, 6, 11), 'coral')).toBe(4);
    expect(biggestGroup(board(4, 5), 'coral')).toBe(0);
    expect(biggestGroup(board(0, 6), 'coral')).toBe(0);
    expect(biggestGroup(board(3), 'coral')).toBe(0);
  });
});

describe('Letter Grab: a game', () => {
  it('only the leader sorts the teams, and both need a player', () => {
    const t = testGame(letterGrab, ['Ali', 'Sara']);
    t.start();
    t.input('Sara', { go: true });
    expect(t.view().stage).toBe('teams');
    t.input('Ali', { move: 'Sara' });
    expect(t.view().ready).toBe(false);
    t.input('Ali', { go: true });
    expect(t.view().stage).toBe('teams');
  });

  it('starts with 20 different letters and never shows the answer', () => {
    const t = begin();
    expect(new Set(play(t).cells.map((c) => c.letter)).size).toBe(20);
    pick(t);
    const { answer } = asked(t);
    t.advance(13_000);
    expect(play(t).hint).toBeTruthy();
    for (const view of [t.view(), ...NAMES.map((n) => t.privateView(n))]) expect(JSON.stringify(view)).not.toContain(`"${answer}"`);
  });

  it('only the picker picks, and a random letter comes when time is up', () => {
    const t = begin();
    expect(play(t).team).toBe('coral');
    for (const other of NAMES.filter((n) => n !== play(t).picker.id)) t.input(other, { letter: 3, turn: 1 });
    t.input(play(t).picker.id, { letter: 99, turn: 1 });
    t.input(play(t).picker.id, { letter: 3, turn: 7 });
    expect(play(t).step).toBe('pick');
    t.advance(10_000);
    expect(play(t).step).toBe('ask');
    expect(play(t).at).not.toBe(null);
  });

  it('anyone can grab the letter; that team picks next, with a new picker', () => {
    const t = begin();
    const first = play(t).picker.id;
    pick(t, 7);
    expect(asked(t).letter).toBe(play(t).cells[7]!.letter);
    say(t, 'Sara', asked(t).answer.toUpperCase());
    expect(play(t)).toMatchObject({ step: 'result', outcome: { team: 'teal', by: 'Sara', points: 10 } });
    expect([t.score('Sara'), t.score('Lina'), t.score('Ali')]).toEqual([10, 10, 0]);
    t.advance(5000);
    expect(play(t)).toMatchObject({ step: 'pick', team: 'teal' });
    pick(t, 8);
    say(t, first, asked(t).answer);
    t.advance(5000);
    expect(play(t).team).toBe('coral');
    expect(play(t).picker.id).not.toBe(first);
  });

  it('a wrong answer locks only that phone for 3 seconds, and the TV never says what was typed', () => {
    const t = begin();
    pick(t);
    const { answer } = asked(t);
    say(t, 'Sara', 'Blobfish');
    expect(priv(t, 'Sara')).toMatchObject({ verdict: 'WRONG', tries: 1 });
    expect(play(t).tried).toEqual([{ id: 1, name: 'Sara', team: 'teal' }]);
    expect(JSON.stringify(t.view())).not.toContain('Blobfish');
    say(t, 'Sara', answer);
    expect(play(t).step).toBe('ask');
    t.advance(3000);
    say(t, 'Sara', answer);
    expect(play(t).outcome?.by).toBe('Sara');
  });

  it('the right thing under a name with another letter: no lock', () => {
    const t = begin();
    // Letters with such a question are found by playing on.
    for (let i = 0; i < 40 && t.view().stage === 'play'; i++) {
      pick(t);
      const q = asked(t);
      const other = q.also?.find((name) => firstLetter(name) !== q.letter);
      if (other) {
        say(t, 'Ali', other);
        expect(priv(t, 'Ali').verdict).toBe('LETTER');
        expect(play(t).tried).toEqual([]);
        say(t, 'Ali', q.answer);
        expect(play(t).outcome?.by).toBe('Ali');
        return;
      }
      say(t, 'Ali', q.answer);
      t.advance(5000);
    }
    throw new Error('No such question');
  });

  it('nobody knows it: the other team picks, and the letter closes the second time', () => {
    const t = begin();
    pick(t, 4);
    const first = asked(t).id;
    t.advance(25_000);
    expect(play(t).outcome).toMatchObject({ team: null, closed: false });
    expect(play(t).outcome!.answer).toBeTruthy();
    t.advance(5000);
    expect(play(t)).toMatchObject({ team: 'teal', at: null });
    pick(t, 4);
    expect(asked(t).id).not.toBe(first);
    t.advance(25_000);
    expect(play(t).outcome).toMatchObject({ team: null, closed: true });
    expect(play(t).cells[4]!.state).toBe('closed');
  });

  it('touching letters pay more, the last 5 are golden, and the best team wins', () => {
    const t = begin();
    for (let i = 0; i < 20; i++) {
      const { cells } = play(t);
      expect(cells.filter((c) => c.gold && c.state === 'open')).toHaveLength(i >= 15 ? 20 - i : 0);
      const before = score(t, 'coral');
      pick(t);
      say(t, 'Ali', asked(t).answer);
      const more = i === 0 ? 10 : i === 1 ? 30 : i >= 15 ? 30 : 20; // the group grows by one (by two at its start)
      expect(score(t, 'coral') - before, `letter ${i}`).toBe(more);
      expect(play(t).outcome!.points).toBe(more);
      t.advance(5000);
    }
    expect(t.view()).toMatchObject({ stage: 'final', winner: 'coral' });
    expect(t.score('Omar')).toBe(15 * 10 + 5 * 20 + 20 * 10);
    t.advance(3000);
    t.input('Ali', { next: true });
    expect(t.ended()).toBe(true);
  });

  it('plays only the chosen level, in Arabic too', () => {
    for (const level of ['medium', 'hard'] as const) {
      const t = begin({ language: 'ar', level });
      for (let i = 0; i < 6; i++) {
        pick(t);
        expect(asked(t, 'ar').level).toBe(level);
        say(t, 'Ali', asked(t, 'ar').answer);
        t.advance(5000);
      }
    }
  });

  it('goes on when the picker leaves, and ends when a team is empty', () => {
    const t = begin();
    t.leave('Ali');
    expect(play(t).picker.id).toBe('Omar');
    t.leave('Omar');
    expect(t.ended()).toBe(true);
  });

  it('everyone for themselves: own letters, own points; the grabber picks next', () => {
    const t = testGame(letterGrab, ['Ali', 'Sara', 'Omar'], { random: [0.1], options: { mode: 'solo' } });
    t.start();
    expect(t.view()).toMatchObject({ stage: 'teams', solo: true, ready: true });
    t.advance(600_000);
    t.input('Sara', { go: true });
    expect(t.view().stage).toBe('teams');
    t.input('Ali', { go: true });
    expect(t.view()).toMatchObject({ stage: 'coin', starter: 'Ali' });
    t.advance(5000);
    expect(play(t).picker.id).toBe('Ali');
    pick(t);
    say(t, 'Omar', asked(t).answer);
    expect(['Ali', 'Sara', 'Omar'].map((n) => t.score(n))).toEqual([0, 0, 10]);
    t.advance(5000);
    expect(play(t).picker.id).toBe('Omar');
    pick(t);
    t.advance(30_000); // nobody knew it: the next player picks
    expect(play(t).picker.id).toBe('Ali');
    t.leave('Omar');
    expect(play(t).cells.filter((c) => c.state === 'closed')).toHaveLength(1);
    while (t.view().stage === 'play') {
      pick(t);
      say(t, 'Sara', asked(t).answer);
      t.advance(5000);
    }
    expect(t.view()).toMatchObject({ stage: 'final', solo: true, winner: 'Sara' });
    expect(t.crash).toBeUndefined();
  });

  it('everyone for themselves: the picker leaves, the next one picks; alone, the game ends', () => {
    const t = testGame(letterGrab, ['Ali', 'Sara', 'Omar'], { random: [0.1], options: { mode: 'solo' } });
    t.start();
    t.input('Ali', { go: true });
    t.advance(5000);
    t.leave('Ali');
    expect(play(t).picker.id).toBe('Sara');
    t.leave('Sara');
    expect(t.ended()).toBe(true);
  });
});
