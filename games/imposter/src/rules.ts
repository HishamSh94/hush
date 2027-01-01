// Who is the Imposter? (برا السالفة): everyone gets the same secret word on their phone, except the
// Imposter: with "No word" they get only the category (and know they are the Imposter); with "A similar
// word" they get a close word (and don't know). Players type one hint each, in turn (twice round with 5 or
// fewer players), then everyone votes. Caught with "No word": the Imposter can still steal points by
// picking the word from 4 choices.
import { TAP_GUARD_MS, switchedOn, type GameContext, type GameRules } from '@hush/sdk/game';
import { answerKey, isOffensive, normalizePlayerName, visibleLength } from '@hush/shared';
import { imposterInfo } from './info.ts';
import {
  GUESS_SECONDS,
  HINT_MAX,
  HINT_SECONDS,
  POINTS,
  REVEAL_SECONDS,
  VOTE_SECONDS,
  WORD_SECONDS,
  type Dir,
  type Hint,
  type HintProblem,
  type ImposterMode,
  type ImposterPrivate,
  type ImposterView,
  type VoteRow,
} from './types.ts';
import { WORD_FILES, type Category, type Language, type Pair } from './words.ts';

/** Checks a typed hint. `secret`: the word on this player's phone (a hint can't give it away). */
export function checkHint(raw: string, secret: string | null): { ok: true; text: string } | { ok: false; problem: HintProblem } {
  const text = normalizePlayerName(raw);
  if (!text) return { ok: false, problem: 'EMPTY' };
  if (visibleLength(text) > HINT_MAX) return { ok: false, problem: 'TOO_LONG' };
  if (isOffensive(text)) return { ok: false, problem: 'NOT_ALLOWED' };
  if (secret) {
    // The word inside the hint, as whole words ("pizzas" counts, "monkey" does not contain "key").
    const hint = answerKey(text).split(' ');
    const word = answerKey(secret).split(' ').filter(Boolean);
    const at = (i: number) => word.every((w, j) => hint[i + j]?.startsWith(w));
    if (word.length > 0 && hint.some((_, i) => at(i))) return { ok: false, problem: 'SAYS_WORD' };
  }
  return { ok: true, text };
}

