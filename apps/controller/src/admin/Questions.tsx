// Questions: how many there are in every game, and a place to read and search all of them. Reading only.
import { useEffect, useState } from 'react';
import type { ContentCount, ContentEntry, DashboardData } from '@hush/shared';
import { categoriesOf } from '@hush/sdk/game';
import { PHONE_GAMES } from '../games.ts';
import { loadContent, loadCounts } from './api.ts';
import { LANGUAGES, count, nameOf, sum } from './parts.tsx';

const SHOW = 50;
export const categoryName = (game: string, id: string) => categoriesOf(PHONE_GAMES[game]!.info).find((c) => c.id === id)?.label ?? id;
/** Searching finds Arabic with or without vowel marks and hamzas. */
const plain = (text: string) => text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');

export interface Find { game: string; language: string; text: string }

export function Questions({ data, find }: { data: DashboardData; find: Find | null }) {
  const [counts, setCounts] = useState<ContentCount[] | 'failed' | null>(null);
  const [game, setGame] = useState(find?.game ?? '');
  const [language, setLanguage] = useState(find?.language ?? 'ar');
  useEffect(() => {
    loadCounts().then(setCounts, () => setCounts('failed'));
  }, []);
  if (counts === 'failed') return <p className="alert">The questions could not be loaded. Reload the page.</p>;
  if (!counts) return <p className="admin-note">Loading…</p>;
  const ids = Object.keys(PHONE_GAMES).filter((id) => counts.some((c) => c.game === id));
  const total = (id: string, l: string, category?: string) => sum(counts.filter((c) => c.game === id && c.language === l && (category === undefined || c.category === category)).map((c) => c.n));
  const categories = game ? [...new Set(counts.filter((c) => c.game === game && c.category).map((c) => c.category))] : [];
  const picked = data.games.find((g) => g.id === game)?.options.category;
  return (
    <>
      <section aria-labelledby="amount">
        <h2 id="amount">How many questions</h2>
        <p className="admin-note">Press a game to see its categories and read its questions.</p>
        <div className="admin-scroll">
          <table className="admin-table">
            <thead><tr><th scope="col">Game</th><th scope="col">Arabic</th><th scope="col">English</th></tr></thead>
            <tbody>
              {ids.map((id) => (
                <tr key={id} className={id === game ? 'open' : ''}>
                  <th scope="row"><button aria-pressed={id === game} onClick={() => setGame(id)}>{id === game ? '▸ ' : ''}{nameOf(id)}</button></th>
                  <td>{count(total(id, 'ar'))}</td>
                  <td>{count(total(id, 'en'))}</td>
                </tr>
              ))}
              <tr><th scope="row">All games</th><td><b>{count(sum(ids.map((id) => total(id, 'ar'))))}</b></td><td><b>{count(sum(ids.map((id) => total(id, 'en'))))}</b></td></tr>
            </tbody>
          </table>
        </div>
      </section>
      {categories.length > 0 && (
        <section aria-labelledby="by-category">
          <h2 id="by-category">{nameOf(game)}: by category</h2>
          <div className="admin-scroll">
            <table className="admin-table">
              <thead><tr><th scope="col">Category</th><th scope="col">Arabic</th><th scope="col">English</th>{picked && <th scope="col">Picked, last 30 days</th>}</tr></thead>
              <tbody>
                {categories.map((c) => (
                  <tr key={c}><th scope="row">{categoryName(game, c)}</th><td>{count(total(game, 'ar', c))}</td><td>{count(total(game, 'en', c))}</td>{picked && <td>{count(picked[c] ?? 0)}</td>}</tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {game && <List key={`${game} ${language}`} game={game} language={language} onLanguage={setLanguage} categories={categories} start={find?.game === game && find.language === language ? find.text : ''} />}
    </>
  );
}

function List({ game, language, onLanguage, categories, start }: { game: string; language: string; onLanguage: (l: string) => void; categories: string[]; start: string }) {
  const [items, setItems] = useState<ContentEntry[] | 'failed' | null>(null);
  const [search, setSearch] = useState(start);
  const [category, setCategory] = useState('');
  const [level, setLevel] = useState('');
  const [shown, setShown] = useState(SHOW);
  useEffect(() => {
    loadContent(game, language).then(setItems, () => setItems('failed'));
  }, [game, language]);
  const all = Array.isArray(items) ? items : [];
  const levels = [...new Set(all.map((x) => x.level ?? '').filter(Boolean))];
  const wanted = plain(search.trim());
  const found = all.filter((x) => (!category || x.category === category) && (!level || x.level === level) && (!wanted || plain(`${x.id} ${x.text} ${x.answer ?? ''}`).includes(wanted)));
  const reset = <T,>(set: (value: T) => void) => (value: T) => { set(value); setShown(SHOW); };
  return (
    <section aria-labelledby="read">
      <h2 id="read">{nameOf(game)}: read the questions</h2>
      <div className="admin-filters">
        <div className="admin-periods" role="group" aria-label="Language">
          {Object.entries(LANGUAGES).reverse().map(([id, name]) => <button key={id} className={id === language ? 'on' : ''} aria-pressed={id === language} onClick={() => onLanguage(id)}>{name}</button>)}
        </div>
        {categories.length > 0 && (
          <select value={category} onChange={(e) => reset(setCategory)(e.target.value)} aria-label="Category">
            <option value="">All categories</option>
            {categories.map((c) => <option key={c} value={c}>{categoryName(game, c)}</option>)}
          </select>
        )}
        {levels.length > 1 && (
          <select value={level} onChange={(e) => reset(setLevel)(e.target.value)} aria-label="Level">
            <option value="">All levels</option>
            {levels.map((l) => <option key={l} value={l}>{l[0]!.toUpperCase() + l.slice(1)}</option>)}
          </select>
        )}
        <input type="search" value={search} onChange={(e) => reset(setSearch)(e.target.value)} placeholder="Search" aria-label="Search the questions" dir="auto" />
      </div>
      {items === 'failed' && <p className="alert">The questions could not be loaded. Try again.</p>}
      {items === null ? <p className="admin-note">Loading…</p> : <p className="admin-note" role="status">{count(found.length)} found</p>}
      <ol className="admin-reports">
        {found.slice(0, shown).map((x) => (
          <li key={`${x.id} ${x.level ?? ''}`}>
            <p className="admin-sub"><span dir="ltr">{x.id}</span>{x.category && ` · ${categoryName(game, x.category)}`}{x.level && ` · ${x.level}`}</p>
            <p className="admin-question" dir="auto">{x.text}</p>
            {x.answer && <p>{game === 'imposter' ? 'Close word' : 'Answer'}: <b><bdi>{x.answer}</bdi></b></p>}
          </li>
        ))}
      </ol>
      {found.length > shown && <button className="admin-more" onClick={() => setShown(shown + SHOW)}>Show {Math.min(SHOW, found.length - shown)} more</button>}
    </section>
  );
}
