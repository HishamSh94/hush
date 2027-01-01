// Letter Grab: a board of 20 letters, two teams (or everyone for themselves: then each player is a "team" of one). Someone picks a letter, a question appears, and the answer starts
// with that letter. Everyone types at once; the first right answer grabs the letter for their team.
// The rules in words: docs/games/letter-grab-design.md
import { visibleLength } from '@hush/shared';
import { TAP_GUARD_MS, type GameContext, type GameRules } from '@hush/sdk/game';
import { seatTone } from '@hush/theme';
import { letterGrabInfo } from './info.ts';
import { biggestGroup, hintFor } from './letters.ts';
import { QUESTION_FILES, check, knownThings, type Language, type Question } from './questions.ts';
import {
  ANSWER_MAX,
  ASK_SECONDS,
  CHANCES,
  COIN_SECONDS,
  FINAL_SECONDS,
  GOLDEN,
  GOLD_POINTS,
  GROUP_POINTS,
  HINT_SECONDS,
  LETTERS,
  LETTER_POINTS,
  LOCK_SECONDS,
  MIN_SOLO,
  MIN_TEAM,
  PICK_SECONDS,
  RESULT_SECONDS,
  TEAM_IDS,
  otherTeam,
  type Cell,
  type GrabPrivate,
  type GrabView,
  type Outcome,
  type TeamInfo,
} from './types.ts';

type Play = Extract<GrabView, { stage: 'play' }>;

function shuffle<T>(ctx: GameContext, items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(ctx.random() * (i + 1)));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

