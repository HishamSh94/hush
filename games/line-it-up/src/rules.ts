// Line It Up: two teams, three questions, six hidden answers each ("the largest planets"). Teams take turns; the
// captain types one answer in 45 seconds. Place 1 gives 10 points, place 6 gives 60.
// The rules in words: docs/games/line-it-up-design.md
import { isOffensive, visibleLength } from '@hush/shared';
import { TAP_GUARD_MS, switchedOn, type GameContext, type GameRules } from '@hush/sdk/game';
import { lineItUpInfo } from './info.ts';
import { flagPicture } from './flags.ts';
import { mapPicture } from './maps.ts';
import { findAnswer, keyOf, knownThings } from './match.ts';
import { QUESTION_FILES, type Language, type Question } from './questions.ts';
import {
  ANSWER_MAX,
  BOARD_SECONDS,
  CAPTAIN_AWAY_SECONDS,
  COIN_SECONDS,
  EXTRA_SECONDS,
  FINAL_SECONDS,
  IDEAS_EACH,
  MIN_TEAM,
  PLACES,
  QUESTION_SECONDS,
  RESULT_SECONDS,
  ROUNDS,
  TEAM_IDS,
  TEAM_NAME_MAX,
  TURN_SECONDS,
  otherTeam,
  pointsFor,
  type AnswerProblem,
  type Idea,
  type LineView,
  type Miss,
  type NameProblem,
  type Outcome,
  type Place,
  type TeamId,
  type TeamInfo,
} from './types.ts';

type Step = Extract<LineView, { stage: 'round' }>['step'];

function shuffle<T>(ctx: GameContext, items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(ctx.random() * (i + 1)));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

const tidy = (text: string) => text.replace(/\s+/g, ' ').trim();

