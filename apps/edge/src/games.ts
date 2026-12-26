// The games the Cloudflare room server runs: the same list, in the same order, as the Render server
// (apps/server/src/games.ts). Add new games in both until the Render server is retired.
import type { GameRules } from '@hush/sdk/game';
import { clueCard } from '@hush/game-clue-card/rules';
import { fakeFacts } from '@hush/game-fake-facts/rules';
import { quickQuiz } from '@hush/game-quick-quiz/rules';
import { tapRush } from '@hush/game-tap-rush/rules';
import { gettingWarmer } from '@hush/game-getting-warmer/rules';
import { floatCount } from '@hush/game-float-count/rules';
import { stopwatch } from '@hush/game-stopwatch/rules';
import { jakaroo } from '@hush/game-jakaroo/rules';
import { hushDeals } from '@hush/game-hush-deals/rules';
import { goalRush } from '@hush/game-goal-rush/rules';
import { imposter } from '@hush/game-imposter/rules';
import { actItOut } from '@hush/game-act-it-out/rules';
import { lineItUp } from '@hush/game-line-it-up/rules';
import { letterGrab } from '@hush/game-letter-grab/rules';
import { quickFix } from '@hush/game-quick-fix/rules';
import { behindTheDoor } from '@hush/game-behind-the-door/rules';

export const EDGE_GAMES: ReadonlyMap<string, GameRules> = new Map([
  [quickQuiz.info.id, quickQuiz],
  [behindTheDoor.info.id, behindTheDoor],
  [actItOut.info.id, actItOut],
  [gettingWarmer.info.id, gettingWarmer],
  [lineItUp.info.id, lineItUp],
  [letterGrab.info.id, letterGrab],
  [quickFix.info.id, quickFix],
  [fakeFacts.info.id, fakeFacts],
  [clueCard.info.id, clueCard],
  [imposter.info.id, imposter],
  [floatCount.info.id, floatCount],
  [stopwatch.info.id, stopwatch],
  [jakaroo.info.id, jakaroo],
  [hushDeals.info.id, hushDeals],
  [goalRush.info.id, goalRush],
  [tapRush.info.id, tapRush],
]);
