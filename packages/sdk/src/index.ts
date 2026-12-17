// Game SDK, used by the TV and phone apps and by games' screens.
// - connection.ts: how the TV and phones talk to the server (the only file that knows about Colyseus).
// - game.ts: the interface every game's rules implement, and the engine (import from '@hush/sdk/game').
// - screens.ts: what the platform passes to a game's TV and phone screens.
// - testing.ts: test helper for game rules (import from '@hush/sdk/testing').

export * from './connection.ts';
export { reportProblem, startErrorReporting } from './errorReporting.ts';
export type { GameInfo, GameOption, GameOptionChoice, GameRules } from './game.ts';
export { gameName, gameTagline } from './game.ts';
export type { PhoneScreenProps, TvScreenProps } from './screens.ts';
