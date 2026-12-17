// The games the TV can show. Add new games here (and on the server and phone).
import type { ComponentType } from 'react';
import type { GameInfo, TvScreenProps } from '@hush/sdk';
import { clueCardInfo } from '@hush/game-clue-card/info';
import { ClueCardTv } from '@hush/game-clue-card/tv';
import { fakeFactsInfo } from '@hush/game-fake-facts/info';
import { FakeFactsTv } from '@hush/game-fake-facts/tv';
import { quickQuizInfo } from '@hush/game-quick-quiz/info';
import { QuickQuizTv } from '@hush/game-quick-quiz/tv';
import { tapRushInfo } from '@hush/game-tap-rush/info';
import { TapRushTv } from '@hush/game-tap-rush/tv';
import { stopwatchInfo } from '@hush/game-stopwatch/info';
import { StopwatchTv } from '@hush/game-stopwatch/tv';
import { jakarooInfo } from '@hush/game-jakaroo/info';
import { JakarooTv } from '@hush/game-jakaroo/tv';
import { goalRushInfo } from '@hush/game-goal-rush/info';
import { GoalRushTv } from '@hush/game-goal-rush/tv';
import { imposterInfo } from '@hush/game-imposter/info';
import { ImposterTv } from '@hush/game-imposter/tv';

export interface TvGame {
  info: GameInfo;
  Tv: ComponentType<TvScreenProps<any>>;
}

export const TV_GAMES: Record<string, TvGame> = {
  [quickQuizInfo.id]: { info: quickQuizInfo, Tv: QuickQuizTv },
  [fakeFactsInfo.id]: { info: fakeFactsInfo, Tv: FakeFactsTv },
  [clueCardInfo.id]: { info: clueCardInfo, Tv: ClueCardTv },
  [imposterInfo.id]: { info: imposterInfo, Tv: ImposterTv },
  [stopwatchInfo.id]: { info: stopwatchInfo, Tv: StopwatchTv },
  [jakarooInfo.id]: { info: jakarooInfo, Tv: JakarooTv },
  [goalRushInfo.id]: { info: goalRushInfo, Tv: GoalRushTv },
  [tapRushInfo.id]: { info: tapRushInfo, Tv: TapRushTv },
};
