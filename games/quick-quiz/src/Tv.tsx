// Quick Quiz on the TV: the question, four coloured answers, the timer, then the right answer and the scoreboard.
// The question and answers read in their own language's direction; the rest of the screen stays English.
import { Avatar } from '@hush/theme/avatar';
import type { TvScreenProps } from '@hush/sdk';
import { useSoundCue } from '@hush/sdk/sound';
import { TONES, seatTone, toneClass } from '@hush/theme';
import { BASE_POINTS, SPEED_POINTS, placeOf, type QuizView } from './types.ts';
import './quickQuiz.css';

const LETTERS = ['A', 'B', 'C', 'D'];

export const HOW_TO_PLAY = [
  'A question appears on the TV, then 4 answers',
  'Tap your answer on your phone. No changing your mind!',
  `Right answer: ${BASE_POINTS} points, plus up to ${SPEED_POINTS} more the faster you are`,
  'Wrong or no answer: 0 points',
  'After each question, the scoreboard. The party leader taps Next to go on',
];

export function QuickQuizTv({ view, secondsLeft, players }: TvScreenProps<QuizView | null>) {
  // Sounds: a new question, then the right answer shown.
  useSoundCue('whoosh', view?.stage === 'read' ? view.number : null);
  useSoundCue('reveal', view?.stage === 'reveal' ? view.number : null);
  if (!view) return <main className="qq-tv" />;

  if (view.stage === 'intro') {
    return (
      <main className="qq-tv qq-center">
        <section className="qq-how sticker">
          <span className="tag qq-game-tag">
            Quick Quiz · <bdi dir={view.dir}>{view.title}</bdi> · {view.total} questions
          </span>
          <h1>How to play</h1>
          <ol>
            {HOW_TO_PLAY.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
          {secondsLeft !== null && <p className="qq-note">First question in {secondsLeft}…</p>}
        </section>
      </main>
    );
  }

  if (view.stage === 'scores') {
    const seatOf = (id: string) => players.find((p) => p.id === id)?.seat ?? 1;
    const avatarOf = (id: string) => players.find((p) => p.id === id)?.avatar;
    return (
      <main className="qq-tv">
        <header className="qq-bar">
          <span className="tag qq-counter">
            Question {view.number} of {view.total}
          </span>
        </header>
        <h1 className="qq-board-title">Scoreboard</h1>
        <ol className={`qq-board ${view.board.length > 6 ? 'compact' : ''}`}>
          {view.board.map((row, i) => (
            <li key={row.id} className={i === 0 ? 'first' : ''}>
              <span className="qq-place">{placeOf(view.board, row.score)}</span>
              <span className={`qq-seat ${toneClass(seatTone(seatOf(row.id)))}`}>{seatOf(row.id)}</span>
              <Avatar avatar={avatarOf(row.id)} size="5vh" decorative />
              <span className="name" dir="auto">
                {row.name}
              </span>
              {row.gained > 0 && <span className="qq-gained">+{row.gained.toLocaleString('en')}</span>}
              <span className="qq-score">{row.score.toLocaleString('en')}</span>
            </li>
          ))}
        </ol>
        <p className="qq-note qq-board-hint">The party leader taps Next to continue</p>
      </main>
    );
  }

  const reveal = view.stage === 'reveal';
  return (
    <main className="qq-tv">
      <header className="qq-bar">
        <span className="tag qq-counter">
          Question {view.number} of {view.total}
        </span>
        {view.stage === 'answer' && (
          <>
            <span className="qq-answered">
              {view.answered} / {view.players} answered
            </span>
            <span className="qq-timer sticker" aria-label={`${secondsLeft} seconds left`}>
              {secondsLeft}
            </span>
          </>
        )}
      </header>

      <section className={`qq-question sticker ${view.stage === 'read' ? 'reading' : ''}`}>
        <p dir={view.dir}>{view.question}</p>
      </section>

      {view.stage === 'read' ? (
        <p className="qq-note qq-get-ready">Get ready…</p>
      ) : (
        <ol className="qq-answers">
          {view.answers.map((answer, i) => {
            const right = reveal && i === view.correct;
            const dim = reveal && !right;
            return (
              <li
                key={i}
                className={`qq-answer sticker ${toneClass(TONES[i]!)} ${right ? 'right' : ''} ${dim ? 'dim' : ''}`}
              >
                <span className="qq-letter">{LETTERS[i]}</span>
                <span className="qq-answer-text" dir={view.dir}>
                  {answer}
                </span>
                {reveal && (
                  <span className="qq-count" aria-label={`${view.counts[i]} picked this`}>
                    {right && '✓ '}
                    {view.counts[i]}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </main>
  );
}
