// Clue Card on the phone. First the leader picks the teams (the others wait). Three roles during a turn:
//   clue giver: the secret word, "Got it" and "Skip";
//   the other team: the same word and a "Buzz" button (if the clue giver says it);
//   the clue giver's team: no word, just guess out loud.
import { useEffect, useState } from 'react';
import type { PhoneScreenProps } from '@hush/sdk';
import { visibleLength } from '@hush/shared';
import { HOW_TO_PLAY, TeamScores, signed } from './Tv.tsx';
import { MIN_TEAM, TEAM_NAME_MAX, type ClueInput, type CluePrivate, type ClueView, type NameProblem, type TeamId, type TeamInfo } from './types.ts';
import './clueCard.css';

const myTeam = (teams: TeamInfo[], id: string) => teams.find((t) => t.members.some((m) => m.id === id));

const NAME_PROBLEM: Record<NameProblem, string> = {
  EMPTY: 'Type a name for the team.',
  TOO_LONG: `Too long: up to ${TEAM_NAME_MAX} characters.`,
  NOT_ALLOWED: "Let's keep it friendly. Try another name.",
  SAME: 'The other team already has that name.',
};

/** "with Sara and Omar" */
function withNames(people: { id: string; name: string }[]) {
  return people.map((m, i) => (
    <span key={m.id}>
      {i > 0 && (i === people.length - 1 ? ' and ' : ', ')}
      <bdi>{m.name}</bdi>
    </span>
  ));
}

/** A team name box: sends the name when the leader is done typing (Enter, or leaving the box). */
function TeamNameField({ team, problem, onRename }: { team: TeamInfo; problem?: NameProblem; onRename(name: string): void }) {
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
      <span className="label">Team name</span>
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
        aria-label={`Name for ${team.name}`}
      />
      {visibleLength(text.trim()) > TEAM_NAME_MAX && <p className="alert">{NAME_PROBLEM.TOO_LONG}</p>}
      {problem && (
        <p className="alert" role="alert">
          {NAME_PROBLEM[problem]}
        </p>
      )}
    </form>
  );
}

/** The leader's team picker: names, who's in which team, mix, start. */
function TeamSetup({ teams, ready, problem, say }: { teams: TeamInfo[]; ready: boolean; problem?: { team: TeamId; problem: NameProblem }; say(input: ClueInput): void }) {
  const players = teams.flatMap((t) => t.members.map((m) => ({ ...m, team: t })));
  return (
    <div className="cc-phone cc-setup">
      <p className="cc-phone-ask">Pick the teams</p>
      {teams.map((team) => (
        <TeamNameField
          key={team.id}
          team={team}
          problem={problem?.team === team.id ? problem.problem : undefined}
          onRename={(name) => say({ rename: team.id, name })}
        />
      ))}
      <p className="hint cc-center-text">Use the buttons to move players between teams.</p>
      <ul className="cc-players">
        {players.map((p) => {
          const other = teams.find((t) => t.id !== p.team.id)!;
          return (
            <li key={p.id} className={`cc-player tone-${p.team.id}`}>
              <bdi>{p.name}</bdi>
              <button className="cc-move" onClick={() => say({ move: p.id })} aria-label={`Move ${p.name} to ${other.name}`}>
                To <bdi>{other.name}</bdi>
              </button>
            </li>
          );
        })}
      </ul>
      <button className="button secondary" onClick={() => say({ shuffle: true })}>
        Mix teams randomly
      </button>
      <button className="button cc-big-button" disabled={!ready} onClick={() => say({ go: true })}>
        Start game
      </button>
      {!ready && <p className="hint cc-center-text">Each team needs at least {MIN_TEAM} players.</p>}
    </div>
  );
}

