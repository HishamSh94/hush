// Test helper: a game played by careless players. Random taps, phones that drop out, people who leave at any
// moment. The "random" numbers are the same every run, so a problem can be found again by its seed.
import type { GameRules } from '@hush/sdk/game';
import { testGame, type TestGame } from '@hush/sdk/testing';

/** Repeatable random numbers. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const NAMES = ['Ali', 'Sara', 'Omar', 'Lina', 'Rami', 'Noor'];
/** A full room. */
export const TWELVE = [...NAMES, 'Huda', 'Zaid', 'Maya', 'Fadi', 'Dana', 'Karim'];
/** Something a phone could send now: what its screen offers, or any button of any game. */
export function tap(rnd: () => number, view: any, mine: any, ids: string[]): unknown {
  const one = <T>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)]!;
  const no = view?.round ?? mine?.round ?? 1;
  const card = mine?.card ?? 1;
  const space = Math.floor(rnd() * 40);
  const owned = (view?.deeds ?? []).map((d: any) => d.space);
  return one<() => unknown>([
    () => ({ next: true }),
    () => ({ go: true }),
    () => ({ start: one([true, no]) }),
    () => ({ stop: no, ms: rnd() * 9000 }),
    () => ({ tap: no }),
    () => ({ mix: true, shuffle: true }),
    () => ({ move: one([...ids, -1, 0, 1]) }),
    () => ({ captain: one(ids) }),
    () => ({ shoot: true }),
    () => ({ choice: Math.floor(rnd() * 4) }),
    () => ({ fake: `fake ${Math.floor(rnd() * 99)}` }),
    () => ({ vote: one([...ids, 0, 1, 2]), round: no }),
    () => ({ hint: `hint ${Math.floor(rnd() * 99)}`, round: no }),
    () => ({ guess: one(mine?.guess ?? ['x']), round: no }),
    () => ({ double: no }),
    () => ({ buzz: one([no, card]) }),
    () => ({ pick: one(mine?.choices ?? ['x']), round: no }),
    () => ({ choose: one([0, 1]), card }),
    () => ({ got: card, by: one(ids) }),
    () => ({ skip: card }),
    () => ({ spoke: card }),
    () => ({ answer: one<unknown>([true, false, 'Jupiter']), turn: view?.turn }),
    () => ({ idea: 'Mars', turn: view?.turn }),
    () => ({ draft: 'Mar', turn: view?.turn }),
    () => ({ reveal: true }),
    () => ({ letter: Math.floor(rnd() * 20), turn: view?.turn }),
    () => ({ name: `Team ${Math.floor(rnd() * 9)}` }),
    () => ({ tone: one(['coral', 'teal', 'yellow', 'lavender']) }),
    () => ({ team: one([0, 1]) }),
    () => ({ [one(['select', 'play'])]: Math.floor(rnd() * 3), turn: mine?.turn }),
    () => ({ fuse: one(mine?.fuses?.length ? mine.fuses : ['star']), to: Math.floor(rnd() * 5), machine: view?.machine }),
    () => ({ pull: view?.machine }),
    () => ({ press: one(mine?.colours?.length ? mine.colours : ['red']), machine: view?.machine }),
    () => ({ roll: true }),
    () => ({ roll: true }),
    () => ({ buy: true }),
    () => ({ pass: true }),
    () => ({ end: true }),
    () => ({ pay: true }),
    () => ({ giveUp: true }),
    () => ({ payJam: true }),
    () => ({ useCard: true }),
    () => ({ bid: Math.floor(rnd() * 300) }),
    () => ({ [one(['build', 'loan', 'repay', 'sell'])]: owned.length ? one(owned) : space }),
    () => ({ offer: { to: one(ids), give: owned.length ? [one(owned)] : [], get: [], giveCash: 0, getCash: Math.floor(rnd() * 900) } }),
    () => one<unknown>([null, 'x', 7, [], {}]),
  ])();
}

/** Plays one game. `onStep` runs after every tap, wait or leave; `where` says how to find this moment again. */
export function playCarelessly(rules: GameRules, seed: number, onStep: (t: TestGame, where: string, options: Record<string, string>) => void, full = false): TestGame {
  const rnd = seeded(seed);
  const { minPlayers, maxPlayers } = rules.info;
  const count = full ? Math.min(maxPlayers, TWELVE.length) : Math.min(maxPlayers, Math.max(minPlayers, 1 + Math.floor(rnd() * NAMES.length)));
  const options: Record<string, string> = { language: rnd() < 0.5 ? 'en' : 'ar' };
  for (const o of rules.info.options ?? []) if (o.id !== 'language') options[o.id] = o.choices[Math.floor(rnd() * o.choices.length)]!.id;
  const t = testGame(rules, TWELVE.slice(0, count), { options, random: Array.from({ length: 4000 }, rnd) });
  t.start();
  for (let i = 0; i < 250 && !t.ended() && t.players.length > 0; i++) {
    // After some careless taps on the rules (no timer), the leader starts the game.
    if (i === 10 && t.phase().name === 'intro') t.letsPlay();
    if (i === 25 && t.phase().name === 'setup') t.input(t.players[0]!.id, { start: true });
    const what = rnd();
    const who = t.players[Math.floor(rnd() * t.players.length)]!;
    if (what < 0.012) t.leave(who.id);
    else if (what < 0.05) who.connected = !who.connected;
    else if (what < 0.35) t.advance(rnd() * 9000);
    else t.input(who.id, tap(rnd, t.view(), t.privateView(who.id), t.players.map((p) => p.id)));
    onStep(t, `seed ${seed}, ${count} players, ${JSON.stringify(options)}, step "${t.phase().name}"`, options);
  }
  return t;
}
