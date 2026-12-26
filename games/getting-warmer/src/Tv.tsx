// Getting Warmer on the TV: a split screen. Each half fills with heat as the team's best word gets closer; every new word
// pops up big, then drops into the team's list. Only transforms and opacity move, so it stays smooth on a slow TV.
import { useEffect, useRef, type CSSProperties } from 'react';
import { Avatar } from '@hush/theme/avatar';
import type { PlayerInfo } from '@hush/shared';
import type { TvScreenProps } from '@hush/sdk';
import { playHeat, useSoundCue } from '@hush/sdk/sound';
import { useTexts } from '@hush/sdk/language';
import { TEXT, clock, num, teamLabel } from './texts.ts';
import { heatOf, type RoundResult, type Side, type TeamInfo, type WarmView } from './types.ts';
import './gettingWarmer.css';

const heatTone = (heat: number) => (heat > 0.65 ? 'coral' : heat > 0.4 ? 'yellow' : 'lavender');

function Confetti() {
  return (
    <div className="gw-confetti" aria-hidden="true">
      {Array.from({ length: 28 }, (_, i) => (
        <i
          key={i}
          className={`gw-bit ${['tone-coral', 'tone-teal', 'tone-lavender', 'gw-white'][i % 4]}`}
          style={{ '--x': `${Math.cos(i * 2.4) * (12 + ((i * 7) % 26))}vw`, '--y': `${Math.sin(i * 2.4) * (12 + ((i * 11) % 30))}vh`, '--d': `${1.5 + (i % 5) * 0.2}s` } as CSSProperties}
        />
      ))}
    </div>
  );
}

function Half({ side, team, known, playing }: { side: Side; team: TeamInfo; known: number; playing: boolean }) {
  const t = useTexts(TEXT);
  const last = side.last;
  const heard = useRef(last?.no ?? 0);
  useEffect(() => {
    if (last && last.no !== heard.current && last.place > 1) playHeat(heatOf(last.place, known));
    heard.current = last?.no ?? 0;
  }, [last, known]);
  useSoundCue('fanfare', side.found ? 1 : null);
  const heat = side.best[0] ? heatOf(side.best[0].place, known) : 0.03;
  // Every row stays the same element while it moves up and down.
  const rows = side.best.map((g, i) => ({ g, i })).sort((a, b) => a.g.no - b.g.no);
  return (
    <section className={`gw-half gw-${side.team}`}>
      <div className="gw-heat" aria-hidden="true">
        <div className="gw-cool" style={{ transform: `translateY(${-heat * 100}%)` }} />
      </div>
      <header className="gw-top">
        <span className={`gw-team sticker tone-${side.team}`}>
          <bdi>{teamLabel(t, team)}</bdi> <small>{team.score}</small>
        </span>
        <span className="gw-count">
          <b key={side.count}>{side.count}</b> {t.guessesWord(side.count)}
        </span>
      </header>
      <ol className="gw-list">
        {rows.map(({ g, i }) => {
          const h = heatOf(g.place, known);
          return (
            <li key={g.no} className="gw-slot" style={{ transform: `translateY(${i * 112}%)` }}>
              <div className={`gw-row sticker ${g.no === last?.no ? 'fresh' : ''}`}>
                <i className={`gw-fill tone-${heatTone(h)}`} style={{ inlineSize: `${h * 100}%` }} />
                <bdi>{g.word}</bdi>
                <span className="gw-place">{num(g.place)}</span>
              </div>
            </li>
          );
        })}
        {rows.length === 0 && playing && <li className="gw-empty">{t.typeAnything}</li>}
      </ol>
      <p className="gw-last">
        {last && (
          <>
            <bdi>{last.by ?? t.hinted}</bdi>: <bdi>{last.word}</bdi> · {num(last.place)}
          </>
        )}
      </p>
      {last && last.place > 1 && (
        <div key={last.no} className={`gw-pop sticker tone-${heatTone(heatOf(last.place, known))}`}>
          <bdi>{last.word}</bdi>
          <span>{num(last.place)}</span>
        </div>
      )}
      {side.found && (
        <div className="gw-won tone-yellow">
          <span>{t.foundIt}</span>
          <bdi className="gw-word">{side.best[0]!.word}</bdi>
          <span>{t.inGuesses(side.count)}</span>
          <Confetti />
        </div>
      )}
    </section>
  );
}

