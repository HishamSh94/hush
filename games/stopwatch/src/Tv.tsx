// Stopwatch Challenge on the TV: how to play, the target time with who is counting, then the results
// (closest first) with a big celebration for anyone who hit it exactly.
import { Avatar } from '@hush/theme/avatar';
import type { TvScreenProps } from '@hush/sdk';
import { useSoundCue } from '@hush/sdk/sound';
import { seatTone, toneClass } from '@hush/theme';
import { seconds, type RoundResult, type StopwatchView, type TvState } from './types.ts';
import './stopwatch.css';
import { arCount, texts, useTexts } from '@hush/sdk/language';

export const TEXT = texts(
  {
    name: 'Stopwatch Challenge',
    howToPlay: [
      'The TV shows a target time, like 7.35 seconds',
      'Tap the green START button on your phone to start your secret stopwatch',
      'It turns red: tap STOP when you think the target time has passed. No clock anywhere: count in your head!',
      'The closer you stop, the more points. Exactly right to the hundredth = PERFECT bonus',
      'Still running after 25 seconds? It stops for you, with 0 points',
    ],
    state: { waiting: 'Ready', counting: 'Counting…' } as Record<TvState, string>,
    exact: 'Exact!',
    s: ' s',
    round: (n: number, of: number) => `Round ${n} of ${of}`,
    didNotStart: 'Did not start',
    tooLate: 'Too late',
    rounds: (n: number) => `${n} rounds`,
    how: 'How to play',
    leaderStarts: 'Ready? The party leader starts the game',
    stopAt: 'Stop at',
    note: 'Green to start, red to stop. Count in your head!',
    perfect: 'PERFECT!',
    and: ' & ',
    exactly: (time: string) => ` stopped at exactly ${time}`,
    target: 'Target: ',
    thisRound: 'This round',
    totalScore: 'Total score',
    // Phone
    letsPlay: "Let's play",
    coming: 'The party leader starts when everyone is ready',
    points: (n: number) => `${n} points`,
    targetTime: (time: string) => `Target ${time}`,
    youDidNotStart: 'You did not start',
    you: (time: string) => `You: ${time}`,
    stoppedAt25: 'Too late: stopped at 25 s',
    plus: (n: number) => `+${n} points`,
    joinedLate: 'You joined after this round started',
    final: 'See final results',
    nextRound: 'Next round',
    start: 'START',
    stop: 'STOP',
    stopped: 'Stopped',
    tapStart: 'Tap to start your secret stopwatch',
    counting: 'Counting… tap again at the target time',
    waiting: 'Waiting for the others…',
  },
  {
    name: 'تحدّي الساعة',
    howToPlay: [
      'يعرض التلفاز وقتًا مستهدفًا، مثل 7.35 ثانية',
      'اضغط زر "ابدأ" الأخضر على هاتفك لتشغيل ساعتك السرية',
      'يصبح أحمر: اضغط "قف" عندما تظن أن الوقت المستهدف قد مرّ. لا ساعة في أي مكان: عُدّ في رأسك!',
      'كلما اقتربت أكثر ربحت نقاطًا أكثر. الوقت المضبوط حتى جزء من مئة = مكافأة "مثالي"',
      'ما زالت تعمل بعد 25 ثانية؟ تتوقف وحدها، بلا نقاط',
    ],
    state: { waiting: 'جاهز', counting: 'يعدّ…' },
    exact: 'مضبوط!',
    s: ' ث',
    round: (n, of) => `الجولة ${n} من ${of}`,
    didNotStart: 'لم يبدأ',
    tooLate: 'متأخر جدًا',
    rounds: (n) => arCount(n, 'جولة واحدة', 'جولتان', 'جولات', 'جولة'),
    how: 'طريقة اللعب',
    leaderStarts: 'جاهزون؟ قائد الحفلة يبدأ اللعبة',
    stopAt: 'توقّف عند',
    note: 'الأخضر للبدء، والأحمر للتوقف. عُدّ في رأسك!',
    perfect: 'مثالي!',
    and: ' و',
    exactly: (time) => ` توقّف عند ${time} بالضبط`,
    target: 'الهدف: ',
    thisRound: 'هذه الجولة',
    totalScore: 'مجموع النقاط',
    letsPlay: 'لنلعب',
    coming: 'يبدأ قائد الحفلة عندما يجهز الجميع',
    points: (n) => arCount(n, 'نقطة واحدة', 'نقطتان', 'نقاط', 'نقطة'),
    targetTime: (time) => `الهدف ${time}`,
    youDidNotStart: 'لم تبدأ',
    you: (time) => `أنت: ${time}`,
    stoppedAt25: 'متأخر جدًا: توقفت عند 25 ث',
    plus: (n) => `+${arCount(n, 'نقطة واحدة', 'نقطتان', 'نقاط', 'نقطة')}`,
    joinedLate: 'دخلت بعد بداية هذه الجولة',
    final: 'النتائج النهائية',
    nextRound: 'الجولة التالية',
    start: 'ابدأ',
    stop: 'قف',
    stopped: 'توقفت',
    tapStart: 'اضغط لتشغيل ساعتك السرية',
    counting: 'تعدّ… اضغط مرة أخرى عند الوقت المستهدف',
    waiting: 'ننتظر الآخرين…',
  },
);

type T = (typeof TEXT)['en'];

/** "7.35 s" in the room's language. */
export const time = (t: T, cs: number) => `${seconds(cs)}${t.s}`;

/** "+0.25 s" / "−1.50 s" (a real minus sign). */
export function offText(t: T, offCs: number): string {
  if (offCs === 0) return t.exact;
  return `${offCs > 0 ? '+' : '−'}${time(t, Math.abs(offCs))}`;
}

