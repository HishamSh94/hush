// The owner's private dashboard (/admin): statistics of all games together and of each one, and the questions
// players reported. In English only: nobody else sees it. The numbers: apps/edge/src/dashboard.ts.
import { Fragment, useCallback, useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { APP_NAME, type AccountStatus, type DashboardData, type GameStats, type QuestionReport, type ReportReason } from '@hush/shared';
import { accountStatus } from '../account.ts';
import { PHONE_GAMES } from '../games.ts';
import { SignIn } from '../SignIn.tsx';
import { edgeServerUrl } from '../site.ts';
import './admin.css';

const PERIODS = [
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
  { days: 90, label: '90 days' },
  { days: 0, label: 'All time' },
];
const REASONS: Record<ReportReason, string> = {
  answer: 'Wrong answer',
  unclear: 'Not clear',
  spelling: 'Spelling',
  unsuitable: 'Not suitable',
  difficulty: 'Too easy or too hard',
};
/** What one round is, where it is not simply a round. */
const ROUND: Record<string, string> = {
  'quick-quiz': 'questions', 'letter-grab': 'questions', 'line-it-up': 'questions', 'fake-facts': 'questions', 'behind-the-door': 'mysteries',
  'act-it-out': 'turns', 'clue-card': 'turns', jakaroo: 'turns', 'hush-deals': 'turns', 'goal-rush': 'matches', 'float-count': 'rounds', 'getting-warmer': 'rounds', 'quick-fix': 'machines',
};
const LANGUAGES: Record<string, string> = { en: 'English', ar: 'Arabic' };
const PROBLEMS: Record<string, string> = {
  ROOM_NOT_FOUND: 'Wrong room code', GAME_STARTED: 'The game had already started', ROOM_FULL: 'The room was full', NOT_ALLOWED: 'Name not allowed',
  SIGN_IN: 'Not signed in', SERVER_UNREACHABLE: 'No connection',
};
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const nameOf = (id: string) => PHONE_GAMES[id]?.info.name ?? id;
const count = (n: number) => n.toLocaleString('en');
const many = (n: number, word: string) => `${count(n)} ${word}${n === 1 ? '' : 's'}`;
const percent = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : '–');
const time = (seconds: number | null) => {
  if (seconds === null) return '–';
  if (seconds < 90) return `${Math.round(seconds)} s`;
  const minutes = Math.round(seconds / 60);
  return minutes < 120 ? `${minutes} min` : `${(minutes / 60).toFixed(1)} h`;
};
const date = (at: number) => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Amman' });
const shortDay = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0);
const merge = (maps: Record<string, number>[]) => {
  const all: Record<string, number> = {};
  for (const map of maps) for (const [key, n] of Object.entries(map)) all[key] = (all[key] ?? 0) + n;
  return all;
};

const adminUrl = (days?: number) => new URL(`/auth/admin${days === undefined ? '' : `?days=${days}`}`, edgeServerUrl());

type Problem = 'SIGN_IN' | 'NOT_OWNER' | 'FAILED';

async function load(days: number): Promise<DashboardData | Problem> {
  try {
    const response = await fetch(adminUrl(days), { credentials: 'include', signal: AbortSignal.timeout(15_000) });
    if (response.status === 401) return 'SIGN_IN';
    if (response.status === 403) return 'NOT_OWNER';
    return response.ok ? ((await response.json()) as DashboardData) : 'FAILED';
  } catch {
    return 'FAILED';
  }
}

