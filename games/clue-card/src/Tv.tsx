// Clue Card on the TV: the two teams, who gives clues next, the timer and how many words the team got,
// then the turn's words for everyone to see. The TV never shows the secret word during a turn
// (the guessers are looking at it).
import { Avatar } from '@hush/theme/avatar';
import type { PlayerInfo } from '@hush/shared';
import type { TvScreenProps } from '@hush/sdk';
import { useSoundCue } from '@hush/sdk/sound';
import { BUZZ_POINTS, GOT_POINTS, type CardResult, type ClueView, type TeamInfo } from './types.ts';
import './clueCard.css';
import { arCount, texts, useTexts } from '@hush/sdk/language';

/** Points as shown: +1, −1 (a real minus sign). */
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

const RESULT_ICON: Record<CardResult, string> = { got: '✓', skip: '→', buzz: '✗', open: '⏱' };

export { signed };

export const TEXT = texts(
  {
    name: 'Clue Card',
    /** How to play, in order. The TV shows all of it before the first turn. */
    howToPlay: [
      'Each turn, one player is the clue giver: a secret word appears on their phone',
      "Describe it so your team guesses it. Don't say the word, part of it, spell it or translate it",
      'Your team shouts guesses, as many as they like. Tap Got it ✓ when they say it (+1)',
      'Too hard? Skip it. Skipping is free, it only costs time',
      'The other team sees the word too. If the clue giver says it, they tap Buzz! (−1)',
    ],
    result: { got: 'Got it', skip: 'Skipped', buzz: 'Buzzed', open: "Time's up" } as Record<CardResult, string>,
    nobody: 'Nobody yet',
    turnOf: (n: number, of: number) => `Turn ${n} of ${of}`,
    picking: 'Picking teams',
    readyNote: 'The party leader can rename the teams, then taps Start game',
    choosingNote: 'The party leader is choosing the teams: at least 2 players in each',
    how: 'How to play',
    rules: (turns: number, seconds: number) =>
      `Everyone gives clues ${turns === 1 ? 'once' : turns === 2 ? 'twice' : `${turns} times`} · ${seconds} seconds a turn · the team with the most words wins`,
    nextFor: 'Next up for ',
    givesClues: 'gives the clues. Tap Start on your phone when your team is ready!',
    rule: "Don't say the word, part of it, spell it or translate it",
    givingTo: ' is giving clues to ',
    words: (n: number): string => (n === 1 ? 'word' : 'words'),
    guessLoud: 'Guess out loud!',
    buzz: (points: string) => ` says the word was said · ${points}`,
    noWords: 'No words this turn.',
    // Phone
    nameProblem: {
      EMPTY: 'Type a name for the team.',
      TOO_LONG: 'Too long: up to {n} characters.',
      NOT_ALLOWED: "Let's keep it friendly. Try another name.",
      SAME: 'The other team already has that name.',
    } as Record<'EMPTY' | 'TOO_LONG' | 'NOT_ALLOWED' | 'SAME', string>,
    and: ' and ',
    comma: ', ',
    teamName: 'Team name',
    nameFor: (team: string) => `Name for ${team}`,
    pickTeams: 'Pick the teams',
    moveHint: 'Use the buttons to move players between teams.',
    moveTo: (who: string, team: string) => `Move ${who} to ${team}`,
    to: 'To ',
    mix: 'Mix teams randomly',
    start: 'Start game',
    needs: (n: number) => `Each team needs at least ${n} players.`,
    forNow: "For now you're on",
    leaderPicking: 'The party leader is picking the teams…',
    youreOn: "You're on",
    with: 'with ',
    letsPlay: "Let's play",
    leaderStarts: 'Ready? The party leader starts the game',
    waitStart: 'The party leader starts when everyone is ready',
    yourTurn: 'Your turn to give clues!',
    giverTips: [
      'A word appears here. Describe it so your team guesses it',
      "Don't say the word or part of it, spell it, or say it in another language",
      'Tap Got it ✓ when your team says it, or Skip a hard one',
    ],
    startTurn: 'Start',
    describes: ' describes a word. Shout your guesses!',
    noPenalty: "Guess as many times as you like, there's no penalty",
    seeWords: "You'll see each word on your phone",
    tapBuzzBefore: 'Tap Buzz if ',
    tapBuzzAfter: ' says the word, part of it, spells it or translates it',
    quiet: "Stay quiet: don't help them!",
    buzzedBy: ' buzzed: that word is gone (−1)',
    describe: "Describe it, don't say it",
    gotIt: 'Got it ✓',
    skip: 'Skip',
    mustNot: ' must not say',
    buzzButton: 'Buzz! They said it',
    buzzHint: "Buzz only if the word, part of it, or a translation is said. Shh… don't help them!",
    describing: ' is describing the word. Shout every guess!',
    wordsCount: (n: number) => `${n} ${n === 1 ? 'word' : 'words'}`,
    thisTurn: ' this turn',
    lookTv: 'Look at the TV for the words',
    final: 'See final results',
    nextTurn: 'Next turn',
  },
  {
    name: 'كلمة السر',
    howToPlay: [
      'في كل دور يكون أحد اللاعبين هو المُلمِّح: تظهر كلمة سرية على هاتفه',
      'صِفها حتى يخمّنها فريقك. لا تقل الكلمة ولا جزءًا منها، ولا تتهجّاها ولا تترجمها',
      'يصرخ فريقك بالتخمينات، بقدر ما يريدون. اضغط "عرفوها ✓" عندما يقولونها (+1)',
      'صعبة؟ تخطَّها. التخطّي مجاني، يكلّفك وقتًا فقط',
      'الفريق الآخر يرى الكلمة أيضًا. إذا قالها المُلمِّح يضغطون "Buzz!" (−1)',
    ],
    result: { got: 'عرفوها', skip: 'تخطّاها', buzz: 'Buzz', open: 'انتهى الوقت' },
    nobody: 'لا أحد بعد',
    turnOf: (n, of) => `الدور ${n} من ${of}`,
    picking: 'اختيار الفرق',
    readyNote: 'يستطيع قائد الحفلة تغيير أسماء الفرق، ثم يضغط "ابدأ اللعبة"',
    choosingNote: 'قائد الحفلة يختار الفرق: لاعبان على الأقل في كل فريق',
    how: 'طريقة اللعب',
    rules: (turns, seconds) =>
      `كل لاعب يلمّح ${turns === 1 ? 'مرة واحدة' : turns === 2 ? 'مرتين' : `${turns} مرات`} · ${seconds} ثانية لكل دور · يفوز الفريق صاحب أكثر الكلمات`,
    nextFor: 'التالي في ',
    givesClues: 'هو المُلمِّح. اضغط "ابدأ" على هاتفك عندما يكون فريقك جاهزًا!',
    rule: 'لا تقل الكلمة ولا جزءًا منها، ولا تتهجّاها ولا تترجمها',
    givingTo: ' يلمّح لـ',
    words: (n) => (n === 1 ? 'كلمة' : n === 2 ? 'كلمتان' : n >= 3 && n <= 10 ? 'كلمات' : 'كلمة'),
    guessLoud: 'خمّنوا بصوت عالٍ!',
    buzz: (points) => ` يقول إن الكلمة قيلت · ${points}`,
    noWords: 'لا كلمات في هذا الدور.',
    nameProblem: {
      EMPTY: 'اكتب اسمًا للفريق.',
      TOO_LONG: 'طويل جدًا: حتى {n} حرفًا.',
      NOT_ALLOWED: 'لنُبقِها لطيفة. جرّب اسمًا آخر.',
      SAME: 'الفريق الآخر يحمل هذا الاسم.',
    },
    and: ' و',
    comma: '، ',
    teamName: 'اسم الفريق',
    nameFor: (team) => `اسم ${team}`,
    pickTeams: 'اختر الفرق',
    moveHint: 'استخدم الأزرار لنقل اللاعبين بين الفرق.',
    moveTo: (who, team) => `انقل ${who} إلى ${team}`,
    to: 'إلى ',
    mix: 'وزّع الفرق عشوائيًا',
    start: 'ابدأ اللعبة',
    needs: (n) => `يحتاج كل فريق إلى ${arCount(n, 'لاعب واحد', 'لاعبَين', 'لاعبين', 'لاعبًا')} على الأقل.`,
    forNow: 'أنت حاليًا في',
    leaderPicking: 'قائد الحفلة يختار الفرق…',
    youreOn: 'أنت في',
    with: 'مع ',
    letsPlay: 'لنلعب',
    leaderStarts: 'جاهزون؟ قائد الحفلة يبدأ اللعبة',
    waitStart: 'يبدأ قائد الحفلة عندما يجهز الجميع',
    yourTurn: 'دورك في التلميح!',
    giverTips: [
      'تظهر كلمة هنا. صِفها حتى يخمّنها فريقك',
      'لا تقل الكلمة أو جزءًا منها، ولا تتهجّاها، ولا تقلها بلغة أخرى',
      'اضغط "عرفوها ✓" عندما يقولها فريقك، أو تخطَّ الكلمة الصعبة',
    ],
    startTurn: 'ابدأ',
    describes: ' يصف كلمة. اصرخوا بتخميناتكم!',
    noPenalty: 'خمّنوا بقدر ما تريدون، لا عقوبة على ذلك',
    seeWords: 'سترى كل كلمة على هاتفك',
    tapBuzzBefore: 'اضغط "Buzz" إذا ',
    tapBuzzAfter: ' قال الكلمة أو جزءًا منها، أو تهجّاها أو ترجمها',
    quiet: 'ابقَ صامتًا: لا تساعدهم!',
    buzzedBy: ' ضغط Buzz: ذهبت هذه الكلمة (−1)',
    describe: 'صِفها ولا تقلها',
    gotIt: 'عرفوها ✓',
    skip: 'تخطَّ',
    mustNot: ' يجب ألا يقول',
    buzzButton: 'Buzz! قالها',
    buzzHint: 'اضغط "Buzz" فقط إذا قيلت الكلمة أو جزء منها أو ترجمتها. شش… لا تساعدهم!',
    describing: ' يصف الكلمة. اصرخوا بكل تخمين!',
    wordsCount: (n) => arCount(n, 'كلمة واحدة', 'كلمتان', 'كلمات', 'كلمة'),
    thisTurn: ' في هذا الدور',
    lookTv: 'انظر إلى التلفاز لترى الكلمات',
    final: 'النتائج النهائية',
    nextTurn: 'الدور التالي',
  },
);

