// Clue Card on the TV: the two teams, who gives clues next, the timer and how many words the team got,
// then the turn's words for everyone to see. The TV never shows the secret word during a turn
// (the guessers are looking at it).
import { Avatar } from '@hush/theme/avatar';
import type { PlayerInfo } from '@hush/shared';
import type { TvScreenProps } from '@hush/sdk';
import { useSoundCue } from '@hush/sdk/sound';
import { BUZZ_POINTS, GOT_POINTS, type CardResult, type ClueView, type TeamInfo } from './types.ts';
import './clueCard.css';

const RESULT_TEXT: Record<CardResult, string> = { got: 'Got it', skip: 'Skipped', buzz: 'Buzzed', open: "Time's up" };
/** Points as shown: +1, −1 (a real minus sign). */
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

const RESULT_ICON: Record<CardResult, string> = { got: '✓', skip: '→', buzz: '✗', open: '⏱' };

export { signed };

/** How to play, in order. The TV shows all of it before the first turn; phones show the part for each role. */
export const HOW_TO_PLAY = [
  'Each turn, one player is the clue giver: a secret word appears on their phone',
  "Describe it so your team guesses it. Don't say the word, part of it, spell it or translate it",
  'Your team shouts guesses, as many as they like. Tap Got it ✓ when they say it (+1)',
  'Too hard? Skip it. Skipping is free, it only costs time',
  'The other team sees the word too. If the clue giver says it, they tap Buzz! (−1)',
];

