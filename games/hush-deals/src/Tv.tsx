// Hush Deals on the TV: a wide board that fills the screen, every place with its owner and buildings,
// each player as a name pin in their seat colour that walks space by space, dice that tumble across
// the middle, this turn's news in big letters (until the turn ends), a log box, and the players' money.
import { useEffect, useRef, useState } from 'react';
import type { TvScreenProps } from '@hush/sdk';
import { texts, useLanguage, useTexts } from '@hush/sdk/language';
import { useSoundCue } from '@hush/sdk/sound';
import { seatTone, toneClass } from '@hush/theme';
import { Avatar } from '@hush/theme/avatar';
import type { PlayerInfo } from '@hush/shared';
import { JAM, SPACES, TOWER, ownable, type Space } from './board.ts';
import { IntroTv } from './Intro.tsx';
import { cardText, eventText, money, spaceName } from './labels.ts';
import { DICE_MS, STEP_MS, type DealEvent, type DealsIntro, type DealsView, type DeedView, type PlayerView } from './types.ts';
import './hushDeals.css';

const TEXT = texts(
  {
    title: 'Hush Deals',
    turn: (name: string) => `${name}'s turn`,
    roll: 'Roll the dice on your phone',
    rolling: 'Rolling…',
    moving: 'On the move…',
    buy: (place: string, price: string) => `Buy ${place} for ${price}, or send it to auction?`,
    auction: 'Auction! Bid on your phone',
    noBids: 'No bids yet',
    highBid: (name: string, amount: string) => `${name}: ${amount}`,
    after: 'Build, borrow or make a deal on your phone, then end the turn',
    again: 'Double! Roll again',
    cpuTurn: (name: string) => `${name} is playing…`,
    debt: (name: string, amount: string) => `${name} owes ${amount}: sell or borrow to pay`,
    trade: (a: string, b: string) => `${a} offers ${b} a deal`,
    gives: (name: string) => `${name} gives`,
    nothing: 'Nothing',
    inJam: 'In the jam',
    out: 'Out',
    minutesLeft: (n: number) => `${n} min left`,
    wins: (name: string) => `${name} wins!`,
    worth: 'Worth',
    places: (n: number) => (n === 1 ? '1 place' : `${n} places`),
    wasta: 'Wasta',
    souq: 'Souq',
    board: 'Hush Deals board',
    loan: 'Loan',
    log: 'Log',
    thisTurn: 'This turn',
    drew: (name: string, deck: string) => `${name} drew a ${deck} card`,
    happens: (s: number) => `Happens in ${s} s`,
    decks: 'Wasta and Souq cards',
    seconds: (s: number) => `${s} s`,
  },
  {
    title: 'Hush Deals',
    turn: (name) => `دور ${name}`,
    roll: 'ارمِ النرد من هاتفك',
    rolling: 'النرد يدور…',
    moving: 'في الطريق…',
    buy: (place, price) => `يشتري ${place} بـ${price} أم يطرحه في المزاد؟`,
    auction: 'مزاد! زايد من هاتفك',
    noBids: 'لا مزايدات بعد',
    highBid: (name, amount) => `${name}: ${amount}`,
    after: 'ابنِ أو اقترض أو اعقد صفقة من هاتفك، ثم أنهِ الدور',
    again: 'زوج! ارمِ مرة أخرى',
    cpuTurn: (name) => `${name} يلعب…`,
    debt: (name, amount) => `على ${name} ${amount}: يبيع أو يقترض ليدفع`,
    trade: (a, b) => `${a} يعرض صفقة على ${b}`,
    gives: (name) => `يعطي ${name}`,
    nothing: 'لا شيء',
    inJam: 'في الأزمة',
    out: 'خرج',
    minutesLeft: (n) => `باقي ${n} دقيقة`,
    wins: (name) => `${name} يفوز!`,
    worth: 'الثروة',
    places: (n) => (n === 1 ? 'مكان واحد' : n === 2 ? 'مكانان' : n <= 10 ? `${n} أماكن` : `${n} مكانًا`),
    wasta: 'واسطة',
    souq: 'سوق',
    board: 'لوحة Hush Deals',
    loan: 'قرض',
    log: 'سجل اللعب',
    thisTurn: 'في هذا الدور',
    drew: (name, deck) => `${name} سحب بطاقة ${deck}`,
    happens: (s) => `تُنفَّذ بعد ${s} ث`,
    decks: 'بطاقات الواسطة والسوق',
    seconds: (s) => `${s} ث`,
  },
);
type T = (typeof TEXT)['en'];

