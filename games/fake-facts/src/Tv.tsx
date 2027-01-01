// Fake Facts on the TV: the fact with a gap, who has written, the answers to vote on,
// then every answer at once (the real one marked, who wrote and who picked each), and the scoreboard.
// Everything is in the room's language; the fact and the answers read in their own direction.
import { Avatar } from '@hush/theme/avatar';
import type { TvScreenProps } from '@hush/sdk';
import { useSoundCue } from '@hush/sdk/sound';
import type { PlayerInfo } from '@hush/shared';
import { TONES, seatTone, toneClass } from '@hush/theme';
import { FOOL_POINTS, TRUTH_POINTS, placeOf, type Dir, type FactsView, type Person } from './types.ts';
import './fakeFacts.css';
import { arCount, texts, useTexts } from '@hush/sdk/language';

export const TEXT = texts(
  {
    name: 'Fake Facts',
    and: ' and ',
    comma: ', ',
    round: (n: number, of: number) => `Round ${n} of ${of}`,
    double: 'Double points!',
    secondsLeft: (s: number) => `${s} seconds left`,
    howToPlay: [
      'The TV shows a strange but TRUE fact, with a word missing',
      'On your phone, write a fake answer that sounds real',
      'All the answers appear together. Vote for the one you think is the real one (not your own!)',
      `+${TRUTH_POINTS} points for finding the real answer`,
      `+${FOOL_POINTS} points for every friend who picks your fake`,
    ],
    rounds: (n: number) => `${n} rounds`,
    how: 'How to play',
    doubleLast: 'Double points in the last round! ',
    leaderStarts: 'Ready? The party leader starts the game',
    wrote: (n: number, of: number) => `${n} / ${of} wrote`,
    writeNote: 'Write a fake answer on your phone. Make it believable!',
    voted: (n: number, of: number) => `${n} / ${of} voted`,
    voteNote: 'Which one is real? Vote on your phone',
    real: '✓ Real answer',
    found: (points: number) => `Found it · +${points} each`,
    nobody: 'Nobody found it!',
    fakeBy: 'Fake by ',
    byGame: 'Added by the game',
    scoreboard: 'Scoreboard',
    nextHint: 'The party leader taps Next to continue',
    // Phone
    letsPlay: "Let's play",
    coming: 'The party leader starts when everyone is ready',
    doublePoints: ' · double points',
    yourFake: 'Your fake answer',
    sent: 'Sent! Waiting for the others…',
    votedFor: 'You voted for',
    waiting: 'Waiting for the others…',
    whichReal: 'Which one is real?',
    ownFake: 'Your fake',
    youFound: 'You found it!',
    fooled: 'Fooled!',
    noVote: 'No vote',
    fooledN: (n: number) => `Your fake fooled ${n} ${n === 1 ? 'player' : 'players'}`,
    gained: (n: number) => `+${n} points this round`,
    final: 'See final results',
    showScores: 'Show scores',
    watch: 'Watch the TV!',
    after: (n: number, of: number) => `After round ${n} of ${of}`,
    place: (place: number) => `You're ${['', '1st', '2nd', '3rd'][place] ?? `${place}th`}`,
    points: (n: number) => `${n} points`,
    nextRound: 'Next round',
    waitLeader: 'Waiting for the leader to continue…',
    truth: "That's the real answer! Write a fake one.",
    notAllowed: "Let's keep it friendly. Try another one.",
    tooLong: (n: number) => `Too long: up to ${n} characters.`,
    inArabic: 'Write it in Arabic letters.',
    inEnglish: 'Write it in English letters.',
    yourFakeLabel: 'Your fake answer',
    arabicOnly: ' · Arabic letters only',
    englishOnly: ' · English letters only',
    send: 'Send',
  },
  {
    name: 'حقيقة ولا خرط؟',
    and: ' و',
    comma: '، ',
    round: (n, of) => `الجولة ${n} من ${of}`,
    double: 'نقاط مضاعفة!',
    secondsLeft: (s) => `باقي ${arCount(s, 'ثانية واحدة', 'ثانيتان', 'ثوانٍ', 'ثانية')}`,
    howToPlay: [
      'يعرض التلفاز معلومة غريبة لكنها حقيقية، تنقصها كلمة',
      'اكتب على هاتفك إجابة مزيّفة تبدو حقيقية',
      'تظهر كل الإجابات معًا. صوّت للإجابة التي تظنها الحقيقية (وليس إجابتك!)',
      `+${TRUTH_POINTS} نقطة إذا وجدت الإجابة الحقيقية`,
      `+${FOOL_POINTS} نقطة عن كل صديق يختار إجابتك المزيّفة`,
    ],
    rounds: (n) => arCount(n, 'جولة واحدة', 'جولتان', 'جولات', 'جولة'),
    how: 'طريقة اللعب',
    doubleLast: 'نقاط مضاعفة في الجولة الأخيرة! ',
    leaderStarts: 'جاهزون؟ قائد الحفلة يبدأ اللعبة',
    wrote: (n, of) => `كتب ${n} من ${of}`,
    writeNote: 'اكتب إجابة مزيّفة على هاتفك، واجعلها مقنعة!',
    voted: (n, of) => `صوّت ${n} من ${of}`,
    voteNote: 'أيّها الحقيقية؟ صوّت من هاتفك',
    real: '✓ الإجابة الحقيقية',
    found: (points) => `وجدوها · +${points} لكلٍّ منهم`,
    nobody: 'لم يجدها أحد!',
    fakeBy: 'مزيّفة من ',
    byGame: 'أضافتها اللعبة',
    scoreboard: 'النتائج',
    nextHint: 'يضغط قائد الحفلة "التالي" للمتابعة',
    letsPlay: 'لنلعب',
    coming: 'يبدأ قائد الحفلة عندما يجهز الجميع',
    doublePoints: ' · نقاط مضاعفة',
    yourFake: 'إجابتك المزيّفة',
    sent: 'أُرسلت! ننتظر الآخرين…',
    votedFor: 'صوّتّ لـ',
    waiting: 'ننتظر الآخرين…',
    whichReal: 'أيّها الحقيقية؟',
    ownFake: 'إجابتك',
    youFound: 'وجدتها!',
    fooled: 'خُدعت!',
    noVote: 'لم تصوّت',
    fooledN: (n) => `إجابتك خدعت ${arCount(n, 'لاعبًا واحدًا', 'لاعبَين', 'لاعبين', 'لاعبًا')}`,
    gained: (n) => `+${arCount(n, 'نقطة واحدة', 'نقطتان', 'نقاط', 'نقطة')} في هذه الجولة`,
    final: 'النتائج النهائية',
    showScores: 'اعرض النتائج',
    watch: 'انظر إلى التلفاز!',
    after: (n, of) => `بعد الجولة ${n} من ${of}`,
    place: (place) => `أنت في المركز ${['', 'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر'][place] ?? place}`,
    points: (n) => arCount(n, 'نقطة واحدة', 'نقطتان', 'نقاط', 'نقطة'),
    nextRound: 'الجولة التالية',
    waitLeader: 'ننتظر القائد ليتابع…',
    truth: 'هذه هي الإجابة الحقيقية! اكتب إجابة مزيّفة.',
    notAllowed: 'لنُبقِها لطيفة. جرّب إجابة أخرى.',
    tooLong: (n) => `طويلة جدًا: حتى ${n} حرفًا.`,
    inArabic: 'اكتبها بحروف عربية.',
    inEnglish: 'اكتبها بحروف إنجليزية.',
    yourFakeLabel: 'إجابتك المزيّفة',
    arabicOnly: ' · حروف عربية فقط',
    englishOnly: ' · حروف إنجليزية فقط',
    send: 'أرسل',
  },
);

