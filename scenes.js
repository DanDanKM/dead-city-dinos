'use strict';
/* scenes.js: each place is a text map (one letter = one square) turned into 3D.
   # building/wall   . street   p park   S start   G gate   C cracked wall   F fire   V secret door   1 2 3 relics   T computer   X way out
   w lake   / ramp up to a roof   D room behind a door
   sc.floor(x, z, y) is the one place that knows how high the world is: roofs, ramps, the hill, the lake bed, and bridges (if y is up there). */
const SCENES = {};
(() => {
const { M, Geo, mesh, glow, mix, rs } = R, { chain, tr, rx, ry, rz, sc } = M;
const CITY = [
  '####################',
  '#########GG#########',
  '#..................#',
  '#.####.##..##.wwww.#',
  '#.##1#.##..##.wwww.#',
  '#.##C#.##..##.wwww.#',
  '#..................#',
  '#.##.###....###.##.#',
  '#.D#.#pppppppp#.##.#',
  '#.##..pppppppp..##.#',
  '#......pppppp......#',
  '#.####.pppppp.####.#',
  '#.###/.pp3ppp.#2#D.#',
  '#.####........#F##.#',
  '#..................#',
  '#.###.###..#/#.###.#',
  '#.#V..##D..###.###.#',
  '#.###.###..###.###.#',
  '#........SS........#',
  '####################'];
const ARENA = [
  '#############',
  '####.....####',
  '##.........##',
  '##.........##',
  '#...........#',
  '#...........#',
  '#.....K.....#',
  '#...........#',
  '#...........#',
  '##.........##',
  '##.........##',
  '####..S..####',
  '#############'];
/* roofs you can stand on. LOW blocks are flat and 6 high; CLIMB walls have thick vines: [column, row, side it faces, height] */
const LOW = 6, isLow = (c, r) => (c >= 2 && c <= 5 && r >= 11 && r <= 13) || (r >= 15 && r <= 17 && c >= 2 && c <= 17), CLIMB = [[3, 3, 0, -1, 10], [8, 4, 1, 0, 12], [14, 11, 0, -1, 9], [3, 9, 1, 0, 10], [16, 8, -1, 0, 11], [11, 16, -1, 0, 6]];
const RAMP = { '5,12': [-1, 0], '12,15': [0, 1] }, LAKE = -.7, BED = -10;
const VAULT = ['#######', '#..T..#', '#.....#', '#.....#', '#.....#', '#..S..#', '###X###'];
const pickc = a => a[Math.floor(rs() * a.length)];
function base(name, map, cell, env) {
  const rows = map.length, cols = map[0].length, sc = { name, map, cell, env, rows, cols, marks: {}, props: [], block: new Set() };
  sc.xz = (c, r) => ({ x: (c - cols / 2 + .5) * cell, z: (r - rows / 2 + .5) * cell });
  sc.cr = (x, z) => ({ c: Math.floor(x / cell + cols / 2), r: Math.floor(z / cell + rows / 2) });
  sc.ch = (c, r) => (map[r] && map[r][c]) || '#';
  sc.wall = (c, r) => /[#w/]/.test(sc.ch(c, r)) || sc.block.has(c + ',' + r); // where walkers cannot go. block: gates, doors and cracked walls that can open
  sc.hts = {}; sc.decks = []; sc.hill = null; sc.climbs = [];
  sc.floor = (x, z, y = 1e9) => { const q = sc.cr(x, z), k = q.c + ',' + q.r, ch = sc.ch(q.c, q.r), fx = x / cell + cols / 2 - q.c, fz = z / cell + rows / 2 - q.r; let h = 0;
    if (sc.block.has(k)) h = ch === 'G' ? 99 : 7; else if (ch === '#') h = sc.hts[k] ? sc.hts[k][(fx > .5 ? 1 : 0) + (fz > .5 ? 2 : 0)] : 99;
    else if (ch === '/') { const [a, b] = RAMP[k]; h = LOW * (a ? (a > 0 ? fx : 1 - fx) : b > 0 ? fz : 1 - fz); } else if (ch === 'w') h = sc.lake.at(x, z); else if (sc.hill) h = sc.hill(x, z);
    for (const d of sc.decks) if (y >= d.y - 1.3 && x > d.x0 && x < d.x1 && z > d.z0 && z < d.z1) h = Math.max(h, d.y); return h; };
  sc.solid = (x, z) => { const q = sc.cr(x, z); return sc.wall(q.c, q.r); };
  map.forEach((row, r) => [...row].forEach((ch, c) => { if (!/[#.pw/]/.test(ch)) (sc.marks[ch] = sc.marks[ch] || []).push({ ...sc.xz(c, r), c, r }); }));
  sc.mini = document.createElement('canvas'); sc.mini.width = cols * 8; sc.mini.height = rows * 8; const g = sc.mini.getContext('2d');
  map.forEach((row, r) => [...row].forEach((ch, c) => { g.fillStyle = ch === '#' ? '#2b2622' : ch === 'p' || ch === '3' ? '#5f7d43' : ch === 'w' ? '#2f8aa5' : ch === '/' ? '#c9a45a' : '#9c8c78'; g.fillRect(c * 8, r * 8, 8, 8); }));
  return sc;
}
/* ---------- props ---------- */
const leaf = [.2, .38, .12];
function tree(g, x, z, h) { const a = rs() * 6; g.at(chain(tr(x, 0, z), ry(a)), g => { g.tube('rubble', [[0, 0, 0, .38], [.1, h * .4, 0, .26], [.3, h * .8, .1, .16]], 7, [.42, .3, .2]); for (let i = 0; i < 5; i++) { const t = i * 1.3, r = 1.2 + rs() * .7; g.ball('grass', .3 + Math.cos(t) * 1.2 * (i ? 1 : 0), h * .8 + rs() * 1.2, Math.sin(t) * 1.2 * (i ? 1 : 0), r, r * .75, r, (u, q) => mix([.12, .22, .07], [.42, .55, .16], .5 + .5 * Math.sin(q)), 8, 6); } }); }
function fern(g, x, z, s) { for (let i = 0; i < 6; i++) g.at(chain(tr(x, 0, z), ry(i * 1.05 + rs())), g => { const a = [-.1 * s, 0, 0], b = [.1 * s, 0, 0], c = [.17 * s, .75 * s, .5 * s], d = [-.17 * s, .75 * s, .5 * s], e = [.02 * s, .6 * s, 1.15 * s], f = [-.02 * s, .6 * s, 1.15 * s], up = [0, .9, .4]; g.quad('grass', a, b, c, d, leaf, 1, 1, up); g.quad('grass', d, c, e, f, [.36, .55, .18], 1, 1, up); }); }
function car(g, x, z, a, col) { g.at(chain(tr(x, 0, z), ry(a), rz((rs() - .5) * .1)), g => {
  g.box('metal', 0, .35, 0, 2, .62, 4.4, col, 3); g.box('metal', 0, .97, -.25, 1.7, .55, 2.1, col.map(v => v * .85), 3); g.box('plain', 0, 1.02, -.25, 1.74, .36, 1.8, [.07, .08, .1], 1); g.box('plain', 0, 1.02, -.25, 1.4, .36, 2.16, [.07, .08, .1], 1);
  for (const s of [-1, 1]) { for (const q of [-1.35, 1.35]) g.at(chain(tr(s * .95, .36, q), rz(Math.PI / 2)), g => g.tube('plain', [[0, -.13, 0, .37], [0, .13, 0, .37]], 9, [.07, .07, .07])); g.box('plain', s * .7, .62, 2.2, .35, .18, .06, [.8, .8, .7], 1); g.box('plain', s * .7, .62, -2.2, .35, .18, .06, [.5, .05, .04], 1); } }); }
function lamp(g, x, z, a, lit) { const b = rs() < .4 ? .5 : .06; g.at(chain(tr(x, 0, z), ry(a), rx(b)), g => { g.tube('metal', [[0, 0, 0, .13], [0, 5.5, 0, .09], [0, 6.1, .5, .07], [0, 6.15, 1.5, .06]], 6, [.3, .32, .3]); g.box('metal', 0, 6, 1.6, .4, .16, .8, [.3, .32, .3], 1); g.box('plain', 0, 5.95, 1.6, .3, .06, .7, lit ? glow([1, .8, .45]) : [.4, .4, .38], 1); }); }
function heap(g, x, z, r, n) { for (let i = 0; i < n; i++) { const a = rs() * 6.3, d = rs() * r, s = .3 + rs() * .9 * (1 - d / r / 1.6); g.at(chain(tr(x + Math.cos(a) * d, s * .15, z + Math.sin(a) * d), ry(rs() * 6), rx((rs() - .5) * .9), rz((rs() - .5) * .9)), g => g.box('rubble', 0, -s * .4, 0, s * 1.5, s * .8, s, pickc([[.62, .56, .5], [.5, .46, .42], [.58, .34, .26]]), 2)); } }
function satellite(g) { // one of ORBIT's, crashed nose first in the park
  g.at(chain(tr(0, 1.2, 0), rz(.45), rx(.5)), g => { g.loft('metal', [[0, 0, -1.8, .01], [0, 0, -1.8, 1.1], [0, 0, 1.6, 1.1], [0, 0, 2.1, .5], [0, 0, 2.1, .01]], 10, [.75, .72, .62], 4); g.ball('plain', 0, 0, 2.15, .4, .4, .3, glow([1, .12, .05]), 10, 6);
    for (const s of [-1, 1]) { g.tube('metal', [[s * 1, 0, 0, .1], [s * 2, 0, 0, .1]], 5, [.6, .6, .6]); g.box('metal', s * 4.2, -.05, 0, 4.4, .1, 2, [.12, .2, .5], 1); }
    g.loft('metal', [[0, 1, -.6, .1], [0, 1.7, -.6, .15], [0, 1.9, -.6, .9], [0, 2.3, -.6, 1.4], [0, 2.25, -.6, 1.3], [0, 1.85, -.6, .05]], 14, [.85, .82, .75], 3); });
  heap(g, 1.5, 1.8, 2.6, 12); }
const wallCols = [[.86, .74, .6], [.7, .68, .64], [.62, .68, .66], [.8, .62, .48], [.68, .58, .54]];
/* a ruined block: four corners broken off at different heights, with vines, ledges and rubble */
function building(g, sc, c, r, lo, hi) {
  const { x, z } = sc.xz(c, r), low = isLow(c, r), cl = CLIMB.find(k => k[0] === c && k[1] === r), H = [], h = low ? LOW : cl ? cl[4] : lo + rs() * (hi - lo), col = pickc(wallCols), mat = rs() < .25 ? 'brick' : 'facade', q = sc.cell / 4;
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const k = low || cl ? h : h * (rs() < .35 ? .45 + rs() * .35 : .88 + rs() * .12); H.push([j, i, k]); g.box(mat, x + i * q, 0, z + j * q, q * 2, k, q * 2, [col, col, col, col], mat === 'brick' ? 4 : 9, 'rubble', [.5, .46, .42]);
    if (low || cl) { if (rs() < .5) g.at(tr(0, h, 0), g => fern(g, x + i * q * 1.3, z + j * q * 1.3, .5 + rs() * .4)); continue; }
    if (rs() < .6) heapAt(g, x + i * q, k, z + j * q); for (let n = 0; n < 2; n++) if (rs() < .5) { const px = x + i * q + (rs() - .5) * 3, pz = z + j * q + (rs() - .5) * 3; g.tube('metal', [[px, k, pz, .05], [px + rs() * .5, k + 1 + rs(), pz, .04]], 4, [.35, .2, .13]); } }
  if (lo < 15) sc.hts[c + ',' + r] = H.sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(v => v[2]);
  if (cl) { const [, , dx, dz, ht] = cl, f = sc.cell / 2, X = x + dx * f, Z = z + dz * f; sc.climbs.push({ x: X, z: Z, nx: dx, nz: dz, h: ht }); // a wall of vines with bright flowers: this one can be climbed
    for (let y = 0; y < ht; y += .75) for (let o = -2.9; o < 3; o += .8) { const s = .75 + rs() * .5, a = o + (rs() - .5) * .5, d = .1 + rs() * .3, px = X + dx * d + dz * a, pz = Z + dz * d + dx * a, k = rs(), G1 = [.12 + k * .1, .4 + k * .25, .08], w = [Math.abs(dz) * s * .6, Math.abs(dx) * s * .6]; g.quad('grass', [px - w[0], y - .1, pz - w[1]], [px + w[0], y - .1, pz + w[1]], [px + w[0] * .6 + dx * .35, y + s * 1.2, pz + w[1] * .6 + dz * .35], [px - w[0] * .6 + dx * .35, y + s * 1.2, pz - w[1] * .6 + dz * .35], [G1, G1, [.4, .8, .2], [.4, .8, .2]], .6, .6, [dx, .5, dz]); if (rs() < .16) g.ball('plain', px + dx * .4, y + .5, pz + dz * .4, .17, .17, .17, glow(pickc([[1, .35, .7], [1, .8, .2], [.5, .9, 1]])), 6, 4); } }
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (cl || sc.ch(c + dx, r + dz) === '#' || sc.ch(c + dx, r + dz) === '/') continue; const f = sc.cell / 2 + .07;
    for (let n = 0; n < 3; n++) if (rs() < .55) { const o = (rs() - .5) * (sc.cell - 2.5), w = .4 + rs() * 1.1, top = Math.min(h * .45, 3 + rs() * 7), bot = rs() < .5 ? 0 : top * .4 * rs(), X = x + dx * f + dz * o, Z = z + dz * f + dx * o, ax = Math.abs(dz) * w, az = Math.abs(dx) * w, s = dx + dz > 0 ? 1 : -1, t = dx ? -s : s; g.quad('grass', [X - ax * t * .6, bot, Z - az * t * .6], [X + ax * t * .6, bot, Z + az * t * .6], [X + ax * t, top, Z + az * t], [X - ax * t, top, Z - az * t], [[.16, .3, .08], [.16, .3, .08], [.36, .5, .16], [.36, .5, .16]], w * .6, top * .3, [dx, .2, dz]); }
    if (rs() < .3) heap(g, x + dx * (f + .3) + dz * (rs() - .5) * 5, z + dz * (f + .3) + dx * (rs() - .5) * 5, 1.4, 6); }
}
/* uneven ground: n x n little squares that follow the height f(x, z) */
function patch(g, mat, x0, z0, x1, z1, n, f, col, uv) { const dx = (x1 - x0) / n, dz = (z1 - z0) / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = x0 + i * dx, b = z0 + j * dz, c = a + dx, d = b + dz, m = [a + dx / 2, b + dz / 2]; g.quad(mat, [a, f(a, d), d], [c, f(c, d), d], [c, f(c, b), b], [a, f(a, b), b], typeof col === 'function' ? col(...m) : col, uv / n, uv / n, R.norm([(f(a, m[1]) - f(c, m[1])) / dx, 1, (f(m[0], b) - f(m[0], d)) / dz]), i * uv / n, j * uv / n); } }
const heapAt = (g, x, y, z) => g.at(tr(x, y, z), g => { for (let i = 0; i < 2; i++) { const s = .5 + rs() * .9; g.box('rubble', (rs() - .5) * 2.4, -.1, (rs() - .5) * 2.4, s * 1.4, s, s, [.55, .5, .45], 2); } });
function finish(sc, ground, stuff) { sc.ground = ground.done(); sc.stuff = stuff.done(); sc.draw = () => { R.draw(sc.ground, null, { noShadow: true }); R.draw(sc.stuff, null); }; return sc; }

/* ---------- 1. the Ruined City ---------- */
SCENES.city = () => {
  R.reseed(2076); const sc = base('city', CITY, 9, { fog: [.74, .56, .42], top: [.26, .33, .48], sun: R.norm([.5, 1, .38]), sunC: [1.05, .82, .56], sky: [.5, .52, .6], gnd: [.36, .29, .24], fogD: 1 / 92 });
  const G0 = new Geo(), g = new Geo(), C = sc.cell, at = (c, r) => sc.xz(c, r);
  const hc = at(9.5, 9.6); sc.hill = (x, z) => { const d = Math.hypot(x - hc.x, z - hc.z) / 18; return d < 1 ? 4 * (.5 + .5 * Math.cos(d * Math.PI)) : 0; };
  const la = at(14, 3), lb = at(17, 5), L = sc.lake = { x0: la.x - C / 2, x1: lb.x + C / 2, z0: la.z - C / 2, z1: lb.z + C / 2, y: LAKE }; L.at = (x, z) => -1 + (BED + 1) * Math.max(0, Math.min(1, Math.min(x - L.x0, L.x1 - x, z - L.z0, L.z1 - z) / 6));
  for (let r = 0; r < sc.rows; r++) for (let c = 0; c < sc.cols; c++) { const ch = sc.ch(c, r), { x, z } = sc.xz(c, r), h = C / 2, park = ch === 'p' || ch === '3';
    if (ch === 'w') { patch(G0, 'rubble', x - h, z - h, x + h, z + h, 6, L.at, (a, b) => mix([.75, .66, .45], [.3, .5, .42], -L.at(a, b) / 10), 3); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (sc.ch(c + dx, r + dz) !== 'w') { const e = h, a = [x + dx * e - dz * e, z + dz * e - dx * e], b = [x + dx * e + dz * e, z + dz * e + dx * e]; G0.quad('rubble', [a[0], -1.1, a[1]], [b[0], -1.1, b[1]], [b[0], 0, b[1]], [a[0], 0, a[1]], [.7, .64, .56], 3, .4, [-dx, .1, -dz]); } continue; }
    if (ch === '/') { const f = (a, b) => sc.floor(Math.max(x - h + .001, Math.min(x + h - .001, a)), Math.max(z - h + .001, Math.min(z + h - .001, b))); patch(G0, 'road', x - h, z - h, x + h, z + h, 3, f, [.85, .72, .5], 1); const [a, b] = RAMP[c + ',' + r]; for (let i = 0; i < 4; i++) { const t = -3.2 + i * 2.1, X = x + a * t, Z = z + b * t, y = f(X, Z) + .06, y2 = f(X + a, Z + b) + .06, w = 1.2, S = [glow([1, .75, .15]), glow([1, .75, .15]), glow([1, .75, .15]), glow([1, .75, .15])]; for (const s of [-1, 1]) G0.quad('plain', [X + b * s * w, y, Z + a * s * w], [X + b * s * (w + .1) , y, Z + a * s * (w + .1)], [X + a, y2 + .02, Z + b], [X + a * .7, y2 - .15, Z + b * .7], S, 1, 1, [0, 1, 0]); } continue; }
    if (ch === '#') { const edge = r === 0 || c === 0 || r === sc.rows - 1 || c === sc.cols - 1; building(g, sc, c, r, edge ? 15 : 7, edge ? 30 : 15); continue; }
    if (park) patch(G0, 'grass', x - h, z - h, x + h, z + h, 6, sc.hill, [.5, .6, .28], 3); else G0.quad('road', [x - h, 0, z + h], [x + h, 0, z + h], [x + h, 0, z - h], [x - h, 0, z - h], park ? [.5, .6, .28] : [.62, .57, .53], park ? 3 : 1, park ? 3 : 1, [0, 1, 0], park ? 0 : c * .37, park ? 0 : r * .61);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (sc.ch(c + dx, r + dz) === '#') { const w = .85, X = x + dx * (h - w / 2), Z = z + dz * (h - w / 2), a = dx ? w / 2 : h, b = dz ? w / 2 : h; G0.quad('rubble', [X - a, .025, Z + b], [X + a, .025, Z + b], [X + a, .025, Z - b], [X - a, .025, Z - b], [.78, .74, .68], dx ? .5 : 3, dz ? .5 : 3, [0, 1, 0]); }
    if (park) { for (const k of [.8, .5]) if (rs() < k) { const a = x + (rs() - .5) * 7, b = z + (rs() - .5) * 7; g.at(tr(0, sc.hill(a, b), 0), g => fern(g, a, b, .6 + rs() * .8)); } continue; }
    const ew = sc.ch(c - 1, r) !== '#' && sc.ch(c + 1, r) !== '#', ns = sc.ch(c, r - 1) !== '#' && sc.ch(c, r + 1) !== '#'; // faded lane marks
    if (ew !== ns) for (const o of [-2.2, 2.2]) { if (rs() < .25) continue; const a = ew ? 1.1 : .14, b = ew ? .14 : 1.1, X = x + (ew ? o : 0), Z = z + (ew ? 0 : o); G0.quad('road', [X - a, .028, Z + b], [X + a, .028, Z + b], [X + a, .028, Z - b], [X - a, .028, Z - b], [1, .85, .42], .2, .2, [0, 1, 0]); }
    if (ch !== '.') continue; const near = 'GCFV123SD'.split('').some(k => (sc.marks[k] || []).some(m => Math.abs(m.c - c) + Math.abs(m.r - r) <= 1)) || CLIMB.some(k => k[0] + k[2] === c && k[1] + k[3] === r) || Object.entries(RAMP).some(([k, d]) => { const [a, b] = k.split(','); return a - d[0] === c && b - d[1] === r; }); if (near) continue;
    const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dz]) => sc.ch(c + dx, r + dz) === '#'); if (!sides.length) continue; const [dx, dz] = pickc(sides);
    if (rs() < .3) { const X = x + dx * 3, Z = z + dz * 3, a = (dz ? Math.PI / 2 : 0) + (rs() - .5) * .3; car(g, X, Z, a, pickc([[.55, .2, .12], [.25, .36, .42], [.6, .5, .3], [.35, .4, .3], [.62, .6, .56]])); for (const o of [-1.2, 1.2]) sc.props.push({ x: X + Math.sin(a) * o, z: Z + Math.cos(a) * o, r: 1.25, h: 1.6 }); }
    else if (rs() < .4) { lamp(g, x + dx * 3.7, z + dz * 3.7, Math.atan2(-dx, -dz), rs() < .5); sc.props.push({ x: x + dx * 3.7, z: z + dz * 3.7, r: .25, h: 1 }); }
    else if (rs() < .5) { fern(g, x + dx * 3.9, z + dz * 3.9, .9); fern(g, x + dx * 3.9 + dz * 1.5, z + dz * 3.9 + dx * 1.5, .7); }
  }
  for (const [c, r] of [[6, 8], [13, 8], [7, 11], [12, 11], [12, 9], [7, 9]]) { const p = sc.xz(c, r), y = sc.hill(p.x, p.z); g.at(tr(0, y, 0), g => tree(g, p.x, p.z, 5 + rs() * 2.5)); sc.props.push({ x: p.x, z: p.z, r: .55, h: 6 + y }); }
  const s = sc.xz(9.5, 9.2); g.at(tr(s.x, 3.4, s.z), satellite); sc.props.push({ x: s.x, z: s.z, r: 2.4, h: 6.6 }); // on top of the hill
  // bridges between the low roofs
  for (const [c0, r0, c1, r1] of [[3, 13, 3, 15], [13, 16, 15, 16]]) { const a = at(c0, r0), b = at(c1, r1), ew = r0 === r1, x0 = ew ? a.x + C / 2 - .4 : a.x - 2.2, x1 = ew ? b.x - C / 2 + .4 : a.x + 2.2, z0 = ew ? a.z - 2.2 : a.z + C / 2 - .4, z1 = ew ? a.z + 2.2 : b.z - C / 2 + .4; sc.decks.push({ x0, x1, z0, z1, y: LOW + .1 }); g.box('metal', (x0 + x1) / 2, LOW - .3, (z0 + z1) / 2, x1 - x0, .4, z1 - z0, [.85, .6, .25], 2.5); for (const s of [-1, 1]) g.box('metal', (x0 + x1) / 2 + (ew ? 0 : s * 2.2), LOW + .1, (z0 + z1) / 2 + (ew ? s * 2.2 : 0), ew ? x1 - x0 : .12, .5, ew ? .12 : z1 - z0, [.9, .65, .1], 2); }
  // under the lake: a drowned street
  g.at(tr(0, BED, 0), g => { const a = at(15, 4), b = at(16.4, 3.8); car(g, a.x, a.z, .7, [.6, .2, .12]); car(g, b.x + 3, b.z + 4, 2.2, [.3, .4, .5]); for (let i = 0; i < 16; i++) { const x = L.x0 + 8 + rs() * (L.x1 - L.x0 - 16), z = L.z0 + 7 + rs() * (L.z1 - L.z0 - 14); if (i % 3) { fern(g, x, z, 1.2 + rs() * 1.6); } else for (let k = 0; k < 4; k++) g.tube('plain', [[x + k * .4, 0, z, .16], [x + k * .55 - .3, 1 + rs(), z + rs() - .5, .1]], 6, glow(pickc([[1, .4, .6], [.2, .9, .8], [1, .65, .2]]))); } });
  sc.water = mesh(g => patch(g, 'plain', L.x0, L.z0, L.x1, L.z1, 1, () => LAKE, [1, 1, 1], 12));
  sc.eggs = [[3, 12.3], [16, 4.2], [8, 4], [16, 8.6], [16, 16]].map(p => at(...p));
  sc.doors = [[2, 8, -1, 0, 'friend'], [17, 12, 1, 0, 'trap'], [8, 16, 1, 0, 'loot']].map(([c, r, nx, nz, kind]) => { const m = at(c, r); return { key: c + ',' + r, kind, nx, nz, cx: m.x, cz: m.z, x: m.x + nx * C / 2, z: m.z + nz * C / 2 }; });
  // coins that show the way up the ramps, over the bridges and down into the lake
  sc.trail = [[5.3, 12], [4.7, 12], [4, 12], [3, 13], [3, 14], [3, 15], [12, 15.3], [12, 16], [13, 16], [14, 16], [15, 16], [14.6, 3.6], [15.1, 3.9], [15.6, 4.1], [16.4, 4.3], [8.5, 9.6], [10.5, 9.6]].map(p => at(...p));
  // a playground beside the crane: the last place where kids played
  const pl = sc.xz(11.3, 10.6); g.at(tr(pl.x, 0, pl.z), g => { for (const q of [-1.8, 1.8]) for (const e of [-.8, .8]) g.tube('metal', [[q, 0, e, .07], [q, 3, 0, .07]], 5, [.8, .25, .15]); g.tube('metal', [[-1.9, 3, 0, .08], [1.9, 3, 0, .08]], 5, [.8, .25, .15]); for (const q of [-.8, .7]) { for (const e of [-.25, .25]) g.tube('metal', [[q + e, 3, 0, .02], [q + e, .8, q * .4, .02]], 4, [.3, .3, .3]); g.box('plain', q, .75, q * .4, .6, .07, .3, [.2, .4, .7], 1); } }); sc.props.push({ x: pl.x - 1.8, z: pl.z, r: .4, h: 3 }, { x: pl.x + 1.8, z: pl.z, r: .4, h: 3 });
  const k = sc.marks['3'][0]; sc.crane = { x: k.x, z: k.z, y: 5.6 }; g.at(tr(k.x - 3.4, 0, k.z), g => { for (const [a, b] of [[-.4, -.4], [.4, -.4], [.4, .4], [-.4, .4]]) g.tube('metal', [[a, 0, b, .08], [a, 9.4, b, .08]], 4, [.9, .65, .1]); for (let y = .6; y < 9; y += 1.4) { g.box('metal', 0, y, .4, .9, .1, .08, [.9, .65, .1], 1); g.box('metal', .4, y + .5, 0, .08, .1, .9, [.9, .65, .1], 1); } g.box('metal', 2.2, 9.4, 0, 6.4, .35, .5, [.9, .65, .1], 2); }); sc.props.push({ x: k.x - 3.4, z: k.z, r: .8, h: 9 });
  // footprints: a friendly dinosaur has walked from the park to the secret door many times
  sc.prints = []; const way = [[7.4, 11.4], [6, 11.6], [6, 13.8], [5, 14.2], [5, 16], [3.6, 16]].map(p => sc.xz(...p)); let sd = 1; for (let i = 0; i < way.length - 1; i++) { const a = way[i], b = way[i + 1], L = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / L, dz = (b.z - a.z) / L; for (let q = 0; q < L; q += 2.1) { sd = -sd; sc.prints.push({ x: a.x + dx * q + dz * sd * .6, z: a.z + dz * q - dx * sd * .6, a: Math.atan2(dx, dz) }); } }
  sc.vents = [[7, 14], [13, 14], [6, 6], [12, 2]].map(p => at(...p)); sc.vents.forEach((v, i) => { v.t = i * 1.3; G0.quad('metal', [v.x - 1.3, .03, v.z + 1.3], [v.x + 1.3, .03, v.z + 1.3], [v.x + 1.3, .03, v.z - 1.3], [v.x - 1.3, .03, v.z - 1.3], [.3, .22, .18], 1, 1, [0, 1, 0]); });
  sc.fallZones = [[5, 2], [14, 2], [1, 9], [18, 11], [1, 15]].map(p => at(...p));
  sc.spawns = [['raptor', 9.5, 13], ['raptor', 3, 14], ['raptor', 16, 14], ['raptor', 2, 10], ['raptor', 16, 10], ['raptor', 4, 6.2], ['raptor', 13, 5], ['slime', 15, 18], ['slime', 9, 11], ['slime', 11, 8], ['slime', 17, 2], ['carno', 9.5, 6.3], ['carno', 18, 8], ['carno', 1, 13], ['rex', 3, 2, 0, 1], ['rex', 14, 6, 0, 1], ['rex', 9.5, 3, 1, 0], ['spider', 4, 16.3], ['spider', 5, 17], ['ptero', 10, 14], ['ptero', 5, 9], ['ptero', 13, 2], ['ptero', 18, 13]].map(([type, c, r, dx, dz]) => ({ type, ...at(c, r), ram: dx !== undefined ? Math.atan2(dx, dz) : null }));
  sc.friends = [[8, 10], [6, 14], [13, 10], [10, 14]].map(p => at(...p));
  const d = sc.marks.V[0]; sc.door = { x: d.x - C / 2, z: d.z };
  g.at(tr(d.x - C / 2, 0, d.z), g => { g.box('rubble', .25, 0, -2.6, .7, 5.2, .8, [.7, .66, .6], 2); g.box('rubble', .25, 0, 2.6, .7, 5.2, .8, [.7, .66, .6], 2); g.box('rubble', .25, 5, 0, .8, .9, 6.2, [.7, .66, .6], 2); });
  sc.gate = { x: 0, z: sc.marks.G[0].z, w: C * 2 }; g.box('metal', -C - .2, 0, sc.gate.z + C / 2, 1.4, 11, 1.6, [.5, .45, .4], 3); g.box('metal', C + .2, 0, sc.gate.z + C / 2, 1.4, 11, 1.6, [.5, .45, .4], 3); g.box('metal', 0, 9.6, sc.gate.z + C / 2, C * 2 + 1.6, 1.5, 1.4, [.5, .45, .4], 3);
  G0.quad('road', [-C, .01, sc.gate.z + C / 2], [C, .01, sc.gate.z + C / 2], [C, .01, sc.gate.z - C / 2], [-C, .01, sc.gate.z - C / 2], [.4, .4, .3], 2, 1, [0, 1, 0]);
  return finish(sc, G0, g);
};
/* ---------- the stadium, where the Slime King lives ---------- */
SCENES.arena = () => {
  R.reseed(99); const sc = base('arena', ARENA, 7, { fog: [.38, .46, .3], top: [.12, .17, .2], sun: R.norm([-.4, 1, .5]), sunC: [.8, .85, .55], sky: [.42, .5, .46], gnd: [.25, .33, .2], fogD: 1 / 85 });
  const G0 = new Geo(), g = new Geo(), C = 7, h = C / 2;
  for (let r = 0; r < sc.rows; r++) for (let c = 0; c < sc.cols; c++) { const { x, z } = sc.xz(c, r);
    if (sc.ch(c, r) === '#') { const d = Math.hypot(x, z), k = Math.max(0, d - 33); for (let i = 0; i < 3; i++) g.box('rubble', x, 0, z, C - i * 1.2, 3 + k * .35 + i * 1.8 + rs() * 1.4, C - i * 1.2, [.56 + rs() * .1, .54, .5], 5); if (rs() < .4) g.box('plain', x + (rs() - .5) * 4, 3, z + (rs() - .5) * 4, 1, 5 + k * .3, 1, [.6, .2, .15], 1); if (rs() < .22) { lampTower(g, x, z); } continue; }
    G0.quad('grass', [x - h, 0, z + h], [x + h, 0, z + h], [x + h, 0, z - h], [x - h, 0, z - h], [.42 + rs() * .06, .52, .24], 2, 2, [0, 1, 0]); if (rs() < .25) fern(g, x + rs() * 3, z + rs() * 3, .5); }
  sc.pools = []; for (let i = 0; i < 9; i++) { const a = i * .7 + .35, d = 29 + rs() * 4; sc.pools.push({ x: Math.sin(a) * d, z: Math.cos(a) * d, s: 2.4 + rs() * 1.6 }); }
  return finish(sc, G0, g);
};
const lampTower = (g, x, z) => { g.tube('metal', [[x, 0, z, .4], [x, 20, z, .3]], 6, [.4, .4, .4]); g.at(chain(tr(x, 19, z), ry(Math.atan2(-x, -z)), rx(.3)), g => { g.box('metal', 0, 0, 0, 5, 2.6, .4, [.35, .35, .35], 2); for (let i = -2; i <= 2; i++) for (const y of [.4, 1.5]) g.box('plain', i * .95, y, .22, .7, .7, .1, rs() < .5 ? glow([.9, 1, .75]) : [.2, .2, .2], 1); }); };
/* ---------- the secret room under the city ---------- */
SCENES.vault = () => {
  R.reseed(5); const sc = base('vault', VAULT, 6, { fog: [.02, .04, .06], top: [.02, .04, .06], sun: R.norm([.2, 1, .3]), sunC: [.12, .16, .2], sky: [.2, .26, .32], gnd: [.1, .13, .16], fogD: 1 / 60, indoor: true });
  const G0 = new Geo(), g = new Geo(), C = 6, h = 3;
  for (let r = 0; r < sc.rows; r++) for (let c = 0; c < sc.cols; c++) { const { x, z } = sc.xz(c, r);
    if (sc.ch(c, r) === '#') { g.box('metal', x, 0, z, C, 9, C, [.4, .44, .5], 3); continue; }
    G0.quad('metal', [x - h, 0, z + h], [x + h, 0, z + h], [x + h, 0, z - h], [x - h, 0, z - h], [.45, .47, .52], 2, 2, [0, 1, 0]); }
  const rack = (x, z, a) => g.at(chain(tr(x, 0, z), ry(a)), g => { g.box('metal', 0, 0, 0, 1.8, 4.4, 1, [.16, .17, .2], 2); for (let i = 0; i < 16; i++) if (rs() < .7) g.box('plain', -.6 + (i % 4) * .4, .8 + Math.floor(i / 4) * .9, .52, .16, .1, .03, glow(pickc([[.1, .9, .4], [1, .2, .1], [.1, .6, 1], [1, .7, .1]])), 1); });
  for (const z of [-9, -5.5, -1, 3]) { rack(-14, z, Math.PI / 2); rack(14, z, -Math.PI / 2); }
  const t = sc.marks.T[0]; sc.term = { x: t.x, z: t.z - 1.6 };
  g.at(tr(t.x, 0, t.z - 2), g => { g.box('metal', 0, 0, .5, 6, 1.3, 1.6, [.3, .32, .36], 2); g.box('metal', 0, 1.3, -.3, 7, 4.4, .6, [.18, .2, .23], 2); g.box('plain', 0, 1.7, .02, 6.2, 3.5, .06, glow([.03, .22, .14]), 1); for (let i = 0; i < 7; i++) g.box('plain', -1.4 + rs() * 1.2, 2.1 + i * .4, .08, 2 + rs() * 2, .12, .03, glow([.2, .95, .5]), 1); });
  for (const s of [-1, 1]) sc.props.push({ x: t.x + s * 1.6, z: t.z - 1.8, r: 1.6, h: 5 });
  return finish(sc, G0, g);
};
})();