/** A player's face (the computer has no phone, so no avatar of its own). */
const faceOf = (p: PlayerView, info: PlayerInfo | undefined) => info?.avatar ?? (p.cpu ? 'glasses' : '');

/** The dice tumble DICE_MS, then a pin walks STEP_MS per space (the referee waits for this before a card acts). */
const FAST_STEP_MS = 120; // a card that sends you far walks faster

/** Row and column (1..11) of each space: Downtown in a corner, then round the edge. */
function cellOf(i: number): [row: number, col: number] {
  if (i <= 10) return [11, 11 - i];
  if (i < 20) return [11 - (i - 10), 1];
  if (i <= 30) return [1, i - 19];
  return [i - 29, 11];
}
/** Which edge a space is on (its colour bar faces the middle). */
const edgeOf = (i: number) => (i % 10 === 0 ? 'corner' : i < 10 ? 'bottom' : i < 20 ? 'left' : i < 30 ? 'top' : 'right');

/** The board's tracks: corners are CORNER times a normal space (same numbers as in hushDeals.css). */
const CORNER = 1.35;
const TRACKS = 2 * CORNER + 9;
/** Where row/column n (1..11) starts and how big it is, in % of the board. */
function track(n: number): [start: number, size: number] {
  const start = n === 1 ? 0 : CORNER + (n - 2);
  const size = n === 1 || n === 11 ? CORNER : 1;
  return [(start / TRACKS) * 100, (size / TRACKS) * 100];
}

