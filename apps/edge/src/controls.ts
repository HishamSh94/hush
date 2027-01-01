// The owner's switches: which games and categories rooms can play, and the message in the lobby.
// Everything here checks what came in, so a wrong request can never leave a room with nothing to play.
import { ALL_ON, NOTICE_MAX, visibleLength, type ContentCount, type ControlChange, type Controls } from '@hush/shared';
import { categoriesOf, type GameRules } from '@hush/sdk/game';

type Games = ReadonlyMap<string, GameRules>;
const LANGUAGES = ['ar', 'en'] as const;

/** Reads one change from a request; null when it isn't one. */
export function readChange(raw: unknown, games: Games): ControlChange | null {
  if (!raw || typeof raw !== 'object') return null;
  const { set, game, category, on, en, ar } = raw as Record<string, unknown>;
  if (set === 'notice') {
    if (typeof en !== 'string' || typeof ar !== 'string') return null;
    const clean = (text: string) => text.replace(/\s+/g, ' ').trim();
    const notice = { en: clean(en), ar: clean(ar) };
    return visibleLength(notice.en) > NOTICE_MAX || visibleLength(notice.ar) > NOTICE_MAX ? null : { set, ...notice };
  }
  const info = typeof game === 'string' ? games.get(game)?.info : undefined;
  if (!info || typeof on !== 'boolean') return null;
  if (set === 'game') return { set, game: info.id, on };
  if (set === 'category' && typeof category === 'string' && categoriesOf(info).some((c) => c.id === category)) return { set, game: info.id, category, on };
  return null;
}

/** The switches after a change. 'LAST_ONE': at least one game, and one category of each game, stays on. */
export function applyChange(now: Controls, change: ControlChange, games: Games): Controls | 'LAST_ONE' {
  if (change.set === 'notice') return { ...now, notice: change.en || change.ar ? { en: change.en, ar: change.ar } : null };
  const flip = (list: readonly string[], id: string) => (change.on ? list.filter((x) => x !== id) : [...new Set([...list, id])]);
  if (change.set === 'game') {
    const off = flip(now.off.games, change.game);
    if ([...games.keys()].every((id) => off.includes(id))) return 'LAST_ONE';
    return { ...now, off: { ...now.off, games: off } };
  }
  const off = flip(now.off.categories[change.game] ?? [], change.category);
  if (categoriesOf(games.get(change.game)!.info).every((c) => off.includes(c.id))) return 'LAST_ONE';
  const { [change.game]: _old, ...others } = now.off.categories;
  return { ...now, off: { ...now.off, categories: off.length > 0 ? { ...others, [change.game]: off } : others } };
}

/** What was kept, without games and categories that no longer exist. */
export function cleanControls(kept: Controls | undefined, games: Games): Controls {
  if (!kept) return ALL_ON;
  const categories: Record<string, string[]> = {};
  for (const [id, off] of Object.entries(kept.off.categories)) {
    const rules = games.get(id);
    const real = rules ? off.filter((c) => categoriesOf(rules.info).some((x) => x.id === c)) : [];
    if (real.length > 0) categories[id] = real;
  }
  return { off: { games: kept.off.games.filter((id) => games.has(id)), categories }, notice: kept.notice };
}

/** How many questions every game has, by language, category and level. */
export function countContent(games: Games): ContentCount[] {
  const rows = new Map<string, ContentCount>();
  for (const [game, rules] of games) {
    for (const language of LANGUAGES) {
      for (const { category = '', level = '' } of rules.content?.(language) ?? []) {
        const key = `${game} ${language} ${category} ${level}`;
        const row = rows.get(key) ?? { game, language, category, level, n: 0 };
        row.n++;
        rows.set(key, row);
      }
    }
  }
  return [...rows.values()];
}
