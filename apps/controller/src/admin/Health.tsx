// Health: do phones get in, do they stay connected, do games end as they should, and does the server answer?
import { useEffect, useState } from 'react';
import type { DashboardData } from '@hush/shared';
import { edgeServerUrl } from '../site.ts';
import { PROBLEMS, Shares, Tile, count, nameOf, percent, sum } from './parts.tsx';

export function Health({ data }: { data: DashboardData }) {
  const { games, joins, reconnect } = data;
  const joinedPart = joins.joined + joins.gaveUp;
  const backPart = reconnect.back + reconnect.lost;
  const [server, setServer] = useState<number | 'down' | null>(null);
  useEffect(() => {
    const from = performance.now();
    fetch(new URL('/rooms/health', edgeServerUrl()), { cache: 'no-store', signal: AbortSignal.timeout(10_000) }).then(
      (r) => setServer(r.ok ? Math.round(performance.now() - from) : 'down'),
      () => setServer('down'),
    );
  }, [data]);
  const started = sum(games.map((g) => g.started));
  const crashed = sum(games.map((g) => g.crashed));
  const early = games.filter((g) => g.started >= 5).sort((a, b) => b.stopped / b.started - a.stopped / a.started);
  return (
    <>
      <section aria-labelledby="server">
        <h2 id="server">Server and games</h2>
        <div className="admin-tiles">
          <Tile label="Room server" value={server === null ? '…' : server === 'down' ? 'No answer' : 'Working'} note={typeof server === 'number' ? `answered in ${server} ms` : ''} good={server === null ? null : server !== 'down'} text />
          <Tile label="Crashed games" value={count(crashed)} note={`of ${count(started)} started`} good={started ? crashed === 0 : null} />
        </div>
        {crashed > 0 && <div className="admin-charts"><Shares title="Crashes by game" values={Object.fromEntries(games.filter((g) => g.crashed).map((g) => [g.id, g.crashed]))} name={nameOf} /></div>}
      </section>
      <section aria-labelledby="joining">
        <h2 id="joining">Joining and staying connected</h2>
        <div className="admin-tiles">
          <Tile label="Phones that got in" value={percent(joins.joined, joinedPart)} note={`${count(joins.joined)} of ${count(joinedPart)} (goal: above 95%)`} good={joinedPart ? joins.joined / joinedPart > 0.95 : null} />
          {joins.medianSeconds !== null && <Tile label="Time to join" value={`${joins.medianSeconds} s`} note="median (goal: under 20 s)" good={joins.medianSeconds < 20} />}
          <Tile label="Back after losing connection" value={percent(reconnect.back, backPart)} note={`${count(reconnect.back)} of ${count(backPart)} (goal: above 90%)`} good={backPart ? reconnect.back / backPart > 0.9 : null} />
        </div>
        {Object.keys(joins.problems).length > 0 && (
          <div className="admin-charts"><Shares title="Problems while joining" values={joins.problems} name={(id) => PROBLEMS[id] ?? id.replaceAll('_', ' ').toLowerCase()} /></div>
        )}
      </section>
      <section aria-labelledby="early">
        <h2 id="early">Games people stop early</h2>
        <p className="admin-note">A game that is often stopped may be too long or unclear. Only games started at least 5 times.</p>
        {early.length === 0 ? <p className="admin-note">Not enough games in this period yet.</p> : (
          <div className="admin-scroll">
            <table className="admin-table">
              <thead><tr><th scope="col">Game</th><th scope="col">Stopped early</th><th scope="col">Started</th><th scope="col">Share</th></tr></thead>
              <tbody>{early.map((g) => <tr key={g.id}><th scope="row">{nameOf(g.id)}</th><td>{count(g.stopped)}</td><td>{count(g.started)}</td><td>{percent(g.stopped, g.started)}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
