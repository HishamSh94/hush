import { describe, expect, it } from 'vitest';
import { testGame, type TestGame } from '@hush/sdk/testing';
import { checkHint, imposter } from './rules.ts';
import { GUESS_SECONDS, HINT_SECONDS, INTRO_SECONDS, POINTS, VOTE_SECONDS, WORD_SECONDS, type ImposterPrivate, type ImposterView } from './types.ts';

const RANDOM = Array.from({ length: 997 }, (_, i) => ((i * 7919) % 997) / 997);
const NAMES = ['Ali', 'Sara', 'Omar', 'Lina'];

function start(options: Record<string, string> = {}, names = NAMES) {
  const t = testGame(imposter, names, { options: { language: 'en', rounds: '3', ...options }, random: RANDOM });
  t.start();
  t.advance(INTRO_SECONDS * 1000);
  return t;
}
const view = (t: TestGame) => t.view<ImposterView>();
const mine = (t: TestGame, id: string) => t.privateView<ImposterPrivate>(id);
const play = (t: TestGame, id: string) => {
  const p = mine(t, id);
  if (p.stage !== 'play') throw new Error(`${id} not playing`);
  return p;
};
/** Who is the Imposter this round (from the phones: the one whose word differs / is missing). */
function imposterOf(t: TestGame): string {
  const words = t.players.map((p) => [p.id, play(t, p.id).word] as const);
  const counts = new Map<string | null, number>();
  for (const [, w] of words) counts.set(w, (counts.get(w) ?? 0) + 1);
  return words.find(([, w]) => counts.get(w) === 1)![0];
}
/** Everyone whose turn it is types a hint, until the vote. */
function giveHints(t: TestGame) {
  t.advance(WORD_SECONDS * 1000);
  for (let i = 0; i < 30; i++) {
    const v = view(t);
    if (v.stage !== 'hint') return;
    t.input(v.turn, { hint: `clue${i}`, round: v.round });
  }
}

