// A game's name and tagline in the room's language (English when a game has no Arabic yet).
import type { GameInfo } from '@hush/sdk';
import type { RoomLanguage } from '@hush/shared';

export const gameName = (info: GameInfo, language: RoomLanguage) => (language === 'ar' && info.ar ? info.ar.name : info.name);
export const gameTagline = (info: GameInfo, language: RoomLanguage) =>
  language === 'ar' && info.ar ? info.ar.tagline : info.tagline;