export const imposter: GameRules = {
  info: imposterInfo,
  content: (language) => WORD_FILES[language].categories.flatMap((c) => c.pairs.map((p) => ({ id: p.id, text: p.word, answer: p.close, category: c.id }))),

  create(options) {
    const language: Language = options.language === 'ar' ? 'ar' : 'en';
    const categories = switchedOn(options, WORD_FILES[language].categories, (c) => c.id);
    const dir: Dir = language === 'ar' ? 'rtl' : 'ltr';
    const mode: ImposterMode = options.imposter === 'close' ? 'close' : 'none';
    const total = Number(options.rounds) || 3;

    let round = 0;
    let stage: ImposterView['stage'] = 'intro';
    let stageAt = 0;
    let pair: Pair = categories[0]!.pairs[0]!;
    let category: Category = categories[0]!;
    let imposterId = '';
    let imposterLeft = false;
    /** Hint order for this round (player ids); laps: how many times round. */
    let order: string[] = [];
    let turnIndex = 0;
    let hints: Hint[] = [];
    const votes = new Map<string, string>();
    let guessChoices: string[] = [];
    let guess: string | null = null;
    const problems = new Map<string, HintProblem>();
    /** How often each player has been the Imposter in this game (spread it around). */
    const imposterCount = new Map<string, number>();
    const names = new Map<string, string>();

    const nameOf = (ctx: GameContext, id: string) => ctx.players().find((p) => p.id === id)?.name ?? names.get(id) ?? '';
    const shuffle = <T>(ctx: GameContext, list: T[]): T[] => {
      const a = [...list];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(ctx.random() * (i + 1));
        [a[i], a[j]] = [a[j]!, a[i]!];
      }
      return a;
    };
    const secretOf = (id: string): string | null => (id !== imposterId ? pair.word : mode === 'close' ? pair.close : null);

    /** The next word pair: new ones first (the room remembers what it played in ctx.memory.used). */
    function pickPair(ctx: GameContext) {
      const all = categories.flatMap((c) => c.pairs.map((p) => ({ c, p })));
      let used = new Set(Array.isArray(ctx.memory.used) ? (ctx.memory.used as string[]) : []);
      let fresh = all.filter((x) => !used.has(x.p.id));
      if (fresh.length === 0) {
        used = new Set();
        fresh = all;
      }
      const pick = fresh[Math.floor(ctx.random() * fresh.length)]!;
      ctx.memory.used = [...used, pick.p.id];
      pair = pick.p;
      category = pick.c;
    }

    function pickImposter(ctx: GameContext): string {
      const ids = ctx.players().map((p) => p.id);
      const least = Math.min(...ids.map((id) => imposterCount.get(id) ?? 0));
      const pool = ids.filter((id) => (imposterCount.get(id) ?? 0) === least);
      const id = pool[Math.floor(ctx.random() * pool.length)]!;
      imposterCount.set(id, (imposterCount.get(id) ?? 0) + 1);
      return id;
    }

    function tellAll(ctx: GameContext) {
      for (const p of ctx.players()) tell(ctx, p.id);
    }

    function tell(ctx: GameContext, id: string) {
      if (stage === 'intro' || stage === 'reveal') {
        ctx.setPrivateView(id, { stage: 'wait' } satisfies ImposterPrivate);
        return;
      }
      const turn = stage === 'hint' ? hints[turnIndex]?.id : undefined;
      ctx.setPrivateView(id, {
        stage: 'play',
        round,
        word: secretOf(id),
        imposter: mode === 'none' && id === imposterId,
        category: category.name,
        dir,
        myTurn: turn === id,
        problem: turn === id ? (problems.get(id) ?? null) : null,
        vote:
          stage === 'vote'
            ? { choices: order.filter((o) => o !== id).map((o) => ({ id: o, name: nameOf(ctx, o) })), mine: votes.get(id) ?? null }
            : null,
        guess: stage === 'guess' && id === imposterId ? guessChoices : null,
      } satisfies ImposterPrivate);
    }

    function base() {
      return { round, total, category: category.name, dir };
    }

    function newRound(ctx: GameContext) {
      round++;
      pickPair(ctx);
      for (const p of ctx.players()) names.set(p.id, p.name);
      imposterId = pickImposter(ctx);
      imposterLeft = false;
      votes.clear();
      problems.clear();
      guess = null;
      // Hint order: shuffled, but the Imposter never goes first (with no word, they need to hear some hints).
      const shuffled = shuffle(ctx, ctx.players().map((p) => p.id));
      if (shuffled[0] === imposterId && shuffled.length > 1) [shuffled[0], shuffled[1]] = [shuffled[1]!, shuffled[0]!];
      order = shuffled;
      // Small groups go round twice, so there is enough to go on.
      const laps = order.length <= 5 ? 2 : 1;
      hints = [];
      for (let lap = 0; lap < laps; lap++) for (const id of order) hints.push({ id, name: nameOf(ctx, id), text: null });
      turnIndex = 0;
      stage = 'word';
      stageAt = ctx.now();
      ctx.newRound();
      ctx.setItem({ id: pair.id, text: mode === 'close' ? `${pair.word} / ${pair.close}` : pair.word });
      ctx.setPhase('word', WORD_SECONDS);
      ctx.setView({ stage: 'word', ...base(), first: nameOf(ctx, order[0]!) } satisfies ImposterView);
      tellAll(ctx);
    }

    /** The next hint turn (skipping players who are offline or gone); after the last one, the vote. */
    function nextHint(ctx: GameContext, from: number) {
      const here = new Map(ctx.players().map((p) => [p.id, p.connected]));
      let i = from;
      while (i < hints.length && !here.get(hints[i]!.id)) i++;
      if (i >= hints.length) return startVote(ctx);
      turnIndex = i;
      stage = 'hint';
      ctx.setPhase('hint', HINT_SECONDS);
      showHints(ctx);
      tellAll(ctx);
    }

    function showHints(ctx: GameContext) {
      const turn = hints[turnIndex]!;
      ctx.setView({
        stage: 'hint',
        ...base(),
        hints: hints.slice(0, turnIndex),
        turn: turn.id,
        turnName: nameOf(ctx, turn.id),
      } satisfies ImposterView);
    }

    function startVote(ctx: GameContext) {
      stage = 'vote';
      stageAt = ctx.now();
      ctx.setPhase('vote', VOTE_SECONDS);
      showVote(ctx);
      tellAll(ctx);
    }

    function showVote(ctx: GameContext) {
      ctx.setView({ stage: 'vote', ...base(), hints: hints.filter((h) => h.text !== null), voted: [...votes.keys()] } satisfies ImposterView);
    }

    function voteRows(ctx: GameContext): VoteRow[] {
      return order
        .map((id) => {
          const voters = [...votes].filter(([, v]) => v === id).map(([voter]) => nameOf(ctx, voter));
          return { id, name: nameOf(ctx, id), votes: voters.length, voters };
        })
        .sort((a, b) => b.votes - a.votes);
    }

    /** Caught: the Imposter alone has the most votes. */
    function caught(ctx: GameContext): boolean {
      const rows = voteRows(ctx);
      const top = rows[0];
      return !!top && top.id === imposterId && top.votes > 0 && (rows[1]?.votes ?? 0) < top.votes;
    }

    function afterVote(ctx: GameContext) {
      const isHere = ctx.players().some((p) => p.id === imposterId && p.connected);
      if (caught(ctx) && mode === 'none' && isHere && !imposterLeft) {
        // Last chance: the word, the close word and 2 more from the category, shuffled.
        const others = shuffle(
          ctx,
          category.pairs.filter((p) => p.id !== pair.id).map((p) => p.word),
        ).filter((w) => answerKey(w) !== answerKey(pair.word) && answerKey(w) !== answerKey(pair.close));
        guessChoices = shuffle(ctx, [pair.word, pair.close, ...others.slice(0, 2)]);
        stage = 'guess';
        stageAt = ctx.now();
        ctx.setPhase('guess', GUESS_SECONDS);
        ctx.setView({
          stage: 'guess',
          ...base(),
          hints: hints.filter((h) => h.text !== null),
          imposter: imposterId,
          imposterName: nameOf(ctx, imposterId),
          votes: voteRows(ctx),
        } satisfies ImposterView);
        tellAll(ctx);
        return;
      }
      reveal(ctx);
    }

    function reveal(ctx: GameContext) {
      const wasCaught = !imposterLeft && caught(ctx);
      const guessRight = guess !== null && answerKey(guess) === answerKey(pair.word);
      const points = new Map<string, number>();
      const give = (id: string, n: number) => points.set(id, (points.get(id) ?? 0) + n);
      if (!imposterLeft) {
        for (const [voter, target] of votes) if (target === imposterId) give(voter, POINTS.rightVote);
        if (!wasCaught) give(imposterId, POINTS.escaped);
        else if (guessRight) give(imposterId, POINTS.guessed);
      }
      for (const [id, n] of points) ctx.addScore(id, n);
      stage = 'reveal';
      stageAt = ctx.now();
      ctx.setPhase('reveal', REVEAL_SECONDS);
      ctx.setView({
        stage: 'reveal',
        ...base(),
        mode,
        word: pair.word,
        close: pair.close,
        imposter: imposterId,
        imposterName: nameOf(ctx, imposterId),
        votes: voteRows(ctx),
        caught: wasCaught,
        guess,
        guessRight,
        left: imposterLeft,
        points: [...points].map(([id, n]) => ({ id, name: nameOf(ctx, id), points: n })).sort((a, b) => b.points - a.points),
        last: round >= total,
      } satisfies ImposterView);
      tellAll(ctx);
    }

    function next(ctx: GameContext) {
      if (round >= total) return ctx.endGame();
      newRound(ctx);
    }

    /** Everyone who is here has voted: no need to wait for the timer. */
    function allVoted(ctx: GameContext) {
      return ctx.players().filter((p) => p.connected && order.includes(p.id)).every((p) => votes.has(p.id));
    }

    return {
      start(ctx) {
        stage = 'intro';
        stageAt = ctx.now();
        ctx.setPhase('intro'); // no timer: the leader starts the game
        ctx.setView({ stage: 'intro', total, mode } satisfies ImposterView);
        tellAll(ctx);
      },

      onInput(ctx, playerId, input) {
        if (!input || typeof input !== 'object') return;
        const data = input as Record<string, unknown>;
        if (data.next === true) {
          const settled = ctx.now() - stageAt > TAP_GUARD_MS;
          if (playerId === ctx.leaderId() && settled && (stage === 'intro' || stage === 'reveal')) next(ctx);
          return;
        }
        if (data.round !== round) return;

        if (typeof data.hint === 'string' && stage === 'hint' && hints[turnIndex]?.id === playerId) {
          const checked = checkHint(data.hint, secretOf(playerId));
          if (!checked.ok) {
            problems.set(playerId, checked.problem);
            tell(ctx, playerId);
            return;
          }
          problems.delete(playerId);
          hints[turnIndex] = { ...hints[turnIndex]!, text: checked.text };
          nextHint(ctx, turnIndex + 1);
          return;
        }

        if (typeof data.vote === 'string' && stage === 'vote' && order.includes(playerId)) {
          if (data.vote === playerId || !order.includes(data.vote)) return;
          votes.set(playerId, data.vote);
          if (allVoted(ctx)) return afterVote(ctx);
          showVote(ctx);
          tell(ctx, playerId);
          return;
        }

        if (typeof data.guess === 'string' && stage === 'guess' && playerId === imposterId && guessChoices.includes(data.guess)) {
          guess = data.guess;
          reveal(ctx);
        }
      },

      onPhaseEnd(ctx, phase) {
        if (phase === 'word') nextHint(ctx, 0);
        else if (phase === 'hint') nextHint(ctx, turnIndex + 1); // no hint in time: skipped
        else if (phase === 'vote') afterVote(ctx);
        else if (phase === 'guess') reveal(ctx);
        else if (phase === 'reveal') next(ctx);
      },

      onPlayerLeft(ctx, playerId) {
        if (ctx.players().length < 3) return ctx.endGame();
        // Once the votes are counted they stay as they were.
        if (stage === 'vote') {
          votes.delete(playerId);
          for (const [voter, target] of votes) if (target === playerId) votes.delete(voter);
        }
        if (playerId === imposterId && stage !== 'reveal' && stage !== 'intro') {
          imposterLeft = true;
          return reveal(ctx);
        }
        order = order.filter((id) => id !== playerId);
        if (stage === 'hint' && hints[turnIndex]?.id === playerId) {
          hints = hints.filter((h, i) => i < turnIndex || h.id !== playerId);
          return nextHint(ctx, turnIndex);
        }
        hints = hints.filter((h, i) => (stage === 'hint' && i < turnIndex) || h.text !== null || h.id !== playerId);
        if (stage === 'vote') {
          if (allVoted(ctx)) return afterVote(ctx);
          showVote(ctx);
          tellAll(ctx);
        }
      },
    };
  },
};
