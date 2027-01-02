// Goal Rush on the phone: a game pad. Held sideways: ◀ ▶ (or ▲ ▼ for the side goals) under the left
// thumb, SHOOT under the right. Hold a direction to slide; the phone buzzes when you touch the ball and
// when a goal goes in against you. Upright works too (smaller buttons).
import { useEffect, useRef, useState } from 'react';
import type { PhoneScreenProps } from '@hush/sdk';
import { texts, useTexts } from '@hush/sdk/language';
import { phoneApp } from '@hush/sdk/phone-app';
import { TEAM_NAMES, TEAM_NAMES_AR, type GoalRushInput, type GoalRushPrivate, type GoalRushView, type Race } from './types.ts';
import './goalRush.css';

const TEXT = texts(
  {
    yourGoal: 'Your goal',
    where: ['at the bottom', 'on the left', 'at the top', 'on the right'] as readonly string[],
    colour: ', in your colour on the TV',
    turn: 'Turn your phone sideways',
    turnWhy: 'The buttons get bigger, like a game pad.',
    fullScreen: 'Full screen, sideways',
    upright: 'Play upright',
    letsPlay: "Let's play",
    waitLeader: 'The party leader starts when everyone is ready',
    shoot: 'SHOOT',
    left: 'Left',
    right: 'Right',
    up: 'Up',
    down: 'Down',
    lives: 'Lives',
    goals: 'Goals',
    out: "You're out! Cheer your team on.",
    outSolo: "You're out!",
    team: TEAM_NAMES as readonly string[],
    won: 'You win!',
    lost: 'Good game!',
    teamWins: (name: string) => `${name} wins`,
  },
  {
    yourGoal: 'مرماك',
    where: ['في الأسفل', 'على اليسار', 'في الأعلى', 'على اليمين'],
    colour: '، بلونك على التلفاز',
    turn: 'أدِر هاتفك بالعرض',
    turnWhy: 'تكبر الأزرار مثل يد التحكم.',
    fullScreen: 'ملء الشاشة بالعرض',
    upright: 'العب والهاتف قائم',
    letsPlay: 'هيا نلعب',
    waitLeader: 'يبدأ قائد الحفلة عندما يجهز الجميع',
    shoot: 'سدّد',
    left: 'يسار',
    right: 'يمين',
    up: 'أعلى',
    down: 'أسفل',
    lives: 'الأرواح',
    goals: 'الأهداف',
    out: 'خرجت! شجّع فريقك.',
    outSolo: 'خرجت!',
    team: TEAM_NAMES_AR,
    won: 'فزت!',
    lost: 'لعبة حلوة!',
    teamWins: (name) => `${name} فاز`,
  },
);

const tone = (t: string) => `var(--${t})`;

