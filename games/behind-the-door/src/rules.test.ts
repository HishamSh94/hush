import { describe, expect, it } from 'vitest';
import { testGame, type TestGame } from '@hush/sdk/testing';
import { behindTheDoor } from './rules.ts';
import { MYSTERY_FILES } from './mysteries.ts';

const ALL = MYSTERY_FILES.en.categories.flatMap((c) => c.mysteries);
const PLAYERS = ['Ali', 'Sara', 'Omar', 'Lina'];
/** The door's mystery: the one holding every phone's secret clue (simple clues like "I'm a bird." are shared by several). */
const find = (t: TestGame, id: string) => {
  const own = t.privateView(id);
  const all = PLAYERS.map((p) => {
    try {
      return t.privateView(p)?.secret as string | undefined;
    } catch {
      return undefined;
    }
  }).filter((s): s is string => !!s);
  return ALL.find((m) => {
    const lines = [...m.clues, ...m.secrets, ...m.hard];
    return [own.secret, ...all].every((s) => lines.includes(s)) && (!own.choices || own.choices.includes(m.answer));
  })!;
};

/** Starts a game and skips the how-to-play: the first door's secret clues are showing. */
function play(names = ['Ali', 'Sara', 'Omar'], options: Record<string, string> = {}, memory?: Record<string, unknown>) {
  const t = testGame(behindTheDoor, names, { options: { rounds: '5', category: 'animals', ...options }, memory });
  t.start();
  t.advance(1_600);
  t.input('Ali', { next: true });
  return t;
}
const answerOf = (t: TestGame, id: string) => find(t, id).answer;
const wrongOf = (t: TestGame, id: string) => t.privateView(id).choices.find((c: string) => c !== answerOf(t, id));
const toClue = (t: TestGame, n: number) => {
  while (t.view().stage === 'secret' || t.view().clues.length < n) t.advance(1_000);
};
const right = (t: TestGame, id: string, round = 1) => {
  t.input(id, { buzz: round });
  t.input(id, { pick: answerOf(t, id), round });
};
const wrong = (t: TestGame, id: string, round = 1) => {
  t.input(id, { buzz: round });
  t.input(id, { pick: wrongOf(t, id), round });
};
const row = (t: TestGame, key: string) => t.view().rows.find((r: { key: string }) => r.key === key);

