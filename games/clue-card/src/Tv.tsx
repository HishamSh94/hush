// Clue Card on the TV: the two teams, who gives clues next, the timer and how many words the team got,
// then the turn's words for everyone to see. The TV never shows the secret word during a turn
// (the guessers are looking at it).
import type { TvScreenProps } from '@hush/sdk';
import { BUZZ_POINTS, GOT_POINTS, type CardResult, type ClueView, type TeamInfo } from './types.ts';
import './clueCard.css';

const RESULT_TEXT: Record<CardResult, string> = { got: 'Got it', skip: 'Skipped', buzz: 'Buzzed', open: "Time's up" };
/** Points as shown: +1, −1 (a real minus sign). */
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

const RESULT_ICON: Record<CardResult, string> = { got: '✓', skip: '→', buzz: '✗', open: '⏱' };

/** Both teams side by side with their scores; the team playing stands out. */
export { signed };

export function TeamScores({ teams, playing }: { teams: TeamInfo[]; playing?: string }) {
  return (
    <div className="cc-scores">
      {teams.map((team) => (
        <div key={team.id} className={`cc-score sticker tone-${team.id} ${playing && playing !== team.id ? 'resting' : ''}`}>
          <span className="cc-score-name">{team.name}</span>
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

export function ClueCardTv({ view, secondsLeft }: TvScreenProps<ClueView | null>) {
  if (!view) return <main className="cc-tv" />;

  if (view.stage === 'intro') {
    return (
      <main className="cc-tv cc-center">
        <span className="tag cc-game-tag">Clue Card</span>
        <h1 className="cc-title" dir="auto">
          {view.title}
        </h1>
        <div className="cc-teams">
          {view.teams.map((team) => (
            <section key={team.id} className={`cc-team sticker tone-${team.id}`}>
              <h2>{team.name}</h2>
              <ul>
                {team.members.map((m) => (
                  <li key={m.id}>
                    <bdi>{m.name}</bdi>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <ol className="cc-how">
          <li>The clue giver sees a secret word on their phone</li>
          <li>Describe it without saying it. Your team shouts guesses!</li>
          <li>The other team sees the word too, and buzzes if you say it</li>
        </ol>
        <p className="cc-note">
          Everyone gives clues {view.turns === 1 ? 'once' : view.turns === 2 ? 'twice' : `${view.turns} times`} · {view.seconds} seconds a turn
        </p>
      </main>
    );
  }

  if (view.stage === 'ready') {
    const team = view.teams.find((t) => t.id === view.team)!;
    return (
      <main className="cc-tv">
        <Header view={view} />
        <section className={`cc-up sticker tone-${view.team}`}>
          <span className="cc-up-small">Next up for {team.name}</span>
          <bdi className="cc-up-name">{view.giver.name}</bdi>
          <span className="cc-up-small">gives the clues. Tap Start on your phone when your team is ready!</span>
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
            <bdi>{view.giver.name}</bdi> is giving clues to {team.name}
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
        {team.name}: {signed(view.gained)}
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