/** True while the phone is upright. */
function usePortrait(): boolean {
  const query = typeof matchMedia === 'function' ? matchMedia('(orientation: portrait)') : null;
  const [portrait, setPortrait] = useState(query?.matches ?? false);
  useEffect(() => {
    if (!query) return;
    const update = () => setPortrait(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, [query]);
  return portrait;
}

/** Android browsers can go full screen and lock sideways; iPhone Safari cannot. (The phone app turns by itself.) */
const canLock = () =>
  !phoneApp() &&
  typeof document !== 'undefined' &&
  typeof document.documentElement.requestFullscreen === 'function' &&
  typeof (screen.orientation as { lock?: unknown } | undefined)?.lock === 'function';

async function goSideways() {
  try {
    await document.documentElement.requestFullscreen();
    await (screen.orientation as unknown as { lock(o: string): Promise<void> }).lock('landscape');
  } catch {
    // Not allowed here: the player turns the phone by hand.
  }
}

export function GoalRushPhone({ view, privateView: me, isLeader, send }: PhoneScreenProps<GoalRushView | null, GoalRushPrivate | null>) {
  const t = useTexts(TEXT);
  const send_ = (input: GoalRushInput) => send(input);
  const portrait = usePortrait();
  const [upright, setUpright] = useState(false);

  // Buzz: a short one when your paddle touches the ball, a long one when a goal goes in against you.
  const touches = useRef(me?.touches ?? 0);
  const conceded = useRef(me?.conceded ?? 0);
  useEffect(() => {
    if (!me) return;
    if (me.conceded > conceded.current) navigator.vibrate?.(250);
    else if (me.touches > touches.current) navigator.vibrate?.(25);
    touches.current = me.touches;
    conceded.current = me.conceded;
  }, [me?.touches, me?.conceded]);

  // In the phone app the screen turns sideways by itself, and back when the game is over.
  const lying = view !== null && me !== null && view.stage !== 'over';
  useEffect(() => {
    if (!lying) return;
    phoneApp()?.sideways?.(true);
    return () => phoneApp()?.sideways?.(false);
  }, [lying]);

  // Leaving the game: out of full screen, back to upright.
  useEffect(
    () => () => {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    },
    [],
  );

  if (!view || !me) return null;

  const swatch = <span className="gr-me-swatch" style={{ background: tone(me.tone) }} />;
  const whereLine = (
    <p className="gr-where">
      {swatch}
      <span>
        <strong>{t.yourGoal}</strong> {t.where[me.arm]}
        {t.colour}
      </span>
    </p>
  );

  if (view.stage === 'intro') {
    return (
      <div className="gr-phone">
        {whereLine}
        <TurnPicture />
        <p className="gr-turn">{t.turn}</p>
        <p className="gr-turn-why">{t.turnWhy}</p>
        {canLock() && portrait && (
          <button className="button secondary" onClick={() => void goSideways()}>
            {t.fullScreen}
          </button>
        )}
        {isLeader ? (
          <button className="button" onClick={() => send_({ next: true })}>
            {t.letsPlay}
          </button>
        ) : (
          <p className="hint">{t.waitLeader}</p>
        )}
      </div>
    );
  }

  if (view.stage === 'over') {
    const won = view.winner === me.team;
    const winnerName = view.mode !== '2v2' ? (view.goals.find((g) => g.team === view.winner)?.name ?? '') : t.team[view.winner]!;
    return (
      <div className="gr-phone">
        <p className="gr-result">{won ? t.won : t.lost}</p>
        {!won && (
          <p className="gr-where">
            <bdi>{t.teamWins(winnerName)}</bdi>
          </p>
        )}
      </div>
    );
  }

  if (portrait && !upright) {
    return (
      <div className="gr-phone">
        <TurnPicture />
        <p className="gr-turn">{t.turn}</p>
        <p className="gr-turn-why">{t.turnWhy}</p>
        {canLock() && (
          <button className="button" onClick={() => void goSideways()}>
            {t.fullScreen}
          </button>
        )}
        <button className="button secondary" onClick={() => setUpright(true)}>
          {t.upright}
        </button>
      </div>
    );
  }

  return <Pad me={me} send={send_} out={me.out} solo={view.mode !== '2v2'} race={view.race} />;
}

/** The game pad: two hold-to-move buttons and SHOOT. */
function Pad({ me, send, out, solo, race }: { me: GoalRushPrivate; send: (input: GoalRushInput) => void; out: boolean; solo: boolean; race: Race }) {
  const t = useTexts(TEXT);
  // Which direction buttons are held, in the order they were pressed: the last one held wins.
  const held = useRef<(-1 | 1)[]>([]);
  const [pressed, setPressed] = useState<-1 | 0 | 1>(0);
  const sent = useRef<-1 | 0 | 1>(0);

  const update = () => {
    const dir = held.current[held.current.length - 1] ?? 0;
    setPressed(dir);
    if (dir !== sent.current) {
      sent.current = dir;
      send({ move: dir });
    }
  };
  const press = (dir: -1 | 1) => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    // Keep getting this finger's events even if it slides off the button (some browsers refuse: fine).
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* not capturable */
    }
    held.current = [...held.current.filter((d) => d !== dir), dir];
    update();
  };
  const release = (dir: -1 | 1) => () => {
    held.current = held.current.filter((d) => d !== dir);
    update();
  };
  // Stop moving if the pad goes away (game over, out).
  useEffect(() => () => send({ move: 0 }), []);

  // The best of the others: the other team, or the player closest to winning.
  const rival = race ? Math.max(...race.score.filter((_, team) => team !== me.team)) : 0;
  const x = me.axis === 'x';
  const arrows = x ? (['◀', '▶'] as const) : (['▲', '▼'] as const);
  const names = x ? [t.left, t.right] : [t.up, t.down];
  return (
    // A game pad is the same in every language: directions on the left, SHOOT on the right.
    <div className={`gr-pad ${x ? 'axis-x' : 'axis-y'}`} dir="ltr" style={{ '--me': tone(me.tone) } as React.CSSProperties}>
      <div className="gr-pad-dirs">
        {([-1, 1] as const).map((dir, i) => (
          <button
            key={dir}
            className={`gr-dir ${pressed === dir ? 'held' : ''}`}
            disabled={out}
            aria-label={names[i]}
            onPointerDown={press(dir)}
            onPointerUp={release(dir)}
            onPointerCancel={release(dir)}
            onLostPointerCapture={release(dir)}
            onContextMenu={(e) => e.preventDefault()}
          >
            {arrows[i]}
          </button>
        ))}
      </div>
      <div className="gr-pad-info">
        <span className="gr-me-swatch big" style={{ background: tone(me.tone) }} />
        {race ? (
          // Your team's goals first.
          <p className="gr-pad-score" aria-label={`${t.goals}: ${race.score[me.team]} - ${rival}`}>
            <strong>{race.score[me.team]}</strong> – {rival}
          </p>
        ) : out ? (
          <p className="gr-out" dir="auto">
            {solo ? t.outSolo : t.out}
          </p>
        ) : (
          <p className="gr-pad-lives" aria-label={`${t.lives}: ${me.lives}`}>
            {Array.from({ length: me.lives }, (_, i) => (
              <i key={i} />
            ))}
          </p>
        )}
      </div>
      <button
        className="gr-shoot"
        disabled={out}
        onPointerDown={(e) => {
          e.preventDefault();
          navigator.vibrate?.(10);
          send({ shoot: true });
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        {t.shoot}
      </button>
    </div>
  );
}

/** A phone turning from upright to sideways. */
function TurnPicture() {
  return (
    <svg className="gr-turn-pic" viewBox="0 0 120 120" aria-hidden="true">
      <g className="gr-turn-phone">
        <rect x={38} y={16} width={44} height={84} rx={9} fill="var(--paper)" stroke="var(--ink)" strokeWidth={5} />
        <circle cx={60} cy={89} r={4} fill="var(--ink)" />
      </g>
      <path d="M100 40 a44 44 0 0 1 4 40" fill="none" stroke="var(--coral)" strokeWidth={6} strokeLinecap="round" />
      <path d="M96 76 l8 6 l4 -9" fill="none" stroke="var(--coral)" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
