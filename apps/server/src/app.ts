// Builds the game server (without starting it), so tests can start their own copy.
import { createEndpoint, createRouter, defineRoom, defineServer } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { APP_NAME, type ServerHealth } from '@hush/shared';
import { findLanAddress } from './lanAddress.ts';
import { PartyRoom } from './rooms/PartyRoom.ts';

const health = createEndpoint('/', { method: 'GET' }, async (ctx) => {
  const body: ServerHealth = {
    name: `${APP_NAME} server`,
    status: 'ok',
    time: new Date().toISOString(),
    lanAddress: findLanAddress(),
  };
  // The TV and phone pages run on other ports, so allow them to read this.
  ctx.setHeader('Access-Control-Allow-Origin', '*');
  return ctx.json(body);
});

export function createGameServer() {
  return defineServer({
    transport: new WebSocketTransport(),
    rooms: {
      party: defineRoom(PartyRoom),
    },
    routes: createRouter({ health }),
  });
}
