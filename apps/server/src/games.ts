// Every game the server can run. Add new games here.
import type { GameRules } from '@hush/sdk/game';
import { quickTap } from '@hush/game-quick-tap/rules';

export const GAMES = new Map<string, GameRules>([[quickTap.info.id, quickTap]]);
