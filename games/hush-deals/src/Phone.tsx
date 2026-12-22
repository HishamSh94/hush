// Hush Deals on the phone: your money; on your turn the one or two buttons you need (Roll, Buy or
// Auction, End turn); bids in an auction; your places (build, sell, borrow, repay); and offering a deal.
import { useState } from 'react';
import type { PhoneScreenProps } from '@hush/sdk';
import { texts, useLanguage, useTexts } from '@hush/sdk/language';
import { JAM_FINE, SPACES, TOWER, ownable } from './board.ts';
import { canBuild, canLoan, canRepay, canSell, canTrade, deedsOf, floorRefund, loanValue, repayCost, type Owned } from './engine.ts';
import { money, spaceName } from './labels.ts';
import type { DealsInput, DealsView, PlayerView } from './types.ts';
import './hushDeals.css';

const TEXT = texts(
  {
    yourMoney: 'Your money',
    play: 'Play',
    places: 'My places',
    deal: 'Deal',
    watch: 'Watch the TV!',
    turnOf: (name: string) => `${name}'s turn`,
    roll: 'Roll the dice',
    inJam: (n: number) => `You're in the traffic jam (try ${n} of 3)`,
    rollDouble: 'Roll for a double',
    payFine: (m: string) => `Pay ${m} and go`,
    useCard: 'Use your free card',
    buy: (m: string) => `Buy for ${m}`,
    tooDear: "You don't have enough money: it goes to auction",
    auction: 'Auction',
    end: 'End turn',
    again: 'Double! Roll again',
    afterNote: 'Build, borrow or offer a deal now, or end your turn',
    bid: (m: string) => `+${m}`,
    highBid: (name: string, m: string) => `Highest: ${name}, ${m}`,
    noBids: 'No bids yet',
    youLead: 'You lead!',
    owe: (m: string, to: string) => `You owe ${m} to ${to}`,
    bank: 'the bank',
    pay: 'Pay',
    raise: 'Not enough? Sell buildings or take loans in My places.',
    giveUp: 'Give up (you are out)',
    sure: 'Tap again to give up',
    offerFor: (name: string) => `${name} offers you a deal`,
    youGive: 'You give',
    youGet: 'You get',
    nothing: 'Nothing',
    accept: 'Accept',
    decline: 'Decline',
    waiting: (name: string) => `Waiting for ${name}…`,
    cancel: 'Cancel',
    out: "You're out. Watch who wins!",
    won: 'You win!',
    winner: (name: string) => `${name} wins!`,
    worth: (m: string) => `You ended with ${m}`,
    noPlaces: 'No places yet. Land on one and buy it!',
    rent: (m: string) => `Rent ${m}`,
    floors: (n: number) => (n === TOWER ? 'Tower' : n === 1 ? '1 floor' : `${n} floors`),
    loaned: 'Bank loan: no rent',
    build: (tower: boolean, m: string) => `+${tower ? 'Tower' : 'Floor'} ${m}`,
    sell: (m: string) => `Sell +${m}`,
    loan: (m: string) => `Loan +${m}`,
    repay: (m: string) => `Repay ${m}`,
    onYourTurn: 'You can build and borrow on your turn.',
    dealOnTurn: 'You can offer a deal on your turn.',
    with: 'Deal with',
    theyGive: (name: string) => `${name} gives`,
    cash: 'Cash',
    send: 'Send the offer',
    noBuildings: 'Places with buildings in their group cannot be traded.',
    price: (m: string) => `Price ${m}`,
    floorCost: (m: string) => `Floor ${m}`,
  },
  {
    yourMoney: 'مالك',
    play: 'العب',
    places: 'أماكني',
    deal: 'صفقة',
    watch: 'انظر إلى التلفاز!',
    turnOf: (name) => `دور ${name}`,
    roll: 'ارمِ النرد',
    inJam: (n) => `أنت في أزمة السير (المحاولة ${n} من 3)`,
    rollDouble: 'ارمِ لعلّه زوج',
    payFine: (m) => `ادفع ${m} وانطلق`,
    useCard: 'استعمل بطاقتك المجانية',
    buy: (m) => `اشترِ بـ${m}`,
    tooDear: 'مالك لا يكفي: يذهب إلى المزاد',
    auction: 'مزاد',
    end: 'أنهِ الدور',
    again: 'زوج! ارمِ مرة أخرى',
    afterNote: 'ابنِ أو اقترض أو اعرض صفقة الآن، أو أنهِ دورك',
    bid: (m) => `+${m}`,
    highBid: (name, m) => `الأعلى: ${name}، ${m}`,
    noBids: 'لا مزايدات بعد',
    youLead: 'أنت الأعلى!',
    owe: (m, to) => `عليك ${m} لـ${to}`,
    bank: 'البنك',
    pay: 'ادفع',
    raise: 'لا يكفي؟ بِع مباني أو خذ قروضًا من «أماكني».',
    giveUp: 'استسلم (تخرج من اللعبة)',
    sure: 'اضغط مرة أخرى للاستسلام',
    offerFor: (name) => `${name} يعرض عليك صفقة`,
    youGive: 'تعطي',
    youGet: 'تأخذ',
    nothing: 'لا شيء',
    accept: 'اقبل',
    decline: 'ارفض',
    waiting: (name) => `ننتظر ${name}…`,
    cancel: 'إلغاء',
    out: 'خرجت من اللعبة. شاهد من سيفوز!',
    won: 'فزت!',
    winner: (name) => `${name} يفوز!`,
    worth: (m) => `أنهيت بثروة ${m}`,
    noPlaces: 'لا أماكن بعد. قف على مكان واشترِه!',
    rent: (m) => `الإيجار ${m}`,
    floors: (n) => (n === TOWER ? 'برج' : n === 1 ? 'طابق واحد' : n === 2 ? 'طابقان' : `${n} طوابق`),
    loaned: 'قرض من البنك: بلا إيجار',
    build: (tower, m) => `+${tower ? 'برج' : 'طابق'} ${m}`,
    sell: (m) => `بِع +${m}`,
    loan: (m) => `قرض +${m}`,
    repay: (m) => `سدّد ${m}`,
    onYourTurn: 'تستطيع البناء والاقتراض في دورك.',
    dealOnTurn: 'تستطيع عرض صفقة في دورك.',
    with: 'صفقة مع',
    theyGive: (name) => `يعطي ${name}`,
    cash: 'نقدًا',
    send: 'أرسل العرض',
    noBuildings: 'الأماكن التي في مجموعتها مبانٍ لا تدخل في الصفقات.',
    price: (m) => `السعر ${m}`,
    floorCost: (m) => `الطابق ${m}`,
  },
);
type T = (typeof TEXT)['en'];

