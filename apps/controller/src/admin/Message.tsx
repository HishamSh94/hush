// Message: a short line every lobby shows, on the TV and on the phones.
import { useState } from 'react';
import { NOTICE_MAX, visibleLength, type Controls } from '@hush/shared';
import { change } from './api.ts';

export function Message({ controls, onControls }: { controls: Controls; onControls: (controls: Controls) => void }) {
  const now = controls.notice;
  const [ar, setAr] = useState(now?.ar ?? '');
  const [en, setEn] = useState(now?.en ?? '');
  const [state, setState] = useState<'' | 'saving' | 'saved' | 'failed'>('');
  const save = async (next: { ar: string; en: string }) => {
    setState('saving');
    const answer = await change({ set: 'notice', ...next });
    if (typeof answer === 'string') return setState('failed');
    setAr(answer.notice?.ar ?? '');
    setEn(answer.notice?.en ?? '');
    setState('saved');
    onControls(answer);
  };
  const tooLong = [ar, en].some((text) => visibleLength(text.trim()) > NOTICE_MAX);
  const field = (label: string, value: string, set: (text: string) => void, dir: 'rtl' | 'ltr', example: string) => (
    <label className="admin-field">
      <b>{label}</b>
      <textarea rows={2} dir={dir} value={value} placeholder={example} onChange={(e) => { set(e.target.value); setState(''); }} />
      <span className="admin-note">{visibleLength(value.trim())} of {NOTICE_MAX} letters</span>
    </label>
  );
  return (
    <section aria-labelledby="message">
      <h2 id="message">Message to all players</h2>
      <p className="admin-note">Shown in the lobby on every TV and phone until you remove it, for example for a new game or planned work. Each room sees the message in its own language; if you leave one language empty, rooms in that language see nothing.</p>
      <p className="admin-now"><b>{now ? 'Showing now:' : 'No message is showing.'}</b> {now && <><bdi>{now.ar || '(no Arabic)'}</bdi> / <bdi>{now.en || '(no English)'}</bdi></>}</p>
      {field('Arabic', ar, setAr, 'rtl', 'مثال: لعبة جديدة وصلت! جرّبوها الليلة.')}
      {field('English', en, setEn, 'ltr', 'Example: A new game is here! Try it tonight.')}
      <div className="admin-filters">
        <button className="primary" disabled={state === 'saving' || tooLong || !(ar.trim() || en.trim())} onClick={() => void save({ ar, en })}>Show this message</button>
        {now && <button disabled={state === 'saving'} onClick={() => void save({ ar: '', en: '' })}>Remove the message</button>}
      </div>
      <p role="status" className="admin-note">{state === 'saved' ? 'Saved. Open rooms follow within about a minute.' : state === 'failed' ? 'That was not saved. Try again.' : tooLong ? 'That is too long.' : ''}</p>
    </section>
  );
}
