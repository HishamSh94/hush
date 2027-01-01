// Statistics: all games together, each game, when people play, and who plays.
import { Fragment, useState } from 'react';
import type { DashboardData, GameStats } from '@hush/shared';
import { PHONE_GAMES } from '../games.ts';
import { Chart, LANGUAGES, ROUND, Shares, Tile, WEEKDAYS, count, date, daysOf, many, merge, nameOf, percent, shortDay, sum, time } from './parts.tsx';

export function Statistics({ data }: { data: DashboardData }) {
  const { games, parties, accounts } = data;
  const played = sum(games.map((g) => g.started));
  const detailed = sum(data.hours);
  const seconds = sum(games.map((g) => g.seconds));
  const mostPlayed = games.find((g) => g.started > 0);
  const mostRounds = [...games].sort((a, b) => b.rounds - a.rounds)[0];
  const languages = merge(games.map((g) => g.languages));
  return (
    <>
      <p className="admin-note">
        {data.days === 0
          ? `Games, parties and joining are counted since ${date(data.since)}. `
          : ''}
        Rounds, play time, players, settings and days are kept since {date(data.detailsSince)}. Times are Jordan time. Counts only, no names.
      </p>
      <section aria-labelledby="overall">
        <h2 id="overall">All games together</h2>
        <div className="admin-tiles">
          <Tile label="Parties" value={count(parties.count)} note="rooms someone joined" />
          <Tile label="Games played" value={count(played)} note={`${percent(sum(games.map((g) => g.finished)), played)} played to the end`} />
          <Tile label="Rounds" value={count(sum(games.map((g) => g.rounds)))} note="questions, turns, matches" />
          <Tile label="Play time" value={time(seconds)} note={detailed ? `${time(seconds / detailed)} a game on average` : 'no games yet'} />
          <Tile label="Most played" value={mostPlayed ? nameOf(mostPlayed.id) : '–'} note={mostPlayed ? many(mostPlayed.started, 'game') : ''} text />
          <Tile label="Most rounds" value={mostRounds?.rounds ? nameOf(mostRounds.id) : '–'} note={mostRounds?.rounds ? many(mostRounds.rounds, 'round') : ''} text />
          <Tile label="Players in a party" value={parties.medianPlayers === null ? '–' : String(parties.medianPlayers)} note="median: half have fewer, half more" />
          <Tile label="Party length" value={parties.medianMinutes === null ? '–' : time(parties.medianMinutes * 60)} note={parties.medianGames === null ? 'median' : `median, with ${many(parties.medianGames, 'game')}`} />
          {accounts && <Tile label="Player accounts" value={count(accounts.total)} note={data.days ? `${count(accounts.fresh)} new in this period` : ''} />}
        </div>
      </section>
      <GamesTable games={games} days={daysOf(data)} />
      <section aria-labelledby="when">
        <h2 id="when">When people play</h2>
        <div className="admin-charts">
          <Chart title="Games a day" wide bars={daysOf(data).map((day) => ({ key: day, label: shortDay(day), n: sum(games.map((g) => g.perDay[day] ?? 0)) }))} />
          <Chart title="Parties a day" wide bars={daysOf(data).map((day) => ({ key: day, label: shortDay(day), n: parties.perDay[day] ?? 0 }))} />
          <Chart title="Games by hour of the day" bars={data.hours.map((n, hour) => ({ key: String(hour), label: `${String(hour).padStart(2, '0')}:00`, n }))} />
          <Chart title="Games by day of the week" bars={data.weekdays.map((n, day) => ({ key: String(day), label: WEEKDAYS[day]!, n }))} everyLabel />
        </div>
      </section>
      <section aria-labelledby="who">
        <h2 id="who">Players and languages</h2>
        <div className="admin-charts">
          <Shares title="Players in a party" values={parties.sizes} name={(n) => many(Number(n), 'player')} byNumber />
          <Shares title="Language of the games" values={languages} name={(id) => LANGUAGES[id] ?? id} />
        </div>
      </section>
    </>
  );
}