const groupClass = (i: number) => {
  const s = SPACES[i]!;
  return s.kind === 'place' ? `hd-g${s.group}` : 'tone-yellow';
};

export function HushDealsPhone({ view, me, send }: PhoneScreenProps<DealsView | null>) {
  const t = useTexts(TEXT);
  const language = useLanguage();
  const [tab, setTab] = useState<'play' | 'places' | 'deal'>('play');
  if (!view) return <div className="hd-phone" />;
  const m = (n: number) => money(n, language);
  const send_ = (input: DealsInput) => send(input);
  const mine = view.players.find((p) => p.id === me.id);
  const nameOf = (id: string | null) => (id ? (view.players.find((p) => p.id === id)?.name ?? '') : t.bank);
  const deeds = new Map<number, Owned>(view.deeds.map((d) => [d.space, d]));

  if (!mine) return <div className="hd-phone"><p className="hd-note">{t.watch}</p></div>;

  if (view.stage === 'over') {
    return (
      <div className="hd-phone">
        <h1>{view.winner === me.id ? t.won : t.winner(nameOf(view.winner))}</h1>
        <p className="hd-note">{t.worth(m(mine.worth))}</p>
      </div>
    );
  }

  const myTurn = view.turn === me.id && !mine.out;
  const canManage = myTurn && (view.step === 'roll' || view.step === 'after');
  const inDebt = view.step === 'debt' && view.debt?.from === me.id;

  return (
    <div className="hd-phone">
      <div>
        <p className="hd-cash-label">{t.yourMoney}</p>
        <p className="hd-cash">{mine.out ? '—' : m(mine.cash)}</p>
      </div>
      {!mine.out && (
        <div className="hd-tabs" role="tablist">
          {(['play', 'places', 'deal'] as const).map((k) => (
            <button key={k} role="tab" className={`button ${tab === k ? '' : 'secondary'}`} aria-selected={tab === k} onClick={() => setTab(k)}>
              {t[k]}
            </button>
          ))}
        </div>
      )}
      {mine.out ? (
        <p className="hd-note hd-big">{t.out}</p>
      ) : tab === 'places' ? (
        <Places me={mine} deeds={deeds} canManage={canManage} inDebt={inDebt} send={send_} t={t} />
      ) : tab === 'deal' ? (
        canManage ? (
          <Deal view={view} me={mine} deeds={deeds} send={(o) => (send_(o), setTab('play'))} t={t} />
        ) : (
          <p className="hd-note">{t.dealOnTurn}</p>
        )
      ) : (
        <Play view={view} me={mine} myTurn={myTurn} inDebt={inDebt} nameOf={nameOf} send={send_} t={t} />
      )}
    </div>
  );
}

