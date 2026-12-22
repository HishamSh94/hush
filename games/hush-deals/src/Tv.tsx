// Hush Deals on the TV: the board with every place, owner and building, the players' pieces (their
// avatars), the dice, the card just drawn, auctions and deals in the middle, and everyone's money beside it.
import type { TvScreenProps } from '@hush/sdk';
import { texts, useLanguage, useTexts } from '@hush/sdk/language';
import { useSoundCue } from '@hush/sdk/sound';
import { seatTone, toneClass } from '@hush/theme';
import { Avatar } from '@hush/theme/avatar';
import type { PlayerInfo } from '@hush/shared';
import { SPACES, TOWER, ownable, type Space } from './board.ts';
import { cardText, eventText, money, spaceName } from './labels.ts';
import type { DealsView, DeedView, PlayerView } from './types.ts';
import './hushDeals.css';

const TEXT = texts(
  {
    title: 'Hush Deals',
    turn: (name: string) => `${name}'s turn`,
    roll: 'Roll the dice on your phone',
    buy: (place: string, price: string) => `Buy ${place} for ${price}, or send it to auction?`,
    auction: 'Auction! Bid on your phone',
    noBids: 'No bids yet',
    highBid: (name: string, amount: string) => `${name}: ${amount}`,
    after: 'Build, borrow or trade on your phone, then end the turn',
    again: 'Double! Roll again',
    debt: (name: string, amount: string) => `${name} owes ${amount}: sell or borrow to pay`,
    trade: (a: string, b: string) => `${a} offers ${b} a deal`,
    gives: (name: string) => `${name} gives`,
    nothing: 'Nothing',
    inJam: 'In the traffic jam',
    out: 'Out',
    minutesLeft: (n: number) => `${n} min left`,
    wins: (name: string) => `${name} wins!`,
    worth: 'Worth',
    places: (n: number) => (n === 1 ? '1 place' : `${n} places`),
    wasta: 'Wasta',
    souq: 'Souq',
    board: 'Hush Deals board',
    loan: 'Loan',
    seconds: (s: number) => `${s} s`,
  },
  {
    title: 'Hush Deals',
    turn: (name) => `دور ${name}`,
    roll: 'ارمِ النرد من هاتفك',
    buy: (place, price) => `يشتري ${place} بـ${price} أم يطرحه في المزاد؟`,
    auction: 'مزاد! زايد من هاتفك',
    noBids: 'لا مزايدات بعد',
    highBid: (name, amount) => `${name}: ${amount}`,
    after: 'ابنِ أو اقترض أو اعقد صفقة من هاتفك، ثم أنهِ الدور',
    again: 'زوج! ارمِ مرة أخرى',
    debt: (name, amount) => `على ${name} ${amount}: يبيع أو يقترض ليدفع`,
    trade: (a, b) => `${a} يعرض صفقة على ${b}`,
    gives: (name) => `يعطي ${name}`,
    nothing: 'لا شيء',
    inJam: 'في أزمة السير',
    out: 'خرج',
    minutesLeft: (n) => `باقي ${n} دقيقة`,
    wins: (name) => `${name} يفوز!`,
    worth: 'الثروة',
    places: (n) => (n === 1 ? 'مكان واحد' : n === 2 ? 'مكانان' : n <= 10 ? `${n} أماكن` : `${n} مكانًا`),
    wasta: 'واسطة',
    souq: 'سوق',
    board: 'لوحة Hush Deals',
    loan: 'قرض',
    seconds: (s) => `${s} ث`,
  },
);

/** Row and column (1..11) of each space: Downtown in a corner, then round the edge. */
function cellOf(i: number): [row: number, col: number] {
  if (i <= 10) return [11, 11 - i];
  if (i < 20) return [11 - (i - 10), 1];
  if (i <= 30) return [1, i - 19];
  return [i - 29, 11];
}
/** Which edge a space is on (its colour bar faces the middle). */
const edgeOf = (i: number) => (i % 10 === 0 ? 'corner' : i < 10 ? 'bottom' : i < 20 ? 'left' : i < 30 ? 'top' : 'right');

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

