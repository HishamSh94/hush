// Clue Card on the phone. First the leader picks the teams (the others wait). Three roles during a turn:
//   clue giver: the secret word, "Got it" and "Skip";
//   the other team: the same word and a "Buzz" button (if the clue giver says it);
//   the clue giver's team: no word, just guess out loud.
import { useEffect, useState } from 'react';
import type { PhoneScreenProps } from '@hush/sdk';
import { visibleLength } from '@hush/shared';
import { TEXT, TeamScores, signed } from './Tv.tsx';
import { useTexts } from '@hush/sdk/language';
import { MIN_TEAM, TEAM_NAME_MAX, type ClueInput, type CluePrivate, type ClueView, type NameProblem, type TeamId, type TeamInfo } from './types.ts';
import './clueCard.css';

const myTeam = (teams: TeamInfo[], id: string) => teams.find((t) => t.members.some((m) => m.id === id));

const nameProblem = (t: (typeof TEXT)['en'], problem: NameProblem) =>
  t.nameProblem[problem].replace('{n}', String(TEAM_NAME_MAX));

/** "with Sara and Omar" */
function withNames(people: { id: string; name: string }[], t: { and: string; comma: string }) {
  return people.map((m, i) => (
    <span key={m.id}>
      {i > 0 && (i === people.length - 1 ? t.and : t.comma)}
      <bdi>{m.name}</bdi>
    </span>
  ));
}

