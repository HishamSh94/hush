// Behind the Door (مين ورا الباب؟): someone or something is behind the door. First every phone gets a secret
// clue of its own. Then the TV gives clues, from very hard to very easy; each one makes the answer worth less.
// "I know!" on the phone shows 4 answers to that player only, with 6 seconds to pick. One try per door.
// Nobody learns who was right until the door opens, so one lucky guess never ends the round for the others.
// Double door: once per game, before the first clue: right = double points, wrong or no answer = -200.
// Teams mode: one answer and one double door per team; teammates get different secret clues to share.
import { TAP_GUARD_MS, switchedOn, type GameContext, type GameRules } from '@hush/sdk/game';
import { behindTheDoorInfo } from './info.ts';
import { MYSTERY_FILES, cluesFor, type Category, type Language, type Mystery } from './mysteries.ts';
import {
  CLUE_POINTS,
  CLUE_SECONDS,
  DOUBLE_MISS,
  LAST_CLUE_SECONDS,
  PICK_SECONDS,
  REVEAL_SECONDS,
  SECRET_SECONDS,
  TEAM_IDS,
  type Dir,
  type DoorPrivate,
  type DoorView,
  type Mark,
  type ResultRow,
  type TeamId,
  type TeamInfo,
} from './types.ts';

/** One "I know!": who pressed, at which clue and when, and what they picked (done = locked in or too slow). */
interface Try {
  by: string;
  name: string;
  clue: number;
  at: number;
  choices: string[];
  done: boolean;
  guess: string | null;
}

