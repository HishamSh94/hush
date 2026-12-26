// Hush Deals: the property game with the classic rules, set in Amman (docs/DECISIONS.md #44, design:
// docs/games/hush-deals-design.md). The board is on the TV; money, places and buttons on the phones.
// A turn: roll -> move -> buy or auction / pay rent / draw a card -> build, loan, trade -> end turn.
// Every step has a timer; when it runs out the referee does the safe thing, so a sleeping phone never
// stops the game.
import { TAP_GUARD_MS, type GameContext, type GameRules } from '@hush/sdk/game';
import { CARDS, JAM, JAM_FINE, SALARY, SPACES, START_CASH, TOWER, ownable, type Deck } from './board.ts';
import { bidLimit, decide, type BotState } from './bot.ts';
import {
  buildings,
  canBuild,
  canLoan,
  canRepay,
  canSell,
  canTrade,
  floorRefund,
  loanValue,
  nearest,
  rentFor,
  repayCost,
  worth,
  type Owned,
} from './engine.ts';
import { hushDealsInfo } from './info.ts';
import {
  AFTER_SECONDS,
  AUCTION_EXTRA,
  CPU_ANSWER_SECONDS,
  CPU_DEBT_SECONDS,
  CPU_SECONDS,
  AUCTION_SECONDS,
  BUY_SECONDS,
  DEBT_SECONDS,
  OVER_SECONDS,
  ROLL_SECONDS,
  CARD_SECONDS,
  DICE_MS,
  STEP_MS,
  TRADE_SECONDS,
  type DealEvent,
  type DealsInput,
  type DealsIntro,
  type DealsView,
  type Step,
  type TradeOffer,
} from './types.ts';

interface Player {
  id: string;
  name: string;
  seat: number;
  cpu: boolean;
  cash: number;
  pos: number;
  jam: number;
  free: Deck[];
  out: boolean;
}

interface Debt {
  from: string;
  to: string | null;
  amount: number;
  /** How to report it once paid. */
  space?: number;
}

const STEP_SECONDS: Record<Step, number> = {
  roll: ROLL_SECONDS,
  buy: BUY_SECONDS,
  card: CARD_SECONDS,
  auction: AUCTION_SECONDS,
  after: AFTER_SECONDS,
  debt: DEBT_SECONDS,
  trade: TRADE_SECONDS,
};

const CPU_NAME = { en: 'Computer', ar: 'الكمبيوتر' } as const;

const isSpace = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < SPACES.length;
const isMoney = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;
const spaceList = (v: unknown): number[] | null =>
  Array.isArray(v) && v.every(isSpace) && new Set(v).size === v.length ? (v as number[]) : null;

