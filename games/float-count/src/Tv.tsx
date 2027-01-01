// Don't Blink on the TV: the objects jump here. The phones only have the button.
import { useEffect, useRef, useState } from 'react';
import { Avatar } from '@hush/theme/avatar';
import type { TvScreenProps } from '@hush/sdk';
import { useSoundCue } from '@hush/sdk/sound';
import { arCount, texts, useTexts } from '@hush/sdk/language';
import { ObjectPicture } from './Objects.tsx';
import type { CountRow, FloatCountView, Flyer, Kind, Level, Mode, ResultRow, Surprise } from './types.ts';
import './floatCount.css';

export const TEXT = texts(
  {
    name: "Don't Blink",
    kind: {
      balloon: 'Balloon', rocket: 'Rocket', butterfly: 'Butterfly', fish: 'Fish', umbrella: 'Umbrella',
      star: 'Star', duck: 'Duck', icecream: 'Ice cream', ghost: 'Ghost', cactus: 'Cactus',
      car: 'Car', crown: 'Crown',
    } as Record<Kind, string>,
    how: 'How to play',
    rules: [
      'Everyone gets their own object',
      'Objects jump up on the TV and drop back, up to 4 together',
      'Tap your phone once for each one of yours. It jumps twice before it is gone? Still one!',
      'Crossed out ✕: do not tap. With ×2: tap twice',
      'Watch out for surprises! The closer your count, the more points',
    ],
    rounds: (n: number) => (n === 1 ? '1 round' : `${n} rounds`),
    round: (n: number, of: number) => `Round ${n} of ${of}`,
    leaderStarts: 'Ready? The party leader starts the game',
    whose: 'Remember your object!',
    mode: {
      1: 'Warm-up: just count',
      2: 'Tricks are on! ✕ = do not tap · ×2 = tap twice',
      3: 'Chaos! All the tricks, and your object will change',
    } as Record<Mode, string>,
    surprise: {
      dark: 'Lights out!', clouds: 'Clouds! Look up!', upside: 'Upside down!', tiny: 'Tiny time!', burst: 'All at once!',
    } as Record<Surprise, string>,
    switch: 'SWITCH!',
    switchHow: 'You have a new object. Keep counting from your number!',
    countUp: 'Count with us!',
    level: { 1: 'Slow', 2: 'Faster!', 3: 'Fastest!' } as Record<Level, string>,
    results: 'Who counted right?',
    perfects: (n: number) => (n === 0 ? 'Nobody was perfect this time' : n === 1 ? '1 perfect count!' : `${n} perfect counts!`),
    flew: (n: number) => `${n} objects jumped`,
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
    marks: '✕ = do not tap · ×2 = tap twice',
    newOne: 'Now count this one',
    goOnFrom: (n: number) => `Keep going from ${n}`,
    youSay: 'You counted',
    eyes: 'Eyes on the TV!',
    tap: 'TAP',
    joinedLate: 'This round has already started. You are in the next one!',
    joinedLast: 'This round has already started. You play in the next game!',
    final: 'See final results',
    nextRound: 'Next round',
    points: (n: number) => (n === 0 ? 'No points' : `+${n} points`),
  },
  {
    // \u2066…\u2069 keeps ×2 in that order inside Arabic, as on the TV's badge.
    name: 'لا ترمش',
    kind: {
      balloon: 'بالون', rocket: 'صاروخ', butterfly: 'فراشة', fish: 'سمكة', umbrella: 'مظلة',
      star: 'نجمة', duck: 'بطة', icecream: 'آيس كريم', ghost: 'شبح', cactus: 'صبّار',
      car: 'سيارة', crown: 'تاج',
    },
    how: 'طريقة اللعب',
    rules: [
      'لكل لاعب شيء خاص به',
      'الأشياء تقفز على التلفاز ثم تسقط، حتى 4 معًا',
      'اضغط على هاتفك مرة لكل واحد لك. قفز مرتين قبل أن يختفي؟ يُحسب واحدًا!',
      'عليه علامة ✕: لا تضغط. عليه \u2066×2\u2069: اضغط مرتين',
      'انتبه للمفاجآت! كلما اقترب عدّك من الصحيح زادت نقاطك',
    ],
    rounds: (n) => arCount(n, 'جولة واحدة', 'جولتان', 'جولات', 'جولة'),
    round: (n, of) => `الجولة ${n} من ${of}`,
    leaderStarts: 'جاهزون؟ قائد الحفلة يبدأ اللعبة',
    whose: 'تذكّر الشيء الخاص بك!',
    mode: {
      1: 'للإحماء: عُدّ فقط',
      2: 'بدأت الخدع! ✕ = لا تضغط · \u2066×2\u2069 = اضغط مرتين',
      3: 'فوضى! كل الخدع، والشيء الخاص بك سيتغيّر',
    },
    surprise: {
      dark: 'انطفأت الأنوار!', clouds: 'غيوم! انظر إلى الأعلى!', upside: 'بالمقلوب!', tiny: 'كل شيء صغير!', burst: 'كلها معًا!',
    },
    switch: 'تبديل!',
    switchHow: 'لديك شيء جديد. أكمل العدّ من رقمك!',
    countUp: 'عُدّوا معنا!',
    level: { 1: 'بطيء', 2: 'أسرع!', 3: 'الأسرع!' },
    results: 'من عدّ بشكل صحيح؟',
    perfects: (n) => (n === 0 ? 'لا أحد عدّ بلا خطأ هذه المرة' : `${arCount(n, 'لاعب واحد', 'لاعبان', 'لاعبين', 'لاعبًا')} بلا أي خطأ!`),
    flew: (n) => `عدد كل ما قفز: ${n}`,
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
    marks: '✕ = لا تضغط · \u2066×2\u2069 = اضغط مرتين',
    newOne: 'عُدّ هذا الآن',
    goOnFrom: (n) => `أكمل من ${n}`,
    youSay: 'عدّك',
    eyes: 'عيناك على التلفاز!',
    tap: 'اضغط',
    joinedLate: 'بدأت هذه الجولة قبل دخولك. ستلعب في الجولة التالية!',
    joinedLast: 'بدأت هذه الجولة قبل دخولك. ستلعب في اللعبة التالية!',
    final: 'النتائج النهائية',
    nextRound: 'الجولة التالية',
    points: (n) => (n === 0 ? 'بلا نقاط' : `+${arCount(n, 'نقطة واحدة', 'نقطتان', 'نقاط', 'نقطة')}`),
  },
);

