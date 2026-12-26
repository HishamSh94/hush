// Tap Rush: every round is a surprise reflex challenge (see CHALLENGE_INFO). Players watch the TV and tap
// their phone. The first round is always GO! (the simplest); after that the challenges come in a shuffled
// order, each kind once before any repeats.
import { TAP_GUARD_MS, type GameContext, type GamePlayer, type GameRules } from '@hush/sdk/game';
import { TONES, seatTone, type Tone } from '@hush/theme';
import { tapRushInfo } from './info.ts';
import {
  ANNOUNCE_SECONDS,
  CHALLENGES,
  COLOUR_HIT,
  COLOUR_MISS,
  COUNT_CLOSE,
  COUNT_EXACT,
  COUNT_SECONDS,
  FLASHES,
  FLASH_GRACE_MS,
  FLASH_MAX_SECONDS,
  FLASH_MIN_SECONDS,
  GO_SECONDS,
  MIN_TAP_GAP_MS,
  RACE_SECONDS,
  RESULT_SECONDS,
  signalWords,
  placePoints,
  type Challenge,
  type ResultRow,
  type TapRushPrivate,
  type TapRushView,
} from './types.ts';

/** One step of a GO / Traps round: '' = waiting (blank), a fake word, or 'GO!'. */
interface Step {
  signal: string;
  seconds: number;
}