describe('Who is the Imposter? rounds', () => {
  it('everyone gets the same word except the Imposter, who gets nothing and knows it ("No word")', () => {
    const t = start();
    const v = view(t);
    expect(v.stage).toBe('word');
    const imp = imposterOf(t);
    expect(play(t, imp)).toMatchObject({ word: null, imposter: true });
    const others = t.players.filter((p) => p.id !== imp).map((p) => play(t, p.id));
    expect(new Set(others.map((o) => o.word)).size).toBe(1);
    expect(others.every((o) => o.imposter === false && o.word)).toBe(true);
    // Everyone sees the category.
    expect(new Set(t.players.map((p) => play(t, p.id).category)).size).toBe(1);
  });

  it('"A similar word": the Imposter gets a different word and is not told', () => {
    const t = start({ imposter: 'close' });
    const imp = imposterOf(t);
    const p = play(t, imp);
    expect(p.imposter).toBe(false);
    expect(p.word).toBeTruthy();
    expect(p.word).not.toBe(play(t, t.players.find((x) => x.id !== imp)!.id).word);
  });

  it('hints go in turn (twice round for 4 players); the Imposter never goes first; a slow player is skipped', () => {
    const t = start();
    const imp = imposterOf(t);
    t.advance(WORD_SECONDS * 1000);
    const v = view(t);
    if (v.stage !== 'hint') throw new Error('no hints');
    expect(v.turn).not.toBe(imp);
    expect(play(t, v.turn).myTurn).toBe(true);
    // Someone else can't hint now.
    const other = t.players.find((p) => p.id !== v.turn)!.id;
    t.input(other, { hint: 'nope', round: v.round });
    expect((view(t) as { turn: string }).turn).toBe(v.turn);
    // The first player is too slow: skipped.
    t.advance(HINT_SECONDS * 1000);
    const after = view(t);
    if (after.stage !== 'hint') throw new Error('no hints');
    expect(after.turn).not.toBe(v.turn);
    expect(after.hints).toEqual([{ id: v.turn, name: v.turnName, text: null }]);
    // 8 turns in all (4 players x 2), then the vote.
    for (let i = 1; i < 8; i++) {
      const w = view(t) as { turn: string; round: number; stage: string };
      expect(w.stage).toBe('hint');
      // Only the player whose turn it is gets the hint box (second time round too).
      for (const p of t.players) expect(play(t, p.id).myTurn, `turn ${i} ${p.id}`).toBe(p.id === w.turn);
      t.input(w.turn, { hint: `word${i}`, round: w.round });
    }
    expect(view(t).stage).toBe('vote');
  });

  it('a hint that says the secret word, is too long or rude is refused', () => {
    expect(checkHint('the Pizza!', 'pizza')).toEqual({ ok: false, problem: 'SAYS_WORD' });
    expect(checkHint('الشاطئ', 'شاطئ')).toEqual({ ok: false, problem: 'SAYS_WORD' });
    expect(checkHint('a'.repeat(21), 'pizza')).toEqual({ ok: false, problem: 'TOO_LONG' });
    expect(checkHint('  ', 'pizza')).toEqual({ ok: false, problem: 'EMPTY' });
    expect(checkHint('cheesy', 'pizza')).toEqual({ ok: true, text: 'cheesy' });
    expect(checkHint('two pizzas', 'pizza')).toEqual({ ok: false, problem: 'SAYS_WORD' });
    expect(checkHint('monkey', 'key')).toEqual({ ok: true, text: 'monkey' });
    expect(checkHint('hide and seek!', 'hide and seek')).toEqual({ ok: false, problem: 'SAYS_WORD' });
    expect(checkHint('anything', null)).toEqual({ ok: true, text: 'anything' });
    const t = start();
    t.advance(WORD_SECONDS * 1000);
    const v = view(t) as { turn: string; round: number };
    const word = play(t, v.turn).word!;
    t.input(v.turn, { hint: word, round: v.round });
    expect(play(t, v.turn).problem).toBe('SAYS_WORD');
    expect((view(t) as { turn: string }).turn).toBe(v.turn);
  });

  it('caught Imposter ("No word") gets a last guess; right voters score; a right guess steals points', () => {
    const t = start();
    const imp = imposterOf(t);
    const word = play(t, t.players.find((p) => p.id !== imp)!.id).word!;
    giveHints(t);
    expect(view(t).stage).toBe('vote');
    // Everyone votes for the Imposter; the Imposter votes for someone else.
    for (const p of t.players) {
      const target = p.id === imp ? t.players.find((x) => x.id !== imp)!.id : imp;
      t.input(p.id, { vote: target, round: 1 });
    }
    expect(view(t).stage).toBe('guess');
    const choices = play(t, imp).guess!;
    expect(choices).toHaveLength(4);
    expect(choices).toContain(word);
    t.input(imp, { guess: word, round: 1 });
    const r = view(t);
    if (r.stage !== 'reveal') throw new Error('no reveal');
    expect(r).toMatchObject({ caught: true, guessRight: true, word, imposter: imp });
    expect(t.score(imp)).toBe(POINTS.guessed);
    for (const p of t.players) if (p.id !== imp) expect(t.score(p.id)).toBe(POINTS.rightVote);
  });

  it('a tie at the top: the Imposter escapes (+300); voting yourself does nothing', () => {
    const t = start();
    const imp = imposterOf(t);
    const others = t.players.filter((p) => p.id !== imp).map((p) => p.id);
    giveHints(t);
    t.input(imp, { vote: imp, round: 1 }); // ignored
    expect((view(t) as { voted: string[] }).voted).toEqual([]);
    // 2 votes for the Imposter, 2 for others[0]: a tie.
    t.input(others[0]!, { vote: imp, round: 1 });
    t.input(others[1]!, { vote: imp, round: 1 });
    t.input(others[2]!, { vote: others[0]!, round: 1 });
    t.input(imp, { vote: others[0]!, round: 1 });
    const r = view(t);
    if (r.stage !== 'reveal') throw new Error('no reveal');
    expect(r.caught).toBe(false);
    expect(t.score(imp)).toBe(POINTS.escaped);
    expect(t.score(others[0]!)).toBe(POINTS.rightVote);
  });

  it('timers carry the game on by themselves to the end; the Imposter role goes round', () => {
    const t = start({ rounds: '3' });
    const byRound = new Map<number, string>();
    for (let i = 0; i < 400 && !t.ended(); i++) {
      const v = view(t);
      if (v.stage === 'word') byRound.set(v.round, imposterOf(t));
      t.advance(5000);
    }
    expect(t.ended()).toBe(true);
    expect(byRound.size).toBe(3);
    expect(new Set(byRound.values()).size).toBe(3);
  });

  it('the leader can skip the intro and the reveal (not by a ghost tap)', () => {
    const t = testGame(imposter, NAMES, { options: { language: 'ar' }, random: RANDOM });
    t.start();
    t.input('Ali', { next: true });
    expect(view(t).stage).toBe('intro');
    t.advance(2000);
    t.input('Sara', { next: true });
    expect(view(t).stage).toBe('intro');
    t.input('Ali', { next: true });
    expect(view(t)).toMatchObject({ stage: 'word', dir: 'rtl' });
  });

  it('a voter who leaves while the Imposter picks the word does not undo the vote', () => {
    const t = start({}, ['Ali', 'Sara', 'Omar', 'Lina', 'Rami']);
    const imp = imposterOf(t);
    giveHints(t);
    const others = t.players.map((p) => p.id).filter((id) => id !== imp);
    const { round } = view(t) as { round: number };
    // Two against the Imposter, one each against two others.
    t.input(others[0]!, { vote: imp, round });
    t.input(others[1]!, { vote: imp, round });
    t.input(others[2]!, { vote: others[0]!, round });
    t.input(others[3]!, { vote: others[1]!, round });
    t.input(imp, { vote: others[2]!, round });
    expect(view(t).stage).toBe('guess');
    t.leave(others[0]!);
    t.advance(GUESS_SECONDS * 1000);
    expect(view(t)).toMatchObject({ stage: 'reveal', caught: true });
    expect(t.score(imp)).toBe(0);
  });

  it('the Imposter leaving ends the round with no points; others leaving skips their turns', () => {
    const t = start();
    const imp = imposterOf(t);
    t.advance(WORD_SECONDS * 1000);
    t.leave(imp);
    const r = view(t);
    expect(r).toMatchObject({ stage: 'reveal', left: true, points: [] });

    const u = start({}, ['Ali', 'Sara', 'Omar', 'Lina', 'Rami']);
    const imp2 = imposterOf(u);
    u.advance(WORD_SECONDS * 1000);
    const v = view(u) as { turn: string };
    const gone = v.turn;
    if (gone !== imp2) {
      u.leave(gone);
      expect((view(u) as { turn: string }).turn).not.toBe(gone);
    }
    // Vote, then the timer runs out: the game goes on.
    u.advance(60 * HINT_SECONDS * 1000 + VOTE_SECONDS * 1000 + GUESS_SECONDS * 1000);
    expect(['reveal', 'word', 'hint', 'vote', 'guess']).toContain(view(u).stage);
  });
});
