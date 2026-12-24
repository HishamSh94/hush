// Hush Deals on the phone. On top: you (seat colour, name, money, where you stand) and whose turn it is.
// Play: one big button for what to do now, and the place or card you landed on as a card (Buy or Auction
// right under it). My places: your places by neighbourhood; tap one to build, sell, borrow or repay.
// Deal: who with, what you give, what you want, send.
import { useState } from 'react';
import type { PhoneScreenProps } from '@hush/sdk';
import { texts, useLanguage, useTexts } from '@hush/sdk/language';
import { seatTone, toneClass } from '@hush/theme';
import { Avatar } from '@hush/theme/avatar';
import { BILL_TIMES, JAM_FINE, SPACES, TOWER, TRIP_RENT, ownable } from './board.ts';
import { canBuild, canLoan, canRepay, canSell, canTrade, deedsOf, floorRefund, loanValue, repayCost, type Owned } from './engine.ts';
import { IntroPhone } from './Intro.tsx';
import { cardText, eventText, money, spaceName } from './labels.ts';
import type { DealsInput, DealsIntro, DealsView, PlayerView } from './types.ts';
import './hushDeals.css';

const TEXT = texts(
  {
    play: 'Play',
    places: 'My places',
    deal: 'Deal',
    yourTurn: 'Your turn!',
    turnOf: (name: string) => `${name}'s turn`,
    onSpace: (place: string) => `You're on ${place}`,
    watch: 'Watch the TV',
    roll: 'Roll',
    rollHint: 'You can also build or make a deal before you roll.',
    inJam: (n: number) => `You're stuck in the traffic jam (try ${n} of 3)`,
    rollDouble: 'Roll for a double',
    payFine: (m: string) => `Pay ${m} and go`,
    useCard: 'Use your free card',
    landed: 'You landed on',
    buy: (m: string) => `Buy for ${m}`,
    tooDear: "You don't have enough money: it goes to auction.",
    auction: 'Send to auction',
    end: 'End turn',
    again: 'Double! Roll again',
    toPlaces: 'Build or borrow',
    toDeal: 'Make a deal',
    bid: (m: string) => `+${m}`,
    highBid: (name: string, m: string) => `Highest bid: ${name}, ${m}`,
    noBids: 'No bids yet: start at 10',
    youLead: (m: string) => `You lead with ${m}!`,
    yourCash: (m: string) => `You have ${m}`,
    owe: (m: string, to: string) => `You owe ${m} to ${to}`,
    bank: 'the bank',
    pay: 'Pay',
    raise: 'Not enough money? Sell floors or take a bank loan:',
    giveUp: 'Give up (you are out)',
    sure: 'Tap again to give up',
    offerFor: (name: string) => `${name} offers you a deal`,
    youGive: 'You give',
    youGet: 'You get',
    nothing: 'Nothing',
    accept: 'Accept',
    decline: 'Decline',
    waiting: (name: string) => `Waiting for ${name} to answer…`,
    cancel: 'Cancel the offer',
    out: "You're out. Watch who wins!",
    won: 'You win!',
    winner: (name: string) => `${name} wins!`,
    worth: (m: string) => `You ended with ${m}`,
    noPlaces: 'No places yet. Land on one and buy it!',
    tapPlace: 'Tap a place to build, sell or borrow.',
    onYourTurn: 'Building and borrowing: on your turn.',
    // the deed card
    place: 'Place',
    trip: 'Trip',
    bill: 'Bill',
    price: 'Price',
    rent: 'Rent',
    wholeGroup: 'Whole group',
    floorN: (n: number) => (n === 1 ? '1 floor' : `${n} floors`),
    tower: 'Tower',
    floorCost: 'Floor costs',
    loanValue: 'Bank loan',
    tripsN: (n: number) => (n === 1 ? '1 trip' : `${n} trips`),
    billOne: 'Own 1 bill',
    billBoth: 'Own both',
    times: (n: number) => `${n} × dice`,
    ownedBy: (name: string) => `Owned by ${name}`,
    yours: 'Yours',
    free: 'For sale',
    floors: (n: number) => (n === TOWER ? 'Tower' : n === 1 ? '1 floor' : `${n} floors`),
    loaned: 'Bank loan: no rent',
    ofGroup: (a: number, b: number, place: boolean) => (place && a < b ? `You own ${a} of ${b}: own all ${b} to build` : `You own ${a} of ${b}`),
    build: (tower: boolean, m: string) => `Build a ${tower ? 'tower' : 'floor'} (${m})`,
    sell: (m: string) => `Sell a floor (+${m})`,
    loan: (m: string) => `Bank loan (+${m})`,
    repay: (m: string) => `Repay loan (${m})`,
    noActions: 'Nothing to do with this place right now.',
    // deals
    dealOnTurn: 'You can offer a deal on your turn.',
    step1: '1. Deal with',
    step2: '2. You give',
    step3: (name: string) => `3. ${name} gives you`,
    cash: 'Cash',
    noTradeable: 'No places to trade',
    noBuildings: 'Places in a neighbourhood with floors cannot be traded.',
    send: 'Send the offer',
    wasta: 'Wasta',
    souq: 'Souq',
    seconds: (s: number) => `${s} s`,
    youDrew: 'You drew a card',
    theyDrew: (name: string) => `${name} drew a card`,
    happens: (s: number) => `Happens in ${s} s`,
  },
  {
    play: 'العب',
    places: 'أماكني',
    deal: 'صفقة',
    yourTurn: 'دورك!',
    turnOf: (name) => `دور ${name}`,
    onSpace: (place) => `أنت في ${place}`,
    watch: 'انظر إلى التلفاز',
    roll: 'ارمِ النرد',
    rollHint: 'تستطيع أيضًا البناء أو عرض صفقة قبل أن ترمي.',
    inJam: (n) => `أنت عالق في أزمة السير (المحاولة ${n} من 3)`,
    rollDouble: 'ارمِ لعلّه زوج',
    payFine: (m) => `ادفع ${m} وانطلق`,
    useCard: 'استعمل بطاقتك المجانية',
    landed: 'وقفت على',
    buy: (m) => `اشترِ بـ${m}`,
    tooDear: 'مالك لا يكفي: يذهب إلى المزاد.',
    auction: 'اطرحه في المزاد',
    end: 'أنهِ الدور',
    again: 'زوج! ارمِ مرة أخرى',
    toPlaces: 'ابنِ أو اقترض',
    toDeal: 'اعرض صفقة',
    bid: (m) => `+${m}`,
    highBid: (name, m) => `أعلى مزايدة: ${name}، ${m}`,
    noBids: 'لا مزايدات بعد: ابدأ بـ10',
    youLead: (m) => `أنت الأعلى بـ${m}!`,
    yourCash: (m) => `معك ${m}`,
    owe: (m, to) => `عليك ${m} لـ${to}`,
    bank: 'البنك',
    pay: 'ادفع',
    raise: 'المال لا يكفي؟ بِع طوابق أو خذ قرضًا من البنك:',
    giveUp: 'استسلم (تخرج من اللعبة)',
    sure: 'اضغط مرة أخرى للاستسلام',
    offerFor: (name) => `${name} يعرض عليك صفقة`,
    youGive: 'تعطي',
    youGet: 'تأخذ',
    nothing: 'لا شيء',
    accept: 'اقبل',
    decline: 'ارفض',
    waiting: (name) => `ننتظر رد ${name}…`,
    cancel: 'ألغِ العرض',
    out: 'خرجت من اللعبة. شاهد من سيفوز!',
    won: 'فزت!',
    winner: (name) => `${name} يفوز!`,
    worth: (m) => `أنهيت بثروة ${m}`,
    noPlaces: 'لا أماكن بعد. قف على مكان واشترِه!',
    tapPlace: 'اضغط على مكان لتبني أو تبيع أو تقترض.',
    onYourTurn: 'البناء والاقتراض: في دورك.',
    place: 'مكان',
    trip: 'رحلة',
    bill: 'فاتورة',
    price: 'السعر',
    rent: 'الإيجار',
    wholeGroup: 'الحيّ كله',
    floorN: (n) => (n === 1 ? 'طابق' : n === 2 ? 'طابقان' : `${n} طوابق`),
    tower: 'برج',
    floorCost: 'سعر الطابق',
    loanValue: 'قرض البنك',
    tripsN: (n) => (n === 1 ? 'رحلة' : n === 2 ? 'رحلتان' : `${n} رحلات`),
    billOne: 'تملك فاتورة',
    billBoth: 'تملك الاثنتين',
    times: (n) => `${n} × النرد`,
    ownedBy: (name) => `يملكه ${name}`,
    yours: 'لك',
    free: 'للبيع',
    floors: (n) => (n === TOWER ? 'برج' : n === 1 ? 'طابق واحد' : n === 2 ? 'طابقان' : `${n} طوابق`),
    loaned: 'قرض من البنك: بلا إيجار',
    ofGroup: (a, b, place) => (place && a < b ? `تملك ${a} من ${b}: امتلكها كلها لتبني` : `تملك ${a} من ${b}`),
    build: (tower, m) => `ابنِ ${tower ? 'برجًا' : 'طابقًا'} (${m})`,
    sell: (m) => `بِع طابقًا (+${m})`,
    loan: (m) => `قرض من البنك (+${m})`,
    repay: (m) => `سدّد القرض (${m})`,
    noActions: 'لا شيء تفعله بهذا المكان الآن.',
    dealOnTurn: 'تستطيع عرض صفقة في دورك.',
    step1: '1. صفقة مع',
    step2: '2. تعطي',
    step3: (name) => `3. يعطيك ${name}`,
    cash: 'نقدًا',
    noTradeable: 'لا أماكن للصفقة',
    noBuildings: 'أماكن الحيّ الذي فيه طوابق لا تدخل في الصفقات.',
    send: 'أرسل العرض',
    wasta: 'واسطة',
    souq: 'سوق',
    seconds: (s) => `${s} ث`,
    youDrew: 'سحبت بطاقة',
    theyDrew: (name) => `${name} سحب بطاقة`,
    happens: (s) => `تُنفَّذ بعد ${s} ث`,
  },
);
type T = (typeof TEXT)['en'];
type Tab = 'play' | 'places' | 'deal';

