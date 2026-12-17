// Who is the Imposter? on the TV: the category, the hints as they come in, who voted, then the big reveal.
import type { TvScreenProps } from '@hush/sdk';
import { useSoundCue } from '@hush/sdk/sound';
import { Avatar } from '@hush/theme/avatar';
import { arCount, texts, useTexts } from '@hush/sdk/language';
import type { Hint, ImposterView, VoteRow } from './types.ts';
import './imposter.css';

export const TEXT = texts(
  {
    name: 'Who is the Imposter?',
    how: 'How to play',
    howToPlay: [
      'Everyone gets the same secret word on their phone, except one player: the Imposter.',
      'Hold your phone close and check your word. Never say it!',
      'In turn, type a hint about the word: not too easy, or the Imposter will catch on.',
      'Then vote: who is the Imposter?',
      'Catch the Imposter for points. If the Imposter escapes, they win big!',
    ],
    modeNone: 'The Imposter gets no word, only the category, and must bluff.',
    modeClose: "The Imposter gets a similar word, and doesn't even know it!",
    rounds: (n: number) => (n === 1 ? '1 round' : `${n} rounds`),
    round: (r: number, total: number) => `Round ${r} of ${total}`,
    firstIn: (s: number) => `First round in ${s}…`,
    checkPhone: 'Check your word on your phone, secretly!',
    starts: (name: string) => `${name} gives the first hint`,
    category: 'Category',
    typing: (name: string) => `${name} is typing a hint…`,
    noHint: 'no hint',
    hints: 'Hints',
    voteNow: 'Who is the Imposter? Vote on your phone!',
    voted: 'voted',
    caughtGuess: (name: string) => `${name} was caught!`,
    lastChance: 'Last chance: can they guess the secret word?',
    imposterWas: 'The Imposter was',
    word: 'The word',
    theirWord: 'Their word',
    caught: 'Caught!',
    escaped: 'The Imposter escaped!',
    guessedRight: (word: string) => `…but guessed the word: ${word}!`,
    guessedWrong: (word: string) => `Guessed “${word}”: wrong!`,
    left: 'The Imposter left the game. No points this round.',
    votes: (n: number) => (n === 0 ? 'no votes' : n === 1 ? '1 vote' : `${n} votes`),
    nextSoon: 'Next round soon…',
    finalSoon: 'Final scores soon…',
  },
  {
    name: 'برا السالفة',
    how: 'طريقة اللعب',
    howToPlay: [
      'الكل يحصل على نفس الكلمة السرية على هاتفه، إلا لاعبًا واحدًا: الدخيل.',
      'قرّب هاتفك منك وشاهد كلمتك. لا تقلها أبدًا!',
      'بالدور، اكتب تلميحًا عن الكلمة: لا تجعله سهلًا جدًا وإلا فهمها الدخيل.',
      'ثم صوّتوا: من هو الدخيل؟',
      'اكشفوا الدخيل لتربحوا النقاط. وإذا نجا الدخيل يربح الكثير!',
    ],
    modeNone: 'الدخيل لا يحصل على كلمة، فقط على الفئة، وعليه أن يخدع الجميع.',
    modeClose: 'الدخيل يحصل على كلمة قريبة، ولا يعرف حتى أنه الدخيل!',
    rounds: (n) => arCount(n, 'جولة واحدة', 'جولتان', 'جولات', 'جولة'),
    round: (r, total) => `الجولة ${r} من ${total}`,
    firstIn: (s) => `الجولة الأولى بعد ${s}…`,
    checkPhone: 'شاهد كلمتك على هاتفك، بالسر!',
    starts: (name) => `${name} يبدأ بأول تلميح`,
    category: 'الفئة',
    typing: (name) => `${name} يكتب تلميحًا…`,
    noHint: 'بلا تلميح',
    hints: 'التلميحات',
    voteNow: 'من هو الدخيل؟ صوّتوا على هواتفكم!',
    voted: 'صوّت',
    caughtGuess: (name) => `انكشف ${name}!`,
    lastChance: 'فرصة أخيرة: هل يعرف الكلمة السرية؟',
    imposterWas: 'الدخيل كان',
    word: 'الكلمة',
    theirWord: 'كلمته',
    caught: 'انكشف!',
    escaped: 'نجا الدخيل!',
    guessedRight: (word) => `…لكنه عرف الكلمة: ${word}!`,
    guessedWrong: (word) => `خمّن «${word}»: خطأ!`,
    left: 'غادر الدخيل اللعبة. لا نقاط في هذه الجولة.',
    votes: (n) => (n === 0 ? 'بلا أصوات' : arCount(n, 'صوت واحد', 'صوتان', 'أصوات', 'صوتًا')),
    nextSoon: 'الجولة التالية بعد قليل…',
    finalSoon: 'النتائج النهائية بعد قليل…',
  },
);

