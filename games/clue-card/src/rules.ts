// Clue Card: the leader picks two teams (and can name them). Then the teams take turns. One player (the clue giver) sees a secret word on their phone and
// describes it out loud without saying it; their team shouts guesses until the time runs out.
// Got it: +1 for the team. Skip: free (it only costs time). The other team sees the word too and can
// press Buzz if the clue giver says it: the word is thrown away and the team loses 1 point.
// Everyone gives clues the same number of times (the leader's choice); both teams get as many turns.
// Words don't repeat in a room until the whole list has been played.
import type { GameContext, GameRules } from '@hush/sdk/game';
import { isOffensive, normalizePlayerName, visibleLength } from '@hush/shared';
import { clueCardInfo } from './info.ts';
import { CARD_FILES, directionOf, type Card, type Language } from './cards.ts';
import {
  BUZZ_POINTS,
  GOT_POINTS,
  MIN_TEAM,
  TEAM_NAME_MAX,
  READY_SECONDS,
  RECAP_SECONDS,
  TEAM_IDS,
  TEAM_NAMES,
  TEAM_NAMES_AR,
  type CardResult,
  type CluePrivate,
  type NameProblem,
  type ClueView,
  type Person,
  type TeamId,
  type TeamInfo,
} from './types.ts';

/** Fisher–Yates shuffle with the game's random numbers (repeatable in tests). */
function shuffle<T>(ctx: GameContext, items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(ctx.random() * (i + 1)));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

