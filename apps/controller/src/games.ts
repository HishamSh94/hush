// The games a phone can play. Add new games here (and on the server and TV).
import type { ComponentType } from 'react';
import type { GameInfo, PhoneScreenProps } from '@hush/sdk';
import { clueCardInfo } from '@hush/game-clue-card/info';
import { ClueCardPhone } from '@hush/game-clue-card/phone';
import { fakeFactsInfo } from '@hush/game-fake-facts/info';
import { FakeFactsPhone } from '@hush/game-fake-facts/phone';
import { quickQuizInfo } from '@hush/game-quick-quiz/info';
import { QuickQuizPhone } from '@hush/game-quick-quiz/phone';
import { tapRushInfo } from '@hush/game-tap-rush/info';
import { TapRushPhone } from '@hush/game-tap-rush/phone';
import { stopwatchInfo } from '@hush/game-stopwatch/info';
import { StopwatchPhone } from '@hush/game-stopwatch/phone';

export interface PhoneGame {
  info: GameInfo;
  Phone: ComponentType<PhoneScreenProps<any, any>>;
}

export const PHONE_GAMES: Record<string, PhoneGame> = {
  [quickQuizInfo.id]: { info: quickQuizInfo, Phone: QuickQuizPhone },
  [fakeFactsInfo.id]: { info: fakeFactsInfo, Phone: FakeFactsPhone },
  [clueCardInfo.id]: { info: clueCardInfo, Phone: ClueCardPhone },
  [stopwatchInfo.id]: { info: stopwatchInfo, Phone: StopwatchPhone },
  [tapRushInfo.id]: { info: tapRushInfo, Phone: TapRushPhone },
};