export function ImposterTv({ view, secondsLeft, players }: TvScreenProps<ImposterView | null>) {
  const t = useTexts(TEXT);
  const roundKey = view && 'round' in view ? view.round : null;
  useSoundCue('whoosh', view?.stage === 'word' ? roundKey : null);
  useSoundCue('ding', view?.stage === 'hint' && view.hints.length > 0 ? `${roundKey}.${view.hints.length}` : null);
  useSoundCue('start', view?.stage === 'vote' ? roundKey : null);
  useSoundCue('reveal', view?.stage === 'reveal' ? roundKey : null);
  useSoundCue('tick', secondsLeft !== null && secondsLeft <= 5 && secondsLeft > 0 && (view?.stage === 'hint' || view?.stage === 'vote') ? secondsLeft : null);

  if (!view) return <main className="im-tv" />;
  const avatarOf = (id: string) => players.find((p) => p.id === id)?.avatar;

  if (view.stage === 'intro') {
    return (
      <main className="im-tv im-center">
        <section className="im-how sticker">
          <span className="tag im-tag">
            {t.name} · {t.rounds(view.total)}
          </span>
          <h1>{t.how}</h1>
          <ol>
            {t.howToPlay.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
          <p className="im-mode">{view.mode === 'none' ? t.modeNone : t.modeClose}</p>
          {secondsLeft !== null && <p className="im-soon">{t.firstIn(secondsLeft)}</p>}
        </section>
      </main>
    );
  }

  const header = (
    <header className="im-bar">
      <span className="tag im-tag">{t.round(view.round, view.total)}</span>
      <span className="im-category sticker">
        {t.category}: <bdi dir={view.dir}>{view.category}</bdi>
      </span>
      {secondsLeft !== null && view.stage !== 'reveal' && <span className="im-timer sticker">{secondsLeft}</span>}
    </header>
  );

  if (view.stage === 'word') {
    return (
      <main className="im-tv">
        {header}
        <section className="im-big sticker tone-lavender">
          <p className="im-big-text">{t.checkPhone}</p>
          <p className="im-big-small">
            <bdi>{t.starts(view.first)}</bdi>
          </p>
        </section>
      </main>
    );
  }

  if (view.stage === 'hint') {
    return (
      <main className="im-tv">
        {header}
        <Hints hints={view.hints} avatarOf={avatarOf} />
        <section className="im-turn sticker tone-yellow">
          <Avatar avatar={avatarOf(view.turn)} size="7vh" decorative />
          <bdi>{t.typing(view.turnName)}</bdi>
        </section>
      </main>
    );
  }

  if (view.stage === 'vote') {
    return (
      <main className="im-tv">
        {header}
        <h1 className="im-title">{t.voteNow}</h1>
        <Hints hints={view.hints} avatarOf={avatarOf} voted={view.voted} />
      </main>
    );
  }

  if (view.stage === 'guess') {
    return (
      <main className="im-tv">
        {header}
        <section className="im-big sticker tone-coral">
          <Avatar avatar={avatarOf(view.imposter)} size="12vh" decorative />
          <p className="im-big-text">
            <bdi>{t.caughtGuess(view.imposterName)}</bdi>
          </p>
          <p className="im-big-small">{t.lastChance}</p>
        </section>
        <Votes rows={view.votes} />
      </main>
    );
  }

  // Reveal.
  return (
    <main className="im-tv">
      {header}
      <section className="im-reveal">
        <div className={`im-reveal-card sticker ${view.left ? 'tone-lavender' : view.caught ? 'tone-teal' : 'tone-coral'}`}>
          <p className="im-label">{t.imposterWas}</p>
          <p className="im-who">
            <Avatar avatar={avatarOf(view.imposter)} size="9vh" decorative />
            <bdi>{view.imposterName}</bdi>
          </p>
          <p className="im-verdict">{view.left ? t.left : view.caught ? t.caught : t.escaped}</p>
          {view.guess !== null && <p className="im-guess" dir="auto">{view.guessRight ? t.guessedRight(view.guess) : t.guessedWrong(view.guess)}</p>}
        </div>
        <div className="im-words">
          <p className="im-word-box sticker">
            <span className="im-label">{t.word}</span>
            <bdi className="im-word" dir={view.dir}>
              {view.word}
            </bdi>
          </p>
          {view.mode === 'close' && (
            <p className="im-word-box sticker">
              <span className="im-label">{t.theirWord}</span>
              <bdi className="im-word" dir={view.dir}>
                {view.close}
              </bdi>
            </p>
          )}
          {view.points.length > 0 && (
            <ul className="im-points">
              {view.points.map((p) => (
                <li key={p.id}>
                  <bdi className="name">{p.name}</bdi> <strong>+{p.points}</strong>
                </li>
              ))}
            </ul>
          )}
        </div>
        <Votes rows={view.votes} imposter={view.imposter} />
      </section>
      <p className="im-soon">{view.last ? t.finalSoon : t.nextSoon}</p>
    </main>
  );
}

function Hints({ hints, avatarOf, voted }: { hints: Hint[]; avatarOf: (id: string) => string | undefined; voted?: string[] }) {
  const t = useTexts(TEXT);
  // One card per player, with all their hints so far.
  const byPlayer: { id: string; name: string; texts: (string | null)[] }[] = [];
  for (const h of hints) {
    const row = byPlayer.find((r) => r.id === h.id);
    if (row) row.texts.push(h.text);
    else byPlayer.push({ id: h.id, name: h.name, texts: [h.text] });
  }
  if (byPlayer.length === 0) return <div className="im-hints" />;
  return (
    <ul className="im-hints">
      {byPlayer.map((row) => (
        <li key={row.id} className={`im-hint sticker ${voted?.includes(row.id) ? 'voted' : ''}`}>
          <span className="im-hint-who">
            <Avatar avatar={avatarOf(row.id)} size="4.4vh" decorative />
            <bdi className="name">{row.name}</bdi>
            {voted?.includes(row.id) && <span className="im-check">✓ {t.voted}</span>}
          </span>
          <span className="im-hint-texts">
            {row.texts.map((text, i) =>
              text === null ? (
                <span key={i} className="im-hint-text none">
                  {t.noHint}
                </span>
              ) : (
                <bdi key={i} className="im-hint-text" dir="auto">
                  {text}
                </bdi>
              ),
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Votes({ rows, imposter }: { rows: VoteRow[]; imposter?: string }) {
  const t = useTexts(TEXT);
  return (
    <ol className="im-votes">
      {rows.map((r) => (
        <li key={r.id} className={`im-vote sticker ${r.id === imposter ? 'imposter' : ''}`}>
          <bdi className="name">{r.name}</bdi>
          <strong>{t.votes(r.votes)}</strong>
        </li>
      ))}
    </ol>
  );
}
