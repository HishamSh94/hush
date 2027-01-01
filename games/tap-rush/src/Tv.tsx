// Tap Rush on the TV: everything players react to happens here (GO, fake words, colours, numbers).
import { Avatar } from '@hush/theme/avatar';
import type { TvScreenProps } from '@hush/sdk';
import { useSoundCue } from '@hush/sdk/sound';
import type { PlayerInfo } from '@hush/shared';
import { seatTone, toneClass, type Tone } from '@hush/theme';
import { CHALLENGE_INFO, CHALLENGES, type Challenge, type TapRushView } from './types.ts';
import './tapRush.css';
import { arCount, texts, useTexts } from '@hush/sdk/language';

/** The challenges in Arabic. In Arabic rooms the signal is انطلق! (and the fake words are Arabic too). */
const CHALLENGE_AR: Record<Challenge, { name: string; rule: string }> = {
  go: { name: 'انطلق!', rule: 'اضغط لحظة ظهور «انطلق!». إذا ضغطت مبكرًا تخرج!' },
  traps: { name: 'الفخاخ', rule: 'اضغط فقط عند «انطلق!». الكلمات المزيّفة ستحاول خداعك.' },
  colour: { name: 'لونك', rule: 'اضغط فقط عندما يومض التلفاز بلونك أنت.' },
  race: { name: 'سباق الضغط', rule: 'اضغط بأسرع ما يمكن حتى ينتهي الوقت!' },
  count: { name: 'بالضبط', rule: 'اضغط العدد الظاهر بالضبط. لا أكثر ولا أقل!' },
};

export const TEXT = texts(
  {
    name: 'Tap Rush',
    challenge: CHALLENGE_INFO,
    /** Colour names players say out loud (the theme's tones). */
    colour: { coral: 'Red', teal: 'Green', yellow: 'Yellow', lavender: 'Purple' } as Record<Tone, string>,
    intro: 'Every round is a surprise reflex challenge. Watch the TV, tap the button on your phone!',
    round: (n: number, of: number) => `Round ${n} of ${of}`,
    rounds: (n: number) => `${n} rounds`,
    how: 'How to play',
    leaderStarts: 'Ready? The party leader starts the game',
    next: 'Next challenge',
    countRule: (n: number) => `Tap exactly ${n} times. No more, no less!`,
    wait: 'Wait for it…',
    tapped: (n: number, of: number) => `${n} / ${of} tapped`,
    out: 'Out: ',
    comma: ', ',
    tapTapTap: 'TAP TAP TAP!',
    tapExactly: 'Tap exactly',
    times: 'times! ',
    left: (s: number) => `${s} s left`,
    results: (name: string) => `${name} results`,
    numberWas: (n: number) => `: the number was ${n}`,
    // Phone
    letsPlay: "Let's play",
    coming: 'The party leader starts when everyone is ready',
    eyebrow: (n: number, of: number, points: number) => `Round ${n} of ${of} · ${points} points`,
    countRuleShort: (n: number) => `Tap exactly ${n} times!`,
    yourColour: (colour: string) => `Your colour: ${colour}`,
    eyes: 'Eyes on the TV!',
    noPoints: 'No points',
    plus: (n: number) => `+${n} points`,
    joinedLate: 'You joined after this round started',
    final: 'See final results',
    nextRound: 'Next round',
    tap: 'TAP',
    watch: 'Watch the TV!',
    outLabel: 'Out!',
    tricked: 'Tricked! Only tap on GO! Wait for the next round',
    early: 'Too early! Wait for the next round',
    tappedLabel: 'Tapped!',
    waiting: 'Waiting for the others…',
    onlyGo: 'Tap only on GO! Not on the fakes',
    momentGo: 'Tap the moment GO appears on the TV',
    tapOn: (colour: string) => `TAP on ${colour}`,
    onlyColour: 'Tap only when the TV shows your colour',
    tapTap: 'Tap tap tap!',
    exactly: (n: number) => `Exactly ${n} taps. Count in your head!`,
  },
  {
    name: 'اضغط بسرعة',
    challenge: CHALLENGE_AR,
    colour: { coral: 'أحمر', teal: 'أخضر', yellow: 'أصفر', lavender: 'بنفسجي' },
    intro: 'كل جولة تحدٍّ مفاجئ لسرعة ردّ الفعل. انظر إلى التلفاز، واضغط الزر على هاتفك!',
    round: (n, of) => `الجولة ${n} من ${of}`,
    rounds: (n) => arCount(n, 'جولة واحدة', 'جولتان', 'جولات', 'جولة'),
    how: 'طريقة اللعب',
    leaderStarts: 'جاهزون؟ قائد الحفلة يبدأ اللعبة',
    next: 'التحدي التالي',
    countRule: (n) => `اضغط ${arCount(n, 'مرة واحدة', 'مرتين', 'مرات', 'مرة')} بالضبط. لا أكثر ولا أقل!`,
    wait: 'انتظر…',
    tapped: (n, of) => `ضغط ${n} من ${of}`,
    out: 'خرج: ',
    comma: '، ',
    tapTapTap: 'اضغط اضغط اضغط!',
    tapExactly: 'اضغط بالضبط',
    times: 'مرة! ',
    left: (s) => `باقي ${s} ث`,
    results: (name) => `نتائج ${name}`,
    numberWas: (n) => `: الرقم كان ${n}`,
    letsPlay: 'لنلعب',
    coming: 'يبدأ قائد الحفلة عندما يجهز الجميع',
    eyebrow: (n, of, points) => `الجولة ${n} من ${of} · ${arCount(points, 'نقطة واحدة', 'نقطتان', 'نقاط', 'نقطة')}`,
    countRuleShort: (n) => `اضغط ${arCount(n, 'مرة واحدة', 'مرتين', 'مرات', 'مرة')} بالضبط!`,
    yourColour: (colour) => `لونك: ${colour}`,
    eyes: 'عيناك على التلفاز!',
    noPoints: 'بلا نقاط',
    plus: (n) => `+${arCount(n, 'نقطة واحدة', 'نقطتان', 'نقاط', 'نقطة')}`,
    joinedLate: 'دخلت بعد بداية هذه الجولة',
    final: 'النتائج النهائية',
    nextRound: 'الجولة التالية',
    tap: 'اضغط',
    watch: 'انظر إلى التلفاز!',
    outLabel: 'خرجت!',
    tricked: 'خُدعت! اضغط فقط عند «انطلق!». انتظر الجولة التالية',
    early: 'مبكر جدًا! انتظر الجولة التالية',
    tappedLabel: 'ضغطت!',
    waiting: 'ننتظر الآخرين…',
    onlyGo: 'اضغط فقط عند «انطلق!» وليس على الكلمات المزيّفة',
    momentGo: 'اضغط لحظة ظهور «انطلق!» على التلفاز',
    tapOn: (colour) => `اضغط على ${colour}`,
    onlyColour: 'اضغط فقط عندما يعرض التلفاز لونك',
    tapTap: 'اضغط اضغط اضغط!',
    exactly: (n) => `${arCount(n, 'ضغطة واحدة', 'ضغطتان', 'ضغطات', 'ضغطة')} بالضبط. عُدّ في رأسك!`,
  },
);

