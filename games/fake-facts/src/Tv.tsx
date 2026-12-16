// Fake Facts on the TV: the fact with a gap, who has written, the answers to vote on,
// then every answer at once (the real one marked, who wrote and who picked each), and the scoreboard.
// The fact and the answers read in their own language's direction; the rest of the screen stays English.
import { Avatar } from '@hush/theme/avatar';
import type { TvScreenProps } from '@hush/sdk';
import { useSoundCue } from '@hush/sdk/sound';
import type { PlayerInfo } from '@hush/shared';
import { TONES, seatTone, toneClass } from '@hush/theme';
import { FOOL_POINTS, TRUTH_POINTS, placeOf, type Dir, type FactsView, type Person } from './types.ts';
import './fakeFacts.css';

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
function namesOf(people: Person[]) {
  return people.map((p, i) => (
    <span key={p.id}>
      {i > 0 && (i === people.length - 1 ? ' and ' : ', ')}
      <bdi>{p.name}</bdi>
    </span>
  ));
}

function Header({ view, right }: { view: { number: number; total: number; double: boolean }; right?: React.ReactNode }) {
  return (
    <header className="ff-bar">
      <span className="tag ff-counter">
        Round {view.number} of {view.total}
      </span>
      {view.double && <span className="tag ff-double">Double points!</span>}
      {right}
    </header>
  );
}

function Timer({ seconds }: { seconds: number | null }) {
  return (
    <span className="ff-timer sticker" aria-label={`${seconds} seconds left`}>
      {seconds}
    </span>
  );
}

export const HOW_TO_PLAY = [
  'The TV shows a strange but TRUE fact, with a word missing',
  'On your phone, write a fake answer that sounds real',
  'All the answers appear together. Vote for the one you think is the real one (not your own!)',
  `+${TRUTH_POINTS} points for finding the real answer`,
  `+${FOOL_POINTS} points for every friend who picks your fake`,
];

export function FakeFactsTv({ view, secondsLeft, players }: TvScreenProps<FactsView | null>) {
  // Sounds: a new fact to fake, voting opens, then the truth is shown.
  useSoundCue('whoosh', view?.stage === 'write' ? view.number : null);
  useSoundCue('start', view?.stage === 'vote' ? view.number : null);
  useSoundCue('reveal', view?.stage === 'reveal' ? view.number : null);
  if (!view) return <main className="ff-tv" />;
  const seatOf = (id: string) => players.find((p) => p.id === id)?.seat ?? 1;
  const avatarOf = (id: string) => players.find((p) => p.id === id)?.avatar;

  if (view.stage === 'intro') {
    return (
      <main className="ff-tv ff-center">
        <section className="ff-how-card sticker">
          <span className="tag ff-game-tag">
            Fake Facts · {view.title !== 'Fake Facts' && (
              <>
                <bdi dir={view.dir}>{view.title}</bdi> ·{' '}
              </>
            )}
            {view.total} rounds
          </span>
          <h1>How to play</h1>
          <ol className="ff-how">
            {HOW_TO_PLAY.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
          <p className="ff-note">
            {view.doubleLast && 'Double points in the last round! '}
            {secondsLeft !== null && `First fact in ${secondsLeft}…`}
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
                {view.done.length} / {view.players} wrote
              </span>
              <Timer seconds={secondsLeft} />
            </>
          }
        />
        <section className="ff-card sticker big">
          <Fact text={view.prompt} dir={view.dir} />
        </section>
        <p className="ff-note ff-center-text">Write a fake answer on your phone. Make it believable!</p>
        <Seats players={players} done={view.done} />
      </main>
    );
  }

  if (view.stage === 'vote') {
    const many = view.choices.length > 6;
    return (
      <main className="ff-tv">
        <Header
          view={view}
          right={
            <>
              <span className="ff-progress">
                {view.voted.length} / {view.players} voted
              </span>
              <Timer seconds={secondsLeft} />
            </>
          }
        />
        <section className="ff-card sticker">
          <Fact text={view.prompt} dir={view.dir} />
        </section>
        <ol className={`ff-choices ${many ? 'many' : ''}`}>
          {view.choices.map((text, i) => (
            <li key={i} className={`ff-choice sticker ${toneClass(TONES[i % TONES.length]!)}`} dir={view.dir}>
              {text}
            </li>
          ))}
        </ol>
        <p className="ff-note ff-center-text">Which one is real? Vote on your phone</p>
      </main>
    );
  }

  if (view.stage === 'reveal') {
    const many = view.items.length > 6;
    return (
      <main className="ff-tv">
        <Header view={view} />
        <section className="ff-card sticker">
          <Fact text={view.prompt} dir={view.dir} fill={view.items.find((item) => item.truth)?.text} />
        </section>
        <ol className={`ff-choices ff-results ${many ? 'many' : ''}`}>
          {view.items.map((item, i) => (
            <li key={i} className={`ff-choice ff-result-card sticker ${toneClass(TONES[i % TONES.length]!)} ${item.truth ? 'truth' : 'fake'}`}>
              {item.truth && <span className="ff-badge">✓ Real answer</span>}
              <span className="ff-result-text" dir={view.dir}>
                {item.text}
              </span>
              <span className="ff-by">
                {item.truth ? (
                  item.voters.length ? (
                    <>Found it · +{item.points} each</>
                  ) : (
                    'Nobody found it!'
                  )
                ) : item.authors.length ? (
                  <>
                    Fake by {namesOf(item.authors)}
                    {item.points > 0 && <> · +{item.points}</>}
                  </>
                ) : (
                  'Added by the game'
                )}
              </span>
              {item.voters.length > 0 && (
                <span className="ff-voters">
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
      <h1 className="ff-board-title">Scoreboard</h1>
      <ol className={`ff-board ${view.board.length > 6 ? 'compact' : ''}`}>
        {view.board.map((row, i) => (
          <li key={row.id} className={i === 0 ? 'first' : ''}>
            <span className="ff-place">{placeOf(view.board, row.score)}</span>
            <span className={`ff-seat ${toneClass(seatTone(seatOf(row.id)))}`}>{seatOf(row.id)}</span>
            <Avatar avatar={avatarOf(row.id)} size="5vh" decorative />
            <span className="name" dir="auto">
              {row.name}
            </span>
            {row.gained > 0 && <span className="ff-gained">+{row.gained}</span>}
            <span className="ff-score">{row.score}</span>
          </li>
        ))}
      </ol>
      <p className="ff-note ff-center-text ff-bottom">The party leader taps Next to continue</p>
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
