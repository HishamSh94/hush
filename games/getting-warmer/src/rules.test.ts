import { describe, expect, it } from 'vitest';
import { testGame, type TestGame } from '@hush/sdk/testing';
import { isOffensive } from '@hush/shared';
import { gettingWarmer } from './rules.ts';
import { wordBook } from './books.ts';
import { wordKey } from './words.ts';
import type { RoundResult, TeamId, WarmPrivate, WarmView } from './types.ts';

type Round = Extract<WarmView, { stage: 'round' }>;
const round = (t: TestGame) => t.view<Round>();
const priv = (t: TestGame, id: string) => t.privateView<WarmPrivate>(id);
const side = (t: TestGame, team: TeamId) => round(t).sides.find((s) => s.team === team)!;
const FOUR = ['Ali', 'Sara', 'Omar', 'Lina']; // coral: Ali (captain, leader), Omar. teal: Sara (captain), Lina.
const SIX = [...FOUR, 'Zaid', 'Nour'];

function begin(names = FOUR, options: Record<string, string> = {}, memory: Record<string, unknown> = {}) {
  const t = testGame(gettingWarmer, names, { options, memory });
  t.start();
  t.input('Ali', { go: true });
  return t;
}
function playing(names = FOUR, options: Record<string, string> = {}, memory: Record<string, unknown> = {}) {
  const t = begin(names, options, memory);
  t.input('Ali', { next: true });
  t.advance(4000);
  expect(round(t).step).toBe('play');
  return t;
}
/** The secret words of the round now being played. */
const secrets = (t: TestGame) => {
  const [coral, teal] = t.items.at(-1)!.text.split(' / ');
  return { coral: coral!, teal: teal! };
};
/** The words of a team's round in order of closeness. */
const order = (word: string, language: 'en' | 'ar' = 'en') => {
  const book = wordBook(language);
  const secret = [...book.easy, ...book.hard].find((s) => s.word === word)!;
  return [...book.order(secret)].map((i) => book.words[i]!);
};
const say = (t: TestGame, id: string, guess: string) => t.input(id, { guess, round: round(t).round });
const results = (t: TestGame) => t.view<{ results: RoundResult[] }>().results;

describe('Getting Warmer: the word data', () => {
  it.each(['en', 'ar'] as const)('%s: every secret word has a full, sensible order', (language) => {
    const book = wordBook(language);
    expect(book.words.length).toBeGreaterThan(5000);
    expect(new Set(book.words.map((w) => wordKey(w, language))).size).toBe(book.words.length);
    expect(book.words.filter(isOffensive)).toEqual([]);
    expect(book.easy.length).toBeGreaterThan(200);
    expect(book.hard.length).toBeGreaterThan(100);
    expect(new Set([...book.easy, ...book.hard].map((s) => s.at)).size).toBe(book.easy.length + book.hard.length);
    for (const secret of [...book.easy, ...book.hard]) {
      expect(book.find(secret.word), secret.word).toBe(secret.at);
      const all = book.order(secret);
      expect(all[0]).toBe(secret.at);
      if (new Set(all).size !== book.words.length) throw new Error(`${secret.word}: a word is missing or twice`);
    }
  });

  it('puts words with a close meaning first', () => {
    expect(order('sea').indexOf('ocean')).toBeLessThan(10);
    expect(order('sea').indexOf('beach')).toBeLessThan(order('sea').indexOf('chair'));
    expect(order('بحر', 'ar').indexOf('شاطئ')).toBeLessThan(10);
    expect(order('بحر', 'ar').indexOf('موج')).toBeLessThan(order('بحر', 'ar').indexOf('كرسي'));
  });

  it('knows a word however it is typed', () => {
    const en = wordBook('en');
    const ar = wordBook('ar');
    expect(en.words[en.find('  OCEAN ')]).toBe('ocean');
    expect(en.words[en.find('Chairs')]).toBe('chair');
    expect(ar.words[ar.find('القمر')]).toBe('قمر');
    expect(ar.words[ar.find('مدرسه')]).toBe('مدرسة');
    expect(ar.words[ar.find('أَسَد')]).toBe('أسد');
    expect(en.find('qwrtz')).toBe(-1);
    expect(en.find('')).toBe(-1);
  });
});

