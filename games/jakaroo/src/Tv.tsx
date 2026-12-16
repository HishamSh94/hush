// Jakaroo on the TV: colour and team picking, then the board with every marble, whose turn it is
// and the last card played. Nobody's cards are ever shown here: they are on the phones.
import type { TvScreenProps } from '@hush/sdk';
import { useSoundCue } from '@hush/sdk/sound';
import { toneClass, type Tone } from '@hush/theme';
import { Avatar } from '@hush/theme/avatar';
import type { PlayerInfo } from '@hush/shared';
import { HOME, SAFE, baseOf } from './engine.ts';
import { OCTAGON, SIZE, TRACK_POINTS, TRAY, labelPoint, lanePoint, marblePoint, pocketPoint, squareNumber, type Point } from './layout.ts';
import { SUIT_SYMBOL, TEAM_NAMES, type Card, type JakarooView, type LastPlay, type SeatView } from './types.ts';
import './jakaroo.css';

export const HOW_TO_PLAY = [
  'Get all your marbles round the board and into your Safe lane before the other side',
  'Your cards are on your phone: play one card per turn',
  'A or K brings a marble out. 4 goes back. 7 can be split. J swaps. 10: move 10 or make the next player skip. 5 moves any marble',
  'Land on a marble to knock it back Home. A marble on its own Base blocks everyone',
  'Enter Safe with the exact count. Done? Move your partner\'s marbles',
];

const MODE_NAME = { cpu: 'You against the computer', '1v1': 'One against one', '2v2': 'Two against two' } as const;
const tone = (t: Tone) => `var(--${t})`;
const red = (card: Card) => card.suit === 'H' || card.suit === 'D';

export function CardFace({ card, className = '' }: { card: Card; className?: string }) {
  return (
    <span className={`jk-card ${red(card) ? 'red' : ''} ${className}`}>
      <span className="jk-card-rank">{card.rank}</span>
      <span className="jk-card-suit">{SUIT_SYMBOL[card.suit]}</span>
    </span>
  );
}

export function JakarooTv({ view, players, secondsLeft }: TvScreenProps<JakarooView | null>) {
  useSoundCue(view && view.stage !== 'setup' && view.last ? (view.last.knocked.length ? 'bonk' : 'whoosh') : 'whoosh', view && view.stage !== 'setup' ? (view.last?.id ?? null) : null);
  useSoundCue('fanfare', view?.stage === 'over' ? 'over' : null);
  if (!view) return <div className="jk-tv" />;
  if (view.stage === 'setup') return <Setup view={view} secondsLeft={secondsLeft} />;
  return <Table view={view} players={players} secondsLeft={secondsLeft} />;
}