export const behindTheDoor: GameRules = {
  info: behindTheDoorInfo,
  content: (language) =>
    MYSTERY_FILES[language].categories.flatMap((c) => c.mysteries.map((m) => ({ id: m.id, text: m.clues.join(' / '), answer: m.answer, category: c.id }))),

  create(options) {
    const language: Language = options.language === 'ar' ? 'ar' : 'en';
    const dir: Dir = language === 'ar' ? 'rtl' : 'ltr';
    const all = [...switchedOn(options, MYSTERY_FILES[language].categories, (c) => c.id)];
    const chosen = all.filter((c) => c.id === options.category);
    const categories: Category[] = options.category === 'mix' ? all : chosen.length > 0 ? chosen : [all[0]!];
    const total = Number(options.rounds) || 5;
    const hard = options.level === 'hard';
    const clueCount = hard ? 3 : 5;

    let teamsMode = options.mode === 'teams';
    const members: Record<TeamId, string[]> = { coral: [], teal: [] };
    const teamScore: Record<TeamId, number> = { coral: 0, teal: 0 };

    let stage: DoorView['stage'] = 'intro';
    let stageAt = 0;
    let round = 0;
    let category = categories[0]!;
    let mystery: Mystery = category.mysteries[0]!;
    /** How many clues the TV shows. */
    let shown = 0;
    /** Player id -> their secret clue this round. */
    const secrets = new Map<string, string>();
    /** Keys (player or team) -> their try this round. */
    const tries = new Map<string, Try>();
    const doubles = new Set<string>();
    const doubleUsed = new Set<string>();
    let stopWatching: (() => void) | null = null;

    const shuffle = <T>(ctx: GameContext, list: readonly T[]): T[] => {
      const a = [...list];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.min(i, Math.floor(ctx.random() * (i + 1)));
        [a[i], a[j]] = [a[j]!, a[i]!];
      }
      return a;
    };
    const teamOf = (id: string) => TEAM_IDS.find((t) => members[t].includes(id)) ?? null;
    /** Who answers together: the player alone, or their team. */
    const keyOf = (id: string): string => (teamsMode ? (teamOf(id) ?? id) : id);
    const keys = (ctx: GameContext): string[] => (teamsMode ? [...TEAM_IDS] : ctx.players().map((p) => p.id));
    const membersOf = (ctx: GameContext, key: string) => ctx.players().filter((p) => keyOf(p.id) === key);

    const teams = (ctx: GameContext): TeamInfo[] | null =>
      !teamsMode
        ? null
        : TEAM_IDS.map((id) => ({
            id,
            members: ctx.players().filter((p) => members[id].includes(p.id)).map((p) => ({ id: p.id, name: p.name })),
            score: teamScore[id],
          }));
    const base = (ctx: GameContext) => ({ round, total, category: category.name, dir, teams: teams(ctx) });

    // ---------- Before the game ----------

    const teamsReady = () => TEAM_IDS.every((t) => members[t].length > 0);

    function showTeams(ctx: GameContext) {
      ctx.setView({ stage: 'teams', teams: teams(ctx)!, ready: teamsReady() } satisfies DoorView);
    }

    function mixTeams(ctx: GameContext) {
      const ids = shuffle(ctx, ctx.players().map((p) => p.id));
      members.coral = ids.filter((_, i) => i % 2 === 0);
      members.teal = ids.filter((_, i) => i % 2 === 1);
    }

    function intro(ctx: GameContext) {
      stage = 'intro';
      stageAt = ctx.now();
      ctx.setPhase('intro'); // no timer: the leader starts the game
      ctx.setView({ stage: 'intro', total, clues: clueCount, teams: teams(ctx) } satisfies DoorView);
    }

    // ---------- A round ----------

    /** The next mystery: new ones first (the room remembers what it played in ctx.memory.used). */
    function pickMystery(ctx: GameContext) {
      const pool = categories.flatMap((c) => c.mysteries.map((m) => ({ c, m })));
      let used = Array.isArray(ctx.memory.used) ? (ctx.memory.used as string[]) : [];
      let fresh = pool.filter((x) => !used.includes(x.m.id));
      if (fresh.length === 0) {
        // This set is used up: start it over, but not with the one just played.
        const ids = new Set(pool.map((x) => x.m.id));
        used = used.filter((id) => !ids.has(id));
        fresh = pool.filter((x) => x.m.id !== mystery.id);
      }
      // Mix: never the same category twice in a row.
      const others = fresh.filter((x) => round === 1 || x.c !== category);
      if (others.length > 0) fresh = others;
      const pick = fresh[Math.min(fresh.length - 1, Math.floor(ctx.random() * fresh.length))]!;
      ctx.memory.used = [...used, pick.m.id];
      category = pick.c;
      mystery = pick.m;
    }

    function newRound(ctx: GameContext) {
      round++;
      pickMystery(ctx);
      shown = 0;
      tries.clear();
      doubles.clear();
      secrets.clear();
      // Different secret clues, starting again after the third; teammates get different ones first.
      const deal = shuffle(ctx, cluesFor(mystery, hard).secrets);
      for (const group of teamsMode ? keys(ctx).map((k) => membersOf(ctx, k)) : [ctx.players()]) {
        group.forEach((p, i) => secrets.set(p.id, deal[i % deal.length]!));
      }
      stage = 'secret';
      stageAt = ctx.now();
      ctx.newRound();
      ctx.setItem({ id: mystery.id, text: mystery.clues.join(' / '), answer: mystery.answer });
      ctx.setPhase('secret', SECRET_SECONDS);
      showSecret(ctx);
      tellAll(ctx);
    }

    function showSecret(ctx: GameContext) {
      ctx.setView({ stage: 'secret', ...base(ctx), doubles: [...doubles] } satisfies DoorView);
    }

    function tellAll(ctx: GameContext) {
      for (const p of ctx.players()) tell(ctx, p.id);
    }

    function tell(ctx: GameContext, id: string) {
      const key = keyOf(id);
      const mine = tries.get(key);
      const picking = !!mine && !mine.done;
      ctx.setPrivateView(id, {
        round,
        secret: secrets.get(id) ?? '',
        double: doubles.has(key) ? 'on' : doubleUsed.has(key) ? 'used' : 'can',
        state: !mine ? 'open' : mine.done ? 'in' : mine.by === id ? 'picking' : 'friend',
        choices: picking && mine.by === id ? mine.choices : null,
        guess: mine?.guess ?? null,
        by: teamsMode ? (mine?.name ?? null) : null,
      } satisfies DoorPrivate);
    }

    const tellKey = (ctx: GameContext, key: string) => {
      for (const p of membersOf(ctx, key)) tell(ctx, p.id);
    };

    function nextClue(ctx: GameContext) {
      shown++;
      if (shown === 1) {
        stage = 'clue';
        // Picking has its own 6 seconds, next to the clue timer: look for answers that came too late.
        stopWatching?.();
        stopWatching = ctx.every(200, () => checkSlow(ctx));
      }
      ctx.setPhase('clue', shown === clueCount ? LAST_CLUE_SECONDS : CLUE_SECONDS);
      showClues(ctx);
    }

    function showClues(ctx: GameContext) {
      const marks: Mark[] = [...tries].map(([key, t]) => ({ key, name: t.name, state: t.done ? 'in' : 'picking' }));
      ctx.setView({
        stage: 'clue',
        ...base(ctx),
        clues: cluesFor(mystery, hard).tv.slice(0, shown),
        of: clueCount,
        points: CLUE_POINTS[shown - 1]!,
        marks,
        doubles: [...doubles],
      } satisfies DoorView);
    }

    function checkSlow(ctx: GameContext) {
      if (stage !== 'clue') return;
      let changed = false;
      for (const [key, t] of tries) {
        if (t.done || ctx.now() - t.at < PICK_SECONDS * 1000) continue;
        t.done = true;
        changed = true;
        tellKey(ctx, key);
      }
      if (changed) afterTry(ctx);
    }

    /** Someone locked in (or was too slow): open the door when there is nobody left to wait for. */
    function afterTry(ctx: GameContext) {
      const waitingFor = keys(ctx).filter((k) => membersOf(ctx, k).some((p) => p.connected) && !tries.get(k)?.done);
      const picking = [...tries.values()].some((t) => !t.done);
      if (!picking && (waitingFor.length === 0 || ctx.phase().name === 'lastpick')) reveal(ctx);
      else showClues(ctx);
    }

    function reveal(ctx: GameContext) {
      stopWatching?.();
      stopWatching = null;
      stage = 'reveal';
      stageAt = ctx.now();
      const rows: ResultRow[] = keys(ctx).map((key) => {
        const t = tries.get(key);
        const right = t?.guess === mystery.answer;
        const double = doubles.has(key);
        const points = right ? CLUE_POINTS[t!.clue - 1]! * (double ? 2 : 1) : double ? DOUBLE_MISS : 0;
        return {
          key,
          name: t?.name ?? (teamsMode ? '' : (ctx.players().find((p) => p.id === key)?.name ?? '')),
          clue: t?.clue ?? null,
          guess: t?.guess ?? null,
          right,
          double,
          points,
        };
      });
      for (const row of rows) {
        if (row.points === 0) continue;
        if (teamsMode) {
          const team = row.key as TeamId;
          teamScore[team] = Math.max(0, teamScore[team] + row.points);
        }
        for (const p of membersOf(ctx, row.key)) ctx.addScore(p.id, row.points);
      }
      rows.sort((a, b) => b.points - a.points || Number(b.right) - Number(a.right));
      ctx.setPhase('reveal', REVEAL_SECONDS, { hideTimer: true });
      ctx.setView({
        stage: 'reveal',
        ...base(ctx),
        answer: mystery.answer,
        clues: mystery.clues,
        rows,
        last: round >= total,
      } satisfies DoorView);
      tellAll(ctx);
    }

    function next(ctx: GameContext) {
      if (round >= total) ctx.endGame();
      else newRound(ctx);
    }

    // ---------- Phones ----------

    function buzz(ctx: GameContext, playerId: string) {
      const key = keyOf(playerId);
      if (stage !== 'clue' || ctx.phase().name !== 'clue' || tries.has(key)) return;
      tries.set(key, {
        by: playerId,
        name: ctx.players().find((p) => p.id === playerId)?.name ?? '',
        clue: shown,
        at: ctx.now(),
        // The 3 wrong answers are hand-picked look-alikes (see Mystery.decoys).
        choices: shuffle(ctx, [mystery.answer, ...mystery.decoys]),
        done: false,
        guess: null,
      });
      tellKey(ctx, key);
      showClues(ctx);
    }

    function pick(ctx: GameContext, playerId: string, answer: string) {
      const key = keyOf(playerId);
      const t = tries.get(key);
      if (stage !== 'clue' || !t || t.done || t.by !== playerId || !t.choices.includes(answer)) return;
      t.done = true;
      t.guess = answer;
      tellKey(ctx, key);
      afterTry(ctx);
    }

    return {
      start(ctx) {
        if (ctx.players().length < 2) teamsMode = false;
        if (!teamsMode) return intro(ctx);
        mixTeams(ctx);
        stage = 'teams';
        ctx.setPhase('teams'); // no timer: the leader starts when the teams are right
        showTeams(ctx);
      },

      onInput(ctx, playerId, input) {
        if (!input || typeof input !== 'object') return;
        const data = input as Record<string, unknown>;

        if (stage === 'teams') {
          if (playerId !== ctx.leaderId()) return;
          if (typeof data.move === 'string') {
            const from = teamOf(data.move);
            if (!from) return;
            const to: TeamId = from === 'coral' ? 'teal' : 'coral';
            members[from] = members[from].filter((id) => id !== data.move);
            members[to].push(data.move);
            showTeams(ctx);
          } else if (data.mix === true) {
            mixTeams(ctx);
            showTeams(ctx);
          } else if (data.go === true && teamsReady()) {
            intro(ctx);
          }
          return;
        }

        if (data.next === true) {
          const settled = ctx.now() - stageAt > TAP_GUARD_MS;
          if (playerId === ctx.leaderId() && settled && (stage === 'intro' || stage === 'reveal')) next(ctx);
          return;
        }

        if (data.double === round && stage === 'secret') {
          const key = keyOf(playerId);
          if (doubleUsed.has(key)) return;
          doubleUsed.add(key);
          doubles.add(key);
          tellKey(ctx, key);
          showSecret(ctx);
          return;
        }

        if (data.buzz === round) buzz(ctx, playerId);
        else if (typeof data.pick === 'string' && data.round === round) pick(ctx, playerId, data.pick);
      },

      onPhaseEnd(ctx, phase) {
        if (phase === 'secret') nextClue(ctx);
        else if (phase === 'clue') {
          if (shown < clueCount) return nextClue(ctx);
          // The last clue is over. Someone still choosing gets the rest of their 6 seconds.
          const picking = [...tries.values()].filter((t) => !t.done);
          if (picking.length === 0) return reveal(ctx);
          const left = Math.max(...picking.map((t) => t.at + PICK_SECONDS * 1000 - ctx.now()));
          ctx.setPhase('lastpick', Math.max(0.1, left / 1000), { hideTimer: true });
        } else if (phase === 'lastpick') reveal(ctx);
        else if (phase === 'reveal') next(ctx);
      },

      onPlayerLeft(ctx, playerId) {
        const key = keyOf(playerId);
        for (const t of TEAM_IDS) members[t] = members[t].filter((id) => id !== playerId);
        if (stage === 'teams') return showTeams(ctx);
        // A team that is empty has nobody left to play against.
        if (teamsMode && !teamsReady()) return ctx.endGame();
        const t = tries.get(key);
        if (!teamsMode) {
          tries.delete(key);
          doubles.delete(key);
        } else if (t && !t.done && t.by === playerId) {
          tries.delete(key); // they left while choosing: the team may press again
          tellKey(ctx, key);
        }
        if (stage === 'clue' && ctx.players().length > 0) afterTry(ctx);
        else if (stage === 'secret') showSecret(ctx);
      },
    };
  },
};
