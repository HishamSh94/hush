// Act It Out on the TV: who acts, the timer, a hint (movie, series or song, and how many words),
// then the list of what was acted. The secret itself is never sent to the TV during a turn.
import { Avatar } from '@hush/theme/avatar';
import type { PlayerInfo } from '@hush/shared';
import type { TvScreenProps } from '@hush/sdk';
import { useSoundCue } from '@hush/sdk/sound';
import { useTexts } from '@hush/sdk/language';
import { KIND_ICON, TEXT } from './texts.ts';
import type { ActView, TeamInfo, TitleResult } from './types.ts';
import './actItOut.css';

const RESULT_ICON: Record<TitleResult, string> = { got: '✓', skip: '→', spoke: '✗', open: '⏱' };

function TeamPanels({ teams, players }: { teams: TeamInfo[]; players: PlayerInfo[] }) {
  const t = useTexts(TEXT);
  return (
    <div className="ai-teams">
      {teams.map((team) => (
        <section key={team.id} className={`ai-team sticker tone-${team.id}`}>
          <h2>{t.team[team.id]}</h2>
          <ul>
            {team.members.map((m) => (
              <li key={m.id}>
                <Avatar avatar={players.find((p) => p.id === m.id)?.avatar} size="4.2vh" decorative />
                <bdi>{m.name}</bdi>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** The teams' scores, or everyone's when there are no teams. */
function Scores({ view, players }: { view: { teams: TeamInfo[] | null; team: string | null }; players: PlayerInfo[] }) {
  const t = useTexts(TEXT);
  if (view.teams) {
    return (
      <div className="ai-scores">
        {view.teams.map((team) => (
          <div key={team.id} className={`ai-score sticker tone-${team.id} ${view.team === team.id ? '' : 'resting'}`}>
            <span>{t.team[team.id]}</span>
            <strong>{team.score}</strong>
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="ai-scores small">
      {players.map((p) => (
        <div key={p.id} className="ai-score sticker">
          <Avatar avatar={p.avatar} size="4vh" decorative />
          <bdi>{p.name}</bdi>
          <strong>{p.score}</strong>
        </div>
      ))}
    </div>
  );
}

export function ActItOutTv({ view, secondsLeft, players }: TvScreenProps<ActView | null>) {
  const t = useTexts(TEXT);
  const turn = view?.stage === 'turn' ? view : null;
  useSoundCue('start', turn ? turn.turn : null);
  useSoundCue('ding', turn && turn.got > 0 ? `${turn.turn}-${turn.got}` : null);
  useSoundCue('whoosh', turn && turn.skipped > 0 ? `${turn.turn}-${turn.skipped}` : null);
  useSoundCue('buzz', turn && turn.spoke > 0 ? `${turn.turn}-${turn.spoke}` : null);
  useSoundCue('timeUp', view?.stage === 'recap' ? view.turn : null);
  if (!view) return <main className="ai-tv" />;

  if (view.stage === 'teams') {
    return (
      <main className="ai-tv ai-center">
        <span className="tag ai-tag">{t.name}</span>
        <h1 className="ai-title">{t.choosing}</h1>
        <TeamPanels teams={view.teams} players={players} />
        {!view.ready && <p className="ai-note">{t.need}</p>}
      </main>
    );
  }

  if (view.stage === 'intro') {
    const lines = [...(view.teams ? t.howTeams : t.howAll), ...(view.twists ? [t.howTwist] : [])];
    return (
      <main className="ai-tv ai-center">
        <section className="ai-how sticker">
          <span className="tag ai-tag">{t.name}</span>
          <h1>{t.how}</h1>
          <ol>
            {lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
          <p className="ai-note">{t.length(view.rounds, view.seconds)}</p>
          <p className="ai-note">{t.leaderStarts}</p>
        </section>
      </main>
    );
  }

  const actorAvatar = players.find((p) => p.id === view.actor.id)?.avatar;
  const tone = `tone-${view.team ?? 'lavender'}`;
  const header = (
    <header className="ai-bar">
      <span className="tag ai-counter">{t.turnOf(view.turn, view.total)}</span>
      {view.twist && view.stage !== 'recap' && (
        <span className="ai-twist sticker">
          {t.sillyRule}: <strong>{t.twist[view.twist]}</strong>
        </span>
      )}
      {view.stage === 'turn' && <span className={`ai-timer sticker ${(secondsLeft ?? 99) <= 10 ? 'hurry' : ''}`}>{secondsLeft}</span>}
    </header>
  );

  if (view.stage === 'ready') {
    return (
      <main className="ai-tv">
        {header}
        <section className={`ai-stage sticker ${tone}`}>
          <Avatar avatar={actorAvatar} size="20vh" decorative />
          <bdi className="ai-actor">{view.actor.name}</bdi>
          <span className="ai-line">
            {t.actsNext}
            {view.team && ` · ${t.team[view.team]}`}
          </span>
          <span className="ai-pill">{t.stage}</span>
        </section>
        <Scores view={view} players={players} />
      </main>
    );
  }

  if (view.stage === 'turn') {
    return (
      <main className="ai-tv">
        {header}
        <section className={`ai-stage sticker ${tone}`}>
          <span className="ai-who">
            <Avatar avatar={actorAvatar} size="8vh" decorative />
            <span>
              <bdi>{view.actor.name}</bdi> {view.acting ? t.acting : t.choosingTitle}
            </span>
          </span>
          {view.acting ? (
            <>
              <span className="ai-kind">
                <span aria-hidden="true">{KIND_ICON[view.acting.kind]}</span> {t.kind[view.acting.kind]}
              </span>
              <span className="ai-pills">
                <span className="ai-pill">{t.words(view.acting.words)}</span>
                <span className="ai-pill">{t.points(view.acting.points)}</span>
              </span>
              <span className="ai-line">{t.guessLoud}</span>
            </>
          ) : (
            <span className="ai-kind" aria-hidden="true">
              🎬 📺 🎵
            </span>
          )}
        </section>
        <Scores view={view} players={players} />
        {view.last && (
          // A new key plays the banner again for every right guess.
          <div key={`${view.turn}-${view.got}`} className="ai-banner sticker" role="status">
            {view.last.name ? (
              <>
                <bdi>{view.last.name}</bdi>
                {t.gotBy(view.last.points)}
              </>
            ) : (
              t.gotPoints(view.last.points)
            )}
          </div>
        )}
      </main>
    );
  }

  return (
    <main className="ai-tv">
      {header}
      <h1 className="ai-title">
        <bdi>{view.team ? t.team[view.team] : view.actor.name}</bdi> · <bdi dir="ltr">+{view.gained}</bdi>
      </h1>
      {view.titles.length === 0 ? (
        <p className="ai-note ai-center">{t.nothing}</p>
      ) : (
        <ul className={`ai-list ${view.titles.length > 8 ? 'many' : ''}`}>
          {view.titles.map((x, i) => (
            <li key={i} className={x.result}>
              <span aria-hidden="true">{RESULT_ICON[x.result]}</span>
              <span className="ai-list-text" dir={view.dir}>
                {KIND_ICON[x.kind]} {x.text}
              </span>
              <span className="ai-list-result">
                {x.by ? <bdi>{x.by}</bdi> : t.result[x.result]}
                {x.result === 'got' && <bdi dir="ltr"> +{x.points}</bdi>}
              </span>
            </li>
          ))}
        </ul>
      )}
      <Scores view={view} players={players} />
    </main>
  );
}
