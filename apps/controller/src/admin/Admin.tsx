// The owner's private dashboard (/admin), one page per tab; the tab is in the address (/admin#games), so Back and
// Reload work. In English only: nobody else sees it. The server's side: apps/edge/src/worker.ts and dashboard.ts.
import { useCallback, useEffect, useState } from 'react';
import { APP_NAME, type AccountStatus, type Controls, type DashboardData } from '@hush/shared';
import { accountStatus } from '../account.ts';
import { SignIn } from '../SignIn.tsx';
import { load, type Problem } from './api.ts';
import { GamesPage } from './GamesPage.tsx';
import { Health } from './Health.tsx';
import { Home } from './Home.tsx';
import { Message } from './Message.tsx';
import { ProPage } from './ProPage.tsx';
import { Questions, type Find } from './Questions.tsx';
import { Players } from './Players.tsx';
import { Reports } from './Reports.tsx';
import { Statistics } from './Statistics.tsx';
import './admin.css';

const PAGES = [
  { id: 'home', label: 'Home' },
  { id: 'statistics', label: 'Statistics' },
  { id: 'reports', label: 'Reports' },
  { id: 'pro', label: 'Pro' },
  { id: 'games', label: 'Games on/off' },
  { id: 'questions', label: 'Questions' },
  { id: 'message', label: 'Message' },
  { id: 'health', label: 'Health' },
] as const;
export type Page = (typeof PAGES)[number]['id'];
const pageNow = (): Page => PAGES.find((p) => `#${p.id}` === location.hash)?.id ?? 'home';

const PERIODS = [
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
  { days: 90, label: '90 days' },
  { days: 0, label: 'All time' },
];

export function Admin() {
  const [page, setPage] = useState(pageNow);
  const [period, setPeriod] = useState(30);
  const [data, setData] = useState<DashboardData | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(true);
  const [find, setFind] = useState<Find | null>(null);
  const withPeriod = page === 'statistics' || page === 'health';
  const days = withPeriod ? period : 30;

  const refresh = useCallback(async (asked: number) => {
    setBusy(true);
    const answer = await load(asked);
    setBusy(false);
    setProblem(typeof answer === 'string' ? answer : null);
    if (typeof answer !== 'string') setData(answer);
  }, []);
  useEffect(() => void refresh(days), [days, refresh]);
  useEffect(() => {
    const moved = () => setPage(pageNow());
    addEventListener('hashchange', moved);
    return () => removeEventListener('hashchange', moved);
  }, []);
  useEffect(() => {
    document.title = `${PAGES.find((p) => p.id === page)!.label} · ${APP_NAME} dashboard`;
    scrollTo(0, 0);
  }, [page]);
  // "Right now" stays right while Home is open.
  useEffect(() => {
    if (page !== 'home') return;
    const timer = setInterval(() => document.visibilityState === 'visible' && void refresh(30), 60_000);
    return () => clearInterval(timer);
  }, [page, refresh]);

  const go = (to: Page) => {
    location.hash = to;
  };
  const onControls = (controls: Controls) => setData((d) => d && { ...d, controls });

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
  const open = [...data.reports, ...data.players].filter((r) => r.status === 'open').length;
  return (
    <div className="admin">
      <header className="admin-head">
        <h1>{APP_NAME} dashboard</h1>
        {withPeriod && (
          <div className="admin-periods" role="group" aria-label="Period">
            {PERIODS.map((p) => (
              <button key={p.days} className={p.days === period ? 'on' : ''} aria-pressed={p.days === period} onClick={() => setPeriod(p.days)}>
                {p.label}
              </button>
            ))}
          </div>
        )}
        <button className="admin-refresh" onClick={() => void refresh(days)} disabled={busy}>
          {busy ? 'Loading…' : 'Refresh'}
        </button>
      </header>
      <nav className="admin-tabs" aria-label="Dashboard pages">
        {PAGES.map((p) => (
          <a key={p.id} href={`#${p.id}`} aria-current={p.id === page ? 'page' : undefined} onClick={() => setFind(null)}>
            {p.label}
            {p.id === 'reports' && open > 0 && <b className="admin-badge" aria-label={`${open} to check`}>{open}</b>}
          </a>
        ))}
      </nav>
      <main>
        {problem === 'FAILED' && <p className="alert">The newest numbers could not be loaded. These are from before.</p>}
        {page === 'home' && <Home data={data} go={go} />}
        {page === 'statistics' && <Statistics data={data} />}
        {page === 'reports' && (
          <>
          <Players players={data.players} onMarked={(id, status) => setData((d) => d && { ...d, players: d.players.map((r) => (r.id === id ? { ...r, status } : r)) })} />
          <Reports
            reports={data.reports}
            onFind={(r) => {
              // Getting Warmer reports a pair of words: look for the first.
              setFind({ game: r.game, language: r.language, text: r.game === 'getting-warmer' ? r.text.split(' / ')[0]! : r.item });
              go('questions');
            }}
            onMarked={(which, status) =>
              setData((d) => d && { ...d, reports: d.reports.map((r) => (r === which ? { ...r, status } : r)), games: d.games.map((g) => (g.id === which.game ? { ...g, openReports: g.openReports + (status === 'done' ? -1 : 1) } : g)) })
            }
          />
          </>
        )}
        {page === 'pro' && <ProPage controls={data.controls} onControls={onControls} />}
        {page === 'games' && <GamesPage controls={data.controls} onControls={onControls} />}
        {page === 'questions' && <Questions data={data} find={find} />}
        {page === 'message' && <Message controls={data.controls} onControls={onControls} />}
        {page === 'health' && <Health data={data} />}
      </main>
    </div>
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