function TeamPanels({ teams, players }: { teams: TeamInfo[]; players: PlayerInfo[] }) {
  const t = useTexts(TEXT);
  return (
    <div className="gw-teams">
      {teams.map((team) => (
        <section key={team.id} className={`gw-panel sticker tone-${team.id}`}>
          <h2>
            <bdi>{teamLabel(t, team)}</bdi>
          </h2>
          <ul>
            {team.members.map((m) => (
              <li key={m.id}>
                <Avatar avatar={players.find((p) => p.id === m.id)?.avatar} size="4.2vh" decorative />
                <bdi>{m.name}</bdi>
                {m.id === team.captain && <span className="gw-captain">★ {t.captain}</span>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Scores({ teams }: { teams: TeamInfo[] }) {
  const t = useTexts(TEXT);
  return (
    <div className="gw-scores">
      {teams.map((team) => (
        <div key={team.id} className={`gw-score sticker tone-${team.id}`}>
          <bdi>{teamLabel(t, team)}</bdi>
          <strong>{team.score}</strong>
        </div>
      ))}
    </div>
  );
}

function ResultCard({ result, team }: { result: RoundResult; team: TeamInfo }) {
  const t = useTexts(TEXT);
  return (
    <section className={`gw-result sticker tone-${result.team}`}>
      <h2>
        <bdi>{teamLabel(t, team)}</bdi>
      </h2>
      <div className="gw-answer">
        <small>{t.theWord}</small>
        <bdi className="gw-word">{result.word}</bdi>
      </div>
      <strong className="gw-how-many">
        {result.found ? t.guesses(result.guesses) : result.guesses ? t.notFound(result.guesses) : t.noGuess}
      </strong>
      <span className="gw-points">
        {t.points(result.points)} {result.first && `· ${t.first}`}
      </span>
      {!result.found && result.best && (
        <p>
          {t.closest} <bdi>{result.best.word}</bdi> · {num(result.best.place)}
        </p>
      )}
      {result.worst && result.worst.place > 1000 && (
        <p>
          {t.furthest} <bdi>{result.worst.word}</bdi> · {num(result.worst.place)} (<bdi>{result.worst.by}</bdi>)
        </p>
      )}
    </section>
  );
}

export function GettingWarmerTv({ view, secondsLeft, players }: TvScreenProps<WarmView | null>) {
  const t = useTexts(TEXT);
  const round = view?.stage === 'round' ? view : null;
  useSoundCue('whoosh', round?.step === 'ready' ? round.round : null);
  useSoundCue('start', round?.step === 'play' ? round.round : null);
  useSoundCue('reveal', view?.stage === 'result' ? view.round : null);
  if (!view) return <main className="gw-tv" />;

  if (view.stage === 'teams') {
    return (
      <main className="gw-tv gw-center">
        <span className="tag gw-tag">{t.name}</span>
        <h1 className="gw-title">{t.choosing}</h1>
        <TeamPanels teams={view.teams} players={players} />
        {!view.ready && <p className="gw-note">{t.need}</p>}
      </main>
    );
  }

  if (view.stage === 'names') {
    return (
      <main className="gw-tv gw-center">
        <section className="gw-how sticker">
          <span className="tag gw-tag">{t.name}</span>
          <h1>{t.how}</h1>
          <ol>
            {t.howLines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
        </section>
        <h2 className="gw-naming">{t.naming}</h2>
        <Scores teams={view.teams} />
        <p className="gw-note">{t.leaderStarts}</p>
      </main>
    );
  }

  if (view.stage === 'result') {
    return (
      <main className="gw-tv gw-center">
        <span className="tag gw-tag">{t.roundOf(view.round, view.rounds)}</span>
        <div className="gw-results">
          {view.results.map((r) => (
            <ResultCard key={r.team} result={r} team={view.teams.find((x) => x.id === r.team)!} />
          ))}
        </div>
        <Scores teams={view.teams} />
      </main>
    );
  }

  if (view.stage === 'final') {
    const winner = view.teams.find((x) => x.id === view.winner);
    return (
      <main className="gw-tv gw-center">
        <h1 className="gw-winner">
          {winner ? (
            <>
              {t.wins} <bdi>{teamLabel(t, winner)}</bdi>
            </>
          ) : (
            t.tie
          )}
        </h1>
        <Scores teams={view.teams} />
        <p className="gw-note">{t.allRounds}</p>
        <div className="gw-teams">
          {view.teams.map((team) => (
            <ul key={team.id} className={`gw-history sticker tone-${team.id}`}>
              {view.history.map((results, i) => {
                const r = results.find((x) => x.team === team.id)!;
                return (
                  <li key={i}>
                    <bdi>{r.word}</bdi>
                    <strong>{r.found ? r.guesses : '✕'}</strong>
                  </li>
                );
              })}
            </ul>
          ))}
        </div>
      </main>
    );
  }

  const left = view.step === 'play' ? secondsLeft : null;
  return (
    <main className="gw-split">
      {view.sides.map((side) => (
        <Half key={`${view.round}-${side.team}`} side={side} team={view.teams.find((x) => x.id === side.team)!} known={view.known} playing={view.step === 'play'} />
      ))}
      <div className="gw-middle">
        {/* One label under the clock: two would cover the words. */}
        <span className={`tag gw-round ${view.lastChance ? 'gw-chance' : ''}`}>{view.lastChance ? t.lastChance : t.roundOf(view.round, view.rounds)}</span>
        {left !== null && left !== undefined && (
          <span className={`gw-clock sticker ${left <= 10 ? 'hurry' : ''}`} dir="ltr">
            {clock(left)}
          </span>
        )}
      </div>
      {view.step === 'ready' && (
        <div className="gw-ready sticker">
          <strong>{t.getReady}</strong>
          {view.round === view.rounds && <span>{t.hardRound}</span>}
        </div>
      )}
    </main>
  );
}
