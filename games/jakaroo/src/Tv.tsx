import { useEffect, useLayoutEffect, useRef, useState } from 'react';
// Jakaroo on the TV: colour and team picking, then the board with every marble, whose turn it is
// and the last card played. Nobody's cards are ever shown here: they are on the phones.
import type { TvScreenProps } from '@hush/sdk';
import { useSoundCue } from '@hush/sdk/sound';
import { toneClass, type Tone } from '@hush/theme';
import { Avatar } from '@hush/theme/avatar';
import type { PlayerInfo } from '@hush/shared';
import { HOME, SAFE, baseOf } from './engine.ts';
import { OCTAGON, SIZE, TRACK_POINTS, TRAY, hopPath, labelPoint, lanePoint, marblePoint, pocketPoint, squareNumber, type Point } from './layout.ts';
import { SUIT_SYMBOL, TEAM_NAMES, TEAM_NAMES_AR, type Card, type JakarooView, type LastPlay, type SeatView } from './types.ts';
import './jakaroo.css';
import { texts, useLanguage, useTexts } from '@hush/sdk/language';

const HOW_TO_PLAY_EN = [
  'Get all your marbles round the board and into your Safe lane before the other side',
  'Your cards are on your phone: play one card per turn',
  'A or K brings a marble out. 4 goes back. 7 can be split. J swaps. 10: move 10 or make the next player skip. 5 moves any marble',
  'Land on a marble to knock it back Home. A marble on its own Base blocks everyone',
  'Enter Safe with the exact count. Done? Move your partner\'s marbles',
];

export const TEXT = texts(
  {
    howToPlay: HOW_TO_PLAY_EN,
    mode: { cpu: 'You against the computer', '1v1': 'One against one', '2v2': 'Two against two' } as Record<'cpu' | '1v1' | '2v2', string>,
    computerToo: ' (the computer plays too)',
    short: 'Short game',
    normal: 'Normal game',
    how: 'How to play',
    pick: (teams: boolean) => `Pick your colour${teams ? ' and team' : ''} on your phone`,
    noTeam: 'No team yet',
    team: TEAM_NAMES as readonly string[],
    ready: 'Everyone is ready: the party leader can start',
    startingIn: (s: number) => `Starting in ${s} s`,
    title: 'Jakaroo',
    wins: (team: string) => `${team} wins!`,
    deal: (n: number, cards: number, starter: string) => `Deal ${n} of 3 · ${cards} cards each · ${starter} started`,
    turn: "'s turn",
    seconds: (s: number) => `${s} s`,
    knockOut: ' Knock-out!',
    timeRanOut: ' (time ran out)',
    skips: 'Skips next turn',
    inSafe: (n: number, of: number) => `${n}/${of} in Safe`,
    board: 'Jakaroo board',
    cards: (n: number) => `${n} ${n === 1 ? 'card' : 'cards'}`,
  },
  {
    howToPlay: [
      'أوصل كل كراتك حول اللوحة إلى ممرّ الأمان قبل الفريق الآخر',
      'أوراقك على هاتفك: العب ورقة واحدة في كل دور',
      'ورقة A أو K تُخرج كرة. ورقة 4 ترجع للخلف. ورقة 7 تُقسم. ورقة J تبدّل. ورقة 10 تحرّك 10 أو تجعل اللاعب التالي يخسر دوره. ورقة 5 تحرّك أي كرة',
      'إذا وقفت على كرة تُطيحها إلى البيت. والكرة الواقفة على قاعدتها تسدّ الطريق على الجميع',
      'ادخل الأمان بالعدد المضبوط. انتهيت؟ حرّك كرات شريكك',
    ],
    mode: { cpu: 'أنت ضد الكمبيوتر', '1v1': 'واحد ضد واحد', '2v2': 'اثنان ضد اثنين' },
    computerToo: ' (والكمبيوتر يلعب أيضًا)',
    short: 'لعبة قصيرة',
    normal: 'لعبة عادية',
    how: 'طريقة اللعب',
    pick: (teams) => `اختر لونك${teams ? ' وفريقك' : ''} من هاتفك`,
    noTeam: 'بلا فريق بعد',
    team: TEAM_NAMES_AR,
    ready: 'الجميع جاهز: يستطيع قائد الحفلة البدء',
    startingIn: (s) => `نبدأ خلال ${s} ث`,
    title: 'جاكارو',
    wins: (team) => `${team} يفوز!`,
    deal: (n, cards, starter) => `التوزيعة ${n} من 3 · ${cards} أوراق لكل لاعب · بدأ ${starter}`,
    turn: '',
    seconds: (s) => `${s} ث`,
    knockOut: ' إطاحة!',
    timeRanOut: ' (انتهى الوقت)',
    skips: 'يخسر دوره القادم',
    inSafe: (n, of) => `${n} من ${of} في الأمان`,
    board: 'لوحة جاكارو',
    cards: (n) => (n === 1 ? 'ورقة واحدة' : n === 2 ? 'ورقتان' : n <= 10 ? `${n} أوراق` : `${n} ورقة`),
  },
);
/** Before "'s turn" in Arabic: "دور" comes first ("دور سارة"). */
export const TURN_BEFORE = { en: '', ar: 'دور ' } as const;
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
  const last = view && view.stage !== 'setup' ? view.last : null;
  // A move whooshes at once; a knock-out bonks when the marble lands on its victim.
  const bonkId = useDelayed(last?.knocked.length ? last.id : null, last ? arrivalDelay(view as PlayView, last) : 0);
  useSoundCue('whoosh', last && !last.knocked.length ? last.id : null);
  useSoundCue('bonk', bonkId);
  useSoundCue('fanfare', view?.stage === 'over' ? 'over' : null);
  if (!view) return <div className="jk-tv" />;
  if (view.stage === 'setup') return <Setup view={view} secondsLeft={secondsLeft} />;
  return <Table view={view} players={players} secondsLeft={secondsLeft} />;
}