describe('Behind the Door', () => {
  it('gives every phone a different secret clue, and never sends the answer to the TV before the end', () => {
    const t = play();
    expect(t.view().stage).toBe('secret');
    const secrets = ['Ali', 'Sara', 'Omar'].map((id) => t.privateView(id).secret);
    expect(new Set(secrets).size).toBe(3);
    const answer = answerOf(t, 'Ali');
    toClue(t, 1);
    t.input('Ali', { buzz: 1 });
    expect(JSON.stringify(t.view())).not.toContain(`"${answer}"`);
    expect(t.privateView('Ali').choices).toHaveLength(4);
    expect(t.privateView('Ali').choices).toContain(answer);
    expect(t.privateView('Sara').choices).toBeNull();
  });

  it('earlier is worth more; a right answer stays secret and the others play on', () => {
    const t = play();
    toClue(t, 1);
    expect(t.view().points).toBe(500);
    right(t, 'Ali');
    expect(t.view().stage).toBe('clue');
    expect(t.score('Ali')).toBe(0);
    expect(t.view().marks).toEqual([{ key: 'Ali', name: 'Ali', state: 'in' }]);
    toClue(t, 3);
    wrong(t, 'Sara');
    toClue(t, 5);
    right(t, 'Omar'); // everyone is in: the door opens at once
    expect(t.view().stage).toBe('reveal');
    expect([t.score('Ali'), t.score('Sara'), t.score('Omar')]).toEqual([500, 0, 100]);
    expect(row(t, 'Sara')).toMatchObject({ clue: 3, right: false, points: 0 });
  });

  it('one try per door; a wrong round number, a made-up answer or another player changes nothing', () => {
    const t = play();
    toClue(t, 1);
    t.input('Ali', { buzz: 2 });
    expect(t.privateView('Ali').state).toBe('open');
    t.input('Ali', { buzz: 1 });
    t.input('Ali', { pick: 'a unicorn', round: 1 });
    t.input('Sara', { pick: answerOf(t, 'Sara'), round: 1 });
    expect(t.privateView('Ali').state).toBe('picking');
    expect(t.privateView('Sara').state).toBe('open');
    t.input('Ali', { pick: wrongOf(t, 'Ali'), round: 1 });
    right(t, 'Ali');
    expect(t.privateView('Ali').guess).not.toBe(answerOf(t, 'Ali'));
  });

  it('too slow to pick (6 s): out for this door, at the clue where they pressed', () => {
    const t = play();
    toClue(t, 1);
    t.input('Ali', { buzz: 1 });
    t.advance(5_700);
    expect(t.privateView('Ali').state).toBe('picking');
    t.advance(600);
    expect(t.privateView('Ali')).toMatchObject({ state: 'in', guess: null });
    t.input('Ali', { pick: answerOf(t, 'Ali'), round: 1 });
    expect(t.privateView('Ali').guess).toBeNull();
  });

  it('the points count from the press, even if the next clue appears while choosing', () => {
    const t = play(['Ali', 'Sara']);
    toClue(t, 1);
    t.advance(5_500);
    t.input('Ali', { buzz: 1 });
    toClue(t, 2);
    t.input('Ali', { pick: answerOf(t, 'Ali'), round: 1 });
    right(t, 'Sara');
    expect([t.score('Ali'), t.score('Sara')]).toEqual([500, 400]);
  });

  it('pressing at the very end still gives the full 6 seconds; nobody new can press', () => {
    const t = play(['Ali', 'Sara']);
    toClue(t, 5);
    while (t.phase().name === 'clue' && t.phase().endsAt - t.now() > 500) t.advance(100);
    t.input('Ali', { buzz: 1 });
    t.advance(2_000);
    expect(t.view().stage).toBe('clue');
    t.input('Sara', { buzz: 1 });
    expect(t.privateView('Sara').state).toBe('open');
    t.input('Ali', { pick: answerOf(t, 'Ali'), round: 1 });
    expect(t.view().stage).toBe('reveal');
    expect(t.score('Ali')).toBe(100);
  });

  it('double door: double points, or minus 200 (also for no answer), once per game, only before the first clue', () => {
    const t = play();
    t.input('Ali', { double: 1 });
    t.input('Sara', { double: 1 });
    expect(t.view().doubles).toEqual(['Ali', 'Sara']);
    expect(t.privateView('Ali').double).toBe('on');
    toClue(t, 1);
    t.input('Omar', { double: 1 }); // too late
    expect(t.view().doubles).toEqual(['Ali', 'Sara']);
    right(t, 'Ali');
    while (t.view().stage !== 'reveal') t.advance(500);
    expect(t.score('Ali')).toBe(1000);
    expect(row(t, 'Sara')).toMatchObject({ double: true, clue: null, points: -200 });
    t.advance(1_600);
    t.input('Ali', { next: true });
    expect(t.view()).toMatchObject({ stage: 'secret', round: 2, doubles: [] });
    expect(t.privateView('Ali').double).toBe('used');
    expect(t.privateView('Omar').double).toBe('can');
    t.input('Ali', { double: 2 });
    expect(t.view().doubles).toEqual([]);
  });

  it('hard: a hard, a medium and an easy clue on the TV, and no easy secret clues', () => {
    const names = ['Ali', 'Sara', 'Omar'];
    const t = play(names, { level: 'hard', category: 'players' });
    const mystery = find(t, 'Ali');
    expect(names.map((id) => t.privateView(id).secret).sort()).toEqual([mystery.hard[3], ...mystery.clues.slice(0, 2)].sort());
    toClue(t, 3);
    expect(t.view()).toMatchObject({ of: 3, points: 300, clues: [mystery.hard[0], mystery.clues[2], mystery.clues[4]] });
    t.advance(10_000);
    expect(t.view().stage).toBe('reveal');
  });

  it('a whole game ends after its doors, and new doors come first next time', () => {
    const memory: Record<string, unknown> = {};
    for (let game = 0; game < 3; game++) {
      const t = play(['Ali', 'Sara'], {}, memory);
      t.advance(10 * 60_000);
      expect(t.ended()).toBe(true);
      expect(t.crash).toBeUndefined();
    }
    expect(new Set(memory.used as string[]).size).toBe(15); // 3 games of 5: all 15 animals once
    const again = play(['Ali'], {}, memory); // used up: starts over instead of stopping
    expect(again.view().stage).toBe('secret');
  });

  it('someone offline or gone is not waited for', () => {
    const t = play();
    toClue(t, 1);
    right(t, 'Ali');
    t.players[1]!.connected = false;
    expect(t.view().stage).toBe('clue');
    t.leave('Omar');
    expect(t.view().stage).toBe('reveal');
  });

  it('Arabic room: Arabic clues and choices', () => {
    const t = play(['Ali'], { language: 'ar' });
    toClue(t, 1);
    expect(t.view()).toMatchObject({ dir: 'rtl', category: 'حيوانات' });
    expect(t.view().clues[0]).toMatch(/[ء-ي]/);
  });

  describe('teams', () => {
    function teams() {
      const t = testGame(behindTheDoor, ['Ali', 'Sara', 'Omar', 'Lina'], { options: { rounds: '5', category: 'animals', mode: 'teams' } });
      t.start();
      // Coral: Ali and Sara. Teal: Omar and Lina.
      for (const [id, team] of [['Ali', 'coral'], ['Sara', 'coral'], ['Omar', 'teal'], ['Lina', 'teal']] as const) {
        const now = t.view().teams.find((x: any) => x.members.some((m: any) => m.id === id)).id;
        if (now !== team) t.input('Ali', { move: id });
      }
      return t;
    }
    const begin = (t: TestGame) => {
      t.input('Ali', { go: true });
      t.advance(1_600);
      t.input('Ali', { next: true });
    };

    it('only the leader sorts the teams, and nobody can start with an empty one', () => {
      const t = teams();
      t.input('Sara', { go: true });
      expect(t.view().stage).toBe('teams');
      t.input('Ali', { move: 'Omar' });
      t.input('Ali', { move: 'Lina' });
      expect(t.view().ready).toBe(false);
      t.input('Ali', { go: true });
      expect(t.view().stage).toBe('teams');
    });

    it('teammates get different clues; one answer and one double door for the team; everyone in it scores', () => {
      const t = teams();
      begin(t);
      expect(t.privateView('Ali').secret).not.toBe(t.privateView('Sara').secret);
      t.input('Sara', { double: 1 });
      expect(t.privateView('Ali').double).toBe('on');
      toClue(t, 2);
      t.input('Ali', { buzz: 1 });
      t.input('Sara', { buzz: 1 });
      expect(t.privateView('Sara')).toMatchObject({ state: 'friend', by: 'Ali', choices: null });
      t.input('Ali', { pick: answerOf(t, 'Ali'), round: 1 });
      wrong(t, 'Lina');
      expect(t.view().stage).toBe('reveal');
      expect(['Ali', 'Sara', 'Omar', 'Lina'].map((id) => t.score(id))).toEqual([800, 800, 0, 0]);
      expect(t.view().teams.map((x: any) => x.score)).toEqual([800, 0]);
    });

    it('a teammate who leaves while choosing gives the team its try back; an empty team ends the game', () => {
      const t = teams();
      begin(t);
      toClue(t, 1);
      t.input('Omar', { buzz: 1 });
      t.leave('Omar');
      expect(t.privateView('Lina').state).toBe('open');
      t.leave('Lina');
      expect(t.ended()).toBe(true);
      expect(t.crash).toBeUndefined();
    });
  });

  it('mix: doors from every category, never the same category twice in a row', () => {
    const t = play(['Ali', 'Sara'], { category: 'mix', rounds: '15' });
    const seen: string[] = [];
    let round = 0;
    for (let i = 0; i < 4000 && !t.ended(); i++) {
      const v = t.view();
      if (v.round > round) {
        round = v.round;
        seen.push(v.category);
      }
      t.advance(1000);
    }
    expect(seen).toHaveLength(15);
    expect(seen.some((c, i) => c === seen[i - 1])).toBe(false);
    expect(new Set(seen).size).toBeGreaterThan(2);
  });
});
