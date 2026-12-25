// Quick Quiz on the phone: four big answer buttons, then "locked in", then right or wrong.
import type { PhoneScreenProps } from '@hush/sdk';
import { TONES, toneClass } from '@hush/theme';
import { placeOf, type QuizInput, type QuizPrivate, type QuizView } from './types.ts';
import { TEXT } from './Tv.tsx';
import { useTexts } from '@hush/sdk/language';
import './quickQuiz.css';


export function QuickQuizPhone({ view, privateView, me, isLeader, send, secondsLeft }: PhoneScreenProps<QuizView | null, QuizPrivate | null>) {
  const t = useTexts(TEXT);
  const LETTERS = t.letters;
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
        <span className="tag qq-game-tag">{t.name}</span>
        <p className="qq-phone-title" dir={view.dir}>
          {view.title}
        </p>
        <section className="qq-phone-how sticker">
          <h2>{t.how}</h2>
          <ul>
            {t.howToPlay.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
        {isLeader ? (
          <button className="button" onClick={() => send({ next: true })}>
            {t.letsPlay}
          </button>
        ) : (
          <p className="hint">{t.coming}</p>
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
          {t.after(view.number, view.total)}
        </p>
        {mine && (
          <div className="qq-result sticker tone-lavender">
            <span className="qq-result-big">{t.place(place)}</span>
            <span className="qq-result-small">{t.points(mine.score)}</span>
          </div>
        )}
        {next(t.nextQuestion) ?? <p className="hint">{t.waitLeader}</p>}
      </div>
    );
  }

  const header = (
    <header className="qq-phone-bar">
      <span className="eyebrow">
        {t.question(view.number, view.total)}
      </span>
      {view.stage === 'answer' && <span className="qq-phone-timer">{secondsLeft}</span>}
    </header>
  );
  const question = (
    <p className="qq-phone-asked" dir={view.dir}>
      {view.question}
    </p>
  );
  const mine = privateView?.number === view.number ? privateView : null;

  if (view.stage === 'read') {
    return (
      <div className="qq-phone">
        {header}
        <p className="qq-phone-question" dir={view.dir}>
          {view.question}
        </p>
        <p className="hint qq-phone-center">{t.getReady}</p>
      </div>
    );
  }

  if (view.stage === 'reveal') {
    const answered = mine && mine.choice !== null;
    const right = mine?.correct === true;
    return (
      <div className="qq-phone qq-phone-center">
        {header}
        {question}
        <div className={`qq-result sticker ${right ? 'tone-teal' : 'tone-coral'}`}>
          <span className="qq-result-big">{right ? t.correct : answered ? t.wrong : t.timesUp}</span>
          {right ? (
            <span className="qq-result-small">{t.plus(mine?.gained ?? 0)}</span>
          ) : (
            <span className="qq-result-small">
              {t.answerWas(LETTERS[view.correct] ?? '')}
              <bdi>{view.answers[view.correct]}</bdi>
            </span>
          )}
        </div>
        <p className="qq-phone-scorers">
          {view.scorers.length === 0 ? t.nobodyScored : t.whoScored}
          {view.scorers.map((p) => (
            <span key={p.id}>
              <bdi>{p.name}</bdi> <b dir="ltr">+{p.gained}</b>
            </span>
          ))}
        </p>
        {next(view.number >= view.total ? t.final : t.showScores)}
      </div>
    );
  }

  // Answering
  if (mine && mine.choice !== null) {
    return (
      <div className="qq-phone qq-phone-center">
        {header}
        {question}
        <div className={`qq-result sticker ${toneClass(TONES[mine.choice]!)}`}>
          <span className="qq-result-big">{LETTERS[mine.choice]}</span>
          <span className="qq-result-small">{t.locked}</span>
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
      {question}
      <div className="qq-buttons">
        {view.answers.map((text, i) => (
          <button
            key={i}
            className={`qq-button sticker ${toneClass(TONES[i]!)}`}
            // A real tap, not the first touch: scrolling the page must never answer (owner's game night, 2026-12-24).
            onClick={() => answer(i)}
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
