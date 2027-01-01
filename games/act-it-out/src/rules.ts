// Act It Out: the actor picks an easy round (90 seconds, 1 point a title) or a hard one (60 seconds, 2 points), then
// acts as many titles (movies, series, songs) as they can without a sound; the others shout guesses.
// Two teams: the actor's team guesses, the other team sees the secret. Everyone guesses: the actor taps who guessed
// it, and both get the points. Skipping is free. Titles don't repeat in a room until the whole list has been played.
import { switchedOn, type GameContext, type GameRules } from '@hush/sdk/game';
import { actItOutInfo } from './info.ts';
import { TITLE_FILES, type Language, type TitleEntry } from './titles.ts';
import {
  MIN_FOR_TEAMS,
  MIN_TEAM,
  POINTS,
  READY_SECONDS,
  RECAP_SECONDS,
  SECONDS,
  TEAM_IDS,
  TWISTS,
  type ActPrivate,
  type ActView,
  type Dir,
  type Level,
  type Person,
  type TeamId,
  type TeamInfo,
  type Title,
  type TitleResult,
  type Twist,
} from './types.ts';

const asTitle = (e: TitleEntry): Title => ({ text: e.text, kind: e.kind, points: POINTS[e.level] });

function shuffle<T>(ctx: GameContext, items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(ctx.random() * (i + 1)));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

