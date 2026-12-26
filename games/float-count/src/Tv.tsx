// Float Count on the TV: the objects float up here. The phones only have the button.
import { useEffect, useRef, useState } from 'react';
import { Avatar } from '@hush/theme/avatar';
import type { TvScreenProps } from '@hush/sdk';
import { useSoundCue } from '@hush/sdk/sound';
import { arCount, texts, useTexts } from '@hush/sdk/language';
import { ObjectPicture } from './Objects.tsx';
import type { FloatCountView, Flyer, Kind, Level, ResultRow } from './types.ts';
import './floatCount.css';

export const TEXT = texts(
  {
    name: 'Float Count',
    kind: {
      balloon: 'Balloon', rocket: 'Rocket', butterfly: 'Butterfly', fish: 'Fish', umbrella: 'Umbrella',
      star: 'Star', duck: 'Duck', icecream: 'Ice cream', ghost: 'Ghost', cactus: 'Cactus',
    } as Record<Kind, string>,
    how: 'How to play',
    rules: [
      'Everyone gets their own object',
      'Objects float up the TV: slowly at first, then faster and faster',
      'Tap your phone once for each one of yours',
      'Two can come up together. Two of yours? Tap twice!',
      'The closer your count, the more points. Perfect: 500',
    ],
    rounds: (n: number) => (n === 1 ? '1 round' : `${n} rounds`),
    round: (n: number, of: number) => `Round ${n} of ${of}`,
    leaderStarts: 'Ready? The party leader starts the game',
    whose: 'Remember your object!',
    level: { 1: 'Slow', 2: 'Faster!', 3: 'Fastest!' } as Record<Level, string>,
    results: 'Who counted right?',
    perfects: (n: number) => (n === 0 ? 'Nobody was perfect this time' : n === 1 ? '1 perfect count!' : `${n} perfect counts!`),
    flew: (n: number) => `${n} objects floated by`,
    counted: 'Counted',
    real: 'There were',
    perfect: 'Perfect!',
    off: (n: number) => `${Math.abs(n)} too ${n > 0 ? 'many' : 'few'}`,
    plus: (n: number) => `+${n}`,
    // Phone
    letsPlay: "Let's play",
    coming: 'The party leader starts when everyone is ready',
    eyebrow: (n: number, of: number, points: number) => `Round ${n} of ${of} · ${points} points`,
    yours: 'This one is yours',
    tapEach: 'Tap once each time you see it on the TV',
    eyes: 'Eyes on the TV!',
    tap: 'TAP',
    joinedLate: 'This round has already started. You are in the next one!',
    joinedLast: 'This round has already started. You play in the next game!',
    final: 'See final results',
    nextRound: 'Next round',
    points: (n: number) => (n === 0 ? 'No points' : `+${n} points`),
  },
  {
    name: 'عُدّها!',
    kind: {
      balloon: 'بالون', rocket: 'صاروخ', butterfly: 'فراشة', fish: 'سمكة', umbrella: 'مظلة',
      star: 'نجمة', duck: 'بطة', icecream: 'آيس كريم', ghost: 'شبح', cactus: 'صبّار',
    },
    how: 'طريقة اللعب',
    rules: [
      'لكل لاعب شيء خاص به',
      'الأشياء تطير إلى أعلى التلفاز: ببطء أولًا، ثم أسرع فأسرع',
      'اضغط على هاتفك مرة كلما ظهر الشيء الخاص بك',
      'قد يظهر اثنان معًا. كلاهما لك؟ اضغط مرتين!',
      'كلما اقترب عدّك من الصحيح زادت نقاطك. العدّ بلا خطأ: 500 نقطة',
    ],
    rounds: (n) => arCount(n, 'جولة واحدة', 'جولتان', 'جولات', 'جولة'),
    round: (n, of) => `الجولة ${n} من ${of}`,
    leaderStarts: 'جاهزون؟ قائد الحفلة يبدأ اللعبة',
    whose: 'تذكّر الشيء الخاص بك!',
    level: { 1: 'بطيء', 2: 'أسرع!', 3: 'الأسرع!' },
    results: 'من عدّ بشكل صحيح؟',
    perfects: (n) => (n === 0 ? 'لا أحد عدّ بلا خطأ هذه المرة' : `${arCount(n, 'لاعب واحد', 'لاعبان', 'لاعبين', 'لاعبًا')} بلا أي خطأ!`),
    flew: (n) => `عدد كل ما طار: ${n}`,
    counted: 'العدّ',
    real: 'الصحيح',
    perfect: 'بلا خطأ!',
    off: (n) => (n > 0 ? `زيادة ${n}` : `نقص ${-n}`),
    plus: (n) => `+${n}`,
    letsPlay: 'لنلعب',
    coming: 'يبدأ قائد الحفلة عندما يجهز الجميع',
    eyebrow: (n, of, points) => `الجولة ${n} من ${of} · ${arCount(points, 'نقطة واحدة', 'نقطتان', 'نقاط', 'نقطة')}`,
    yours: 'هذا لك',
    tapEach: 'اضغط مرة كلما رأيته على التلفاز',
    eyes: 'عيناك على التلفاز!',
    tap: 'اضغط',
    joinedLate: 'بدأت هذه الجولة قبل دخولك. ستلعب في الجولة التالية!',
    joinedLast: 'بدأت هذه الجولة قبل دخولك. ستلعب في اللعبة التالية!',
    final: 'النتائج النهائية',
    nextRound: 'الجولة التالية',
    points: (n) => (n === 0 ? 'بلا نقاط' : `+${arCount(n, 'نقطة واحدة', 'نقطتان', 'نقاط', 'نقطة')}`),
  },
);

