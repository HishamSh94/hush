// Pro: give Hush Pro to a player for a while, choose the free games of the week, and switch the free limits on.
import { useEffect, useState, type FormEvent } from 'react';
import { ALWAYS_FREE, FIND_MIN, FREE_PLAYERS, MAX_PLAYERS, gamesOfWeek, weekOf, weekStart, weeklyChoices, type ControlChange, type Controls, type ProAccount, type ProPeriod, type ProRequest } from '@hush/shared';
import { PHONE_GAMES } from '../games.ts';
import { tvUrl } from '../site.ts';
import { askPro, change } from './api.ts';
import { date, nameOf } from './parts.tsx';

const DAY = 86_400_000;
const GAMES = Object.values(PHONE_GAMES).map((g) => g.info);
const PERIODS: { id: ProPeriod; label: string }[] = [
  { id: 'day', label: '1 day' },
  { id: 'week', label: '1 week' },
  { id: 'month', label: '1 month' },
  { id: 'year', label: '1 year' },
];
/** The end of a day in Jordan. */
const endOf = (day: string) => Date.parse(`${day}T23:59:59+03:00`);
const dayOf = (at: number) => new Date(at + 3 * 3_600_000).toISOString().slice(0, 10);

export function ProPage({ controls, onControls }: { controls: Controls; onControls: (controls: Controls) => void }) {
  return (
    <>
      <Give />
      <Weekly controls={controls} onControls={onControls} />
      <Limits controls={controls} onControls={onControls} />
    </>
  );
}

const PROBLEM: Record<string, string> = {
  NOT_SET_UP: 'There are no accounts on this server.',
  NO_ACCOUNT: 'That account no longer exists.',
  FAILED: 'That did not work. Try again.',
};

function Give() {
  const [email, setEmail] = useState('');
  const [searched, setSearched] = useState('');
  const [found, setFound] = useState<ProAccount[] | null>(null);
  const [given, setGiven] = useState<ProAccount[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [done, setDone] = useState('');

  const ask = async (what: ProRequest) => {
    setBusy(true);
    setProblem('');
    setDone('');
    const answer = await askPro(what);
    setBusy(false);
    if (typeof answer === 'string') {
      setProblem(PROBLEM[answer]!);
      return null;
    }
    setGiven(answer.given);
    return answer;
  };
  useEffect(() => void ask({ pro: 'list' }), []);

  const search = async (event: FormEvent) => {
    event.preventDefault();
    const letters = email.trim();
    if (letters.length < FIND_MIN || busy) return;
    const answer = await ask({ pro: 'find', email: letters });
    if (!answer) return;
    setSearched(letters);
    setFound(answer.found ?? []);
  };
  const apply = async (account: ProAccount, what: ProRequest) => {
    const answer = await ask(what);
    if (!answer) return;
    const now = answer.given.find((g) => g.id === account.id);
    setFound((all) => all && all.map((a) => (a.id === account.id ? (now ?? { ...a, until: null, givenAt: null }) : a)));
    setDone(now?.until ? `${account.email} has Pro until ${date(now.until)}.` : `${account.email} no longer has Pro.`);
  };

  const card = (account: ProAccount) => <Account key={account.id} account={account} busy={busy} onAsk={(what) => void apply(account, what)} />;
  const active = (given ?? []).filter((g) => g.until! > Date.now());
  const ended = (given ?? []).filter((g) => g.until! <= Date.now());
  return (
    <>
      <section aria-labelledby="pro-give">
        <h2 id="pro-give">Give Hush Pro</h2>
        <p className="admin-note">
          Search for somebody who already has an account, made with Google or by email. Their Pro works from the next time they join a room, or when they reload the page during a party. Nothing is charged.
        </p>
        <form className="admin-filters" onSubmit={(e) => void search(e)}>
          <input type="search" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email address, or a part of it" aria-label="Email address" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="search" />
          <button className="primary" type="submit" disabled={busy || email.trim().length < FIND_MIN}>Search</button>
        </form>
        {problem && <p className="alert" role="alert">{problem}</p>}
        <p role="status" className="admin-now">{done}</p>
        {found && (found.length > 0 ? <ul className="admin-list admin-pro">{found.map(card)}</ul> : <p className="admin-note">No account has “{searched}” in its email address. They have to sign in once on the join page first.</p>)}
      </section>
      <section aria-labelledby="pro-given">
        <h2 id="pro-given">Pro you have given{active.length > 0 ? ` (${active.length})` : ''}</h2>
        {active.length > 0 ? <ul className="admin-list admin-pro">{active.map(card)}</ul> : <p className="admin-note">{given ? 'Nobody has Pro from you now.' : problem ? '' : 'Loading…'}</p>}
        {ended.length > 0 && (
          <details className="admin-more">
            <summary>Ended in the last 90 days ({ended.length})</summary>
            <ul className="admin-list admin-pro">{ended.map(card)}</ul>
          </details>
        )}
      </section>
    </>
  );
}

function Account({ account: a, busy, onAsk }: { account: ProAccount; busy: boolean; onAsk: (what: ProRequest) => void }) {
  const [day, setDay] = useState('');
  const [removing, setRemoving] = useState(false);
  const now = Date.now();
  const active = a.until !== null && a.until > now;
  return (
    <li>
      <span>
        <b dir="ltr" className="admin-email">{a.email}</b>
        <span className="admin-sub">
          <bdi>{a.name ?? 'No name yet'}</bdi> · signs in with {[a.google && 'Google', a.password && 'email'].filter(Boolean).join(' and ') || 'Google'} · joined {date(a.createdAt)}
        </span>
        <span className={`admin-pro-state ${active ? 'on' : ''}`}>
          {active ? `Pro until ${date(a.until!)}` : a.until ? `Pro ended ${date(a.until)}` : 'No Pro'}
          {a.givenAt && active ? <small> · given {date(a.givenAt)}</small> : null}
        </span>
      </span>
      <div className="admin-buttons">
        {PERIODS.map((p) => (
          <button key={p.id} disabled={busy} onClick={() => onAsk({ pro: 'give', id: a.id, period: p.id })} aria-label={`Give ${a.email} ${active ? 'another ' : ''}${p.label}`}>
            {active ? '+' : ''}{p.label}
          </button>
        ))}
        <label className="admin-until">
          <span>or until</span>
          <input type="date" value={day} min={dayOf(now)} max={dayOf(now + 9 * 365 * DAY)} onChange={(e) => setDay(e.target.value)} />
        </label>
        {day && (
          <button className="primary" disabled={busy || !(endOf(day) > now)} onClick={() => { onAsk({ pro: 'give', id: a.id, until: endOf(day) }); setDay(''); }}>
            {active ? 'Change the end' : 'Give Pro'}
          </button>
        )}
        {active && !removing && <button disabled={busy} onClick={() => setRemoving(true)}>Take back</button>}
        {active && removing && (
          <>
            <button className="primary" disabled={busy} onClick={() => { setRemoving(false); onAsk({ pro: 'remove', id: a.id }); }}>Yes, take Pro back</button>
            <button onClick={() => setRemoving(false)}>Cancel</button>
          </>
        )}
      </div>
    </li>
  );
}

/** Saves one change; says when it did not work. */
function useChange(onControls: (controls: Controls) => void) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const apply = async (what: ControlChange) => {
    setBusy(true);
    const answer = await change(what);
    setBusy(false);
    setFailed(typeof answer === 'string');
    if (typeof answer !== 'string') onControls(answer);
  };
  return { busy, apply, alert: failed && <p className="alert" role="alert">That was not saved. Try again.</p> };
}