export const tapRush: GameRules = {
  info: tapRushInfo,

  create(options) {
    // The room's language, for the result lines the server writes ("0.42 s", "3 right, 1 wrong"…).
    const ar = options.language === 'ar';
    const words = signalWords(ar);
    const total = Number(options.rounds) || 5;
    let round = 0;
    let challenge: Challenge = 'go';
    let order: Challenge[] = [];

    // GO / Traps
    let steps: Step[] = [];
    let step = 0;
    let goAt = 0;
    /** When the results appeared (a "next" right after is a ghost tap from the TAP button). */
    let resultAt = 0;
    const out = new Map<string, string>(); // id -> what they tapped on ('' = blank screen)
    const reactions = new Map<string, number>(); // id -> ms after GO

    // Your colour
    let flashes: { tone: Tone; at: number }[] = [];
    let flash = 0;
    const hits = new Map<string, Set<number>>();
    const misses = new Map<string, Set<number>>();

    // Tap race and Exactly N
    let target = 0;
    const taps = new Map<string, number>();
    const lastTap = new Map<string, number>();
    let lastRaceView = 0;

    const counter = () => ({ round, total, challenge });
    const colourOf = (p: GamePlayer): Tone => seatTone(p.seat);

    function shuffle<T>(ctx: GameContext, items: T[]): T[] {
      const list = [...items];
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(ctx.random() * (i + 1));
        [list[i], list[j]] = [list[j]!, list[i]!];
      }
      return list;
    }

    function nextChallenge(ctx: GameContext): Challenge {
      if (round === 1) {
        order = shuffle(ctx, CHALLENGES.filter((c) => c !== 'go'));
        return 'go';
      }
      if (order.length === 0) {
        order = shuffle(ctx, [...CHALLENGES]);
        // Never the same challenge twice in a row.
        if (order[0] === challenge) order.push(order.shift()!);
      }
      return order.shift()!;
    }

    function tell(ctx: GameContext, p: GamePlayer) {
      ctx.setPrivateView(p.id, {
        round,
        colour: colourOf(p),
        out: out.has(p.id),
        done: reactions.has(p.id),
      } satisfies TapRushPrivate);
    }
    const tellAll = (ctx: GameContext) => ctx.players().forEach((p) => tell(ctx, p));

    // ---------- Round flow ----------

    function announce(ctx: GameContext) {
      round++;
      challenge = nextChallenge(ctx);
      out.clear();
      reactions.clear();
      hits.clear();
      misses.clear();
      taps.clear();
      lastTap.clear();
      target = challenge === 'count' ? 5 + Math.floor(ctx.random() * 8) : 0; // 5 to 12
      tellAll(ctx);
      ctx.newRound();
      ctx.setPhase('announce', ANNOUNCE_SECONDS);
      ctx.setView({ stage: 'announce', ...counter(), ...(target ? { target } : {}) } satisfies TapRushView);
    }

    function play(ctx: GameContext) {
      if (challenge === 'go' || challenge === 'traps') {
        steps = [];
        if (challenge === 'traps') {
          const fakes = 2 + Math.floor(ctx.random() * 3); // 2 to 4 fakes
          for (let i = 0; i < fakes; i++) {
            steps.push({ signal: '', seconds: 0.6 + ctx.random() * 1.2 });
            steps.push({ signal: words.traps[Math.floor(ctx.random() * words.traps.length)]!, seconds: 0.9 + ctx.random() * 0.5 });
          }
          steps.push({ signal: '', seconds: 0.6 + ctx.random() * 1.2 });
        } else {
          steps.push({ signal: '', seconds: 2 + ctx.random() * 3 }); // a surprise 2 to 5 seconds
        }
        step = 0;
        showStep(ctx);
      } else if (challenge === 'colour') {
        flashes = makeFlashes(ctx);
        flash = 0;
        showFlash(ctx);
      } else if (challenge === 'race') {
        ctx.setPhase('race', RACE_SECONDS);
        showRace(ctx);
      } else {
        ctx.setPhase('count', COUNT_SECONDS);
        ctx.setView({ stage: 'play', ...counter(), challenge: 'count', target } satisfies TapRushView);
      }
    }

    // GO / Traps: no countdown while waiting, so nobody can time the GO.
    function showStep(ctx: GameContext) {
      const current = steps[step]!;
      ctx.setPhase('signal', current.seconds, { hideTimer: true });
      showSignal(ctx, current.signal);
    }

    function showSignal(ctx: GameContext, signal: string) {
      ctx.setView({
        stage: 'play',
        ...counter(),
        challenge: challenge as 'go' | 'traps',
        signal,
        out: ctx.players().filter((p) => out.has(p.id)).map((p) => p.name),
        tapped: ctx.players().filter((p) => reactions.has(p.id)).length,
        players: ctx.players().length,
      } satisfies TapRushView);
    }

    function startGo(ctx: GameContext) {
      goAt = ctx.now();
      ctx.setPhase('go', GO_SECONDS);
      showSignal(ctx, words.go);
    }

    /** 14 colours, no colour twice in a row, every player's colour at least twice. */
    function makeFlashes(ctx: GameContext): { tone: Tone; at: number }[] {
      const used = [...new Set(ctx.players().map(colourOf))];
      const tones: Tone[] = [...used, ...used];
      while (tones.length < FLASHES) tones.push(TONES[Math.floor(ctx.random() * TONES.length)]!);
      const list = shuffle(ctx, tones);
      for (let i = 1; i < list.length; i++) {
        if (list[i] !== list[i - 1]) continue;
        const swap = list.findIndex((t, j) => j > i && t !== list[i - 1] && list[j - 1] !== list[i] && list[j + 1] !== list[i]);
        if (swap > 0) [list[i], list[swap]] = [list[swap]!, list[i]!];
        else list[i] = TONES.find((t) => t !== list[i - 1] && t !== list[i + 1])!;
      }
      return list.map((tone) => ({ tone, at: 0 }));
    }

    function showFlash(ctx: GameContext) {
      flashes[flash]!.at = ctx.now();
      ctx.setPhase('flash', FLASH_MIN_SECONDS + ctx.random() * (FLASH_MAX_SECONDS - FLASH_MIN_SECONDS), { hideTimer: true });
      ctx.setView({ stage: 'play', ...counter(), challenge: 'colour', flash: flashes[flash]!.tone, flashNo: flash + 1 } satisfies TapRushView);
    }

    function showRace(ctx: GameContext) {
      lastRaceView = ctx.now();
      ctx.setView({
        stage: 'play',
        ...counter(),
        challenge: 'race',
        taps: ctx.players().map((p) => ({ id: p.id, name: p.name, count: taps.get(p.id) ?? 0 })),
      } satisfies TapRushView);
    }

    // ---------- Results ----------

    /** Best first; equal results share a place. `better` < 0 means a is better. */
    function ranked(items: { id: string; name: string; detail: string; points: number; key: number }[]): ResultRow[] {
      items.sort((a, b) => b.key - a.key);
      let place = 0;
      return items.map((item, i) => {
        if (i === 0 || item.key !== items[i - 1]!.key) place = i + 1;
        return { id: item.id, name: item.name, detail: item.detail, points: item.points, place };
      });
    }

    function results(ctx: GameContext) {
      const players = ctx.players();
      let rows: ResultRow[];
      if (challenge === 'go' || challenge === 'traps') {
        const fastest = players.filter((p) => reactions.has(p.id)).sort((a, b) => reactions.get(a.id)! - reactions.get(b.id)!);
        rows = ranked(
          players.map((p) => {
            const ms = reactions.get(p.id);
            if (ms !== undefined) {
              const place = fastest.indexOf(p) + 1;
              return { id: p.id, name: p.name, detail: `${(ms / 1000).toFixed(2)}${ar ? ' ث' : ' s'}`, points: placePoints(place), key: 1e6 - ms };
            }
            const word = out.get(p.id);
            const detail = ar
              ? word === undefined ? 'لم يضغط' : word ? `خرج: ضغط على ${word}` : 'خرج: ضغط مبكرًا'
              : word === undefined ? 'No tap' : word ? `Out: tapped ${word}` : 'Out: too early';
            return { id: p.id, name: p.name, detail, points: 0, key: word === undefined ? -1 : -2 };
          }),
        );
      } else if (challenge === 'colour') {
        rows = ranked(
          players.map((p) => {
            const right = hits.get(p.id)?.size ?? 0;
            const wrong = misses.get(p.id)?.size ?? 0;
            const points = Math.max(0, right * COLOUR_HIT + wrong * COLOUR_MISS);
            return { id: p.id, name: p.name, detail: ar ? `${right} صحيحة، ${wrong} خاطئة` : `${right} right, ${wrong} wrong`, points, key: points * 1000 + right };
          }),
        );
      } else if (challenge === 'race') {
        const counts = [...new Set(players.map((p) => taps.get(p.id) ?? 0))].sort((a, b) => b - a);
        rows = ranked(
          players.map((p) => {
            const n = taps.get(p.id) ?? 0;
            const points = n === 0 ? 0 : placePoints(counts.indexOf(n) + 1);
            return { id: p.id, name: p.name, detail: ar ? `${n} ضغطة` : `${n} taps`, points, key: n };
          }),
        );
      } else {
        rows = ranked(
          players.map((p) => {
            const n = taps.get(p.id) ?? 0;
            const off = Math.abs(n - target);
            const points = off === 0 ? COUNT_EXACT : off === 1 ? COUNT_CLOSE : 0;
            return { id: p.id, name: p.name, detail: ar ? `${n} ضغطة` : `${n} ${n === 1 ? 'tap' : 'taps'}`, points, key: -off };
          }),
        );
      }
      for (const row of rows) if (row.points > 0) ctx.addScore(row.id, row.points);
      ctx.setPhase('result', RESULT_SECONDS);
      resultAt = ctx.now();
      ctx.setView({ stage: 'result', ...counter(), rows, ...(target ? { target } : {}) } satisfies TapRushView);
    }

    function next(ctx: GameContext) {
      if (round >= total) ctx.endGame();
      else announce(ctx);
    }

    // ---------- Taps ----------

    function tapGoTraps(ctx: GameContext, p: GamePlayer) {
      if (out.has(p.id) || reactions.has(p.id)) return;
      const phase = ctx.phase().name;
      if (phase === 'signal') {
        out.set(p.id, steps[step]!.signal); // tapped on a blank screen or a fake word
        tell(ctx, p);
        showSignal(ctx, steps[step]!.signal);
      } else if (phase === 'go') {
        reactions.set(p.id, ctx.now() - goAt);
        tell(ctx, p);
        // Everyone still in has tapped: no need to wait.
        if (ctx.players().every((q) => out.has(q.id) || reactions.has(q.id))) results(ctx);
        else showSignal(ctx, words.go);
      }
    }

    function tapColour(ctx: GameContext, p: GamePlayer) {
      if (ctx.phase().name !== 'flash') return;
      // A tap just after the colour changed was meant for the one before (the TV and network lag a little).
      const which = flash > 0 && ctx.now() - flashes[flash]!.at < FLASH_GRACE_MS ? flash - 1 : flash;
      const right = flashes[which]!.tone === colourOf(p);
      const book = right ? hits : misses;
      if (!book.has(p.id)) book.set(p.id, new Set());
      book.get(p.id)!.add(which); // each flash counts once, right or wrong
    }

    function tapCount(ctx: GameContext, p: GamePlayer) {
      const phase = ctx.phase().name;
      if (phase !== 'race' && phase !== 'count') return;
      const now = ctx.now();
      if (now - (lastTap.get(p.id) ?? -Infinity) < MIN_TAP_GAP_MS) return;
      lastTap.set(p.id, now);
      taps.set(p.id, (taps.get(p.id) ?? 0) + 1);
      // The TV's live bars: at most 5 updates a second.
      if (phase === 'race' && now - lastRaceView >= 200) showRace(ctx);
    }

    return {
      start(ctx) {
        ctx.setPhase('intro'); // no timer: the leader starts the game
        ctx.setView({ stage: 'intro', total } satisfies TapRushView);
      },

      onPhaseEnd(ctx, phase) {
        if (phase === 'result') next(ctx);
        else if (phase === 'announce') play(ctx);
        else if (phase === 'signal') {
          step++;
          if (step < steps.length) showStep(ctx);
          else startGo(ctx);
        } else if (phase === 'flash') {
          flash++;
          if (flash < flashes.length) showFlash(ctx);
          else results(ctx);
        } else if (phase === 'go' || phase === 'race' || phase === 'count') results(ctx);
      },

      onInput(ctx, playerId, raw) {
        const input = (raw ?? {}) as { tap?: unknown; next?: unknown };
        const phase = ctx.phase().name;
        if (input.next === true) {
          const tooSoon = phase === 'result' && ctx.now() - resultAt < TAP_GUARD_MS;
          if (playerId === ctx.leaderId() && (phase === 'intro' || phase === 'result') && !tooSoon) next(ctx);
          return;
        }
        if (input.tap !== round) return;
        const p = ctx.players().find((q) => q.id === playerId);
        if (!p) return;
        if (challenge === 'go' || challenge === 'traps') tapGoTraps(ctx, p);
        else if (challenge === 'colour') tapColour(ctx, p);
        else tapCount(ctx, p);
      },

      onPlayerLeft(ctx) {
        if (ctx.players().length === 0) return;
        const phase = ctx.phase().name;
        if (phase === 'go' && ctx.players().every((q) => out.has(q.id) || reactions.has(q.id))) results(ctx);
        else if (phase === 'go') showSignal(ctx, words.go);
        else if (phase === 'signal') showSignal(ctx, steps[step]!.signal);
      },
    };
  },
};
