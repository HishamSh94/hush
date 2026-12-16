import { describe, expect, it } from 'vitest';
import { testGame, type TestGame } from '@hush/sdk/testing';
import { fakeFacts } from './rules.ts';
import { PROMPT_FILES } from './prompts.ts';
import { FOOL_POINTS, INTRO_SECONDS, REVEAL_SECONDS, SCORES_MAX_SECONDS, TRUTH_POINTS, VOTE_SECONDS } from './types.ts';

const S = 1000;
const OPTIONS = { language: 'en', rounds: '7', time: '30', double: 'off' };

function play(options: Record<string, string> = {}, names = ['Ali', 'Sara', 'Omar']) {
  const t = testGame(fakeFacts, names, { options: { ...OPTIONS, ...options } });
  t.start();
  t.advance(INTRO_SECONDS * S);
  return t;
}

/** The prompt on screen, from the content file. */
function promptOf(t: TestGame) {
  const all = [...PROMPT_FILES.en.prompts, ...PROMPT_FILES.ar.prompts];
  return all.find((p) => p.prompt === t.view().prompt)!;
}

const indexOf = (t: TestGame, text: string) => (t.view().choices as string[]).indexOf(text);
const truthIndex = (t: TestGame) => indexOf(t, promptOf(t).answer);

