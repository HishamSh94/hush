// Play statistics on the server: counts only (no names, no addresses). Shown at /stats; each closed
// room also writes one "[stats]" line to the server log, which Render keeps after a restart.
// The numbers themselves start again from zero when the server restarts (no database yet).
import { createEndpoint } from '@colyseus/core';
import { PlayStats, parseJoinReport, statsPage, type RoomSummary } from '@hush/shared';
import { allowOriginFor, parseAllowedOrigins } from './origins.ts';

export const stats = new PlayStats();

const allowedOrigins = parseAllowedOrigins(process.env.ALLOWED_ORIGINS);

/** Most join reports accepted per hour (a little protection against someone flooding the counts). */
const REPORTS_PER_HOUR = 2000;
let reportWindow = { start: Date.now(), count: 0 };

export function acceptReport(now = Date.now()): boolean {
  if (now - reportWindow.start > 3_600_000) reportWindow = { start: now, count: 0 };
  return ++reportWindow.count <= REPORTS_PER_HOUR;
}

/** One log line per closed room (only counts and game ids). */
export function logRoom(room: RoomSummary) {
  stats.roomClosed(room);
  console.log(`[stats] room ${JSON.stringify(room)}`);
}

/** Phones send how joining went (once per page visit). Plain text JSON, so no CORS preflight is needed. */
export const joinReportEndpoint = createEndpoint('/stats/join', { method: 'POST' }, async (ctx) => {
  ctx.setHeader('Access-Control-Allow-Origin', allowOriginFor(ctx.request?.headers?.get?.('origin') ?? null, allowedOrigins));
  let body: unknown = ctx.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body.slice(0, 500));
    } catch {
      body = null;
    }
  }
  const report = parseJoinReport(body);
  if (report && acceptReport()) stats.joinReport(report);
  return ctx.json({ ok: true });
});

export const statsJsonEndpoint = createEndpoint('/stats.json', { method: 'GET' }, async (ctx) => ctx.json(stats.snapshot()));

export const statsPageEndpoint = createEndpoint('/stats', { method: 'GET' }, async () => {
  return new Response(statsPage(stats.snapshot()), { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
});

// The page itself is shared with the Cloudflare server (packages/shared/src/statsPage.ts).
export { statsPage } from '@hush/shared';
