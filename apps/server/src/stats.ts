// Play statistics on the server: counts only (no names, no addresses). Shown at /stats; each closed
// room also writes one "[stats]" line to the server log, which Render keeps after a restart.
// The numbers themselves start again from zero when the server restarts (no database yet).
import { createEndpoint } from '@colyseus/core';
import { APP_NAME, PlayStats, parseJoinReport, type RoomSummary, type StatsSnapshot } from '@hush/shared';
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

const goal = (value: number | null, ok: (v: number) => boolean, unit: string) =>
  value === null ? '<span class="none">not measured yet</span>' : `<b class="${ok(value) ? 'good' : 'bad'}">${value}${unit} ${ok(value) ? '✓ goal met' : '✗ below the goal'}</b>`;

/** A plain page the owner can open in any browser. */
export function statsPage(s: StatsSnapshot): string {
  const games = Object.entries(s.games)
    .sort((a, b) => b[1].started - a[1].started)
    .map(([id, g]) => `<tr><td>${id}</td><td>${g.started}</td><td>${g.finished}</td><td>${g.stopped}</td><td>${g.crashed}</td></tr>`)
    .join('');
  const list = (map: Record<string, number>) =>
    Object.entries(map)
      .map(([k, v]) => `${k.replace(/_/g, ' ').toLowerCase()}: ${v}`)
      .join(', ') || 'none';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${APP_NAME} statistics</title><style>
body{font:16px/1.5 system-ui,sans-serif;max-width:760px;margin:24px auto;padding:0 16px;background:#fff1cc;color:#2a1b5c}
h1{margin:0 0 4px}h2{margin:28px 0 8px}table{border-collapse:collapse;width:100%}td,th{padding:6px 10px;border-bottom:1px solid #8a7fb0;text-align:left}
.good{color:#2a1b5c}.bad{color:#8f1022}.none{color:#5b4e86}.note{color:#5b4e86}</style></head><body>
<h1>${APP_NAME} statistics</h1>
<p class="note">Since the server last started: ${new Date(s.since).toUTCString()}. Counts only, no names.</p>
<h2>Phase 1 goals</h2><table>
<tr><td>Join success (goal: above 95%)</td><td>${goal(s.joins.successPercent, (v) => v > 95, '%')}</td></tr>
<tr><td>Median time to join (goal: under 20 s)</td><td>${goal(s.joins.medianSeconds, (v) => v < 20, ' s')}</td></tr>
<tr><td>Reconnect after a drop (goal: above 90%)</td><td>${goal(s.reconnect.percent, (v) => v > 90, '%')}</td></tr></table>
<h2>Rooms</h2><table>
<tr><td>Rooms opened</td><td>${s.rooms.opened}</td></tr>
<tr><td>Rooms closed / with players</td><td>${s.rooms.closed} / ${s.rooms.withPlayers}</td></tr>
<tr><td>Players per room (median)</td><td>${s.rooms.medianPlayers ?? '–'}</td></tr>
<tr><td>Party length (median minutes)</td><td>${s.rooms.medianMinutes ?? '–'}</td></tr></table>
<h2>Games</h2><table><tr><th>Game</th><th>Started</th><th>Finished</th><th>Stopped early</th><th>Crashed</th></tr>${games || '<tr><td colspan="5">No games yet</td></tr>'}</table>
<h2>Joining</h2><table>
<tr><td>Phones that joined / gave up</td><td>${s.joins.joined} / ${s.joins.gaveUp}</td></tr>
<tr><td>Needed more than one try</td><td>${s.joins.retried}</td></tr>
<tr><td>Problems phones saw</td><td>${list(s.joins.problems)}</td></tr>
<tr><td>Server: joins accepted / refused</td><td>${s.joins.accepted} / ${list(s.joins.refused)}</td></tr></table>
<h2>Reconnecting</h2><table>
<tr><td>Phones that lost connection</td><td>${s.reconnect.drops}</td></tr>
<tr><td>Came back / lost their seat</td><td>${s.reconnect.back} / ${s.reconnect.lost}</td></tr></table>
</body></html>`;
}
