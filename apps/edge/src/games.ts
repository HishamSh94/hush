// The games the Cloudflare room server runs. Test: Stopwatch only (more are one line each).
import type { GameRules } from '@hush/sdk/game';
import { stopwatch } from '@hush/game-stopwatch/rules';

export const EDGE_GAMES: ReadonlyMap<string, GameRules> = new Map([[stopwatch.info.id, stopwatch]]);