export const actItOut: GameRules = {
  info: actItOutInfo,
  content: (language) => TITLE_FILES[language].titles.map((e) => ({ id: e.id, text: e.text, category: e.kind, level: e.level })),

  create(options) {
    const language: Language = options.language === 'ar' ? 'ar' : 'en';
    const dir: Dir = language === 'ar' ? 'rtl' : 'ltr';
    const all = switchedOn(options, TITLE_FILES[language].titles, (e) => e.kind);
    const rounds = Number(options.rounds) || 1;
    const twists = options.twist === 'on';

    let teamsMode = options.mode !== 'all';
    const members: Record<TeamId, string[]> = { coral: [], teal: [] };
    const teamScore: Record<TeamId, number> = { coral: 0, teal: 0 };
    /** Everyone, in the order they act. */
    let order: string[] = [];
    const names = new Map<string, string>();

    let total = 0;
    /** 0-based turn index. */
    let turn = -1;
    let actorId = '';
    let twist: Twist | null = null;
    let twistDeck: Twist[] = [];
    const decks: Record<Level, TitleEntry[]> = { easy: [], hard: [] };
    let level: Level = 'easy';
    /** The secret being acted. */
    let title: TitleEntry | null = null;
    let cardNo = 0;
    let played: { entry: TitleEntry; result: TitleResult; by: string | null }[] = [];
    let last: { name: string; points: number } | null = null;

    const person = (id: string): Person => ({ id, name: names.get(id) ?? '?' });
    const teamOf = (id: string): TeamId | null => TEAM_IDS.find((t) => members[t].includes(id)) ?? null;
    const playing = (): TeamId | null => (teamsMode ? TEAM_IDS[turn % 2]! : null);
    const teams = (): TeamInfo[] | null =>
      teamsMode ? TEAM_IDS.map((id) => ({ id, members: members[id].map(person), score: teamScore[id] })) : null;

    /** Names, and a place for anyone who joined late. */
    function sync(ctx: GameContext) {
      for (const p of ctx.players()) {
        names.set(p.id, p.name);
        if (!order.includes(p.id)) order.push(p.id);
        if (!teamOf(p.id)) members[members.coral.length <= members.teal.length ? 'coral' : 'teal'].push(p.id);
      }
    }

    // ---------- Titles ----------

    const usedIds = (ctx: GameContext): string[] => (Array.isArray(ctx.memory.used) ? (ctx.memory.used as string[]) : []);

    /** The next title of a level: ones this room hasn't acted yet come first. */
    function draw(ctx: GameContext, level: Level): TitleEntry {
      if (decks[level].length === 0) {
        const list = all.filter((e) => e.level === level);
        const used = usedIds(ctx);
        let fresh = list.filter((e) => !used.includes(e.id));
        if (fresh.length === 0) {
          const ids = new Set(list.map((e) => e.id));
          ctx.memory.used = used.filter((id) => !ids.has(id));
          fresh = list;
        }
        decks[level] = shuffle(ctx, fresh);
      }
      return decks[level].shift()!;
    }

    // ---------- Teams (the leader) ----------

    const enough = () => TEAM_IDS.every((t) => members[t].length >= MIN_TEAM);

    function showTeams(ctx: GameContext) {
      sync(ctx);
      ctx.setView({ stage: 'teams', teams: teams()!, ready: enough() } satisfies ActView);
    }

    function mix(ctx: GameContext) {
      const ids = shuffle(ctx, ctx.players().map((p) => p.id));
      members.coral = ids.filter((_, i) => i % 2 === 0);
      members.teal = ids.filter((_, i) => i % 2 === 1);
    }

    function intro(ctx: GameContext) {
      total = rounds * (teamsMode ? 2 * Math.max(members.coral.length, members.teal.length) : order.length);
      ctx.setPhase('intro'); // no timer: the leader starts the game
      ctx.setView({ stage: 'intro', teams: teams(), rounds, twists } satisfies ActView);
    }

    // ---------- A turn ----------

    const info = () => ({ turn: turn + 1, total, actor: person(actorId), team: playing(), teams: teams(), twist });

    function pickActor(ctx: GameContext) {
      const list = teamsMode ? members[playing()!] : order;
      actorId = list[(teamsMode ? Math.floor(turn / 2) : turn) % list.length]!;
      for (const p of ctx.players()) ctx.setPrivateView(p.id, null);
      ctx.setPhase('ready', READY_SECONDS, { hideTimer: true });
      ctx.setView({ stage: 'ready', ...info() } satisfies ActView);
    }

    function nextTurn(ctx: GameContext) {
      turn++;
      sync(ctx);
      played = [];
      last = null;
      if (twists) {
        if (twistDeck.length === 0) twistDeck = shuffle(ctx, TWISTS);
        twist = twistDeck.shift()!;
      }
      pickActor(ctx);
    }

    function nextTitle(ctx: GameContext) {
      title = draw(ctx, level);
      ctx.setItem({ id: title.id, text: title.text });
      ctx.memory.used = [...usedIds(ctx), title.id];
      cardNo++;
      show(ctx);
    }

    function show(ctx: GameContext) {
      for (const p of ctx.players()) tell(ctx, p.id);
      const count = (result: TitleResult) => played.filter((x) => x.result === result).length;
      ctx.setView({
        stage: 'turn',
        ...info(),
        level,
        acting: { kind: title!.kind, words: title!.text.split(/\s+/).length },
        got: count('got'),
        skipped: count('skip'),
        last,
      } satisfies ActView);
    }

    function tell(ctx: GameContext, id: string) {
      let view: ActPrivate;
      if (id === actorId) {
        view = {
          turn: turn + 1,
          role: 'actor',
          card: cardNo,
          dir,
          title: asTitle(title!),
          guessers: teamsMode ? null : ctx.players().filter((p) => p.id !== actorId).map((p) => ({ id: p.id, name: p.name })),
        };
      } else if (teamsMode && teamOf(id) !== playing()) {
        view = { turn: turn + 1, role: 'watch', dir, title: asTitle(title!) };
      } else {
        view = { turn: turn + 1, role: 'guess' };
      }
      ctx.setPrivateView(id, view);
    }

    function startTurn(ctx: GameContext, picked: Level) {
      sync(ctx);
      level = picked;
      ctx.newRound();
      ctx.setPhase('turn', SECONDS[level]);
      nextTitle(ctx);
    }

    /** The secret being acted is done, and the next one comes at once: the clock is running. */
    function finish(ctx: GameContext, result: TitleResult, by: string | null = null) {
      played.push({ entry: title!, result, by });
      nextTitle(ctx);
    }

    function recap(ctx: GameContext) {
      if (title) played.push({ entry: title, result: 'open', by: null });
      title = null;
      for (const p of ctx.players()) ctx.setPrivateView(p.id, null);
      ctx.setPhase('recap', RECAP_SECONDS);
      ctx.setView({
        stage: 'recap',
        ...info(),
        dir,
        titles: played.map((x) => ({ ...asTitle(x.entry), result: x.result, by: x.by })),
        gained: played.reduce((sum, x) => sum + (x.result === 'got' ? asTitle(x.entry).points : 0), 0),
      } satisfies ActView);
    }

    function advance(ctx: GameContext, phase: string) {
      if (phase === 'intro') nextTurn(ctx);
      else if (phase === 'ready') startTurn(ctx, 'easy'); // they didn't pick
      else if (phase === 'turn') recap(ctx);
      else if (phase === 'recap') {
        if (turn + 1 >= total) ctx.endGame();
        else nextTurn(ctx);
      }
    }

    function sortTeams(ctx: GameContext, data: Record<string, unknown>) {
      if (typeof data.move === 'string') {
        const from = teamOf(data.move);
        if (!from) return;
        members[from] = members[from].filter((id) => id !== data.move);
        members[from === 'coral' ? 'teal' : 'coral'].push(data.move);
      } else if (data.mix === true) {
        mix(ctx);
      } else {
        if (data.go === true && enough()) intro(ctx);
        return;
      }
      // Inside a team, everyone acts in the order they joined the room.
      for (const t of TEAM_IDS) members[t].sort((a, b) => order.indexOf(a) - order.indexOf(b));
      showTeams(ctx);
    }

    function actorTap(ctx: GameContext, data: Record<string, unknown>) {
      if (data.got === cardNo) {
        const { points } = asTitle(title!);
        if (teamsMode) {
          const team = playing()!;
          teamScore[team] += points;
          for (const id of members[team]) ctx.addScore(id, points);
          last = { name: '', points };
          finish(ctx, 'got');
          return;
        }
        const guesser = ctx.players().find((p) => p.id === data.by && p.id !== actorId);
        if (!guesser) return;
        ctx.addScore(guesser.id, points);
        ctx.addScore(actorId, points);
        last = { name: guesser.name, points };
        finish(ctx, 'got', guesser.name);
      } else if (data.skip === cardNo) finish(ctx, 'skip');
    }

    return {
      start(ctx) {
        order = ctx.players().map((p) => p.id);
        order.forEach((id, i) => members[TEAM_IDS[i % 2]!].push(id));
        sync(ctx);
        if (order.length < MIN_FOR_TEAMS) teamsMode = false;
        if (!teamsMode) return intro(ctx);
        // No timer: the leader starts when the teams are right.
        ctx.setPhase('teams');
        showTeams(ctx);
      },

      onPhaseEnd(ctx, phase) {
        // The actor's phone is off: nobody waits for a whole silent turn.
        if (phase === 'ready' && !ctx.players().find((p) => p.id === actorId)?.connected) advance(ctx, 'recap');
        else advance(ctx, phase);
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
          if (leader && (phase === 'intro' || phase === 'recap')) advance(ctx, phase);
        } else if (data.start === 'easy' || data.start === 'hard') {
          if (phase === 'ready' && playerId === actorId) startTurn(ctx, data.start);
        } else if (phase === 'turn' && playerId === actorId) {
          actorTap(ctx, data);
        }
      },

      onPlayerLeft(ctx, playerId) {
        const phase = ctx.phase().name;
        order = order.filter((id) => id !== playerId);
        for (const t of TEAM_IDS) members[t] = members[t].filter((id) => id !== playerId);
        if (phase === 'teams') return showTeams(ctx);
        // Nobody left to act or to guess: the game can't go on.
        if (teamsMode ? TEAM_IDS.some((t) => members[t].length === 0) : order.length < 2) return ctx.endGame();
        if (playerId === actorId) {
          if (phase === 'turn') recap(ctx);
          else if (phase === 'ready') pickActor(ctx);
        } else if (phase === 'turn') show(ctx);
        else if (phase === 'ready') ctx.setView({ stage: 'ready', ...info() } satisfies ActView);
      },
    };
  },
};
