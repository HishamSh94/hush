// Goal Rush on the TV: the octagon arena with every goal, paddle and ball. The server sends ~20 updates
// a second; between them the TV moves the balls on by their speed and glides the paddles, so it looks
// smooth. Moving parts are drawn straight onto the SVG (no React render per frame: light for TVs).
import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { TvScreenProps } from '@hush/sdk';
import { useSoundCue } from '@hush/sdk/sound';
import { Avatar } from '@hush/theme/avatar';
import { arCount, texts, useTexts } from '@hush/sdk/language';
import {
  APOTHEM,
  BALL_RADIUS,
  CORNERS,
  GOAL_HALF,
  HALF_SIDE,
  PADDLE_HALF,
  PADDLE_LINE,
  PADDLE_RADIUS,
  SIZE,
  TANGENTS,
  sidePoint,
  type Vec,
} from './arena.ts';
import { TEAM_NAMES, TEAM_NAMES_AR, type GoalRushView, type GoalView, type Race } from './types.ts';
import './goalRush.css';

export const TEXT = texts(
  {
    name: 'Goal Rush',
    how: 'How to play',
    howToPlay: [
      'Your phone is the game pad: turn it sideways.',
      'Hold ◀ ▶ (or ▲ ▼) to slide your paddle along your goal, the one in your colour.',
      'SHOOT when the ball is close: it flies off hard.',
      'Every goal you let in costs a life. No lives left: your goal closes.',
      'The last player with an open goal wins!',
    ],
    howToRace: (n: number): readonly string[] => [
      'You play in teams: your team-mate guards the goal next to yours.',
      `Get the ball into the other team's goals. The first team to ${n} goals wins!`,
    ],
    howToSolo: (n: number): readonly string[] => [
      'Everyone plays for themselves: the last one to touch the ball gets the goal. An own goal counts for nobody.',
      `The first player to ${n} goals wins!`,
    ],
    raceSolo: (n: number) => `First to ${n} goals`,
    race: (n: number) => `First team to ${n} goals`,
    lives: (n: number) => (n === 1 ? '1 life each' : `${n} lives each`),
    leaderStarts: 'Ready? The party leader starts the game',
    teams: TEAM_NAMES as readonly string[],
    vs: 'vs',
    goal: 'GOAL!',
    noPoint: 'No point for anyone!',
    scores: (name: string) => `${name} scores!`,
    out: 'Out',
    wins: (name: string) => `${name} wins!`,
    arena: 'The Goal Rush arena',
  },
  {
    name: 'جوول رش',
    how: 'طريقة اللعب',
    howToPlay: [
      'هاتفك هو يد التحكم: أدِره بالعرض.',
      'اضغط مطوّلًا على ◀ ▶ (أو ▲ ▼) لتحريك مضربك على طول مرماك، المرمى الذي بلونك.',
      'اضغط «سدّد» عندما تقترب الكرة: تنطلق بقوة.',
      'كل هدف يدخل مرماك يُفقدك روحًا. إذا انتهت أرواحك يُغلق مرماك.',
      'آخر لاعب يبقى مرماه مفتوحًا يفوز!',
    ],
    howToRace: (n) => [
      'تلعبون فريقين: زميلك يحمي المرمى المجاور لمرماك.',
      `أدخِلا الكرة في مرميي الفريق الآخر. أول فريق يسجّل ${arCount(n, 'هدفًا واحدًا', 'هدفين', 'أهداف', 'هدفًا')} يفوز!`,
    ],
    howToSolo: (n) => [
      'كل لاعب يلعب لنفسه: الهدف لآخر من لمس الكرة. والهدف في مرماك لا يُحسب لأحد.',
      `أول لاعب يسجّل ${arCount(n, 'هدفًا واحدًا', 'هدفين', 'أهداف', 'هدفًا')} يفوز!`,
    ],
    raceSolo: (n) => `أول لاعب يسجّل ${arCount(n, 'هدفًا واحدًا', 'هدفين', 'أهداف', 'هدفًا')}`,
    race: (n) => `أول فريق يسجّل ${arCount(n, 'هدفًا واحدًا', 'هدفين', 'أهداف', 'هدفًا')}`,
    lives: (n) => arCount(n, 'روح واحدة لكل لاعب', 'روحان لكل لاعب', 'أرواح لكل لاعب', 'روحًا لكل لاعب'),
    leaderStarts: 'جاهزون؟ قائد الحفلة يبدأ اللعبة',
    teams: TEAM_NAMES_AR as readonly string[],
    vs: 'ضد',
    goal: 'جووول!',
    noPoint: 'لا نقطة لأحد!',
    scores: (name) => `${name} سجّل!`,
    out: 'خرج',
    wins: (name) => `${name} فاز!`,
    arena: 'ملعب جوول رش',
  },
);

