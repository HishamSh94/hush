// Fake Facts: a strange true fact with a gap. Everyone writes a fake answer that sounds real,
// then everyone votes for the answer they think is real.
// Finding the real answer: +10. Each player your fake fooled: +5. (Doubled in the last round if the leader chose so.)
// A player who writes nothing in time gets a fake added for them (from the content file) that scores nobody.
// Fakes must be in the game's language (Arabic letters in an Arabic game, no Arabic in an English one),
// can't be the real answer, and go through the bad-word filter. Prompts don't repeat in a room.
import type { GameContext, GameRules } from '@hush/sdk/game';
import { answerKey, isOffensive, normalizePlayerName, visibleLength } from '@hush/shared';
import { fakeFactsInfo } from './info.ts';
import { PROMPT_FILES, directionOf, fitsLanguage, type Language, type Prompt } from './prompts.ts';
import {
  FAKE_MAX,
  FOOL_POINTS,
  REVEAL_SECONDS,
  SCORES_MAX_SECONDS,
  TRUTH_POINTS,
  VOTE_SECONDS,
  type FactsPrivate,
  type FactsView,
  type FakeProblem,
  type Person,
  type RevealItem,
} from './types.ts';

/** One answer on the voting screen. */
interface Choice {
  text: string;
  key: string;
  truth: boolean;
  /** Player ids who wrote it ([] = the real answer, or a fake added for a player who wrote none). */
  authors: string[];
}

/** Fisher–Yates shuffle with the game's random numbers (repeatable in tests). */
function shuffle<T>(ctx: GameContext, items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(ctx.random() * (i + 1)));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

/** `count` prompts, new ones first: the room remembers what it played (ctx.memory.asked). */
function pick(ctx: GameContext, pool: readonly Prompt[], count: number): Prompt[] {
  const asked = new Set(Array.isArray(ctx.memory.asked) ? (ctx.memory.asked as string[]) : []);
  let chosen = shuffle(ctx, pool.filter((p) => !asked.has(p.id))).slice(0, count);
  if (chosen.length < count) {
    for (const p of pool) asked.delete(p.id);
    const taken = new Set(chosen.map((p) => p.id));
    chosen = [...chosen, ...shuffle(ctx, pool.filter((p) => !taken.has(p.id))).slice(0, count - chosen.length)];
  }
  for (const p of chosen) asked.add(p.id);
  ctx.memory.asked = [...asked];
  return chosen;
}

/** Checks a typed fake answer. Returns the cleaned text, or why it can't be used. */
export function checkFake(input: unknown, prompt: Prompt, language: Language): { ok: true; text: string } | { ok: false; problem: FakeProblem } | null {
  if (typeof input !== 'string') return null;
  // Digits in one style (the content uses 0-9), so typed answers don't stand out from the real one.
  const text = normalizePlayerName(input).replace(/[\u0660-\u0669\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) % 16));
  if (!text) return null;
  if (visibleLength(text) > FAKE_MAX) return { ok: false, problem: 'TOO_LONG' };
  if (!fitsLanguage(text, language)) return { ok: false, problem: 'WRONG_LANGUAGE' };
  if (isOffensive(text)) return { ok: false, problem: 'NOT_ALLOWED' };
  if (answerKey(text) === answerKey(prompt.answer)) return { ok: false, problem: 'TRUTH' };
  return { ok: true, text };
}