describe('Fake Facts', () => {
  it('shows how to play; only the party leader can skip it', () => {
    const t = testGame(fakeFacts, ['Ali', 'Sara', 'Omar'], { options: OPTIONS });
    t.start();
    t.input('Sara', { next: true }); // not the leader
    expect(t.view().stage).toBe('intro');
    t.input('Ali', { next: true });
    expect(t.view()).toMatchObject({ stage: 'write', number: 1 });
  });

  it('intro, then everyone writes; voting starts as soon as all fakes are in', () => {
    const t = testGame(fakeFacts, ['Ali', 'Sara', 'Omar'], { options: OPTIONS });
    t.start();
    expect(t.view()).toMatchObject({ stage: 'intro', total: 7, doubleLast: false });
    t.advance(INTRO_SECONDS * S);
    expect(t.view()).toMatchObject({ stage: 'write', number: 1, total: 7, done: [], players: 3 });
    expect(t.view().prompt).toContain('___');
    t.input('Ali', { fake: 'Fake one' });
    t.input('Sara', { fake: 'Fake two' });
    expect(t.view()).toMatchObject({ stage: 'write', done: ['Ali', 'Sara'] });
    expect(t.privateView('Ali')).toMatchObject({ number: 1, fake: 'Fake one' });
    t.input('Omar', { fake: 'Fake three' });
    expect(t.view().stage).toBe('vote');
    expect(t.view().choices).toHaveLength(4); // 3 fakes + the real answer
    expect(t.view().choices).toContain(promptOf(t).answer);
  });

  it('the writing time is the leader\'s choice', () => {
    for (const time of ['15', '40']) {
      const t = play({ time });
      t.advance((Number(time) - 1) * S);
      expect(t.view().stage).toBe('write');
      t.advance(1 * S);
      expect(t.view().stage).toBe('vote');
    }
  });

  it('refuses the real answer, bad words, the wrong language and too-long fakes', () => {
    const t = play();
    const real = promptOf(t).answer;
    t.input('Ali', { fake: `  ${real.toUpperCase()}! ` });
    expect(t.privateView('Ali')).toMatchObject({ problem: 'TRUTH' });
    t.input('Ali', { fake: 'what the fuck' });
    expect(t.privateView('Ali')).toMatchObject({ problem: 'NOT_ALLOWED' });
    t.input('Ali', { fake: 'كلب' });
    expect(t.privateView('Ali')).toMatchObject({ problem: 'WRONG_LANGUAGE' });
    t.input('Ali', { fake: 'x'.repeat(41) });
    expect(t.privateView('Ali')).toMatchObject({ problem: 'TOO_LONG' });
    expect(t.view().done).toEqual([]);
    t.input('Ali', { fake: 'A good fake' });
    expect(t.privateView('Ali')).toEqual({ number: 1, fake: 'A good fake' });
    t.input('Ali', { fake: 'Changed my mind' }); // one fake per round
    expect(t.privateView('Ali').fake).toBe('A good fake');
  });

  it('an Arabic game takes Arabic fakes only', () => {
    const t = play({ language: 'ar' });
    expect(t.view().dir).toBe('rtl');
    t.input('Ali', { fake: 'cat' });
    expect(t.privateView('Ali')).toMatchObject({ problem: 'WRONG_LANGUAGE' });
    t.input('Ali', { fake: 'قطة ٣٢' }); // Arabic digits show as 0-9, like the real answers
    expect(t.privateView('Ali').fake).toBe('قطة 32');
  });

  it('scoring: +10 for finding the real answer, +5 to the author for each player fooled', () => {
    const t = play();
    t.input('Ali', { fake: 'Ali fake' });
    t.input('Sara', { fake: 'Sara fake' });
    t.input('Omar', { fake: 'Omar fake' });
    const onVoteScreen: string[] = t.view().choices;
    // Ali finds the truth; Sara and Omar both fall for Ali's fake.
    t.input('Ali', { vote: truthIndex(t) });
    t.input('Sara', { vote: indexOf(t, 'Ali fake') });
    t.input('Omar', { vote: indexOf(t, 'Ali fake') });
    expect(t.view().stage).toBe('reveal');
    expect(t.score('Ali')).toBe(TRUTH_POINTS + 2 * FOOL_POINTS); // 20
    expect(t.score('Sara')).toBe(0);
    expect(t.score('Omar')).toBe(0);
    expect(t.privateView('Ali').result).toEqual({ foundTruth: true, fooled: 2, gained: 20 });
    // Reveal: every answer at once, in the voting order, with who wrote and who picked each.
    const items = t.view().items;
    const choices: string[] = items.map((item: { text: string }) => item.text);
    expect(choices).toEqual(onVoteScreen); // same places as on the voting screen
    const ali = items[choices.indexOf('Ali fake')];
    expect(ali).toMatchObject({ text: 'Ali fake', truth: false, points: 10 });
    expect(ali.authors).toEqual([{ id: 'Ali', name: 'Ali' }]);
    expect(ali.voters.map((v: { id: string }) => v.id)).toEqual(['Sara', 'Omar']);
    expect(items[choices.indexOf(promptOf(t).answer)]).toMatchObject({ truth: true, points: TRUTH_POINTS, voters: [{ id: 'Ali', name: 'Ali' }] });
    expect(items[choices.indexOf('Sara fake')]).toMatchObject({ voters: [], points: 0 });
  });

  it('no voting for your own fake; same fake from two players = one answer, both score', () => {
    const t = play();
    t.input('Ali', { fake: 'Twin answer' });
    t.input('Sara', { fake: 'the twin answer!' });
    t.input('Omar', { fake: 'Omar fake' });
    expect(t.view().choices).toHaveLength(3);
    const twin = indexOf(t, 'Twin answer');
    expect(t.privateView('Sara').own).toEqual([twin]);
    t.input('Ali', { vote: twin }); // own answer: ignored
    expect(t.view().voted).toEqual([]);
    t.input('Omar', { vote: twin });
    expect(t.score('Ali')).toBe(0); // not revealed yet
    t.input('Ali', { vote: truthIndex(t) });
    t.input('Sara', { vote: indexOf(t, 'Omar fake') });
    expect(t.score('Ali')).toBe(TRUTH_POINTS + FOOL_POINTS);
    expect(t.score('Sara')).toBe(FOOL_POINTS);
    expect(t.score('Omar')).toBe(FOOL_POINTS);
  });

  it('a player who writes nothing gets a fake added for them, which scores nobody', () => {
    const t = play();
    t.input('Ali', { fake: 'Ali fake' });
    t.input('Sara', { fake: 'Sara fake' });
    t.advance(30 * S); // Omar wrote nothing
    expect(t.view().stage).toBe('vote');
    const choices: string[] = t.view().choices;
    expect(choices).toHaveLength(4);
    const decoy = choices.find((c) => promptOf(t).decoys.includes(c))!;
    expect(decoy).toBeDefined();
    expect(t.privateView('Omar').own).toEqual([]); // Omar can vote for anything
    t.input('Ali', { vote: choices.indexOf(decoy) });
    t.input('Sara', { vote: choices.indexOf(decoy) });
    t.input('Omar', { vote: choices.indexOf(decoy) });
    expect([t.score('Ali'), t.score('Sara'), t.score('Omar')]).toEqual([0, 0, 0]);
    expect(t.view().items[choices.indexOf(decoy)]).toMatchObject({ text: decoy, authors: [], points: 0 });
  });

  it('the reveal shows for a while (the leader can skip it), then the scoreboard waits for the leader\'s Next', () => {
    const t = play();
    t.input('Ali', { fake: 'Ali fake' });
    t.input('Sara', { fake: 'Sara fake' });
    t.input('Omar', { fake: 'Omar fake' });
    t.input('Ali', { vote: indexOf(t, 'Sara fake') });
    t.input('Sara', { vote: indexOf(t, 'Omar fake') });
    t.input('Omar', { vote: truthIndex(t) });
    expect(t.view().items).toHaveLength(4);
    t.input('Sara', { next: true }); // not the leader
    expect(t.view().stage).toBe('reveal');
    t.input('Ali', { next: true });
    expect(t.view().stage).toBe('scores');
    expect(t.phase().endsAt).toBe(0);
    expect(t.view().board.map((r: { id: string }) => r.id)).toEqual(['Omar', 'Sara', 'Ali']); // 15, 5, 0
    t.input('Ali', { next: true });
    expect(t.view()).toMatchObject({ stage: 'write', number: 2 });
    // Fallback: nobody taps Next.
    t.advance(30 * S + VOTE_SECONDS * S);
    t.advance(REVEAL_SECONDS * S);
    t.advance(SCORES_MAX_SECONDS * S);
    expect(t.view()).toMatchObject({ stage: 'write', number: 3 });
  });

  it('double points in the last round only when the leader chose it; the game ends after the last reveal', () => {
    for (const double of ['on', 'off']) {
      const t = play({ double });
      for (let round = 1; round <= 7; round++) {
        expect(t.view()).toMatchObject({ stage: 'write', number: round, double: double === 'on' && round === 7 });
        t.advance(30 * S); // nobody writes
        t.input('Ali', { vote: truthIndex(t) });
        t.input('Sara', { vote: truthIndex(t) });
        t.input('Omar', { vote: (truthIndex(t) + 1) % t.view().choices.length });
        while (t.view().stage === 'reveal' && !t.ended()) t.input('Ali', { next: true });
        if (round < 7) t.input('Ali', { next: true });
      }
      expect(t.ended()).toBe(true);
      expect(t.score('Ali')).toBe(6 * TRUTH_POINTS + (double === 'on' ? 2 : 1) * TRUTH_POINTS);
    }
  });

  it('12 or 20 rounds, no prompt repeated in a room until the set is used up', () => {
    const memory = {};
    const seen: string[] = [];
    for (const rounds of ['20', '12']) {
      const t = testGame(fakeFacts, ['Ali', 'Sara', 'Omar'], { options: { ...OPTIONS, rounds }, memory });
      t.start();
      expect(t.view().total).toBe(Number(rounds));
      t.advance(INTRO_SECONDS * S);
      while (!t.ended()) {
        if (t.view().stage === 'write') seen.push(t.view().prompt);
        t.advance(30 * S + VOTE_SECONDS * S);
        while (t.view().stage === 'reveal' && !t.ended()) t.input('Ali', { next: true });
        if (!t.ended()) t.input('Ali', { next: true });
      }
    }
    expect(seen).toHaveLength(32);
    expect(new Set(seen).size).toBe(32);
  });

  it('a player leaving does not hold up writing or voting', () => {
    const t = play();
    t.input('Ali', { fake: 'Ali fake' });
    t.input('Sara', { fake: 'Sara fake' });
    t.leave('Omar');
    expect(t.view().stage).toBe('vote');
    t.input('Ali', { vote: indexOf(t, 'Sara fake') });
    t.leave('Sara');
    expect(t.view().stage).toBe('reveal');
    const sara = t.view().items.find((item: { text: string }) => item.text === 'Sara fake');
    expect(sara.authors).toEqual([{ id: 'Sara', name: 'Sara' }]); // name kept after leaving
  });

  it('ignores junk input', () => {
    const t = play();
    for (const junk of [null, 42, 'hi', { fake: 5 }, { fake: '' }, { fake: '   ' }, { vote: 0 }]) t.input('Ali', junk);
    expect(t.view()).toMatchObject({ stage: 'write', done: [] });
    expect(t.crash).toBeUndefined();
  });

  it('refuses options that do not exist', () => {
    expect(() => testGame(fakeFacts, ['Ali', 'Sara', 'Omar'], { options: { rounds: '99' } })).toThrow();
  });
});
