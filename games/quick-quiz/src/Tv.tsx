// Quick Quiz on the TV: the question, four coloured answers, the timer, then the right answer and the scoreboard.
// Everything is in the room's language; the question and answers read in their own direction.
import { Avatar } from '@hush/theme/avatar';
import type { TvScreenProps } from '@hush/sdk';
import { useSoundCue } from '@hush/sdk/sound';
import { TONES, toneClass } from '@hush/theme';
import { BASE_POINTS, SPEED_POINTS, placeOf, type QuizView } from './types.ts';
import './quickQuiz.css';
import { arCount, texts, useTexts } from '@hush/sdk/language';

export const TEXT = texts(
  {
    letters: ['A', 'B', 'C', 'D'],
    howToPlay: [
      'A question appears on the TV, then 4 answers',
      'Tap your answer on your phone. No changing your mind!',
      `Right answer: ${BASE_POINTS} points, plus up to ${SPEED_POINTS} more the faster you are`,
      'Wrong or no answer: 0 points',
      'After each question, the scoreboard. The party leader taps Next to go on',
    ],
    name: 'Quick Quiz',
    easy: 'Easy',
    hard: 'Hard',
    questions: (n: number) => `${n} questions`,
    how: 'How to play',
    leaderStarts: 'Ready? The party leader starts the game',
    question: (n: number, of: number) => `Question ${n} of ${of}`,
    scoreboard: 'Scoreboard',
    nextHint: 'The party leader taps Next to continue',
    answered: (n: number, of: number) => `${n} / ${of} answered`,
    secondsLeft: (s: number) => `${s} seconds left`,
    getReady: 'Get ready…',
    whoScored: 'Got it:',
    nobodyScored: 'Nobody got it this time',
    picked: (n: number) => `${n} picked this`,
    letsPlay: "Let's play",
    coming: 'The party leader starts when everyone is ready',
    after: (n: number, of: number) => `After question ${n} of ${of}`,
    place: (place: number) => `You're ${['', '1st', '2nd', '3rd'][place] ?? `${place}th`}`,
    points: (n: number) => `${n.toLocaleString('en')} points`,
    nextQuestion: 'Next question',
    waitLeader: 'Waiting for the leader to continue…',
    correct: 'Correct!',
    wrong: 'Wrong',
    timesUp: "Time's up",
    plus: (n: number) => `+${n.toLocaleString('en')} points`,
    answerWas: (letter: string) => `The answer was ${letter}: `,
    final: 'See final results',
    showScores: 'Show scores',
    locked: 'Locked in. Waiting for the others…',
  },
  {
    letters: ['أ', 'ب', 'ج', 'د'],
    howToPlay: [
      'يظهر سؤال على التلفاز، ثم 4 إجابات',
      'اضغط إجابتك على هاتفك. لا مجال لتغيير رأيك!',
      `الإجابة الصحيحة: ${BASE_POINTS} نقطة، وحتى ${SPEED_POINTS} نقطة إضافية كلما كنت أسرع`,
      'إجابة خاطئة أو بلا إجابة: 0 نقاط',
      'بعد كل سؤال تظهر النتائج، ويضغط قائد الحفلة "التالي" للمتابعة',
    ],
    name: 'سؤال سريع',
    easy: 'سهل',
    hard: 'صعب',
    questions: (n) => arCount(n, 'سؤال واحد', 'سؤالان', 'أسئلة', 'سؤالًا'),
    how: 'طريقة اللعب',
    leaderStarts: 'جاهزون؟ قائد الحفلة يبدأ اللعبة',
    question: (n, of) => `السؤال ${n} من ${of}`,
    scoreboard: 'النتائج',
    nextHint: 'يضغط قائد الحفلة "التالي" للمتابعة',
    answered: (n, of) => `أجاب ${n} من ${of}`,
    secondsLeft: (s) => `باقي ${arCount(s, 'ثانية واحدة', 'ثانيتان', 'ثوانٍ', 'ثانية')}`,
    getReady: 'استعد…',
    whoScored: 'أجاب صح:',
    nobodyScored: 'لم يعرفها أحد هذه المرة',
    picked: (n) => `اختارها ${n}`,
    letsPlay: 'لنلعب',
    coming: 'يبدأ قائد الحفلة عندما يجهز الجميع',
    after: (n, of) => `بعد السؤال ${n} من ${of}`,
    place: (place) => `أنت في المركز ${['', 'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر'][place] ?? place}`,
    points: (n) => arCount(n, 'نقطة واحدة', 'نقطتان', 'نقاط', 'نقطة'),
    nextQuestion: 'السؤال التالي',
    waitLeader: 'ننتظر القائد ليتابع…',
    correct: 'صحيح!',
    wrong: 'خطأ',
    timesUp: 'انتهى الوقت',
    plus: (n) => `+${arCount(n, 'نقطة واحدة', 'نقطتان', 'نقاط', 'نقطة')}`,
    answerWas: (letter) => `الإجابة كانت ${letter}: `,
    final: 'النتائج النهائية',
    showScores: 'اعرض النتائج',
    locked: 'تم تثبيت إجابتك. ننتظر الآخرين…',
  },
);

