// Getting Warmer: a split screen, two teams, each hunting its own secret word at the same time. Every word they type gets
// a place: 1 is the word itself, 2 the closest in meaning. The rules in words: docs/games/getting-warmer-design.md
import { isOffensive, keyOf, visibleLength } from '@hush/shared';
import { TAP_GUARD_MS, type GameContext, type GameRules } from '@hush/sdk/game';
import { gettingWarmerInfo } from './info.ts';
import { secretWords, wordBook } from './books.ts';
import { wordKey, type Language, type Secret } from './words.ts';
import {
  CAPTAIN_AWAY_SECONDS,
  FINAL_SECONDS,
  HINT_COST,
  LANDING_SECONDS,
  LAST_CHANCE_SECONDS,
  MIN_TEAM,
  PHONE_WORDS,
  READY_SECONDS,
  RESULT_SECONDS,
  ROUNDS,
  TEAM_IDS,
  TEAM_NAME_MAX,
  TV_WORDS,
  WAIT_SECONDS,
  WAIT_TEAM,
  WORD_MAX,
  foundPoints,
  nearPoints,
  otherTeam,
  type Guess,
  type NameProblem,
  type RoundResult,
  type Side,
  type TeamId,
  type TeamInfo,
  type WarmPrivate,
  type WarmView,
  type WordProblem,
} from './types.ts';

function shuffle<T>(ctx: GameContext, items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(ctx.random() * (i + 1)));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

const tidy = (text: string) => text.replace(/\s+/g, ' ').trim();

/** One team's hunt in this round. */
interface Hunt {
  secret: Secret;
  /** Every word's place, by its number in the word list. */
  place: Uint16Array;
  order: Uint16Array;
  /** Closest first. */
  guesses: Guess[];
  last: Guess | null;
  count: number;
  found: boolean;
  first: boolean;
  hintUsed: boolean;
}

