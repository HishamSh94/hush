// Small pieces every dashboard page uses: names, numbers, tiles and charts.
import type { CSSProperties, ReactNode } from 'react';
import type { DashboardData, ReportReason } from '@hush/shared';
import { PHONE_GAMES } from '../games.ts';

export const REASONS: Record<ReportReason, string> = {
  answer: 'Wrong answer',
  unclear: 'Not clear',
  spelling: 'Spelling',
  unsuitable: 'Not suitable',
  difficulty: 'Too easy or too hard',
};
/** What one round is, where it is not simply a round. */
export const ROUND: Record<string, string> = {
  'quick-quiz': 'questions', 'letter-grab': 'questions', 'line-it-up': 'questions', 'fake-facts': 'questions', 'behind-the-door': 'mysteries',
  'act-it-out': 'turns', 'clue-card': 'turns', jakaroo: 'turns', 'hush-deals': 'turns', 'goal-rush': 'matches', 'float-count': 'rounds', 'getting-warmer': 'rounds', 'quick-fix': 'machines',
};
export const LANGUAGES: Record<string, string> = { en: 'English', ar: 'Arabic' };
export const PROBLEMS: Record<string, string> = {
  ROOM_NOT_FOUND: 'Wrong room code', GAME_STARTED: 'The game had already started', ROOM_FULL: 'The room was full', ROOM_FULL_FREE: 'The room was full (without Pro)', NOT_ALLOWED: 'Name not allowed',
  SIGN_IN: 'Not signed in', BLOCKED: 'Removed and blocked by the leader', SERVER_UNREACHABLE: 'No connection',
};
export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const nameOf = (id: string) => PHONE_GAMES[id]?.info.name ?? id;
export const count = (n: number) => n.toLocaleString('en');
export const many = (n: number, word: string) => `${count(n)} ${word}${n === 1 ? '' : 's'}`;
export const percent = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : '–');
export const time = (seconds: number | null) => {
  if (seconds === null) return '–';
  if (seconds < 90) return `${Math.round(seconds)} s`;
  const minutes = Math.round(seconds / 60);
  return minutes < 120 ? `${minutes} min` : `${(minutes / 60).toFixed(1)} h`;
};
export const date = (at: number) => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Amman' });
export const shortDay = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
export const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0);
export const merge = (maps: Record<string, number>[]) => {
  const all: Record<string, number> = {};
  for (const map of maps) for (const [key, n] of Object.entries(map)) all[key] = (all[key] ?? 0) + n;
  return all;
};


/** The days a chart shows, oldest first: the whole period, but not before counting began. */
export function daysOf(data: DashboardData): string[] {
  const from = Math.max(data.days ? Date.parse(data.today) - (data.days - 1) * 86_400_000 : 0, Date.parse(new Date(data.detailsSince + 3 * 3_600_000).toISOString().slice(0, 10)));
  const days: string[] = [];
  for (let at = Date.parse(data.today); at >= from && days.length < 90; at -= 86_400_000) days.unshift(new Date(at).toISOString().slice(0, 10));
  return days;
}

export function Tile({ label, value, note, text, good = null }: { label: string; value: string; note?: string; text?: boolean; good?: boolean | null }) {
  return (
    <div className="admin-tile">
      <p className="admin-label">{label}</p>
      <p className={`admin-value ${text ? 'text' : ''}`}>{value}</p>
      {note && <p className="admin-sub">{note}</p>}
      {good !== null && <p className={`admin-goal ${good ? 'good' : 'bad'}`}>{good ? '✓ Goal met' : '✗ Below the goal'}</p>}
    </div>
  );
}


/** Bars over time. One colour: the title says what they count. The numbers are also there as a table. */
export function Chart({ title, bars, wide, everyLabel }: { title: string; bars: { key: string; label: string; n: number }[]; wide?: boolean; everyLabel?: boolean }) {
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

export const Nothing = (): ReactNode => <p className="admin-note">Nothing in this period yet.</p>;

/** How something is divided: name, bar, number and share. */
export function Shares({ title, values, name, byNumber }: { title: string; values: Record<string, number>; name: (key: string) => string; byNumber?: boolean }) {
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