function Setup({ view, secondsLeft }: { view: Extract<JakarooView, { stage: 'setup' }>; secondsLeft: number | null }) {
  const teams = view.mode === '2v2';
  return (
    <div className="jk-tv jk-setup">
      <header className="jk-setup-head">
        <h1>Jakaroo</h1>
        <p className="subtitle">
          {MODE_NAME[view.mode]}
          {view.computer && view.mode === '2v2' ? ' (the computer plays too)' : ''} · {view.holes === 2 ? 'Short game' : 'Normal game'}
        </p>
      </header>
      <section className="jk-how sticker">
        <h2>How to play</h2>
        <ul>
          {HOW_TO_PLAY.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>
      <section className="jk-pickers">
        <p className="jk-pick-title">Pick your colour{teams ? ' and team' : ''} on your phone</p>
        <ul className="jk-choices">
          {view.choices.map((c) => (
            <li key={c.id} className={`jk-choice sticker ${c.tone ? toneClass(c.tone) : ''}`}>
              <bdi className="name">{c.name}</bdi>
              {teams && <span className="tag quiet">{c.team === null ? 'No team yet' : TEAM_NAMES[c.team]}</span>}
            </li>
          ))}
        </ul>
        <p className="jk-pick-note">
          {view.ready ? 'Everyone is ready: the party leader can start' : `Starting in ${secondsLeft ?? 0} s`}
        </p>
      </section>
    </div>
  );
}

type PlayView = Extract<JakarooView, { stage: 'play' | 'over' }>;

function Table({ view, players, secondsLeft }: { view: PlayView; players: PlayerInfo[]; secondsLeft: number | null }) {
  const playing = view.stage === 'play' ? view : null;
  const turn = playing ? view.seats[playing.turn] : undefined;
  const avatarOf = (id: string) => players.find((p) => p.id === id)?.avatar ?? (id === 'cpu' ? 'glasses' : 'curly');
  return (
    <div className="jk-tv jk-table">
      <Board view={view} avatarOf={avatarOf} />
      <aside className="jk-side">
        <h1 className="jk-side-title">Jakaroo</h1>
        <Teams seats={view.seats} winner={view.stage === 'over' ? view.winner : null} />
        {view.stage === 'over' ? (
          <section className="jk-turn sticker">
            <p className="jk-win">{TEAM_NAMES[view.winner]} wins!</p>
            <p className="jk-turn-name">
              {view.seats
                .filter((s) => s.team === view.winner)
                .map((s) => s.name)
                .join(' & ')}
            </p>
          </section>
        ) : (
          turn && (
            <section className={`jk-turn sticker ${toneClass(turn.tone)}`}>
              <p className="jk-turn-label">
                Deal {((view.deal - 1) % 3) + 1} of 3 · {[4, 4, 5][(view.deal - 1) % 3]} cards each · {view.seats[view.starter]?.name} started
              </p>
              <p className="jk-turn-name name">
                <bdi>{turn.name}</bdi>&rsquo;s turn
              </p>
              {!turn.bot && secondsLeft !== null && <p className="jk-turn-time">{secondsLeft} s</p>}
            </section>
          )
        )}
        {view.last && <LastText last={view.last} />}
      </aside>
    </div>
  );
}

function LastText({ last }: { last: LastPlay }) {
  return (
    <p key={last.id} className="jk-last">
      {last.text}
      {last.knocked.length > 0 && <strong> Knock-out!</strong>}
      {last.auto && <span className="jk-auto"> (time ran out)</span>}
    </p>
  );
}

function Teams({ seats, winner }: { seats: SeatView[]; winner: 0 | 1 | null }) {
  return (
    <div className="jk-teams">
      {([0, 1] as const).map((team) => (
        <section key={team} className={`jk-team sticker ${winner === team ? 'won' : ''}`}>
          <p className="jk-team-name">{TEAM_NAMES[team]}</p>
          {seats
            .filter((s) => s.team === team)
            .map((s) => (
              <p key={s.id} className="jk-team-row">
                <span className="jk-dot" style={{ background: tone(s.tone) }} />
                <bdi className="name">{s.name}</bdi>
                <span className="jk-safe-count">
                  {s.marbles.filter((m) => m >= SAFE).length}/{s.marbles.length} in Safe
                </span>
              </p>
            ))}
        </section>
      ))}
    </div>
  );
}

function Board({ view, avatarOf }: { view: PlayView; avatarOf: (id: string) => string }) {
  const seatByArm = new Map(view.seats.map((s, i) => [s.arm, { seat: s, index: i }]));
  const turnSeat = view.stage === 'play' ? view.turn : -1;
  const preview = view.stage === 'play' ? view.preview : null;
  const last = view.last;
  const movingKey = (seat: number, marble: number) => `${seat}.${marble}`;
  const previewMoving = new Set(preview?.changes.map((c) => movingKey(c.seat, c.marble)));
  const previewKnocked = new Set(preview?.knocked.map((k) => movingKey(k.seat, k.marble)));

  const pts = (p: Point[]) => p.map(([x, y]) => `${x},${y}`).join(' ');

  return (
    <div className="jk-board-wrap">
      <svg className="jk-board" viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label="Jakaroo board">
        <polygon points={pts(OCTAGON)} fill="var(--ink)" transform="translate(10 12)" strokeLinejoin="round" />
        <polygon points={pts(OCTAGON)} fill="var(--butter)" stroke="var(--ink)" strokeWidth={8} strokeLinejoin="round" />
        <polygon points={pts(TRAY)} fill="var(--cream)" stroke="var(--ink)" strokeWidth={6} strokeLinejoin="round" />

        {[0, 1, 2, 3].map((arm) => {
          const owner = seatByArm.get(arm);
          const [px, py] = pocketPoint(arm);
          const fill = owner ? tone(owner.seat.tone) : 'var(--paper)';
          return (
            <g key={`arm${arm}`} opacity={owner ? 1 : 0.35}>
              <circle cx={px + 6} cy={py + 7} r={58} fill="var(--ink)" />
              <circle cx={px} cy={py} r={58} fill={fill} stroke="var(--ink)" strokeWidth={6} className={owner?.index === turnSeat ? 'jk-glow' : ''} />
              {Array.from({ length: view.holes }, (_, h) => {
                const [x, y] = lanePoint(arm, h);
                return <circle key={h} cx={x} cy={y} r={15} fill={fill} fillOpacity={0.45} stroke="var(--ink)" strokeWidth={4} />;
              })}
            </g>
          );
        })}

        {TRACK_POINTS.map(([x, y], i) => {
          const baseArm = [0, 1, 2, 3].find((a) => baseOf(a) === i);
          const owner = baseArm === undefined ? undefined : seatByArm.get(baseArm);
          // The Base: the unnumbered corner square, bigger, with a double ring (not in the marble colour,
          // so a marble standing on it stays easy to see).
          if (baseArm !== undefined)
            return (
              <g key={i} opacity={owner ? 1 : 0.45}>
                <circle cx={x} cy={y} r={23} fill="var(--cream)" stroke="var(--ink)" strokeWidth={5} />
                <circle cx={x} cy={y} r={14} fill="none" stroke="var(--ink-soft)" strokeWidth={3} />
              </g>
            );
          return (
            <g key={i}>
              <circle cx={x} cy={y} r={15} fill="var(--paper)" stroke="var(--ink)" strokeWidth={4} />
              <text x={x} y={y} className="jk-num">{squareNumber(i)}</text>
            </g>
          );
        })}

        {/* Where the previewed move lands. */}
        {preview?.changes.map((c) => {
          const s = view.seats[c.seat]!;
          const [x, y] = marblePoint(s.arm, c.to, 0, 1);
          return <circle key={`to${c.seat}.${c.marble}`} cx={x} cy={y} r={27} className="jk-target" />;
        })}

        {view.seats.flatMap((s, seat) => {
          const homeOrder = s.marbles.map((p, i) => ({ p, i })).filter((m) => m.p === HOME);
          return s.marbles.map((pos, marble) => {
            const homeIndex = homeOrder.findIndex((m) => m.i === marble);
            const [x, y] = marblePoint(s.arm, pos, homeIndex, s.marbles.length);
            const key = movingKey(seat, marble);
            const moved = last?.changes.some((c) => c.seat === seat && c.marble === marble);
            const hit = last?.knocked.some((k) => k.seat === seat && k.marble === marble);
            return (
              <g
                key={key}
                className={`jk-marble ${previewMoving.has(key) ? 'picked' : ''} ${previewKnocked.has(key) ? 'doomed' : ''} ${moved ? 'moved' : ''} ${hit ? 'hit' : ''}`}
                style={{ transform: `translate(${x}px, ${y}px)` }}
              >
                <g key={hit ? `hit${last!.id}` : 'still'} className="jk-marble-body">
                <circle cx={3} cy={4} r={19} fill="var(--ink)" />
                <circle r={19} fill={tone(s.tone)} stroke="var(--ink)" strokeWidth={4} />
                <circle cx={-6} cy={-7} r={6} fill="var(--paper)" opacity={0.7} />
                </g>
              </g>
            );
          });
        })}

        {/* Knock-out! A star bursts where the marble was hit; the marble itself flies back Home spinning. */}
        {last?.hitAt?.map((square, i) => {
          const [x, y] = TRACK_POINTS[square] ?? [0, 0];
          return (
            <g key={`hit${last.id}.${i}`} transform={`translate(${x} ${y})`}>
              <g className="jk-pow" style={{ animationDelay: `${i * 0.15}s` }}>
                <polygon points={STAR} fill="var(--yellow)" stroke="var(--ink)" strokeWidth={5} strokeLinejoin="round" />
                <text className="jk-pow-text">POW!</text>
              </g>
            </g>
          );
        })}

        {last && view.stage === 'play' && <PlayedCard card={last.card} at={[500, 500]} id={last.id} />}
      </svg>
      {view.seats.map((s, i) => {
        const [x, y] = labelPoint(s.arm);
        return (
          <div
            key={s.id}
            className={`jk-label sticker ${i === turnSeat ? 'turn' : ''}`}
            style={{ left: `${(x / SIZE) * 100}%`, top: `${(y / SIZE) * 100}%`, borderColor: tone(s.tone) }}
          >
            <Avatar avatar={avatarOf(s.id)} size="4.2vh" decorative />
            <span className="jk-label-text">
              <bdi className="name">{s.name}</bdi>
              <span className="jk-label-cards">
                {s.skipped ? 'Skips next turn' : `${s.cards} ${s.cards === 1 ? 'card' : 'cards'}`}
              </span>
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** A spiky star for the knock-out burst. */
const STAR = Array.from({ length: 20 }, (_, i) => {
  const a = (i * Math.PI) / 10;
  const r = i % 2 ? 34 : 62;
  return `${(r * Math.cos(a)).toFixed(1)},${(r * Math.sin(a)).toFixed(1)}`;
}).join(' ');

function PlayedCard({ card, at, id }: { card: Card; at: Point; id: number }) {
  return (
    <g key={id} className="jk-played" transform={`translate(${at[0]} ${at[1]}) rotate(-6)`}>
      <rect x={-48} y={-66} width={96} height={132} rx={12} fill="var(--ink)" transform="translate(6 7)" />
      <rect x={-48} y={-66} width={96} height={132} rx={12} fill="var(--card-face)" stroke="var(--ink)" strokeWidth={5} />
      <text y={18} textAnchor="middle" className="jk-played-rank" fill={red(card) ? 'var(--card-red)' : 'var(--card-ink)'}>
        {card.rank}
      </text>
      <text x={-30} y={-36} className="jk-played-suit" fill={red(card) ? 'var(--card-red)' : 'var(--card-ink)'}>
        {SUIT_SYMBOL[card.suit]}
      </text>
    </g>
  );
}

