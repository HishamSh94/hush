// The games the TV can show. Add new games here (and on the server and phone).
import type { ComponentType } from 'react';
import type { GameInfo, TvScreenProps } from '@hush/sdk';
import { quickQuizInfo } from '@hush/game-quick-quiz/info';
import { QuickQuizTv } from '@hush/game-quick-quiz/tv';
import { quickTapInfo } from '@hush/game-quick-tap/info';
import { QuickTapTv } from '@hush/game-quick-tap/tv';

export interface TvGame {
  info: GameInfo;
  Tv: ComponentType<TvScreenProps<any>>;
}

export const TV_GAMES: Record<string, TvGame> = {
  [quickQuizInfo.id]: { info: quickQuizInfo, Tv: QuickQuizTv },
  [quickTapInfo.id]: { info: quickTapInfo, Tv: QuickTapTv },
};