/** A team name box: sends the name when the leader is done typing (Enter, or leaving the box). */
function TeamNameField({ team, problem, onRename }: { team: TeamInfo; problem?: NameProblem; onRename(name: string): void }) {
  const t = useTexts(TEXT);
  const [text, setText] = useState(team.name);
  // The server's name wins when it changes (e.g. a refused name goes back to the old one).
  useEffect(() => setText(team.name), [team.name]);
  const save = () => {
    if (text.trim() !== team.name) onRename(text);
  };
  return (
    <form
      className="cc-name-field"
      onSubmit={(e) => {
        e.preventDefault();
        save();
        (document.activeElement as HTMLElement | null)?.blur();
      }}
    >
      <span className="label">{t.teamName}</span>
      <input
        className={`input cc-name-input ${team.id}`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={save}
        dir="auto"
        maxLength={TEAM_NAME_MAX * 3}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="done"
        aria-label={t.nameFor(team.name)}
      />
      {visibleLength(text.trim()) > TEAM_NAME_MAX && <p className="alert">{nameProblem(t, 'TOO_LONG')}</p>}
      {problem && (
        <p className="alert" role="alert">
          {nameProblem(t, problem)}
        </p>
      )}
    </form>
  );
}

/** The leader's team picker: names, who's in which team, mix, start. */
function TeamSetup({ teams, ready, problem, say }: { teams: TeamInfo[]; ready: boolean; problem?: { team: TeamId; problem: NameProblem }; say(input: ClueInput): void }) {
  const t = useTexts(TEXT);
  const players = teams.flatMap((x) => x.members.map((m) => ({ ...m, team: x })));
  return (
    <div className="cc-phone cc-setup">
      <p className="cc-phone-ask">{t.pickTeams}</p>
      {teams.map((team) => (
        <TeamNameField
          key={team.id}
          team={team}
          problem={problem?.team === team.id ? problem.problem : undefined}
          onRename={(name) => say({ rename: team.id, name })}
        />
      ))}
      <p className="hint cc-center-text">{t.moveHint}</p>
      <ul className="cc-players">
        {players.map((p) => {
          const other = teams.find((x) => x.id !== p.team.id)!;
          return (
            <li key={p.id} className={`cc-player tone-${p.team.id}`}>
              <bdi>{p.name}</bdi>
              <button className="cc-move" onClick={() => say({ move: p.id })} aria-label={t.moveTo(p.name, other.name)}>
                {t.to}
                <bdi>{other.name}</bdi>
              </button>
            </li>
          );
        })}
      </ul>
      <button className="button secondary" onClick={() => say({ shuffle: true })}>
        {t.mix}
      </button>
      <button className="button cc-big-button" disabled={!ready} onClick={() => say({ go: true })}>
        {t.start}
      </button>
      {!ready && <p className="hint cc-center-text">{t.needs(MIN_TEAM)}</p>}
    </div>
  );
}

export function ClueCardPhone({ view, privateView, me, isLeader, send, secondsLeft }: PhoneScreenProps<ClueView | null, CluePrivate | null>) {
  const t = useTexts(TEXT);
  if (!view) return <div className="cc-phone" />;
  const say = (input: ClueInput) => send(input);
  const team = myTeam(view.teams, me.id);

  if (view.stage === 'setup') {
    if (isLeader) {
      const problem = privateView?.role === 'setup' ? { team: privateView.team, problem: privateView.problem } : undefined;
      return <TeamSetup teams={view.teams} ready={view.ready} problem={problem} say={say} />;
    }
    return (
      <div className="cc-phone cc-phone-center">
        <span className="tag cc-game-tag">{t.name}</span>
        {team && (
          <div className={`cc-panel sticker tone-${team.id}`}>
            <span className="cc-panel-small">{t.forNow}</span>
            <bdi className="cc-panel-big">{team.name}</bdi>
          </div>
        )}
        <p className="hint">{t.leaderPicking}</p>
      </div>
    );
  }

  if (view.stage === 'intro') {
    return (
      <div className="cc-phone cc-phone-center">
        <span className="tag cc-game-tag">{t.name}</span>
        {team && (
          <div className={`cc-panel sticker tone-${team.id}`}>
            <span className="cc-panel-small">{t.youreOn}</span>
            <bdi className="cc-panel-big">{team.name}</bdi>
            <span className="cc-panel-small">
              {t.with}
              {withNames(team.members.filter((m) => m.id !== me.id), t)}
            </span>
          </div>
        )}
        <div className="cc-panel sticker tone-lavender">
          <span className="cc-panel-small">{t.how}</span>
          <ol className="cc-tips">
            {t.howToPlay.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
        </div>
        {isLeader ? (
          <button className="button cc-big-button" onClick={() => say({ next: true })}>
            {t.letsPlay}
          </button>
        ) : (
          <p className="hint">{t.waitStart}</p>
        )}
      </div>
    );
  }

  const header = (
    <header className="cc-phone-bar">
      <span className="eyebrow">
        {t.turnOf(view.turn, view.total)}
      </span>
      {view.stage === 'turn' && <span className="cc-phone-timer">{secondsLeft}</span>}
    </header>
  );
  const giving = view.giver.id === me.id;
  const playingTeam = view.teams.find((x) => x.id === view.team)!;

  if (view.stage === 'ready') {
    return (
      <div className="cc-phone cc-phone-center">
        {header}
        {giving ? (
          <>
            <div className={`cc-panel sticker tone-${view.team}`}>
              <span className="cc-panel-big">{t.yourTurn}</span>
              <ul className="cc-tips">
                {t.giverTips.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
            <button className="button cc-big-button" onClick={() => say({ start: true })}>
              {t.startTurn}
            </button>
          </>
        ) : (
          <div className={`cc-panel sticker tone-${view.team}`}>
            <span className="cc-panel-small">
              {t.nextFor}
              <bdi>{playingTeam.name}</bdi>
            </span>
            <bdi className="cc-panel-big">{view.giver.name}</bdi>
            {team?.id === view.team ? (
              <ul className="cc-tips">
                <li>
                  <bdi>{view.giver.name}</bdi>
                  {t.describes}
                </li>
                <li>{t.noPenalty}</li>
              </ul>
            ) : (
              <ul className="cc-tips">
                <li>{t.seeWords}</li>
                <li>
                  {t.tapBuzzBefore}
                  <bdi>{view.giver.name}</bdi>
                  {t.tapBuzzAfter}
                </li>
                <li>{t.quiet}</li>
              </ul>
            )}
          </div>
        )}
      </div>
    );
  }

  if (view.stage === 'turn') {
    const mine = privateView?.turn === view.turn ? privateView : null;
    if (mine?.role === 'giver') {
      return (
        <div className="cc-phone">
          {header}
          {mine.buzzedBy && (
            <p className="alert cc-buzzed" role="alert">
              <bdi>{mine.buzzedBy}</bdi>
              {t.buzzedBy}
            </p>
          )}
          <div className={`cc-card sticker tone-${view.team}`}>
            <span className="cc-panel-small">{t.describe}</span>
            <span className="cc-word-big" dir={mine.dir}>
              {mine.word}
            </span>
          </div>
          <div className="cc-actions">
            <button
              className="button cc-big-button cc-got-button"
              onClick={() => {
                say({ got: mine.card });
                navigator.vibrate?.(20);
              }}
            >
              {t.gotIt}
            </button>
            <button className="button secondary" onClick={() => say({ skip: mine.card })}>
              {t.skip}
            </button>
          </div>
        </div>
      );
    }
    if (mine?.role === 'watch') {
      return (
        <div className="cc-phone">
          {header}
          <div className="cc-card sticker tone-lavender">
            <span className="cc-panel-small">
              <bdi>{view.giver.name}</bdi>
              {t.mustNot}
            </span>
            <span className="cc-word-big" dir={mine.dir}>
              {mine.word}
            </span>
          </div>
          <button
            className="button cc-big-button cc-buzz-button"
            onClick={() => {
              say({ buzz: mine.card });
              navigator.vibrate?.([30, 40, 30]);
            }}
          >
            {t.buzzButton}
          </button>
          <p className="hint cc-center-text">{t.buzzHint}</p>
        </div>
      );
    }
    return (
      <div className="cc-phone cc-phone-center">
        {header}
        <div className={`cc-panel sticker tone-${view.team}`}>
          <span className="cc-panel-big">{t.guessLoud}</span>
          <span className="cc-panel-small">
            <bdi>{view.giver.name}</bdi>
            {t.describing}
          </span>
          <span className="cc-panel-big">
            {t.wordsCount(view.got)}
          </span>
        </div>
      </div>
    );
  }

  // Recap
  const last = view.turn >= view.total;
  return (
    <div className="cc-phone cc-phone-center">
      {header}
      <div className={`cc-panel sticker tone-${view.team}`}>
        <span className="cc-panel-small">
          <bdi>{playingTeam.name}</bdi>
          {t.thisTurn}
        </span>
        <span className="cc-panel-big">{signed(view.gained)}</span>
        <span className="cc-panel-small">{t.lookTv}</span>
      </div>
      <TeamScores teams={view.teams} />
      {isLeader ? (
        <button className="button cc-big-button" onClick={() => say({ next: true })}>
          {last ? t.final : t.nextTurn}
        </button>
      ) : null}
    </div>
  );
}
