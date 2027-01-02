// Reported players: who was reported by others in their room, and why. Who reported is not kept.
import { useState } from 'react';
import type { PlayerReport, PlayerReportReason } from '@hush/shared';
import { markPlayer } from './api.ts';
import { date } from './parts.tsx';

const WHY: Record<PlayerReportReason, string> = { name: 'Offensive name', texts: 'Offensive answers', bullying: 'Bullying or threats', other: 'Something else' };

export function Players({ players, onMarked }: { players: PlayerReport[]; onMarked: (id: number, status: PlayerReport['status']) => void }) {
  const [show, setShow] = useState<PlayerReport['status']>('open');
  const [failed, setFailed] = useState(false);
  const mark = async (r: PlayerReport) => {
    const status = r.status === 'open' ? 'done' : 'open';
    setFailed(false);
    if (await markPlayer(r.id, status)) onMarked(r.id, status);
    else setFailed(true);
  };
  const some = players.filter((r) => r.status === show);
  return (
    <section aria-labelledby="reported-players">
      <h2 id="reported-players">Reported players</h2>
      <div className="admin-filters">
        <div className="admin-periods" role="group" aria-label="Which player reports">
          {(['open', 'done'] as const).map((s) => (
            <button key={s} className={s === show ? 'on' : ''} aria-pressed={s === show} onClick={() => setShow(s)}>
              {s === 'open' ? 'To check' : 'Done'} ({players.filter((r) => r.status === s).length})
            </button>
          ))}
        </div>
      </div>
      {failed && <p className="alert">That was not saved. Try again.</p>}
      {some.length === 0 && <p className="admin-note">{show === 'open' ? 'Nobody was reported.' : 'Nothing here yet.'}</p>}
      <ul className="admin-reports">
        {some.map((r) => {
          const times = players.filter((p) => p.account === r.account).length;
          return (
            <li key={r.id}>
              <p className="admin-sub">{date(r.at)} · <span dir="ltr">{r.email}</span></p>
              <p className="admin-question"><bdi>{r.name}</bdi></p>
              <div className="admin-report-foot">
                <span>{WHY[r.reason]}{times > 1 ? ` · this account was reported ${times} times` : ''}</span>
                <span className="admin-buttons">
                  <button onClick={() => void mark(r)}>{r.status === 'open' ? 'Mark as done' : 'Open again'}</button>
                </span>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="admin-note">Reports are deleted after 90 days, or when the player deletes the account.</p>
    </section>
  );
}
