// Quick Quiz: 10, 15 or 20 multiple-choice questions in the language and category the leader picked.
// Each question: read it (4 s), answer on your phone (20 s, ends early when everyone has answered),
// see the right answer (3 s), then the scoreboard until the leader taps "Next" (or 30 s).
// The leader's "Next" also skips the rest of the answer reveal. Right answers score 500 + up to 500 for speed.
// Questions don't repeat in a room until every question of that set has been asked.
import type { GameContext, GameRules } from '@hush/sdk/game';
import { quickQuizInfo } from './info.ts';
import { allContent, directionOf, questionsFor, type Category, type Language, type Question, type LevelChoice } from './questions.ts';
import {
  ANSWER_SECONDS,
  BASE_POINTS,
  QUESTIONS_PER_GAME,
  READ_SECONDS,
  REVEAL_SECONDS,
  SCORES_MAX_SECONDS,
  SPEED_POINTS,
  type QuizPrivate,
  type QuizView,
} from './types.ts';

/** A question as played: answers in shuffled order, and where the right one ended up. */
interface PlayedQuestion {
  id: string;
  question: string;
  answers: string[];
  correct: number;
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

function prepare(ctx: GameContext, q: Question): PlayedQuestion {
  const order = shuffle(ctx, [0, 1, 2, 3]);
  return { id: q.id, question: q.question, answers: order.map((i) => q.answers[i]!), correct: order.indexOf(0) };
}

/**
 * `count` questions, new ones first: the room remembers what it was asked (ctx.memory.asked).
 * When fewer new ones are left than needed, it takes all of them, then fills up with old ones.
 */
function pick(ctx: GameContext, pool: readonly Question[], count: number): Question[] {
  const asked = new Set(Array.isArray(ctx.memory.asked) ? (ctx.memory.asked as string[]) : []);
  const fresh = shuffle(ctx, pool.filter((q) => !asked.has(q.id)));
  let chosen = fresh.slice(0, count);
  if (chosen.length < count) {
    // This set is used up: start it over, skipping the ones just taken.
    for (const q of pool) asked.delete(q.id);
    const taken = new Set(chosen.map((q) => q.id));
    chosen = [...chosen, ...shuffle(ctx, pool.filter((q) => !taken.has(q.id))).slice(0, count - chosen.length)];
  }
  for (const q of chosen) asked.add(q.id);
  ctx.memory.asked = [...asked];
  return chosen;
}

export const quickQuiz: GameRules = {
  info: quickQuizInfo,
  content: allContent,

  create(options) {
    const language = options.language as Language;
    const level: LevelChoice = options.level === 'hard' ? 'hard' : 'easy';
    const { title, questions: pool } = questionsFor(language, options.category as Category | 'mix', level, options);
    const dir = directionOf(language);
    const count = Number(options.questions) || QUESTIONS_PER_GAME;

    let questions: PlayedQuestion[] = [];
    let index = -1;
    let answerStart = 0;
    /** This question's answers: player id -> choice and when. */
    const answers = new Map<string, { choice: number; at: number }>();
    /** Points won on the last question, for the scoreboard. */
    const gained = new Map<string, number>();

    const counter = () => ({ number: index + 1, total: questions.length });
    const current = () => questions[index]!;
    const tellPhone = (ctx: GameContext, id: string, view: QuizPrivate) => ctx.setPrivateView(id, view);

    function showAnswering(ctx: GameContext) {
      const view: QuizView = {
        stage: 'answer',
        ...counter(),
        question: current().question,
        answers: current().answers,
        dir,
        // Only players who are still here (never "4 / 3 answered").
        answered: ctx.players().filter((p) => answers.has(p.id)).length,
        players: ctx.players().length,
      };
      ctx.setView(view);
    }

    function nextQuestion(ctx: GameContext) {
      index++;
      answers.clear();
      for (const p of ctx.players()) tellPhone(ctx, p.id, { number: index + 1, choice: null });
      ctx.newRound();
      ctx.setItem({ id: current().id, text: current().question, answer: current().answers[current().correct] });
      ctx.setPhase('read', READ_SECONDS);
      ctx.setView({ stage: 'read', ...counter(), question: current().question, dir } satisfies QuizView);
    }

    function reveal(ctx: GameContext) {
      const q = current();
      const counts = [0, 0, 0, 0];
      gained.clear();
      for (const p of ctx.players()) {
        const answer = answers.get(p.id);
        let points = 0;
        if (answer) {
          counts[answer.choice]!++;
          if (answer.choice === q.correct) {
            const timeLeft = Math.max(0, answerStart + ANSWER_SECONDS * 1000 - answer.at);
            points = BASE_POINTS + Math.round((SPEED_POINTS * timeLeft) / (ANSWER_SECONDS * 1000));
            ctx.addScore(p.id, points);
          }
        }
        gained.set(p.id, points);
        tellPhone(ctx, p.id, {
          number: index + 1,
          choice: answer?.choice ?? null,
          correct: answer?.choice === q.correct,
          gained: points,
        });
      }
      const scorers = ctx
        .players()
        .map((p) => ({ id: p.id, name: p.name, gained: gained.get(p.id) ?? 0 }))
        .filter((p) => p.gained > 0)
        .sort((a, b) => b.gained - a.gained);
      ctx.setPhase('reveal', REVEAL_SECONDS);
      ctx.setView({ stage: 'reveal', ...counter(), question: q.question, answers: q.answers, dir, correct: q.correct, counts, scorers } satisfies QuizView);
    }

    function showScores(ctx: GameContext) {
      const board = ctx
        .players()
        .map((p) => ({ id: p.id, name: p.name, score: ctx.score(p.id), gained: gained.get(p.id) ?? 0 }))
        .sort((a, b) => b.score - a.score);
      // No countdown on screen: the leader moves on with "Next question" (fallback after 30 s).
      ctx.setPhase('scores', SCORES_MAX_SECONDS, { hideTimer: true });
      ctx.setView({ stage: 'scores', ...counter(), board } satisfies QuizView);
    }

    /** Everyone still in the room has answered: no need to wait for the timer. */
    function everyoneAnswered(ctx: GameContext) {
      const players = ctx.players();
      return players.length > 0 && players.every((p) => answers.has(p.id));
    }

    return {
      start(ctx) {
        questions = pick(ctx, pool, count).map((q) => prepare(ctx, q));
        ctx.setPhase('intro'); // no timer: the leader starts the game
        ctx.setView({ stage: 'intro', title, dir, total: questions.length, level } satisfies QuizView);
      },

      onPhaseEnd(ctx, phase) {
        advance(ctx, phase);
      },

      onInput(ctx, playerId, input) {
        // The leader's "Next": skip the how-to-play or the rest of the reveal, or leave the scoreboard.
        if ((input as { next?: unknown } | null)?.next === true) {
          const phase = ctx.phase().name;
          if (playerId === ctx.leaderId() && (phase === 'intro' || phase === 'reveal' || phase === 'scores')) advance(ctx, phase);
          return;
        }
        answer(ctx, playerId, input);
      },

      onPlayerLeft(ctx) {
        if (ctx.phase().name !== 'answer') return;
        if (everyoneAnswered(ctx)) reveal(ctx);
        else showAnswering(ctx);
      },
    };

    /** What comes after a phase (its timer ran out, or the leader tapped "Next"). */
    function advance(ctx: GameContext, phase: string) {
      if (phase === 'intro') {
        nextQuestion(ctx);
      } else if (phase === 'read') {
        answerStart = ctx.now();
        ctx.setPhase('answer', ANSWER_SECONDS);
        showAnswering(ctx);
      } else if (phase === 'answer') {
        reveal(ctx);
      } else if (phase === 'reveal') {
        if (index + 1 >= questions.length) ctx.endGame();
        else showScores(ctx);
      } else if (phase === 'scores') {
        nextQuestion(ctx);
      }
    }

    function answer(ctx: GameContext, playerId: string, input: unknown) {
      if (ctx.phase().name !== 'answer' || answers.has(playerId)) return;
      const choice = (input as { choice?: unknown } | null)?.choice;
      if (typeof choice !== 'number' || !Number.isInteger(choice) || choice < 0 || choice > 3) return;
      answers.set(playerId, { choice, at: ctx.now() });
      tellPhone(ctx, playerId, { number: index + 1, choice });
      if (everyoneAnswered(ctx)) reveal(ctx);
      else showAnswering(ctx);
    }
  },
};