function Deed({ space, t }: { space: number; t: T }) {
  const language = useLanguage();
  const s = ownable(space)!;
  const m = (n: number) => money(n, language);
  return (
    <div className="hd-deed sticker">
      <div className={`hd-deed-bar ${groupClass(space)}`} />
      <div className="hd-deed-body">
        <span className="hd-deed-name">{spaceName(space, language)}</span>
        <span className="hd-deed-line">
          {t.price(m(s.price))}
          {s.kind === 'place' ? ` · ${t.rent(m(s.rents[0]!))} · ${t.floorCost(m(s.floorCost))}` : ''}
        </span>
      </div>
    </div>
  );
}

function Play({
  view,
  me,
  myTurn,
  inDebt,
  nameOf,
  send,
  t,
}: {
  view: DealsView;
  me: PlayerView;
  myTurn: boolean;
  inDebt: boolean;
  nameOf: (id: string | null) => string;
  send: (i: DealsInput) => void;
  t: T;
}) {
  const language = useLanguage();
  const m = (n: number) => money(n, language);
  const [sure, setSure] = useState(false);

  if (view.step === 'auction' && view.auction) {
    const a = view.auction;
    return (
      <div className="hd-actions">
        <Deed space={a.space} t={t} />
        <p className="hd-note hd-big">{a.by === me.id ? t.youLead : a.by ? t.highBid(nameOf(a.by), m(a.high)) : t.noBids}</p>
        <div className="hd-bids">
          {[10, 50, 100].map((step) => (
            <button key={step} className="button" disabled={a.high + step > me.cash} onClick={() => send({ bid: a.high + step })}>
              {t.bid(m(step))}
            </button>
          ))}
        </div>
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
          <div className="hd-deed sticker hd-deed-body">
            <span className="hd-deed-line">{t.youGet}</span>
            <span className="hd-deed-name">{list(tr.give, tr.giveCash)}</span>
            <span className="hd-deed-line">{t.youGive}</span>
            <span className="hd-deed-name">{list(tr.get, tr.getCash)}</span>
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
        <p className="hd-note hd-big">{t.owe(m(view.debt.amount), nameOf(view.debt.to))}</p>
        <button className="button" disabled={me.cash < view.debt.amount} onClick={() => send({ pay: true })}>
          {t.pay}
        </button>
        <p className="hd-note hd-small">{t.raise}</p>
        <button className="button danger" onClick={() => (sure ? send({ giveUp: true }) : setSure(true))}>
          {sure ? t.sure : t.giveUp}
        </button>
      </div>
    );
  }

  if (!myTurn) {
    return (
      <div className="hd-actions">
        <p className="hd-note hd-big">{t.watch}</p>
        <p className="hd-note">{t.turnOf(nameOf(view.turn))}</p>
      </div>
    );
  }

  if (view.step === 'roll') {
    if (me.jam >= 0) {
      return (
        <div className="hd-actions">
          <p className="hd-note hd-big">{t.inJam(me.jam + 1)}</p>
          <button className="button" onClick={() => send({ roll: true })}>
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
        <button className="button hd-roll" onClick={() => send({ roll: true })}>
          {t.roll}
        </button>
      </div>
    );
  }

  if (view.step === 'buy' && view.offer !== null) {
    const price = ownable(view.offer)!.price;
    const afford = me.cash >= price;
    return (
      <div className="hd-actions">
        <Deed space={view.offer} t={t} />
        <button className="button" disabled={!afford} onClick={() => send({ buy: true })}>
          {t.buy(m(price))}
        </button>
        {!afford && <p className="hd-note hd-small">{t.tooDear}</p>}
        <button className="button secondary" onClick={() => send({ pass: true })}>
          {t.auction}
        </button>
      </div>
    );
  }

  if (view.step === 'after') {
    const again = view.again && me.jam < 0;
    return (
      <div className="hd-actions">
        <p className="hd-note">{t.afterNote}</p>
        <button className="button" onClick={() => send(again ? { roll: true } : { end: true })}>
          {again ? t.again : t.end}
        </button>
      </div>
    );
  }

  return <p className="hd-note">{t.watch}</p>;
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
  const list = deedsOf(deeds, me.id);
  if (!list.length) return <p className="hd-note">{t.noPlaces}</p>;
  return (
    <>
      {!canManage && !inDebt && <p className="hd-note hd-small">{t.onYourTurn}</p>}
      <ul className="hd-list">
        {list.map((i) => {
          const s = ownable(i)!;
          const d = deeds.get(i)!;
          const build = canManage && canBuild(deeds, i, me.id, me.cash);
          const sell = (canManage || inDebt) && canSell(deeds, i, me.id);
          const loan = (canManage || inDebt) && canLoan(deeds, i, me.id);
          const repay = canManage && canRepay(deeds, i, me.id, me.cash);
          return (
            <li key={i} className="hd-item sticker">
              <span className={`hd-item-dot ${groupClass(i)}`} />
              <span className="hd-item-text">
                <span className="hd-item-name">{spaceName(i, language)}</span>
                <span className="hd-item-sub">{d.loan ? t.loaned : d.floors ? t.floors(d.floors) : t.price(m(s.price))}</span>
              </span>
              <span className="hd-item-buttons">
                {build && s.kind === 'place' && (
                  <button className="button" onClick={() => send({ build: i })}>
                    {t.build(d.floors === TOWER - 1, m(s.floorCost))}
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
              </span>
            </li>
          );
        })}
      </ul>
    </>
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
  const pickList = (owner: string, list: number[], set: (l: number[]) => void) => (
    <ul className="hd-list">
      {deedsOf(deeds, owner)
        .filter((i) => canTrade(deeds, i, owner))
        .map((i) => (
          <li key={i}>
            <button className={`hd-item sticker ${list.includes(i) ? 'picked' : ''}`} style={{ width: '100%' }} aria-pressed={list.includes(i)} onClick={() => toggle(list, set, i)}>
              <span className={`hd-item-dot ${groupClass(i)}`} />
              <span className="hd-item-text">
                <span className="hd-item-name">{spaceName(i, language)}</span>
              </span>
            </button>
          </li>
        ))}
    </ul>
  );
  const stepper = (value: number, set: (n: number) => void, max: number) => (
    <div className="hd-stepper">
      <button className="button secondary" onClick={() => set(Math.max(0, value - 50))}>
        −
      </button>
      <span>
        {t.cash}: {m(value)}
      </span>
      <button className="button secondary" onClick={() => set(Math.min(max, value + 50))}>
        +
      </button>
    </div>
  );
  const empty = !give.length && !get.length && !giveCash && !getCash;
  return (
    <div className="hd-actions">
      <p className="hd-note">{t.with}</p>
      <div className="hd-row" style={{ flexWrap: 'wrap' }}>
        {others.map((p) => (
          <button
            key={p.id}
            className={`button ${p.id === to ? '' : 'secondary'} hd-small`}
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
      <p className="hd-note">{t.youGive}</p>
      {pickList(me.id, give, setGive)}
      {stepper(giveCash, setGiveCash, me.cash)}
      <p className="hd-note">{t.theyGive(them.name)}</p>
      {pickList(them.id, get, setGet)}
      {stepper(getCash, setGetCash, them.cash)}
      <p className="hd-note hd-small">{t.noBuildings}</p>
      <button className="button" disabled={empty} onClick={() => send({ offer: { to, give, get, giveCash, getCash } })}>
        {t.send}
      </button>
    </div>
  );
}