/**
 * One object on its way up. Moved with the browser's own animation (smooth on slow TVs), not with CSS: a TV set to
 * "less motion" switches CSS animations off, and then there would be nothing to count.
 */
function FlyingObject({ flyer, paused }: { flyer: Flyer; paused: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const motion = useRef<Animation | null>(null);
  const [first] = useState(flyer);
  useEffect(() => {
    const sway = first.id % 2 ? 1 : -1;
    const at = (part: number) => `translate(${Math.sin(part * Math.PI * 2) * sway * 1.6}vh, ${-124 * part}vh)`;
    const animation = ref.current?.animate?.(
      [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1].map((part) => ({ transform: at(part) })),
      { duration: first.ms, fill: 'both' },
    );
    if (!animation) return;
    animation.currentTime = first.age;
    motion.current = animation;
    return () => animation.cancel();
  }, [first]);
  useEffect(() => {
    const animation = motion.current;
    if (!animation || animation.playState === 'finished') return;
    if (paused) animation.pause();
    else animation.play();
  }, [paused]);
  return (
    <span ref={ref} className="fc-flyer" style={{ left: `${first.x}%` }}>
      <ObjectPicture kind={first.kind} />
    </span>
  );
}

function Row({ row, avatar }: { row: ResultRow; avatar?: string }) {
  const t = useTexts(TEXT);
  const off = row.counted - row.real;
  return (
    <li className={`fc-row sticker ${off === 0 ? 'perfect' : ''}`}>
      <ObjectPicture kind={row.kind} className="fc-row-picture" />
      <span className="fc-who">
        <Avatar avatar={avatar} size="4.6vh" decorative />
        <bdi className="name">{row.name}</bdi>
      </span>
      <span className="fc-number">
        <small>{t.counted}</small>
        {row.counted}
      </span>
      <span className="fc-number">
        <small>{t.real}</small>
        {row.real}
      </span>
      <span className="fc-verdict">
        <b>{off === 0 ? t.perfect : t.off(off)}</b>
        <span dir="ltr">{t.plus(row.points)}</span>
      </span>
    </li>
  );
}

export function FloatCountTv({ view, players, secondsLeft, paused = false }: TvScreenProps<FloatCountView | null>) {
  const t = useTexts(TEXT);
  useSoundCue('start', view?.stage === 'ready' ? view.round : null);
  useSoundCue('whoosh', view?.stage === 'fly' ? `${view.round}-${view.level}` : null);
  useSoundCue('reveal', view?.stage === 'result' ? view.round : null);

  if (!view) return <main className="fc-tv" />;

  if (view.stage === 'intro') {
    return (
      <main className="fc-tv fc-center">
        <section className="fc-how sticker">
          <span className="tag fc-tag">
            {t.name} · {t.rounds(view.total)}
          </span>
          <h1>{t.how}</h1>
          <ul>
            {t.rules.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <p className="fc-soon">{t.leaderStarts}</p>
        </section>
      </main>
    );
  }

  if (view.stage === 'ready') {
    return (
      <main className="fc-tv">
        <header className="fc-bar">
          <span className="tag fc-tag">{t.round(view.round, view.total)}</span>
          {secondsLeft !== null && <span className="tag fc-tag">{secondsLeft}</span>}
        </header>
        <h1 className="fc-title">{t.whose}</h1>
        <ul className="fc-owners">
          {players
            .filter((p) => view.owners[p.id])
            .map((p) => (
              <li key={p.id} className="fc-owner sticker">
                <ObjectPicture kind={view.owners[p.id]!} className="fc-owner-picture" />
                <span className="fc-who">
                  <Avatar avatar={p.avatar} size="4.6vh" decorative />
                  <bdi className="name">{p.name}</bdi>
                </span>
              </li>
            ))}
        </ul>
      </main>
    );
  }

  if (view.stage === 'fly') {
    return (
      <main className="fc-tv fc-sky">
        <header className="fc-bar">
          <span className="tag fc-tag">{t.round(view.round, view.total)}</span>
          <span className={`tag fc-tag fc-level-${view.level}`}>{t.level[view.level]}</span>
        </header>
        {/* Left to right in both languages: the places are the same, and nothing here is text. */}
        <div className="fc-air" dir="ltr">
          {view.flyers.map((f) => (
            <FlyingObject key={`${view.round}-${f.id}`} flyer={f} paused={paused} />
          ))}
        </div>
      </main>
    );
  }

  const perfect = view.rows.filter((r) => r.counted === r.real).length;
  return (
    <main className="fc-tv">
      <header className="fc-bar">
        <span className="tag fc-tag">{t.round(view.round, view.total)}</span>
        <span className="tag fc-tag">{t.flew(view.flew)}</span>
      </header>
      <h1 className="fc-title">
        {t.results} <span className="fc-perfects">{t.perfects(perfect)}</span>
      </h1>
      <ol className={`fc-results ${view.rows.length > 5 ? 'two' : ''}`}>
        {view.rows.map((row) => (
          <Row key={row.id} row={row} avatar={players.find((p) => p.id === row.id)?.avatar} />
        ))}
      </ol>
    </main>
  );
}