function Header({ view }: { view: { round: number; total: number } }) {
  const t = useTexts(TEXT);
  return (
    <header className="sw-bar">
      <span className="tag sw-counter">
        {t.round(view.round, view.total)}
      </span>
    </header>
  );
}

/** Falling paper pieces for a PERFECT stop. */
function Confetti() {
  const tones = ['var(--coral)', 'var(--teal)', 'var(--yellow)', 'var(--lavender)', 'var(--paper)'];
  return (
    <div className="sw-confetti" aria-hidden="true">
      {Array.from({ length: 60 }, (_, i) => (
        <span
          key={i}
          style={{
            left: `${(i * 37) % 100}%`,
            background: tones[i % tones.length],
            animationDelay: `${((i * 53) % 100) / 50}s`,
            animationDuration: `${2.2 + ((i * 29) % 10) / 6}s`,
          }}
        />
      ))}
    </div>
  );
}

function ResultRow({ result, place, seat, avatar }: { result: RoundResult; place: number; seat: number; avatar?: string }) {
  const t = useTexts(TEXT);
  return (
    <li className={`sw-row sticker ${result.perfect ? 'perfect' : ''} ${result.timedOut ? 'late' : ''}`}>
      <span className={`sw-place ${toneClass(seatTone(seat))}`}>{place}</span>
      <Avatar avatar={avatar} size="4.2vh" decorative />
      <bdi className="name sw-row-name">{result.name}</bdi>
      <span className="sw-row-time">{result.missed ? t.didNotStart : time(t, result.cs)}</span>
      <span className="sw-row-off">
        {result.timedOut ? (result.missed ? '' : t.tooLate) : offText(t, result.offCs)}
      </span>
      <span className="sw-row-points"><bdi dir="ltr">+{result.points}</bdi></span>
    </li>
  );
}

export function StopwatchTv({ view, secondsLeft, players }: TvScreenProps<StopwatchView | null>) {
  const t = useTexts(TEXT);
  // Sounds: a new target, then the results (a fanfare for a PERFECT). No sound on a stop: that would be a clue.
  const play = view?.stage === 'play' ? view : null;
  useSoundCue('whoosh', play ? play.round : null);
  const reveal = view?.stage === 'reveal' ? view : null;
  useSoundCue('fanfare', reveal && reveal.perfect.length > 0 ? reveal.round : null);
  useSoundCue('reveal', reveal && reveal.perfect.length === 0 ? reveal.round : null);

  if (!view) return <main className="sw-tv" />;
  const seatOf = (id: string) => players.find((p) => p.id === id)?.seat ?? 1;
  const avatarOf = (id: string) => players.find((p) => p.id === id)?.avatar;

  if (view.stage === 'intro') {
    return (
      <main className="sw-tv sw-center">
        <section className="sw-how sticker">
          <span className="tag sw-game-tag">
            {t.name} · {t.rounds(view.total)}
          </span>
          <h1>{t.how}</h1>
          <ol>
            {t.howToPlay.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
          <p className="sw-soon">{t.leaderStarts}</p>
        </section>
      </main>
    );
  }

  if (view.stage === 'play') {
    return (
      <main className="sw-tv">
        <Header view={view} />
        <section className="sw-target sticker">
          <p className="sw-label">{t.stopAt}</p>
          <p className="sw-time">
            {seconds(view.target)}
            <small>{t.s}</small>
          </p>
          <p className="sw-note">{t.note}</p>
        </section>
        <ul className="sw-players">
          {view.players.map((p) => (
            <li key={p.id} className={`sw-chip sticker ${p.state}`}>
              <Avatar avatar={avatarOf(p.id)} size="4vh" decorative />
              <bdi className="name">{p.name}</bdi>
              <span className="sw-state">{t.state[p.state]}</span>
            </li>
          ))}
        </ul>
      </main>
    );
  }

  // Results: closest first. Same distance = same place.
  let place = 0;
  let lastKey = '';
  const rows = view.results.map((r, i) => {
    const key = `${r.timedOut}-${Math.abs(r.offCs)}`;
    if (key !== lastKey) place = i + 1;
    lastKey = key;
    return { result: r, place };
  });
  return (
    <main className="sw-tv">
      <Header view={view} />
      {view.perfect.length > 0 && <Confetti />}
      <section className={`sw-banner sticker ${view.perfect.length > 0 ? 'perfect' : ''}`}>
        {view.perfect.length > 0 ? (
          <>
            <p className="sw-perfect">{t.perfect}</p>
            <p className="sw-banner-text">
              <bdi>{view.perfect.join(t.and)}</bdi>
              {t.exactly(time(t, view.target))}
            </p>
          </>
        ) : (
          <p className="sw-banner-text">
            {t.target}
            <strong>{time(t, view.target)}</strong>
          </p>
        )}
      </section>
      <div className="sw-boards">
        <section className="sw-board">
          <h2>{t.thisRound}</h2>
          <ol className="sw-results">
            {rows.map(({ result, place }) => (
              <ResultRow key={result.id} result={result} place={place} seat={seatOf(result.id)} avatar={avatarOf(result.id)} />
            ))}
          </ol>
        </section>
        <section className="sw-board">
          <h2>{t.totalScore}</h2>
          <ol className="sw-results">
            {view.board.map((row, i) => (
              <li key={row.id} className={`sw-row sw-total sticker ${i === 0 && row.score > 0 ? 'leading' : ''}`}>
                <span className={`sw-place ${toneClass(seatTone(seatOf(row.id)))}`}>{1 + view.board.filter((b) => b.score > row.score).length}</span>
                <Avatar avatar={avatarOf(row.id)} size="4.2vh" decorative />
                <bdi className="name sw-row-name">{row.name}</bdi>
                <span className="sw-row-points">{row.score.toLocaleString('en')}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </main>
  );
}