describe('Getting Warmer: teams and names', () => {
  it('only the leader sorts the teams; both need a player', () => {
    const t = testGame(gettingWarmer, ['Ali', 'Sara']);
    t.start();
    t.input('Sara', { go: true });
    expect(t.view().stage).toBe('teams');
    t.input('Ali', { move: 'Sara' });
    expect(t.view().ready).toBe(false);
    t.input('Ali', { go: true });
    expect(t.view().stage).toBe('teams');
    t.input('Ali', { move: 'Sara' });
    t.input('Ali', { go: true });
    expect(t.view().stage).toBe('names');
  });

  it('the captain names the team, without bad words or the same name twice', () => {
    const t = begin();
    t.input('Omar', { name: 'Not me' });
    t.input('Ali', { name: ' The  Lions ' });
    t.input('Sara', { name: 'the lions' });
    expect(t.view().teams.map((x: { name: string }) => x.name)).toEqual(['The Lions', null]);
    expect(priv(t, 'Sara').nameProblem).toBe('TAKEN');
    t.input('Sara', { name: 'shit' });
    expect(priv(t, 'Sara').nameProblem).toBe('NOT_ALLOWED');
    t.input('Sara', { name: 'Tigers' });
    expect(t.view().teams[1].name).toBe('Tigers');
  });

  it('the rules stay on the TV until the leader starts', () => {
    const t = begin();
    t.advance(600_000);
    expect(t.view().stage).toBe('names');
    t.input('Sara', { next: true });
    expect(t.view().stage).toBe('names');
  });
});

describe('Getting Warmer: a round', () => {
  it('both teams play at once, each with its own word, and any teammate can type', () => {
    const t = playing();
    const { coral, teal } = secrets(t);
    expect(coral).not.toBe(teal);
    say(t, 'Omar', order(coral)[4]!);
    say(t, 'Lina', order(teal)[9]!);
    expect(side(t, 'coral')).toMatchObject({ count: 1, last: { place: 5, by: 'Omar' } });
    expect(side(t, 'teal')).toMatchObject({ count: 1, last: { place: 10, by: 'Lina' } });
    say(t, 'Ali', order(coral)[2]!);
    expect(side(t, 'coral').best.map((g) => g.place)).toEqual([3, 5]);
    expect(priv(t, 'Omar').list).toHaveLength(2);
    expect(priv(t, 'Sara').list).toHaveLength(1);
  });

  it('the secret words are never sent before they are found', () => {
    const t = playing();
    const { coral, teal } = secrets(t);
    say(t, 'Ali', order(coral)[50]!);
    const sent = JSON.stringify([t.view(), ...FOUR.map((id) => t.privateView(id))]);
    expect(sent).not.toContain(`"${coral}"`);
    expect(sent).not.toContain(`"${teal}"`);
  });

  it('unknown, repeated, rude and double words do not count', () => {
    const t = playing();
    const word = order(secrets(t).coral)[7]!;
    say(t, 'Ali', word);
    say(t, 'Omar', word.toUpperCase());
    expect(priv(t, 'Omar').answer).toMatchObject({ problem: 'TRIED', place: 8 });
    say(t, 'Omar', 'qwrtz');
    expect(priv(t, 'Omar').answer).toMatchObject({ problem: 'UNKNOWN', place: null });
    say(t, 'Omar', 'fuck');
    expect(priv(t, 'Omar').answer).toMatchObject({ problem: 'NOT_ALLOWED', word: '' });
    say(t, 'Omar', 'blue whale song');
    expect(priv(t, 'Omar').answer).toMatchObject({ problem: 'ONE_WORD' });
    say(t, 'Omar', '   ');
    t.input('Omar', { guess: 5, round: 1 });
    t.input('Omar', { guess: 'chair', round: 2 });
    expect(side(t, 'coral').count).toBe(1);
  });

  it('3 or more in both teams: 5 seconds between answers, for that player only', () => {
    const t = playing(SIX);
    const words = order(secrets(t).coral);
    expect(round(t).waits).toBe(true);
    say(t, 'Ali', words[20]!);
    expect(priv(t, 'Ali').waitMs).toBe(5000);
    say(t, 'Ali', words[21]!);
    say(t, 'Omar', words[22]!);
    expect(side(t, 'coral').count).toBe(2);
    t.advance(5000);
    say(t, 'Ali', words[21]!);
    expect(side(t, 'coral').count).toBe(3);
    // A word that did not count costs no waiting.
    t.advance(5000);
    say(t, 'Ali', 'qwrtz');
    say(t, 'Ali', words[23]!);
    expect(side(t, 'coral').count).toBe(4);
  });

  it('smaller or uneven teams never wait', () => {
    const t = playing(SIX.slice(0, 5));
    const words = order(secrets(t).coral);
    say(t, 'Ali', words[20]!);
    say(t, 'Ali', words[21]!);
    expect(side(t, 'coral').count).toBe(2);
  });

  it('the captain has one hint in each round: a closer word for 5 guesses', () => {
    const t = playing();
    const { coral } = secrets(t);
    say(t, 'Ali', order(coral)[99]!);
    t.input('Omar', { hint: true, round: 1 });
    expect(side(t, 'coral').hintUsed).toBe(false);
    t.input('Ali', { hint: true, round: 1 });
    expect(side(t, 'coral')).toMatchObject({ hintUsed: true, count: 6, last: { by: null, place: 50 } });
    t.input('Ali', { hint: true, round: 1 });
    expect(side(t, 'coral').count).toBe(6);
  });

  it('first team finds it: 30 seconds more for the other; points for both', () => {
    const t = playing();
    const { coral, teal } = secrets(t);
    say(t, 'Ali', order(coral)[3]!);
    say(t, 'Omar', coral);
    expect(side(t, 'coral').found).toBe(true);
    expect(round(t).lastChance).toBe(true);
    say(t, 'Ali', order(coral)[9]!); // done: typing does nothing
    expect(side(t, 'coral').count).toBe(2);
    say(t, 'Lina', order(teal)[30]!);
    t.advance(29_900);
    expect(round(t).step).toBe('play');
    t.advance(200);
    expect(results(t)).toMatchObject([
      { team: 'coral', word: coral, found: true, guesses: 2, points: 100 - 4 + 20, first: true },
      { team: 'teal', word: teal, found: false, guesses: 1, points: 20 },
    ]);
    expect(t.score('Omar')).toBe(116);
    expect(t.score('Sara')).toBe(20);
  });

  it('the last chance is never longer than the time that was left', () => {
    const t = playing();
    t.advance(170_000);
    say(t, 'Ali', secrets(t).coral);
    t.advance(9_900);
    expect(round(t).step).toBe('play');
    t.advance(200);
    expect(t.view().stage).toBe('result');
  });

  it('both found it: the round ends, only the first gets the extra 20', () => {
    const t = playing();
    const { coral, teal } = secrets(t);
    say(t, 'Sara', teal);
    say(t, 'Ali', coral);
    expect(round(t).step).toBe('landing');
    t.advance(3000);
    expect(results(t).map((r) => r.points)).toEqual([98, 118]);
  });

  it('a hint alone gives no points, and time decides the round length', () => {
    const t = playing(FOUR, { minutes: '2' });
    t.input('Ali', { hint: true, round: 1 });
    t.advance(119_000);
    expect(round(t).step).toBe('play');
    t.advance(1_100);
    expect(results(t).map((r) => r.points)).toEqual([0, 0]);
  });
});