export const clueCard: GameRules = {
  info: clueCardInfo,
  content: (language) => CARD_FILES[language].cards.map((c) => ({ id: c.id, text: c.word })),

  create(options) {
    const language = options.language as Language;
    const file = CARD_FILES[language];
    const dir = directionOf(language);
    const rounds = Number(options.rounds) || 1;
    const seconds = Number(options.time) || 60;

    /** Team -> member ids, in seat order. */
    const members: Record<TeamId, string[]> = { coral: [], teal: [] };
    const teamScore: Record<TeamId, number> = { coral: 0, teal: 0 };
    const teamNames: Record<TeamId, string> = { ...(language === 'ar' ? TEAM_NAMES_AR : TEAM_NAMES) };
    const names = new Map<string, string>();
    let total = 0;
    /** 0-based turn index. */
    let turn = -1;
    let giverId = '';
    /** This turn's words and what happened to each. */
    let played: { card: Card; result: CardResult; by?: string }[] = [];
    /** The card on the clue giver's phone right now (1-based; 0 = none). */
    let cardNo = 0;
    let buzzCount = 0;
    let lastBuzz: { by: Person; count: number } | null = null;
    let deck: Card[] = [];

    const person = (id: string): Person => ({ id, name: names.get(id) ?? '?' });
    const teamOf = (id: string): TeamId | null => TEAM_IDS.find((t) => members[t].includes(id)) ?? null;
    const playing = (): TeamId => TEAM_IDS[turn % 2]!;
    const current = () => played[played.length - 1]!;
    const teams = (): TeamInfo[] =>
      TEAM_IDS.map((id) => ({ id, name: teamNames[id], members: members[id].map(person), score: teamScore[id] }));

    /** Names, and a team for anyone without one (a player who joined late goes to the smaller team). */
    function sync(ctx: GameContext) {
      for (const p of ctx.players()) {
        names.set(p.id, p.name);
        if (!teamOf(p.id)) {
          const smaller = members.coral.length <= members.teal.length ? 'coral' : 'teal';
          members[smaller].push(p.id);
        }
      }
    }

    /** The next word: new ones first (the room remembers what it played in ctx.memory.used). */
    function draw(ctx: GameContext): Card {
      if (deck.length === 0) {
        const used = new Set(Array.isArray(ctx.memory.used) ? (ctx.memory.used as string[]) : []);
        let fresh = file.cards.filter((c) => !used.has(c.id));
        if (fresh.length === 0) {
          for (const c of file.cards) used.delete(c.id);
          fresh = file.cards;
          ctx.memory.used = [...used];
        }
        deck = shuffle(ctx, fresh);
      }
      const card = deck.shift()!;
      ctx.memory.used = [...(Array.isArray(ctx.memory.used) ? (ctx.memory.used as string[]) : []), card.id];
      return card;
    }

    // ---------- Team setup (the leader) ----------

    const enough = () => TEAM_IDS.every((t) => members[t].length >= MIN_TEAM);

    function showSetup(ctx: GameContext) {
      sync(ctx);
      ctx.setView({ stage: 'setup', teams: teams(), ready: enough() } satisfies ClueView);
    }

    /** Checks a team name typed by the leader. */
    function checkName(team: TeamId, input: unknown): { ok: true; name: string } | { ok: false; problem: NameProblem } | null {
      if (typeof input !== 'string') return null;
      const name = normalizePlayerName(input);
      if (!name) return { ok: false, problem: 'EMPTY' };
      if (visibleLength(name) > TEAM_NAME_MAX) return { ok: false, problem: 'TOO_LONG' };
      if (isOffensive(name)) return { ok: false, problem: 'NOT_ALLOWED' };
      const other = TEAM_IDS.find((t) => t !== team)!;
      if (name.toLowerCase() === teamNames[other].toLowerCase()) return { ok: false, problem: 'SAME' };
      return { ok: true, name };
    }

    function setup(ctx: GameContext, playerId: string, data: { move?: unknown; rename?: unknown; name?: unknown; shuffle?: unknown; go?: unknown }) {
      if (playerId !== ctx.leaderId()) return;
      if (typeof data.move === 'string') {
        const from = teamOf(data.move);
        if (!from) return;
        const to = TEAM_IDS.find((t) => t !== from)!;
        members[from] = members[from].filter((id) => id !== data.move);
        members[to].push(data.move as string);
      } else if (data.rename === 'coral' || data.rename === 'teal') {
        const check = checkName(data.rename, data.name);
        if (!check) return;
        if (!check.ok) {
          ctx.setPrivateView(playerId, { turn: 0, role: 'setup', team: data.rename, problem: check.problem } satisfies CluePrivate);
          return;
        }
        teamNames[data.rename] = check.name;
        ctx.setPrivateView(playerId, null);
      } else if (data.shuffle === true) {
        const everyone = shuffle(ctx, ctx.players().map((p) => p.id));
        members.coral = everyone.filter((_, i) => i % 2 === 0);
        members.teal = everyone.filter((_, i) => i % 2 === 1);
      } else if (data.go === true) {
        if (!enough()) return;
        ctx.setPrivateView(playerId, null);
        total = rounds * 2 * Math.max(members.coral.length, members.teal.length);
        ctx.setPhase('intro'); // no timer: the leader starts the game
        ctx.setView({ stage: 'intro', title: file.title, teams: teams(), turns: rounds, seconds } satisfies ClueView);
        return;
      } else {
        return;
      }
      // Keep the seat order inside each team (it's the order of clue givers).
      const seat = new Map(ctx.players().map((p) => [p.id, p.seat]));
      for (const t of TEAM_IDS) members[t].sort((a, b) => (seat.get(a) ?? 99) - (seat.get(b) ?? 99));
      showSetup(ctx);
    }

    const counter = () => ({ turn: turn + 1, total, team: playing(), giver: person(giverId), teams: teams() });

    function points(ctx: GameContext, team: TeamId, amount: number) {
      teamScore[team] += amount;
      for (const id of members[team]) ctx.addScore(id, amount);
    }

    /** Who sees what during a turn: the word for the clue giver and the other team, nothing for the guessers. */
    function tellRoles(ctx: GameContext) {
      const { card } = current();
      // The word before was buzzed: tell the clue giver who buzzed, so they know why the word changed.
      const before = played[played.length - 2];
      const by = before?.result === 'buzz' ? before.by : undefined;
      for (const p of ctx.players()) {
        let view: CluePrivate;
        if (p.id === giverId) {
          view = { turn: turn + 1, role: 'giver', card: cardNo, word: card.word, dir, ...(by ? { buzzedBy: names.get(by) } : {}) };
        } else if (teamOf(p.id) === playing()) {
          view = { turn: turn + 1, role: 'guess' };
        } else {
          view = { turn: turn + 1, role: 'watch', card: cardNo, word: card.word, dir };
        }
        ctx.setPrivateView(p.id, view);
      }
    }

    function showTurn(ctx: GameContext) {
      const count = (result: CardResult) => played.filter((p) => p.result === result).length;
      ctx.setView({
        stage: 'turn',
        ...counter(),
        got: count('got'),
        skipped: count('skip'),
        buzzed: count('buzz'),
        buzz: lastBuzz,
      } satisfies ClueView);
    }

    /** "Get ready": the TV says who's next; the clue giver taps Start (or it starts by itself). */
    function nextTurn(ctx: GameContext) {
      turn++;
      sync(ctx);
      const team = members[playing()];
      // Everyone in the team takes a turn in seat order; the round count says how many times.
      giverId = team[Math.floor(turn / 2) % team.length]!;
      played = [];
      cardNo = 0;
      lastBuzz = null;
      for (const p of ctx.players()) ctx.setPrivateView(p.id, null);
      ctx.setPhase('ready', READY_SECONDS, { hideTimer: true });
      ctx.setView({ stage: 'ready', ...counter() } satisfies ClueView);
    }

    function nextCard(ctx: GameContext) {
      played.push({ card: draw(ctx), result: 'open' });
      ctx.setItem({ id: current().card.id, text: current().card.word });
      cardNo++;
      tellRoles(ctx);
      showTurn(ctx);
    }

    function startTurn(ctx: GameContext) {
      sync(ctx);
      ctx.newRound();
      ctx.setPhase('turn', seconds);
      nextCard(ctx);
    }

    function recap(ctx: GameContext) {
      const gained = played.reduce((sum, p) => sum + (p.result === 'got' ? GOT_POINTS : p.result === 'buzz' ? BUZZ_POINTS : 0), 0);
      for (const p of ctx.players()) ctx.setPrivateView(p.id, null);
      ctx.setPhase('recap', RECAP_SECONDS);
      ctx.setView({
        stage: 'recap',
        ...counter(),
        dir,
        cards: played.map((p) => ({ word: p.card.word, result: p.result })),
        gained,
      } satisfies ClueView);
    }

    /** What comes after a phase (its timer ran out, or a player moved it on). */
    function advance(ctx: GameContext, phase: string) {
      if (phase === 'intro') nextTurn(ctx);
      else if (phase === 'ready') startTurn(ctx);
      else if (phase === 'turn') recap(ctx);
      else if (phase === 'recap') {
        if (turn + 1 >= total) ctx.endGame();
        else nextTurn(ctx);
      }
    }

    /** A tap on a card: only counts for the card that is on screen now (not a late double tap). */
    const isCurrent = (ctx: GameContext, card: unknown) => ctx.phase().name === 'turn' && card === cardNo;

    return {
      start(ctx) {
        // A first split for the leader to change: seats 1, 3, 5… Coral, seats 2, 4, 6… Teal.
        ctx.players().forEach((p, i) => {
          names.set(p.id, p.name);
          members[TEAM_IDS[i % 2]!].push(p.id);
        });
        // No timer: the leader starts when the teams are right.
        ctx.setPhase('setup');
        showSetup(ctx);
      },

      onPhaseEnd(ctx, phase) {
        advance(ctx, phase);
      },

      onInput(ctx, playerId, input) {
        // Phones can send anything: only plain objects are moves.
        if (!input || typeof input !== 'object') return;
        const data = input as { start?: unknown; got?: unknown; skip?: unknown; buzz?: unknown; next?: unknown };
        const phase = ctx.phase().name;
        if (phase === 'setup') {
          setup(ctx, playerId, data as Parameters<typeof setup>[2]);
          return;
        }

        if (data.start === true) {
          if (phase === 'ready' && playerId === giverId) startTurn(ctx);
        } else if ('got' in data || 'skip' in data) {
          if (playerId !== giverId || !isCurrent(ctx, 'got' in data ? data.got : data.skip)) return;
          if ('got' in data) {
            current().result = 'got';
            points(ctx, playing(), GOT_POINTS);
          } else {
            current().result = 'skip';
          }
          nextCard(ctx);
        } else if ('buzz' in data) {
          // Only the other team can buzz, once per word.
          const team = teamOf(playerId);
          if (!team || team === playing() || !isCurrent(ctx, data.buzz)) return;
          current().result = 'buzz';
          current().by = playerId;
          points(ctx, playing(), BUZZ_POINTS);
          lastBuzz = { by: person(playerId), count: ++buzzCount };
          nextCard(ctx);
        } else if (data.next === true) {
          // The leader's "Next": leave the how-to-play or the list of words early.
          if (playerId === ctx.leaderId() && (phase === 'recap' || phase === 'intro')) advance(ctx, phase);
        }
      },

      onPlayerLeft(ctx, playerId) {
        const team = teamOf(playerId);
        if (team) members[team] = members[team].filter((id) => id !== playerId);
        if (ctx.phase().name === 'setup') {
          showSetup(ctx);
          return;
        }
        // A team with nobody left: the game can't go on.
        if (TEAM_IDS.some((t) => members[t].length === 0)) {
          ctx.endGame();
          return;
        }
        const phase = ctx.phase().name;
        if (playerId === giverId) {
          // The clue giver left: end their turn (or, before it started, give it to a teammate).
          if (phase === 'turn') recap(ctx);
          else if (phase === 'ready') {
            turn--;
            nextTurn(ctx);
          }
        } else if (phase === 'turn') {
          showTurn(ctx);
        } else if (phase === 'ready') {
          ctx.setView({ stage: 'ready', ...counter() } satisfies ClueView);
        }
      },
    };
  },
};
