// Jakaroo: the marble race with cards. The board is on the TV, each player's cards on their phone.
// Start: everyone picks a colour (and a team in 2 v 2). Then deals of 4 cards; one card per turn,
// clockwise; the first team with all its marbles in Safe wins. Rules: engine.ts. Design: docs/games/jakaroo-design.md.
import type { GameContext, GamePlayer, GameRules } from '@hush/sdk/game';
import { TONES, type Tone } from '@hush/theme';
import { chooseMove } from './bot.ts';
import {
  HOME,
  applyMove,
  pickKeys,
  renumber,
  burnMoves,
  legalMoves,
  newDeck,
  nextSeat,
  teamDone,
  type Board,
  type Card,
  type Move,
} from './engine.ts';
import { jakarooInfo } from './info.ts';
import { marbleName, moveLabel } from './labels.ts';
import {
  CPU_SECONDS,
  OVER_SECONDS,
  TURN_SECONDS,
  type JakarooPrivate,
  type JakarooView,
  type LastPlay,
  type Mode,
  type SeatView,
  type SetupChoice,
} from './types.ts';

export const CPU_ID = 'cpu';
const CPU_NAME = { en: 'Computer', ar: 'الكمبيوتر' } as const;

const isTone = (v: unknown): v is Tone => typeof v === 'string' && (TONES as readonly string[]).includes(v);

