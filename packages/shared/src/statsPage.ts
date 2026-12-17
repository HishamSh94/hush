// The play statistics page the owner opens in a browser (counts only, no names).
// Used by the Render server (play.hushparty.app/stats) and the Cloudflare server (hushparty.app/rooms/stats).
import type { StatsSnapshot } from './stats.ts';

const APP_NAME = 'Hush Party';

const goal = (value: number | null, ok: (v: number) => boolean, unit: string) =>
  value === null ? '<span class="none">not measured yet</span>' : `<b class="${ok(value) ? 'good' : 'bad'}">${value}${unit} ${ok(value) ? '✓ goal met' : '✗ below the goal'}</b>`;

/** A plain page the owner can open in any browser. */
export function statsPage(s: StatsSnapshot, since = 'Since the server last started'): string {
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
<p class="note">${since}: ${new Date(s.since).toUTCString()}. Counts only, no names.</p>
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
