// The games a phone can play. Add new games here (and on the server and TV).
import type { ComponentType } from 'react';
import type { GameInfo, PhoneScreenProps } from '@hush/sdk';
import { quickTapInfo } from '@hush/game-quick-tap/info';
import { QuickTapPhone } from '@hush/game-quick-tap/phone';

export interface PhoneGame {
  info: GameInfo;
  Phone: ComponentType<PhoneScreenProps<any, any>>;
}

export const PHONE_GAMES: Record<string, PhoneGame> = {
  [quickTapInfo.id]: { info: quickTapInfo, Phone: QuickTapPhone },
};
