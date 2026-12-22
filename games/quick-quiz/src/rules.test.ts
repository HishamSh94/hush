import { describe, expect, it } from 'vitest';
import { testGame, type TestGame } from '@hush/sdk/testing';
import { quickQuiz } from './rules.ts';
import { CATEGORIES, QUESTION_FILES, questionsFor, type QuestionLevel } from './questions.ts';
import { ANSWER_SECONDS, INTRO_SECONDS, QUESTIONS_PER_GAME, READ_SECONDS, REVEAL_SECONDS, SCORES_MAX_SECONDS } from './types.ts';

const S = 1000;

function play(options: Record<string, string> = { language: 'en', category: 'football' }, names = ['Ali', 'Sara']) {
  const t = testGame(quickQuiz, names, { options });
  t.start();
  return t;
}

/** Where the right answer is on screen now (the files list it first; the game shuffles). */
function rightChoice(t: TestGame): number {
  const view = t.view();
  const all = Object.values(QUESTION_FILES).flatMap((files) => Object.values(files).flatMap((f) => f.questions));
  const source = all.find((q) => q.question === view.question)!;
  return view.answers.indexOf(source.answers[0]);
}

/** From the intro to the first question's answers. */
function toAnswers(t: TestGame) {
  t.advance(INTRO_SECONDS * S);
  t.advance(READ_SECONDS * S);
  expect(t.view().stage).toBe('answer');
}

