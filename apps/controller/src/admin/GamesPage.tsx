// Games: switch a game, or one of its categories, on or off for every room.
import { useState } from 'react';
import { categoriesOff, gameIsOff, type ControlChange, type Controls } from '@hush/shared';
import { categoriesOf } from '@hush/sdk/game';
import { PHONE_GAMES } from '../games.ts';
import { change } from './api.ts';

export function Switch({ on, label, busy, onChange }: { on: boolean; label: string; busy?: boolean; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className={`admin-switch ${on ? 'on' : ''}`} disabled={busy} onClick={() => onChange(!on)}>
      <i aria-hidden="true" />
      <span>{on ? 'On' : 'Off'}</span>
    </button>
  );
}

export function GamesPage({ controls, onControls }: { controls: Controls; onControls: (controls: Controls) => void }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const apply = async (what: ControlChange) => {
    setBusy(true);
    setProblem('');
    const answer = await change(what);
    setBusy(false);
    if (answer === 'LAST_ONE') setProblem(what.set === 'category' ? 'One category must stay on. To close the whole game, switch the game off.' : 'One game must stay on.');
    else if (answer === 'FAILED') setProblem('That was not saved. Try again.');
    else onControls(answer);
  };
  return (
    <section aria-labelledby="games-page">
      <h2 id="games-page">Games and categories</h2>
      <p className="admin-note">
        A game that is off disappears from the TV and from the game list on phones. A category that is off is also left out of “Mix”. New rooms follow at once, open rooms within about a minute, and a game already being played is finished normally.
      </p>
      {problem && <p className="alert" role="alert">{problem}</p>}
      <ul className="admin-games">
        {Object.values(PHONE_GAMES).map(({ info, Art }) => {
          const on = !gameIsOff(controls.off, info.id);
          const off = categoriesOff(controls.off, info.id);
          const categories = categoriesOf(info);
          return (
            <li key={info.id} className={on ? '' : 'off'}>
              <div className="admin-game-head">
                <span className="admin-game-art" aria-hidden="true"><Art /></span>
                <span className="admin-game-name">
                  <b>{info.name}</b>
                  {info.ar && <span dir="rtl" lang="ar">{info.ar.name}</span>}
                </span>
                <Switch on={on} label={info.name} busy={busy} onChange={(next) => void apply({ set: 'game', game: info.id, on: next })} />
              </div>
              {categories.length > 0 && (
                <details>
                  <summary>Categories: {categories.length - off.length} of {categories.length} on</summary>
                  <ul className="admin-categories">
                    {categories.map((c) => (
                      <li key={c.id}>
                        <span>{c.label} <small dir="rtl" lang="ar">{c.byLanguage?.ar?.label}</small></span>
                        <Switch on={!off.includes(c.id)} label={`${info.name}: ${c.label}`} busy={busy} onChange={(next) => void apply({ set: 'category', game: info.id, category: c.id, on: next })} />
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