export const fakeFacts: GameRules = {
  info: fakeFactsInfo,
  content: (language) => PROMPT_FILES[language].prompts.map((p) => ({ id: p.id, text: p.prompt, answer: p.answer })),

  create(options) {
    const language = options.language as Language;
    const pool = PROMPT_FILES[language].prompts;
    const dir = directionOf(language);
    const rounds = Number(options.rounds) || 7;
    const writeSeconds = Number(options.time) || 30;
    const doubleLast = options.double === 'on';

    let prompts: Prompt[] = [];
    let index = -1;
    /** This round: player id -> their fake answer. */
    const fakes = new Map<string, string>();
    let choices: Choice[] = [];
    /** This round: player id -> the answer (index) they voted for. */
    const votes = new Map<string, number>();
    let items: RevealItem[] = [];
    /** Points won this round, for the scoreboard. */
    const gained = new Map<string, number>();
    /** Names of everyone who played, even if they left since (for the reveal). */
    const names = new Map<string, string>();

    const current = () => prompts[index]!;
    const isLast = () => index === prompts.length - 1;
    const counter = () => ({ number: index + 1, total: prompts.length, double: doubleLast && isLast() });
    const person = (id: string): Person => ({ id, name: names.get(id) ?? '?' });
    const remember = (ctx: GameContext) => {
      for (const p of ctx.players()) names.set(p.id, p.name);
    };
    const tell = (ctx: GameContext, id: string, view: Omit<FactsPrivate, 'number'>) =>
      ctx.setPrivateView(id, { number: index + 1, ...view } satisfies FactsPrivate);
    const ownOf = (id: string) => choices.flatMap((c, i) => (c.authors.includes(id) ? [i] : []));

    /** Who is done, of the players still here (never "4 / 3 voted"). */
    const here = (ctx: GameContext, done: Map<string, unknown>) => ctx.players().map((p) => p.id).filter((id) => done.has(id));

    function showWriting(ctx: GameContext) {
      ctx.setView({
        stage: 'write',
        ...counter(),
        prompt: current().prompt,
        dir,
        done: here(ctx, fakes),
        players: ctx.players().length,
      } satisfies FactsView);
    }

    function showVoting(ctx: GameContext) {
      ctx.setView({
        stage: 'vote',
        ...counter(),
        prompt: current().prompt,
        dir,
        choices: choices.map((c) => c.text),
        voted: here(ctx, votes),
        players: ctx.players().length,
      } satisfies FactsView);
    }

    function nextRound(ctx: GameContext) {
      index++;
      fakes.clear();
      votes.clear();
      choices = [];
      remember(ctx);
      for (const p of ctx.players()) tell(ctx, p.id, {});
      ctx.newRound();
      ctx.setItem({ id: current().id, text: current().prompt, answer: current().answer });
      ctx.setPhase('write', writeSeconds);
      showWriting(ctx);
    }

    function startVoting(ctx: GameContext) {
      remember(ctx);
      const prompt = current();
      const byKey = new Map<string, Choice>();
      byKey.set(answerKey(prompt.answer), { text: prompt.answer, key: answerKey(prompt.answer), truth: true, authors: [] });
      // Same fake from two players = one answer on screen; both get the points when it fools someone.
      for (const [id, text] of fakes) {
        const key = answerKey(text);
        const found = byKey.get(key);
        if (found && !found.truth) found.authors.push(id);
        else if (!found) byKey.set(key, { text, key, truth: false, authors: [id] });
      }
      // A fake for each player who wrote none, so the voting stays interesting. It scores nobody.
      let missing = ctx.players().filter((p) => !fakes.has(p.id)).length;
      for (const decoy of shuffle(ctx, prompt.decoys)) {
        if (missing === 0) break;
        const key = answerKey(decoy);
        if (byKey.has(key)) continue;
        byKey.set(key, { text: decoy, key, truth: false, authors: [] });
        missing--;
      }
      choices = shuffle(ctx, [...byKey.values()]);
      for (const p of ctx.players()) {
        const fake = fakes.get(p.id);
        tell(ctx, p.id, { ...(fake ? { fake } : {}), own: ownOf(p.id) });
      }
      ctx.setPhase('vote', VOTE_SECONDS);
      showVoting(ctx);
    }

    function reveal(ctx: GameContext) {
      remember(ctx);
      const times = doubleLast && isLast() ? 2 : 1;
      gained.clear();
      const fooled = new Map<string, number>();
      const votersOf = choices.map(() => [] as string[]);
      for (const [voter, choice] of votes) votersOf[choice]!.push(voter);

      choices.forEach((choice, i) => {
        for (const voter of votersOf[i]!) {
          if (choice.truth) {
            gained.set(voter, (gained.get(voter) ?? 0) + TRUTH_POINTS * times);
          } else {
            for (const author of choice.authors) {
              gained.set(author, (gained.get(author) ?? 0) + FOOL_POINTS * times);
              fooled.set(author, (fooled.get(author) ?? 0) + 1);
            }
          }
        }
      });
      for (const [id, points] of gained) ctx.addScore(id, points);

      // Every answer, in the same order as on the voting screen.
      items = choices.map((choice, i) => ({ choice, voters: votersOf[i]! })).map(({ choice, voters }) => ({
        text: choice.text,
        truth: choice.truth,
        authors: choice.authors.map(person),
        voters: voters.map(person),
        // Per author for a fake (0 for one the game added), per finder for the real answer.
        points: (choice.truth ? TRUTH_POINTS : choice.authors.length ? FOOL_POINTS * voters.length : 0) * times,
      }));

      for (const p of ctx.players()) {
        const vote = votes.get(p.id);
        const fake = fakes.get(p.id);
        tell(ctx, p.id, {
          ...(fake ? { fake } : {}),
          ...(vote !== undefined ? { vote } : {}),
          own: ownOf(p.id),
          result: {
            foundTruth: vote !== undefined && choices[vote]!.truth,
            fooled: fooled.get(p.id) ?? 0,
            gained: gained.get(p.id) ?? 0,
          },
        });
      }
      ctx.setPhase('reveal', REVEAL_SECONDS);
      ctx.setView({ stage: 'reveal', ...counter(), prompt: current().prompt, dir, items } satisfies FactsView);
    }

    function showScores(ctx: GameContext) {
      const board = ctx
        .players()
        .map((p) => ({ id: p.id, name: p.name, score: ctx.score(p.id), gained: gained.get(p.id) ?? 0 }))
        .sort((a, b) => b.score - a.score);
      // No countdown on screen: the leader moves on with "Next round" (fallback after 30 s).
      ctx.setPhase('scores', SCORES_MAX_SECONDS, { hideTimer: true });
      ctx.setView({ stage: 'scores', ...counter(), board } satisfies FactsView);
    }

    /** What comes after a phase (its timer ran out, or the leader tapped "Next"). */
    function advance(ctx: GameContext, phase: string) {
      if (phase === 'intro') nextRound(ctx);
      else if (phase === 'write') startVoting(ctx);
      else if (phase === 'vote') reveal(ctx);
      else if (phase === 'reveal') {
        if (isLast()) ctx.endGame();
        else showScores(ctx);
      } else if (phase === 'scores') nextRound(ctx);
    }

    const everyone = (ctx: GameContext, done: Map<string, unknown>) => ctx.players().every((p) => done.has(p.id));

    function write(ctx: GameContext, playerId: string, input: unknown) {
      if (ctx.phase().name !== 'write' || fakes.has(playerId)) return;
      const check = checkFake((input as { fake?: unknown } | null)?.fake, current(), language);
      if (!check) return;
      if (!check.ok) {
        tell(ctx, playerId, { problem: check.problem });
        return;
      }
      fakes.set(playerId, check.text);
      tell(ctx, playerId, { fake: check.text });
      if (everyone(ctx, fakes)) startVoting(ctx);
      else showWriting(ctx);
    }

    function vote(ctx: GameContext, playerId: string, input: unknown) {
      if (ctx.phase().name !== 'vote' || votes.has(playerId)) return;
      const choice = (input as { vote?: unknown } | null)?.vote;
      if (typeof choice !== 'number' || !Number.isInteger(choice) || choice < 0 || choice >= choices.length) return;
      if (choices[choice]!.authors.includes(playerId)) return; // not your own fake
      votes.set(playerId, choice);
      const fake = fakes.get(playerId);
      tell(ctx, playerId, { ...(fake ? { fake } : {}), own: ownOf(playerId), vote: choice });
      if (everyone(ctx, votes)) reveal(ctx);
      else showVoting(ctx);
    }

    return {
      start(ctx) {
        prompts = pick(ctx, pool, rounds);
        remember(ctx);
        ctx.setPhase('intro'); // no timer: the leader starts the game
        ctx.setView({ stage: 'intro', title: PROMPT_FILES[language].title, total: prompts.length, doubleLast, dir } satisfies FactsView);
      },

      onPhaseEnd(ctx, phase) {
        advance(ctx, phase);
      },

      onInput(ctx, playerId, input) {
        // Phones can send anything: only plain objects are moves.
        if (!input || typeof input !== 'object') return;
        const data = input as { next?: unknown; fake?: unknown; vote?: unknown };
        if (data?.next === true) {
          // The leader's "Next": skip the how-to-play, leave the reveal early, or leave the scoreboard.
          const phase = ctx.phase().name;
          if (playerId === ctx.leaderId() && (phase === 'intro' || phase === 'reveal' || phase === 'scores')) advance(ctx, phase);
        } else if ('fake' in data) {
          write(ctx, playerId, input);
        } else if ('vote' in data) {
          vote(ctx, playerId, input);
        }
      },

      onPlayerLeft(ctx) {
        const phase = ctx.phase().name;
        if (phase === 'write') {
          if (everyone(ctx, fakes)) startVoting(ctx);
          else showWriting(ctx);
        } else if (phase === 'vote') {
          if (everyone(ctx, votes)) reveal(ctx);
          else showVoting(ctx);
        }
      },
    };
  },
};