export const lineItUp: GameRules = {
  info: lineItUpInfo,
  content: (language) =>
    QUESTION_FILES[language].questions.map((q) => ({ id: q.id, text: q.question, answer: q.answers.map((a) => (a.clue ? `${a.text} (${a.clue})` : a.text)).join(' / '), category: q.topic })),

  create(options) {
    const language: Language = options.language === 'ar' ? 'ar' : 'en';
    const file = QUESTION_FILES[language];
    const known = knownThings(file);
    const open = switchedOn(options, file.questions, (q) => q.topic);

    const names = new Map<string, string>();
    const members: Record<TeamId, string[]> = { coral: [], teal: [] };
    const captain: Record<TeamId, string> = { coral: '', teal: '' };
    const teamName: Record<TeamId, string | null> = { coral: null, teal: null };
    const teamScore: Record<TeamId, number> = { coral: 0, teal: 0 };
    const nameProblem = new Map<string, NameProblem>();
    /** Captains who are offline: since when. */
    const awaySince = new Map<string, number>();

    let questions: Question[] = [];
    /** 1-based. */
    let round = 0;
    /** Who started round 1 (the coin). */
    let starter: TeamId = 'coral';
    let team: TeamId = 'coral';
    let turn = 0;
    let places: Place[] = [];
    let misses: Miss[] = [];
    let outcome: Outcome | null = null;
    let draft = '';
    let problem: AnswerProblem | null = null;
    let ideas: (Idea & { player: string })[] = [];
    let ideaNo = 0;
    /** When the results came up: a tap meant for the screen before is ignored. */
    let boardAt = 0;

    const question = () => questions[round - 1]!;
    const teamOf = (id: string): TeamId | null => TEAM_IDS.find((t) => members[t].includes(id)) ?? null;
    const enough = () => TEAM_IDS.every((t) => members[t].length >= MIN_TEAM);
    const teams = (): TeamInfo[] =>
      TEAM_IDS.map((id) => ({
        id,
        name: teamName[id],
        captain: captain[id],
        members: members[id].map((p) => ({ id: p, name: names.get(p) ?? '?' })),
        score: teamScore[id],
      }));

    /** Every team has a captain who is in it. */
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
      ctx.setView({ stage: 'teams', teams: teams(), ready: enough() } satisfies LineView);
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
      ctx.setView({ stage: 'names', teams: teams() } satisfies LineView);
      for (const p of ctx.players()) tell(ctx, p.id);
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

    function flipCoin(ctx: GameContext) {
      sync(ctx);
      starter = ctx.random() < 0.5 ? 'coral' : 'teal';
      ctx.setPhase('coin', COIN_SECONDS, { hideTimer: true });
      ctx.setView({ stage: 'coin', teams: teams(), starter } satisfies LineView);
    }

    // ---------- Questions ----------

    /** Three questions this room hasn't played, each about something else. */
    function pickQuestions(ctx: GameContext) {
      let used = Array.isArray(ctx.memory.used) ? (ctx.memory.used as string[]) : [];
      let fresh = open.filter((q) => !used.includes(q.id));
      if (fresh.length < ROUNDS) {
        used = [];
        fresh = [...open];
      }
      const deck = shuffle(ctx, fresh);
      while (questions.length < ROUNDS) {
        const at = deck.findIndex((q) => !questions.some((x) => x.topic === q.topic));
        questions.push(deck.splice(Math.max(0, at), 1)[0]!);
      }
      ctx.memory.used = used;
    }

    // ---------- A round ----------

    function show(ctx: GameContext) {
      const step = ctx.phase().name as Step;
      const q = question();
      ctx.setView({
        stage: 'round',
        step,
        round,
        rounds: ROUNDS,
        question: q.question,
        year: q.year ?? null,
        places,
        misses,
        turn,
        team,
        teams: teams(),
        outcome,
      } satisfies LineView);
      for (const p of ctx.players()) tell(ctx, p.id);
    }

    /** The whole playing team sees the ideas, never the other team (owner, 2026-12-26); only the captain sees what was wrong with an answer. */
    function tell(ctx: GameContext, id: string) {
      const isCaptain = captain[team] === id;
      ctx.setPrivateView(id, {
        turn,
        ideas: teamOf(id) === team ? ideas.map(({ id, from, text }) => ({ id, from, text })) : [],
        problem: isCaptain ? problem : null,
        nameProblem: nameProblem.get(id) ?? null,
      });
    }

    function nextRound(ctx: GameContext) {
      round++;
      sync(ctx);
      ctx.memory.used = [...(ctx.memory.used as string[]), question().id];
      places = question().answers.map(({ flag, map, clue }, i) => ({ place: i + 1, text: null, by: null, ...(flag ? { picture: flagPicture(flag)! } : map ? { picture: mapPicture(map)! } : {}), ...(clue ? { clue } : {}) }));
      misses = [];
      outcome = null;
      if (round === 1) team = starter;
      else if (round === 2) team = otherTeam(starter);
      else if (teamScore.coral !== teamScore.teal) team = teamScore.coral < teamScore.teal ? 'coral' : 'teal';
      else team = starter;
      newTurn();
      ctx.newRound();
      ctx.setItem({ id: question().id, text: question().question, answer: question().answers.map((a) => a.text).join(' / ') });
      ctx.setPhase('question', QUESTION_SECONDS, { hideTimer: true });
      show(ctx);
    }

    function newTurn() {
      turn++;
      draft = '';
      problem = null;
      ideas = [];
    }

    function startTurn(ctx: GameContext) {
      sync(ctx);
      outcome = null;
      ctx.setPhase('turn', TURN_SECONDS);
      show(ctx);
    }

    /** What was typed, checked. A string means: not counted, type another one. */
    function check(typed: string): AnswerProblem | Outcome {
      const text = tidy(typed);
      if (visibleLength(text) > ANSWER_MAX) return 'TOO_LONG';
      if (isOffensive(text)) return 'NOT_ALLOWED';
      const { answers, near = [] } = question();
      const at = findAnswer(text, [...answers, ...near], known);
      if (at >= 0 && at < PLACES) {
        if (places[at]!.text !== null) return 'OPEN';
        return { kind: 'right', team, text: answers[at]!.text, place: at + 1 };
      }
      const name = at >= 0 ? near[at - PLACES]!.text : text;
      if (misses.some((m) => keyOf(m.text) === keyOf(name))) return 'TRIED';
      return at >= 0 ? { kind: 'near', team, text: name, place: at + 1 } : { kind: 'wrong', team, text: name };
    }

    function answer(ctx: GameContext, typed: string) {
      if (!tidy(typed)) return;
      const result = check(typed);
      if (typeof result === 'string') {
        problem = result;
        draft = '';
        return tell(ctx, captain[team]);
      }
      finishTurn(ctx, result);
    }

    function finishTurn(ctx: GameContext, result: Outcome) {
      outcome = result;
      if (result.kind === 'right') {
        places = places.map((p) => (p.place === result.place ? { ...p, text: result.text, by: team } : p));
        teamScore[team] += pointsFor(result.place);
        sync(ctx);
      } else if (result.kind !== 'none') {
        misses = [...misses, { text: result.text, near: result.kind === 'near' ? result.place : null }];
      }
      ideas = [];
      problem = null;
      ctx.setPhase('result', RESULT_SECONDS, { hideTimer: true });
      show(ctx);
    }

    /** Time is up. Still typing: a few seconds more, once. Then what is in the box counts. */
    function timeUp(ctx: GameContext, phase: string) {
      if (phase === 'turn' && tidy(draft)) {
        ctx.setPhase('extra', EXTRA_SECONDS);
        return show(ctx);
      }
      const result = tidy(draft) ? check(draft) : 'NOT_ALLOWED';
      finishTurn(ctx, typeof result === 'string' ? { kind: 'none', team } : result);
    }

    function board(ctx: GameContext) {
      places = places.map((p, i) => (p.text === null ? { ...p, text: question().answers[i]!.text } : p));
      outcome = null;
      ideas = [];
      problem = null;
      boardAt = ctx.now();
      ctx.setPhase('board', BOARD_SECONDS, { hideTimer: true });
      show(ctx);
    }

    function afterResult(ctx: GameContext) {
      if (places.every((p) => p.text !== null)) return board(ctx);
      team = otherTeam(team);
      newTurn();
      startTurn(ctx);
    }

    function afterBoard(ctx: GameContext) {
      if (round < ROUNDS) return nextRound(ctx);
      const { coral, teal } = teamScore;
      boardAt = ctx.now();
      ctx.setPhase('final', FINAL_SECONDS, { hideTimer: true });
      ctx.setView({ stage: 'final', teams: teams(), winner: coral === teal ? null : coral > teal ? 'coral' : 'teal' } satisfies LineView);
    }

    /** The view again, after a team changed (someone left, or a new captain). */
    function refresh(ctx: GameContext) {
      const phase = ctx.phase().name;
      if (phase === 'teams') showTeams(ctx);
      else if (phase === 'names') showNames(ctx);
      else if (phase === 'coin') ctx.setView({ stage: 'coin', teams: teams(), starter } satisfies LineView);
      else if (phase !== 'final') show(ctx);
    }

    /** Once a second: a captain whose phone is off for too long hands over. */
    function watchCaptains(ctx: GameContext) {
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
        pickQuestions(ctx);
        ctx.every(1000, () => watchCaptains(ctx));
        // No timer: the leader starts when the teams are right.
        ctx.setPhase('teams');
        showTeams(ctx);
      },

      onPhaseEnd(ctx, phase) {
        if (phase === 'coin') nextRound(ctx);
        else if (phase === 'question') startTurn(ctx);
        else if (phase === 'turn' || phase === 'extra') timeUp(ctx, phase);
        else if (phase === 'result') afterResult(ctx);
        else if (phase === 'board') afterBoard(ctx);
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
          if (phase === 'names') flipCoin(ctx);
          else if (ctx.now() - boardAt < TAP_GUARD_MS) return;
          else if (phase === 'board') afterBoard(ctx);
          else if (phase === 'final') ctx.endGame();
        } else if (data.reveal === true) {
          if (leader && ['question', 'turn', 'extra', 'result'].includes(phase)) board(ctx);
        } else if (phase === 'names') {
          if (typeof data.name === 'string') nameTeam(ctx, playerId, data.name);
        } else if ((phase === 'turn' || phase === 'extra') && data.turn === turn) {
          const isCaptain = playerId === captain[team];
          if (isCaptain && typeof data.idea !== 'string') {
            if (typeof data.answer === 'string') answer(ctx, data.answer);
            else if (typeof data.draft === 'string') draft = data.draft.slice(0, ANSWER_MAX * 4);
          } else if (typeof data.idea === 'string' && teamOf(playerId) === team) {
            // The captain can suggest too: what was in the box is an idea now, not the answer.
            if (isCaptain) {
              draft = '';
              problem = null;
              tell(ctx, playerId);
            }
            const text = tidy(data.idea);
            if (!text || visibleLength(text) > ANSWER_MAX || isOffensive(text)) return;
            if (ideas.some((i) => keyOf(i.text) === keyOf(text))) return;
            if (ideas.filter((i) => i.player === playerId).length >= IDEAS_EACH) return;
            ideas = [{ id: ++ideaNo, player: playerId, from: names.get(playerId) ?? '', text }, ...ideas];
            for (const p of ctx.players()) tell(ctx, p.id);
          }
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