/** The fact with its gap drawn as a blank, or filled with `fill`. */
export function Fact({ text, dir, fill }: { text: string; dir: Dir; fill?: string }) {
  const [before, after] = text.split('___');
  return (
    <p className="ff-fact" dir={dir}>
      {before}
      <span className={`ff-gap ${fill ? 'filled' : ''}`}>{fill ?? '   '}</span>
      {after}
    </p>
  );
}

/** Names as one line: "Ali, Sara and Omar". */
function namesOf(people: Person[], t: { and: string; comma: string }) {
  return people.map((p, i) => (
    <span key={p.id}>
      {i > 0 && (i === people.length - 1 ? t.and : t.comma)}
      <bdi>{p.name}</bdi>
    </span>
  ));
}

function Header({ view, right }: { view: { number: number; total: number; double: boolean }; right?: React.ReactNode }) {
  const t = useTexts(TEXT);
  return (
    <header className="ff-bar">
      <span className="tag ff-counter">
        {t.round(view.number, view.total)}
      </span>
      {view.double && <span className="tag ff-double">{t.double}</span>}
      {right}
    </header>
  );
}

function Timer({ seconds }: { seconds: number | null }) {
  const t = useTexts(TEXT);
  return (
    <span className="ff-timer sticker" aria-label={t.secondsLeft(seconds ?? 0)}>
      {seconds}
    </span>
  );
}

