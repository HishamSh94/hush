// Every game's TV and phone screens, drawn at every step of games with careless players: none may crash.
// A phone gets its secret view and the shared view one after the other, so mixes of old and new are drawn too.
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { PlayerInfo, RoomLanguage } from '@hush/shared';
import { LanguageProvider } from '@hush/sdk/language';
import { playCarelessly } from '../../edge/src/careless.ts';
import { EDGE_GAMES } from '../../edge/src/games.ts';

// Two neighbours with the same key: React then leaves copies of them on the screen. It happened in Getting Warmer: the
// typing box of round 1 and the card of answer 1, so a new box opened every second (owner 2026-12-31).
const { sameKeys, watchKeys } = vi.hoisted(() => {
  const sameKeys = new Set<string>();
  const check = (children: unknown) => {
    if (!Array.isArray(children)) return;
    const seen = new Set<string>();
    for (const child of children) {
      if (Array.isArray(child)) check(child);
      const key = (child as { key?: string | null } | null)?.key;
      if (key == null) continue;
      if (seen.has(key)) sameKeys.add(key);
      seen.add(key);
    }
  };
  const watchKeys = (runtime: Record<string, unknown>) => {
    const watched = { ...runtime };
    for (const name of ['jsx', 'jsxs', 'jsxDEV']) {
      const make = runtime[name];
      if (typeof make !== 'function') continue;
      watched[name] = (type: unknown, props: { children?: unknown }, ...rest: unknown[]) => {
        check(props?.children);
        return make(type, props, ...rest);
      };
    }
    return watched;
  };
  return { sameKeys, watchKeys };
});
vi.mock('react/jsx-dev-runtime', async (original) => watchKeys(await original()));
vi.mock('react/jsx-runtime', async (original) => watchKeys(await original()));

const SCREENS: Record<string, () => Promise<Record<string, unknown>[]>> = {
  'quick-quiz': () => Promise.all([import('@hush/game-quick-quiz/tv'), import('@hush/game-quick-quiz/phone')]),
  'act-it-out': () => Promise.all([import('@hush/game-act-it-out/tv'), import('@hush/game-act-it-out/phone')]),
  'getting-warmer': () => Promise.all([import('@hush/game-getting-warmer/tv'), import('@hush/game-getting-warmer/phone')]),
  'line-it-up': () => Promise.all([import('@hush/game-line-it-up/tv'), import('@hush/game-line-it-up/phone')]),
  'letter-grab': () => Promise.all([import('@hush/game-letter-grab/tv'), import('@hush/game-letter-grab/phone')]),
  'quick-fix': () => Promise.all([import('@hush/game-quick-fix/tv'), import('@hush/game-quick-fix/phone')]),
  'behind-the-door': () => Promise.all([import('@hush/game-behind-the-door/tv'), import('@hush/game-behind-the-door/phone')]),
  'fake-facts': () => Promise.all([import('@hush/game-fake-facts/tv'), import('@hush/game-fake-facts/phone')]),
  'clue-card': () => Promise.all([import('@hush/game-clue-card/tv'), import('@hush/game-clue-card/phone')]),
  'imposter': () => Promise.all([import('@hush/game-imposter/tv'), import('@hush/game-imposter/phone')]),
  'float-count': () => Promise.all([import('@hush/game-float-count/tv'), import('@hush/game-float-count/phone')]),
  'stopwatch': () => Promise.all([import('@hush/game-stopwatch/tv'), import('@hush/game-stopwatch/phone')]),
  'jakaroo': () => Promise.all([import('@hush/game-jakaroo/tv'), import('@hush/game-jakaroo/phone')]),
  'hush-deals': () => Promise.all([import('@hush/game-hush-deals/tv'), import('@hush/game-hush-deals/phone')]),
  'goal-rush': () => Promise.all([import('@hush/game-goal-rush/tv'), import('@hush/game-goal-rush/phone')]),
  'tap-rush': () => Promise.all([import('@hush/game-tap-rush/tv'), import('@hush/game-tap-rush/phone')]),
};
const find = (module: Record<string, unknown>, ending: string) =>
  Object.entries(module).find(([name]) => name.endsWith(ending))![1] as ComponentType<any>;

describe('game screens', () => {
  it.each([...EDGE_GAMES])('%s: the TV and the phones never crash', async (id, rules) => {
    const [tv, phone] = await SCREENS[id]!();
    const Tv = find(tv!, 'Tv');
    const Phone = find(phone!, 'Phone');
    let drawn = 0;
    sameKeys.clear();
    for (let seed = 1; seed <= 12; seed++) {
      let oldView: unknown = null;
      const oldPrivate = new Map<string, unknown>();
      let last = '';
      playCarelessly(rules, seed, (t, where, options) => {
        const view = t.view();
        const now = JSON.stringify([view, t.players.map((p) => t.privateView(p.id))]);
        if (now === last || !view) return;
        last = now;
        const players = t.players.map((p) => ({ ...p, avatar: 'cat', away: false, awayCount: 0, score: t.score(p.id) })) as unknown as PlayerInfo[];
        const draw = (what: string, Screen: ComponentType<any>, props: object) => {
          try {
            const page = { phase: t.phase(), secondsLeft: 5, players, ...props };
            renderToStaticMarkup(createElement(LanguageProvider, { value: options.language as RoomLanguage }, createElement(Screen, page)));
            drawn++;
            if (sameKeys.size) throw new Error(`neighbours with the same key: ${[...sameKeys].join(', ')}`);
          } catch (error) {
            throw new Error(`${where}, ${what}: ${(error as Error).stack}`);
          }
        };
        draw('TV', Tv, { view });
        players.forEach((me, i) => {
          const mine = t.privateView(me.id);
          const common = { me, isLeader: i === 0, send: () => {} };
          draw('phone', Phone, { ...common, view, privateView: mine });
          draw('phone, old secret view', Phone, { ...common, view, privateView: oldPrivate.get(me.id) ?? null });
          if (oldView) draw('phone, old shared view', Phone, { ...common, view: oldView, privateView: mine });
          oldPrivate.set(me.id, mine);
        });
        oldView = view;
      });
    }
    expect(drawn).toBeGreaterThan(100);
  });
});
