// Quick Quiz on the phone: four big answer buttons, then "locked in", then right or wrong.
import type { PhoneScreenProps } from '@hush/sdk';
import { TONES, toneClass } from '@hush/theme';
import { placeOf, type QuizInput, type QuizPrivate, type QuizView } from './types.ts';
import { HOW_TO_PLAY } from './Tv.tsx';
import './quickQuiz.css';

const LETTERS = ['A', 'B', 'C', 'D'];
const ORDINAL = ['', '1st', '2nd', '3rd'];
const placeText = (place: number) => ORDINAL[place] ?? `${place}th`;

export function QuickQuizPhone({ view, privateView, me, isLeader, send, secondsLeft }: PhoneScreenProps<QuizView | null, QuizPrivate | null>) {
  if (!view) return <div className="qq-phone" />;

  // The leader moves the game on after each question.
  const next = (label: string) =>
    isLeader ? (
      <button className="button qq-next" onClick={() => send({ next: true } satisfies QuizInput)}>
        {label}
      </button>
    ) : null;

  if (view.stage === 'intro') {
    return (
      <div className="qq-phone qq-phone-center">
        <span className="tag qq-game-tag">Quick Quiz</span>
        <p className="qq-phone-title" dir={view.dir}>
          {view.title}
        </p>
        <section className="qq-phone-how sticker">
          <h2>How to play</h2>
          <ul>
            {HOW_TO_PLAY.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
        {isLeader ? (
          <button className="button" onClick={() => send({ next: true })}>
            Let's play
          </button>
        ) : (
          <p className="hint">The first question is coming…</p>
        )}
      </div>
    );
  }

  if (view.stage === 'scores') {
    const mine = view.board.find((row) => row.id === me.id);
    const place = mine ? placeOf(view.board, mine.score) : 0;
    return (
      <div className="qq-phone qq-phone-center">
        <p className="eyebrow">
          After question {view.number} of {view.total}
        </p>
        {mine && (
          <div className="qq-result sticker tone-lavender">
            <span className="qq-result-big">You're {placeText(place)}</span>
            <span className="qq-result-small">{mine.score.toLocaleString('en')} points</span>
          </div>
        )}
        {next('Next question') ?? <p className="hint">Waiting for the leader to continue…</p>}
      </div>
    );
  }

  const header = (
    <header className="qq-phone-bar">
      <span className="eyebrow">
        Question {view.number} of {view.total}
      </span>
      {view.stage === 'answer' && <span className="qq-phone-timer">{secondsLeft}</span>}
    </header>
  );
  const mine = privateView?.number === view.number ? privateView : null;

  if (view.stage === 'read') {
    return (
      <div className="qq-phone">
        {header}
        <p className="qq-phone-question" dir={view.dir}>
          {view.question}
        </p>
        <p className="hint qq-phone-center">Get ready…</p>
      </div>
    );
  }

  if (view.stage === 'reveal') {
    const answered = mine && mine.choice !== null;
    const right = mine?.correct === true;
    return (
      <div className="qq-phone qq-phone-center">
        {header}
        <div className={`qq-result sticker ${right ? 'tone-teal' : 'tone-coral'}`}>
          <span className="qq-result-big">{right ? 'Correct!' : answered ? 'Wrong' : "Time's up"}</span>
          {right ? (
            <span className="qq-result-small">+{(mine?.gained ?? 0).toLocaleString('en')} points</span>
          ) : (
            <span className="qq-result-small">
              The answer was {LETTERS[view.correct]}: <bdi>{view.answers[view.correct]}</bdi>
            </span>
          )}
        </div>
        {next(view.number >= view.total ? 'See final results' : 'Show scores')}
      </div>
    );
  }

  // Answering
  if (mine && mine.choice !== null) {
    return (
      <div className="qq-phone qq-phone-center">
        {header}
        <div className={`qq-result sticker ${toneClass(TONES[mine.choice]!)}`}>
          <span className="qq-result-big">{LETTERS[mine.choice]}</span>
          <span className="qq-result-small">Locked in. Waiting for the others…</span>
        </div>
      </div>
    );
  }

  const answer = (choice: number) => {
    const input: QuizInput = { choice };
    send(input);
    navigator.vibrate?.(15);
  };
  return (
    <div className="qq-phone">
      {header}
      <div className="qq-buttons">
        {view.answers.map((text, i) => (
          <button
            key={i}
            className={`qq-button sticker ${toneClass(TONES[i]!)}`}
            // pointerdown: counts the moment the finger touches (speed matters for points).
            onPointerDown={(e) => {
              e.preventDefault();
              answer(i);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                answer(i);
              }
            }}
          >
            <span className="qq-letter">{LETTERS[i]}</span>
            <span className="qq-button-text" dir={view.dir}>
              {text}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