/** The two teams with their players. */
export function TeamPanels({ teams, players = [] }: { teams: TeamInfo[]; players?: PlayerInfo[] }) {
  return (
    <div className="cc-teams">
      {teams.map((team) => (
        <section key={team.id} className={`cc-team sticker tone-${team.id}`}>
          <h2>
            <bdi>{team.name}</bdi>
          </h2>
          <ul>
            {team.members.map((m) => (
              <li key={m.id} className="cc-member">
                <Avatar avatar={players.find((p) => p.id === m.id)?.avatar} size="4.2vh" decorative />
                <bdi>{m.name}</bdi>
              </li>
            ))}
            {team.members.length === 0 && <li className="cc-empty">Nobody yet</li>}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Both teams side by side with their scores; the team playing stands out. */
export function TeamScores({ teams, playing }: { teams: TeamInfo[]; playing?: string }) {
  return (
    <div className="cc-scores">
      {teams.map((team) => (
        <div key={team.id} className={`cc-score sticker tone-${team.id} ${playing && playing !== team.id ? 'resting' : ''}`}>
          <bdi className="cc-score-name">{team.name}</bdi>
          <span className="cc-score-points">{team.score}</span>
        </div>
      ))}
    </div>
  );
}

function Header({ view, right }: { view: { turn: number; total: number }; right?: React.ReactNode }) {
  return (
    <header className="cc-bar">
      <span className="tag cc-counter">
        Turn {view.turn} of {view.total}
      </span>
      {right}
    </header>
  );
}

export function ClueCardTv({ view, secondsLeft, players }: TvScreenProps<ClueView | null>) {
  // Sounds: the turn starts, each Got it / Skip / Buzz, and the turn's end.
  const turn = view?.stage === 'turn' ? view : null;
  useSoundCue('start', turn ? turn.turn : null);
  useSoundCue('ding', turn && turn.got > 0 ? `${turn.turn}-${turn.got}` : null);
  useSoundCue('whoosh', turn && turn.skipped > 0 ? `${turn.turn}-${turn.skipped}` : null);
  useSoundCue('buzz', turn && turn.buzzed > 0 ? `${turn.turn}-${turn.buzzed}` : null);
  useSoundCue('timeUp', view?.stage === 'recap' ? view.turn : null);
  if (!view) return <main className="cc-tv" />;

  if (view.stage === 'setup') {
    return (
      <main className="cc-tv cc-center">
        <span className="tag cc-game-tag">Clue Card</span>
        <h1 className="cc-setup-title">Picking teams</h1>
        <TeamPanels teams={view.teams} players={players} />
        <p className="cc-note">
          {view.ready
            ? 'The party leader can rename the teams, then taps Start game'
            : 'The party leader is choosing the teams: at least 2 players in each'}
        </p>
      </main>
    );
  }

  if (view.stage === 'intro') {
    return (
      <main className="cc-tv cc-intro">
        <div className="cc-intro-head">
          {/* The tag only when the title is another language's name ("Clue Card" twice looks odd). */}
          {view.title !== 'Clue Card' && <span className="tag cc-game-tag">Clue Card</span>}
          <h1 className="cc-title" dir="auto">
            {view.title}
          </h1>
        </div>
        <div className="cc-intro-body">
          <section className="cc-how-card sticker">
            <h2>How to play</h2>
            <ol className="cc-how">
              {HOW_TO_PLAY.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ol>
            <p className="cc-note">
              Everyone gives clues {view.turns === 1 ? 'once' : view.turns === 2 ? 'twice' : `${view.turns} times`} · {view.seconds}{' '}
              seconds a turn · the team with the most words wins
            </p>
          </section>
          <TeamPanels teams={view.teams} players={players} />
        </div>
      </main>
    );
  }

  if (view.stage === 'ready') {
    const team = view.teams.find((t) => t.id === view.team)!;
    return (
      <main className="cc-tv">
        <Header view={view} />
        <section className={`cc-up sticker tone-${view.team}`}>
          <span className="cc-up-small">
            Next up for <bdi>{team.name}</bdi>
          </span>
          <bdi className="cc-up-name">{view.giver.name}</bdi>
          <span className="cc-up-small">gives the clues. Tap Start on your phone when your team is ready!</span>
          <span className="cc-up-rule">Don't say the word, part of it, spell it or translate it</span>
        </section>
        <TeamScores teams={view.teams} playing={view.team} />
      </main>
    );
  }

  if (view.stage === 'turn') {
    const team = view.teams.find((t) => t.id === view.team)!;
    return (
      <main className="cc-tv">
        <Header view={view} right={<span className="cc-timer sticker">{secondsLeft}</span>} />
        <section className={`cc-up sticker tone-${view.team}`}>
          <span className="cc-up-small">
            <bdi>{view.giver.name}</bdi> is giving clues to <bdi>{team.name}</bdi>
          </span>
          <span className="cc-got">
            {view.got} <span className="cc-got-label">{view.got === 1 ? 'word' : 'words'}</span>
          </span>
          <span className="cc-up-small">Guess out loud!</span>
        </section>
        <TeamScores teams={view.teams} playing={view.team} />
        {view.buzz && (
          // A new key restarts the animation for every buzz.
          <div key={view.buzz.count} className="cc-buzz sticker" role="status">
            BUZZ! <bdi>{view.buzz.by.name}</bdi> says the word was said · {signed(BUZZ_POINTS)}
          </div>
        )}
      </main>
    );
  }

  // Recap: the turn's words.
  const team = view.teams.find((t) => t.id === view.team)!;
  return (
    <main className="cc-tv">
      <Header view={view} />
      <h1 className="cc-recap-title">
        <bdi>{team.name}</bdi>: {signed(view.gained)}
      </h1>
      {view.cards.length === 0 ? (
        <p className="cc-note cc-center-text">No words this turn.</p>
      ) : (
        <ul className={`cc-words ${view.cards.length > 8 ? 'many' : ''}`}>
          {view.cards.map((card, i) => (
            <li key={i} className={`cc-word ${card.result}`}>
              <span className="cc-word-icon" aria-hidden="true">
                {RESULT_ICON[card.result]}
              </span>
              <span className="cc-word-text" dir={view.dir}>
                {card.word}
              </span>
              <span className="cc-word-result">
                {RESULT_TEXT[card.result]}
                {card.result === 'got' && ` ${signed(GOT_POINTS)}`}
                {card.result === 'buzz' && ` ${signed(BUZZ_POINTS)}`}
              </span>
            </li>
          ))}
        </ul>
      )}
      <TeamScores teams={view.teams} />
    </main>
  );
}