const groupClass = (i: number) => {
  const s = SPACES[i]!;
  return s.kind === 'place' ? `hd-g${s.group}` : s.kind === 'trip' ? 'tone-teal' : 'tone-yellow';
};

export function HushDealsPhone({ view, ...rest }: PhoneScreenProps<DealsView | DealsIntro | null>) {
  if (view?.stage === 'intro') return <IntroPhone view={view} isLeader={rest.isLeader} say={rest.send} />;
  return <Game view={view} {...rest} />;
}

function Game({ view, me, send, secondsLeft }: PhoneScreenProps<DealsView | null>) {
  const t = useTexts(TEXT);
  const language = useLanguage();
  const [tab, setTab] = useState<Tab>('play');
  if (!view) return <div className="hd-phone" />;
  const m = (n: number) => money(n, language);
  const mine = view.players.find((p) => p.id === me.id);
  const nameOf = (id: string | null) => (id ? (view.players.find((p) => p.id === id)?.name ?? '') : t.bank);
  const deeds = new Map<number, Owned>(view.deeds.map((d) => [d.space, d]));

  if (!mine) return <div className="hd-phone"><p className="hd-note hd-big">{t.watch}</p></div>;

  if (view.stage === 'over') {
    return (
      <div className="hd-phone">
        <h1 className="hd-banner mine">{view.winner === me.id ? t.won : t.winner(nameOf(view.winner))}</h1>
        <p className="hd-note hd-big">{t.worth(m(mine.worth))}</p>
      </div>
    );
  }

  const myTurn = view.turn === me.id && !mine.out;
  const canManage = myTurn && (view.step === 'roll' || view.step === 'after');
  const inDebt = view.step === 'debt' && view.debt?.from === me.id;
  const count = deedsOf(deeds, me.id).length;
  const turnSeat = view.players.find((p) => p.id === view.turn)?.seat ?? 0;
  const goTo = (k: Tab) => setTab(k);

  return (
    <div className="hd-phone">
      <header className={`hd-me sticker ${toneClass(seatTone(me.seat))}`}>
        <span className="hd-me-face">
          <Avatar avatar={me.avatar} size="44px" decorative />
        </span>
        <span className="hd-me-text">
          <bdi className="hd-me-name">{mine.name}</bdi>
          <span className="hd-me-where">{mine.out ? t.out : t.onSpace(spaceName(mine.pos, language))}</span>
        </span>
        <span className="hd-me-cash">{mine.out ? '—' : m(mine.cash)}</span>
      </header>

      {!mine.out && (
        <p className={`hd-banner ${myTurn ? 'mine' : ''}`}>
          {!myTurn && <span className={`hd-dot ${toneClass(seatTone(turnSeat))}`} />}
          <bdi>{myTurn ? t.yourTurn : t.turnOf(nameOf(view.turn))}</bdi>
          {secondsLeft !== null && <span className="hd-banner-time">{t.seconds(secondsLeft)}</span>}
        </p>
      )}

      {!mine.out && (
        <div className="hd-tabs" role="tablist">
          {(['play', 'places', 'deal'] as const).map((k) => (
            <button key={k} role="tab" className={`hd-tab ${tab === k ? 'on' : ''}`} aria-selected={tab === k} onClick={() => setTab(k)}>
              {t[k]}
              {k === 'places' && count > 0 && <span className="hd-count">{count}</span>}
            </button>
          ))}
        </div>
      )}

      {mine.out ? (
        <p className="hd-note hd-big">{t.out}</p>
      ) : tab === 'places' ? (
        <Places me={mine} deeds={deeds} canManage={canManage} inDebt={inDebt} send={send} t={t} />
      ) : tab === 'deal' ? (
        canManage ? (
          <Deal
            view={view}
            me={mine}
            deeds={deeds}
            send={(o) => {
              send(o);
              setTab('play');
            }}
            t={t}
          />
        ) : (
          <p className="hd-note">{t.dealOnTurn}</p>
        )
      ) : (
        <Play view={view} me={mine} secondsLeft={secondsLeft} myTurn={myTurn} inDebt={inDebt} deeds={deeds} nameOf={nameOf} send={send} goTo={goTo} t={t} />
      )}
    </div>
  );
}

