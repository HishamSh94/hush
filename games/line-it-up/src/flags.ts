// Flags for Line It Up, drawn by us as small pictures (30 x 20) after the official descriptions. On the server only:
// the screens get the picture, never the name of the country, so nobody can look the answer up.
const rect = (x: number, y: number, w: number, h: number, c: string) => `<path fill="${c}" d="M${x} ${y}h${w}v${h}h${-w}z"/>`;
const shape = (d: string, c: string) => `<path fill="${c}" d="${d}"/>`;
const circle = (x: number, y: number, r: number, c: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const all = (c: string) => rect(0, 0, 30, 20, c);
type Stripe = string | [string, number];
const stripes = (list: Stripe[], size: number, draw: (at: number, length: number, c: string) => string) => {
  const parts = list.map((s) => (typeof s === 'string' ? ([s, 1] as const) : s));
  const total = parts.reduce((sum, [, n]) => sum + n, 0);
  let at = 0;
  return parts.map(([c, n]) => { const length = (size * n) / total; const out = draw(at, length, c); at += length; return out; }).join('');
};
/** Stripes from top to bottom. */
const rows = (...list: Stripe[]) => stripes(list, 20, (at, n, c) => rect(0, at, 30, n, c));
/** Stripes from the pole outwards. */
const columns = (...list: Stripe[]) => stripes(list, 30, (at, n, c) => rect(at, 0, n, 20, c));
const points = (x: number, y: number, r: number, n: number, inner: number, turn: number) =>
  Array.from({ length: n * 2 }, (_, i) => {
    const a = turn - Math.PI / 2 + (i * Math.PI) / n;
    const d = i % 2 ? r * inner : r;
    return `${(x + d * Math.cos(a)).toFixed(2)} ${(y + d * Math.sin(a)).toFixed(2)}`;
  }).join('L');
const star = (x: number, y: number, r: number, c: string, n = 5, inner = 0.382, turn = 0) => shape(`M${points(x, y, r, n, inner, turn)}z`, c);
/** A crescent: a disc, with another one in the background's colour over it. */
const moon = (x: number, y: number, r: number, c: string, under: string, dx: number, r2: number, dy = 0) => circle(x, y, r, c) + circle(x + dx, y + dy, r2, under);
const triangle = (width: number, c: string) => shape(`M0 0L${width} 10L0 20z`, c);
const nordic = (ground: string, cross: string, inner?: string) =>
  all(ground) + rect(8, 0, 5, 20, cross) + rect(0, 7.5, 30, 5, cross) + (inner ? rect(9.3, 0, 2.4, 20, inner) + rect(0, 8.8, 30, 2.4, inner) : '');
/** White at the pole with a zigzag edge: Qatar and Bahrain. */
const zigzag = (ground: string, teeth: number, inner: number, outer: number) =>
  all(ground) + shape(`M0 0H${inner}${Array.from({ length: teeth }, (_, i) => `L${outer} ${((i + 0.5) * 20) / teeth}L${inner} ${((i + 1) * 20) / teeth}`).join('')}H0z`, '#fff');
const saltire = (c: string, width: number) => `<path stroke="${c}" stroke-width="${width}" d="M0 0L30 20M30 0L0 20"/>`;

const W = '#fff';
const K = '#000';
const FLAGS: Record<string, string> = {
  japan: all(W) + circle(15, 10, 6, '#bc002d'),
  china: all('#ee1c25') + star(5, 5, 3, '#ff0') + ([[10, 2], [12, 4], [12, 7], [10, 9]] as const).map(([x, y]) => star(x, y, 1, '#ff0', 5, 0.382, Math.atan2(5 - y, 5 - x) + Math.PI / 2)).join(''),
  vietnam: all('#da251d') + star(15, 10, 6, '#ff0'),
  indonesia: rows('#e70011', W),
  bangladesh: all('#006a4e') + circle(13.5, 10, 6.6, '#f42a41'),
  myanmar: rows('#fecb00', '#34b233', '#ea2839') + star(15, 10.8, 7, W),
  turkey: all('#e30a17') + moon(10, 10, 5, W, '#e30a17', 1.25, 4) + star(16.1, 10, 2.5, W, 5, 0.382, -Math.PI / 2),
  pakistan: all('#01411c') + rect(0, 0, 7.5, 20, W) + moon(18.5, 10.3, 5.6, W, '#01411c', 1.5, 5, -1.4) + star(21.5, 6.8, 2, W, 5, 0.382, 0.6),
  thailand: rows('#a51931', W, ['#2d2a4a', 2], W, '#a51931'),
  armenia: rows('#d90012', '#0033a0', '#f2a800'),
  laos: rows('#ce1126', ['#002868', 2], '#ce1126') + circle(15, 10, 4, W),
  palau: all('#0099ff') + circle(13, 10, 6, '#ff0'),
  italy: columns('#009246', W, '#ce2b37'),
  france: columns('#002395', W, '#ed2939'),
  germany: rows(K, '#d00', '#ffce00'),
  switzerland: all('#d52b1e') + rect(13, 4, 4, 12, W) + rect(9, 8, 12, 4, W),
  poland: rows(W, '#dc143c'),
  uk:
    all('#012169') + saltire(W, 4) +
    shape('M0 0L15 10H12.6L0 1.6zM30 0L15 10V8.4L27.6 0zM30 20L15 10H17.4L30 18.4zM0 20L15 10V11.6L2.4 20z', '#c8102e') +
    rect(11.7, 0, 6.6, 20, W) + rect(0, 6.7, 30, 6.6, W) + rect(13, 0, 4, 20, '#c8102e') + rect(0, 8, 30, 4, '#c8102e'),
  sweden: nordic('#006aa7', '#fecc00'),
  denmark: nordic('#c8102e', W),
  norway: nordic('#ba0c2f', W, '#00205b'),
  finland: nordic(W, '#003580'),
  iceland: nordic('#02529c', W, '#dc1e35'),
  estonia: rows('#0072ce', K, W),
  emirates: rows('#00732f', W, K) + rect(0, 0, 7.5, 20, '#f00'),
  kuwait: rows('#007a3d', W, '#ce1126') + shape('M0 0L7.5 6.67V13.33L0 20z', K),
  qatar: zigzag('#8a1538', 9, 8.5, 11.5),
  bahrain: zigzag('#ce1126', 5, 7.5, 12),
  jordan: rows(K, W, '#007a3d') + triangle(15, '#ce1126') + star(5, 10, 1.7, W, 7, 0.45),
  sudan: rows('#d21034', W, K) + triangle(10, '#007229'),
  palestine: rows(K, W, '#009736') + triangle(10, '#ee2a35'),
  tunisia: all('#e70013') + circle(15, 10, 5, W) + moon(15.4, 10, 3.75, '#e70013', W, 1, 3) + star(16.6, 10, 2.1, '#e70013', 5, 0.382, -Math.PI / 2),
  algeria: columns('#006233', W) + `<path fill="#d21034" d="M18.6 6.6A5 5 0 1 0 18.6 13.4A4 4 0 1 1 18.6 6.6z"/>` + star(17.4, 10, 2.3, '#d21034', 5, 0.382, -Math.PI / 2),
  morocco: all('#c1272d') + `<path fill="none" stroke="#006233" stroke-width=".9" d="M15 4.6L18.17 14.37L9.86 8.33H20.14L11.83 14.37z"/>`,
  libya: rows('#e70013', [K, 2], '#239e46') + moon(14.4, 10, 2.6, W, K, 0.9, 2.2) + star(17.3, 10, 1.4, W, 5, 0.382, -Math.PI / 2),
  somalia: all('#4189dd') + star(15, 10, 5.2, W),
  nigeria: columns('#008751', W, '#008751'),
  senegal: columns('#00853f', '#fdef42', '#e31b23') + star(15, 10, 3.3, '#00853f'),
  ghana: rows('#ce1126', '#fcd116', '#006b3f') + star(15, 10, 3.4, K),
  cameroon: columns('#007a5e', '#ce1126', '#fcd116') + star(15, 10, 3.2, '#fcd116'),
  'ivory-coast': columns('#f77f00', W, '#009e60'),
  gabon: rows('#009e60', '#fcd116', '#3a75c4'),
  russia: rows(W, '#0039a6', '#d52b1e'),
  belgium: columns(K, '#fdda24', '#ef3340'),
  austria: rows('#ed2939', W, '#ed2939'),
  hungary: rows('#ce2939', W, '#477050'),
  bulgaria: rows(W, '#00966e', '#d62612'),
  monaco: rows('#ce1126', W),
  greece: rows('#0d5eaf', W, '#0d5eaf', W, '#0d5eaf', W, '#0d5eaf', W, '#0d5eaf') + rect(0, 0, 11.11, 11.11, '#0d5eaf') + rect(4.44, 0, 2.22, 11.11, W) + rect(0, 4.44, 11.11, 2.22, W),
  ireland: columns('#169b62', W, '#ff883e'),
  ukraine: rows('#0057b7', '#ffd700'),
  czechia: rows(W, '#d7141a') + triangle(15, '#11457e'),
  romania: columns('#002b7f', '#fcd116', '#ce1126'),
  lithuania: rows('#fdb913', '#006a44', '#c1272d'),
  cuba: rows('#002a8f', W, '#002a8f', W, '#002a8f') + triangle(13, '#cf142b') + star(4.4, 10, 2.8, W),
  jamaica: all('#009b3a') + shape('M0 0L15 10L0 20zM30 0L15 10L30 20z', K) + saltire('#fed100', 4),
  colombia: rows(['#fcd116', 2], '#003893', '#ce1126'),
  chile: rows(W, '#d52b1e') + rect(0, 0, 10, 10, '#0039a6') + star(5, 5, 2.6, W),
  panama: all(W) + rect(15, 0, 15, 10, '#da121a') + rect(0, 10, 15, 10, '#072357') + star(7.5, 5, 2.7, '#072357') + star(22.5, 15, 2.7, '#da121a'),
  trinidad: all('#ce1126') + shape('M0 0H8.4L30 20H21.6z', W) + shape('M1.4 0H7L28.6 20H23z', K),
  mali: columns('#14b53a', '#fcd116', '#ce1126'),
  guinea: columns('#ce1126', '#fcd116', '#009460'),
  madagascar: rows('#fc3d32', '#007e3a') + rect(0, 0, 10, 20, W),
  botswana: rows(['#75aadb', 9], [W, 1], [K, 4], [W, 1], ['#75aadb', 9]),
  mauritius: rows('#ea2839', '#1a206d', '#ffd500', '#00a551'),
  'sierra-leone': rows('#1eb53a', W, '#0072c6'),
  singapore: rows('#ee2536', W) + moon(5.5, 5, 3.6, W, '#ee2536', 1.4, 3.3) + Array.from({ length: 5 }, (_, i) => star(8.6 + 1.9 * Math.sin((i * 2 * Math.PI) / 5), 5 - 1.9 * Math.cos((i * 2 * Math.PI) / 5), 0.8, W)).join(''),
  maldives: all('#d21034') + rect(7.5, 5, 15, 10, '#007e3a') + moon(14.6, 10, 3.4, W, '#007e3a', 1.3, 3),
  nauru: all('#002b7f') + rect(0, 9.55, 30, 0.9, '#ffc61e') + star(7.5, 14.8, 2.7, W, 12, 0.55),
  latvia: rows(['#9e3039', 2], W, ['#9e3039', 2]),
  georgia: all(W) + rect(13, 0, 4, 20, '#f00') + rect(0, 8, 30, 4, '#f00') + [[6.5, 4], [23.5, 4], [6.5, 16], [23.5, 16]].map(([x, y]) => rect(x! - 1.8, y! - 0.6, 3.6, 1.2, '#f00') + rect(x! - 0.6, y! - 1.8, 1.2, 3.6, '#f00')).join(''),
  'north-macedonia': all('#d20000') + shape('M0 0H4.5L15 10zM30 0H25.5L15 10zM0 20H4.5L15 10zM30 20H25.5L15 10zM0 8V12L15 10zM30 8V12L15 10zM13 0H17L15 10zM13 20H17L15 10z', '#ffe600') + circle(15, 10, 3.5, '#d20000') + circle(15, 10, 2.9, '#ffe600'),
  azerbaijan: rows('#00b5e2', '#ef3340', '#509e2f') + moon(14.3, 10, 2.8, W, '#ef3340', 0.9, 2.35) + star(17.6, 10, 1.6, W, 8, 0.55),
  djibouti: rows('#6ab2e7', '#12ad2b') + triangle(15, W) + star(5, 10, 2.4, '#d7141a'),
  comoros: rows('#ffd100', W, '#ef3340', '#003da5') + triangle(14, '#009a44') + moon(4.9, 10, 3.9, W, '#009a44', 1.5, 3.5) + [7.1, 9, 11, 12.9].map((y) => star(6.9, y, 0.85, W)).join(''),
  tanzania: all('#1eb53a') + shape('M30 0V20H0z', '#00a3dd') + `<path stroke="#fcd116" stroke-width="7.6" d="M-3 22L33 -2"/><path stroke="#000" stroke-width="5.2" d="M-3 22L33 -2"/>`,
  'guinea-bissau': rows('#fcd116', '#009e49') + rect(0, 0, 10, 20, '#ce1126') + star(5, 10, 3.2, K),
  benin: rows('#fcd116', '#e8112d') + rect(0, 0, 12, 20, '#008751'),
  'sao-tome': rows(['#12ad2b', 2], ['#ffce00', 3], ['#12ad2b', 2]) + triangle(7.5, '#d21034') + star(15, 10, 2.6, K) + star(22.5, 10, 2.6, K),
  togo: rows('#006a4e', '#ffce00', '#006a4e', '#ffce00', '#006a4e') + rect(0, 0, 12, 12, '#d21034') + star(6, 6.3, 3.8, W),
  seychelles: all('#007a3d') + shape('M0 20V0H10z', '#003d88') + shape('M0 20L10 0H20z', '#fcd955') + shape('M0 20L20 0H30V6.67z', '#d92223') + shape('M0 20L30 6.67V13.33z', W),
  suriname: rows(['#377e3f', 2], W, ['#b40a2d', 4], W, ['#377e3f', 2]) + star(15, 10.2, 3.8, '#ecc81d'),
  honduras: rows('#00bce4', W, '#00bce4') + [[15, 10], [11, 8.4], [19, 8.4], [11, 11.6], [19, 11.6]].map(([x, y]) => star(x!, y!, 1, '#00bce4')).join(''),
  peru: columns('#d91023', W, '#d91023'),
  bahamas: rows('#00778b', '#ffc72c', '#00778b') + triangle(13, K),
  guyana: all('#009e49') + triangle(30, W) + shape('M0 1.1L27.9 10L0 18.9z', '#fcd116') + triangle(15, K) + shape('M0 1.5L12.8 10L0 18.5z', '#ce1126'),
  'saint-lucia': all('#66ccff') + shape('M15 2.6L20.6 17H9.4z', W) + shape('M15 4.6L19.8 17H10.2z', K) + shape('M15 10L20.6 17H9.4z', '#fcd116'),
  gambia: rows(['#ce1126', 6], W, ['#0c1c8c', 4], W, ['#3a7728', 6]),
  micronesia: all('#75b2dd') + star(15, 4.6, 1.8, W) + star(15, 15.4, 1.8, W, 5, 0.382, Math.PI) + star(9, 10, 1.8, W, 5, 0.382, -Math.PI / 2) + star(21, 10, 1.8, W, 5, 0.382, Math.PI / 2),
  congo: all('#fbde4a') + shape('M0 0H20L0 20z', '#009543') + shape('M30 20V0L10 20z', '#dc241f'),
  'burkina-faso': rows('#ef2b2d', '#009e49') + star(15, 10.3, 3.6, '#fcd116'),
  tonga: all('#c10000') + rect(0, 0, 12.5, 9.5, W) + rect(5.25, 1.75, 2, 6, '#c10000') + rect(3.25, 3.75, 6, 2, '#c10000'),
};

export const FLAG_NAMES: readonly string[] = Object.keys(FLAGS);

/** The flag as a whole picture, or null when we have not drawn it. */
export const flagPicture = (name: string): string | null =>
  Object.hasOwn(FLAGS, name) ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 20" width="300" height="200">${FLAGS[name]}</svg>` : null;
