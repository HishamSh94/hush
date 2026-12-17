// The games the TV can show. Add new games here (and on the server and phone).
import type { ComponentType } from 'react';
import type { GameInfo, TvScreenProps } from '@hush/sdk';
import { clueCardInfo } from '@hush/game-clue-card/info';
import { ClueCardTv } from '@hush/game-clue-card/tv';
import { ClueCardArt } from '@hush/game-clue-card/art';
import { fakeFactsInfo } from '@hush/game-fake-facts/info';
import { FakeFactsTv } from '@hush/game-fake-facts/tv';
import { FakeFactsArt } from '@hush/game-fake-facts/art';
import { quickQuizInfo } from '@hush/game-quick-quiz/info';
import { QuickQuizTv } from '@hush/game-quick-quiz/tv';
import { QuickQuizArt } from '@hush/game-quick-quiz/art';
import { tapRushInfo } from '@hush/game-tap-rush/info';
import { TapRushTv } from '@hush/game-tap-rush/tv';
import { TapRushArt } from '@hush/game-tap-rush/art';
import { stopwatchInfo } from '@hush/game-stopwatch/info';
import { StopwatchTv } from '@hush/game-stopwatch/tv';
import { StopwatchArt } from '@hush/game-stopwatch/art';
import { jakarooInfo } from '@hush/game-jakaroo/info';
import { JakarooTv } from '@hush/game-jakaroo/tv';
import { JakarooArt } from '@hush/game-jakaroo/art';
import { goalRushInfo } from '@hush/game-goal-rush/info';
import { GoalRushTv } from '@hush/game-goal-rush/tv';
import { GoalRushArt } from '@hush/game-goal-rush/art';
import { imposterInfo } from '@hush/game-imposter/info';
import { ImposterTv } from '@hush/game-imposter/tv';
import { ImposterArt } from '@hush/game-imposter/art';

export interface TvGame {
  info: GameInfo;
  /** The game's picture (game grid on the phone, slideshow on the TV). */
  Art: ComponentType;
  Tv: ComponentType<TvScreenProps<any>>;
}

export const TV_GAMES: Record<string, TvGame> = {
  [quickQuizInfo.id]: { info: quickQuizInfo, Tv: QuickQuizTv, Art: QuickQuizArt },
  [fakeFactsInfo.id]: { info: fakeFactsInfo, Tv: FakeFactsTv, Art: FakeFactsArt },
  [clueCardInfo.id]: { info: clueCardInfo, Tv: ClueCardTv, Art: ClueCardArt },
  [imposterInfo.id]: { info: imposterInfo, Tv: ImposterTv, Art: ImposterArt },
  [stopwatchInfo.id]: { info: stopwatchInfo, Tv: StopwatchTv, Art: StopwatchArt },
  [jakarooInfo.id]: { info: jakarooInfo, Tv: JakarooTv, Art: JakarooArt },
  [goalRushInfo.id]: { info: goalRushInfo, Tv: GoalRushTv, Art: GoalRushArt },
  [tapRushInfo.id]: { info: tapRushInfo, Tv: TapRushTv, Art: TapRushArt },
};
