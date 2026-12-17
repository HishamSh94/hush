// The games a phone can play. Add new games here (and on the server and TV).
import type { ComponentType } from 'react';
import type { GameInfo, PhoneScreenProps } from '@hush/sdk';
import { clueCardInfo } from '@hush/game-clue-card/info';
import { ClueCardPhone } from '@hush/game-clue-card/phone';
import { ClueCardArt } from '@hush/game-clue-card/art';
import { fakeFactsInfo } from '@hush/game-fake-facts/info';
import { FakeFactsPhone } from '@hush/game-fake-facts/phone';
import { FakeFactsArt } from '@hush/game-fake-facts/art';
import { quickQuizInfo } from '@hush/game-quick-quiz/info';
import { QuickQuizPhone } from '@hush/game-quick-quiz/phone';
import { QuickQuizArt } from '@hush/game-quick-quiz/art';
import { tapRushInfo } from '@hush/game-tap-rush/info';
import { TapRushPhone } from '@hush/game-tap-rush/phone';
import { TapRushArt } from '@hush/game-tap-rush/art';
import { stopwatchInfo } from '@hush/game-stopwatch/info';
import { StopwatchPhone } from '@hush/game-stopwatch/phone';
import { StopwatchArt } from '@hush/game-stopwatch/art';
import { jakarooInfo } from '@hush/game-jakaroo/info';
import { JakarooPhone } from '@hush/game-jakaroo/phone';
import { JakarooArt } from '@hush/game-jakaroo/art';
import { goalRushInfo } from '@hush/game-goal-rush/info';
import { GoalRushPhone } from '@hush/game-goal-rush/phone';
import { GoalRushArt } from '@hush/game-goal-rush/art';
import { imposterInfo } from '@hush/game-imposter/info';
import { ImposterPhone } from '@hush/game-imposter/phone';
import { ImposterArt } from '@hush/game-imposter/art';

export interface PhoneGame {
  info: GameInfo;
  /** The game's picture (game grid on the phone, slideshow on the TV). */
  Art: ComponentType;
  Phone: ComponentType<PhoneScreenProps<any, any>>;
}

export const PHONE_GAMES: Record<string, PhoneGame> = {
  [quickQuizInfo.id]: { info: quickQuizInfo, Phone: QuickQuizPhone, Art: QuickQuizArt },
  [fakeFactsInfo.id]: { info: fakeFactsInfo, Phone: FakeFactsPhone, Art: FakeFactsArt },
  [clueCardInfo.id]: { info: clueCardInfo, Phone: ClueCardPhone, Art: ClueCardArt },
  [imposterInfo.id]: { info: imposterInfo, Phone: ImposterPhone, Art: ImposterArt },
  [stopwatchInfo.id]: { info: stopwatchInfo, Phone: StopwatchPhone, Art: StopwatchArt },
  [jakarooInfo.id]: { info: jakarooInfo, Phone: JakarooPhone, Art: JakarooArt },
  [goalRushInfo.id]: { info: goalRushInfo, Phone: GoalRushPhone, Art: GoalRushArt },
  [tapRushInfo.id]: { info: tapRushInfo, Phone: TapRushPhone, Art: TapRushArt },
};