export function HushDealsTv({ view, players, secondsLeft }: TvScreenProps<DealsView | null>) {
  const language = useLanguage();
  useSoundCue('start', view?.rollId || null);
  useSoundCue('whoosh', view?.card?.id ?? null);
  const lastEvent = view?.events[view.events.length - 1];
  useSoundCue('ding', lastEvent && (lastEvent.kind === 'buy' || (lastEvent.kind === 'auction' && lastEvent.who)) ? lastEvent.id : null);
  useSoundCue('bonk', lastEvent && (lastEvent.kind === 'jam' || lastEvent.kind === 'out') ? lastEvent.id : null);
  useSoundCue('fanfare', view?.stage === 'over' ? 'over' : null);
  if (!view) return <div className="hd-tv" />;
  const avatarOf = (id: string) => players.find((p) => p.id === id)?.avatar ?? '';
  const nameOf = (id: string) => view.players.find((p) => p.id === id)?.name ?? '';
  const seatOf = (id: string) => players.find((p) => p.id === id)?.seat ?? 0;
  return (
    <div className="hd-tv" lang={language}>
      <Board view={view} avatarOf={avatarOf} seatOf={seatOf} nameOf={nameOf} secondsLeft={secondsLeft} />
      <Side view={view} players={players} avatarOf={avatarOf} seatOf={seatOf} />
    </div>
  );
}

function Board({ view, avatarOf, seatOf, nameOf, secondsLeft }: { view: DealsView; avatarOf: (id: string) => string; seatOf: (id: string) => number; nameOf: (id: string) => string; secondsLeft: number | null }) {
  const t = useTexts(TEXT);
  const language = useLanguage();
  const deeds = new Map(view.deeds.map((d) => [d.space, d]));
  const current = view.players.find((p) => p.id === view.turn);
  return (
    <div className="hd-board" role="img" aria-label={t.board}>
      {SPACES.map((s, i) => {
        const [row, col] = cellOf(i);
        const deed = deeds.get(i);
        const here = view.players.filter((p) => !p.out && p.pos === i);
        return (
          <div
            key={i}
            className={`hd-cell ${edgeOf(i)} ${s.kind} ${current?.pos === i && view.stage === 'play' ? 'here' : ''} ${deed?.loan ? 'loaned' : ''}`}
            style={{ gridRow: row, gridColumn: col }}
          >
            {s.kind === 'place' && <span className={`hd-bar hd-g${s.group}`} />}
            <span className="hd-cell-name">{(s.kind === 'trip' || s.kind === 'bill' ? s.short : s.name)[language]}</span>
            {ICON[s.kind] && <SpaceIcon d={ICON[s.kind]!} />}
            {s.kind === 'card' && <span className={`hd-cell-deck ${s.deck}`}>?</span>}
            {deed ? <Owner deed={deed} seat={seatOf(deed.owner)} t={t} /> : ownable(i) && <span className="hd-cell-price">{money(ownable(i)!.price, language)}</span>}
            {here.length > 0 && (
              <span className="hd-pieces">
                {here.map((p) => (
                  <span key={p.id} className={`hd-piece ${toneClass(seatTone(seatOf(p.id)))} ${p.id === view.turn ? 'turn' : ''}`}>
                    <Avatar avatar={avatarOf(p.id)} size="3vh" decorative />
                  </span>
                ))}
              </span>
            )}
          </div>
        );
      })}
      <Middle view={view} nameOf={nameOf} secondsLeft={secondsLeft} />
    </div>
  );
}

/** A player's seat number in their seat colour: shown on their places, beside their piece and their name. */
function SeatBadge({ seat, className = '' }: { seat: number; className?: string }) {
  return <span className={`hd-seat ${toneClass(seatTone(seat))} ${className}`}>{seat}</span>;
}

