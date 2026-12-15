import { describe, expect, it } from 'vitest';
import { testGame } from '@hush/sdk/testing';
import { clueCard } from './rules.ts';
import { CARD_FILES } from './cards.ts';
import { INTRO_SECONDS, READY_SECONDS, RECAP_SECONDS } from './types.ts';

const S = 1000;
const OPTIONS = { language: 'en', rounds: '1', time: '60' };
const FOUR = ['Ali', 'Sara', 'Omar', 'Lina']; // Coral: Ali, Omar · Teal: Sara, Lina

function play(options: Record<string, string> = {}, names = FOUR, memory: Record<string, unknown> = {}) {
  const t = testGame(clueCard, names, { options: { ...OPTIONS, ...options }, memory });
  t.start();
  t.advance(INTRO_SECONDS * S);
  return t;
}

/** The clue giver taps Start. */
function begin(t: ReturnType<typeof play>) {
  t.input(t.view().giver.id, { start: true });
}

const giverCard = (t: ReturnType<typeof play>) => t.privateView(t.view().giver.id);

describe('Clue Card', () => {
  it('splits players into two teams by seat, then the first clue giver gets ready', () => {
    const t = testGame(clueCard, FOUR, { options: OPTIONS });
    t.start();
    const intro = t.view();
    expect(intro.stage).toBe('intro');
    expect(intro.teams.map((team: { members: { id: string }[] }) => team.members.map((m) => m.id))).toEqual([
      ['Ali', 'Omar'],
      ['Sara', 'Lina'],
    ]);
    expect(intro.turns).toBe(1);
    t.advance(INTRO_SECONDS * S);
    expect(t.view()).toMatchObject({ stage: 'ready', turn: 1, total: 4, team: 'coral', giver: { id: 'Ali' } });
  });

  it('the clue giver sees the word, the other team sees it too, their own team does not', () => {
    const t = play();
    begin(t);
    expect(t.view()).toMatchObject({ stage: 'turn', got: 0, skipped: 0 });
    const giver = t.privateView('Ali');
    expect(giver).toMatchObject({ role: 'giver', card: 1, dir: 'ltr' });
    expect(CARD_FILES.en.cards.map((c) => c.word)).toContain(giver.word);
    expect(t.privateView('Sara')).toMatchObject({ role: 'watch', card: 1, word: giver.word });
    expect(t.privateView('Lina')).toMatchObject({ role: 'watch', word: giver.word });
    expect(t.privateView('Omar')).toEqual({ turn: 1, role: 'guess' });
    // The shared view (TV) never has the word.
    expect(JSON.stringify(t.view())).not.toContain(giver.word);
  });

  it('Got it: +1 for every member of the team. Skip: free. Both move to the next word', () => {
    const t = play();
    begin(t);
    const first = giverCard(t).word;
    t.input('Ali', { got: 1 });
    expect(t.score('Ali')).toBe(1);
    expect(t.score('Omar')).toBe(1);
    expect(t.score('Sara')).toBe(0);
    expect(giverCard(t)).toMatchObject({ card: 2 });
    expect(giverCard(t).word).not.toBe(first);
    t.input('Ali', { skip: 2 });
    expect(t.score('Ali')).toBe(1);
    expect(t.view()).toMatchObject({ got: 1, skipped: 1 });
    expect(t.view().teams[0].score).toBe(1);
  });

  it('a late double tap (old card number) does nothing; only the clue giver can tap Got it', () => {
    const t = play();
    begin(t);
    t.input('Ali', { got: 1 });
    t.input('Ali', { got: 1 }); // the same tap again, now card 2 is showing
    t.input('Omar', { got: 2 }); // a guesser, not the clue giver
    t.input('Sara', { got: 2 }); // the other team
    expect(t.score('Ali')).toBe(1);
    expect(giverCard(t).card).toBe(2);
  });

  it('Buzz from the other team: the word is lost and the team loses 1 point; teammates cannot buzz', () => {
    const t = play();
    begin(t);
    t.input('Ali', { got: 1 });
    t.input('Omar', { buzz: 2 }); // own team: ignored
    expect(t.score('Ali')).toBe(1);
    t.input('Sara', { buzz: 2 });
    expect(t.score('Ali')).toBe(0);
    expect(t.view()).toMatchObject({ buzzed: 1, buzz: { by: { id: 'Sara', name: 'Sara' }, count: 1 } });
    expect(giverCard(t)).toMatchObject({ card: 3, buzzedBy: 'Sara' });
    t.input('Lina', { buzz: 2 }); // too late, already buzzed
    expect(t.score('Ali')).toBe(0);
    t.input('Ali', { skip: 3 });
    expect(giverCard(t).buzzedBy).toBeUndefined(); // only right after the buzz
  });

  it('time runs out: every word of the turn is shown, then the other team plays', () => {
    const t = play();
    begin(t);
    const words = [giverCard(t).word];
    t.input('Ali', { got: 1 });
    words.push(giverCard(t).word);
    t.input('Ali', { skip: 2 });
    words.push(giverCard(t).word);
    t.input('Sara', { buzz: 3 });
    words.push(giverCard(t).word);
    t.advance(60 * S);
    expect(t.view()).toMatchObject({ stage: 'recap', gained: 0 });
    expect(t.view().cards).toEqual([
      { word: words[0], result: 'got' },
      { word: words[1], result: 'skip' },
      { word: words[2], result: 'buzz' },
      { word: words[3], result: 'open' },
    ]);
    expect(t.privateView('Ali')).toBeNull();
    t.advance(RECAP_SECONDS * S);
    expect(t.view()).toMatchObject({ stage: 'ready', turn: 2, team: 'teal', giver: { id: 'Sara' } });
  });

  it('the turn starts by itself if the clue giver does not tap Start', () => {
    const t = play();
    t.advance(READY_SECONDS * S);
    expect(t.view().stage).toBe('turn');
  });

  it('the turn time is the leader\'s choice', () => {
    const t = play({ time: '45' });
    begin(t);
    t.advance(44 * S);
    expect(t.view().stage).toBe('turn');
    t.advance(1 * S);
    expect(t.view().stage).toBe('recap');
  });

  it('everyone gives clues the chosen number of times, teams alternate, then the game ends', () => {
    const t = play({ rounds: '2' }, ['Ali', 'Sara', 'Omar', 'Lina', 'Nour']); // Coral 3 (Ali, Omar, Nour), Teal 2
    const givers: string[] = [];
    while (!t.ended()) {
      expect(t.view().stage).toBe('ready');
      givers.push(t.view().giver.id);
      begin(t);
      t.advance(60 * S);
      t.input('Ali', { next: true }); // the leader skips the list of words
    }
    // 2 rounds x 2 teams x 3 (the bigger team): the smaller team's players take extra turns.
    expect(givers).toEqual(['Ali', 'Sara', 'Omar', 'Lina', 'Nour', 'Sara', 'Ali', 'Lina', 'Omar', 'Sara', 'Nour', 'Lina']);
  });

  it('only the leader can skip the list of words', () => {
    const t = play();
    begin(t);
    t.advance(60 * S);
    t.input('Sara', { next: true });
    expect(t.view().stage).toBe('recap');
    t.input('Ali', { next: true });
    expect(t.view().stage).toBe('ready');
  });

  it('the clue giver leaves: their turn ends; before it starts, a teammate takes it', () => {
    const t = play({}, ['Ali', 'Sara', 'Omar', 'Lina', 'Nour', 'Tala']);
    t.leave('Ali');
    expect(t.view()).toMatchObject({ stage: 'ready', turn: 1, giver: { id: 'Omar' } });
    begin(t);
    t.leave('Omar');
    expect(t.view().stage).toBe('recap');
  });

  it('a team with nobody left ends the game', () => {
    const t = play();
    t.leave('Sara');
    expect(t.ended()).toBe(false);
    t.leave('Lina');
    expect(t.ended()).toBe(true);
  });

  it('words do not repeat in a room (the room remembers what it played)', () => {
    const memory: Record<string, unknown> = {};
    const seen = new Set<string>();
    for (let game = 0; game < 3; game++) {
      const t = play({}, FOUR, memory);
      begin(t);
      for (let card = 1; card <= 10; card++) {
        const word = giverCard(t).word;
        expect(seen.has(word), word).toBe(false);
        seen.add(word);
        t.input('Ali', { skip: card });
      }
    }
    expect(seen.size).toBe(30);
  });

  it('Arabic game: Arabic words, right to left', () => {
    const t = play({ language: 'ar' });
    begin(t);
    expect(giverCard(t)).toMatchObject({ dir: 'rtl' });
    expect(CARD_FILES.ar.cards.map((c) => c.word)).toContain(giverCard(t).word);
  });

  it('ignores junk from phones', () => {
    const t = play();
    for (const junk of [null, 'got', 5, [], { got: '1' }, { buzz: null }, { start: 'yes' }]) t.input('Ali', junk);
    expect(t.view().stage).toBe('ready');
    expect(t.crash).toBeUndefined();
  });
});