/** How far along its jump (0 = out of sight, 1 = the top) at each moment `p` (0..1), like a ball thrown up. */
function height(p: number, twice: boolean) {
  if (!twice) return 4 * p * (1 - p);
  if (p < 0.3) return 1 - (1 - p / 0.3) ** 2;
  if (p < 0.5) return 1 - 0.55 * ((p - 0.3) / 0.2) ** 2; // drops to halfway, always in sight
  if (p < 0.7) return 0.45 + 0.45 * (1 - (1 - (p - 0.5) / 0.2) ** 2);
  return 0.9 * (1 - ((p - 0.7) / 0.3) ** 2);
}
const MOMENTS = Array.from({ length: 21 }, (_, i) => i / 20);

/**
 * One object jumping up and dropping back. Moved with the browser's own animation (smooth on slow TVs), not with CSS:
 * a TV set to "less motion" switches CSS animations off, and then there would be nothing to count.
 */
function FlyingObject({ flyer, paused }: { flyer: Flyer; paused: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const motion = useRef<Animation | null>(null);
  const [first] = useState(flyer);
  useEffect(() => {
    const side = first.id % 2 ? 1 : -1;
    const at = (p: number) => {
      const y = height(p, first.move === 'twice') * first.up * (first.drop ? 1 : -1);
      const turn = first.move === 'spin' ? ` rotate(${p * 720 * side}deg)` : '';
      return `translate(${(p - 0.5) * side * 3}vh, ${y}vh)${turn}${first.tiny ? ' scale(0.55)' : ''}`;
    };
    const animation = ref.current?.animate?.(MOMENTS.map((p) => ({ transform: at(p) })), { duration: first.ms, fill: 'both' });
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
    <span ref={ref} className={`fc-flyer ${first.drop ? 'drop' : ''}`} style={{ left: `${first.x}%` }}>
      <ObjectPicture kind={first.kind} />
      {first.mark === 'fake' && (
        <svg className="fc-fake" viewBox="0 0 100 100" aria-hidden="true">
          <path d="M16 16 L84 84 M84 16 L16 84" />
          <path d="M16 16 L84 84 M84 16 L16 84" />
        </svg>
      )}
      {first.mark === 'gold' && <b className="fc-gold">×2</b>}
    </span>
  );
}

/** The clouds that hide the lower half: only the top of a jump can be seen. */
const Clouds = () => (
  <svg className="fc-clouds" viewBox="0 0 160 50" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 50 V12 Q8 2 20 8 Q30 -2 44 6 Q56 0 66 8 Q78 -2 92 6 Q104 0 114 8 Q126 -2 140 6 Q152 0 160 10 V50 Z" />
  </svg>
);

/** The room counts up together: the big number stops at each player's right number. */
function CountingRow({ row, step, avatar }: { row: CountRow; step: number; avatar?: string }) {
  const t = useTexts(TEXT);
  const done = row.real !== null;
  return (
    <li className={`fc-row sticker ${done ? (row.real === row.counted ? 'perfect' : 'stopped') : ''}`}>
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
        {row.real ?? step}
        {!done && '…'}
      </span>
      <span className="fc-verdict">
        <b>{row.real === null ? '' : row.real === row.counted ? t.perfect : t.off(row.counted - row.real)}</b>
      </span>
    </li>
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
  useSoundCue('start', view?.stage === 'ready' || view?.stage === 'switch' ? `${view.round}-${view.stage}` : null);
  useSoundCue('whoosh', view?.stage === 'fly' ? `${view.round}-${view.level}-${view.surprise}` : null);
  useSoundCue('tick', view?.stage === 'count' && view.step > 0 ? view.step : null);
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

  if (view.stage === 'ready' || view.stage === 'switch') {
    const swap = view.stage === 'switch';
    return (
      <main className={`fc-tv ${swap ? 'fc-switch' : ''}`}>
        <header className="fc-bar">
          <span className="tag fc-tag">{t.round(view.round, view.total)}</span>
          {secondsLeft !== null && <span className="tag fc-tag">{secondsLeft}</span>}
        </header>
        <h1 className="fc-title">
          {swap ? t.switch : t.whose} <span className="fc-perfects">{swap ? t.switchHow : t.mode[view.mode]}</span>
        </h1>
        <ul className={`fc-owners ${players.length > 10 ? 'many' : ''}`}>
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
      <main className={`fc-tv fc-sky ${view.surprise ? `is-${view.surprise}` : ''}`}>
        <header className="fc-bar">
          <span className="tag fc-tag">{t.round(view.round, view.total)}</span>
          <span className={`tag fc-tag fc-level-${view.surprise ? 3 : view.level}`}>
            {view.surprise ? t.surprise[view.surprise] : t.level[view.level]}
          </span>
        </header>
        {/* Left to right in both languages: the places are the same, and nothing here is text. */}
        <div className="fc-air" dir="ltr">
          {view.flyers.map((f) => (
            <FlyingObject key={`${view.round}-${f.id}`} flyer={f} paused={paused} />
          ))}
        </div>
        {view.surprise === 'clouds' && <Clouds />}
        {view.surprise && view.flyers.length === 0 && <h1 className="fc-banner sticker">{t.surprise[view.surprise]}</h1>}
      </main>
    );
  }

  if (view.stage === 'count') {
    return (
      <main className="fc-tv">
        <header className="fc-bar">
          <span className="tag fc-tag">{t.round(view.round, view.total)}</span>
        </header>
        <h1 className="fc-title">
          {t.countUp} <span className="fc-step">{view.step}</span>
        </h1>
        <ol className={`fc-results ${view.rows.length > 5 ? 'two' : ''}`}>
          {view.rows.map((row) => (
            <CountingRow key={row.id} row={row} step={view.step} avatar={players.find((p) => p.id === row.id)?.avatar} />
          ))}
        </ol>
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