/** The two teams with their players. */
export function TeamPanels({ teams, players = [] }: { teams: TeamInfo[]; players?: PlayerInfo[] }) {
  const t = useTexts(TEXT);
  return (
    <div className="cc-teams">
      {teams.map((team) => (
        <section key={team.id} className={`cc-team sticker tone-${team.id}`}>
          <h2>
            <bdi>{team.name}</bdi>
          </h2>
          <ul>
            {team.members.map((m) => (
              <li key={m.id} className="cc-member">
                <Avatar avatar={players.find((p) => p.id === m.id)?.avatar} size="4.2vh" decorative />
                <bdi>{m.name}</bdi>
              </li>
            ))}
            {team.members.length === 0 && <li className="cc-empty">{t.nobody}</li>}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Both teams side by side with their scores; the team playing stands out. */
export function TeamScores({ teams, playing }: { teams: TeamInfo[]; playing?: string }) {
  return (
    <div className="cc-scores">
      {teams.map((team) => (
        <div key={team.id} className={`cc-score sticker tone-${team.id} ${playing && playing !== team.id ? 'resting' : ''}`}>
          <bdi className="cc-score-name">{team.name}</bdi>
          <span className="cc-score-points">{team.score}</span>
        </div>
      ))}
    </div>
  );
}

function Header({ view, right }: { view: { turn: number; total: number }; right?: React.ReactNode }) {
  const t = useTexts(TEXT);
  return (
    <header className="cc-bar">
      <span className="tag cc-counter">
        {t.turnOf(view.turn, view.total)}
      </span>
      {right}
    </header>
  );
}

export function ClueCardTv({ view, secondsLeft, players }: TvScreenProps<ClueView | null>) {
  const t = useTexts(TEXT);
  // Sounds: the turn starts, each Got it / Skip / Buzz, and the turn's end.
  const turn = view?.stage === 'turn' ? view : null;
  useSoundCue('start', turn ? turn.turn : null);
  useSoundCue('ding', turn && turn.got > 0 ? `${turn.turn}-${turn.got}` : null);
  useSoundCue('whoosh', turn && turn.skipped > 0 ? `${turn.turn}-${turn.skipped}` : null);
  useSoundCue('buzz', turn && turn.buzzed > 0 ? `${turn.turn}-${turn.buzzed}` : null);
  useSoundCue('timeUp', view?.stage === 'recap' ? view.turn : null);
  if (!view) return <main className="cc-tv" />;

  if (view.stage === 'setup') {
    return (
      <main className="cc-tv cc-center">
        <span className="tag cc-game-tag">{t.name}</span>
        <h1 className="cc-setup-title">{t.picking}</h1>
        <TeamPanels teams={view.teams} players={players} />
        <p className="cc-note">
          {view.ready ? t.readyNote : t.choosingNote}
        </p>
      </main>
    );
  }

  if (view.stage === 'intro') {
    return (
      <main className="cc-tv cc-intro">
        <div className="cc-intro-head">
          {/* The tag only when the title is another language's name ("Clue Card" twice looks odd). */}
          {view.title !== t.name && <span className="tag cc-game-tag">{t.name}</span>}
          <h1 className="cc-title" dir="auto">
            {view.title}
          </h1>
        </div>
        <div className="cc-intro-body">
          <section className="cc-how-card sticker">
            <h2>{t.how}</h2>
            <ol className="cc-how">
              {t.howToPlay.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ol>
            <p className="cc-note">
              {t.rules(view.turns, view.seconds)}
            </p>
            <p className="cc-note">{t.leaderStarts}</p>
          </section>
          <TeamPanels teams={view.teams} players={players} />
        </div>
      </main>
    );
  }

  if (view.stage === 'ready') {
    const team = view.teams.find((x) => x.id === view.team)!;
    return (
      <main className="cc-tv">
        <Header view={view} />
        <section className={`cc-up sticker tone-${view.team}`}>
          <span className="cc-up-small">
            {t.nextFor}
            <bdi>{team.name}</bdi>
          </span>
          <bdi className="cc-up-name">{view.giver.name}</bdi>
          <span className="cc-up-small">{t.givesClues}</span>
          <span className="cc-up-rule">{t.rule}</span>
        </section>
        <TeamScores teams={view.teams} playing={view.team} />
      </main>
    );
  }

  if (view.stage === 'turn') {
    const team = view.teams.find((x) => x.id === view.team)!;
    return (
      <main className="cc-tv">
        <Header view={view} right={<span className="cc-timer sticker">{secondsLeft}</span>} />
        <section className={`cc-up sticker tone-${view.team}`}>
          <span className="cc-up-small">
            <bdi>{view.giver.name}</bdi>
            {t.givingTo}
            <bdi>{team.name}</bdi>
          </span>
          <span className="cc-got">
            {view.got} <span className="cc-got-label">{t.words(view.got)}</span>
          </span>
          <span className="cc-up-small">{t.guessLoud}</span>
        </section>
        <TeamScores teams={view.teams} playing={view.team} />
        {view.buzz && (
          // A new key restarts the animation for every buzz.
          <div key={view.buzz.count} className="cc-buzz sticker" role="status">
            BUZZ! <bdi>{view.buzz.by.name}</bdi>
            {t.buzz(signed(BUZZ_POINTS))}
          </div>
        )}
      </main>
    );
  }

  // Recap: the turn's words.
  const team = view.teams.find((x) => x.id === view.team)!;
  return (
    <main className="cc-tv">
      <Header view={view} />
      <h1 className="cc-recap-title">
        <bdi>{team.name}</bdi>: {signed(view.gained)}
      </h1>
      {view.cards.length === 0 ? (
        <p className="cc-note cc-center-text">{t.noWords}</p>
      ) : (
        <ul className={`cc-words ${view.cards.length > 8 ? 'many' : ''}`}>
          {view.cards.map((card, i) => (
            <li key={i} className={`cc-word ${card.result}`}>
              <span className="cc-word-icon" aria-hidden="true">
                {RESULT_ICON[card.result]}
              </span>
              <span className="cc-word-text" dir={view.dir}>
                {card.word}
              </span>
              <span className="cc-word-result">
                {t.result[card.result]}
                {card.result === 'got' && ` ${signed(GOT_POINTS)}`}
                {card.result === 'buzz' && ` ${signed(BUZZ_POINTS)}`}
              </span>
            </li>
          ))}
        </ul>
      )}
      <TeamScores teams={view.teams} />
    </main>
  );
}