export const jakaroo: GameRules = {
  info: jakarooInfo,
  create(options) {
    const holes = options.length === 'short' ? 2 : 4;
    // The room's language, for the words the server writes (move buttons, the computer's name).
    const language = options.language === 'ar' ? 'ar' : 'en';
    const marblesEach = holes;
    let mode: Mode = '1v1';
    let computer = false;
    const choices = new Map<string, { tone: Tone | null; team: 0 | 1 | null }>();

    // Play
    let board: Board | null = null;
    let computerWon = false;
    /** The number on each marble on the board, per seat (see renumber). */
    let numbers: number[][] = [];
    const tones: Tone[] = [];
    /** Seats the server plays for (the computer, and anyone who left the room). */
    const bots = new Set<number>();
    let hands: Card[][] = [];
    let deck: Card[] = [];
    let discard: Card[] = [];
    let deal = 0;
    /** Who started the first deal (an index in clockwise order). */
    let firstStarter = 0;
    let dealStarter = 0;
    let turnSeat = 0;
    let turnId = 0;
    let moves: Move[] = [];
    let burnReason: 'none' | 'stuck' | 'skipped' = 'none';
    let selected: number | null = null;
    const skipped = new Set<number>();
    const knocks: number[] = [];
    let last: LastPlay | null = null;
    let playCount = 0;

    // ---------- Setup: colours and teams ----------

    function people(ctx: GameContext): readonly GamePlayer[] {
      return ctx.players();
    }

    function setupChoices(ctx: GameContext): SetupChoice[] {
      return people(ctx).map((p) => ({ id: p.id, name: p.name, tone: choices.get(p.id)?.tone ?? null, team: choices.get(p.id)?.team ?? null }));
    }

    /** Who plays: alone or with 3 the computer fills in (again when someone leaves before the start). */
    function chooseMode(ctx: GameContext) {
      const count = people(ctx).length;
      mode = count === 1 ? 'cpu' : count === 2 ? '1v1' : '2v2';
      computer = count === 1 || count === 3;
    }

    function needsTeam() {
      return mode === '2v2';
    }

    function setupReady(ctx: GameContext): boolean {
      return people(ctx).every((p) => {
        const c = choices.get(p.id);
        return c?.tone && (!needsTeam() || c.team !== null);
      });
    }

    function showSetup(ctx: GameContext) {
      ctx.setView({ stage: 'setup', mode, holes, computer, choices: setupChoices(ctx), ready: setupReady(ctx) } satisfies JakarooView);
      for (const p of people(ctx)) {
        const c = choices.get(p.id);
        ctx.setPrivateView(p.id, { stage: 'setup', tone: c?.tone ?? null, team: c?.team ?? null } satisfies JakarooPrivate);
      }
    }

    function teamCount(team: 0 | 1): number {
      return [...choices.values()].filter((c) => c.team === team).length;
    }

    /** Everyone who didn't choose gets a free colour (and a team with room). Then the board is set up. */
    function begin(ctx: GameContext) {
      const players = [...people(ctx)];
      if (players.length === 0) return ctx.endGame();
      for (const p of players) {
        const c = choices.get(p.id) ?? { tone: null, team: null };
        choices.set(p.id, c);
        if (!c.tone) c.tone = TONES.find((t) => ![...choices.values()].some((o) => o.tone === t))!;
        if (needsTeam() && c.team === null) c.team = teamCount(0) <= teamCount(1) ? 0 : 1;
      }
      const taken = new Set([...choices.values()].map((c) => c.tone));
      const cpuTone = TONES.find((t) => !taken.has(t))!;

      // Who sits where: one team on arms 0 and 2, the other on 1 and 3 (2 players: arms 0 and 2).
      type Sitter = { id: string; name: string; tone: Tone; team: 0 | 1 };
      const sitters: Sitter[] = players.map((p) => ({ id: p.id, name: p.name, tone: choices.get(p.id)!.tone!, team: choices.get(p.id)!.team ?? 0 }));
      let arms: { sitter: Sitter; arm: number }[];
      if (mode === '2v2') {
        if (computer) {
          const cpuTeam: 0 | 1 = sitters.filter((s) => s.team === 0).length < 2 ? 0 : 1;
          sitters.push({ id: CPU_ID, name: CPU_NAME[language], tone: cpuTone, team: cpuTeam });
        }
        const team0 = sitters.filter((s) => s.team === 0);
        const team1 = sitters.filter((s) => s.team === 1);
        arms = [
          { sitter: team0[0]!, arm: 0 },
          { sitter: team1[0]!, arm: 1 },
          { sitter: team0[1]!, arm: 2 },
          { sitter: team1[1]!, arm: 3 },
        ];
      } else {
        const two = computer ? [{ ...sitters[0]!, team: 0 as const }, { id: CPU_ID, name: CPU_NAME[language], tone: cpuTone, team: 1 as const }] : sitters;
        arms = [
          { sitter: { ...two[0]!, team: 0 }, arm: 0 },
          { sitter: { ...two[1]!, team: 1 }, arm: 2 },
        ];
      }
      board = {
        holes,
        seats: arms.map(({ sitter, arm }) => ({
          id: sitter.id,
          name: sitter.name,
          arm,
          team: sitter.team,
          marbles: Array.from({ length: marblesEach }, () => HOME),
        })),
      };
      arms.forEach(({ sitter }, i) => {
        tones[i] = sitter.tone;
        knocks[i] = 0;
        if (sitter.id === CPU_ID) bots.add(i);
      });
      newDeal(ctx);
    }

    // ---------- Cards ----------

    /** Cards per player in the three deals of one deck. */
    const DEAL_SIZES = [4, 4, 5];

    function shuffle(cards: Card[], ctx: GameContext): Card[] {
      const a = [...cards];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(ctx.random() * (i + 1));
        [a[i], a[j]] = [a[j]!, a[i]!];
      }
      return a;
    }

    /**
     * One full 52-card deck lasts three deals: 4 cards each, 4 each, then 5 each. Then a freshly
     * shuffled deck and again. A random player starts the first deal; each next deal starts with the
     * next player clockwise.
     */
    function newDeal(ctx: GameContext) {
      const b = board!;
      const round = deal % DEAL_SIZES.length;
      if (round === 0) {
        deck = shuffle(newDeck(), ctx);
        discard = [];
      }
      hands = b.seats.map(() => deck.splice(0, DEAL_SIZES[round]!));
      const order = b.seats.map((s, i) => ({ i, arm: s.arm })).sort((x, y) => x.arm - y.arm);
      if (deal === 0) firstStarter = Math.floor(ctx.random() * order.length);
      turnSeat = order[(firstStarter + deal) % order.length]!.i;
      dealStarter = turnSeat;
      deal++;
      startTurn(ctx);
    }

    // ---------- Turns ----------

    function seatViews(): SeatView[] {
      return board!.seats.map((s, i) => ({
        id: s.id,
        name: s.name,
        arm: s.arm,
        team: s.team,
        tone: tones[i]!,
        bot: bots.has(i),
        marbles: [...s.marbles],
        numbers: [...(numbers[i] ?? s.marbles.map(() => 0))],
        cards: hands[i]?.length ?? 0,
        skipped: skipped.has(i),
        knocks: knocks[i] ?? 0,
      }));
    }

    function preview() {
      const m = selected === null ? null : moves[selected];
      return m ? { changes: m.changes, knocked: m.knocked } : null;
    }

    function show(ctx: GameContext) {
      ctx.setView({ stage: 'play', mode, holes, seats: seatViews(), turn: turnSeat, deal, starter: dealStarter, last, preview: preview() } satisfies JakarooView);
      board!.seats.forEach((s, i) => {
        if (s.id === CPU_ID) return;
        const mine = i === turnSeat;
        ctx.setPrivateView(s.id, {
          stage: 'play',
          seat: i,
          hand: hands[i] ?? [],
          turn: turnId,
          myTurn: mine,
          burn: mine ? burnReason : 'none',
          options: mine
            ? moves.map((m, id) => ({
                id,
                card: m.card,
                kind: m.kind,
                label: moveLabel(board!, i, m, language, numbers),
                picks: pickKeys(m),
                ...(m.kind === 'swap' ? { swap: { mine: marbleName(board!, i, m.changes[0]!, language, numbers), theirs: marbleName(board!, i, m.changes[1]!, language, numbers) } } : {}),
              }))
            : [],
          selected: mine ? selected : null,
        } satisfies JakarooPrivate);
      });
    }

    function startTurn(ctx: GameContext) {
      const hand = hands[turnSeat]!;
      ctx.newRound();
      turnId++;
      selected = null;
      if (skipped.has(turnSeat)) {
        burnReason = 'skipped';
        moves = burnMoves(hand);
      } else {
        moves = legalMoves(board!, turnSeat, hand);
        burnReason = moves[0]?.kind === 'burn' ? 'stuck' : 'none';
      }
      if (bots.has(turnSeat)) ctx.setPhase('cpu', CPU_SECONDS, { hideTimer: true });
      else ctx.setPhase('turn', TURN_SECONDS);
      show(ctx);
    }

    function play(ctx: GameContext, move: Move, auto = false) {
      const b = board!;
      const seat = turnSeat;
      const card = hands[seat]!.splice(move.card, 1)[0]!;
      discard.push(card);
      if (move.kind === 'skip') skipped.add(move.skip!);
      if (burnReason === 'skipped') skipped.delete(seat);
      const hitAt = move.knocked.map((k) => b.seats[k.seat]!.marbles[k.marble]!);
      applyMove(b, move);
      numbers = b.seats.map((s, i) => renumber(numbers[i] ?? [], s.marbles));
      knocks[seat] = (knocks[seat] ?? 0) + move.knocked.filter((k) => b.seats[k.seat]!.team !== b.seats[seat]!.team).length;
      const name = b.seats[seat]!.name;
      const skippedName = move.skip !== undefined ? b.seats[move.skip]!.name : '';
      const text =
        language === 'ar'
          ? move.kind === 'burn'
            ? burnReason === 'skipped'
              ? `${name} خسر دوره وحرق ورقة`
              : `${name} حرق ورقة`
            : move.kind === 'skip'
              ? `${name} جعل ${skippedName} يخسر دوره`
              : move.kind === 'split'
                ? `${name} لعب 7 مقسومة: ${move.steps![0]} + ${move.steps![1]}`
                : `${name} لعب ${card.rank}`
          : move.kind === 'burn'
            ? burnReason === 'skipped'
              ? `${name} skipped a turn and burned a card`
              : `${name} burned a card`
            : move.kind === 'skip'
              ? `${name} made ${skippedName} skip a turn`
              : move.kind === 'split'
                ? `${name} played 7 split: ${move.steps![0]} + ${move.steps![1]}`
                : `${name} played ${card.rank}`;
      last = { id: ++playCount, seat, card, kind: move.kind, changes: move.changes, knocked: move.knocked, hitAt, text, ...(move.skip !== undefined ? { skip: move.skip } : {}), ...(auto ? { auto } : {}) };

      for (const team of [0, 1] as const) {
        if (teamDone(b, team)) return finish(ctx, team);
      }
      if (hands.every((h) => h.length === 0)) return newDeal(ctx);
      turnSeat = nextSeat(b, seat);
      startTurn(ctx);
    }

    function finish(ctx: GameContext, winner: 0 | 1) {
      const b = board!;
      b.seats.forEach((s, i) => {
        if (s.id === CPU_ID) return;
        ctx.addScore(s.id, (s.team === winner ? 100 : 0) + (knocks[i] ?? 0) * 10);
      });
      // Only the computer on the winning team: the results say the computer won.
      computerWon = b.seats.every((s) => s.team !== winner || s.id === CPU_ID);
      ctx.setPhase('over', OVER_SECONDS);
      const teams = [0, 1].map((team) => ({ id: `team-${team + 1}`, members: b.seats.filter((s) => s.team === team).map((s) => ({ id: s.id })), won: team === winner }));
      ctx.setView({ stage: 'over', mode, holes, seats: seatViews(), winner, last, ...(mode === '2v2' ? { teams } : {}) } satisfies JakarooView);
    }

    /** The computer's move, or the one the server makes when a person's time runs out. */
    function autoPlay(ctx: GameContext) {
      const move = chooseMove(board!, turnSeat, hands[turnSeat]!, moves, () => ctx.random());
      play(ctx, move, !bots.has(turnSeat));
    }

    return {
      start(ctx) {
        chooseMode(ctx);
        ctx.setPhase('setup'); // no timer: the leader starts the game
        showSetup(ctx);
      },

      onPhaseEnd(ctx, phase) {
        if (phase === 'turn' || phase === 'cpu') autoPlay(ctx);
        else if (phase === 'over') ctx.endGame({ computerWon });
      },

      onInput(ctx, playerId, raw) {
        const input = (raw ?? {}) as Record<string, unknown>;
        const phase = ctx.phase().name;

        if (phase === 'setup') {
          const mine = choices.get(playerId) ?? { tone: null, team: null };
          if (isTone(input.tone)) {
            const taken = [...choices.entries()].some(([id, c]) => id !== playerId && c.tone === input.tone);
            if (!taken) choices.set(playerId, { ...mine, tone: input.tone });
          } else if ((input.team === 0 || input.team === 1) && needsTeam()) {
            if (mine.team !== input.team && teamCount(input.team) < 2) choices.set(playerId, { ...mine, team: input.team });
          } else if (input.start === true && playerId === ctx.leaderId()) {
            // Anyone who hasn't chosen gets a free colour, so one sleeping phone never holds up the room.
            return begin(ctx);
          } else return;
          showSetup(ctx);
          return;
        }

        if (phase !== 'turn' || !board) return;
        const seat = board.seats.findIndex((s) => s.id === playerId);
        if (seat !== turnSeat || input.turn !== turnId) return;
        const id = typeof input.select === 'number' ? input.select : typeof input.play === 'number' ? input.play : -1;
        const move = moves[id];
        if (!Number.isInteger(id) || !move) return;
        if (typeof input.select === 'number') {
          selected = id;
          show(ctx);
        } else play(ctx, move);
      },

      onPlayerLeft(ctx, playerId) {
        if (!board) {
          choices.delete(playerId);
          if (people(ctx).length === 0) return ctx.endGame();
          chooseMode(ctx);
          return showSetup(ctx);
        }
        // The winner is on the TV: nothing left to play.
        if (ctx.phase().name === 'over') return;
        const seat = board.seats.findIndex((s) => s.id === playerId);
        if (seat < 0) return;
        // The server plays for them from now on.
        bots.add(seat);
        if (board.seats.every((_, i) => bots.has(i))) return ctx.endGame();
        if (seat === turnSeat && ctx.phase().name === 'turn') ctx.setPhase('cpu', CPU_SECONDS, { hideTimer: true });
        show(ctx);
      },
    };
  },
};