export function QuickQuizTv({ view, secondsLeft, players }: TvScreenProps<QuizView | null>) {
  const t = useTexts(TEXT);
  const LETTERS = t.letters;
  // Sounds: a new question, then the right answer shown.
  useSoundCue('whoosh', view?.stage === 'read' ? view.number : null);
  useSoundCue('reveal', view?.stage === 'reveal' ? view.number : null);
  if (!view) return <main className="qq-tv" />;

  if (view.stage === 'intro') {
    return (
      <main className="qq-tv qq-center">
        <section className="qq-how sticker">
          <span className="tag qq-game-tag">
            {t.name} · <bdi dir={view.dir}>{view.title}</bdi> · {view.level === 'hard' ? t.hard : t.easy} · {t.questions(view.total)}
          </span>
          <h1>{t.how}</h1>
          <ol>
            {t.howToPlay.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
          <p className="qq-note">{t.leaderStarts}</p>
        </section>
      </main>
    );
  }

  if (view.stage === 'scores') {
    const avatarOf = (id: string) => players.find((p) => p.id === id)?.avatar;
    return (
      <main className="qq-tv">
        <header className="qq-bar">
          <span className="tag qq-counter">
            {t.question(view.number, view.total)}
          </span>
        </header>
        <h1 className="qq-board-title">{t.scoreboard}</h1>
        <ol className={`qq-board ${view.board.length > 10 ? 'two' : view.board.length > 7 ? 'compact packed' : view.board.length > 6 ? 'compact' : ''}`}>
          {view.board.map((row, i) => (
            <li key={row.id} className={i === 0 ? 'first' : ''}>
              <span className="qq-place">{placeOf(view.board, row.score)}</span>
              <Avatar avatar={avatarOf(row.id)} size="5vh" decorative />
              <span className="name" dir="auto">
                {row.name}
              </span>
              {row.gained > 0 && <span className="qq-gained">+{row.gained.toLocaleString('en')}</span>}
              <span className="qq-score">{row.score.toLocaleString('en')}</span>
            </li>
          ))}
        </ol>
        <p className="qq-note qq-board-hint">{t.nextHint}</p>
      </main>
    );
  }

  const reveal = view.stage === 'reveal';
  return (
    <main className="qq-tv">
      <header className="qq-bar">
        <span className="tag qq-counter">
          {t.question(view.number, view.total)}
        </span>
        {view.stage === 'answer' && (
          <>
            <span className="qq-answered">
              {t.answered(view.answered, view.players)}
            </span>
            <span className="qq-timer sticker" aria-label={t.secondsLeft(secondsLeft ?? 0)}>
              {secondsLeft}
            </span>
          </>
        )}
      </header>

      <section className={`qq-question sticker ${view.stage === 'read' ? 'reading' : ''}`}>
        <p dir={view.dir}>{view.question}</p>
      </section>

      {view.stage === 'read' ? (
        <p className="qq-note qq-get-ready">{t.getReady}</p>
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
                  <span className="qq-count" aria-label={t.picked(view.counts[i] ?? 0)}>
                    {right && '✓ '}
                    {view.counts[i]}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {view.stage === 'reveal' && (
        <p className="qq-scorers">
          {view.scorers.length === 0 ? t.nobodyScored : t.whoScored}
          {view.scorers.map((p) => (
            <span key={p.id} className="qq-scorer">
              <Avatar avatar={players.find((q) => q.id === p.id)?.avatar} size="4vh" decorative />
              <bdi className="name">{p.name}</bdi>
              <b dir="ltr">+{p.gained.toLocaleString('en')}</b>
            </span>
          ))}
        </p>
      )}
    </main>
  );
}
