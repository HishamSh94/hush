// Builds the game server (without starting it), so tests can start their own copy.
import { createEndpoint, createRouter, defineRoom, defineServer, matchMaker } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { APP_NAME, type ServerHealth } from '@hush/shared';
import { findLanAddress } from './lanAddress.ts';
import { allowOriginFor, parseAllowedOrigins } from './origins.ts';
import { PartyRoom } from './rooms/PartyRoom.ts';
import { joinReportEndpoint, statsJsonEndpoint, statsPageEndpoint } from './stats.ts';

/** Online: our own website(s). At home: null, anyone on the Wi-Fi. */
const allowedOrigins = parseAllowedOrigins(process.env.ALLOWED_ORIGINS);
const online = allowedOrigins !== null;

// Joining and creating rooms: only pages from our own website may ask (browsers check this).
const colyseusCors = matchMaker.controller.getCorsHeaders.bind(matchMaker.controller);
matchMaker.controller.getCorsHeaders = (headers: Headers) => ({
  ...colyseusCors(headers),
  'Access-Control-Allow-Origin': allowOriginFor(headers.get('origin'), allowedOrigins),
  Vary: 'Origin',
});

const health = createEndpoint('/', { method: 'GET' }, async (ctx) => {
  const body: ServerHealth = {
    name: `${APP_NAME} server`,
    status: 'ok',
    time: new Date().toISOString(),
    // Only at home: the PC's Wi-Fi address (for the QR code). Online it's private.
    lanAddress: online ? null : findLanAddress(),
  };
  // The TV and phone pages live on another address, so allow them to read this.
  ctx.setHeader('Access-Control-Allow-Origin', allowOriginFor(ctx.request?.headers?.get?.('origin') ?? null, allowedOrigins));
  return ctx.json(body);
});

export function createGameServer() {
  return defineServer({
    transport: new WebSocketTransport(),
    rooms: {
      party: defineRoom(PartyRoom),
    },
    routes: createRouter({ health, statsPageEndpoint, statsJsonEndpoint, joinReportEndpoint }),
  });
}