describe('Getting Warmer: the whole game', () => {
  const finishRound = (t: TestGame) => {
    say(t, 'Ali', secrets(t).coral);
    t.input('Ali', { endRound: true });
    t.advance(2000);
    t.input('Ali', { next: true });
  };

  it.each(['en', 'ar'])('%s: 3 rounds, the last one hard, then the guesses of each team', (language) => {
    const t = playing(FOUR, { language });
    finishRound(t);
    t.advance(4000);
    finishRound(t);
    t.advance(4000);
    const book = wordBook(language as 'en' | 'ar');
    expect(book.hard.map((s) => s.word)).toContain(secrets(t).coral);
    finishRound(t);
    expect(t.view()).toMatchObject({ stage: 'final', winner: 'coral' });
    expect(t.view().history).toHaveLength(3);
    expect(t.rounds).toBe(3);
    t.advance(12_000);
    expect(t.ended()).toBe(true);
    expect(t.score('Ali')).toBe(354);
  });

  it('only the leader can end a round', () => {
    const t = playing();
    t.input('Sara', { endRound: true });
    expect(t.view().stage).toBe('round');
  });

  it('a room does not get the same secret word twice until all were played', () => {
    const memory: Record<string, unknown> = {};
    const seen: string[] = [];
    for (let game = 0; game < 20; game++) {
      const t = playing(FOUR, {}, memory);
      for (let r = 0; r < 3; r++) {
        seen.push(secrets(t).coral, secrets(t).teal);
        finishRound(t);
        t.advance(4000);
      }
    }
    expect(new Set(seen).size).toBe(120);
  });

  it('a captain whose phone is off hands over; an empty team ends the game', () => {
    const t = playing();
    t.players.find((p) => p.id === 'Sara')!.connected = false;
    t.advance(17_000);
    expect(round(t).teams[1]!.captain).toBe('Lina');
    t.leave('Sara');
    expect(t.ended()).toBe(false);
    t.leave('Lina');
    expect(t.ended()).toBe(true);
  });
});
