// Reported questions: what players said is wrong.
import { useState } from 'react';
import type { QuestionReport, ReportReason } from '@hush/shared';
import { markReport } from './api.ts';
import { LANGUAGES, REASONS, date, nameOf } from './parts.tsx';

/** The list as plain text, to send to whoever fixes the questions. */
const asText = (reports: QuestionReport[]) =>
  reports.map((r) => `${nameOf(r.game)} (${LANGUAGES[r.language] ?? r.language}) ${r.item}\n${r.text}\nAnswer: ${r.answer || '-'}\nReported ${r.count}x: ${Object.entries(r.reasons).map(([reason, n]) => `${REASONS[reason as ReportReason]} (${n})`).join(', ')}`).join('\n\n');

export function Reports({ reports, onMarked, onFind }: { onFind: (report: QuestionReport) => void; reports: QuestionReport[]; onMarked: (which: QuestionReport, status: QuestionReport['status']) => void }) {
  const [show, setShow] = useState<QuestionReport['status']>('open');
  const [game, setGame] = useState('');
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState('');
  const mark = async (r: QuestionReport) => {
    const status = r.status === 'open' ? 'done' : 'open';
    setFailed(false);
    if (await markReport(r, status)) onMarked(r, status);
    else setFailed(true);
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
        {some.length > 0 && (
          <button onClick={() => navigator.clipboard.writeText(asText(some)).then(() => setCopied('Copied. Paste it where you need it.'), () => setCopied('Copying did not work in this browser.'))}>Copy this list</button>
        )}
      </div>
      <p role="status" className="admin-note">{copied}</p>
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
              <span className="admin-buttons">
              <button onClick={() => onFind(r)}>Find in Questions</button>
              <button onClick={() => void mark(r)}>{r.status === 'open' ? 'Mark as done' : 'Open again'}</button>
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