type Column = { key: string; label: string; of: (g: GameStats) => number | null; show: (g: GameStats) => string };
const COLUMNS: Column[] = [
  { key: 'started', label: 'Games', of: (g) => g.started, show: (g) => count(g.started) },
  { key: 'finished', label: 'To the end', of: (g) => (g.started ? g.finished / g.started : null), show: (g) => percent(g.finished, g.started) },
  { key: 'rounds', label: 'Rounds', of: (g) => g.rounds, show: (g) => count(g.rounds) },
  { key: 'seconds', label: 'Play time', of: (g) => g.seconds, show: (g) => time(g.seconds) },
  { key: 'median', label: 'One game', of: (g) => g.medianSeconds, show: (g) => time(g.medianSeconds) },
  { key: 'players', label: 'Players', of: (g) => g.medianPlayers, show: (g) => (g.medianPlayers === null ? '–' : String(g.medianPlayers)) },
  { key: 'last', label: 'Last played', of: (g) => g.lastAt, show: (g) => (g.lastAt ? date(g.lastAt) : '–') },
  { key: 'reports', label: 'Reports', of: (g) => g.openReports, show: (g) => (g.openReports ? count(g.openReports) : '–') },
];

const EMPTY = { started: 0, finished: 0, stopped: 0, crashed: 0, rounds: 0, seconds: 0, medianSeconds: null, medianRounds: null, medianPlayers: null, lastAt: null, languages: {}, sizes: {}, options: {}, perDay: {}, openReports: 0 };

function GamesTable({ games, days }: { games: GameStats[]; days: string[] }) {
  const [sort, setSort] = useState('started');
  const [open, setOpen] = useState('');
  const column = COLUMNS.find((c) => c.key === sort)!;
  // Every game, also those nobody played in this period.
  const all = [...games, ...Object.keys(PHONE_GAMES).filter((id) => !games.some((g) => g.id === id)).map((id): GameStats => ({ id, ...EMPTY }))];
  const rows = all.sort((a, b) => (column.of(b) ?? -1) - (column.of(a) ?? -1) || b.started - a.started);
  const most = Math.max(1, ...rows.map((g) => g.started));
  return (
    <section aria-labelledby="games">
      <h2 id="games">Each game</h2>
      <p className="admin-note">Press a game for its details, or a column title to sort. “One game” and “Players” are medians.</p>
      <div className="admin-scroll">
        <table className="admin-table">
          <thead>
            <tr>
              <th scope="col">Game</th>
              {COLUMNS.map((c) => (
                <th key={c.key} scope="col" aria-sort={c.key === sort ? 'descending' : undefined}>
                  <button onClick={() => setSort(c.key)}>{c.label}{c.key === sort ? ' ↓' : ''}</button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((g) => (
              <Fragment key={g.id}>
                <tr className={open === g.id ? 'open' : ''}>
                  <th scope="row">
                    <button aria-expanded={open === g.id} onClick={() => setOpen(open === g.id ? '' : g.id)}>
                      <span aria-hidden="true">{open === g.id ? '▾' : '▸'}</span> {nameOf(g.id)}
                    </button>
                    <span className="admin-meter" aria-hidden="true"><i style={{ width: `${(g.started / most) * 100}%` }} /></span>
                  </th>
                  {COLUMNS.map((c) => <td key={c.key}>{c.show(g)}</td>)}
                </tr>
                {open === g.id && <tr className="admin-details"><td colSpan={COLUMNS.length + 1}><GameDetails game={g} days={days} /></td></tr>}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function GameDetails({ game: g, days }: { game: GameStats; days: string[] }) {
  const info = PHONE_GAMES[g.id]?.info;
  const unit = ROUND[g.id] ?? 'rounds';
  if (!g.started) return <p className="admin-note">Nobody played it in this period.</p>;
  return (
    <>
      <div className="admin-tiles small">
        <Tile label="Played to the end" value={count(g.finished)} />
        <Tile label="Stopped early" value={count(g.stopped)} />
        <Tile label="Crashed" value={count(g.crashed)} />
        <Tile label={unit[0]!.toUpperCase() + unit.slice(1)} value={count(g.rounds)} note={g.medianRounds === null ? '' : `${g.medianRounds} in a whole game (median)`} />
      </div>
      {g.lastAt !== null && (
        <div className="admin-charts">
          <Chart title="Games a day" wide bars={days.map((day) => ({ key: day, label: shortDay(day), n: g.perDay[day] ?? 0 }))} />
          <Shares title="Players" values={g.sizes} name={(n) => many(Number(n), 'player')} byNumber />
          <Shares title="Language" values={g.languages} name={(id) => LANGUAGES[id] ?? id} />
          {(info?.options ?? []).filter((o) => g.options[o.id]).map((o) => (
            <Shares key={o.id} title={o.label} values={g.options[o.id]!} name={(id) => o.choices.find((c) => c.id === id)?.label ?? id} />
          ))}
        </div>
      )}
    </>
  );
}