export function FakeFactsTv({ view, secondsLeft, players }: TvScreenProps<FactsView | null>) {
  const t = useTexts(TEXT);
  // Sounds: a new fact to fake, voting opens, then the truth is shown.
  useSoundCue('whoosh', view?.stage === 'write' ? view.number : null);
  useSoundCue('start', view?.stage === 'vote' ? view.number : null);
  useSoundCue('reveal', view?.stage === 'reveal' ? view.number : null);
  if (!view) return <main className="ff-tv" />;
  const avatarOf = (id: string) => players.find((p) => p.id === id)?.avatar;

  if (view.stage === 'intro') {
    return (
      <main className="ff-tv ff-center">
        <section className="ff-how-card sticker">
          <span className="tag ff-game-tag">
            {t.name} · {view.title !== t.name && (
              <>
                <bdi dir={view.dir}>{view.title}</bdi> ·{' '}
              </>
            )}
            {t.rounds(view.total)}
          </span>
          <h1>{t.how}</h1>
          <ol className="ff-how">
            {t.howToPlay.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
          <p className="ff-note">
            {view.doubleLast && t.doubleLast}
            {t.leaderStarts}
          </p>
        </section>
      </main>
    );
  }

  if (view.stage === 'write') {
    return (
      <main className="ff-tv">
        <Header
          view={view}
          right={
            <>
              <span className="ff-progress">
                {t.wrote(view.done.length, view.players)}
              </span>
              <Timer seconds={secondsLeft} />
            </>
          }
        />
        <section className="ff-card sticker big">
          <Fact text={view.prompt} dir={view.dir} />
        </section>
        <p className="ff-note ff-center-text">{t.writeNote}</p>
        <Seats players={players} done={view.done} />
      </main>
    );
  }

  if (view.stage === 'vote') {
    const many = view.choices.length > 8 ? 'many crowd' : view.choices.length > 6 ? 'many' : '';
    return (
      <main className="ff-tv">
        <Header
          view={view}
          right={
            <>
              <span className="ff-progress">
                {t.voted(view.voted.length, view.players)}
              </span>
              <Timer seconds={secondsLeft} />
            </>
          }
        />
        <section className="ff-card sticker">
          <Fact text={view.prompt} dir={view.dir} />
        </section>
        <ol className={`ff-choices ${many}`}>
          {view.choices.map((text, i) => (
            <li key={i} className={`ff-choice sticker ${toneClass(TONES[i % TONES.length]!)}`} dir={view.dir}>
              {text}
            </li>
          ))}
        </ol>
        <p className="ff-note ff-center-text">{t.voteNote}</p>
      </main>
    );
  }

  if (view.stage === 'reveal') {
    const many = view.items.length > 8 ? 'many crowd' : view.items.length > 6 ? 'many' : '';
    return (
      <main className="ff-tv">
        <Header view={view} />
        <section className="ff-card sticker">
          <Fact text={view.prompt} dir={view.dir} fill={view.items.find((item) => item.truth)?.text} />
        </section>
        <ol className={`ff-choices ff-results ${many}`}>
          {view.items.map((item, i) => (
            <li key={i} className={`ff-choice ff-result-card sticker ${toneClass(TONES[i % TONES.length]!)} ${item.truth ? 'truth' : 'fake'}`}>
              {item.truth && <span className="ff-badge">{t.real}</span>}
              <span className="ff-result-text" dir={view.dir}>
                {item.text}
              </span>
              <span className="ff-by">
                {item.truth ? (
                  item.voters.length ? (
                    t.found(item.points)
                  ) : (
                    t.nobody
                  )
                ) : item.authors.length ? (
                  <>
                    {t.fakeBy}
                    {namesOf(item.authors, t)}
                    {item.points > 0 && <> · +{item.points}</>}
                  </>
                ) : (
                  t.byGame
                )}
              </span>
              {item.voters.length > 0 && (
                <span className={`ff-voters ${item.voters.length > 4 ? 'faces' : ''}`}>
                  {item.voters.map((v) => (
                    <span key={v.id} className="ff-voter">
                      <Avatar avatar={avatarOf(v.id)} size="3.4vh" decorative />
                      <bdi>{v.name}</bdi>
                    </span>
                  ))}
                </span>
              )}
            </li>
          ))}
        </ol>
      </main>
    );
  }

  // Scoreboard
  return (
    <main className="ff-tv">
      <Header view={view} />
      <h1 className="ff-board-title">{t.scoreboard}</h1>
      <ol className={`ff-board ${view.board.length > 10 ? 'two' : view.board.length > 7 ? 'compact packed' : view.board.length > 6 ? 'compact' : ''}`}>
        {view.board.map((row, i) => (
          <li key={row.id} className={i === 0 ? 'first' : ''}>
            <span className="ff-place">{placeOf(view.board, row.score)}</span>
            <Avatar avatar={avatarOf(row.id)} size="5vh" decorative />
            <span className="name" dir="auto">
              {row.name}
            </span>
            {row.gained > 0 && <span className="ff-gained">+{row.gained}</span>}
            <span className="ff-score">{row.score}</span>
          </li>
        ))}
      </ol>
      <p className="ff-note ff-center-text ff-bottom">{t.nextHint}</p>
    </main>
  );
}

/** Everyone's seat; the ones who wrote are bright with a tick. */
function Seats({ players, done }: { players: PlayerInfo[]; done: string[] }) {
  return (
    <ul className="ff-seats">
      {players.map((p) => {
        const wrote = done.includes(p.id);
        return (
          <li key={p.id} className={`ff-seat-chip ${wrote ? 'done' : ''}`}>
            <span className={`ff-seat ${toneClass(seatTone(p.seat))}`}>{wrote ? '✓' : p.seat}</span>
            <Avatar avatar={p.avatar} size="4vh" decorative />
            <bdi className="name">{p.name}</bdi>
          </li>
        );
      })}
    </ul>
  );
}