export function Admin() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<DashboardData | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(true);
  const refresh = useCallback(async (period: number) => {
    setBusy(true);
    const answer = await load(period);
    setBusy(false);
    setProblem(typeof answer === 'string' ? answer : null);
    if (typeof answer !== 'string') setData(answer);
  }, []);
  useEffect(() => {
    document.title = `Dashboard · ${APP_NAME}`;
    void refresh(days);
  }, [days, refresh]);

  if (problem === 'SIGN_IN') return <OwnerSignIn onDone={() => void refresh(days)} />;
  if (problem === 'NOT_OWNER') {
    return (
      <main className="screen">
        <h1 className="big">Only for the owner</h1>
        <p className="hint">You are signed in with another account. Sign out in “My account” on the join page, then sign in with the owner's email address.</p>
        <a className="button" href="/join">To the join page</a>
      </main>
    );
  }
  if (!data) {
    return (
      <main className="screen">
        <p className="hint">{problem ? 'The numbers could not be loaded.' : 'Loading…'}</p>
        {problem && <button className="button" onClick={() => void refresh(days)}>Try again</button>}
      </main>
    );
  }
  return (
    <main className="admin">
      <header className="admin-head">
        <h1>{APP_NAME} dashboard</h1>
        <div className="admin-periods" role="group" aria-label="Period">
          {PERIODS.map((p) => (
            <button key={p.days} className={p.days === days ? 'on' : ''} aria-pressed={p.days === days} onClick={() => setDays(p.days)}>
              {p.label}
            </button>
          ))}
        </div>
        <button className="admin-refresh" onClick={() => void refresh(days)} disabled={busy}>
          {busy ? 'Loading…' : 'Refresh'}
        </button>
      </header>
      {problem === 'FAILED' && <p className="alert">The newest numbers could not be loaded. These are from before.</p>}
      <Numbers data={data} />
      <Reports
        reports={data.reports}
        onMarked={(which, status) =>
          setData((d) => d && { ...d, reports: d.reports.map((r) => (r === which ? { ...r, status } : r)), games: d.games.map((g) => (g.id === which.game ? { ...g, openReports: g.openReports + (status === 'done' ? -1 : 1) } : g)) })
        }
      />
    </main>
  );
}

function OwnerSignIn({ onDone }: { onDone: () => void }) {
  const [status, setStatus] = useState<AccountStatus | 'loading' | 'failed'>('loading');
  useEffect(() => {
    accountStatus().then(setStatus, () => setStatus('failed'));
  }, []);
  if (typeof status === 'string') return <main className="screen"><p className="hint">{status === 'loading' ? 'Loading…' : 'The server could not be reached. Reload the page.'}</p></main>;
  return <SignIn roomCode="" back="/admin" ways={status} failure={null} onSignedIn={onDone} />;
}

function Numbers({ data }: { data: DashboardData }) {
  const { games, parties, joins, reconnect, accounts } = data;
  const played = sum(games.map((g) => g.started));
  const detailed = sum(data.hours);
  const seconds = sum(games.map((g) => g.seconds));
  const mostPlayed = games.find((g) => g.started > 0);
  const mostRounds = [...games].sort((a, b) => b.rounds - a.rounds)[0];
  const languages = merge(games.map((g) => g.languages));
  const joinedPart = joins.joined + joins.gaveUp;
  const backPart = reconnect.back + reconnect.lost;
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
    </>
  );
}

/** The days a chart shows, oldest first: the whole period, but not before counting began. */
function daysOf(data: DashboardData): string[] {
  const from = Math.max(data.days ? Date.parse(data.today) - (data.days - 1) * 86_400_000 : 0, Date.parse(new Date(data.detailsSince + 3 * 3_600_000).toISOString().slice(0, 10)));
  const days: string[] = [];
  for (let at = Date.parse(data.today); at >= from && days.length < 90; at -= 86_400_000) days.unshift(new Date(at).toISOString().slice(0, 10));
  return days;
}

