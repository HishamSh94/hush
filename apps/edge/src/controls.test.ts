// The owner's switches (dashboard → Games on/off, Message): what they accept, and that rooms and games follow them.
import { describe, expect, it } from 'vitest';
import { ALL_ON, NOTICE_MAX, type Controls } from '@hush/shared';
import { MIX, categoriesOf, openChoices } from '@hush/sdk/game';
import { playCarelessly } from './careless.ts';
import { applyChange, cleanControls, countContent, readChange } from './controls.ts';
import { flush, setup } from './fakes.ts';
import { EDGE_GAMES } from './games.ts';

const off = (games: string[], categories: Record<string, string[]> = {}): Controls => ({ ...ALL_ON, off: { games, categories } });
const WITH_CATEGORIES = [...EDGE_GAMES].filter(([, rules]) => categoriesOf(rules.info).length > 0);

describe('a change from the dashboard', () => {
  it('only accepts real games and categories', () => {
    const read = (raw: unknown) => readChange(raw, EDGE_GAMES);
    expect(read({ set: 'game', game: 'jakaroo', on: false })).toEqual({ set: 'game', game: 'jakaroo', on: false });
    expect(read({ set: 'category', game: 'quick-quiz', category: 'music', on: false })).toMatchObject({ category: 'music' });
    for (const bad of [null, 'x', {}, { set: 'game', game: 'chess', on: false }, { set: 'game', game: 'jakaroo', on: 'no' }, { set: 'category', game: 'quick-quiz', category: 'mix', on: false }, { set: 'category', game: 'jakaroo', category: 'music', on: false }, { set: 'notice', en: 'x' }])
      expect(read(bad), JSON.stringify(bad)).toBeNull();
  });

  it('the message: tidied, not too long, empty = removed', () => {
    const change = readChange({ set: 'notice', en: '  New\n game ', ar: 'لعبة جديدة' }, EDGE_GAMES)!;
    const shown = applyChange(ALL_ON, change, EDGE_GAMES) as Controls;
    expect(shown.notice).toEqual({ en: 'New game', ar: 'لعبة جديدة' });
    expect(readChange({ set: 'notice', en: 'x'.repeat(NOTICE_MAX + 1), ar: '' }, EDGE_GAMES)).toBeNull();
    expect(applyChange(shown, { set: 'notice', en: '', ar: '' }, EDGE_GAMES)).toEqual(ALL_ON);
  });

  it('switches off and on again, and the last one always stays', () => {
    let now: Controls = ALL_ON;
    const ids = [...EDGE_GAMES.keys()];
    for (const game of ids.slice(1)) now = applyChange(now, { set: 'game', game, on: false }, EDGE_GAMES) as Controls;
    expect(applyChange(now, { set: 'game', game: ids[0]!, on: false }, EDGE_GAMES)).toBe('LAST_ONE');
    for (const game of ids) now = applyChange(now, { set: 'game', game, on: true }, EDGE_GAMES) as Controls;
    for (const category of ['movie', 'series']) now = applyChange(now, { set: 'category', game: 'act-it-out', category, on: false }, EDGE_GAMES) as Controls;
    expect(now).toEqual(off([], { 'act-it-out': ['movie', 'series'] }));
    expect(applyChange(now, { set: 'category', game: 'act-it-out', category: 'song', on: false }, EDGE_GAMES)).toBe('LAST_ONE');
    for (const category of ['movie', 'series']) now = applyChange(now, { set: 'category', game: 'act-it-out', category, on: true }, EDGE_GAMES) as Controls;
    expect(now).toEqual(ALL_ON);
  });

  it('forgets games and categories that no longer exist', () => {
    expect(cleanControls(off(['old-game', 'jakaroo'], { 'old-game': ['x'], 'quick-quiz': ['gone', 'music'] }), EDGE_GAMES)).toEqual(off(['jakaroo'], { 'quick-quiz': ['music'] }));
    expect(cleanControls(undefined, EDGE_GAMES)).toEqual(ALL_ON);
  });
});

describe('the questions on the dashboard', () => {
  it.each(WITH_CATEGORIES)('%s: the list of categories is exactly what its content has', (_id, rules) => {
    const [ar, en] = (['ar', 'en'] as const).map((l) => new Set(rules.content!(l).map((x) => x.category)));
    const listed = categoriesOf(rules.info).map((c) => c.id);
    expect([...new Set([...ar!, ...en!])].sort()).toEqual([...listed].sort());
    // Line It Up has these questions in Arabic only.
    expect(listed.filter((c) => !ar!.has(c) || !en!.has(c))).toEqual(rules.info.id === 'line-it-up' ? ['flags', 'maps', 'famous', 'history', 'emoji', 'riddles'] : []);
  });
  it.each([...EDGE_GAMES].filter(([, r]) => r.info.reports))('%s: every question is listed once, in both languages', (_id, rules) => {
    for (const language of ['ar', 'en'] as const) {
      const all = rules.content!(language);
      expect(all.length).toBeGreaterThan(50);
      expect(new Set(all.map((x) => x.id)).size).toBe(all.length);
      expect(all.every((x) => x.id && x.text)).toBe(true);
    }
  });
  it('counts them', () => {
    const quiz = countContent(EDGE_GAMES).filter((c) => c.game === 'quick-quiz' && c.language === 'ar');
    expect(quiz.reduce((sum, c) => sum + c.n, 0)).toBe(EDGE_GAMES.get('quick-quiz')!.content!('ar').length);
  });
});

