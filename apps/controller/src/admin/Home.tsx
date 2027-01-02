// Home: what is happening now, how this week compares, and what needs the owner.
import type { DashboardData } from '@hush/shared';
import { PHONE_GAMES } from '../games.ts';
import type { Page } from './Admin.tsx';
import { Tile, count, many, nameOf, sum } from './parts.tsx';

/** The last `n` days ending `back` days ago, as "2026-12-26". */
const lastDays = (today: string, n: number, back = 0) => Array.from({ length: n }, (_, i) => new Date(Date.parse(today) - (i + back) * 86_400_000).toISOString().slice(0, 10));

export function Home({ data, go }: { data: DashboardData; go: (page: Page) => void }) {
  const { live, games, parties, joins, reconnect, controls } = data;
  const gamesOn = (days: string[]) => sum(games.flatMap((g) => days.map((d) => g.perDay[d] ?? 0)));
  const partiesOn = (days: string[]) => sum(days.map((d) => parties.perDay[d] ?? 0));
  const [today, week, before] = [lastDays(data.today, 1), lastDays(data.today, 7), lastDays(data.today, 7, 7)];

  const todo: { text: string; page: Page; button: string }[] = [];
  const open = data.reports.filter((r) => r.status === 'open').length;
  if (open) todo.push({ text: `${many(open, 'reported question')} to check`, page: 'reports', button: 'See them' });
  const people = data.players.filter((r) => r.status === 'open').length;
  if (people) todo.push({ text: `${many(people, 'report')} about players to check`, page: 'reports', button: 'See them' });
  const crashed = games.filter((g) => g.crashed > 0);
  if (crashed.length) todo.push({ text: `Crashed in the last 30 days: ${crashed.map((g) => `${nameOf(g.id)} (${g.crashed})`).join(', ')}`, page: 'health', button: 'See health' });
  const tried = joins.joined + joins.gaveUp;
  if (tried && joins.joined / tried <= 0.95) todo.push({ text: 'Fewer than 95% of phones got into their room', page: 'health', button: 'See health' });
  const lost = reconnect.back + reconnect.lost;
  if (lost && reconnect.back / lost <= 0.9) todo.push({ text: 'Fewer than 90% came back after losing connection', page: 'health', button: 'See health' });

  const closed = [
    ...controls.off.games.map(nameOf),
    ...Object.entries(controls.off.categories).map(([id, off]) => `${nameOf(id)}: ${off.length === 1 ? '1 category' : `${off.length} categories`}`),
  ];
  const quiet = Object.keys(PHONE_GAMES).filter((id) => !controls.off.games.includes(id) && !games.some((g) => g.id === id && g.started > 0));
  return (
    <>
      <section aria-labelledby="now">
        <h2 id="now">Right now</h2>
        <div className="admin-tiles">
          <Tile label="Rooms with players" value={count(live.rooms)} note="updates about once a minute" />
          <Tile label="Players" value={count(live.players)} note="phones connected" />
          <Tile label="Games running" value={count(live.playing)} note={live.playing ? 'an update now would restart these rooms' : 'nobody is in a game'} />
        </div>
      </section>
      <section aria-labelledby="todo">
        <h2 id="todo">Needs you</h2>
        {todo.length === 0 ? <p className="admin-note">Nothing. Everything looks fine.</p> : (
          <ul className="admin-list">
            {todo.map((x) => <li key={x.text}><span>{x.text}</span><button onClick={() => go(x.page)}>{x.button}</button></li>)}
          </ul>
        )}
      </section>
      <section aria-labelledby="week">
        <h2 id="week">Today and this week</h2>
        <div className="admin-tiles">
          <Tile label="Games today" value={count(gamesOn(today))} note={`${count(gamesOn(lastDays(data.today, 1, 1)))} yesterday`} />
          <Tile label="Parties today" value={count(partiesOn(today))} note={`${count(partiesOn(lastDays(data.today, 1, 1)))} yesterday`} />
          <Tile label="Games, last 7 days" value={count(gamesOn(week))} note={`${count(gamesOn(before))} in the 7 days before`} />
          <Tile label="Parties, last 7 days" value={count(partiesOn(week))} note={`${count(partiesOn(before))} in the 7 days before`} />
          {data.accounts && <Tile label="Player accounts" value={count(data.accounts.total)} note={`${count(data.accounts.fresh)} new in the last 30 days`} />}
        </div>
      </section>
      <section aria-labelledby="set">
        <h2 id="set">How it is set now</h2>
        <ul className="admin-list">
          <li><span><b>Switched off:</b> {closed.length ? closed.join(', ') : 'nothing, every game can be played'}</span><button onClick={() => go('games')}>Change</button></li>
          <li><span><b>Message to players:</b> <bdi>{controls.notice ? controls.notice.ar || controls.notice.en : 'none'}</bdi></span><button onClick={() => go('message')}>Change</button></li>
          <li><span><b>Not played in the last 30 days:</b> {quiet.length ? quiet.map(nameOf).join(', ') : 'none, every game was played'}</span><button onClick={() => go('statistics')}>Statistics</button></li>
        </ul>
      </section>
    </>
  );
}