function Weekly({ controls, onControls }: { controls: Controls; onControls: (controls: Controls) => void }) {
  const { busy, apply, alert } = useChange(onControls);
  const first = weekOf(Date.now());
  const choices = weeklyChoices(GAMES).filter((id) => !controls.off.games.includes(id)).sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  return (
    <section aria-labelledby="pro-week">
      <h2 id="pro-week">Free games of the week</h2>
      <p className="admin-note">{nameOf(ALWAYS_FREE)} is always free, plus these two. They change every Sunday. If you choose nothing, the next two games in the row are taken, so every game gets its turn.</p>
      {alert}
      <ul className="admin-list">
        {[0, 1, 2, 3].map((ahead) => {
          const week = first + ahead;
          const games = gamesOfWeek(controls, GAMES, week);
          const mine = controls.weekly[week] !== undefined;
          const title = ahead === 0 ? 'This week' : ahead === 1 ? 'Next week' : `In ${ahead} weeks`;
          return (
            <li key={week}>
              <span>
                <b>{title}</b>
                <span className="admin-sub">{date(weekStart(week))} to {date(weekStart(week + 1) - DAY)} · {mine ? 'your choice' : 'automatic'}</span>
              </span>
              <div className="admin-buttons">
                {games.map((game, i) => (
                  <select key={i} value={game} disabled={busy} aria-label={`${title}, game ${i + 1}`} onChange={(e) => void apply({ set: 'weekly', week, games: games.map((g, n) => (n === i ? e.target.value : g)) })}>
                    {choices.filter((id) => id === game || !games.includes(id)).map((id) => <option key={id} value={id}>{nameOf(id)}</option>)}
                  </select>
                ))}
                {mine && <button disabled={busy} onClick={() => void apply({ set: 'weekly', week, games: [] })}>Automatic</button>}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Limits({ controls, onControls }: { controls: Controls; onControls: (controls: Controls) => void }) {
  const { busy, apply, alert } = useChange(onControls);
  const [sure, setSure] = useState(false);
  const on = controls.limits;
  return (
    <section aria-labelledby="pro-limits">
      <h2 id="pro-limits">Limits for parties without Pro</h2>
      <p className="admin-now"><b>{on ? 'The limits are ON for everybody.' : 'The limits are OFF.'}</b> {on ? `Parties without Pro get ${nameOf(ALWAYS_FREE)}, the two games of the week and ${FREE_PLAYERS} players.` : `Everybody can play every game, with up to ${MAX_PLAYERS} players.`}</p>
      {alert}
      <div className="admin-filters">
        <a className="admin-link" href={`${tvUrl()}?free=try`} target="_blank" rel="noreferrer">Open a test room with the limits</a>
        {on ? (
          <button disabled={busy} onClick={() => void apply({ set: 'limits', on: false })}>Switch the limits off</button>
        ) : sure ? (
          <>
            <button className="primary" disabled={busy} onClick={() => { setSure(false); void apply({ set: 'limits', on: true }); }}>Yes, switch them on for everybody</button>
            <button onClick={() => setSure(false)}>Cancel</button>
          </>
        ) : (
          <button disabled={busy} onClick={() => setSure(true)}>Switch the limits on…</button>
        )}
      </div>
      <p className="admin-note">{sure ? 'Nobody can buy Pro yet, so players would be stuck with the free games.' : 'The test room is only for you and whoever joins it. Give Pro to one of your accounts and join with it to see the difference.'}</p>
    </section>
  );
}
