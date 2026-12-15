// Clue Card on the phone. Three roles during a turn:
//   clue giver: the secret word, "Got it" and "Skip";
//   the other team: the same word and a "Buzz" button (if the clue giver says it);
//   the clue giver's team: no word, just guess out loud.
import type { PhoneScreenProps } from '@hush/sdk';
import { TeamScores, signed } from './Tv.tsx';
import type { ClueInput, CluePrivate, ClueView, TeamInfo } from './types.ts';
import './clueCard.css';

const myTeam = (teams: TeamInfo[], id: string) => teams.find((t) => t.members.some((m) => m.id === id));

export function ClueCardPhone({ view, privateView, me, isLeader, send, secondsLeft }: PhoneScreenProps<ClueView | null, CluePrivate | null>) {
  if (!view) return <div className="cc-phone" />;
  const say = (input: ClueInput) => send(input);
  const team = myTeam(view.teams, me.id);

  if (view.stage === 'intro') {
    return (
      <div className="cc-phone cc-phone-center">
        <span className="tag cc-game-tag">Clue Card</span>
        {team && (
          <div className={`cc-panel sticker tone-${team.id}`}>
            <span className="cc-panel-small">You're on</span>
            <span className="cc-panel-big">{team.name}</span>
            <span className="cc-panel-small">
              with{' '}
              {team.members
                .filter((m) => m.id !== me.id)
                .map((m, i, all) => (
                  <span key={m.id}>
                    {i > 0 && (i === all.length - 1 ? ' and ' : ', ')}
                    <bdi>{m.name}</bdi>
                  </span>
                ))}
            </span>
          </div>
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
              <span className="cc-panel-small">Describe each word without saying it. Your team guesses out loud.</span>
            </div>
            <button className="button cc-big-button" onClick={() => say({ start: true })}>
              Start
            </button>
          </>
        ) : (
          <div className={`cc-panel sticker tone-${view.team}`}>
            <span className="cc-panel-small">Next up for {playingTeam.name}</span>
            <bdi className="cc-panel-big">{view.giver.name}</bdi>
            <span className="cc-panel-small">
              {team?.id === view.team ? 'Get ready to guess out loud!' : "You'll see their words. Buzz if they say one!"}
            </span>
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
          <p className="hint cc-center-text">Shh… don't help the other team!</p>
        </div>
      );
    }
    return (
      <div className="cc-phone cc-phone-center">
        {header}
        <div className={`cc-panel sticker tone-${view.team}`}>
          <span className="cc-panel-big">Guess out loud!</span>
          <span className="cc-panel-small">
            <bdi>{view.giver.name}</bdi> is describing the word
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
        <span className="cc-panel-small">{playingTeam.name} this turn</span>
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
