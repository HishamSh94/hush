import { describe, expect, it } from 'vitest';
import { testGame, type TestGame } from '@hush/sdk/testing';
import { lineItUp } from './rules.ts';
import { QUESTION_FILES } from './questions.ts';
import type { LinePrivate, LineView } from './types.ts';

type Round = Extract<LineView, { stage: 'round' }>;
const round = (t: TestGame) => t.view<Round>();
const priv = (t: TestGame, id: string) => t.privateView<LinePrivate>(id);
const asked = (t: TestGame) => QUESTION_FILES.en.questions.find((q) => q.question === round(t).question)!;
const NAMES = ['Ali', 'Sara', 'Omar', 'Lina']; // coral: Ali (captain), Omar. teal: Sara (captain), Lina. Ali leads.

/** random 0.1: coral wins the coin. */
function begin(names = NAMES, random = [0.1]) {
  const t = testGame(lineItUp, names, { random });
  t.start();
  t.input('Ali', { go: true });
  return t;
}
/** …up to the first turn. */
function firstTurn(names = NAMES, random = [0.1]) {
  const t = begin(names, random);
  t.input('Ali', { next: true });
  t.advance(6000 + 5000);
  expect(round(t).step).toBe('turn');
  return t;
}
const captainNow = (t: TestGame) => round(t).teams.find((x) => x.id === round(t).team)!.captain;
const say = (t: TestGame, text: string) => t.input(captainNow(t), { answer: text, turn: round(t).turn });
const place = (t: TestGame, n: number) => asked(t).answers[n - 1]!.text;
const scores = (t: TestGame) => round(t).teams.map((x) => x.score);
const nextTurn = (t: TestGame) => t.advance(4000);

describe('Line It Up: teams, captains, names', () => {
  it('needs 2 in each team; only the leader sorts them and picks captains', () => {
    const t = testGame(lineItUp, NAMES);
    t.start();
    t.input('Sara', { move: 'Omar' });
    expect(t.view().teams[0].members).toHaveLength(2);
    t.input('Ali', { move: 'Omar' });
    expect(t.view().ready).toBe(false);
    t.input('Ali', { go: true });
    expect(t.view().stage).toBe('teams');
    t.input('Ali', { move: 'Omar' });
    t.input('Ali', { captain: 'Omar' });
    expect(t.view().teams[0].captain).toBe('Omar');
    t.input('Ali', { move: 'Omar' }); // the captain changes team: the old team gets another one
    expect(t.view().teams[0].captain).toBe('Ali');
    expect(t.view().teams[1].captain).toBe('Sara');
  });

  it('captains name their own team, without bad words or the same name twice', () => {
    const t = begin();
    t.input('Omar', { name: 'Not me' });
    t.input('Ali', { name: '  The   Lions ' });
    t.input('Sara', { name: 'the lions' });
    expect(t.view().teams.map((x: { name: string }) => x.name)).toEqual(['The Lions', null]);
    expect(priv(t, 'Sara').nameProblem).toBe('TAKEN');
    t.input('Sara', { name: 'shit' });
    expect(priv(t, 'Sara').nameProblem).toBe('NOT_ALLOWED');
    t.input('Sara', { name: 'a very very long name' });
    expect(priv(t, 'Sara').nameProblem).toBe('TOO_LONG');
    t.input('Sara', { name: 'Tigers' });
    expect(t.view().teams[1].name).toBe('Tigers');
    expect(priv(t, 'Sara').nameProblem).toBe(null);
  });

  it('the rules stay on the TV until the leader starts, however long it takes', () => {
    const t = begin();
    t.advance(600_000);
    expect(t.view().stage).toBe('names');
    t.input('Sara', { next: true });
    expect(t.view().stage).toBe('names');
    t.input('Ali', { next: true });
    expect(t.view().stage).toBe('coin');
  });

  it('the coin decides who starts; round 2 starts with the other team; round 3 with the team behind', () => {
    for (const [random, first, second] of [[0.1, 'coral', 'teal'], [0.9, 'teal', 'coral']] as const) {
      const t = begin(NAMES, [random]);
      t.input('Ali', { next: true });
      expect(t.view().starter).toBe(first);
      t.advance(11_000);
      expect(round(t).team).toBe(first);
      say(t, place(t, 1)); // the first team leads with 10
      t.input('Ali', { reveal: true });
      t.advance(30_000 + 5000);
      expect(round(t)).toMatchObject({ round: 2, team: second });
      t.input('Ali', { reveal: true });
      t.advance(30_000 + 5000);
      expect(round(t)).toMatchObject({ round: 3, team: second }); // behind
    }
  });
});

