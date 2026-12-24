// Letter Grab on the TV: the board of letters in team colours, the question beside it, and both scores.
import { Avatar } from '@hush/theme/avatar';
import type { PlayerInfo } from '@hush/shared';
import type { TvScreenProps } from '@hush/sdk';
import { useSoundCue } from '@hush/sdk/sound';
import { useTexts } from '@hush/sdk/language';
import { Hint } from './Hint.tsx';
import { face } from './letters.ts';
import { TEXT } from './texts.ts';
import type { Cell, GrabView, TeamInfo } from './types.ts';
import './letterGrab.css';

function Board({ cells, at }: { cells: Cell[]; at: number | null }) {
  return (
    <div className="lg-board">
      {cells.map((c, i) => (
        <div key={i} className={`lg-cell sticker ${c.state} ${c.gold ? 'gold' : ''} ${i === at ? 'now' : ''}`}>
          {face(c.letter)}
        </div>
      ))}
    </div>
  );
}

function Score({ team }: { team: TeamInfo }) {
  const t = useTexts(TEXT);
  return (
    <div className={`lg-score sticker tone-${team.id}`}>
      <span>{t.team[team.id]}</span>
      <strong>{team.score}</strong>
      {team.group > 0 && <small>{t.group(team.group)}</small>}
    </div>
  );
}

const avatarOf = (players: PlayerInfo[], id: string) => players.find((p) => p.id === id)?.avatar;

export function LetterGrabTv({ view, secondsLeft, players }: TvScreenProps<GrabView | null>) {
  const t = useTexts(TEXT);
  const play = view?.stage === 'play' ? view : null;
  const outcome = play?.step === 'result' ? play.outcome : null;
  useSoundCue('start', play?.step === 'ask' ? play.turn : null);
  useSoundCue('bonk', play?.tried.at(-1)?.id ?? null);
  useSoundCue('ding', outcome?.team ? play!.turn : null);
  useSoundCue('timeUp', outcome && !outcome.team ? play!.turn : null);
  useSoundCue('reveal', view?.stage === 'final' ? 1 : null);
  if (!view) return <main className="lg-tv" />;

  if (view.stage === 'teams') {
    return (
      <main className="lg-tv lg-center">
        <span className="tag lg-tag">{t.name}</span>
        <h1 className="lg-title">{t.choosing}</h1>
        <div className="lg-teams">
          {view.teams.map((team) => (
            <section key={team.id} className={`lg-team sticker tone-${team.id}`}>
              <h2>{t.team[team.id]}</h2>
              <ul>
                {team.members.map((m) => (
                  <li key={m.id}>
                    <Avatar avatar={avatarOf(players, m.id)} size="4vh" decorative />
                    <bdi>{m.name}</bdi>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        {!view.ready && <p className="lg-note">{t.need}</p>}
        <section className="lg-how sticker">
          <h2>{t.how}</h2>
          <ol>
            {t.howLines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
        </section>
      </main>
    );
  }

  if (view.stage === 'coin') {
    return (
      <main className="lg-tv lg-center">
        <h1 className="lg-title">{t.coin}</h1>
        <div className="lg-coin" aria-hidden="true">
          <div className={`lg-coin-side sticker tone-${view.starter}`}>★</div>
        </div>
        <p className="lg-coin-result lg-title">
          {t.starts} {t.team[view.starter]}
        </p>
      </main>
    );
  }

  const [coral, teal] = view.teams as [TeamInfo, TeamInfo];
  if (view.stage === 'final') {
    return (
      <main className="lg-tv">
        <h1 className="lg-winner">{view.winner ? `${t.wins} ${t.team[view.winner]}` : t.tie}</h1>
        <div className="lg-final">
          <Board cells={view.cells} at={null} />
          <div className="lg-final-scores">
            <Score team={coral} />
            <Score team={teal} />
          </div>
        </div>
      </main>
    );
  }

  const cell = view.at === null ? null : view.cells[view.at]!;
  return (
    <main className="lg-tv">
      <header className="lg-bar">
        <Score team={coral} />
        {view.step !== 'result' && <span className={`lg-timer sticker ${(secondsLeft ?? 99) <= 5 ? 'hurry' : ''}`}>{secondsLeft}</span>}
        <Score team={teal} />
      </header>
      <div className="lg-main">
        <Board cells={view.cells} at={view.at} />
        {view.step === 'pick' || !cell ? (
          <section className={`lg-side sticker tone-${view.team}`}>
            <span className="lg-note on">{t.picking}</span>
            <Avatar avatar={avatarOf(players, view.picker.id)} size="16vh" decorative />
            <bdi className="lg-big">{view.picker.name}</bdi>
          </section>
        ) : outcome ? (
          <section key={view.turn} className={`lg-side lg-result sticker ${outcome.team ? `tone-${outcome.team}` : 'missed'}`} role="status">
            <span className="lg-question small">{view.question}</span>
            <span className="lg-note on">{t.answerWas}</span>
            <bdi className="lg-answer">{outcome.answer}</bdi>
            {outcome.team ? (
              <>
                <span className="lg-line">
                  <bdi>{outcome.by}</bdi> {t.grabbedBy}
                </span>
                <strong className="lg-points">{t.grabbed(outcome.points)}</strong>
              </>
            ) : (
              <>
                <span className="lg-line">{t.nobody}</span>
                <span className="lg-note on">{outcome.closed ? t.closed : t.stays}</span>
              </>
            )}
          </section>
        ) : (
          <section className="lg-side sticker paper">
            <span className={`lg-letter sticker ${cell.gold ? 'gold' : ''}`}>{face(cell.letter)}</span>
            {cell.gold && <span className="lg-note">{t.gold}</span>}
            <h1 className="lg-question">{view.question}</h1>
            <div className="lg-below">{view.hint && <Hint hint={view.hint} label={t.hint} />}</div>
            <div className="lg-tried">
              {view.tried.map((x) => (
                <span key={x.id} className={`lg-try tone-${x.team}`}>
                  <bdi>{x.name}</bdi> ✗
                </span>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