function Owner({ deed, seat, t }: { deed: DeedView; seat: number; t: (typeof TEXT)['en'] }) {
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

function Middle({ view, nameOf, secondsLeft }: { view: DealsView; nameOf: (id: string) => string; secondsLeft: number | null }) {
  const t = useTexts(TEXT);
  const language = useLanguage();
  const m = (n: number) => money(n, language);
  const turnName = nameOf(view.turn);
  if (view.stage === 'over') {
    return (
      <div className="hd-middle">
        <h1 className="hd-title">{t.title}</h1>
        <p className="hd-win sticker">{view.winner ? t.wins(nameOf(view.winner)) : ''}</p>
      </div>
    );
  }
  let prompt: string;
  if (view.step === 'buy' && view.offer !== null) prompt = t.buy(spaceName(view.offer, language), m(ownable(view.offer)!.price));
  else if (view.step === 'auction') prompt = t.auction;
  else if (view.step === 'debt' && view.debt) prompt = t.debt(nameOf(view.debt.from), m(view.debt.amount));
  else if (view.step === 'trade' && view.trade) prompt = t.trade(nameOf(view.trade.from), nameOf(view.trade.to));
  else if (view.step === 'after') prompt = view.again ? t.again : t.after;
  else prompt = t.roll;
  return (
    <div className="hd-middle">
      <h1 className="hd-title">{t.title}</h1>
      <div className="hd-turn">
        <span className="hd-turn-name">
          <bdi>{t.turn(turnName)}</bdi>
        </span>
        {secondsLeft !== null && <span className="tag">{t.seconds(secondsLeft)}</span>}
      </div>
      {view.dice && (
        <div className={`hd-dice spin-${view.rollId % 2}`}>
          <Die n={view.dice[0]} />
          <Die n={view.dice[1]} />
        </div>
      )}
      <p className="hd-prompt">{prompt}</p>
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
              <p className="hd-trade-what">
                {[...spaces.map((i) => spaceName(i, language)), ...(cash ? [m(cash)] : [])].join(' · ') || t.nothing}
              </p>
            </div>
          ))}
        </div>
      )}
      {view.card && view.step !== 'auction' && view.step !== 'trade' && (
        <div className={`hd-card sticker ${view.card.deck} flip-${view.card.id % 2}`}>
          <span className="hd-card-deck">{view.card.deck === 'wasta' ? t.wasta : t.souq}</span>
          <span className="hd-card-text">{cardText(view.card.deck, view.card.card, language)}</span>
        </div>
      )}
      <ul className="hd-news">
        {view.events
          .slice(-3)
          .reverse()
          .map((e) => (
            <li key={e.id}>{eventText(e, nameOf, language)}</li>
          ))}
      </ul>
    </div>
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

function Side({ view, players, avatarOf, seatOf }: { view: DealsView; players: PlayerInfo[]; avatarOf: (id: string) => string; seatOf: (id: string) => number }) {
  const t = useTexts(TEXT);
  const language = useLanguage();
  const list: PlayerView[] = view.stage === 'over' ? [...view.players].sort((a, b) => b.worth - a.worth) : view.players;
  return (
    <aside className="hd-side">
      {view.minutesLeft !== null && <p className="hd-clock tag">{t.minutesLeft(view.minutesLeft)}</p>}
      <ul className="hd-players">
        {list.map((p) => {
          const count = view.deeds.filter((d) => d.owner === p.id).length;
          const info = players.find((x) => x.id === p.id);
          return (
            <li key={p.id} className={`hd-player sticker ${p.id === view.turn && view.stage === 'play' ? 'turn' : ''} ${p.out ? 'out' : ''} ${view.winner === p.id ? 'won' : ''} ${info && !info.connected ? 'away' : ''}`}>
              <span className="hd-player-face">
                <Avatar avatar={avatarOf(p.id)} size="5.4vh" decorative />
                <SeatBadge seat={seatOf(p.id)} className="big" />
              </span>
              <span className="hd-player-text">
                <bdi className="hd-player-name">{p.name}</bdi>
                <span className="hd-player-sub">
                  {p.out ? t.out : p.jam >= 0 ? t.inJam : view.stage === 'over' ? `${t.worth} ${money(p.worth, language)}` : t.places(count)}
                </span>
              </span>
              {!p.out && <span className="hd-player-cash">{money(p.cash, language)}</span>}
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