/** Small drawings for the special spaces (ink lines, no emoji: same on every TV). */
const ICON: Partial<Record<Space['kind'], string>> = {
  start: 'M20 12H6M12 5l-7 7 7 7', // points the way pieces go (mirrored in Arabic)
  jam: 'M3 14l2-6h14l2 6v4H3zM7 18v2M17 18v2M6 14h.01M18 14h.01',
  coffee: 'M4 8h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 10h2a2 2 0 0 1 0 4h-2M8 3v2M12 3v2',
  camera: 'M3 8h4l2-3h6l2 3h4v11H3zM12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6',
  tax: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  trip: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16',
  bill: 'M13 2L5 13h6l-1 9 8-11h-6z',
};
function SpaceIcon({ d }: { d: string }) {
  return (
    <svg className="hd-cell-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** The dice: after a new roll they show random faces for DICE_MS, then the real roll. */
function useRolling(rollId: number | undefined) {
  const [rolling, setRolling] = useState(false);
  const [faces, setFaces] = useState<[number, number]>([1, 1]);
  const first = useRef(rollId);
  useEffect(() => {
    if (rollId === undefined || rollId === first.current) return;
    first.current = undefined; // every later change is a new roll
    setRolling(true);
    const face = () => 1 + Math.floor(Math.random() * 6);
    const spin = setInterval(() => setFaces([face(), face()]), 90);
    const stop = setTimeout(() => {
      clearInterval(spin);
      setRolling(false);
    }, DICE_MS);
    return () => {
      clearInterval(spin);
      clearTimeout(stop);
    };
  }, [rollId]);
  return { rolling, faces };
}

/**
 * Where each pin stands on the TV. The referee moves a player at once; the TV walks the pin there one
 * space at a time after the dice land (backwards for "go back 3", straight there when sent to the jam).
 */
function useWalk(view: DealsView | null, rolling: boolean) {
  const [shown, setShown] = useState<Record<string, number>>({});
  const shownRef = useRef(shown);
  const viewRef = useRef(view);
  viewRef.current = view;
  // New players (and a TV that just opened) start where they are, no walk.
  useEffect(() => {
    if (!view) return;
    const missing = view.players.filter((p) => !(p.id in shownRef.current));
    if (!missing.length) return;
    shownRef.current = { ...shownRef.current, ...Object.fromEntries(missing.map((p) => [p.id, p.pos])) };
    setShown(shownRef.current);
  }, [view]);
  useEffect(() => {
    if (rolling) return;
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      const v = viewRef.current;
      let next: Record<string, number> | null = null;
      let far = false;
      for (const p of v?.players ?? []) {
        const at = shownRef.current[p.id];
        if (at === undefined || at === p.pos) continue;
        next ??= { ...shownRef.current };
        const ahead = (p.pos - at + 40) % 40;
        if (p.jam >= 0 && p.pos === JAM) next[p.id] = p.pos; // sent to the jam: no walk, no salary
        else if (ahead >= 37) next[p.id] = (at + 39) % 40; // "go back 3 spaces"
        else {
          next[p.id] = (at + 1) % 40;
          if (ahead > 12) far = true;
        }
      }
      if (next) {
        shownRef.current = next;
        setShown(next);
      }
      timer = setTimeout(step, far ? FAST_STEP_MS : STEP_MS);
    };
    timer = setTimeout(step, 60);
    return () => clearTimeout(timer);
  }, [rolling]);
  const walking = !!view?.players.some((p) => shown[p.id] !== undefined && shown[p.id] !== p.pos);
  return { shown, walking };
}

export function HushDealsTv({ view, ...rest }: TvScreenProps<DealsView | DealsIntro | null>) {
  return view?.stage === 'intro' ? <IntroTv view={view} /> : <Board view={view} {...rest} />;
}

function Board({ view, players, secondsLeft }: TvScreenProps<DealsView | null>) {
  const language = useLanguage();
  const t = useTexts(TEXT);
  const { rolling, faces } = useRolling(view?.rollId);
  const { shown, walking } = useWalk(view, rolling);
  const settled = !rolling && !walking;
  useSoundCue('start', view?.rollId || null);
  const stepKey = Object.values(shown).join(',');
  useSoundCue('tick', walking ? stepKey : null);
  useSoundCue('whoosh', settled ? (view?.card?.id ?? null) : null);
  const lastEvent = view?.events[view.events.length - 1];
  useSoundCue('ding', lastEvent && (lastEvent.kind === 'buy' || (lastEvent.kind === 'auction' && lastEvent.who)) ? lastEvent.id : null);
  useSoundCue('bonk', settled && lastEvent && (lastEvent.kind === 'jam' || lastEvent.kind === 'out') ? lastEvent.id : null);
  useSoundCue('fanfare', view?.stage === 'over' ? 'over' : null);
  if (!view) return <div className="hd-tv" />;
  const nameOf = (id: string) => view.players.find((p) => p.id === id)?.name ?? '';
  const seatOf = (id: string) => view.players.find((p) => p.id === id)?.seat ?? 0;
  const deeds = new Map(view.deeds.map((d) => [d.space, d]));
  const current = view.players.find((p) => p.id === view.turn);
  const currentAt = current ? shown[current.id] : undefined;
  return (
    <div className="hd-tv" lang={language}>
      <div className="hd-board" role="img" aria-label={t.board}>
        {SPACES.map((s, i) => {
          const [row, col] = cellOf(i);
          const deed = deeds.get(i);
          return (
            <div
              key={i}
              className={`hd-cell ${edgeOf(i)} ${s.kind} ${currentAt === i && view.stage === 'play' ? 'here' : ''} ${deed?.loan ? 'loaned' : ''}`}
              style={{ gridRow: row, gridColumn: col }}
            >
              {s.kind === 'place' && <span className={`hd-bar hd-g${s.group}`} />}
              <span className="hd-cell-name">{(s.kind === 'trip' || s.kind === 'bill' ? s.short : s.name)[language]}</span>
              {ICON[s.kind] && <SpaceIcon d={ICON[s.kind]!} />}
              {s.kind === 'card' && <span className={`hd-cell-deck ${s.deck}`}>?</span>}
              {deed ? <Owner deed={deed} seat={seatOf(deed.owner)} t={t} /> : ownable(i) && <span className="hd-cell-price">{money(ownable(i)!.price, language)}</span>}
            </div>
          );
        })}
        <Middle view={view} players={players} seatOf={seatOf} nameOf={nameOf} secondsLeft={secondsLeft} rolling={rolling} faces={faces} settled={settled} />
        <Pins view={view} shown={shown} players={players} />
      </div>
    </div>
  );
}

/** Each player's pin (seat colour, face, name), drawn over the board so it can walk from space to space. */
function Pins({ view, shown, players }: { view: DealsView; shown: Record<string, number>; players: PlayerInfo[] }) {
  const bySpace = new Map<number, string[]>();
  for (const p of view.players) {
    const at = shown[p.id];
    if (p.out || at === undefined) continue;
    bySpace.set(at, [...(bySpace.get(at) ?? []), p.id]);
  }
  return (
    <div className="hd-pins" aria-hidden="true">
      {view.players.map((p) => {
        const at = shown[p.id];
        if (p.out || at === undefined) return null;
        const [row, col] = cellOf(at);
        const [top, height] = track(row);
        const [start, width] = track(col);
        const here = bySpace.get(at)!;
        const info = players.find((x) => x.id === p.id);
        const turn = p.id === view.turn && view.stage === 'play';
        // Several players on one space: pile them up so every name shows and none falls off the screen.
        const n = here.length;
        const k = here.indexOf(p.id);
        const edge = edgeOf(at);
        /** On the top and bottom rows the pile covers its own space first (2 names at most), then the middle. */
        const outside = Math.min(Math.max(n - 2, 0), 2);
        const pile =
          edge === 'top' ? k - outside
          : edge === 'bottom' ? k - (n - 1) + outside
          : edge === 'corner' && row === 11 ? k - (n - 1)
          : edge === 'corner' ? k - Math.min((n - 1) / 2, 2)
          : k - (n - 1) / 2;
        return (
          <div
            key={p.id}
            className={`hd-pin-spot ${edge}`}
            style={{ top: `${top}%`, height: `${height}%`, insetInlineStart: `${start}%`, width: `${width}%`, zIndex: turn ? 3 : 2 }}
          >
            <span className={`hd-pin ${toneClass(seatTone(p.seat))} ${turn ? 'turn' : ''} ${p.cpu ? 'cpu' : ''}`} style={{ translate: `0 ${pile * 3.4}vh` }}>
              <Avatar avatar={faceOf(p, info)} size="2.8vh" decorative />
              <bdi className="hd-pin-name">{p.name}</bdi>
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** A player's seat number in their seat colour: shown on their places and beside their name. */
function SeatBadge({ seat, className = '' }: { seat: number; className?: string }) {
  return <span className={`hd-seat ${toneClass(seatTone(seat))} ${className}`}>{seat}</span>;
}

function Owner({ deed, seat, t }: { deed: DeedView; seat: number; t: T }) {
  return (
    <span className="hd-owner">
      <SeatBadge seat={seat} />
      {deed.loan ? (
        <span className="hd-loan">{t.loan}</span>
      ) : deed.floors === TOWER ? (
        <span className="hd-tower" aria-label="tower">▲</span>
      ) : (
        Array.from({ length: deed.floors }, (_, k) => <span key={k} className="hd-floor" />)
      )}
    </span>
  );
}

function Middle({
  view,
  players,
  seatOf,
  nameOf,
  secondsLeft,
  rolling,
  faces,
  settled,
}: {
  view: DealsView;
  players: PlayerInfo[];
  seatOf: (id: string) => number;
  nameOf: (id: string) => string;
  secondsLeft: number | null;
  rolling: boolean;
  faces: [number, number];
  settled: boolean;
}) {
  const t = useTexts(TEXT);
  const language = useLanguage();
  const m = (n: number) => money(n, language);
  if (view.stage === 'over') {
    return (
      <div className="hd-middle over">
        <h1 className="hd-title">{t.title}</h1>
        <p className="hd-win sticker">{view.winner ? t.wins(nameOf(view.winner)) : ''}</p>
        <Players view={view} players={players} seatOf={seatOf} />
      </div>
    );
  }
  let prompt: string;
  if (rolling) prompt = t.rolling;
  else if (!settled) prompt = t.moving;
  else if (view.step === 'card' && view.card) prompt = t.drew(nameOf(view.turn), view.card.deck === 'wasta' ? t.wasta : t.souq);
  else if (view.step === 'buy' && view.offer !== null) prompt = t.buy(spaceName(view.offer, language), m(ownable(view.offer)!.price));
  else if (view.step === 'auction') prompt = t.auction;
  else if (view.step === 'debt' && view.debt) prompt = t.debt(nameOf(view.debt.from), m(view.debt.amount));
  else if (view.step === 'trade' && view.trade) prompt = t.trade(nameOf(view.trade.from), nameOf(view.trade.to));
  else if (view.players.find((p) => p.id === view.turn)?.cpu) prompt = t.cpuTurn(nameOf(view.turn));
  else if (view.step === 'after') prompt = view.again ? t.again : t.after;
  else prompt = t.roll;
  // This turn's news stays in big letters until the turn ends; the dice and the card say the rest.
  const news = view.events.filter((e) => e.id > view.turnFrom && e.kind !== 'roll' && e.kind !== 'card').reverse();
  return (
    <div className="hd-middle">
      <div className="hd-top">
        <Players view={view} players={players} seatOf={seatOf} />
        {view.minutesLeft !== null && <span className="hd-clock tag">{t.minutesLeft(view.minutesLeft)}</span>}
      </div>
      <div className="hd-centre">
        <Decks drawing={view.step === 'card' && view.card ? view.card.deck : null} t={t} />
        <div className="hd-main">
          <div className="hd-turn">
            <SeatBadge seat={seatOf(view.turn)} className="big" />
            <bdi className="hd-turn-name">{t.turn(nameOf(view.turn))}</bdi>
            {secondsLeft !== null && <span className="tag">{t.seconds(secondsLeft)}</span>}
          </div>
          {(view.dice || rolling) && (
            <div className={`hd-dice spin-${view.rollId % 2} ${rolling ? 'rolling' : ''}`}>
              <Die n={rolling ? faces[0] : view.dice![0]} />
              <Die n={rolling ? faces[1] : view.dice![1]} />
            </div>
          )}
          <p className="hd-prompt">{prompt}</p>
          {settled && (
            <div className="hd-focus">
              {view.step === 'auction' && view.auction && (
                <div className="hd-auction sticker">
                  <span className="hd-auction-place">{spaceName(view.auction.space, language)}</span>
                  <span className="hd-auction-bid">{view.auction.by ? t.highBid(nameOf(view.auction.by), m(view.auction.high)) : t.noBids}</span>
                </div>
              )}
              {view.step === 'trade' && view.trade && (
                <div className="hd-trade sticker">
                  {(
                    [
                      [view.trade.from, view.trade.give, view.trade.giveCash],
                      [view.trade.to, view.trade.get, view.trade.getCash],
                    ] as const
                  ).map(([who, spaces, cash]) => (
                    <div key={who}>
                      <p className="hd-trade-who">{t.gives(nameOf(who))}</p>
                      <p className="hd-trade-what">{[...spaces.map((i) => spaceName(i, language)), ...(cash ? [m(cash)] : [])].join(' · ') || t.nothing}</p>
                    </div>
                  ))}
                </div>
              )}
              {view.card && view.step !== 'card' && view.step !== 'auction' && view.step !== 'trade' && (
                <div className={`hd-card sticker ${view.card.deck} flip-${view.card.id % 2}`}>
                  <span className="hd-card-deck">{view.card.deck === 'wasta' ? t.wasta : t.souq}</span>
                  <span className="hd-card-text">{cardText(view.card.deck, view.card.card, language)}</span>
                </div>
              )}
              {news.length > 0 && (
                <ul className="hd-news" aria-label={t.thisTurn}>
                  {news.slice(0, 3).map((e) => (
                    <li key={e.id} className="sticker">
                      {eventText(e, nameOf, language)}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
        <Log events={view.events} nameOf={nameOf} seatOf={seatOf} t={t} />
      </div>
      {view.step === 'card' && view.card && settled && (
        <div className="hd-reveal">
          <div className={`hd-card big sticker ${view.card.deck} draw-${view.card.id % 2}`}>
            <span className="hd-card-deck">{view.card.deck === 'wasta' ? t.wasta : t.souq}</span>
            <span className="hd-card-text">{cardText(view.card.deck, view.card.card, language)}</span>
            <bdi className="hd-card-who">{t.drew(nameOf(view.turn), view.card.deck === 'wasta' ? t.wasta : t.souq)}</bdi>
            {secondsLeft !== null && <span className="hd-card-time tag">{t.happens(Math.min(secondsLeft, 5))}</span>}
          </div>
        </div>
      )}
    </div>
  );
}

/** The two card piles in the middle of the board; the one being drawn from lifts. */
function Decks({ drawing, t }: { drawing: 'wasta' | 'souq' | null; t: T }) {
  return (
    <div className="hd-decks" aria-label={t.decks}>
      {(['wasta', 'souq'] as const).map((deck) => (
        <div key={deck} className={`hd-pile ${deck} ${drawing === deck ? 'drawing' : ''}`}>
          <span className="hd-pile-card" />
          <span className="hd-pile-card" />
          <span className="hd-pile-card top">
            <span className="hd-pile-mark">?</span>
            <span className="hd-pile-name">{deck === 'wasta' ? t.wasta : t.souq}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

/** Everything that happened lately, newest on top, in its own box. */
function Log({ events, nameOf, seatOf, t }: { events: DealEvent[]; nameOf: (id: string) => string; seatOf: (id: string) => number; t: T }) {
  const language = useLanguage();
  return (
    <section className="hd-log sticker" aria-label={t.log}>
      <h2 className="hd-log-title">{t.log}</h2>
      <ul>
        {[...events].reverse().map((e) => (
          <li key={e.id}>
            {'who' in e && e.who ? <span className={`hd-log-dot ${toneClass(seatTone(seatOf(e.who)))}`} /> : <span className="hd-log-dot none" />}
            <span>{eventText(e, nameOf, language)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The players in a row at the top of the middle: face, seat, name, money. */
function Players({ view, players, seatOf }: { view: DealsView; players: PlayerInfo[]; seatOf: (id: string) => number }) {
  const t = useTexts(TEXT);
  const language = useLanguage();
  const list = view.stage === 'over' ? [...view.players].sort((a, b) => b.worth - a.worth) : view.players;
  return (
    <ul className="hd-players">
      {list.map((p) => {
        const count = view.deeds.filter((d) => d.owner === p.id).length;
        const info = players.find((x) => x.id === p.id);
        return (
          <li
            key={p.id}
            className={`hd-player sticker ${p.id === view.turn && view.stage === 'play' ? 'turn' : ''} ${p.out ? 'out' : ''} ${view.winner === p.id ? 'won' : ''} ${info && !info.connected ? 'away' : ''}`}
          >
            <span className="hd-player-face">
              <Avatar avatar={faceOf(p, info)} size="3.6vh" decorative />
              <SeatBadge seat={seatOf(p.id)} className="corner" />
            </span>
            <span className="hd-player-text">
              <bdi className="hd-player-name">{p.name}</bdi>
              <span className="hd-player-sub">
                {p.out ? t.out : view.stage === 'over' ? `${t.worth} ${money(p.worth, language)}` : `${money(p.cash, language)} · ${p.jam >= 0 ? t.inJam : t.places(count)}`}
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

const PIPS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
function Die({ n }: { n: number }) {
  return (
    <span className="hd-die" role="img" aria-label={String(n)}>
      {Array.from({ length: 9 }, (_, k) => (
        <span key={k} className={PIPS[n]!.includes(k) ? 'pip' : ''} />
      ))}
    </span>
  );
}