function Setup({ view, secondsLeft }: { view: Extract<JakarooView, { stage: 'setup' }>; secondsLeft: number | null }) {
  const t = useTexts(TEXT);
  const teams = view.mode === '2v2';
  return (
    <div className="jk-tv jk-setup">
      <header className="jk-setup-head">
        <h1>{t.title}</h1>
        <p className="subtitle">
          {t.mode[view.mode]}
          {view.computer && view.mode === '2v2' ? t.computerToo : ''} · {view.holes === 2 ? t.short : t.normal}
        </p>
      </header>
      <section className="jk-how sticker">
        <h2>{t.how}</h2>
        <ul>
          {t.howToPlay.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>
      <section className="jk-pickers">
        <p className="jk-pick-title">{t.pick(teams)}</p>
        <ul className="jk-choices">
          {view.choices.map((c) => (
            <li key={c.id} className={`jk-choice sticker ${c.tone ? toneClass(c.tone) : ''}`}>
              <bdi className="name">{c.name}</bdi>
              {teams && <span className="tag quiet">{c.team === null ? t.noTeam : t.team[c.team]}</span>}
            </li>
          ))}
        </ul>
        <p className="jk-pick-note">
          {view.ready ? t.ready : t.startingIn(secondsLeft ?? 0)}
        </p>
      </section>
    </div>
  );
}

type PlayView = Extract<JakarooView, { stage: 'play' | 'over' }>;

function Table({ view, players, secondsLeft }: { view: PlayView; players: PlayerInfo[]; secondsLeft: number | null }) {
  const t = useTexts(TEXT);
  const language = useLanguage();
  const playing = view.stage === 'play' ? view : null;
  const turn = playing ? view.seats[playing.turn] : undefined;
  const avatarOf = (id: string) => players.find((p) => p.id === id)?.avatar ?? (id === 'cpu' ? 'glasses' : 'curly');
  return (
    <div className="jk-tv jk-table">
      <Board view={view} avatarOf={avatarOf} />
      <aside className="jk-side">
        <h1 className="jk-side-title">{t.title}</h1>
        <Teams seats={view.seats} winner={view.stage === 'over' ? view.winner : null} />
        {view.stage === 'over' ? (
          <section className="jk-turn sticker">
            <p className="jk-win">{t.wins(t.team[view.winner]!)}</p>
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
                {t.deal(((view.deal - 1) % 3) + 1, [4, 4, 5][(view.deal - 1) % 3]!, view.seats[view.starter]?.name ?? '')}
              </p>
              <p className="jk-turn-name name">
                {TURN_BEFORE[language]}
                <bdi>{turn.name}</bdi>
                {t.turn}
              </p>
              {!turn.bot && secondsLeft !== null && <p className="jk-turn-time">{t.seconds(secondsLeft)}</p>}
            </section>
          )
        )}
        {view.last && <LastText last={view.last} />}
      </aside>
    </div>
  );
}