export const letterGrab: GameRules = {
  info: letterGrabInfo,
  content: (language) => QUESTION_FILES[language].questions.map((q) => ({ id: q.id, text: `${q.letter}: ${q.question}`, answer: q.answer, level: q.level })),

  create(options) {
    const language: Language = options.language === 'ar' ? 'ar' : 'en';
    const file = QUESTION_FILES[language];
    const known = knownThings(file);
    const questions = file.questions.filter((q) => (options.level !== 'medium' && options.level !== 'hard') || q.level === options.level);

    const names = new Map<string, string>();
    const solo = options.mode === 'solo';
    /** Who plays against whom: the two teams, or every player. */
    let sides: string[] = solo ? [] : [...TEAM_IDS];
    const members: Record<string, string[]> = { coral: [], teal: [] };
    /** How often each player picked a letter: the one with the fewest is next. */
    const picks = new Map<string, number>();
    let cells: Cell[] = [];
    /** Questions nobody knew, for each place on the board. */
    const missed = new Map<number, number>();
    let starter = 'coral';
    let team = 'coral';
    let picker = '';
    let turn = 0;
    let at: number | null = null;
    let question: Question | null = null;
    let askedAt = 0;
    let hint: string[] | null = null;
    let tried: Play['tried'] = [];
    let triedNo = 0;
    let outcome: Outcome | null = null;
    /** This question's tries: how the last one went, and until when the phone waits. */
    const tries = new Map<string, { count: number; verdict: GrabPrivate['verdict']; until: number }>();
    let finalAt = 0;

    const teamOf = (id: string): string | null => sides.find((t) => members[t]!.includes(id)) ?? null;
    const enough = () => (solo ? sides.length >= MIN_SOLO : sides.every((t) => members[t]!.length >= MIN_TEAM));
    const nextSide = () => sides[(sides.indexOf(team) + 1) % sides.length]!;
    const open = () => cells.flatMap((c, i) => (c.state === 'open' ? [i] : []));
    const scoreOf = (t: string) =>
      cells.reduce((sum, c) => sum + (c.state === t ? (c.gold ? GOLD_POINTS : LETTER_POINTS) : 0), 0) + biggestGroup(cells, t) * GROUP_POINTS;
    const teams = (): TeamInfo[] =>
      sides.map((id, i) => ({ id, tone: seatTone(i + 1), members: members[id]!.map((p) => ({ id: p, name: names.get(p) ?? '?' })), score: scoreOf(id), group: biggestGroup(cells, id) }));

    function join(id: string) {
      if (solo) {
        sides.push(id);
        members[id] = [id];
      } else members[members.coral!.length <= members.teal!.length ? 'coral' : 'teal']!.push(id);
    }

    /** Names, a place for anyone who joined late, and everyone's score equal to their team's. */
    function sync(ctx: GameContext) {
      for (const p of ctx.players()) {
        names.set(p.id, p.name);
        if (!teamOf(p.id)) join(p.id);
        const missing = scoreOf(teamOf(p.id)!) - ctx.score(p.id);
        if (missing) ctx.addScore(p.id, missing);
      }
    }

    // ---------- Teams ----------

    function showTeams(ctx: GameContext) {
      sync(ctx);
      ctx.setView({ stage: 'teams', solo, teams: teams(), ready: enough() } satisfies GrabView);
    }

    function sortTeams(ctx: GameContext, data: Record<string, unknown>) {
      if (solo) {
        if (data.go === true && enough()) begin(ctx);
        return;
      }
      if (typeof data.move === 'string') {
        const from = teamOf(data.move);
        if (!from) return;
        members[from] = members[from]!.filter((id) => id !== data.move);
        members[otherTeam(from)]!.push(data.move);
      } else if (data.mix === true) {
        const ids = shuffle(ctx, ctx.players().map((p) => p.id));
        TEAM_IDS.forEach((t, k) => (members[t] = ids.filter((_, i) => i % 2 === k)));
      } else {
        if (data.go === true && enough()) begin(ctx);
        return;
      }
      showTeams(ctx);
    }

    function begin(ctx: GameContext) {
      const letters = shuffle(ctx, [...new Set(questions.map((q) => q.letter))]).slice(0, LETTERS);
      cells = letters.map((letter) => ({ letter, state: 'open', gold: false }));
      starter = team = sides[Math.min(sides.length - 1, Math.floor(ctx.random() * sides.length))]!;
      ctx.setPhase('coin', COIN_SECONDS, { hideTimer: true });
      ctx.setView({ stage: 'coin', solo, teams: teams(), starter } satisfies GrabView);
    }

    // ---------- A letter ----------

    function show(ctx: GameContext) {
      ctx.setView({
        stage: 'play',
        solo,
        step: ctx.phase().name as Play['step'],
        turn,
        cells,
        teams: teams(),
        team,
        picker: { id: picker, name: names.get(picker) ?? '' },
        at,
        question: question?.question ?? null,
        hint,
        tried,
        outcome,
      } satisfies GrabView);
    }

    function tell(ctx: GameContext, id: string) {
      const mine = tries.get(id);
      ctx.setPrivateView(id, { turn, tries: mine?.count ?? 0, verdict: mine?.verdict ?? null } satisfies GrabPrivate);
    }

    /** The teammate who picked the least, with a phone that is on if possible. */
    function choosePicker(ctx: GameContext) {
      const online = new Set(ctx.players().filter((p) => p.connected).map((p) => p.id));
      const order = [...(members[team] ?? [])].sort(
        (a, b) => Number(online.has(b)) - Number(online.has(a)) || (picks.get(a) ?? 0) - (picks.get(b) ?? 0),
      );
      picker = order[0] ?? '';
    }

    function startPick(ctx: GameContext) {
      if (!open().length) return finish(ctx);
      sync(ctx);
      turn++;
      at = null;
      question = null;
      hint = null;
      tried = [];
      outcome = null;
      tries.clear();
      choosePicker(ctx);
      ctx.setPhase('pick', PICK_SECONDS);
      show(ctx);
      for (const p of ctx.players()) tell(ctx, p.id);
    }

    /** A question for this letter that the room hasn't had (when all were used: any, but not one from this game). */
    function nextQuestion(ctx: GameContext, letter: string): Question {
      let used = Array.isArray(ctx.memory.used) ? (ctx.memory.used as string[]) : [];
      const all = questions.filter((q) => q.letter === letter);
      let fresh = all.filter((q) => !used.includes(q.id));
      if (!fresh.length) {
        const last = [...used].reverse().find((id) => all.some((q) => q.id === id));
        used = used.filter((id) => !all.some((q) => q.id === id) || id === last);
        fresh = all.filter((q) => !used.includes(q.id));
      }
      const q = fresh[Math.min(fresh.length - 1, Math.floor(ctx.random() * fresh.length))]!;
      ctx.memory.used = [...used, q.id];
      return q;
    }

    function ask(ctx: GameContext, place: number) {
      picks.set(picker, (picks.get(picker) ?? 0) + 1);
      at = place;
      question = nextQuestion(ctx, cells[place]!.letter);
      askedAt = ctx.now();
      ctx.newRound();
      ctx.setItem({ id: question.id, text: question.question, answer: question.answer });
      ctx.setPhase('ask', ASK_SECONDS);
      show(ctx);
    }

    function answer(ctx: GameContext, id: string, typed: string) {
      const by = teamOf(id);
      const text = typed.replace(/\s+/g, ' ').trim();
      if (!by || !question || !text || visibleLength(text) > ANSWER_MAX) return;
      const mine = tries.get(id);
      if (mine && ctx.now() < mine.until) return;
      const verdict = check(text, question, known);
      if (verdict === 'RIGHT') return grab(ctx, id, by);
      // The right thing under another name: no waiting.
      tries.set(id, { count: (mine?.count ?? 0) + 1, verdict, until: verdict === 'WRONG' ? ctx.now() + LOCK_SECONDS * 1000 : 0 });
      tell(ctx, id);
      if (verdict !== 'WRONG') return;
      tried = [...tried, { id: ++triedNo, name: names.get(id) ?? '', team: by }].slice(-4);
      show(ctx);
    }

    function grab(ctx: GameContext, id: string, by: string) {
      const before = scoreOf(by);
      cells = cells.map((c, i) => (i === at ? { ...c, state: by } : c));
      showResult(ctx, { team: by, by: names.get(id) ?? '', answer: question!.answer, points: scoreOf(by) - before, closed: false });
      team = by;
    }

    function nobody(ctx: GameContext) {
      const times = (missed.get(at!) ?? 0) + 1;
      missed.set(at!, times);
      const closed = times >= CHANCES;
      if (closed) cells = cells.map((c, i) => (i === at ? { ...c, state: 'closed' } : c));
      showResult(ctx, { team: null, by: '', answer: question!.answer, points: 0, closed });
      team = nextSide();
    }

    function showResult(ctx: GameContext, result: Outcome) {
      outcome = result;
      sync(ctx);
      ctx.setPhase('result', RESULT_SECONDS, { hideTimer: true });
      show(ctx);
      // The last letters turn golden with the next pick.
      const left = open();
      if (left.length <= GOLDEN) cells = cells.map((c) => (c.state === 'open' ? { ...c, gold: true } : c));
    }

    function finish(ctx: GameContext) {
      sync(ctx);
      const best = Math.max(...sides.map(scoreOf));
      const winners = sides.filter((s) => scoreOf(s) === best);
      finalAt = ctx.now();
      ctx.setPhase('final', FINAL_SECONDS, { hideTimer: true });
      ctx.setView({ stage: 'final', solo, cells, teams: teams(), winner: winners.length === 1 ? winners[0]! : null } satisfies GrabView);
    }

    return {
      start(ctx) {
        if (!solo) ctx.players().forEach((p, i) => members[TEAM_IDS[i % 2]!]!.push(p.id));
        ctx.every(250, () => {
          if (ctx.phase().name !== 'ask' || hint || ctx.now() - askedAt < HINT_SECONDS * 1000) return;
          hint = hintFor(question!.answer);
          show(ctx);
        });
        // No timer: the leader starts when the teams are right.
        ctx.setPhase('teams');
        showTeams(ctx);
      },

      onPhaseEnd(ctx, phase) {
        if (phase === 'coin' || phase === 'result') startPick(ctx);
        else if (phase === 'pick') {
          const left = open();
          ask(ctx, left[Math.min(left.length - 1, Math.floor(ctx.random() * left.length))]!);
        } else if (phase === 'ask') nobody(ctx);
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
        } else if (phase === 'final') {
          if (leader && data.next === true && ctx.now() - finalAt >= TAP_GUARD_MS) ctx.endGame();
        } else if (data.turn !== turn) return;
        else if (phase === 'pick') {
          if (playerId === picker && typeof data.letter === 'number' && cells[data.letter]?.state === 'open') ask(ctx, data.letter);
        } else if (phase === 'ask' && typeof data.answer === 'string') answer(ctx, playerId, data.answer);
      },

      onPlayerLeft(ctx, playerId) {
        if (solo) {
          // Their letters close, and the next player picks.
          const after = team === playerId ? nextSide() : team;
          sides = sides.filter((id) => id !== playerId);
          team = after;
          if (starter === playerId) starter = team;
          cells = cells.map((c) => (c.state === playerId ? { ...c, state: 'closed' } : c));
        } else for (const t of sides) members[t] = members[t]!.filter((id) => id !== playerId);
        const phase = ctx.phase().name;
        if (phase === 'teams') return showTeams(ctx);
        // A whole team is gone: nobody to play against.
        if (solo ? sides.length < MIN_SOLO : sides.some((t) => members[t]!.length === 0)) return ctx.endGame();
        if (phase === 'coin') return ctx.setView({ stage: 'coin', solo, teams: teams(), starter } satisfies GrabView);
        if (phase === 'final') return;
        if (phase === 'pick' && playerId === picker) choosePicker(ctx);
        show(ctx);
      },
    };
  },
};