describe('Line It Up: a round', () => {
  it('place 1 gives 10, place 6 gives 60, to everyone in the team; turns alternate, right or wrong', () => {
    const t = firstTurn();
    say(t, place(t, 6));
    expect(round(t).outcome).toMatchObject({ kind: 'right', place: 6, team: 'coral' });
    expect(scores(t)).toEqual([60, 0]);
    expect([t.score('Ali'), t.score('Omar'), t.score('Sara')]).toEqual([60, 60, 0]);
    nextTurn(t);
    expect(round(t).team).toBe('teal');
    say(t, 'banana split');
    expect(round(t).outcome).toMatchObject({ kind: 'wrong' });
    expect(round(t).misses).toEqual([{ text: 'banana split', near: null }]);
    nextTurn(t);
    expect(round(t).team).toBe('coral');
    say(t, place(t, 1));
    expect(scores(t)).toEqual([70, 0]);
  });

  it('only the captain whose turn it is can answer, and never into a later turn', () => {
    const t = firstTurn();
    const { turn } = round(t);
    for (const id of ['Omar', 'Sara', 'Lina']) t.input(id, { answer: place(t, 1), turn });
    t.input('Ali', { answer: place(t, 1), turn: turn - 1 });
    for (const junk of [null, 5, 'x', [], { answer: 5, turn }, { answer: '   ', turn }]) t.input('Ali', junk);
    expect(round(t).step).toBe('turn');
    expect(t.crash).toBeUndefined();
  });

  it('an open or already tried answer costs nothing: type another one', () => {
    const t = firstTurn();
    say(t, place(t, 2));
    nextTurn(t);
    say(t, place(t, 2));
    expect(priv(t, 'Sara').problem).toBe('OPEN');
    expect(priv(t, 'Ali').problem).toBe(null);
    say(t, 'banana split');
    nextTurn(t);
    say(t, 'Banana  Split');
    expect(priv(t, 'Ali').problem).toBe('TRIED');
    say(t, 'fuck');
    expect(priv(t, 'Ali').problem).toBe('NOT_ALLOWED');
    expect(round(t).step).toBe('turn');
  });

  it('shows how close places 7 to 10 were', () => {
    let seen = false;
    for (let i = 0; i < 40 && !seen; i++) {
      const t = firstTurn(NAMES, [0.1, ...Array.from({ length: 80 }, (_, k) => ((i * 37 + k * 11) % 97) / 97)]);
      const near = asked(t).near?.[1];
      if (!near) continue;
      seen = true;
      say(t, near.text);
      expect(round(t).outcome).toMatchObject({ kind: 'near', place: 8 });
      expect(scores(t)).toEqual([0, 0]);
      expect(round(t).misses).toEqual([{ text: near.text, near: 8 }]);
    }
    expect(seen).toBe(true);
  });

  it('time up with an empty box: the turn is over. Still typing: 5 seconds more, once, then it is sent', () => {
    const t = firstTurn();
    t.advance(45_000);
    expect(round(t)).toMatchObject({ step: 'result', outcome: { kind: 'none', team: 'coral' } });
    nextTurn(t);
    t.input('Sara', { draft: 'Some', turn: round(t).turn });
    t.advance(45_000);
    expect(round(t).step).toBe('extra');
    t.input('Sara', { draft: place(t, 3), turn: round(t).turn });
    t.advance(5000);
    expect(round(t).outcome).toMatchObject({ kind: 'right', place: 3 });
    nextTurn(t);
    t.input('Ali', { draft: place(t, 4), turn: round(t).turn });
    t.advance(45_000);
    say(t, place(t, 5)); // sending in the extra time works too
    expect(round(t).outcome).toMatchObject({ kind: 'right', place: 5 });
  });

  it('the whole playing team sees the ideas; the other team neither sees nor sends them', () => {
    const t = firstTurn();
    const { turn } = round(t);
    for (const idea of ['one', 'two', 'three', 'three', 'shit']) t.input('Omar', { idea, turn });
    t.input('Lina', { idea: 'spy', turn });
    expect(priv(t, 'Ali').ideas.map((i) => i.text)).toEqual(['three', 'two', 'one']);
    expect(priv(t, 'Ali').ideas[0]!.from).toBe('Omar');
    expect(priv(t, 'Omar').ideas).toHaveLength(3);
    for (const who of ['Sara', 'Lina']) expect(priv(t, who).ideas).toEqual([]);
    expect(JSON.stringify(round(t))).not.toContain('three');
    t.advance(49_000);
    expect(priv(t, 'Ali').ideas).toEqual([]);
  });

  it('keeps every idea of a turn', () => {
    const t = firstTurn();
    const { turn } = round(t);
    for (let i = 1; i <= 15; i++) t.input('Omar', { idea: `idea ${i}`, turn });
    expect(priv(t, 'Ali').ideas).toHaveLength(15);
  });

  it('the captain can suggest an idea to the team: it is not an answer, not even when the time runs out', () => {
    const t = firstTurn();
    const { turn } = round(t);
    t.input('Ali', { draft: 'mine', turn });
    t.input('Ali', { idea: 'mine', turn });
    for (const who of ['Ali', 'Omar']) expect(priv(t, who).ideas).toMatchObject([{ from: 'Ali', text: 'mine' }]);
    for (const who of ['Sara', 'Lina']) expect(priv(t, who).ideas).toEqual([]);
    expect(round(t).step).toBe('turn');
    expect(round(t).misses).toEqual([]);
    t.advance(46_000);
    expect(round(t).outcome).toMatchObject({ kind: 'none' });
  });

  it('never sends an answer nobody found to the screens', () => {
    const t = firstTurn();
    expect(round(t).places.every((p) => p.text === null)).toBe(true);
    for (const a of asked(t).answers) for (const id of NAMES) expect(JSON.stringify(priv(t, id))).not.toContain(a.text);
  });

  it('ends when all six are open', () => {
    const t = firstTurn();
    for (let n = 1; n <= 6; n++) {
      say(t, place(t, n));
      nextTurn(t);
    }
    expect(round(t).step).toBe('board');
    expect(scores(t)).toEqual([10 + 30 + 50, 20 + 40 + 60]);
  });

  it('only the leader reveals all, at any moment; answers nobody found give no points', () => {
    const t = firstTurn();
    t.input('Sara', { reveal: true });
    expect(round(t).step).toBe('turn');
    say(t, place(t, 1));
    t.input('Ali', { reveal: true });
    expect(round(t).step).toBe('board');
    expect(round(t).places.every((p) => p.text)).toBe(true);
    expect(round(t).places.map((p) => p.by)).toEqual(['coral', null, null, null, null, null]);
    expect(scores(t)).toEqual([10, 0]);
    t.input('Ali', { next: true }); // a double tap doesn't skip the board
    expect(round(t).step).toBe('board');
    t.advance(2000);
    t.input('Ali', { next: true });
    expect(round(t)).toMatchObject({ round: 2, step: 'question' });
  });
});

