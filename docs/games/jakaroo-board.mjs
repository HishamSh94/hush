// Draws the marble board (Pop Party style) from its layout: 76 track squares, 4 safe lanes, 4 home pockets.
import fs from 'node:fs';

const C = { cream: '#fff1cc', paper: '#fff', butter: '#ffe9a8', ink: '#2a1b5c', soft: '#5b4e86', faint: '#8a7fb0' };
const TONE = ['#ff6b5b', '#2ec4b6', '#ffc93c', '#b9a6ff']; // seats 1-4: coral, teal, yellow, lavender
const CX = 500, CY = 500, S = 40; // centre, spacing between holes

// Arm q points outward at angle: 0 top, 1 right, 2 bottom, 3 left (clockwise).
// Local frame: u = sideways (-1 left, +1 right when facing outward), r = distance from centre.
function at(q, u, r) {
  const a = (q * Math.PI) / 2; // rotate clockwise
  const x = u * S, y = -r; // top arm
  return [CX + x * Math.cos(a) - y * Math.sin(a), CY + x * Math.sin(a) + y * Math.cos(a)];
}
const RS = [190, 230, 270, 310, 350, 390, 430]; // column holes, inner to outer

// Track, clockwise. Per arm 19 squares: 0-6 up the left column, 7 the tip (entry to the safe lane),
// 8-14 down the right column (14 = this seat's Base), 15-18 around the centre to the next arm.
const track = [];
for (let q = 0; q < 4; q++) {
  for (const r of RS) track.push({ q, p: at(q, -1, r) });
  track.push({ q, p: at(q, 0, 430), tip: true });
  for (const r of [...RS].reverse()) track.push({ q, p: at(q, 1, r) });
  const from = at(q, 1, 190), to = at((q + 1) % 4, -1, 190);
  for (let i = 1; i <= 4; i++) {
    const t = i / 5;
    // a slight outward bow so the corner follows the round centre
    const mx = from[0] + (to[0] - from[0]) * t, my = from[1] + (to[1] - from[1]) * t;
    const dx = mx - CX, dy = my - CY, d = Math.hypot(dx, dy), bow = 18 * Math.sin(Math.PI * t);
    track.push({ q, p: [mx + (dx / d) * bow, my + (dy / d) * bow] });
  }
}
const base = (q) => q * 19 + 14;
const lane = (q) => [390, 350, 310, 270].map((r) => at(q, 0, r)); // safe 1 (first) to 4 (deepest)
function pocket(q) { // home, in the corner after the arm
  const a = (q * Math.PI) / 2 + Math.PI / 4;
  return [CX + 330 * Math.sin(a), CY - 330 * Math.cos(a)];
}