describe('games with switched-off categories', () => {
  it.each(WITH_CATEGORIES)('%s: Mix never uses one that is off', (_id, rules) => {
    const categories = categoriesOf(rules.info).map((c) => c.id);
    // Half of them off, and all but one off.
    for (const closed of [categories.filter((_, i) => i % 2 === 0), categories.slice(1)]) {
      const where = new Map((['ar', 'en'] as const).flatMap((l) => rules.content!(l).map((x) => [x.id, x.category!] as const)));
      const wrapped = { ...rules, create: (o: Record<string, string>) => rules.create({ ...o, ...(o.category ? { category: MIX } : {}), off: closed.join(',') }) };
      const seen = new Set<string>();
      for (let seed = 1; seed <= 40; seed++) {
        const t = playCarelessly(wrapped, seed, () => {});
        expect(t.crash).toBeUndefined();
        for (const item of t.items) seen.add(where.get(item.id)!);
      }
      expect(seen.size).toBeGreaterThan(0);
      expect([...seen].filter((c) => closed.includes(c))).toEqual([]);
    }
  });

  it('the leader is only offered what is on', () => {
    const option = EDGE_GAMES.get('quick-quiz')!.info.options!.find((o) => o.id === 'category')!;
    expect(openChoices(option, [])).toBe(option.choices);
    expect(openChoices(option, ['music']).map((c) => c.id)).not.toContain('music');
    expect(openChoices(option, ['music']).map((c) => c.id)).toContain(MIX);
    const allButKids = option.choices.map((c) => c.id).filter((id) => id !== 'kids' && id !== MIX);
    expect(openChoices(option, allButKids).map((c) => c.id)).toEqual(['kids']);
  });
});

describe('a room with switches', () => {
  const party = () => {
    const p = setup(EDGE_GAMES);
    const leader = p.connect({ role: 'player', name: 'Sara' });
    const other = p.connect({ role: 'player', name: 'Omar' });
    return { ...p, leader, other };
  };

  it('a switched-off game can neither be started nor voted for, on again it can', async () => {
    const { room, say, leader, other } = party();
    say(other, { type: 'vote', gameId: 'tap-rush' });
    room.setControls(off(['tap-rush']));
    await flush();
    expect(leader.state().votes).toEqual({});
    expect(leader.state().off?.games).toEqual(['tap-rush']);
    say(other, { type: 'vote', gameId: 'tap-rush' });
    say(leader, { type: 'start', gameId: 'tap-rush' });
    await flush();
    expect(leader.state()).toMatchObject({ phase: 'lobby', votes: {} });
    room.setControls(ALL_ON);
    await flush();
    expect(leader.state().off).toBeNull();
    say(leader, { type: 'start', gameId: 'tap-rush' });
    await flush();
    expect(leader.state().phase).toBe('playing');
  });

  it('a game that is being played goes on; "play again" of a closed category becomes Mix', async () => {
    const { room, say, leader, events } = party();
    say(leader, { type: 'start', gameId: 'quick-quiz', options: { category: 'music' } });
    await flush();
    room.setControls(off(['quick-quiz']));
    await flush();
    expect(leader.state().phase).toBe('playing');
    say(leader, { type: 'lobby' });
    room.setControls(off([], { 'quick-quiz': ['music', 'kids'] }));
    say(leader, { type: 'start', gameId: 'quick-quiz' });
    say(leader, { type: 'lobby' });
    await flush();
    const played = events.filter((e) => e[0] === 'gamePlayed').map((e) => (e[1] as { options: Record<string, string> }).options);
    expect(played.map((o) => o.category)).toEqual(['music', MIX]);
    // The list of closed categories is not one of the leader's choices.
    expect(played.every((o) => !('off' in o))).toBe(true);
  });

  it('everyone gets the message', async () => {
    const { room, tv, other } = party();
    room.setControls({ ...ALL_ON, notice: { en: 'Hi', ar: 'أهلًا' } });
    await flush();
    expect(tv.state().notice?.ar).toBe('أهلًا');
    expect(other.state().notice?.en).toBe('Hi');
  });
});