/** How to play: the intro line, then each challenge with its rule. */
export const howToPlay = (t: (typeof TEXT)['en']) => [t.intro, ...CHALLENGES.map((c) => `${t.challenge[c].name} – ${t.challenge[c].rule}`)];

function Header({ view }: { view: { round: number; total: number; challenge: keyof typeof CHALLENGE_INFO } }) {
  const t = useTexts(TEXT);
  return (
    <header className="tr-bar">
      <span className="tag tr-counter">
        {t.round(view.round, view.total)}
      </span>
      <span className="tag tr-counter">{t.challenge[view.challenge].name}</span>
    </header>
  );
}

/** Who has which colour (for the Your colour challenge). */
function ColourKey({ players }: { players: PlayerInfo[] }) {
  const t = useTexts(TEXT);
  return (
    <ul className="tr-key">
      {players.map((p) => (
        <li key={p.id} className={`tr-key-chip sticker ${toneClass(seatTone(p.seat))}`}>
          <Avatar avatar={p.avatar} size="4vh" decorative />
          <bdi className="name">{p.name}</bdi>
          <span>{t.colour[seatTone(p.seat)]}</span>
        </li>
      ))}
    </ul>
  );
}

export function TapRushTv({ view, secondsLeft, players }: TvScreenProps<TapRushView | null>) {
  const t = useTexts(TEXT);
  // Sounds: each new challenge, GO (and the fake words: a trap for the ears too), each colour, the results.
  const playing = view?.stage === 'play' ? view : null;
  useSoundCue('whoosh', view?.stage === 'announce' ? view.round : null);
  const signal = playing && (playing.challenge === 'go' || playing.challenge === 'traps') ? playing.signal : '';
  useSoundCue('start', signal ? `${playing!.round}-${signal}-${playing!.challenge}` : null);
  useSoundCue('tick', playing?.challenge === 'colour' ? `${playing.round}-${playing.flashNo}` : null);
  useSoundCue('reveal', view?.stage === 'result' ? view.round : null);

  if (!view) return <main className="tr-tv" />;

  if (view.stage === 'intro') {
    return (
      <main className="tr-tv tr-center">
        <section className="tr-how sticker">
          <span className="tag tr-counter">
            {t.name} · {t.rounds(view.total)}
          </span>
          <h1>{t.how}</h1>
          <ul>
            {howToPlay(t).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <p className="tr-soon">{t.leaderStarts}</p>
        </section>
      </main>
    );
  }

  if (view.stage === 'announce') {
    const info = t.challenge[view.challenge];
    return (
      <main className="tr-tv">
        <Header view={view} />
        <section className="tr-stage sticker tone-yellow tr-announce">
          <p className="tr-next">{t.next}</p>
          <p className="tr-big">{info.name}</p>
          <p className="tr-rule">
            {view.challenge === 'count' ? t.countRule(view.target ?? 0) : info.rule}
          </p>
        </section>
        {view.challenge === 'colour' && <ColourKey players={players} />}
      </main>
    );
  }

  if (view.stage === 'play') {
    if (view.challenge === 'go' || view.challenge === 'traps') {
      // Fake words look exactly like GO!: read the word, not the colour.
      const shown = view.signal !== '';
      return (
        <main className="tr-tv">
          <Header view={view} />
          <section className={`tr-stage sticker ${shown ? 'tr-go' : 'tone-lavender'}`} aria-live="assertive">
            {shown ? <p className="tr-huge">{view.signal}</p> : <p className="tr-wait">{t.wait}</p>}
          </section>
          <footer className="tr-foot">
            <span>
              {t.tapped(view.tapped, view.players - view.out.length)}
            </span>
            {view.out.length > 0 && (
              <span className="tr-out">
                {t.out}
                <bdi>{view.out.join(t.comma)}</bdi>
              </span>
            )}
          </footer>
        </main>
      );
    }

    if (view.challenge === 'colour') {
      return (
        <main className="tr-tv">
          <Header view={view} />
          <section className={`tr-stage sticker tr-flash ${toneClass(view.flash)}`} key={view.flashNo} aria-live="assertive">
            <p className="tr-huge">{t.colour[view.flash]}</p>
          </section>
          <ColourKey players={players} />
        </main>
      );
    }

    if (view.challenge === 'race') {
      const most = Math.max(10, ...view.taps.map((x) => x.count));
      return (
        <main className="tr-tv">
          <Header view={view} />
          <p className="tr-race-title">
            {t.tapTapTap}
            {secondsLeft !== null && <span className="tr-seconds">{secondsLeft}</span>}
          </p>
          <ol className="tr-bars">
            {view.taps.map((x) => {
              const seat = players.find((p) => p.id === x.id)?.seat ?? 1;
              return (
                <li key={x.id}>
                  <span className="tr-bar-who">
                    <Avatar avatar={players.find((p) => p.id === x.id)?.avatar} size="4vh" decorative />
                    <bdi className="name tr-bar-name">{x.name}</bdi>
                  </span>
                  <span className="tr-bar-track">
                    <span className={`tr-bar-fill ${toneClass(seatTone(seat))}`} style={{ width: `${(x.count / most) * 100}%` }} />
                  </span>
                  <span className="tr-bar-count">{x.count}</span>
                </li>
              );
            })}
          </ol>
        </main>
      );
    }

    return (
      <main className="tr-tv">
        <Header view={view} />
        <section className="tr-stage sticker tone-teal">
          <p className="tr-next">{t.tapExactly}</p>
          <p className="tr-huge">{(view as { target: number }).target}</p>
          <p className="tr-rule">
            {t.times}
            {secondsLeft !== null && t.left(secondsLeft)}
          </p>
        </section>
      </main>
    );
  }

  // Results
  return (
    <main className="tr-tv">
      <Header view={view} />
      <h2 className="tr-results-title">
        {t.results(t.challenge[view.challenge].name)}
        {view.target ? t.numberWas(view.target) : ''}
      </h2>
      <ol className={`tr-results ${view.rows.length > 6 ? 'two' : ''}`} style={view.rows.length > 6 ? { gridTemplateRows: `repeat(${Math.ceil(view.rows.length / 2)}, auto)` } : undefined}>
        {view.rows.map((row) => {
          const seat = players.find((p) => p.id === row.id)?.seat ?? 1;
          return (
            <li key={row.id} className={`tr-row sticker ${row.place === 1 && row.points > 0 ? 'first' : ''}`}>
              <span className={`tr-place ${toneClass(seatTone(seat))}`}>{row.place}</span>
              <Avatar avatar={players.find((p) => p.id === row.id)?.avatar} size="5vh" decorative />
              <bdi className="name">{row.name}</bdi>
              <span className="tr-detail">{row.detail}</span>
              <span className="tr-points">+{row.points}</span>
            </li>
          );
        })}
      </ol>
    </main>
  );
}
