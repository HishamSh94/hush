// Behind the Door on the TV: a closed door, clues appearing next to it, who has locked in, then it swings open.
import type { ReactNode } from 'react';
import type { TvScreenProps } from '@hush/sdk';
import { useTexts } from '@hush/sdk/language';
import { useSoundCue } from '@hush/sdk/sound';
import { Avatar } from '@hush/theme/avatar';
import { TEXT } from './texts.ts';
import type { DoorView, TeamInfo } from './types.ts';
import './behindTheDoor.css';

const isTeam = (key: string): key is 'coral' | 'teal' => key === 'coral' || key === 'teal';

export function BehindTheDoorTv({ view, secondsLeft, players }: TvScreenProps<DoorView | null>) {
  const t = useTexts(TEXT);
  const round = view && 'round' in view ? view.round : null;
  useSoundCue('whoosh', view?.stage === 'secret' ? round : null);
  useSoundCue('start', view?.stage === 'clue' ? `${round}.${view.clues.length}` : null);
  useSoundCue('join', view?.stage === 'clue' && view.marks.length > 0 ? `${round}.${view.marks.length}` : null);
  useSoundCue('reveal', view?.stage === 'reveal' ? round : null);
  if (!view) return <main className="bd-tv" />;

  const label = (key: string) => (isTeam(key) ? t.team[key] : (players.find((p) => p.id === key)?.name ?? ''));
  const face = (key: string) =>
    isTeam(key) ? <span className={`bd-dot tone-${key}`} /> : <Avatar avatar={players.find((p) => p.id === key)?.avatar} size="5vh" decorative />;

  if (view.stage === 'teams') {
    return (
      <main className="bd-tv">
        <h1 className="bd-title">{t.sorting}</h1>
        <Teams teams={view.teams} big />
      </main>
    );
  }

  if (view.stage === 'intro') {
    return (
      <main className="bd-tv bd-center">
        <section className="bd-how sticker">
          <span className="tag bd-tag">
            {t.name} · {t.doors(view.total)}
          </span>
          <h1>{t.how}</h1>
          <ol>
            {[...t.howToPlay(view.clues), ...(view.teams ? [t.teamHow] : [])].map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
          {secondsLeft !== null && <p className="bd-soon">{t.firstIn(secondsLeft)}</p>}
        </section>
      </main>
    );
  }

  const header = (
    <header className="bd-bar">
      <span className="tag bd-tag">{t.door(view.round, view.total)}</span>
      <span className="bd-category sticker">
        <bdi dir={view.dir}>{view.category}</bdi>
      </span>
      {view.teams && <Teams teams={view.teams} />}
      {secondsLeft !== null && view.stage === 'clue' && <span className="bd-timer sticker">{secondsLeft}</span>}
    </header>
  );

  if (view.stage === 'secret') {
    return (
      <main className="bd-tv">
        {header}
        <section className="bd-stage">
          <Door />
          <div className="bd-side">
            <p className="bd-knock">{t.knockKnock}</p>
            <p className="bd-read">{t.readSecret}</p>
            {view.doubles.length > 0 && (
              <ul className="bd-marks">
                {view.doubles.map((key) => (
                  <li key={key} className="bd-mark sticker tone-yellow">
                    {face(key)}
                    <bdi className="name">{label(key)}</bdi>
                    <strong>{t.double} ×2</strong>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </main>
    );
  }

  if (view.stage === 'clue') {
    return (
      <main className="bd-tv">
        {header}
        <section className="bd-stage">
          <Door>
            <span className="bd-worth sticker" key={view.points}>
              <small>{t.now}</small>
              <strong>{view.points}</strong>
            </span>
          </Door>
          <ol className="bd-clues" dir={view.dir}>
            {view.clues.map((clue, i) => (
              <li key={i} className={`bd-clue sticker ${i === view.clues.length - 1 ? 'new' : ''}`}>
                <span className="bd-clue-no">{i + 1}</span>
                <span>{clue}</span>
              </li>
            ))}
          </ol>
        </section>
        <ul className="bd-marks bd-foot">
          {view.marks.map((m) => (
            <li key={m.key} className={`bd-mark sticker ${m.state === 'in' ? 'in' : ''}`}>
              {face(m.key)}
              <bdi className="name">{isTeam(m.key) ? label(m.key) : m.name}</bdi>
              <span>{m.state === 'in' ? `✓ ${t.in}` : t.picking}</span>
              {view.doubles.includes(m.key) && <strong>×2</strong>}
            </li>
          ))}
        </ul>
      </main>
    );
  }

  return (
    <main className="bd-tv">
      {header}
      <section className="bd-stage">
        <Door open />
        <div className="bd-side">
          <p className="bd-read">{t.itWas}</p>
          <p className={`bd-answer ${[...view.answer].length > 14 ? 'long' : ''}`} dir={view.dir}>
            {view.answer}
          </p>
          {!view.rows.some((r) => r.right) && <p className="bd-read">{t.nobody}</p>}
          <ol className={`bd-rows ${view.rows.length > 5 ? 'many' : ''}`}>
            {view.rows.map((r) => (
              <li key={r.key} className={`bd-row sticker ${r.right ? 'right' : ''}`}>
                {face(r.key)}
                <bdi className="name">{isTeam(r.key) ? label(r.key) : r.name}</bdi>
                <span className="bd-guess">
                  {r.right ? t.atClue(r.clue!) : r.guess ? <bdi dir={view.dir}>✗ {r.guess}</bdi> : r.clue ? t.tooSlow : t.noAnswer}
                </span>
                {r.double && <span className="bd-x2">×2</span>}
                <strong dir="ltr">{r.points > 0 ? `+${r.points}` : r.points < 0 ? `−${-r.points}` : '0'}</strong>
              </li>
            ))}
          </ol>
          <p className="bd-soon">{view.last ? t.finalSoon : t.nextSoon}</p>
        </div>
      </section>
    </main>
  );
}

function Door({ open, children }: { open?: boolean; children?: ReactNode }) {
  return (
    <div className={`bd-door ${open ? 'open' : ''}`} aria-hidden={children ? undefined : true}>
      <div className="bd-frame">
        <span className="bd-light">★</span>
        <div className="bd-leaf">
          <i />
          <i />
          <b />
          {!open && <span className="bd-q">?</span>}
        </div>
      </div>
      {children}
    </div>
  );
}

function Teams({ teams, big }: { teams: TeamInfo[]; big?: boolean }) {
  const t = useTexts(TEXT);
  return (
    <ul className={big ? 'bd-teams big' : 'bd-teams'}>
      {teams.map((team) => (
        <li key={team.id} className={`bd-team sticker tone-${team.id}`}>
          <strong>{t.team[team.id]}</strong>
          {big ? (
            team.members.map((m) => (
              <bdi key={m.id} className="name">
                {m.name}
              </bdi>
            ))
          ) : (
            <span>{team.score}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