export function ClueCardPhone({ view, privateView, me, isLeader, send, secondsLeft }: PhoneScreenProps<ClueView | null, CluePrivate | null>) {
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
        <span className="tag cc-game-tag">Clue Card</span>
        {team && (
          <div className={`cc-panel sticker tone-${team.id}`}>
            <span className="cc-panel-small">For now you're on</span>
            <bdi className="cc-panel-big">{team.name}</bdi>
          </div>
        )}
        <p className="hint">The party leader is picking the teams…</p>
      </div>
    );
  }

  if (view.stage === 'intro') {
    return (
      <div className="cc-phone cc-phone-center">
        <span className="tag cc-game-tag">Clue Card</span>
        {team && (
          <div className={`cc-panel sticker tone-${team.id}`}>
            <span className="cc-panel-small">You're on</span>
            <bdi className="cc-panel-big">{team.name}</bdi>
            <span className="cc-panel-small">with {withNames(team.members.filter((m) => m.id !== me.id))}</span>
          </div>
        )}
        <div className="cc-panel sticker tone-lavender">
          <span className="cc-panel-small">How to play</span>
          <ol className="cc-tips">
            {HOW_TO_PLAY.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
        </div>
        {isLeader && (
          <button className="button cc-big-button" onClick={() => say({ next: true })}>
            Let's play
          </button>
        )}
      </div>
    );
  }

  const header = (
    <header className="cc-phone-bar">
      <span className="eyebrow">
        Turn {view.turn} of {view.total}
      </span>
      {view.stage === 'turn' && <span className="cc-phone-timer">{secondsLeft}</span>}
    </header>
  );
  const giving = view.giver.id === me.id;
  const playingTeam = view.teams.find((t) => t.id === view.team)!;

  if (view.stage === 'ready') {
    return (
      <div className="cc-phone cc-phone-center">
        {header}
        {giving ? (
          <>
            <div className={`cc-panel sticker tone-${view.team}`}>
              <span className="cc-panel-big">Your turn to give clues!</span>
              <ul className="cc-tips">
                <li>A word appears here. Describe it so your team guesses it</li>
                <li>Don't say the word or part of it, spell it, or say it in another language</li>
                <li>Tap Got it ✓ when your team says it, or Skip a hard one</li>
              </ul>
            </div>
            <button className="button cc-big-button" onClick={() => say({ start: true })}>
              Start
            </button>
          </>
        ) : (
          <div className={`cc-panel sticker tone-${view.team}`}>
            <span className="cc-panel-small">
              Next up for <bdi>{playingTeam.name}</bdi>
            </span>
            <bdi className="cc-panel-big">{view.giver.name}</bdi>
            {team?.id === view.team ? (
              <ul className="cc-tips">
                <li>
                  <bdi>{view.giver.name}</bdi> describes a word. Shout your guesses!
                </li>
                <li>Guess as many times as you like, there's no penalty</li>
              </ul>
            ) : (
              <ul className="cc-tips">
                <li>You'll see each word on your phone</li>
                <li>
                  Tap Buzz if <bdi>{view.giver.name}</bdi> says the word, part of it, spells it or translates it
                </li>
                <li>Stay quiet: don't help them!</li>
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
              <bdi>{mine.buzzedBy}</bdi> buzzed: that word is gone (−1)
            </p>
          )}
          <div className={`cc-card sticker tone-${view.team}`}>
            <span className="cc-panel-small">Describe it, don't say it</span>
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
              Got it ✓
            </button>
            <button className="button secondary" onClick={() => say({ skip: mine.card })}>
              Skip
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
              <bdi>{view.giver.name}</bdi> must not say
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
            Buzz! They said it
          </button>
          <p className="hint cc-center-text">Buzz only if the word, part of it, or a translation is said. Shh… don't help them!</p>
        </div>
      );
    }
    return (
      <div className="cc-phone cc-phone-center">
        {header}
        <div className={`cc-panel sticker tone-${view.team}`}>
          <span className="cc-panel-big">Guess out loud!</span>
          <span className="cc-panel-small">
            <bdi>{view.giver.name}</bdi> is describing the word. Shout every guess!
          </span>
          <span className="cc-panel-big">
            {view.got} {view.got === 1 ? 'word' : 'words'}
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
          <bdi>{playingTeam.name}</bdi> this turn
        </span>
        <span className="cc-panel-big">{signed(view.gained)}</span>
        <span className="cc-panel-small">Look at the TV for the words</span>
      </div>
      <TeamScores teams={view.teams} />
      {isLeader ? (
        <button className="button cc-big-button" onClick={() => say({ next: true })}>
          {last ? 'See final results' : 'Next turn'}
        </button>
      ) : null}
    </div>
  );
}