describe('Quick Quiz', () => {
  it('opens with the category title, then shows the question before the answers', () => {
    const t = play();
    expect(t.view()).toMatchObject({ stage: 'intro', title: 'Football', dir: 'ltr', total: QUESTIONS_PER_GAME });
    t.advance(INTRO_SECONDS * S);
    expect(t.view()).toMatchObject({ stage: 'read', number: 1, total: 10 });
    expect(t.view().answers).toBeUndefined();
    t.advance(READ_SECONDS * S);
    expect(t.view()).toMatchObject({ stage: 'answer', number: 1, answered: 0, players: 2 });
    expect(t.view().answers).toHaveLength(4);
  });

  it('shows how to play; only the party leader can skip it', () => {
    const t = play();
    t.input('Sara', { next: true }); // not the leader
    expect(t.view().stage).toBe('intro');
    t.input('Ali', { next: true });
    expect(t.view()).toMatchObject({ stage: 'read', number: 1 });
  });

  it('plays in Arabic, right to left, with Arabic questions', () => {
    const t = play({ language: 'ar', category: 'general' });
    expect(t.view()).toMatchObject({ stage: 'intro', title: 'معلومات عامة', dir: 'rtl' });
    toAnswers(t);
    expect(questionsFor('ar', 'general').questions.some((q) => q.question === t.view().question)).toBe(true);
  });

  it('mix draws from every category', () => {
    for (const level of ['easy', 'hard'] as const) {
      const mix = questionsFor('en', 'mix', level).questions;
      expect(mix.length).toBe(CATEGORIES.reduce((n, c) => n + questionsFor('en', c, level).questions.length, 0));
    }
    expect(play({ language: 'en', category: 'mix' }).view()).toMatchObject({ title: 'Mix' });
  });

  it('a fast right answer scores close to 1000, a slow one close to 500, a wrong one 0', () => {
    const t = play({ language: 'en', category: 'football' }, ['Ali', 'Sara', 'Omar']);
    toAnswers(t);
    const right = rightChoice(t);
    t.input('Ali', { choice: right }); // at once: full speed bonus
    t.advance(15 * S);
    t.input('Sara', { choice: right }); // 5 s left of 20
    t.input('Omar', { choice: (right + 1) % 4 });
    expect(t.view()).toMatchObject({ stage: 'reveal', correct: right });
    expect([t.score('Ali'), t.score('Sara'), t.score('Omar')]).toEqual([1000, 625, 0]);
    expect(t.view().counts[right]).toBe(2);
    expect(t.privateView('Ali')).toMatchObject({ number: 1, choice: right, correct: true, gained: 1000 });
    expect(t.privateView('Omar')).toMatchObject({ correct: false, gained: 0 });
  });

  it('waits for everyone, or for the timer; no answer = 0 points', () => {
    const t = play();
    toAnswers(t);
    t.input('Ali', { choice: 0 });
    expect(t.view()).toMatchObject({ stage: 'answer', answered: 1, players: 2 });
    expect(t.privateView('Ali')).toEqual({ number: 1, choice: 0 });
    t.advance(ANSWER_SECONDS * S);
    expect(t.view().stage).toBe('reveal');
    expect(t.privateView('Sara')).toMatchObject({ choice: null, correct: false, gained: 0 });
  });

  it('one answer per question; bad inputs and answers outside the answer time are ignored', () => {
    const t = play();
    t.input('Ali', { choice: 0 }); // intro
    t.advance(INTRO_SECONDS * S);
    t.input('Ali', { choice: 0 }); // still reading
    t.advance(READ_SECONDS * S);
    for (const bad of [null, {}, { choice: 4 }, { choice: -1 }, { choice: 1.5 }, { choice: '1' }]) t.input('Ali', bad);
    expect(t.view().answered).toBe(0);
    t.input('Ali', { choice: 2 });
    t.input('Ali', { choice: 3 }); // changing your mind is not allowed
    expect(t.privateView('Ali').choice).toBe(2);
  });

  it('if the only player still answering leaves, the answer is shown at once', () => {
    const t = play();
    toAnswers(t);
    t.input('Ali', { choice: 1 });
    t.leave('Sara');
    expect(t.view().stage).toBe('reveal');
  });

  it('10 different questions with a scoreboard between them, then the game ends', () => {
    const t = play({ language: 'en', category: 'general' });
    t.advance(INTRO_SECONDS * S);
    const seen = new Set<string>();
    for (let n = 1; n <= QUESTIONS_PER_GAME; n++) {
      expect(t.view()).toMatchObject({ stage: 'read', number: n });
      seen.add(t.view().question);
      t.advance(READ_SECONDS * S);
      t.input('Ali', { choice: rightChoice(t) });
      t.input('Sara', { choice: (rightChoice(t) + 1) % 4 });
      expect(t.view().stage).toBe('reveal');
      t.advance(REVEAL_SECONDS * S);
      if (n < QUESTIONS_PER_GAME) {
        expect(t.view()).toMatchObject({ stage: 'scores', number: n });
        expect(t.view().board[0]).toMatchObject({ id: 'Ali', gained: 1000 });
        t.advance(SCORES_MAX_SECONDS * S);
      }
    }
    expect(seen.size).toBe(QUESTIONS_PER_GAME);
    expect(t.ended()).toBe(true);
    expect(t.score('Ali')).toBe(10_000);
    expect(t.crash).toBeUndefined();
  });

  it('the scoreboard waits for the leader\'s Next (no countdown), with a 30 s fallback', () => {
    const t = play(); // Ali (first player) is the leader in tests
    toAnswers(t);
    t.input('Ali', { choice: 0 });
    t.input('Sara', { choice: 1 });
    t.advance(REVEAL_SECONDS * S);
    expect(t.view().stage).toBe('scores');
    expect(t.phase().endsAt).toBe(0); // no countdown on screen
    t.advance(10 * S);
    expect(t.view().stage).toBe('scores'); // still waiting
    t.input('Sara', { next: true }); // not the leader
    expect(t.view().stage).toBe('scores');
    t.input('Ali', { next: true });
    expect(t.view()).toMatchObject({ stage: 'read', number: 2 });

    // Nobody taps: the game moves on by itself.
    t.advance(READ_SECONDS * S);
    t.advance(ANSWER_SECONDS * S);
    t.advance(REVEAL_SECONDS * S);
    t.advance(SCORES_MAX_SECONDS * S);
    expect(t.view()).toMatchObject({ stage: 'read', number: 3 });
  });

  it('the leader\'s Next skips the rest of the reveal; it does nothing while answering', () => {
    const t = play();
    toAnswers(t);
    t.input('Ali', { next: true }); // answering: ignored, and not taken as an answer
    expect(t.view()).toMatchObject({ stage: 'answer', answered: 0 });
    t.input('Ali', { choice: 0 });
    t.input('Sara', { choice: 0 });
    expect(t.view().stage).toBe('reveal');
    t.input('Ali', { next: true });
    expect(t.view().stage).toBe('scores');
  });

  it('the leader can pick 15 or 20 questions (all different)', () => {
    for (const n of [15, 20]) {
      const t = play({ language: 'ar', category: 'football', questions: String(n) });
      expect(t.view()).toMatchObject({ stage: 'intro', total: n });
      t.advance(INTRO_SECONDS * S);
      const seen = new Set<string>();
      for (let i = 1; i <= n; i++) {
        expect(t.view()).toMatchObject({ stage: 'read', number: i, total: n });
        seen.add(t.view().question);
        t.advance(READ_SECONDS * S);
        t.input('Ali', { choice: 0 });
        t.input('Sara', { choice: 0 });
        t.input('Ali', { next: true }); // reveal -> scores (or end)
        if (i < n) t.input('Ali', { next: true }); // scores -> next question
      }
      expect(seen.size).toBe(n);
      expect(t.ended()).toBe(true);
    }
  });

  it('does not repeat questions in a room until the set is used up', () => {
    const memory = {}; // the room's notebook, shared by the games below
    const askedIn = (questions: string) => {
      const t = testGame(quickQuiz, ['Ali'], { options: { language: 'en', category: 'football', questions }, memory, random: [0.3, 0.7, 0.1, 0.9, 0.5] });
      t.start();
      t.advance(INTRO_SECONDS * S);
      const seen: string[] = [];
      while (!t.ended()) {
        seen.push(t.view().question);
        t.advance(READ_SECONDS * S);
        t.input('Ali', { choice: 0 }); // everyone answered -> reveal
        t.input('Ali', { next: true }); // -> scores or end
        if (!t.ended()) t.input('Ali', { next: true }); // -> next question
      }
      return seen;
    };
    const pool = questionsFor('en', 'football', 'easy').questions.length; // the default level is Easy
    const first = askedIn('10');
    const second = askedIn('10');
    expect(new Set([...first, ...second]).size).toBe(20); // all new
    // Fewer than 10 new ones left: they come first, then the set starts over; still 10 different questions.
    const third = askedIn('10');
    expect(new Set(third).size).toBe(10);
    expect(third.filter((q) => ![...first, ...second].includes(q))).toHaveLength(Math.min(pool - 20, 10)); // all new while at least 10 are left
  });

  it('Easy asks only easy questions; Hard asks only medium and hard ones', () => {
    // The same question text can be in two categories at different levels (a kids' question can be easy elsewhere).
    const levelsOf = new Map<string, QuestionLevel[]>();
    for (const q of Object.values(QUESTION_FILES.en).flatMap((f) => f.questions)) levelsOf.set(q.question, [...(levelsOf.get(q.question) ?? []), q.level]);
    for (const level of ['easy', 'hard'] as const) {
      const t = testGame(quickQuiz, ['Ali'], { options: { language: 'en', category: 'mix', level, questions: '20' } });
      t.start();
      t.advance(INTRO_SECONDS * S);
      let fits = true;
      while (!t.ended()) {
        const levels = levelsOf.get(t.view().question)!;
        if (!levels.some((l) => (level === 'easy' ? l === 'easy' : l !== 'easy'))) fits = false;
        t.advance(READ_SECONDS * S);
        t.input('Ali', { choice: 0 });
        t.input('Ali', { next: true });
        if (!t.ended()) t.input('Ali', { next: true });
      }
      expect(fits, level).toBe(true);
    }
  });

  it('refuses options that do not exist', () => {
    expect(() => testGame(quickQuiz, ['Ali'], { options: { language: 'fr' } })).toThrow();
  });
});
