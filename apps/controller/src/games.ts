// The games a phone can play. Add new games here (and on the server and TV).
import type { ComponentType } from 'react';
import { lazyScreen } from '@hush/sdk/lazy-screen';
import type { GameInfo, PhoneScreenProps } from '@hush/sdk';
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

export interface PhoneGame {
  info: GameInfo;
  /** The game's picture (game grid on the phone, slideshow on the TV). */
  Art: ComponentType;
  /** Loaded only when the game starts, so the first screen opens fast (smaller download on TVs and phones). */
  Phone: ComponentType<PhoneScreenProps<any, any>>;
}

export const PHONE_GAMES: Record<string, PhoneGame> = {
  [quickQuizInfo.id]: { info: quickQuizInfo, Phone: lazyScreen(() => import('@hush/game-quick-quiz/phone').then((m) => m.QuickQuizPhone)), Art: QuickQuizArt },
  [actItOutInfo.id]: { info: actItOutInfo, Phone: lazyScreen(() => import('@hush/game-act-it-out/phone').then((m) => m.ActItOutPhone)), Art: ActItOutArt },
  [gettingWarmerInfo.id]: { info: gettingWarmerInfo, Phone: lazyScreen(() => import('@hush/game-getting-warmer/phone').then((m) => m.GettingWarmerPhone)), Art: GettingWarmerArt },
  [lineItUpInfo.id]: { info: lineItUpInfo, Phone: lazyScreen(() => import('@hush/game-line-it-up/phone').then((m) => m.LineItUpPhone)), Art: LineItUpArt },
  [letterGrabInfo.id]: { info: letterGrabInfo, Phone: lazyScreen(() => import('@hush/game-letter-grab/phone').then((m) => m.LetterGrabPhone)), Art: LetterGrabArt },
  [quickFixInfo.id]: { info: quickFixInfo, Phone: lazyScreen(() => import('@hush/game-quick-fix/phone').then((m) => m.QuickFixPhone)), Art: QuickFixArt },
  [behindTheDoorInfo.id]: { info: behindTheDoorInfo, Phone: lazyScreen(() => import('@hush/game-behind-the-door/phone').then((m) => m.BehindTheDoorPhone)), Art: BehindTheDoorArt },
  [fakeFactsInfo.id]: { info: fakeFactsInfo, Phone: lazyScreen(() => import('@hush/game-fake-facts/phone').then((m) => m.FakeFactsPhone)), Art: FakeFactsArt },
  [clueCardInfo.id]: { info: clueCardInfo, Phone: lazyScreen(() => import('@hush/game-clue-card/phone').then((m) => m.ClueCardPhone)), Art: ClueCardArt },
  [imposterInfo.id]: { info: imposterInfo, Phone: lazyScreen(() => import('@hush/game-imposter/phone').then((m) => m.ImposterPhone)), Art: ImposterArt },
  [floatCountInfo.id]: { info: floatCountInfo, Phone: lazyScreen(() => import('@hush/game-float-count/phone').then((m) => m.FloatCountPhone)), Art: FloatCountArt },
  [stopwatchInfo.id]: { info: stopwatchInfo, Phone: lazyScreen(() => import('@hush/game-stopwatch/phone').then((m) => m.StopwatchPhone)), Art: StopwatchArt },
  [jakarooInfo.id]: { info: jakarooInfo, Phone: lazyScreen(() => import('@hush/game-jakaroo/phone').then((m) => m.JakarooPhone)), Art: JakarooArt },
  [hushDealsInfo.id]: { info: hushDealsInfo, Phone: lazyScreen(() => import('@hush/game-hush-deals/phone').then((m) => m.HushDealsPhone)), Art: HushDealsArt },
  [goalRushInfo.id]: { info: goalRushInfo, Phone: lazyScreen(() => import('@hush/game-goal-rush/phone').then((m) => m.GoalRushPhone)), Art: GoalRushArt },
  [tapRushInfo.id]: { info: tapRushInfo, Phone: lazyScreen(() => import('@hush/game-tap-rush/phone').then((m) => m.TapRushPhone)), Art: TapRushArt },
};
