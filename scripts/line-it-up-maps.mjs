// Makes the country shapes of Line It Up's map rounds (games/line-it-up/src/data/shapes.json).
// Source: countries-10m.json from the npm package world-atlas 2.0.2 (ISC licence, Michael Bostock), made from Natural Earth
// (public domain). Only needed to add a country: node scripts/line-it-up-maps.mjs <countries-10m.json>
// No countries whose borders are disputed or drawn differently from place to place.
import fs from 'node:fs';

// Our name -> ISO number(s). `near`: how far from the mainland islands still count, as a part of its size.
const COUNTRIES = {
  italy: 380, australia: '036', uk: 826, japan: [392, 0.6], brazil: '076', 'south-africa': 710,
  egypt: 818, saudi: 682, iraq: 368, jordan: 400, tunisia: 788, oman: 512,
  algeria: '012', lebanon: 422, yemen: 887, qatar: 634, kuwait: 414, mauritania: 478,
  libya: 434, emirates: 784, sudan: 729, bahrain: '048', somalia: 706, djibouti: 262,
  france: 250, spain: 724, greece: [300, 0.5], portugal: 620, germany: 276, poland: 616,
  norway: 578, sweden: 752, finland: 246, denmark: [208, 0.8], iceland: 352, ireland: 372,
  switzerland: 756, netherlands: 528, croatia: 191, austria: '040', romania: 642, czechia: 203,
  turkey: 792, iran: 364, vietnam: 704, thailand: 764, philippines: [608, 1.5], mongolia: 496,
  'sri-lanka': 144, 'south-korea': 410, afghanistan: '004', nepal: 524, malaysia: [458, 3], kazakhstan: 398,
  madagascar: 450, nigeria: 566, ethiopia: 231, kenya: 404, senegal: 686, ghana: 288,
  argentina: '032', chile: 152, peru: 604, colombia: 170, venezuela: 862, paraguay: 600,
};
const W = 120;
const H = 80;
const topo = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const { scale, translate } = topo.transform;
const arcs = topo.arcs.map((arc) => { let x = 0; let y = 0; return arc.map(([dx, dy]) => [(x += dx) * scale[0] + translate[0], (y += dy) * scale[1] + translate[1]]); });
const ring = (ids) => ids.flatMap((i, k) => { const a = i < 0 ? [...arcs[~i]].reverse() : arcs[i]; return k ? a.slice(1) : a; });
const mercator = ([lon, lat]) => [(lon * Math.PI) / 180, -Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))];
const area = (r) => Math.abs(r.reduce((s, [x, y], i) => { const [a, b] = r[(i + 1) % r.length]; return s + x * b - a * y; }, 0) / 2);
const box = (pts) => pts.reduce(([a, b, c, d], [x, y]) => [Math.min(a, x), Math.min(b, y), Math.max(c, x), Math.max(d, y)], [Infinity, Infinity, -Infinity, -Infinity]);
/** Douglas-Peucker: leaves out points that change the line by less than `limit`. */
function simpler(pts, limit) {
  if (pts.length < 3) return pts;
  const [[ax, ay], [bx, by]] = [pts[0], pts.at(-1)];
  const length = Math.hypot(bx - ax, by - ay);
  let far = 0; let at = 0;
  pts.forEach(([x, y], i) => { const d = length ? Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / length : Math.hypot(x - ax, y - ay); if (d > far) { far = d; at = i; } });
  return far > limit ? [...simpler(pts.slice(0, at + 1), limit).slice(0, -1), ...simpler(pts.slice(at), limit)] : [pts[0], pts.at(-1)];
}
const shapes = {};
for (const [name, value] of Object.entries(COUNTRIES)) {
  const [id, near] = Array.isArray(value) ? value : [value, 0.15];
  const g = topo.objects.countries.geometries.find((x) => x.id === String(id));
  // Somaliland is a separate entry in the source; the UN map shows one Somalia.
  const parts = name === 'somalia' ? [g, topo.objects.countries.geometries.find((x) => x.properties.name === 'Somaliland')] : [g];
  let polygons = parts.flatMap((g) => (g.type === 'Polygon' ? [g.arcs] : g.arcs)).map((p) => p.map((r) => ring(r).map(mercator)));
  polygons.sort((a, b) => area(b[0]) - area(a[0]));
  const [x0, y0, x1, y1] = box(polygons[0][0]);
  const reach = near * Math.max(x1 - x0, y1 - y0);
  polygons = polygons.filter((p) => { const [a, b, c, d] = box(p[0]); const x = (a + c) / 2; const y = (b + d) / 2; return x > x0 - reach && x < x1 + reach && y > y0 - reach && y < y1 + reach && area(p[0]) > area(polygons[0][0]) * 0.001; });
  const [l, t, r, b] = box(polygons.flatMap((p) => p[0]));
  const k = Math.min((W - 8) / (r - l), (H - 8) / (b - t));
  const place = ([x, y]) => [(x - l) * k + (W - (r - l) * k) / 2, (y - t) * k + (H - (b - t) * k) / 2];
  const d = polygons.flat().map((q) => { const pts = q.map(place); const half = pts.length >> 1; return [...simpler(pts.slice(0, half + 1), 0.4).slice(0, -1), ...simpler(pts.slice(half), 0.4).slice(0, -1)]; })
    .filter((q) => q.length > 2).map((q) => `M${q.map(([x, y]) => `${+x.toFixed(1)} ${+y.toFixed(1)}`).join('L')}z`).join('');
  shapes[name] = d;
}
fs.writeFileSync(new URL('../games/line-it-up/src/data/shapes.json', import.meta.url), `{\n${Object.entries(shapes).map(([n, d]) => `  ${JSON.stringify(n)}: ${JSON.stringify(d)}`).join(',\n')}\n}\n`);
console.log(Object.keys(shapes).length, 'countries', Object.values(shapes).join('').length, 'characters, longest', Math.max(...Object.values(shapes).map((x) => x.length)));