function LastText({ last }: { last: LastPlay }) {
  const t = useTexts(TEXT);
  return (
    <p key={last.id} className="jk-last">
      {last.text}
      {last.knocked.length > 0 && <strong>{t.knockOut}</strong>}
      {last.auto && <span className="jk-auto">{t.timeRanOut}</span>}
    </p>
  );
}

function Teams({ seats, winner }: { seats: SeatView[]; winner: 0 | 1 | null }) {
  const t = useTexts(TEXT);
  return (
    <div className="jk-teams">
      {([0, 1] as const).map((team) => (
        <section key={team} className={`jk-team sticker ${winner === team ? 'won' : ''}`}>
          <p className="jk-team-name">{t.team[team]}</p>
          {seats
            .filter((s) => s.team === team)
            .map((s) => (
              <p key={s.id} className="jk-team-row">
                <span className="jk-dot" style={{ background: tone(s.tone) }} />
                <bdi className="name">{s.name}</bdi>
                <span className="jk-safe-count">
                  {t.inSafe(s.marbles.filter((m) => m >= SAFE).length, s.marbles.length)}
                </span>
              </p>
            ))}
        </section>
      ))}
    </div>
  );
}

function Board({ view, avatarOf }: { view: PlayView; avatarOf: (id: string) => string }) {
  const t = useTexts(TEXT);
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
      <svg className="jk-board" viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={t.board}>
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
            const change = last?.changes.find((c) => c.seat === seat && c.marble === marble);
            const hitIndex = last?.knocked.findIndex((k) => k.seat === seat && k.marble === marble) ?? -1;
            // How this marble moves on the last play: hops along its path, or flies Home when knocked out.
            let motion: Motion | null = null;
            if (last && change) {
              const path = hopPath(s.arm, change.from, change.to, last.kind).map((p) =>
                p === HOME ? pocketPoint(s.arm) : marblePoint(s.arm, p, 0, 1),
              );
              const order = last.changes.indexOf(change);
              // A 7 split: the second marble waits until the first has landed, so both parts are easy to follow.
              const delay = last.kind === 'split' && order > 0 ? partTime(view, last, 0) + 150 : order * hopTime(1);
              motion = { id: last.id, points: path, hop: path.length > 2 || last.kind === 'forward' || last.kind === 'back' || last.kind === 'split', delay };
            } else if (last && hitIndex >= 0) {
              const from = TRACK_POINTS[last.hitAt?.[hitIndex] ?? -1];
              if (from) motion = { id: last.id, points: [from, [x, y]], hop: false, delay: arrivalDelay(view, last) };
            }
            return (
              <Marble
                key={key}
                at={[x, y]}
                motion={motion}
                className={`${previewMoving.has(key) ? 'picked' : ''} ${previewKnocked.has(key) ? 'doomed' : ''} ${change ? 'moved' : ''} ${hitIndex >= 0 ? 'hit' : ''}`}
              >
                <g
                  key={hitIndex >= 0 ? `hit${last!.id}` : 'still'}
                  className="jk-marble-body"
                  style={hitIndex >= 0 ? { animationDelay: `${arrivalDelay(view, last!)}ms` } : undefined}
                >
                  <circle cx={3} cy={4} r={19} fill="var(--ink)" />
                  <circle r={19} fill={tone(s.tone)} stroke="var(--ink)" strokeWidth={4} />
                  {/* Marbles on the board carry their number (the phone picks them by it); a plain shine at Home. */}
                  {(s.numbers?.[marble] ?? 0) > 0 ? (
                    <text className="jk-marble-no">{s.numbers[marble]}</text>
                  ) : (
                    <circle cx={-6} cy={-7} r={6} fill="var(--paper)" opacity={0.7} />
                  )}
                </g>
              </Marble>
            );
          });
        })}

        {/* Knock-out! A star bursts where the marble was hit; the marble itself flies back Home spinning. */}
        {last?.hitAt?.map((square, i) => {
          const [x, y] = TRACK_POINTS[square] ?? [0, 0];
          return (
            <g key={`hit${last.id}.${i}`} transform={`translate(${x} ${y})`}>
              <g className="jk-pow" style={{ animationDelay: `${arrivalDelay(view, last) + i * 150}ms` }}>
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
                {s.skipped ? t.skips : t.cards(s.cards)}
              </span>
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** `value`, but only `ms` after it changes (null at once). */
function useDelayed<T>(value: T | null, ms: number): T | null {
  const [shown, setShown] = useState<T | null>(null);
  useEffect(() => {
    if (value === null) return setShown(null);
    if (ms <= 0) return setShown(value);
    const timer = setTimeout(() => setShown(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return shown;
}

/** How long one part of a play takes to hop. */
function partTime(view: PlayView, last: LastPlay, index: number): number {
  const c = last.changes[index];
  const seat = c ? view.seats[c.seat] : undefined;
  if (!c || !seat) return 0;
  return hopTime(hopPath(seat.arm, c.from, c.to, last.kind).length - 1);
}

/** When the moving marble arrives (the knock-out happens then; for a split, when the second part lands). */
function arrivalDelay(view: PlayView, last: LastPlay): number {
  if (!last.changes[0]) return 0;
  if (last.kind === 'out' || last.kind === 'swap') return SLIDE_MS * 0.6;
  if (last.kind === 'split') return partTime(view, last, 0) + 150 + partTime(view, last, 1);
  return partTime(view, last, 0);
}

/** Hops: quick, but every square is seen. Long moves speed up so none takes much more than a second. */
const HOP_MS = 95;
const MAX_HOPS_MS = 1300;
const SLIDE_MS = 450;
export const hopTime = (steps: number) => (steps <= 0 ? 0 : Math.min(steps * HOP_MS, MAX_HOPS_MS));

interface Motion {
  /** The play this motion belongs to (each play animates once). */
  id: number;
  points: Point[];
  /** Hop square by square, or slide straight. */
  hop: boolean;
  delay: number;
}

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const at = ([x, y]: Point, scale = 1) => `translate(${x}px, ${y}px) scale(${scale})`;

/** One marble. It sits at `at`; when a play moves it, it hops along the path (or slides) to get there. */
function Marble({ at: [x, y], motion, className, children }: { at: Point; motion: Motion | null; className: string; children: React.ReactNode }) {
  const ref = useRef<SVGGElement>(null);
  const played = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !motion || played.current === motion.id || reducedMotion() || typeof el.animate !== 'function') return;
    played.current = motion.id;
    const { points } = motion;
    if (points.length < 2) return;
    let frames: Keyframe[];
    let duration: number;
    if (motion.hop) {
      // Up and down for every square: scale grows halfway between two squares (a little jump).
      frames = [];
      const steps = points.length - 1;
      points.forEach((p, i) => {
        frames.push({ transform: at(p), offset: i / steps });
        const next = points[i + 1];
        if (next) frames.push({ transform: at([(p[0] + next[0]) / 2, (p[1] + next[1]) / 2], 1.3), offset: (i + 0.5) / steps });
      });
      duration = hopTime(steps);
    } else {
      frames = [{ transform: at(points[0]!) }, { transform: at(points[points.length - 1]!, 1) }];
      duration = SLIDE_MS;
    }
    el.animate(frames, { duration, delay: motion.delay, easing: motion.hop ? 'linear' : 'cubic-bezier(0.3, 1.3, 0.5, 1)', fill: 'backwards' });
  }, [motion]);
  return (
    <g ref={ref} className={`jk-marble ${motion ? '' : 'glide'} ${className}`} style={{ transform: `translate(${x}px, ${y}px)` }}>
      {children}
    </g>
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