/** A place, trip or bill as a card: its colour, price and what it earns. */
function DeedCard({ space, deeds, meId, nameOf, t }: { space: number; deeds: Map<number, Owned>; meId: string; nameOf: (id: string | null) => string; t: T }) {
  const language = useLanguage();
  const m = (n: number) => money(n, language);
  const s = ownable(space)!;
  const deed = deeds.get(space);
  const rows: [string, string][] = [];
  if (s.kind === 'place') {
    rows.push([t.rent, m(s.rents[0]!)], [t.wholeGroup, m(s.rents[0]! * 2)]);
    for (let n = 1; n < TOWER; n++) rows.push([t.floorN(n), m(s.rents[n]!)]);
    rows.push([t.tower, m(s.rents[TOWER]!)], [t.floorCost, m(s.floorCost)]);
  } else if (s.kind === 'trip') {
    for (let n = 1; n < TRIP_RENT.length; n++) rows.push([t.tripsN(n), m(TRIP_RENT[n]!)]);
  } else {
    rows.push([t.billOne, t.times(BILL_TIMES[1])], [t.billBoth, t.times(BILL_TIMES[2])]);
  }
  rows.push([t.loanValue, m(loanValue(s.price))]);
  const owner = deed ? (deed.owner === meId ? t.yours : t.ownedBy(nameOf(deed.owner))) : t.free;
  return (
    <div className="hd-deedcard sticker">
      <div className={`hd-deedcard-head ${groupClass(space)}`}>
        <span className="hd-deedcard-kind">{s.kind === 'place' ? t.place : s.kind === 'trip' ? t.trip : t.bill}</span>
        <span className="hd-deedcard-name">{spaceName(space, language)}</span>
      </div>
      <div className="hd-deedcard-price">
        <span>{t.price}</span>
        <strong>{m(s.price)}</strong>
      </div>
      <dl className="hd-deedcard-rows">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <p className="hd-deedcard-owner">
        {owner}
        {deed && deed.floors > 0 ? ` · ${t.floors(deed.floors)}` : ''}
        {deed?.loan ? ` · ${t.loaned}` : ''}
      </p>
    </div>
  );
}