let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="1000" height="1000">
<defs><radialGradient id="shine" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
<circle cx="${CX + 12}" cy="${CY + 14}" r="480" fill="${C.ink}"/>
<circle cx="${CX}" cy="${CY}" r="480" fill="${C.butter}" stroke="${C.ink}" stroke-width="8"/>
<circle cx="${CX}" cy="${CY}" r="452" fill="none" stroke="${C.ink}" stroke-width="2" stroke-dasharray="2 12" stroke-linecap="round" opacity=".35"/>
`;
// centre octagon
const oct = Array.from({ length: 8 }, (_, i) => {
  const a = (i * Math.PI) / 4 + Math.PI / 8;
  return `${(CX + 135 * Math.cos(a)).toFixed(1)},${(CY + 135 * Math.sin(a)).toFixed(1)}`;
}).join(' ');
svg += `<polygon points="${oct}" fill="${C.cream}" stroke="${C.ink}" stroke-width="6" stroke-linejoin="round"/>\n`;
// played card in the centre
svg += `<g transform="translate(${CX} ${CY}) rotate(-8)"><rect x="-44" y="-62" width="88" height="124" rx="12" fill="${C.ink}" transform="translate(6 7)"/><rect x="-44" y="-62" width="88" height="124" rx="12" fill="${C.paper}" stroke="${C.ink}" stroke-width="5"/><text x="0" y="14" text-anchor="middle" font-family="Arial Rounded MT Bold, Arial, sans-serif" font-weight="800" font-size="56" fill="${TONE[0]}">7</text><text x="-30" y="-36" font-family="sans-serif" font-weight="800" font-size="20" fill="${TONE[0]}">♥</text></g>\n`;

// pockets (home)
for (let q = 0; q < 4; q++) {
  const [x, y] = pocket(q);
  svg += `<circle cx="${x + 6}" cy="${y + 7}" r="62" fill="${C.ink}"/><circle cx="${x}" cy="${y}" r="62" fill="${TONE[q]}" stroke="${C.ink}" stroke-width="6"/>\n`;
}
// track holes
track.forEach((t, i) => {
  const [x, y] = t.p, q = t.q, isBase = i === base(q);
  if (isBase) svg += `<circle cx="${x}" cy="${y}" r="21" fill="${TONE[q]}" stroke="${C.ink}" stroke-width="5"/>`;
  else svg += `<circle cx="${x}" cy="${y}" r="13" fill="${t.tip ? C.cream : C.paper}" stroke="${C.ink}" stroke-width="${t.tip ? 5 : 4}"/>`;
});
svg += '\n';
// direction arrows (clockwise) next to each arm's tip
for (let q = 0; q < 4; q++) {
  const [x1, y1] = at(q, -0.75, 468), [x2, y2] = at(q, 0.75, 468);
  svg += `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${C.ink}" stroke-width="4" stroke-linecap="round" opacity=".5"/>`;
  const [ax, ay] = at(q, 0.45, 476), [bx, by] = at(q, 0.45, 460);
  svg += `<path d="M${ax} ${ay} L${x2} ${y2} L${bx} ${by}" fill="none" stroke="${C.ink}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" opacity=".5"/>\n`;
}
// safe lanes
for (let q = 0; q < 4; q++) {
  for (const [x, y] of lane(q)) svg += `<circle cx="${x}" cy="${y}" r="15" fill="${TONE[q]}" stroke="${C.ink}" stroke-width="4" opacity=".55"/><circle cx="${x}" cy="${y}" r="15" fill="none" stroke="${C.ink}" stroke-width="4"/>`;
  svg += '\n';
}

function marble([x, y], q, n, r = 19) {
  return `<g><circle cx="${x + 3}" cy="${y + 4}" r="${r}" fill="${C.ink}"/><circle cx="${x}" cy="${y}" r="${r}" fill="${TONE[q]}" stroke="${C.ink}" stroke-width="4"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#shine)"/><text x="${x}" y="${y + 7}" text-anchor="middle" font-family="Arial Rounded MT Bold, Arial, sans-serif" font-weight="800" font-size="${r * 0.95}" fill="${C.ink}">${n}</text></g>`;
}
// An example position: some marbles home, some out, one in safe.
const example = {
  0: { home: [3, 4], track: [[base(0), 1], [40, 2]] },
  1: { home: [2, 3, 4], track: [[61, 1]] },
  2: { home: [1, 3, 4], safe: [[3, 2]] },
  3: { home: [1, 2], track: [[base(3), 3], [10, 4]] },
};
for (let q = 0; q < 4; q++) {
  const [px, py] = pocket(q), e = example[q];
  const spots = [[-22, -22], [22, -22], [-22, 22], [22, 22]];
  spots.forEach(([dx, dy], i) => {
    if (e.home.includes(i + 1)) svg += marble([px + dx, py + dy], q, i + 1, 18);
    else svg += `<circle cx="${px + dx}" cy="${py + dy}" r="12" fill="${C.ink}" opacity=".25"/>`;
  });
  for (const [i, n] of e.track ?? []) svg += marble(track[i].p, q, n);
  for (const [s, n] of e.safe ?? []) svg += marble(lane(q)[s], q, n);
  svg += '\n';
}
svg += '</svg>\n';
// Run from the project folder: node docs/games/jakaroo-board.mjs
fs.mkdirSync('docs/games', { recursive: true });
fs.writeFileSync('docs/games/jakaroo-board.svg', svg);
console.log('track squares:', track.length, '· Base to own safe entry:', (19 - 14) + 3 * 19 + 7, 'steps');
