// Line It Up on the TV: the question, six places that open one by one, the wrong answers so far, and both teams.
import { Avatar } from '@hush/theme/avatar';
import type { PlayerInfo } from '@hush/shared';
import type { TvScreenProps } from '@hush/sdk';
import { useSoundCue } from '@hush/sdk/sound';
import { useTexts } from '@hush/sdk/language';
import { TEXT, teamLabel } from './texts.ts';
import { pointsFor, type LineView, type TeamId, type TeamInfo } from './types.ts';
import './lineItUp.css';

/** A clue of symbols only: bigger, and from right to left like the Arabic around it. */
const isEmoji = (clue: string) => !/\p{L}/u.test(clue);

function TeamPanels({ teams, players }: { teams: TeamInfo[]; players: PlayerInfo[] }) {
  const t = useTexts(TEXT);
  return (
    <div className="li-teams">
      {teams.map((team) => (
        <section key={team.id} className={`li-team sticker tone-${team.id}`}>
          <h2>
            <bdi>{teamLabel(t, team)}</bdi>
          </h2>
          <ul>
            {team.members.map((m) => (
              <li key={m.id}>
                <Avatar avatar={players.find((p) => p.id === m.id)?.avatar} size="4.2vh" decorative />
                <bdi>{m.name}</bdi>
                {m.id === team.captain && <span className="li-captain">★ {t.captain}</span>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Scores({ teams, active }: { teams: TeamInfo[]; active: TeamId | null }) {
  const t = useTexts(TEXT);
  return (
    <div className="li-scores">
      {teams.map((team) => (
        <div key={team.id} className={`li-score sticker tone-${team.id} ${active && active !== team.id ? 'resting' : ''}`}>
          <bdi>{teamLabel(t, team)}</bdi>
          <strong>{team.score}</strong>
        </div>
      ))}
    </div>
  );
}

export function LineItUpTv({ view, secondsLeft, players }: TvScreenProps<LineView | null>) {
  const t = useTexts(TEXT);
  const round = view?.stage === 'round' ? view : null;
  const result = round?.step === 'result' ? round.outcome : null;
  useSoundCue('whoosh', round?.step === 'question' ? round.round : null);
  useSoundCue('start', round?.step === 'turn' ? round.turn : null);
  useSoundCue('ding', result?.kind === 'right' ? round!.turn : null);
  useSoundCue('bonk', result?.kind === 'wrong' || result?.kind === 'near' ? round!.turn : null);
  useSoundCue('timeUp', result?.kind === 'none' ? round!.turn : null);
  useSoundCue('reveal', round?.step === 'board' ? round.round : null);
  if (!view) return <main className="li-tv" />;

  if (view.stage === 'teams') {
    return (
      <main className="li-tv li-center">
        <span className="tag li-tag">{t.name}</span>
        <h1 className="li-title">{t.choosing}</h1>
        <TeamPanels teams={view.teams} players={players} />
        {!view.ready && <p className="li-note">{t.need}</p>}
      </main>
    );
  }

  if (view.stage === 'names') {
    return (
      <main className="li-tv li-center">
        <section className="li-how sticker">
          <span className="tag li-tag">{t.name}</span>
          <h1>{t.how}</h1>
          <ol>
            {t.howLines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
        </section>
        <h2 className="li-naming">{t.naming}</h2>
        <Scores teams={view.teams} active={null} />
        <p className="li-note">{t.leaderStarts}</p>
      </main>
    );
  }

  if (view.stage === 'coin') {
    const starter = view.teams.find((x) => x.id === view.starter)!;
    return (
      <main className="li-tv li-center">
        <h1 className="li-title">{t.coin}</h1>
        <div className="li-coin" aria-hidden="true">
          <div className={`li-coin-side sticker tone-${view.starter}`}>★</div>
        </div>
        <p className="li-coin-result li-title">
          {t.starts} <bdi>{teamLabel(t, starter)}</bdi>
        </p>
      </main>
    );
  }

  if (view.stage === 'final') {
    const winner = view.teams.find((x) => x.id === view.winner);
    return (
      <main className="li-tv li-center">
        <h1 className="li-winner">{winner ? <>{t.wins} <bdi>{teamLabel(t, winner)}</bdi></> : t.tie}</h1>
        <Scores teams={view.teams} active={null} />
      </main>
    );
  }

  const playing = view.teams.find((x) => x.id === view.team)!;
  const timed = view.step === 'turn' || view.step === 'extra';
  return (
    <main className="li-tv">
      <header className="li-bar">
        <span className="tag li-counter">{t.roundOf(view.round, view.rounds)}</span>
        {view.step === 'board' ? (
          <span className="li-now">{t.roundOver}</span>
        ) : (
          <span className={`li-now sticker tone-${view.team}`}>
            {view.step === 'extra' ? t.extra : view.step === 'question' ? t.getReady : t.turnOf} <bdi>{teamLabel(t, playing)}</bdi>
          </span>
        )}
        {timed && <span className={`li-timer sticker ${(secondsLeft ?? 99) <= 10 ? 'hurry' : ''}`}>{secondsLeft}</span>}
      </header>
      <div className="li-ask">
        <h1>{view.question}</h1>
        {view.year && <span className="li-note">{t.year(view.year)}</span>}
      </div>
      <ol className="li-board">
        {view.places.map((p) => (
          <li key={p.place} className={`li-place sticker ${p.text === null ? 'closed' : p.by ? `tone-${p.by}` : 'missed'}`}>
            <span className="li-number">{p.place}</span>
            {p.picture && <img className="li-picture" src={`data:image/svg+xml,${encodeURIComponent(p.picture)}`} alt="" />}
            <span className="li-words">
              {(p.text !== null || !p.clue) && <bdi className="li-answer">{p.text ?? '? ? ?'}</bdi>}
              {p.clue && <bdi dir={isEmoji(p.clue) ? 'rtl' : undefined} className={`li-clue${p.text === null ? '' : ' small'}${isEmoji(p.clue) ? ' emoji' : ''}`}>{p.clue}</bdi>}
            </span>
            <span className="li-points">{pointsFor(p.place)}</span>
          </li>
        ))}
      </ol>
      <div className="li-misses">
        {view.misses.length > 0 && <span>{t.wrongSoFar}</span>}
        {view.misses.slice(-6).map((m) => (
          <span key={m.text} className="li-miss">
            {m.near && <strong>{m.near}.</strong>} <bdi>{m.text}</bdi>
          </span>
        ))}
      </div>
      <Scores teams={view.teams} active={view.step === 'board' ? null : view.team} />
      {result && (
        <div key={view.turn} className={`li-banner sticker ${result.kind}`} role="status">
          {result.kind !== 'none' && <bdi>{result.text}</bdi>}
          <span>{result.kind === 'right' ? t.right(pointsFor(result.place)) : result.kind === 'near' ? t.near(result.place) : t[result.kind]}</span>
        </div>
      )}
    </main>
  );
}