export const gettingWarmer: GameRules = {
  info: gettingWarmerInfo,
  content: secretWords,

  create(options) {
    const language: Language = options.language === 'ar' ? 'ar' : 'en';
    const roundSeconds = (Number(options.minutes) || 3) * 60;
    const book = wordBook(language);

    const names = new Map<string, string>();
    const members: Record<TeamId, string[]> = { coral: [], teal: [] };
    const captain: Record<TeamId, string> = { coral: '', teal: '' };
    const teamName: Record<TeamId, string | null> = { coral: null, teal: null };
    const teamScore: Record<TeamId, number> = { coral: 0, teal: 0 };
    const nameProblem = new Map<string, NameProblem>();
    const awaySince = new Map<string, number>();

    /** 1-based. */
    let round = 0;
    let secrets: Record<TeamId, Secret>[] = [];
    let hunts!: Record<TeamId, Hunt>;
    let lastChance = false;
    /** When the round's clock runs out (the game's clock). */
    let endsAt = 0;
    const answers = new Map<string, NonNullable<WarmPrivate['answer']>>();
    let answerNo = 0;
    /** Until when a player waits. */
    const waitUntil = new Map<string, number>();
    const history: RoundResult[][] = [];
    /** When the results came up: a tap meant for the screen before is ignored. */
    let shownAt = 0;

    const teamOf = (id: string): TeamId | null => TEAM_IDS.find((t) => members[t].includes(id)) ?? null;
    const enough = () => TEAM_IDS.every((t) => members[t].length >= MIN_TEAM);
    const waits = () => TEAM_IDS.every((t) => members[t].length >= WAIT_TEAM);
    const teams = (): TeamInfo[] =>
      TEAM_IDS.map((id) => ({
        id,
        name: teamName[id],
        captain: captain[id],
        members: members[id].map((p) => ({ id: p, name: names.get(p) ?? '?' })),
        score: teamScore[id],
      }));

    function checkCaptains() {
      for (const t of TEAM_IDS) if (!members[t].includes(captain[t])) captain[t] = members[t][0] ?? '';
    }

    /** Names, a place for anyone who joined late, and everyone's score equal to their team's. */
    function sync(ctx: GameContext) {
      for (const p of ctx.players()) {
        names.set(p.id, p.name);
        if (!teamOf(p.id)) members[members.coral.length <= members.teal.length ? 'coral' : 'teal'].push(p.id);
        const missing = teamScore[teamOf(p.id)!] - ctx.score(p.id);
        if (missing) ctx.addScore(p.id, missing);
      }
      checkCaptains();
    }

    // ---------- Teams and names ----------

    function showTeams(ctx: GameContext) {
      sync(ctx);
      ctx.setView({ stage: 'teams', teams: teams(), ready: enough() } satisfies WarmView);
    }

    function sortTeams(ctx: GameContext, data: Record<string, unknown>) {
      if (typeof data.move === 'string') {
        const from = teamOf(data.move);
        if (!from) return;
        members[from] = members[from].filter((id) => id !== data.move);
        members[otherTeam(from)].push(data.move);
      } else if (typeof data.captain === 'string') {
        const of = teamOf(data.captain);
        if (!of) return;
        captain[of] = data.captain;
      } else if (data.mix === true) {
        const ids = shuffle(ctx, ctx.players().map((p) => p.id));
        TEAM_IDS.forEach((t, k) => (members[t] = ids.filter((_, i) => i % 2 === k)));
      } else {
        if (data.go === true && enough()) {
          ctx.setPhase('names'); // no timer: the leader starts the game
          showNames(ctx);
        }
        return;
      }
      showTeams(ctx);
    }

    function showNames(ctx: GameContext) {
      sync(ctx);
      ctx.setView({ stage: 'names', teams: teams() } satisfies WarmView);
      tellAll(ctx);
    }

    function nameTeam(ctx: GameContext, playerId: string, raw: string) {
      const t = teamOf(playerId);
      if (!t || captain[t] !== playerId) return;
      const name = tidy(raw);
      if (!name) return;
      const taken = teamName[otherTeam(t)];
      nameProblem.delete(playerId);
      if (visibleLength(name) > TEAM_NAME_MAX) nameProblem.set(playerId, 'TOO_LONG');
      else if (isOffensive(name)) nameProblem.set(playerId, 'NOT_ALLOWED');
      else if (taken && keyOf(taken) === keyOf(name)) nameProblem.set(playerId, 'TAKEN');
      else teamName[t] = name;
      showNames(ctx);
    }

    // ---------- Secret words ----------

    /** Two words for each round that this room hasn't played: easy ones first, the last round is hard. */
    function pickSecrets(ctx: GameContext) {
      let used = Array.isArray(ctx.memory.used) ? (ctx.memory.used as string[]) : [];
      const deck = (all: readonly Secret[], need: number) => {
        let fresh = all.filter((s) => !used.includes(s.word));
        if (fresh.length < need) {
          used = used.filter((w) => !all.some((s) => s.word === w));
          fresh = [...all];
        }
        return shuffle(ctx, fresh);
      };
      const easy = deck(book.easy, (ROUNDS - 1) * 2);
      const hard = deck(book.hard, 2);
      secrets = Array.from({ length: ROUNDS }, (_, i) => {
        const from = i === ROUNDS - 1 ? hard : easy;
        return { coral: from.pop()!, teal: from.pop()! };
      });
      ctx.memory.used = used;
    }

    function newHunt(secret: Secret): Hunt {
      const order = book.order(secret);
      const place = new Uint16Array(order.length);
      order.forEach((w, i) => (place[w] = i + 1));
      return { secret, order, place, guesses: [], last: null, count: 0, found: false, first: false, hintUsed: false };
    }

    // ---------- A round ----------

    function show(ctx: GameContext) {
      const side = (team: TeamId): Side => {
        const h = hunts[team];
        return { team, count: h.count, best: h.guesses.slice(0, TV_WORDS), last: h.last, found: h.found, hintUsed: h.hintUsed };
      };
      ctx.setView({
        stage: 'round',
        step: ctx.phase().name as 'ready' | 'play' | 'landing',
        round,
        rounds: ROUNDS,
        teams: teams(),
        sides: TEAM_IDS.map(side),
        known: book.words.length,
        lastChance,
        waits: waits(),
      } satisfies WarmView);
    }

    function tell(ctx: GameContext, id: string) {
      const team = teamOf(id);
      ctx.setPrivateView(id, {
        round,
        list: team && round > 0 ? hunts[team].guesses.slice(0, PHONE_WORDS) : [],
        answer: answers.get(id) ?? null,
        waitMs: Math.max(0, (waitUntil.get(id) ?? 0) - ctx.now()),
        nameProblem: nameProblem.get(id) ?? null,
      } satisfies WarmPrivate);
    }
    const tellAll = (ctx: GameContext) => ctx.players().forEach((p) => tell(ctx, p.id));
    const tellTeam = (ctx: GameContext, team: TeamId) => ctx.players().forEach((p) => teamOf(p.id) === team && tell(ctx, p.id));

    function nextRound(ctx: GameContext) {
      round++;
      sync(ctx);
      const pair = secrets[round - 1]!;
      ctx.memory.used = [...(ctx.memory.used as string[]), pair.coral.word, pair.teal.word];
      hunts = { coral: newHunt(pair.coral), teal: newHunt(pair.teal) };
      lastChance = false;
      answers.clear();
      waitUntil.clear();
      ctx.newRound();
      ctx.setItem({ id: `${pair.coral.word}-${pair.teal.word}`, text: `${pair.coral.word} / ${pair.teal.word}` });
      ctx.setPhase('ready', READY_SECONDS, { hideTimer: true });
      show(ctx);
      tellAll(ctx);
    }

    function play(ctx: GameContext) {
      endsAt = ctx.now() + roundSeconds * 1000;
      ctx.setPhase('play', roundSeconds);
      show(ctx);
    }

    function refuse(ctx: GameContext, id: string, word: string, problem: WordProblem) {
      answers.set(id, { no: ++answerNo, word, place: null, problem });
      tell(ctx, id);
    }

    function guess(ctx: GameContext, id: string, raw: string) {
      const team = teamOf(id);
      if (!team || hunts[team].found) return;
      if (ctx.now() < (waitUntil.get(id) ?? 0)) return;
      const typed = tidy(raw);
      if (!typed) return;
      const word = [...typed].slice(0, WORD_MAX).join('');
      if (isOffensive(typed)) return refuse(ctx, id, '', 'NOT_ALLOWED');
      const at = book.find(typed);
      if (at < 0) return refuse(ctx, id, word, /\s/.test(typed) || visibleLength(typed) > WORD_MAX ? 'ONE_WORD' : 'UNKNOWN');
      const known = book.words[at]!;
      const place = hunts[team].place[at]!;
      if (hunts[team].guesses.some((g) => wordKey(g.word, language) === wordKey(known, language))) {
        answers.set(id, { no: ++answerNo, word: known, place, problem: 'TRIED' });
        return tell(ctx, id);
      }
      answers.set(id, { no: ++answerNo, word: known, place, problem: null });
      if (waits()) waitUntil.set(id, ctx.now() + WAIT_SECONDS * 1000);
      land(ctx, team, { no: hunts[team].count + 1, word: known, place, by: names.get(id) ?? '' }, 1);
    }

    /** A counted word: into the list, and maybe it is the one. */
    function land(ctx: GameContext, team: TeamId, g: Guess, cost: number) {
      const h = hunts[team];
      h.count += cost;
      h.last = g;
      h.guesses = [...h.guesses, g].sort((a, b) => a.place - b.place);
      if (g.place === 1) {
        h.found = true;
        h.first = !hunts[otherTeam(team)].found;
        if (!h.first) ctx.setPhase('landing', LANDING_SECONDS, { hideTimer: true });
        else {
          lastChance = true;
          // The other team's last chance: 30 seconds, or what is left when that is less.
          const left = Math.max(1, (endsAt - ctx.now()) / 1000);
          if (left > LAST_CHANCE_SECONDS) {
            endsAt = ctx.now() + LAST_CHANCE_SECONDS * 1000;
            ctx.setPhase('play', LAST_CHANCE_SECONDS);
          }
        }
      }
      show(ctx);
      tellTeam(ctx, team);
    }

    /** Once a round, the captain can ask for a closer word than the best one so far. */
    function hint(ctx: GameContext, id: string) {
      const team = teamOf(id);
      if (!team || captain[team] !== id) return;
      const h = hunts[team];
      if (h.hintUsed || h.found) return;
      const best = h.guesses[0]?.place ?? 400;
      let place = Math.max(2, Math.round(Math.min(best, 400) / 2));
      while (h.guesses.some((g) => g.place === place)) place++;
      h.hintUsed = true;
      land(ctx, team, { no: h.count + HINT_COST, word: book.words[h.order[place - 1]!]!, place, by: null }, HINT_COST);
    }

    function results(ctx: GameContext) {
      const list = TEAM_IDS.map((team): RoundResult => {
        const h = hunts[team];
        const typed = h.guesses.filter((g) => g.by !== null);
        const best = h.guesses[0] ?? null;
        // A hint alone is no closeness of their own.
        const points = h.found ? foundPoints(h.count, h.first) : nearPoints(typed[0]?.place ?? null);
        teamScore[team] += points;
        return { team, word: h.secret.word, found: h.found, guesses: h.count, points, first: h.first, best, worst: typed.at(-1) ?? null };
      });
      history.push(list);
      sync(ctx);
      shownAt = ctx.now();
      ctx.setPhase('result', RESULT_SECONDS, { hideTimer: true });
      showResults(ctx);
    }

    const showResults = (ctx: GameContext) =>
      ctx.setView({ stage: 'result', round, rounds: ROUNDS, teams: teams(), results: history.at(-1)! } satisfies WarmView);

    function afterResults(ctx: GameContext) {
      if (round < ROUNDS) return nextRound(ctx);
      const { coral, teal } = teamScore;
      shownAt = ctx.now();
      ctx.setPhase('final', FINAL_SECONDS, { hideTimer: true });
      ctx.setView({ stage: 'final', teams: teams(), winner: coral === teal ? null : coral > teal ? 'coral' : 'teal', history } satisfies WarmView);
    }

    /** The view again, after a team changed (someone left, or a new captain). */
    function refresh(ctx: GameContext) {
      const phase = ctx.phase().name;
      if (phase === 'teams') showTeams(ctx);
      else if (phase === 'names') showNames(ctx);
      else if (phase === 'result') showResults(ctx);
      else if (phase !== 'final') show(ctx);
    }

    /** Once a second: a captain whose phone is off for too long hands over, and late players join a team. */
    function watch(ctx: GameContext) {
      if (ctx.players().some((p) => !teamOf(p.id))) {
        sync(ctx);
        refresh(ctx);
        tellAll(ctx);
      }
      if (ctx.phase().name === 'teams') return;
      const online = new Set(ctx.players().filter((p) => p.connected).map((p) => p.id));
      for (const t of TEAM_IDS) {
        const id = captain[t];
        if (online.has(id)) {
          awaySince.delete(id);
          continue;
        }
        const since = awaySince.get(id) ?? ctx.now();
        awaySince.set(id, since);
        const next = members[t].find((m) => online.has(m));
        if (!next || ctx.now() - since < CAPTAIN_AWAY_SECONDS * 1000) continue;
        awaySince.delete(id);
        captain[t] = next;
        refresh(ctx);
      }
    }

    return {
      start(ctx) {
        ctx.players().forEach((p, i) => members[TEAM_IDS[i % 2]!].push(p.id));
        pickSecrets(ctx);
        ctx.every(1000, () => watch(ctx));
        // No timer: the leader starts when the teams are right.
        ctx.setPhase('teams');
        showTeams(ctx);
      },

      onPhaseEnd(ctx, phase) {
        if (phase === 'ready') play(ctx);
        else if (phase === 'play' || phase === 'landing') results(ctx);
        else if (phase === 'result') afterResults(ctx);
        else if (phase === 'final') ctx.endGame();
      },

      onInput(ctx, playerId, input) {
        // Phones can send anything: only plain objects are moves.
        if (!input || typeof input !== 'object') return;
        const data = input as Record<string, unknown>;
        const phase = ctx.phase().name;
        const leader = playerId === ctx.leaderId();

        if (phase === 'teams') {
          if (leader) sortTeams(ctx, data);
        } else if (data.next === true) {
          if (!leader) return;
          if (phase === 'names') nextRound(ctx);
          else if (ctx.now() - shownAt < TAP_GUARD_MS) return;
          else if (phase === 'result') afterResults(ctx);
          else if (phase === 'final') ctx.endGame();
        } else if (phase === 'names') {
          if (typeof data.name === 'string') nameTeam(ctx, playerId, data.name);
        } else if (phase === 'play') {
          if (data.endRound === true) {
            if (leader) results(ctx);
          } else if (data.round !== round) return;
          else if (typeof data.guess === 'string') guess(ctx, playerId, data.guess.slice(0, WORD_MAX * 4));
          else if (data.hint === true) hint(ctx, playerId);
        }
      },

      onPlayerLeft(ctx, playerId) {
        for (const t of TEAM_IDS) members[t] = members[t].filter((id) => id !== playerId);
        // A whole team is gone: nobody to play against.
        if (ctx.phase().name !== 'teams' && TEAM_IDS.some((t) => members[t].length === 0)) return ctx.endGame();
        checkCaptains();
        refresh(ctx);
      },
    };
  },
};
