// The games the TV can show. Add new games here (and on the server and phone).
import type { ComponentType } from 'react';
import { lazyScreen } from '@hush/sdk/lazy-screen';
import type { GameInfo, TvScreenProps } from '@hush/sdk';
import { clueCardInfo } from '@hush/game-clue-card/info';
import { ClueCardArt } from '@hush/game-clue-card/art';
import { fakeFactsInfo } from '@hush/game-fake-facts/info';
import { FakeFactsArt } from '@hush/game-fake-facts/art';
import { quickQuizInfo } from '@hush/game-quick-quiz/info';
import { QuickQuizArt } from '@hush/game-quick-quiz/art';
import { tapRushInfo } from '@hush/game-tap-rush/info';
import { TapRushArt } from '@hush/game-tap-rush/art';
import { gettingWarmerInfo } from '@hush/game-getting-warmer/info';
import { GettingWarmerArt } from '@hush/game-getting-warmer/art';
import { floatCountInfo } from '@hush/game-float-count/info';
import { FloatCountArt } from '@hush/game-float-count/art';
import { stopwatchInfo } from '@hush/game-stopwatch/info';
import { StopwatchArt } from '@hush/game-stopwatch/art';
import { jakarooInfo } from '@hush/game-jakaroo/info';
import { JakarooArt } from '@hush/game-jakaroo/art';
import { hushDealsInfo } from '@hush/game-hush-deals/info';
import { HushDealsArt } from '@hush/game-hush-deals/art';
import { goalRushInfo } from '@hush/game-goal-rush/info';
import { GoalRushArt } from '@hush/game-goal-rush/art';
import { imposterInfo } from '@hush/game-imposter/info';
import { ImposterArt } from '@hush/game-imposter/art';
import { actItOutInfo } from '@hush/game-act-it-out/info';
import { lineItUpInfo } from '@hush/game-line-it-up/info';
import { letterGrabInfo } from '@hush/game-letter-grab/info';
import { ActItOutArt } from '@hush/game-act-it-out/art';
import { LineItUpArt } from '@hush/game-line-it-up/art';
import { LetterGrabArt } from '@hush/game-letter-grab/art';
import { quickFixInfo } from '@hush/game-quick-fix/info';
import { QuickFixArt } from '@hush/game-quick-fix/art';
import { behindTheDoorInfo } from '@hush/game-behind-the-door/info';
import { BehindTheDoorArt } from '@hush/game-behind-the-door/art';

export interface TvGame {
  info: GameInfo;
  /** The game's picture (game grid on the phone, slideshow on the TV). */
  Art: ComponentType;
  /** Loaded only when the game starts, so the first screen opens fast (smaller download on TVs and phones). */
  Tv: ComponentType<TvScreenProps<any>>;
}

export const TV_GAMES: Record<string, TvGame> = {
  [quickQuizInfo.id]: { info: quickQuizInfo, Tv: lazyScreen(() => import('@hush/game-quick-quiz/tv').then((m) => m.QuickQuizTv)), Art: QuickQuizArt },
  [actItOutInfo.id]: { info: actItOutInfo, Tv: lazyScreen(() => import('@hush/game-act-it-out/tv').then((m) => m.ActItOutTv)), Art: ActItOutArt },
  [gettingWarmerInfo.id]: { info: gettingWarmerInfo, Tv: lazyScreen(() => import('@hush/game-getting-warmer/tv').then((m) => m.GettingWarmerTv)), Art: GettingWarmerArt },
  [lineItUpInfo.id]: { info: lineItUpInfo, Tv: lazyScreen(() => import('@hush/game-line-it-up/tv').then((m) => m.LineItUpTv)), Art: LineItUpArt },
  [letterGrabInfo.id]: { info: letterGrabInfo, Tv: lazyScreen(() => import('@hush/game-letter-grab/tv').then((m) => m.LetterGrabTv)), Art: LetterGrabArt },
  [quickFixInfo.id]: { info: quickFixInfo, Tv: lazyScreen(() => import('@hush/game-quick-fix/tv').then((m) => m.QuickFixTv)), Art: QuickFixArt },
  [behindTheDoorInfo.id]: { info: behindTheDoorInfo, Tv: lazyScreen(() => import('@hush/game-behind-the-door/tv').then((m) => m.BehindTheDoorTv)), Art: BehindTheDoorArt },
  [fakeFactsInfo.id]: { info: fakeFactsInfo, Tv: lazyScreen(() => import('@hush/game-fake-facts/tv').then((m) => m.FakeFactsTv)), Art: FakeFactsArt },
  [clueCardInfo.id]: { info: clueCardInfo, Tv: lazyScreen(() => import('@hush/game-clue-card/tv').then((m) => m.ClueCardTv)), Art: ClueCardArt },
  [imposterInfo.id]: { info: imposterInfo, Tv: lazyScreen(() => import('@hush/game-imposter/tv').then((m) => m.ImposterTv)), Art: ImposterArt },
  [floatCountInfo.id]: { info: floatCountInfo, Tv: lazyScreen(() => import('@hush/game-float-count/tv').then((m) => m.FloatCountTv)), Art: FloatCountArt },
  [stopwatchInfo.id]: { info: stopwatchInfo, Tv: lazyScreen(() => import('@hush/game-stopwatch/tv').then((m) => m.StopwatchTv)), Art: StopwatchArt },
  [jakarooInfo.id]: { info: jakarooInfo, Tv: lazyScreen(() => import('@hush/game-jakaroo/tv').then((m) => m.JakarooTv)), Art: JakarooArt },
  [hushDealsInfo.id]: { info: hushDealsInfo, Tv: lazyScreen(() => import('@hush/game-hush-deals/tv').then((m) => m.HushDealsTv)), Art: HushDealsArt },
  [goalRushInfo.id]: { info: goalRushInfo, Tv: lazyScreen(() => import('@hush/game-goal-rush/tv').then((m) => m.GoalRushTv)), Art: GoalRushArt },
  [tapRushInfo.id]: { info: tapRushInfo, Tv: lazyScreen(() => import('@hush/game-tap-rush/tv').then((m) => m.TapRushTv)), Art: TapRushArt },
};
