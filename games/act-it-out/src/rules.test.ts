import { describe, expect, it } from 'vitest';
import { testGame } from '@hush/sdk/testing';
import { actItOut } from './rules.ts';
import { TITLE_FILES } from './titles.ts';
import { READY_SECONDS, RECAP_SECONDS } from './types.ts';

const FOUR = ['Ali', 'Sara', 'Omar', 'Lina']; // Coral: Ali, Omar · Teal: Sara, Lina

/** A game at its first "get ready". */
function play(options: Record<string, string> = {}, names = FOUR, memory: Record<string, unknown> = {}) {
  const t = testGame(actItOut, names, { options, memory });
  t.start();
  if (t.view().stage === 'teams') t.input('Ali', { go: true });
  t.input('Ali', { next: true });
  return t;
}
type Game = ReturnType<typeof play>;
const actor = (t: Game): string => t.view().actor.id;
const mine = (t: Game) => t.privateView(actor(t));
const begin = (t: Game) => t.input(actor(t), { start: true });
const choose = (t: Game, n: 0 | 1) => t.input(actor(t), { choose: n, card: mine(t).card });

describe('Act It Out', () => {
  it('teams first: the leader sorts them, both need 2 players', () => {
    const t = testGame(actItOut, FOUR);
    t.start();
    expect(t.view()).toMatchObject({ stage: 'teams', ready: true });
    t.input('Sara', { move: 'Sara' }); // not the leader
    expect(t.view().ready).toBe(true);
    t.input('Ali', { move: 'Sara' });
    expect(t.view().ready).toBe(false);
    t.input('Ali', { go: true });
    expect(t.view().stage).toBe('teams');
    t.input('Ali', { mix: true });
    t.input('Ali', { go: true });
    expect(t.view()).toMatchObject({ stage: 'intro', rounds: 1, seconds: 90 });
  });

  it('the actor picks between an easy and a hard secret; only the other team sees it too', () => {
    const t = play();
    expect(t.view()).toMatchObject({ stage: 'ready', turn: 1, total: 4, team: 'coral', actor: { id: 'Ali' }, twist: null });
    t.input('Omar', { start: true }); // not the actor
    expect(t.view().stage).toBe('ready');
    begin(t);
    expect(mine(t).options.map((o: { points: number }) => o.points)).toEqual([1, 2]);
    expect(t.view().acting).toBeNull();
    expect(t.privateView('Sara')).toMatchObject({ role: 'watch', chosen: null });
    choose(t, 1);
    const secret = mine(t).chosen;
    expect(secret.points).toBe(2);
    expect(t.privateView('Sara').chosen).toEqual(secret);
    expect(t.privateView('Omar')).toEqual({ turn: 1, role: 'guess' });
    expect(JSON.stringify(t.view())).not.toContain(`"${secret.text}"`);
    expect(t.view().acting).toMatchObject({ points: 2, kind: secret.kind });
  });

  it('got it: the whole team scores; a double tap counts once; skipping is free', () => {
    const t = play();
    begin(t);
    t.input('Ali', { got: mine(t).card }); // nothing chosen yet
    expect(t.score('Ali')).toBe(0);
    choose(t, 1);
    const { card } = mine(t);
    t.input('Ali', { got: card });
    t.input('Ali', { got: card });
    expect([t.score('Ali'), t.score('Omar'), t.score('Sara')]).toEqual([2, 2, 0]);
    expect(t.view()).toMatchObject({ got: 1, acting: null });
    choose(t, 0);
    t.input('Ali', { skip: mine(t).card });
    expect(t.view()).toMatchObject({ got: 1, skipped: 1 });
    expect(t.score('Ali')).toBe(2);
  });

  it('two secrets nobody likes can be changed', () => {
    const t = play();
    begin(t);
    const before = mine(t).options;
    t.input('Ali', { skip: mine(t).card });
    expect(mine(t).options).not.toEqual(before);
    expect(t.view().skipped).toBe(0);
  });

  it('"They spoke!" from the other team throws the secret away', () => {
    const t = play();
    begin(t);
    choose(t, 0);
    const { card } = mine(t);
    t.input('Omar', { spoke: card }); // the actor's own team can't
    expect(t.view().spoke).toBe(0);
    t.input('Sara', { spoke: card });
    t.input('Lina', { spoke: card }); // too late: the next secret is safe
    expect(t.view()).toMatchObject({ spoke: 1, acting: null });
    expect(mine(t).spokeBy).toBe('Sara');
    t.input('Ali', { got: card });
    expect(t.score('Ali')).toBe(0);
  });

  it('after the time: the list for everyone, then the other team', () => {
    const t = play({ time: '60' });
    begin(t);
    choose(t, 1);
    t.input('Ali', { got: mine(t).card });
    choose(t, 0);
    t.advance(60_000);
    expect(t.view()).toMatchObject({ stage: 'recap', gained: 2 });
    expect(t.view().titles.map((x: { result: string }) => x.result)).toEqual(['got', 'open']);
    expect(t.privateView('Ali')).toBeNull();
    t.advance(RECAP_SECONDS * 1000);
    expect(t.view()).toMatchObject({ stage: 'ready', turn: 2, team: 'teal', actor: { id: 'Sara' } });
  });

  it('everyone guesses: the actor taps who got it, and both score', () => {
    const t = play({ mode: 'all' });
    expect(t.view()).toMatchObject({ stage: 'ready', team: null, teams: null, total: 4 });
    begin(t);
    expect(mine(t).guessers.map((p: { id: string }) => p.id)).toEqual(['Sara', 'Omar', 'Lina']);
    choose(t, 1);
    const { card } = mine(t);
    t.input('Ali', { got: card }); // nobody named
    t.input('Ali', { got: card, by: 'Ali' }); // not themselves
    t.input('Sara', { spoke: card }); // teams only
    expect(t.view().got).toBe(0);
    t.input('Ali', { got: card, by: 'Lina' });
    expect([t.score('Ali'), t.score('Lina'), t.score('Sara')]).toEqual([2, 2, 0]);
    expect(t.view().last).toEqual({ name: 'Lina', points: 2 });
  });

  it('3 players: no teams, everyone guesses', () => {
    expect(play({}, ['Ali', 'Sara', 'Omar']).view()).toMatchObject({ stage: 'ready', teams: null, total: 3 });
  });

  it('silly rules: a different one each turn', () => {
    const t = play({ twist: 'on', mode: 'all', rounds: '2' });
    const seen = new Set<string>();
    for (let i = 0; i < 400 && !t.ended(); i++) {
      if (t.view().twist) seen.add(t.view().twist);
      t.advance(5_000);
    }
    expect(t.ended()).toBe(true);
    expect(seen.size).toBe(8);
    expect(t.crash).toBeUndefined();
  });

  it('no title comes back in a room until all of its level are used up', () => {
    const easy = TITLE_FILES.en.titles.filter((x) => x.level === 'easy').length;
    const t = play({ time: '120' });
    begin(t);
    const acted: string[] = [];
    for (let i = 0; i < easy; i++) {
      choose(t, 0);
      acted.push(mine(t).chosen.text);
      t.input('Ali', { got: mine(t).card });
    }
    expect(new Set(acted).size).toBe(easy);
    choose(t, 0); // starts over
    expect(acted).toContain(mine(t).chosen.text);
  });

  it('the actor leaves: before the turn a teammate takes over, during it the turn ends', () => {
    const t = play();
    t.leave('Ali');
    expect(t.view()).toMatchObject({ stage: 'ready', turn: 1, actor: { id: 'Omar' } });
    begin(t);
    t.leave('Omar');
    expect(t.ended()).toBe(true); // nobody left in Coral
    const u = play({ mode: 'all' });
    begin(u);
    u.leave('Ali');
    expect(u.view().stage).toBe('recap');
  });

  it('an actor whose phone is off loses their turn instead of everyone waiting', () => {
    const t = play();
    t.players[0]!.connected = false;
    t.advance(READY_SECONDS * 1000);
    expect(t.view()).toMatchObject({ stage: 'ready', turn: 2, actor: { id: 'Sara' } });
  });

  it('strange input never breaks it', () => {
    const t = play();
    begin(t);
    for (const bad of [null, 5, 'x', [], { choose: 7, card: 1 }, { choose: 0 }, { got: 'x' }, { skip: {} }, { spoke: 99 }, { move: 'Nobody' }]) {
      for (const who of FOUR) t.input(who, bad);
    }
    expect(t.crash).toBeUndefined();
    expect(t.view()).toMatchObject({ stage: 'turn', got: 0 });
  });
});