describe('Line It Up: flags, maps and "who is it?" (Arabic)', () => {
  it.each(['flags', 'maps', 'famous'])('%s: something to guess from at every place, and no answer before it is found', (topic) => {
    const used = QUESTION_FILES.ar.questions.filter((q) => q.topic !== topic).map((q) => q.id);
    const t = testGame(lineItUp, NAMES, { random: [0.1], options: { language: 'ar' }, memory: { used } });
    t.start();
    t.input('Ali', { go: true });
    t.input('Ali', { next: true });
    t.advance(6000 + 5000);
    const q = QUESTION_FILES.ar.questions.find((x) => x.question === round(t).question)!;
    expect(q.topic).toBe(topic);
    for (const p of round(t).places) expect(topic === 'famous' ? p.clue : p.picture).toBeTruthy();
    const sent = JSON.stringify(round(t));
    for (const a of q.answers) {
      expect(sent).not.toContain(a.text);
      if (a.flag ?? a.map) expect(sent).not.toContain((a.flag ?? a.map)!);
    }
    say(t, q.answers[5]!.text);
    expect(round(t).places[5]).toMatchObject({ text: q.answers[5]!.text, by: 'coral' });
    expect(topic === 'famous' ? round(t).places[5]!.clue : round(t).places[5]!.picture).toBeTruthy();
    expect(scores(t)).toEqual([60, 0]);
  });
});

describe('Line It Up: the end, and phones that go away', () => {
  const skipRound = (t: TestGame) => {
    t.input('Ali', { reveal: true });
    t.advance(30_000);
  };

  it('three different questions, then the winner, or a tie', () => {
    const t = firstTurn();
    const seen = new Set<string>();
    for (let r = 1; r <= 3; r++) {
      seen.add(round(t).question);
      skipRound(t);
      if (r < 3) t.advance(5000);
    }
    expect(seen.size).toBe(3);
    expect(t.view()).toMatchObject({ stage: 'final', winner: null });
    t.advance(12_000);
    expect(t.ended()).toBe(true);

    const u = firstTurn();
    say(u, place(u, 1));
    for (let r = 1; r <= 3; r++) {
      skipRound(u);
      if (r < 3) u.advance(5000);
    }
    expect(u.view()).toMatchObject({ stage: 'final', winner: 'coral' });
  });

  it('does not repeat questions in a room until few are left', () => {
    const memory: Record<string, unknown> = {};
    const seen: string[] = [];
    for (let g = 0; g < 20; g++) {
      const t = testGame(lineItUp, NAMES, { memory, random: [((g * 13) % 29) / 29] });
      t.start();
      t.input('Ali', { go: true });
      t.input('Ali', { next: true });
      t.advance(11_000);
      for (let r = 1; r <= 3; r++) {
        seen.push(round(t).question);
        skipRound(t);
        t.advance(5000);
      }
    }
    expect(new Set(seen).size).toBe(60);
  });

  it('a captain offline for 15 seconds hands over; a team that is gone ends the game', () => {
    const t = firstTurn(['Ali', 'Sara', 'Omar', 'Lina', 'Zaid']);
    t.players[0]!.connected = false;
    t.advance(13_000);
    expect(captainNow(t)).toBe('Ali');
    t.advance(4000);
    expect(captainNow(t)).toBe('Omar');
    say(t, place(t, 1));
    expect(scores(t)[0]).toBe(10);
    t.leave('Omar');
    expect(round(t).teams[0]!.captain).toBe('Ali');
    t.leave('Sara');
    expect(t.ended()).toBe(false);
    t.leave('Lina');
    expect(t.ended()).toBe(true);
    expect(t.crash).toBeUndefined();
  });
});
