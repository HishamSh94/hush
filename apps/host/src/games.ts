// The games the TV can show. Add new games here (and on the server and phone).
import type { ComponentType } from 'react';
import type { GameInfo, TvScreenProps } from '@hush/sdk';
import { clueCardInfo } from '@hush/game-clue-card/info';
import { ClueCardTv } from '@hush/game-clue-card/tv';
import { fakeFactsInfo } from '@hush/game-fake-facts/info';
import { FakeFactsTv } from '@hush/game-fake-facts/tv';
import { quickQuizInfo } from '@hush/game-quick-quiz/info';
import { QuickQuizTv } from '@hush/game-quick-quiz/tv';
import { quickTapInfo } from '@hush/game-quick-tap/info';
import { QuickTapTv } from '@hush/game-quick-tap/tv';
import { stopwatchInfo } from '@hush/game-stopwatch/info';
import { StopwatchTv } from '@hush/game-stopwatch/tv';

export interface TvGame {
  info: GameInfo;
  Tv: ComponentType<TvScreenProps<any>>;
}

export const TV_GAMES: Record<string, TvGame> = {
  [quickQuizInfo.id]: { info: quickQuizInfo, Tv: QuickQuizTv },
  [fakeFactsInfo.id]: { info: fakeFactsInfo, Tv: FakeFactsTv },
  [clueCardInfo.id]: { info: clueCardInfo, Tv: ClueCardTv },
  [stopwatchInfo.id]: { info: stopwatchInfo, Tv: StopwatchTv },
  [quickTapInfo.id]: { info: quickTapInfo, Tv: QuickTapTv },
};