export const hushDeals: GameRules = {
  info: hushDealsInfo,
  create(options) {
    const startCash = options.money === 'more' ? START_CASH.more : START_CASH.normal;
    const limitMinutes = options.time === '30' ? 30 : options.time === '60' ? 60 : 0;

    const computers = Number(options.computers) || 0;
    const language = options.language === 'ar' ? 'ar' : 'en';

    let players: Player[] = [];
    const deeds = new Map<number, Owned>();
    const decks: Record<Deck, number[]> = { wasta: [], souq: [] };
    let turn = 0;
    let step: Step = 'roll';
    let dice: [number, number] | null = null;
    let rollId = 0;
    let doubles = 0;
    let again = false;
    let card: DealsView['card'] = null;
    let cardId = 0;
    let offer: number | null = null;
    let auction: { space: number; high: number; by: string | null; until: number } | null = null;
    const debts: Debt[] = [];
    let trade: TradeOffer | null = null;
    /** The step to go back to after a trade offer is answered. */
    let resume: Step = 'roll';
    const events: DealEvent[] = [];
    let eventId = 0;
    /** Seconds the TV needs to roll and walk the last move (a card waits for it). */
    let travel = 0;
    /** The last event before the current turn began (the TV shows this turn's news until the turn ends). */
    let turnFrom = 0;
    let endsAt = 0;
    /** When the how-to-play appeared. */
    let introAt = 0;
    let over = false;
    let winner: string | null = null;

    // The computer players.
    /** When the piece that just moved has arrived on the TV (the computer waits for it). */
    let arrives = 0;
    /** Counts timers set and views shown: tells if what the computer did changed anything. */
    let armed = 0;
    let shown = 0;
    /** Counts turns; asked: how often and in which turn a computer last asked for a place; dealt: ...its last offer. */
    let turns = 0;
    const asked = new Map<string, { times: number; turn: number }>();
    const dealt = new Map<string, number>();
    /** In an auction: how far each computer goes, and when the next one may bid. */
    let limits = new Map<string, number>();
    let nextBid = 0;

    // ---------- Helpers ----------

    const cur = () => players[turn]!;
    const byId = (id: string | null) => (id ? players.find((p) => p.id === id) : undefined);
    const alive = () => players.filter((p) => !p.out);
    /** Nobody left to play against, or only computers left: the game ends. */
    const decided = () => alive().length <= 1 || alive().every((p) => p.cpu);
    const total = () => (dice ? dice[0] + dice[1] : 7);

    function log(event: DistributiveOmit<DealEvent, 'id'>) {
      events.push({ ...event, id: ++eventId } as DealEvent);
      if (events.length > 14) events.shift();
    }

    function show(ctx: GameContext) {
      shown++;
      ctx.setView({
        stage: over ? 'over' : 'play',
        players: players.map((p) => ({ id: p.id, name: p.name, seat: p.seat, cpu: p.cpu, cash: p.cash, pos: p.pos, jam: p.jam, free: [...p.free], out: p.out, worth: worth(deeds, p) })),
        deeds: [...deeds.entries()].map(([space, d]) => ({ space, ...d })),
        turn: players.length ? cur().id : '',
        step,
        dice,
        rollId,
        again,
        card,
        offer,
        auction: auction ? { space: auction.space, high: auction.high, by: auction.by } : null,
        debt: step === 'debt' && debts[0] ? { from: debts[0].from, to: debts[0].to, amount: debts[0].amount } : null,
        trade,
        events: [...events],
        turnFrom,
        minutesLeft: endsAt ? Math.max(0, Math.ceil((endsAt - ctx.now()) / 60_000)) : null,
        winner,
      } satisfies DealsView);
    }

    function setStep(ctx: GameContext, next: Step, seconds = STEP_SECONDS[next]) {
      step = next;
      armed++;
      if (waitingFor()?.cpu) {
        const think = next === 'trade' ? CPU_ANSWER_SECONDS : next === 'debt' ? CPU_DEBT_SECONDS : CPU_SECONDS;
        ctx.setPhase(next, think + Math.max(0, arrives - ctx.now()) / 1000, { hideTimer: true });
      } else ctx.setPhase(next, seconds);
      show(ctx);
    }

    function shuffle(list: number[], ctx: GameContext) {
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(ctx.random() * (i + 1));
        [list[i], list[j]] = [list[j]!, list[i]!];
      }
      return list;
    }

    // ---------- The computer players ----------

    /** Whose answer this step waits for (null: everyone's, or nobody's). */
    function waitingFor(): Player | undefined {
      if (over || step === 'auction' || step === 'card') return undefined;
      return step === 'debt' ? byId(debts[0]?.from ?? null) : step === 'trade' ? byId(trade?.to ?? null) : cur();
    }

    const botState = (id: string): BotState => ({
      deeds,
      players,
      step,
      again,
      offer,
      debt: debts[0] ?? null,
      trade,
      // Don't nag: one offer every 5 rounds; the same place again after 8 rounds, then 16, then never.
      mayAsk:
        turns - (dealt.get(id) ?? -Infinity) >= 5 * alive().length
          ? (space) => {
              const last = asked.get(`${id}:${space}`);
              return !last || (last.times < 3 && turns - last.turn >= 8 * last.times * alive().length);
            }
          : null,
    });

    /** The computer does one thing, like a tap on a phone. False if it changed nothing. */
    function cpuActs(ctx: GameContext, p: Player): boolean {
      const before = { armed, shown };
      const input: DealsInput | null = decide(botState(p.id), p.id);
      if (!input) return false;
      if ('offer' in input) {
        dealt.set(p.id, turns);
        const key = `${p.id}:${input.offer.get[0]}`;
        asked.set(key, { times: (asked.get(key)?.times ?? 0) + 1, turn: turns });
      }
      handle(ctx, p.id, { ...input });
      if (over || armed !== before.armed) return true;
      if (shown === before.shown) return false;
      setStep(ctx, step); // e.g. it built a floor: think about the next thing
      return true;
    }

    /** During an auction: now and then one of the computers bids, up to what the place is worth to it. */
    function cpuBids(ctx: GameContext) {
      if (over || step !== 'auction' || !auction || ctx.now() < nextBid) return;
      const a = auction;
      const ready = alive().filter((p) => p.cpu && p.id !== a.by && a.high + 10 <= Math.min(p.cash, limits.get(p.id) ?? 0));
      if (!ready.length) return;
      const p = ready[Math.floor(ctx.random() * ready.length)]!;
      const room = limits.get(p.id)! - a.high;
      waitToBid(ctx);
      handle(ctx, p.id, { bid: a.high + Math.max(10, Math.floor(room / 25) * 10) });
    }

    function waitToBid(ctx: GameContext) {
      nextBid = ctx.now() + 1000 + ctx.random() * 1200;
    }

    // ---------- Turns ----------

    function startTurn(ctx: GameContext) {
      if (endsAt && ctx.now() >= endsAt) return finish(ctx);
      dice = null;
      doubles = 0;
      again = false;
      offer = null;
      turnFrom = eventId;
      ctx.newRound();
      turns++;
      setStep(ctx, 'roll');
    }

    function nextTurn(ctx: GameContext) {
      if (decided()) return finish(ctx);
      card = null;
      do turn = (turn + 1) % players.length;
      while (cur().out);
      startTurn(ctx);
    }

    function roll(ctx: GameContext): void {
      const p = cur();
      const a = 1 + Math.floor(ctx.random() * 6);
      const b = 1 + Math.floor(ctx.random() * 6);
      dice = [a, b];
      rollId++;
      card = null;
      log({ kind: 'roll', who: p.id, dice: [a, b] });
      if (p.jam >= 0) {
        if (a === b) {
          p.jam = -1;
          log({ kind: 'leaveJam', who: p.id, how: 'doubles' });
        } else if (p.jam >= 2) {
          // Third try: pay the fine and go.
          p.jam = -1;
          charge(p, null, JAM_FINE);
          log({ kind: 'leaveJam', who: p.id, how: 'paid' });
        } else {
          p.jam++;
          return proceed(ctx);
        }
        again = false;
        return move(ctx, a + b);
      }
      if (a === b) {
        doubles++;
        if (doubles === 3) {
          toJam(p, 'doubles');
          return proceed(ctx);
        }
        again = true;
      } else again = false;
      move(ctx, a + b);
    }

    function move(ctx: GameContext, steps: number): void {
      const p = cur();
      travel = (DICE_MS + steps * STEP_MS) / 1000;
      arrives = ctx.now() + travel * 1000;
      const to = (p.pos + steps) % SPACES.length;
      if (p.pos + steps >= SPACES.length) salary(p);
      p.pos = to;
      land(ctx);
    }

    function moveTo(ctx: GameContext, to: number): void {
      const p = cur();
      const steps = (to - p.pos + SPACES.length) % SPACES.length;
      arrives = ctx.now() + steps * STEP_MS;
      if (to < p.pos) salary(p);
      p.pos = to;
      land(ctx);
    }

    function salary(p: Player) {
      p.cash += SALARY;
      log({ kind: 'salary', who: p.id });
    }

    function toJam(p: Player, why: 'camera' | 'card' | 'doubles') {
      p.pos = JAM;
      p.jam = 0;
      again = false;
      doubles = 0;
      log({ kind: 'jam', who: p.id, why });
    }

    function land(ctx: GameContext): void {
      const p = cur();
      const space = SPACES[p.pos]!;
      switch (space.kind) {
        case 'place':
        case 'trip':
        case 'bill': {
          const d = deeds.get(p.pos);
          if (!d) {
            offer = p.pos;
            return setStep(ctx, 'buy');
          }
          if (d.owner !== p.id) {
            const rent = rentFor(deeds, p.pos, total());
            if (rent > 0) charge(p, d.owner, rent, p.pos);
          }
          break;
        }
        case 'tax':
          charge(p, null, space.amount);
          break;
        case 'card':
          return drawCard(ctx, space.deck);
        case 'camera':
          toJam(p, 'camera');
          break;
        default:
          break;
      }
      proceed(ctx);
    }

    /** Pay at once if the cash is there; otherwise it waits in the debts queue (see proceed). */
    function charge(from: Player, to: string | null, amount: number, space?: number) {
      if (amount <= 0) return;
      debts.push({ from: from.id, to, amount, ...(space !== undefined ? { space } : {}) });
    }

    function payDebt(d: Debt) {
      const from = byId(d.from)!;
      const to = byId(d.to);
      from.cash -= d.amount;
      if (to && !to.out) to.cash += d.amount;
      if (d.space !== undefined && to) log({ kind: 'rent', who: from.id, to: to.id, space: d.space, amount: d.amount });
      else log({ kind: 'pay', who: from.id, to: d.to, amount: d.amount });
    }

    /** After any move: settle the debts in order, then the turn goes on (or to the next player). */
    function proceed(ctx: GameContext): void {
      if (over) return;
      while (debts.length) {
        const d = debts[0]!;
        const from = byId(d.from);
        if (!from || from.out) {
          debts.shift();
          continue;
        }
        if (from.cash < d.amount) return setStep(ctx, 'debt');
        payDebt(d);
        debts.shift();
      }
      if (decided()) return finish(ctx);
      if (cur().out) return nextTurn(ctx);
      setStep(ctx, 'after');
    }

    // ---------- Cards ----------

    /** Draw the top card: everyone reads it for CARD_SECONDS (once the piece has arrived), then useCard. */
    function drawCard(ctx: GameContext, deck: Deck): void {
      const p = cur();
      const index = decks[deck].shift()!;
      card = { deck, card: index, id: ++cardId };
      log({ kind: 'card', who: p.id, deck, card: index });
      setStep(ctx, 'card', CARD_SECONDS + travel);
    }

    function useCard(ctx: GameContext): void {
      const p = cur();
      const { deck, card: index } = card!;
      const info = CARDS[deck][index]!;
      if ('free' in info.effect) p.free.push(deck);
      else decks[deck].push(index);
      const e = info.effect;
      if ('money' in e) {
        if (e.money > 0) {
          p.cash += e.money;
          log({ kind: 'collect', who: p.id, amount: e.money });
        } else charge(p, null, -e.money);
      } else if ('moveTo' in e) return moveTo(ctx, e.moveTo);
      else if ('nearest' in e) return moveTo(ctx, nearest(p.pos, e.nearest));
      else if ('back' in e) {
        p.pos = (p.pos - e.back + SPACES.length) % SPACES.length;
        travel = (e.back * STEP_MS) / 1000;
        arrives = ctx.now() + travel * 1000;
        return land(ctx);
      } else if ('jam' in e) toJam(p, 'card');
      else if ('repairs' in e) {
        const { floors, towers } = buildings(deeds, p.id);
        charge(p, null, floors * e.repairs[0] + towers * e.repairs[1]);
      } else if ('each' in e) {
        for (const o of alive()) {
          if (o.id === p.id) continue;
          if (e.each > 0) charge(o, p.id, e.each);
          else charge(p, o.id, -e.each);
        }
      }
      proceed(ctx);
    }

    function returnFreeCard(p: Player, deck: Deck) {
      p.free.splice(p.free.indexOf(deck), 1);
      decks[deck].push(CARDS[deck].findIndex((c) => 'free' in c.effect));
    }

    // ---------- Buying and auctions ----------

    function startAuction(ctx: GameContext, space: number) {
      offer = null;
      auction = { space, high: 0, by: null, until: ctx.now() + AUCTION_SECONDS * 1000 };
      if (players.some((p) => p.cpu)) {
        const s = botState('');
        // Not always exactly the same limit, so people can't learn it by heart.
        limits = new Map(alive().filter((p) => p.cpu).map((p) => [p.id, bidLimit(s, p, space) * (0.9 + ctx.random() * 0.2)]));
        waitToBid(ctx);
      }
      setStep(ctx, 'auction');
    }

    function closeAuction(ctx: GameContext) {
      const a = auction!;
      auction = null;
      const p = byId(a.by);
      if (p && !p.out && p.cash >= a.high) {
        p.cash -= a.high;
        deeds.set(a.space, { owner: p.id, floors: 0, loan: false });
        log({ kind: 'auction', who: p.id, space: a.space, price: a.high });
      } else log({ kind: 'auction', who: null, space: a.space, price: 0 });
      proceed(ctx);
    }

    // ---------- Building, loans ----------

    function manage(ctx: GameContext, p: Player, input: Record<string, unknown>, debtOnly: boolean): boolean {
      if (isSpace(input.sell) && canSell(deeds, input.sell, p.id)) {
        const d = deeds.get(input.sell)!;
        d.floors--;
        p.cash += floorRefund(input.sell);
        log({ kind: 'sell', who: p.id, space: input.sell, floors: d.floors });
      } else if (isSpace(input.loan) && canLoan(deeds, input.loan, p.id)) {
        deeds.get(input.loan)!.loan = true;
        p.cash += loanValue(ownable(input.loan)!.price);
        log({ kind: 'loan', who: p.id, space: input.loan });
      } else if (!debtOnly && isSpace(input.build) && canBuild(deeds, input.build, p.id, p.cash)) {
        const d = deeds.get(input.build)!;
        const s = ownable(input.build)!;
        d.floors++;
        p.cash -= s.kind === 'place' ? s.floorCost : 0;
        log({ kind: 'build', who: p.id, space: input.build, floors: d.floors });
      } else if (!debtOnly && isSpace(input.repay) && canRepay(deeds, input.repay, p.id, p.cash)) {
        deeds.get(input.repay)!.loan = false;
        p.cash -= repayCost(ownable(input.repay)!.price);
        log({ kind: 'repay', who: p.id, space: input.repay });
      } else return false;
      show(ctx);
      return true;
    }

    /** Time ran out on a debt: sell buildings, then take loans, until the debt can be paid. */
    function autoRaise(p: Player, need: number) {
      for (;;) {
        if (p.cash >= need) return;
        const sell = [...deeds.keys()].filter((i) => canSell(deeds, i, p.id)).sort((a, b) => floorRefund(b) - floorRefund(a))[0];
        if (sell !== undefined) {
          deeds.get(sell)!.floors--;
          p.cash += floorRefund(sell);
          continue;
        }
        const loan = [...deeds.keys()].filter((i) => canLoan(deeds, i, p.id)).sort((a, b) => ownable(a)!.price - ownable(b)!.price)[0];
        if (loan === undefined) return;
        deeds.get(loan)!.loan = true;
        p.cash += loanValue(ownable(loan)!.price);
      }
    }

    /** Out of the game. Everything goes to the player owed (buildings sold to the bank first), or back to the bank. */
    function goBroke(p: Player, to: string | null) {
      const creditor = byId(to);
      for (const [i, d] of deeds) {
        if (d.owner !== p.id) continue;
        p.cash += d.floors * floorRefund(i);
        d.floors = 0;
        if (creditor && !creditor.out) d.owner = creditor.id;
        else deeds.delete(i);
      }
      if (creditor && !creditor.out) {
        creditor.cash += Math.max(0, p.cash);
        creditor.free.push(...p.free);
      } else for (const deck of [...p.free]) returnFreeCard(p, deck);
      p.free = [];
      p.cash = 0;
      p.out = true;
      for (let i = debts.length - 1; i >= 0; i--) if (debts[i]!.from === p.id || debts[i]!.to === p.id) debts.splice(i, 1);
      log({ kind: 'out', who: p.id, to: creditor && !creditor.out ? creditor.id : null });
    }

    // ---------- Trades ----------

    function validOffer(from: Player, raw: unknown): TradeOffer | null {
      if (!raw || typeof raw !== 'object') return null;
      const o = raw as Record<string, unknown>;
      const to = typeof o.to === 'string' ? byId(o.to) : undefined;
      const give = spaceList(o.give);
      const get = spaceList(o.get);
      if (!to || to.out || to.id === from.id || !give || !get || !isMoney(o.giveCash) || !isMoney(o.getCash)) return null;
      if (!give.every((i) => canTrade(deeds, i, from.id)) || !get.every((i) => canTrade(deeds, i, to.id))) return null;
      if (o.giveCash > from.cash || o.getCash > to.cash) return null;
      if (!give.length && !get.length && !o.giveCash && !o.getCash) return null;
      return { from: from.id, to: to.id, give, get, giveCash: o.giveCash, getCash: o.getCash };
    }

    function closeTrade(ctx: GameContext, accept: boolean) {
      const t = trade!;
      trade = null;
      const from = byId(t.from);
      const to = byId(t.to);
      // Check again: nothing may have changed, but a trade must never use what is gone.
      const still = from && to && !from.out && !to.out ? validOffer(from, t) : null;
      if (accept && still && from && to) {
        for (const i of t.give) deeds.get(i)!.owner = to.id;
        for (const i of t.get) deeds.get(i)!.owner = from.id;
        from.cash += t.getCash - t.giveCash;
        to.cash += t.giveCash - t.getCash;
      }
      log({ kind: 'trade', who: t.from, to: t.to, done: accept && !!still });
      setStep(ctx, resume);
    }

    // ---------- The end ----------

    function finish(ctx: GameContext) {
      if (over) return;
      over = true;
      auction = null;
      trade = null;
      offer = null;
      const ranked = alive().sort((a, b) => worth(deeds, b) - worth(deeds, a));
      winner = ranked[0]?.id ?? null;
      for (const p of players) ctx.addScore(p.id, worth(deeds, p));
      ctx.setPhase('over', OVER_SECONDS);
      show(ctx);
    }

    /** A tap on a phone, or what a computer player does. Every move is checked here. */
    function handle(ctx: GameContext, playerId: string, raw: unknown) {
      if (over || !players.length) return;
      const input = (raw ?? {}) as Record<string, unknown>;
      const me = byId(playerId);
      if (!me || me.out) return;
      const mine = cur().id === playerId;

      if (step === 'auction') {
        const a = auction!;
        if (isMoney(input.bid) && input.bid > a.high && input.bid <= me.cash) {
          a.high = input.bid;
          a.by = me.id;
          const left = a.until - ctx.now();
          if (left < AUCTION_EXTRA * 1000) {
            a.until = ctx.now() + AUCTION_EXTRA * 1000;
            setStep(ctx, 'auction', AUCTION_EXTRA);
          } else show(ctx);
        }
        return;
      }

      if (step === 'trade') {
        const t = trade!;
        if (typeof input.answer === 'boolean' && (playerId === t.to || (playerId === t.from && !input.answer))) closeTrade(ctx, input.answer && playerId === t.to);
        return;
      }

      if (step === 'debt') {
        const d = debts[0]!;
        if (playerId !== d.from) return;
        if (manage(ctx, me, input, true)) return;
        if (input.pay === true && me.cash >= d.amount) {
          payDebt(d);
          debts.shift();
          proceed(ctx);
        } else if (input.giveUp === true) {
          goBroke(me, d.to);
          proceed(ctx);
        }
        return;
      }

      if (!mine) return;

      if (step === 'buy') {
        const s = offer !== null ? ownable(offer) : null;
        if (!s) return;
        if (input.buy === true && me.cash >= s.price) {
          me.cash -= s.price;
          deeds.set(offer!, { owner: me.id, floors: 0, loan: false });
          log({ kind: 'buy', who: me.id, space: offer!, price: s.price });
          offer = null;
          proceed(ctx);
        } else if (input.pass === true) startAuction(ctx, offer!);
        return;
      }

      if (step === 'card') return; // everyone is reading the card

      // 'roll' and 'after': manage places, offer trades, then roll / end the turn.
      if (manage(ctx, me, input, false)) return;
      if (input.offer !== undefined) {
        const o = validOffer(me, input.offer);
        if (!o) return;
        trade = o;
        resume = step;
        setStep(ctx, 'trade');
        return;
      }
      if (step === 'roll') {
        if (input.roll === true) roll(ctx);
        else if (input.payJam === true && me.jam >= 0 && me.cash >= JAM_FINE) {
          me.cash -= JAM_FINE;
          me.jam = -1;
          log({ kind: 'leaveJam', who: me.id, how: 'paid' });
          show(ctx);
        } else if (input.useCard === true && me.jam >= 0 && me.free.length) {
          returnFreeCard(me, me.free[0]!);
          me.jam = -1;
          log({ kind: 'leaveJam', who: me.id, how: 'card' });
          show(ctx);
        }
      } else if (step === 'after') {
        if (input.roll === true && again && me.jam < 0) roll(ctx);
        else if (input.end === true && !(again && me.jam < 0)) nextTurn(ctx);
      }
    }

    /** Everyone in the room now takes part; the time limit starts here, not while they read the rules. */
    function begin(ctx: GameContext) {
      players = [...ctx.players()]
        .sort((a, b) => a.seat - b.seat)
        .map((p) => ({ id: p.id, name: p.name, seat: p.seat, cpu: false, cash: startCash, pos: 0, jam: -1, free: [], out: false }));
      if (!players.length) return ctx.endGame();
      const extra = Math.min(players.length === 1 ? Math.max(1, computers) : computers, hushDealsInfo.maxPlayers - players.length);
      for (let n = 1; n <= extra; n++) {
        let seat = 1;
        while (players.some((p) => p.seat === seat)) seat++;
        const name = extra === 1 ? CPU_NAME[language] : `${CPU_NAME[language]} ${n}`;
        players.push({ id: `cpu${n}`, name, seat, cpu: true, cash: startCash, pos: 0, jam: -1, free: [], out: false });
      }
      if (extra) ctx.every(300, () => cpuBids(ctx));
      decks.wasta = shuffle(CARDS.wasta.map((_, i) => i), ctx);
      decks.souq = shuffle(CARDS.souq.map((_, i) => i), ctx);
      turn = Math.floor(ctx.random() * players.length);
      if (limitMinutes) endsAt = ctx.now() + limitMinutes * 60_000;
      startTurn(ctx);
    }

    return {
      start(ctx) {
        introAt = ctx.now();
        ctx.setPhase('intro'); // no timer: the leader starts the game
        ctx.setView({ stage: 'intro', cash: startCash, minutes: limitMinutes || null } satisfies DealsIntro);
      },

      onPhaseEnd(ctx, phase) {
        if (phase === 'over') return ctx.endGame({ computerWon: byId(winner)?.cpu === true });
        const bot = waitingFor();
        if (bot?.cpu && cpuActs(ctx, bot)) return;
        const p = cur();
        if (phase === 'roll') roll(ctx);
        else if (phase === 'buy') startAuction(ctx, offer!);
        else if (phase === 'card') useCard(ctx);
        else if (phase === 'auction') {
          // A late bid moved the end: wait for the rest of the time.
          const left = auction ? auction.until - ctx.now() : 0;
          if (left > 0) setStep(ctx, 'auction', left / 1000);
          else closeAuction(ctx);
        } else if (phase === 'after') {
          if (again && !p.out && p.jam < 0) roll(ctx);
          else nextTurn(ctx);
        } else if (phase === 'debt') {
          const d = debts[0];
          const debtor = byId(d?.from ?? null);
          if (d && debtor) {
            autoRaise(debtor, d.amount);
            if (debtor.cash < d.amount) goBroke(debtor, d.to);
          }
          proceed(ctx);
        } else if (phase === 'trade') closeTrade(ctx, false);
      },

      onInput(ctx, playerId, raw) {
        if (ctx.phase().name !== 'intro') return handle(ctx, playerId, raw);
        const next = (raw as { next?: unknown } | null)?.next === true;
        if (next && playerId === ctx.leaderId() && ctx.now() - introAt > TAP_GUARD_MS) begin(ctx);
      },

      onPlayerLeft(ctx, playerId) {
        if (ctx.phase().name === 'intro') {
          if (!ctx.players().length) ctx.endGame();
          return;
        }
        const p = byId(playerId);
        if (over || !p || p.out) return;
        const wasTurn = cur().id === playerId;
        let reopen = false;
        if (trade && (trade.from === playerId || trade.to === playerId)) {
          trade = null;
          step = resume;
          reopen = true;
        }
        if (auction?.by === playerId) {
          auction.by = null;
          auction.high = 0;
        }
        // A card they were reading goes back under its pile.
        if (wasTurn && step === 'card' && card) decks[card.deck].push(card.card);
        const owed = step === 'debt' ? debts[0] : undefined;
        goBroke(p, null);
        if (decided()) return finish(ctx);
        if (step === 'auction') return show(ctx);
        // Their debts are gone, and so is what others owed them: go on with what is left.
        if (step === 'debt' && (wasTurn || debts[0] !== owed)) return proceed(ctx);
        if (wasTurn) return nextTurn(ctx);
        if (reopen) return setStep(ctx, step);
        show(ctx);
      },
    };
  },
};

/** Omit for each member of a union (TypeScript's Omit merges them). */
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