function Tile({ label, value, note, text, good = null }: { label: string; value: string; note?: string; text?: boolean; good?: boolean | null }) {
  return (
    <div className="admin-tile">
      <p className="admin-label">{label}</p>
      <p className={`admin-value ${text ? 'text' : ''}`}>{value}</p>
      {note && <p className="admin-sub">{note}</p>}
      {good !== null && <p className={`admin-goal ${good ? 'good' : 'bad'}`}>{good ? '✓ Goal met' : '✗ Below the goal'}</p>}
    </div>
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

/** Bars over time. One colour: the title says what they count. The numbers are also there as a table. */
function Chart({ title, bars, wide, everyLabel }: { title: string; bars: { key: string; label: string; n: number }[]; wide?: boolean; everyLabel?: boolean }) {
  const top = Math.max(1, ...bars.map((b) => b.n));
  const step = everyLabel ? 1 : Math.max(1, Math.ceil(bars.length / 8));
  return (
    <figure className={`admin-chart ${wide ? 'wide' : ''}`}>
      <figcaption>{title}</figcaption>
      {bars.some((b) => b.n > 0) ? (
        <>
          <div className="admin-bars">
            <span className="admin-top">{count(top)}</span>
            {bars.map((b, i) => (
              <div key={b.key} className="admin-bar" tabIndex={0} role="img" aria-label={`${b.label}: ${b.n}`} data-tip={`${b.label}: ${count(b.n)}`} data-side={i > bars.length / 2 ? 'end' : 'start'}>
                <i style={{ height: `${(b.n / top) * 100}%` }} />
                {i % step === 0 && <span className="admin-tick">{b.label}</span>}
              </div>
            ))}
          </div>
          <details>
            <summary>As a table</summary>
            <table className="admin-plain"><tbody>{bars.filter((b) => b.n > 0).map((b) => <tr key={b.key}><th scope="row">{b.label}</th><td>{count(b.n)}</td></tr>)}</tbody></table>
          </details>
        </>
      ) : <Nothing />}
    </figure>
  );
}

const Nothing = (): ReactNode => <p className="admin-note">Nothing in this period yet.</p>;

/** How something is divided: name, bar, number and share. */
function Shares({ title, values, name, byNumber }: { title: string; values: Record<string, number>; name: (key: string) => string; byNumber?: boolean }) {
  const rows = Object.entries(values).sort((a, b) => (byNumber ? Number(a[0]) - Number(b[0]) : b[1] - a[1]));
  const total = sum(rows.map(([, n]) => n));
  const most = Math.max(1, ...rows.map(([, n]) => n));
  return (
    <figure className="admin-chart">
      <figcaption>{title}</figcaption>
      {total ? (
        <ul className="admin-shares">
          {rows.map(([key, n]) => (
            <li key={key} style={{ '--part': `${(n / most) * 100}%` } as CSSProperties}>
              <span dir="auto">{name(key)}</span>
              <i aria-hidden="true" />
              <b>{count(n)}</b>
              <small>{percent(n, total)}</small>
            </li>
          ))}
        </ul>
      ) : <Nothing />}
    </figure>
  );
}

function Reports({ reports, onMarked }: { reports: QuestionReport[]; onMarked: (which: QuestionReport, status: QuestionReport['status']) => void }) {
  const [show, setShow] = useState<QuestionReport['status']>('open');
  const [game, setGame] = useState('');
  const [failed, setFailed] = useState(false);
  const mark = async (r: QuestionReport) => {
    const status = r.status === 'open' ? 'done' : 'open';
    setFailed(false);
    try {
      const response = await fetch(adminUrl(), { method: 'POST', credentials: 'include', body: JSON.stringify({ game: r.game, language: r.language, item: r.item, status }), signal: AbortSignal.timeout(15_000) });
      if (!response.ok) throw new Error();
      onMarked(r, status);
    } catch {
      setFailed(true);
    }
  };
  const some = reports.filter((r) => r.status === show && (!game || r.game === game));
  const inGames = [...new Set(reports.map((r) => r.game))];
  return (
    <section aria-labelledby="reports">
      <h2 id="reports">Reported questions</h2>
      <div className="admin-filters">
        <div className="admin-periods" role="group" aria-label="Which reports">
          {(['open', 'done'] as const).map((s) => (
            <button key={s} className={s === show ? 'on' : ''} aria-pressed={s === show} onClick={() => setShow(s)}>
              {s === 'open' ? 'To check' : 'Done'} ({reports.filter((r) => r.status === s).length})
            </button>
          ))}
        </div>
        {inGames.length > 1 && (
          <select value={game} onChange={(e) => setGame(e.target.value)} aria-label="Game">
            <option value="">All games</option>
            {inGames.map((id) => <option key={id} value={id}>{nameOf(id)}</option>)}
          </select>
        )}
      </div>
      {failed && <p className="alert">That was not saved. Try again.</p>}
      {some.length === 0 && <p className="admin-note">{show === 'open' ? 'Nothing to check.' : 'Nothing here yet.'}</p>}
      <ul className="admin-reports">
        {some.map((r) => (
          <li key={`${r.game} ${r.language} ${r.item}`}>
            <p className="admin-sub">
              <b>{nameOf(r.game)}</b> · {LANGUAGES[r.language] ?? r.language} · <span dir="ltr">{r.item}</span> · {date(r.lastAt)}
            </p>
            <p className="admin-question" dir="auto">{r.text}</p>
            {r.answer && <p>Answer: <b><bdi>{r.answer}</bdi></b></p>}
            <div className="admin-report-foot">
              <span>
                Reported {r.count === 1 ? 'once' : `${r.count} times`}: {Object.entries(r.reasons).map(([reason, n]) => `${REASONS[reason as ReportReason]}${n > 1 ? ` (${n})` : ''}`).join(', ')}
              </span>
              <button onClick={() => void mark(r)}>{r.status === 'open' ? 'Mark as done' : 'Open again'}</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
