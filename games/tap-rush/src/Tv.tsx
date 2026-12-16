// Tap Rush on the TV: everything players react to happens here (GO, fake words, colours, numbers).
import { Avatar } from '@hush/theme/avatar';
import type { TvScreenProps } from '@hush/sdk';
import { useSoundCue } from '@hush/sdk/sound';
import type { PlayerInfo } from '@hush/shared';
import { seatTone, toneClass, type Tone } from '@hush/theme';
import { CHALLENGE_INFO, CHALLENGES, type TapRushView } from './types.ts';
import './tapRush.css';

/** Colour names players say out loud (the theme's tones). */
export const COLOUR_NAME: Record<Tone, string> = { coral: 'Red', teal: 'Green', yellow: 'Yellow', lavender: 'Purple' };

export const HOW_TO_PLAY = [
  'Every round is a surprise reflex challenge. Watch the TV, tap the button on your phone!',
  ...CHALLENGES.map((c) => `${CHALLENGE_INFO[c].name} – ${CHALLENGE_INFO[c].rule}`),
];

function Header({ view }: { view: { round: number; total: number; challenge: keyof typeof CHALLENGE_INFO } }) {
  return (
    <header className="tr-bar">
      <span className="tag tr-counter">
        Round {view.round} of {view.total}
      </span>
      <span className="tag tr-counter">{CHALLENGE_INFO[view.challenge].name}</span>
    </header>
  );
}

/** Who has which colour (for the Your colour challenge). */
function ColourKey({ players }: { players: PlayerInfo[] }) {
  return (
    <ul className="tr-key">
      {players.map((p) => (
        <li key={p.id} className={`tr-key-chip sticker ${toneClass(seatTone(p.seat))}`}>
          <Avatar avatar={p.avatar} size="4vh" decorative />
          <bdi className="name">{p.name}</bdi>
          <span>{COLOUR_NAME[seatTone(p.seat)]}</span>
        </li>
      ))}
    </ul>
  );
}

export function TapRushTv({ view, secondsLeft, players }: TvScreenProps<TapRushView | null>) {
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
          <span className="tag tr-counter">Tap Rush · {view.total} rounds</span>
          <h1>How to play</h1>
          <ul>
            {HOW_TO_PLAY.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          {secondsLeft !== null && <p className="tr-soon">First challenge in {secondsLeft}…</p>}
        </section>
      </main>
    );
  }

  if (view.stage === 'announce') {
    const info = CHALLENGE_INFO[view.challenge];
    return (
      <main className="tr-tv">
        <Header view={view} />
        <section className="tr-stage sticker tone-yellow tr-announce">
          <p className="tr-next">Next challenge</p>
          <p className="tr-big">{info.name}</p>
          <p className="tr-rule">
            {view.challenge === 'count' ? `Tap exactly ${view.target} times. No more, no less!` : info.rule}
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
            {shown ? <p className="tr-huge">{view.signal}</p> : <p className="tr-wait">Wait for it…</p>}
          </section>
          <footer className="tr-foot">
            <span>
              {view.tapped} / {view.players - view.out.length} tapped
            </span>
            {view.out.length > 0 && (
              <span className="tr-out">
                Out: <bdi>{view.out.join(', ')}</bdi>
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
            <p className="tr-huge">{COLOUR_NAME[view.flash]}</p>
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
            TAP TAP TAP!{secondsLeft !== null && <span className="tr-seconds">{secondsLeft}</span>}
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
          <p className="tr-next">Tap exactly</p>
          <p className="tr-huge">{(view as { target: number }).target}</p>
          <p className="tr-rule">times! {secondsLeft !== null && `${secondsLeft} s left`}</p>
        </section>
      </main>
    );
  }

  // Results
  return (
    <main className="tr-tv">
      <Header view={view} />
      <h2 className="tr-results-title">
        {CHALLENGE_INFO[view.challenge].name} results{view.target ? `: the number was ${view.target}` : ''}
      </h2>
      <ol className="tr-results">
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