const tone = (t: string) => `var(--${t})`;
const pts = (list: Vec[]) => list.map((p) => `${p.x},${p.y}`).join(' ');

/** How far the TV moves a ball on by itself after the last update (more would overshoot bounces). */
const MAX_AHEAD_S = 0.09;

export function GoalRushTv({ view, secondsLeft, players }: TvScreenProps<GoalRushView | null>) {
  const t = useTexts(TEXT);
  const play = view?.stage === 'play' ? view : null;
  const over = view?.stage === 'over' ? view : null;
  const goal = play?.goal ?? over?.goal ?? null;
  useSoundCue('bonk', goal?.n ?? null);
  useSoundCue('tick', play && play.hits > 0 ? play.hits : null);
  useSoundCue('fanfare', over ? 'over' : null);
  useSoundCue('start', play && play.serveAt === 0 && play.balls.length > 0 ? play.balls[0]!.id : null);

  if (!view) return <main className="gr-tv" />;
  const avatarOf = (id: string) => players.find((p) => p.id === id)?.avatar;

  if (view.stage === 'intro') {
    const { race } = view;
    const solo = view.mode === 'solo';
    // The first three lines (the pad) are the same; how to win differs.
    const lines = race ? [...t.howToPlay.slice(0, 3), ...(solo ? t.howToSolo : t.howToRace)(race.to)] : t.howToPlay;
    return (
      <main className="gr-tv gr-center">
        <section className="gr-how sticker">
          <span className="tag gr-tag">
            {t.name} · {race ? (solo ? t.raceSolo : t.race)(race.to) : t.lives(view.lives)}
          </span>
          <h1>{t.how}</h1>
          <ol>
            {lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
          <Teams mode={view.mode} goals={view.goals} avatarOf={avatarOf} />
          <p className="gr-soon">{t.leaderStarts}</p>
        </section>
      </main>
    );
  }

  const winnerName =
    over && (view.mode !== '2v2' ? (view.goals.find((g) => g.team === over.winner)?.name ?? '') : t.teams[over.winner]!);

  return (
    <main className="gr-tv gr-game">
      <Arena view={view}>
        {play && play.serveAt > 0 && <Countdown serveAt={play.serveAt} t={play.t} />}
        {over && (
          <div className="gr-banner gr-win sticker">
            <Named say={t.wins} name={winnerName ?? ''} />
          </div>
        )}
      </Arena>
      <aside className="gr-side">
        {/* Beside the arena: another ball can still be in play. The place is kept free, so the names never jump. */}
        <div className="gr-news">
          {goal && !over && <GoalBanner key={goal.n}>{goal.by >= 0 ? <Named say={t.scores} name={view.goals.find((g) => g.arm === goal.by)?.name ?? ''} /> : view.mode === 'solo' ? t.noPoint : t.goal}</GoalBanner>}
        </div>
        <Teams mode={view.mode} goals={view.goals} avatarOf={avatarOf} race={view.race} showLives />
      </aside>
    </main>
  );
}

/** Players by team, with their colour and lives (or goals, when everyone plays for themselves). */
function Teams({ mode, goals, avatarOf, race = null, showLives = false }: { mode: GoalRushView['mode']; goals: GoalView[]; avatarOf: (id: string) => string | undefined; race?: Race; showLives?: boolean }) {
  const t = useTexts(TEXT);
  const teams = mode === 'solo' ? [goals] : [0, 1].map((team) => goals.filter((g) => g.team === team));
  return (
    <div className="gr-teams">
      {teams.map((list, team) => (
        <section key={team} className="gr-team">
          {mode === '2v2' && (
            <p className="gr-team-name">
              {t.teams[team]}
              {race && (
                // A new key makes the number jump with every goal.
                <strong key={race.score[team]} className="gr-team-score">
                  <bdi dir="ltr">
                    {race.score[team]} / {race.to}
                  </bdi>
                </strong>
              )}
            </p>
          )}
          {list.map((g) => (
            <div key={g.id} className={`gr-player sticker ${g.out ? 'out' : ''}`} style={{ borderColor: tone(g.tone) }}>
              <span className="gr-swatch" style={{ background: tone(g.tone) }} />
              <Avatar avatar={g.cpu && g.id.startsWith('cpu') ? undefined : avatarOf(g.id)} size="4.4vh" decorative />
              <bdi className="name">{g.name}</bdi>
              {mode === 'solo' && race && (
                <strong key={race.score[g.team]} className="gr-team-score">
                  <bdi dir="ltr">
                    {race.score[g.team]} / {race.to}
                  </bdi>
                </strong>
              )}
              {showLives && !race && (
                <span className="gr-lives" aria-label={`${g.lives}`}>
                  {g.out ? t.out : Array.from({ length: g.lives }, (_, i) => <i key={i} style={{ background: tone(g.tone) }} />)}
                </span>
              )}
            </div>
          ))}
          {team === 0 && mode !== 'solo' && <p className="gr-vs">{t.vs}</p>}
        </section>
      ))}
    </div>
  );
}

function Countdown({ serveAt, t }: { serveAt: number; t: number }) {
  // The server's clock arrives with each update: count from that.
  const [left, setLeft] = useState(Math.ceil((serveAt - t) / 1000));
  const base = useRef({ at: performance.now(), t });
  useEffect(() => {
    base.current = { at: performance.now(), t };
  }, [t]);
  useEffect(() => {
    const id = setInterval(() => {
      const now = base.current.t + (performance.now() - base.current.at);
      setLeft(Math.max(1, Math.ceil((serveAt - now) / 1000)));
    }, 100);
    return () => clearInterval(id);
  }, [serveAt]);
  return (
    <div className="gr-count" key={left}>
      {left}
    </div>
  );
}

/** A sentence about a player. The name keeps its own direction (an English name in an Arabic sentence), and only the name is cut when it is too long. */
function Named({ say, name }: { say: (name: string) => string; name: string }) {
  const [before, after] = say('|').split('|');
  return (
    <span className="gr-named">
      <span>{before}</span>
      <bdi>{name}</bdi>
      <span>{after}</span>
    </span>
  );
}

function GoalBanner({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState(true);
  useEffect(() => {
    const id = setTimeout(() => setShown(false), 1600);
    return () => clearTimeout(id);
  }, []);
  if (!shown) return null;
  return (
    <div className="gr-goal sticker">
      {children}
    </div>
  );
}

/** The arena: drawn once per change of open goals; balls and paddles are moved every frame. */
function Arena({ view, children }: { view: Extract<GoalRushView, { stage: 'play' | 'over' }>; children?: React.ReactNode }) {
  const t = useTexts(TEXT);
  const svg = useRef<SVGSVGElement>(null);
  const latest = useRef({ view, at: performance.now() });
  latest.current = useMemo(() => ({ view, at: performance.now() }), [view]);
  const shown = useRef(new Map<string, number>());

  useEffect(() => {
    let frame = 0;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const root = svg.current;
      if (!root) return;
      const { view: v, at } = latest.current;
      const ahead = Math.min(MAX_AHEAD_S, (performance.now() - at) / 1000);
      // Balls: last known place + speed x time since (a little ahead), eased to hide small jumps.
      const balls = v.stage === 'play' ? v.balls : [];
      const els = root.querySelectorAll<SVGGElement>('.gr-ball');
      els.forEach((el, i) => {
        const b = balls[i];
        if (!b) {
          el.style.display = 'none';
          return;
        }
        el.style.display = '';
        const x = b.x + b.vx * ahead;
        const y = b.y + b.vy * ahead;
        const key = `b${b.id}`;
        const px = shown.current.get(`${key}x`);
        const py = shown.current.get(`${key}y`);
        const fresh = px === undefined || py === undefined || Math.hypot(px - x, py - y) > 120;
        const nx = fresh ? x : px + (x - px) * 0.55;
        const ny = fresh ? y : py + (y - py) * 0.55;
        shown.current.set(`${key}x`, nx);
        shown.current.set(`${key}y`, ny);
        el.setAttribute('transform', `translate(${nx} ${ny})`);
        // The ball wears the colour of whoever touched it last (white until then).
        const by = v.goals.find((g) => g.arm === b.by);
        const colour = by ? tone(by.tone) : 'var(--card-face)';
        const skin = el.querySelector<SVGCircleElement>('.gr-ball-skin');
        if (skin && skin.dataset.colour !== colour) {
          skin.dataset.colour = colour;
          skin.style.fill = colour;
        }
      });
      // Paddles glide to their latest place.
      for (const g of v.goals) {
        const el = root.querySelector<SVGGElement>(`.gr-paddle[data-arm="${g.arm}"]`);
        if (!el) continue;
        const was = shown.current.get(`p${g.arm}`) ?? g.pos;
        const pos = was + (g.pos - was) * 0.4;
        shown.current.set(`p${g.arm}`, pos);
        const d = TANGENTS[g.arm]!;
        el.setAttribute('transform', `translate(${d.x * pos} ${d.y * pos})`);
      }
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  const openKey = view.goals.map((g) => `${g.arm}:${g.tone}:${g.out}`).join('|');
  const ballSlots = 3;
  return (
    <div className="gr-arena-wrap">
      <svg ref={svg} className="gr-arena" viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={t.arena}>
        <Field goals={view.goals} key={openKey} />
        {view.goals.map((g) =>
          g.out ? null : (
            <g key={g.arm} className="gr-paddle" data-arm={g.arm}>
              <Paddle arm={g.arm} colour={tone(g.tone)} shots={g.shots} />
            </g>
          ),
        )}
        {Array.from({ length: ballSlots }, (_, i) => (
          <g key={i} className="gr-ball" style={{ display: 'none' }}>
            <circle cx={4} cy={5} r={BALL_RADIUS} fill="var(--ink)" />
            <circle className="gr-ball-skin" r={BALL_RADIUS} stroke="var(--ink)" strokeWidth={5} />
            <circle cx={-5} cy={-5} r={4} fill="var(--yellow)" />
          </g>
        ))}
      </svg>
      {children}
    </div>
  );
}

function Paddle({ arm, colour, shots }: { arm: number; colour: string; shots: number }) {
  const a = sidePoint(arm, -PADDLE_HALF, PADDLE_LINE);
  const b = sidePoint(arm, PADDLE_HALF, PADDLE_LINE);
  const mid = sidePoint(arm, 0, PADDLE_LINE);
  return (
    <>
      {shots > 0 && <circle key={shots} cx={mid.x} cy={mid.y} r={70} className="gr-kick" stroke={colour} />}
      <line x1={a.x + 4} y1={a.y + 5} x2={b.x + 4} y2={b.y + 5} stroke="var(--ink)" strokeWidth={PADDLE_RADIUS * 2} strokeLinecap="round" />
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--ink)" strokeWidth={PADDLE_RADIUS * 2} strokeLinecap="round" />
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={colour} strokeWidth={PADDLE_RADIUS * 2 - 9} strokeLinecap="round" />
    </>
  );
}

/** The still parts: the octagon floor, the goals in their players' colours (closed ones barred), lives. */
const Field = memo(function Field({ goals }: { goals: GoalView[] }) {
  const byArm = new Map(goals.map((g) => [g.arm, g]));
  return (
    <>
      <polygon points={pts(CORNERS.map((c) => ({ x: c.x + 10, y: c.y + 12 })))} fill="var(--ink)" />
      <polygon points={pts(CORNERS)} fill="var(--butter)" stroke="var(--ink)" strokeWidth={10} strokeLinejoin="round" />
      <circle cx={500} cy={500} r={90} fill="none" stroke="var(--ink-faint)" strokeWidth={5} strokeDasharray="14 12" />
      <circle cx={500} cy={500} r={10} fill="var(--on-card-faint)" />
      {[0, 1, 2, 3].map((arm) => {
        const g = byArm.get(arm);
        const open = g && !g.out;
        const depth = 46;
        const mouth = [sidePoint(arm, -GOAL_HALF), sidePoint(arm, GOAL_HALF)];
        const back = [sidePoint(arm, GOAL_HALF, APOTHEM + depth), sidePoint(arm, -GOAL_HALF, APOTHEM + depth)];
        const ends = [sidePoint(arm, -HALF_SIDE), sidePoint(arm, HALF_SIDE)];
        return (
          <g key={arm}>
            {g && (
              <polygon
                points={pts([...mouth, ...back])}
                fill={open ? tone(g.tone) : 'var(--ink-faint)'}
                stroke="var(--ink)"
                strokeWidth={8}
                strokeLinejoin="round"
                opacity={open ? 1 : 0.55}
              />
            )}
            {/* The goal line: a wall where there is no open goal. */}
            {open ? (
              <>
                <line x1={ends[0]!.x} y1={ends[0]!.y} x2={mouth[0]!.x} y2={mouth[0]!.y} stroke="var(--ink)" strokeWidth={14} strokeLinecap="round" />
                <line x1={mouth[1]!.x} y1={mouth[1]!.y} x2={ends[1]!.x} y2={ends[1]!.y} stroke="var(--ink)" strokeWidth={14} strokeLinecap="round" />
                <circle cx={mouth[0]!.x} cy={mouth[0]!.y} r={12} fill={tone(g.tone)} stroke="var(--ink)" strokeWidth={5} />
                <circle cx={mouth[1]!.x} cy={mouth[1]!.y} r={12} fill={tone(g.tone)} stroke="var(--ink)" strokeWidth={5} />
              </>
            ) : (
              <line x1={ends[0]!.x} y1={ends[0]!.y} x2={ends[1]!.x} y2={ends[1]!.y} stroke="var(--ink)" strokeWidth={14} strokeLinecap="round" />
            )}
            {/* Lives: dots in the goal's colour along the outside of the goal. */}
            {g &&
              open &&
              Array.from({ length: g.lives }, (_, i) => {
                const p = sidePoint(arm, (i - (g.lives - 1) / 2) * 26, APOTHEM + depth + 26);
                return <circle key={i} cx={p.x} cy={p.y} r={9} fill={tone(g.tone)} stroke="var(--ink)" strokeWidth={4} />;
              })}
          </g>
        );
      })}
    </>
  );
});