/** The space you stand on, as the phone shows it after you land: a deed card, the card you drew, or a tile. */
function Landed({ view, me, deeds, nameOf, t }: { view: DealsView; me: PlayerView; deeds: Map<number, Owned>; nameOf: (id: string | null) => string; t: T }) {
  const language = useLanguage();
  const s = SPACES[me.pos]!;
  if (view.card && s.kind === 'card') {
    return (
      <div className={`hd-drawn sticker ${view.card.deck}`}>
        <span className="hd-drawn-deck">{view.card.deck === 'wasta' ? t.wasta : t.souq}</span>
        <span className="hd-drawn-text">{cardText(view.card.deck, view.card.card, language)}</span>
      </div>
    );
  }
  if (ownable(me.pos)) return <DeedCard space={me.pos} deeds={deeds} meId={me.id} nameOf={nameOf} t={t} />;
  return <p className="hd-tile sticker">{spaceName(me.pos, language)}</p>;
}

function Play({
  view,
  me,
  secondsLeft,
  myTurn,
  inDebt,
  deeds,
  nameOf,
  send,
  goTo,
  t,
}: {
  view: DealsView;
  me: PlayerView;
  secondsLeft: number | null;
  myTurn: boolean;
  inDebt: boolean;
  deeds: Map<number, Owned>;
  nameOf: (id: string | null) => string;
  send: (i: DealsInput) => void;
  goTo: (tab: Tab) => void;
  t: T;
}) {
  const language = useLanguage();
  const m = (n: number) => money(n, language);
  const [sure, setSure] = useState(false);
  // This turn's news about you (rent you paid, salary, tax…), newest first.
  const news = view.events
    .filter((e) => e.id > view.turnFrom && e.kind !== 'roll' && e.kind !== 'card' && (('who' in e && e.who === me.id) || ('to' in e && e.to === me.id)))
    .reverse()
    .slice(0, 3);
  const newsList = news.length > 0 && (
    <ul className="hd-mynews">
      {news.map((e) => (
        <li key={e.id}>{eventText(e, (id) => nameOf(id), language)}</li>
      ))}
    </ul>
  );

  if (view.step === 'auction' && view.auction) {
    const a = view.auction;
    return (
      <div className="hd-actions">
        <DeedCard space={a.space} deeds={deeds} meId={me.id} nameOf={nameOf} t={t} />
        <p className={`hd-bidline ${a.by === me.id ? 'lead' : ''}`}>{a.by === me.id ? t.youLead(m(a.high)) : a.by ? t.highBid(nameOf(a.by), m(a.high)) : t.noBids}</p>
        <div className="hd-bids">
          {[10, 50, 100].map((step) => (
            <button key={step} className="button" disabled={a.by === me.id || a.high + step > me.cash} onClick={() => send({ bid: a.high + step })}>
              {t.bid(m(step))}
            </button>
          ))}
        </div>
        <p className="hd-note hd-small">{t.yourCash(m(me.cash))}</p>
      </div>
    );
  }

  if (view.step === 'trade' && view.trade) {
    const tr = view.trade;
    const list = (spaces: number[], cash: number) => [...spaces.map((i) => spaceName(i, language)), ...(cash ? [m(cash)] : [])].join(' · ') || t.nothing;
    if (tr.to === me.id) {
      return (
        <div className="hd-actions">
          <p className="hd-note hd-big">{t.offerFor(nameOf(tr.from))}</p>
          <div className="hd-offer sticker">
            <span className="hd-offer-label">{t.youGet}</span>
            <span className="hd-offer-what">{list(tr.give, tr.giveCash)}</span>
            <span className="hd-offer-label">{t.youGive}</span>
            <span className="hd-offer-what">{list(tr.get, tr.getCash)}</span>
          </div>
          <div className="hd-row">
            <button className="button" onClick={() => send({ answer: true })}>
              {t.accept}
            </button>
            <button className="button secondary" onClick={() => send({ answer: false })}>
              {t.decline}
            </button>
          </div>
        </div>
      );
    }
    if (tr.from === me.id) {
      return (
        <div className="hd-actions">
          <p className="hd-note hd-big">{t.waiting(nameOf(tr.to))}</p>
          <button className="button secondary" onClick={() => send({ answer: false })}>
            {t.cancel}
          </button>
        </div>
      );
    }
  }

  if (inDebt && view.debt) {
    return (
      <div className="hd-actions">
        <p className="hd-owe sticker">{t.owe(m(view.debt.amount), nameOf(view.debt.to))}</p>
        <button className="button hd-main-btn" disabled={me.cash < view.debt.amount} onClick={() => send({ pay: true })}>
          {t.pay}
        </button>
        <p className="hd-note hd-small">{t.raise}</p>
        <button className="button secondary" onClick={() => goTo('places')}>
          {t.places}
        </button>
        <button className="button danger" onClick={() => (sure ? send({ giveUp: true }) : setSure(true))}>
          {sure ? t.sure : t.giveUp}
        </button>
      </div>
    );
  }

  if (view.step === 'card' && view.card) {
    return (
      <div className="hd-actions">
        <p className="hd-note hd-big">{myTurn ? t.youDrew : t.theyDrew(nameOf(view.turn))}</p>
        <div className={`hd-drawn sticker ${view.card.deck}`}>
          <span className="hd-drawn-deck">{view.card.deck === 'wasta' ? t.wasta : t.souq}</span>
          <span className="hd-drawn-text">{cardText(view.card.deck, view.card.card, language)}</span>
        </div>
        {secondsLeft !== null && <p className="hd-note">{t.happens(Math.min(secondsLeft, 5))}</p>}
      </div>
    );
  }

  if (!myTurn) {
    const theirs = view.events.filter((e) => e.id > view.turnFrom && e.kind !== 'roll').reverse().slice(0, 2);
    return (
      <div className="hd-actions">
        <p className="hd-note hd-big">{t.watch}</p>
        {theirs.length > 0 && (
          <ul className="hd-mynews">
            {theirs.map((e) => (
              <li key={e.id}>{eventText(e, (id) => nameOf(id), language)}</li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  if (view.step === 'roll') {
    if (me.jam >= 0) {
      return (
        <div className="hd-actions">
          <p className="hd-owe sticker">{t.inJam(me.jam + 1)}</p>
          <button className="button hd-main-btn" onClick={() => send({ roll: true })}>
            {t.rollDouble}
          </button>
          <button className="button secondary" disabled={me.cash < JAM_FINE} onClick={() => send({ payJam: true })}>
            {t.payFine(m(JAM_FINE))}
          </button>
          {me.free.length > 0 && (
            <button className="button secondary" onClick={() => send({ useCard: true })}>
              {t.useCard}
            </button>
          )}
        </div>
      );
    }
    return (
      <div className="hd-actions">
        <button className="hd-roll" onClick={() => send({ roll: true })}>
          <DiceIcon />
          <span>{t.roll}</span>
        </button>
        <p className="hd-note hd-small">{t.rollHint}</p>
      </div>
    );
  }

  if (view.step === 'buy' && view.offer !== null) {
    const price = ownable(view.offer)!.price;
    const afford = me.cash >= price;
    return (
      <div className="hd-actions">
        <p className="hd-note">{t.landed}</p>
        <DeedCard space={view.offer} deeds={deeds} meId={me.id} nameOf={nameOf} t={t} />
        <button className="button hd-main-btn" disabled={!afford} onClick={() => send({ buy: true })}>
          {t.buy(m(price))}
        </button>
        {!afford && <p className="hd-note hd-small">{t.tooDear}</p>}
        <button className="button secondary" onClick={() => send({ pass: true })}>
          {t.auction}
        </button>
        <p className="hd-note hd-small">{t.yourCash(m(me.cash))}</p>
      </div>
    );
  }

  if (view.step === 'after') {
    const again = view.again && me.jam < 0;
    return (
      <div className="hd-actions">
        <p className="hd-note">{t.landed}</p>
        <Landed view={view} me={me} deeds={deeds} nameOf={nameOf} t={t} />
        {newsList}
        <button className="button hd-main-btn" onClick={() => send(again ? { roll: true } : { end: true })}>
          {again ? t.again : t.end}
        </button>
        <div className="hd-row">
          <button className="button secondary" onClick={() => goTo('places')}>
            {t.toPlaces}
          </button>
          <button className="button secondary" onClick={() => goTo('deal')}>
            {t.toDeal}
          </button>
        </div>
      </div>
    );
  }

  return <p className="hd-note">{t.watch}</p>;
}

function DiceIcon() {
  return (
    <svg viewBox="0 0 48 48" width="56" height="56" aria-hidden="true">
      <rect x="4" y="4" width="40" height="40" rx="9" fill="var(--paper)" stroke="var(--ink)" strokeWidth="3.5" />
      {[
        [15, 15],
        [33, 15],
        [24, 24],
        [15, 33],
        [33, 33],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="3.6" fill="var(--ink)" />
      ))}
    </svg>
  );
}

function Places({
  me,
  deeds,
  canManage,
  inDebt,
  send,
  t,
}: {
  me: PlayerView;
  deeds: Map<number, Owned>;
  canManage: boolean;
  inDebt: boolean;
  send: (i: DealsInput) => void;
  t: T;
}) {
  const language = useLanguage();
  const m = (n: number) => money(n, language);
  const [open, setOpen] = useState<number | null>(null);
  const list = deedsOf(deeds, me.id);
  if (!list.length) return <p className="hd-note">{t.noPlaces}</p>;
  const groupSize = (i: number) => {
    const s = SPACES[i]!;
    return SPACES.filter((x) => x.kind === s.kind && (s.kind !== 'place' || (x.kind === 'place' && x.group === s.group))).length;
  };
  const ownedInGroup = (i: number) => {
    const s = SPACES[i]!;
    return list.filter((j) => {
      const x = SPACES[j]!;
      return x.kind === s.kind && (s.kind !== 'place' || (x.kind === 'place' && x.group === s.group));
    }).length;
  };
  return (
    <div className="hd-actions">
      <p className="hd-note hd-small">{canManage || inDebt ? t.tapPlace : t.onYourTurn}</p>
      <ul className="hd-list">
        {list.map((i) => {
          const s = ownable(i)!;
          const d = deeds.get(i)!;
          const build = canManage && s.kind === 'place' && canBuild(deeds, i, me.id, me.cash);
          const sell = (canManage || inDebt) && canSell(deeds, i, me.id);
          const loan = (canManage || inDebt) && canLoan(deeds, i, me.id);
          const repay = canManage && canRepay(deeds, i, me.id, me.cash);
          const isOpen = open === i;
          return (
            <li key={i} className={`hd-place sticker ${isOpen ? 'open' : ''}`}>
              <button className="hd-place-row" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : i)}>
                <span className={`hd-item-dot ${groupClass(i)}`} />
                <span className="hd-item-text">
                  <span className="hd-item-name">{spaceName(i, language)}</span>
                  <span className="hd-item-sub">
                    {d.loan ? t.loaned : d.floors ? t.floors(d.floors) : t.ofGroup(ownedInGroup(i), groupSize(i), s.kind === 'place')}
                  </span>
                </span>
                {(build || sell || loan || repay) && <span className="hd-place-more">{isOpen ? '−' : '+'}</span>}
              </button>
              {isOpen && (
                <div className="hd-place-actions">
                  {build && (
                    <button className="button" onClick={() => send({ build: i })}>
                      {t.build(d.floors === TOWER - 1, m(s.kind === 'place' ? s.floorCost : 0))}
                    </button>
                  )}
                  {sell && (
                    <button className="button secondary" onClick={() => send({ sell: i })}>
                      {t.sell(m(floorRefund(i)))}
                    </button>
                  )}
                  {loan && (
                    <button className="button secondary" onClick={() => send({ loan: i })}>
                      {t.loan(m(loanValue(s.price)))}
                    </button>
                  )}
                  {repay && (
                    <button className="button secondary" onClick={() => send({ repay: i })}>
                      {t.repay(m(repayCost(s.price)))}
                    </button>
                  )}
                  {!build && !sell && !loan && !repay && <p className="hd-note hd-small">{t.noActions}</p>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Deal({ view, me, deeds, send, t }: { view: DealsView; me: PlayerView; deeds: Map<number, Owned>; send: (i: DealsInput) => void; t: T }) {
  const language = useLanguage();
  const m = (n: number) => money(n, language);
  const others = view.players.filter((p) => !p.out && p.id !== me.id);
  const [to, setTo] = useState<string>(others[0]?.id ?? '');
  const [give, setGive] = useState<number[]>([]);
  const [get, setGet] = useState<number[]>([]);
  const [giveCash, setGiveCash] = useState(0);
  const [getCash, setGetCash] = useState(0);
  const them = others.find((p) => p.id === to);
  if (!them) return <p className="hd-note">{t.dealOnTurn}</p>;
  const toggle = (list: number[], set: (l: number[]) => void, i: number) => set(list.includes(i) ? list.filter((x) => x !== i) : [...list, i]);
  const chips = (owner: string, list: number[], set: (l: number[]) => void) => {
    const tradeable = deedsOf(deeds, owner).filter((i) => canTrade(deeds, i, owner));
    if (!tradeable.length) return <p className="hd-note hd-small">{t.noTradeable}</p>;
    return (
      <div className="hd-chips">
        {tradeable.map((i) => (
          <button key={i} className={`hd-chip ${list.includes(i) ? 'on' : ''}`} aria-pressed={list.includes(i)} onClick={() => toggle(list, set, i)}>
            <span className={`hd-chip-dot ${groupClass(i)}`} />
            {spaceName(i, language)}
          </button>
        ))}
      </div>
    );
  };
  const stepper = (value: number, set: (n: number) => void, max: number) => (
    <div className="hd-stepper">
      <button className="button secondary" aria-label="-50" onClick={() => set(Math.max(0, value - 50))}>
        −
      </button>
      <span>
        {t.cash}: {m(value)}
      </span>
      <button className="button secondary" aria-label="+50" onClick={() => set(Math.min(max, value + 50))}>
        +
      </button>
    </div>
  );
  const empty = !give.length && !get.length && !giveCash && !getCash;
  return (
    <div className="hd-actions hd-deal">
      <section>
        <h2>{t.step1}</h2>
        <div className="hd-chips">
          {others.map((p) => (
            <button
              key={p.id}
              className={`hd-chip ${p.id === to ? 'on' : ''}`}
              onClick={() => {
                setTo(p.id);
                setGet([]);
                setGetCash(0);
              }}
            >
              <bdi>{p.name}</bdi>
            </button>
          ))}
        </div>
      </section>
      <section>
        <h2>{t.step2}</h2>
        {chips(me.id, give, setGive)}
        {stepper(giveCash, setGiveCash, me.cash)}
      </section>
      <section>
        <h2>{t.step3(them.name)}</h2>
        {chips(them.id, get, setGet)}
        {stepper(getCash, setGetCash, them.cash)}
      </section>
      <p className="hd-note hd-small">{t.noBuildings}</p>
      <button className="button hd-main-btn" disabled={empty} onClick={() => send({ offer: { to, give, get, giveCash, getCash } })}>
        {t.send}
      </button>
    </div>
  );
}
