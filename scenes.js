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
function base(name, map, cell, env, o = {}) {
  const rows = map.length, cols = map[0].length, sc = { name, map, cell, env, rows, cols, marks: {}, props: [], block: new Set(), pits: [], webs: [], ramps: {}, low: () => false, climbDefs: [], ...o };
  sc.xz = (c, r) => ({ x: (c - cols / 2 + .5) * cell, z: (r - rows / 2 + .5) * cell });
  sc.cr = (x, z) => ({ c: Math.floor(x / cell + cols / 2), r: Math.floor(z / cell + rows / 2) });
  sc.ch = (c, r) => (map[r] && map[r][c]) || '#';
  sc.wall = (c, r) => /[#wl/]/.test(sc.ch(c, r)) || sc.block.has(c + ',' + r); // where walkers cannot go. block: gates, doors and cracked walls that can open
  sc.hts = {}; sc.decks = []; sc.hill = null; sc.climbs = [];
  sc.floor = (x, z, y = 1e9) => { const q = sc.cr(x, z), k = q.c + ',' + q.r, ch = sc.ch(q.c, q.r), fx = x / cell + cols / 2 - q.c, fz = z / cell + rows / 2 - q.r; let h = 0;
    if (sc.block.has(k)) h = ch === 'G' ? 99 : 7; else if (ch === '#') h = sc.hts[k] ? sc.hts[k][(fx > .5 ? 1 : 0) + (fz > .5 ? 2 : 0)] : 99;
    else if (ch === '/') { const [a, b] = sc.ramps[k]; h = LOW * (a ? (a > 0 ? fx : 1 - fx) : b > 0 ? fz : 1 - fz); } else if (ch === 'w') h = sc.lake.at(x, z); else if (ch === 'l') h = -.35; else if (sc.hill) h = sc.hill(x, z);
    if (h === 0) for (const q of sc.pits) if (q.open && Math.hypot(x - q.x, z - q.z) < q.r) h = -6; // a pit trap, once the leaves have given way
    for (const d of sc.decks) if (y >= d.y - 1.3 && x > d.x0 && x < d.x1 && z > d.z0 && z < d.z1) h = Math.max(h, d.y); return h; };
  sc.solid = (x, z) => { const q = sc.cr(x, z); return sc.wall(q.c, q.r); };
  map.forEach((row, r) => [...row].forEach((ch, c) => { if (!/[#.pwl/]/.test(ch)) (sc.marks[ch] = sc.marks[ch] || []).push({ ...sc.xz(c, r), c, r }); }));
  const mc = sc.mc || (sc.space ? { b: '#263242', t: '#4a5d78' } : sc.jungle ? { b: '#1d3320', t: '#35593a' } : { b: '#2b2622', t: '#57493f' }); // the little map's own colours for each world
  sc.mini = document.createElement('canvas'); sc.mini.width = cols * 24; sc.mini.height = rows * 24; const g = sc.mini.getContext('2d');
  map.forEach((row, r) => [...row].forEach((ch, c) => { g.fillStyle = ch === 'l' ? mc.l || '#ff6a1a' : ch === '#' ? mc.b : ch === 'p' || ch === '3' ? '#5f7d43' : ch === 'w' ? mc.w || '#2f8aa5' : ch === '/' ? '#c9a45a' : mc.s || '#9c8c78'; g.fillRect(c * 24, r * 24, 25, 25); if (ch === '#') { g.fillStyle = mc.t; g.fillRect(c * 24 + 3, r * 24 + 3, 18, 18); } }));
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
  const { x, z } = sc.xz(c, r), low = sc.low(c, r), cl = sc.climbDefs.find(k => k[0] === c && k[1] === r), H = [], h = low ? LOW : cl ? cl[4] : lo + rs() * (hi - lo), col = pickc(wallCols), mat = rs() < .25 ? 'brick' : 'facade', q = sc.cell / 4;
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const k = low || cl ? h : h * (rs() < .35 ? .45 + rs() * .35 : .88 + rs() * .12); H.push([j, i, k]); g.box(mat, x + i * q, 0, z + j * q, q * 2, k, q * 2, [col, col, col, col], mat === 'brick' ? 4 : 9, 'rubble', [.5, .46, .42]);
    if (low || cl) { if (rs() < .5) g.at(tr(0, h, 0), g => fern(g, x + i * q * 1.3, z + j * q * 1.3, .5 + rs() * .4)); continue; }
    if (rs() < .6) heapAt(g, x + i * q, k, z + j * q); for (let n = 0; n < 2; n++) if (rs() < .5) { const px = x + i * q + (rs() - .5) * 3, pz = z + j * q + (rs() - .5) * 3; g.tube('metal', [[px, k, pz, .05], [px + rs() * .5, k + 1 + rs(), pz, .04]], 4, [.35, .2, .13]); } }
  if (lo < 15) sc.hts[c + ',' + r] = H.sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(v => v[2]);
  if (cl) climbWall(g, sc, cl, x, z);
  vines(g, sc, c, r, x, z, h, cl);
}
function climbWall(g, sc, cl, x, z) { const [, , dx, dz, ht] = cl, f = sc.cell / 2, X = x + dx * f, Z = z + dz * f; sc.climbs.push({ x: X, z: Z, nx: dx, nz: dz, h: ht });
  if (sc.space || sc.ladder) { g.at(chain(tr(X, 0, Z), ry(Math.atan2(dx, dz))), g => { g.box('metal', 0, 0, .06, 6.6, ht, .12, [.2, .26, .32], 2); for (const s of [-3, -1, 1, 3]) g.box('metal', s, 0, .25, .22, ht, .3, [.7, .76, .8], 2); for (let y = .6; y < ht - .2; y += .9) for (const s of [-2, 0, 2]) g.box('plain', s, y, .28, 1.75, .16, .2, glow([.25, 1, .45]), 1); }); return; } // a glowing ladder // a wall of vines with bright flowers: this one can be climbed
    for (let y = 0; y < ht; y += .75) for (let o = -2.9; o < 3; o += .8) { const s = .75 + rs() * .5, a = o + (rs() - .5) * .5, d = .1 + rs() * .3, px = X + dx * d + dz * a, pz = Z + dz * d + dx * a, k = rs(), G1 = [.12 + k * .1, .4 + k * .25, .08], w = [Math.abs(dz) * s * .6, Math.abs(dx) * s * .6]; g.quad('grass', [px - w[0], y - .1, pz - w[1]], [px + w[0], y - .1, pz + w[1]], [px + w[0] * .6 + dx * .35, y + s * 1.2, pz + w[1] * .6 + dz * .35], [px - w[0] * .6 + dx * .35, y + s * 1.2, pz - w[1] * .6 + dz * .35], [G1, G1, [.4, .8, .2], [.4, .8, .2]], .6, .6, [dx, .5, dz]); if (rs() < .16) g.ball('plain', px + dx * .4, y + .5, pz + dz * .4, .17, .17, .17, glow(pickc([[1, .35, .7], [1, .8, .2], [.5, .9, 1]])), 6, 4); } }
function vines(g, sc, c, r, x, z, h, cl) {
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (cl || sc.ch(c + dx, r + dz) === '#' || sc.ch(c + dx, r + dz) === '/') continue; const f = sc.cell / 2 + .07;
    for (let n = 0; n < 3; n++) if (rs() < .55) { const o = (rs() - .5) * (sc.cell - 2.5), w = .4 + rs() * 1.1, top = Math.min(h * .45, 3 + rs() * 7), bot = rs() < .5 ? 0 : top * .4 * rs(), X = x + dx * f + dz * o, Z = z + dz * f + dx * o, ax = Math.abs(dz) * w, az = Math.abs(dx) * w, s = dx + dz > 0 ? 1 : -1, t = dx ? -s : s; g.quad('grass', [X - ax * t * .6, bot, Z - az * t * .6], [X + ax * t * .6, bot, Z + az * t * .6], [X + ax * t, top, Z + az * t], [X - ax * t, top, Z - az * t], [[.16, .3, .08], [.16, .3, .08], [.36, .5, .16], [.36, .5, .16]], w * .6, top * .3, [dx, .2, dz]); }
    if (rs() < .3) heap(g, x + dx * (f + .3) + dz * (rs() - .5) * 5, z + dz * (f + .3) + dx * (rs() - .5) * 5, 1.4, 6); }
}
/* uneven ground: n x n little squares that follow the height f(x, z) */
/* the solid sides of a ramp */
function skirt(g, sc, c, r, mat, col) { const [a, b] = sc.ramps[c + ',' + r], { x, z } = sc.xz(c, r), h = sc.cell / 2; for (const s of [-1, 1]) { const px = x + b * h * s, pz = z + a * h * s, A = [px - a * h, 0, pz - b * h], B = [px + a * h, 0, pz + b * h], T = [px + a * h, LOW, pz + b * h], n = [b * s, 0, a * s]; g.quad(mat, A, B, T, A, col, 3, 2, n); g.quad(mat, B, A, A, T, col, 3, 2, n); } }
function patch(g, mat, x0, z0, x1, z1, n, f, col, uv) { const dx = (x1 - x0) / n, dz = (z1 - z0) / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = x0 + i * dx, b = z0 + j * dz, c = a + dx, d = b + dz, m = [a + dx / 2, b + dz / 2]; g.quad(mat, [a, f(a, d), d], [c, f(c, d), d], [c, f(c, b), b], [a, f(a, b), b], typeof col === 'function' ? col(...m) : col, uv / n, uv / n, R.norm([(f(a, m[1]) - f(c, m[1])) / dx, 1, (f(m[0], b) - f(m[0], d)) / dz]), i * uv / n, j * uv / n); } }
const heapAt = (g, x, y, z) => g.at(tr(x, y, z), g => { for (let i = 0; i < 2; i++) { const s = .5 + rs() * .9; g.box('rubble', (rs() - .5) * 2.4, -.1, (rs() - .5) * 2.4, s * 1.4, s, s, [.55, .5, .45], 2); } });
function finish(sc, ground, stuff) { sc.ground = ground.tiles(27); sc.stuff = stuff.tiles(27); const NS = { noShadow: true }; sc.draw = () => { R.cut = 1; R.world(sc.stuff); R.cut = 3; R.world(sc.ground, NS); R.cut = 0; }; return sc; }

/* ---------- 1. the Ruined City ---------- */
SCENES.city = () => {
  R.reseed(2076); const sc = base('city', CITY, 9, { fog: [.74, .56, .42], top: [.26, .33, .48], sun: R.norm([.5, 1, .38]), sunC: [1.05, .82, .56], sky: [.5, .52, .6], gnd: [.36, .29, .24], fogD: 1 / 92 }, { big: true, cycle: .12, low: isLow, ramps: RAMP, climbDefs: CLIMB, need: [7, 12] });
  const G0 = new Geo(), g = new Geo(), C = sc.cell, at = (c, r) => sc.xz(c, r);
  const hc = at(9.5, 9.6); sc.hill = (x, z) => { const d = Math.hypot(x - hc.x, z - hc.z) / 18; return d < 1 ? 4 * (.5 + .5 * Math.cos(d * Math.PI)) : 0; };
  const la = at(14, 3), lb = at(17, 5), L = sc.lake = { x0: la.x - C / 2, x1: lb.x + C / 2, z0: la.z - C / 2, z1: lb.z + C / 2, y: LAKE }; L.at = (x, z) => -1 + (BED + 1) * Math.max(0, Math.min(1, Math.min(x - L.x0, L.x1 - x, z - L.z0, L.z1 - z) / 6));
  for (let r = 0; r < sc.rows; r++) for (let c = 0; c < sc.cols; c++) { const ch = sc.ch(c, r), { x, z } = sc.xz(c, r), h = C / 2, park = ch === 'p' || ch === '3';
    if (ch === 'w') { patch(G0, 'rubble', x - h, z - h, x + h, z + h, 6, L.at, (a, b) => mix([.75, .66, .45], [.3, .5, .42], -L.at(a, b) / 10), 3); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (sc.ch(c + dx, r + dz) !== 'w') { const e = h, a = [x + dx * e - dz * e, z + dz * e - dx * e], b = [x + dx * e + dz * e, z + dz * e + dx * e]; G0.quad('rubble', [a[0], -1.1, a[1]], [b[0], -1.1, b[1]], [b[0], 0, b[1]], [a[0], 0, a[1]], [.7, .64, .56], 3, .4, [-dx, .1, -dz]); } continue; }
    if (ch === '/') { skirt(G0, sc, c, r, 'road', [.7, .6, .45]); const f = (a, b) => sc.floor(Math.max(x - h + .001, Math.min(x + h - .001, a)), Math.max(z - h + .001, Math.min(z + h - .001, b))); patch(G0, 'road', x - h, z - h, x + h, z + h, 3, f, [.85, .72, .5], 1); const [a, b] = sc.ramps[c + ',' + r]; for (let i = 0; i < 4; i++) { const t = -3.2 + i * 2.1, X = x + a * t, Z = z + b * t, y = f(X, Z) + .06, y2 = f(X + a, Z + b) + .06, w = 1.2, S = [glow([1, .75, .15]), glow([1, .75, .15]), glow([1, .75, .15]), glow([1, .75, .15])]; for (const s of [-1, 1]) G0.quad('plain', [X + b * s * w, y, Z + a * s * w], [X + b * s * (w + .1) , y, Z + a * s * (w + .1)], [X + a, y2 + .02, Z + b], [X + a * .7, y2 - .15, Z + b * .7], S, 1, 1, [0, 1, 0]); } continue; }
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
  R.reseed(99); const sc = base('arena', ARENA, 7, { fog: [.38, .46, .3], top: [.12, .17, .2], sun: R.norm([-.4, 1, .5]), sunC: [.8, .85, .55], sky: [.42, .5, .46], gnd: [.25, .33, .2], fogD: 1 / 85 }, { arena: true });
  const G0 = new Geo(), g = new Geo(), C = 7, h = C / 2;
  for (let r = 0; r < sc.rows; r++) for (let c = 0; c < sc.cols; c++) { const { x, z } = sc.xz(c, r);
    if (sc.ch(c, r) === '#') { const d = Math.hypot(x, z), k = Math.max(0, d - 33); for (let i = 0; i < 3; i++) g.box('rubble', x, 0, z, C - i * 1.2, 3 + k * .35 + i * 1.8 + rs() * 1.4, C - i * 1.2, [.56 + rs() * .1, .54, .5], 5); if (rs() < .4) g.box('plain', x + (rs() - .5) * 4, 3, z + (rs() - .5) * 4, 1, 5 + k * .3, 1, [.6, .2, .15], 1); if (rs() < .22) { lampTower(g, x, z); } continue; }
    G0.quad('grass', [x - h, 0, z + h], [x + h, 0, z + h], [x + h, 0, z - h], [x - h, 0, z - h], [.42 + rs() * .06, .52, .24], 2, 2, [0, 1, 0]); if (rs() < .25) fern(g, x + rs() * 3, z + rs() * 3, .5); }
  sc.pools = []; for (let i = 0; i < 9; i++) { const a = i * .7 + .35, d = 29 + rs() * 4; sc.pools.push({ x: Math.sin(a) * d, z: Math.cos(a) * d, s: 2.4 + rs() * 1.6 }); }
  return finish(sc, G0, g);
};
window.KIT = { base, tree, fern, car, lamp, heap, heapAt, satellite, building, climbWall, vines, skirt, patch, finish, footprints, gateway, dish, mushroom, pickc, LOW, LAKE, BED, ARENA, VAULT }; // for scenes2.js, which builds worlds 4 to 6
const lampTower = (g, x, z) => { g.tube('metal', [[x, 0, z, .4], [x, 20, z, .3]], 6, [.4, .4, .4]); g.at(chain(tr(x, 19, z), ry(Math.atan2(-x, -z)), rx(.3)), g => { g.box('metal', 0, 0, 0, 5, 2.6, .4, [.35, .35, .35], 2); for (let i = -2; i <= 2; i++) for (const y of [.4, 1.5]) g.box('plain', i * .95, y, .22, .7, .7, .1, rs() < .5 ? glow([.9, 1, .75]) : [.2, .2, .2], 1); }); };
/* ---------- the secret room under the city ---------- */
SCENES.vault = () => room('vault', false);
SCENES.lab = () => room('lab', true);
SCENES.hub = () => room('hub', false, true); // ORBIT's brain
function room(name, lab, space) {
  R.reseed(5); const sc = base(name, VAULT, 6, { fog: [.02, .04, .06], top: [.02, .04, .06], sun: R.norm([.2, 1, .3]), sunC: [.12, .16, .2], sky: [.2, .26, .32], gnd: [.1, .13, .16], fogD: 1 / 60, indoor: true }, { room: true, jungle: lab, space });
  const G0 = new Geo(), g = new Geo(), C = 6, h = 3;
  for (let r = 0; r < sc.rows; r++) for (let c = 0; c < sc.cols; c++) { const { x, z } = sc.xz(c, r);
    if (sc.ch(c, r) === '#') { g.box('metal', x, 0, z, C, 9, C, [.4, .44, .5], 3); continue; }
    G0.quad('metal', [x - h, 0, z + h], [x + h, 0, z + h], [x + h, 0, z - h], [x - h, 0, z - h], [.45, .47, .52], 2, 2, [0, 1, 0]); }
  const rack = (x, z, a) => g.at(chain(tr(x, 0, z), ry(a)), g => { g.box('metal', 0, 0, 0, 1.8, 4.4, 1, [.16, .17, .2], 2); for (let i = 0; i < 16; i++) if (rs() < .7) g.box('plain', -.6 + (i % 4) * .4, .8 + Math.floor(i / 4) * .9, .52, .16, .1, .03, glow(pickc([[.1, .9, .4], [1, .2, .1], [.1, .6, 1], [1, .7, .1]])), 1); });
  // Grandma's lab has glass tanks where the first dinosaur eggs were grown
  const tank = (x, z) => { g.box('metal', x, 0, z, 2.2, .8, 2.2, [.3, .34, .38], 2); g.box('metal', x, 4, z, 2.2, .5, 2.2, [.3, .34, .38], 2); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.tube('metal', [[x + a, .8, z + b, .07], [x + a, 4, z + b, .07]], 5, [.6, .65, .68]); g.ball('plain', x, 2.1, z, .62, .85, .62, (u, a) => Math.sin(u * 14 + Math.sin(a * 4) * 2) > .3 ? glow([.15, .55, .4]) : glow([.4, .95, .6]), 12, 9); for (let i = 0; i < 5; i++) g.ball('plain', x + rs() * 1.4 - .7, 1 + rs() * 2.6, z + rs() * 1.4 - .7, .08, .08, .08, glow([.5, 1, .8]), 5, 4); };
  if (lab) for (const z of [-9, -4.5, 1]) { tank(-13, z); tank(13, z); } else for (const z of [-9, -5.5, -1, 3]) { rack(-14, z, Math.PI / 2); rack(14, z, -Math.PI / 2); }
  const t = sc.marks.T[0]; sc.term = { x: t.x, z: t.z - 1.6 };
  g.at(tr(t.x, 0, t.z - 2), g => { g.box('metal', 0, 0, .5, 6, 1.3, 1.6, [.3, .32, .36], 2); g.box('metal', 0, 1.3, -.3, 7, 4.4, .6, [.18, .2, .23], 2); g.box('plain', 0, 1.7, .02, 6.2, 3.5, .06, glow([.03, .22, .14]), 1); for (let i = 0; i < 7; i++) g.box('plain', -1.4 + rs() * 1.2, 2.1 + i * .4, .08, 2 + rs() * 2, .12, .03, glow([.2, .95, .5]), 1); });
  if (space) g.at(tr(t.x, 6.9, t.z - 1.6), g => { g.ball('metal', 0, 0, -.5, 1.9, 1.9, 1.2, [.3, .32, .38], 16, 10); g.ball('plain', 0, 0, .35, 1.25, 1.25, .5, glow([.75, .05, .03]), 16, 10); g.ball('plain', 0, 0, .75, .5, .5, .25, glow([1, .75, .3]), 12, 8); for (let i = 0; i < 8; i++) { const a = i * .785; g.tube('metal', [[Math.sin(a) * 1.7, Math.cos(a) * 1.7, -.4, .14], [Math.sin(a) * 4, Math.cos(a) * 2.2 + .6, -.7, .1], [Math.sin(a) * 7, 2 + Math.cos(a) * .5, -1, .1]], 6, [.2, .22, .27]); } });
  for (const s of [-1, 1]) sc.props.push({ x: t.x + s * 1.6, z: t.z - 1.8, r: 1.6, h: 5 });
  return finish(sc, G0, g);
};

/* ---------- 2. the Jungle Lab ---------- */
const JUNGLE = [
  '####################',
  '#########GG#########',
  '#..................#',
  '#.####.##..##.####.#',
  '#.##1#.##..##.###D.#',
  '#.##C#.##..##.####.#',
  '#..................#',
  '#.##.pp......pp.##.#',
  '#.D#..p..##/..p.##.#',
  '#.##.wwwwwwwwww.##.#',
  '#.##.wwwwwwwwww.##.#',
  '#..#.p..##/...p....#',
  '#.#2#.p......p.###.#',
  '#.#F#...p3p....###.#',
  '#..................#',
  '#.###.###..###.###.#',
  '#.#V..##D..##/.###.#',
  '#.###.###..###.###.#',
  '#........SS........#',
  '####################'];
const jLow = (c, r) => (r >= 15 && r <= 17 && c >= 11 && c <= 17) || (r === 8 && (c === 9 || c === 10)) || (r === 11 && (c === 8 || c === 9)), isLab = (c, r) => c >= 16 && c <= 17 && r >= 7 && r <= 10;
const JCLIMB = [[8, 4, 1, 0, 11], [15, 12, -1, 0, 10], [3, 3, 0, -1, 10], [16, 8, -1, 0, 9], [3, 10, 1, 0, 9], [12, 17, 0, 1, 6]], JRAMP = { '11,8': [-1, 0], '10,11': [-1, 0], '13,16': [-1, 0] };
const rocks = [[.52, .47, .38], [.42, .44, .36], [.56, .47, .36], [.46, .42, .4]], SILK = glow([.72, .78, .82]);
/* a spider's web, hanging in the x-y plane */
function web(g, r, w = .04, col = SILK) { const n = 9, P = (i, d) => { const a = i / n * 6.283; return [Math.sin(a) * d, Math.cos(a) * d, 0]; }, line = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = -(b[1] - a[1]) / L * w, y = (b[0] - a[0]) / L * w; g.quad('plain', [a[0] - x, a[1] - y, 0], [a[0] + x, a[1] + y, 0], [b[0] + x, b[1] + y, 0], [b[0] - x, b[1] - y, 0], col, 1, 1, [0, 0, 1]); };
  for (let i = 0; i < n; i++) { line([0, 0], P(i, r * (.85 + rs() * .25))); for (let k = 1; k < 6; k++) { const d = r * k / 6.2, m = P(i + .5, d * .88); line(P(i, d), m); line(m, P(i + 1, d)); } } }
R.webMesh = (r, w) => mesh(g => web(g, r, w));
/* a giant jungle tree with roots like walls */
function bigTree(g, sc, x, z, h = 15) { g.at(chain(tr(x, 0, z), ry(rs() * 6)), g => { g.tube('rubble', [[0, 0, 0, 1.35], [.1, h * .3, 0, .95], [.3, h * .7, .2, .8], [.2, h, .1, .6]], 10, [.4, .3, .2]);
    for (let i = 0; i < 5; i++) { const a = i * 1.257; g.tube('rubble', [[Math.sin(a) * 2.6, -.2, Math.cos(a) * 2.6, .25], [Math.sin(a) * 1.6, .5, Math.cos(a) * 1.6, .4], [Math.sin(a) * .5, 2.6, Math.cos(a) * .5, .5]], 6, [.36, .28, .18]); g.ball('grass', Math.sin(a + .5) * 3.3, h - 1 + rs() * 2, Math.cos(a + .5) * 3.3, 2.9, 1.6, 2.9, (u, q) => mix([.06, .2, .07], [.26, .5, .16], .5 + .5 * Math.sin(q)), 9, 6); }
    g.ball('grass', 0, h + 1.8, 0, 3.4, 2.2, 3.4, (u, q) => mix([.08, .24, .08], [.34, .58, .2], .5 + .5 * Math.sin(q)), 9, 6); for (let i = 0; i < 7; i++) { const a = rs() * 6.3, d = 1.8 + rs() * 3; g.tube('grass', [[Math.sin(a) * d, h - 1, Math.cos(a) * d, .05], [Math.sin(a) * d + .2, h - 4 - rs() * 5, Math.cos(a) * d, .04]], 4, [.3, .5, .15]); } }); sc.props.push({ x, z, r: 1.4, h }); }
function mushroom(g, x, z, s) { const c = pickc([[.2, .8, 1], [1, .35, .75], [.5, 1, .35]]); g.at(chain(tr(x, 0, z), rz((rs() - .5) * .4)), g => { g.tube('plain', [[0, 0, 0, .12 * s], [0, .8 * s, 0, .09 * s]], 6, [.85, .82, .7]); g.loft('plain', [[0, .7 * s, 0, .5 * s], [0, .95 * s, 0, .42 * s], [0, 1.15 * s, 0, .2 * s], [0, 1.2 * s, 0, .01]], 10, u => glow(mix(c, [1, 1, 1], u * .4)), 1); }); }
/* a mossy cliff, or a wall of the old lab */
function cliff(g, sc, c, r, lo, hi) {
  const { x, z } = sc.xz(c, r), low = sc.low(c, r), lab = isLab(c, r), cl = sc.climbDefs.find(k => k[0] === c && k[1] === r), h = low ? LOW : lab ? 9 : cl ? cl[4] : lo + rs() * (hi - lo), flat = low || lab || cl, H = [], q = sc.cell / 4, col = pickc(rocks);
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const k = flat ? h : h * (.72 + rs() * .28); H.push([j, i, k]); if (lab) g.box('metal', x + i * q, 0, z + j * q, q * 2, k, q * 2, [.78, .84, .82], 4.5); else g.box('rubble', x + i * q, 0, z + j * q, q * 2, k, q * 2, col, 5, 'grass', [.42, .58, .24]);
    if (rs() < (lo < 15 ? .4 : .12)) g.at(tr(0, k, 0), g => fern(g, x + i * q * 1.2, z + j * q * 1.2, .6 + rs() * .8)); if (!flat && rs() < .16) g.at(tr(0, k - .3, 0), g => tree(g, x + i * q, z + j * q, 5 + rs() * 5)); }
  if (lo < 15) sc.hts[c + ',' + r] = H.sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(v => v[2]);
  if (cl) climbWall(g, sc, cl, x, z);
  if (lab) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!cl && sc.ch(c + dx, r + dz) !== '#') { const f = sc.cell / 2 + .04; for (const y of [2.4, 5.8]) g.box('plain', x + dx * f, y, z + dz * f, dx ? .1 : 6.4, 1.5, dz ? .1 : 6.4, rs() < .7 ? glow([.12, .6, .38]) : [.05, .09, .08], 1); g.box('plain', x + dx * f, .5, z + dz * f, dx ? .12 : 9, .5, dz ? .12 : 9, [.95, .7, .1], 1); }
  vines(g, sc, c, r, x, z, h, cl); if (!lab && lo < 15) vines(g, sc, c, r, x, z, h * 1.5, cl);
}
/* the bits every big world has: a gate, a secret door with footprints leading to it, doors and rope bridges */
function gateway(sc, g, G0, col) { const C = sc.cell, d = sc.marks.V[0]; sc.door = { x: d.x - C / 2, z: d.z }; g.at(tr(d.x - C / 2, 0, d.z), g => { g.box('rubble', .25, 0, -2.6, .7, 5.2, .8, col, 2); g.box('rubble', .25, 0, 2.6, .7, 5.2, .8, col, 2); g.box('rubble', .25, 5, 0, .8, .9, 6.2, col, 2); });
  sc.gate = { x: 0, z: sc.marks.G[0].z, w: C * 2 }; for (const s of [-1, 1]) g.box('rubble', s * (C + .2), 0, sc.gate.z + C / 2, 1.8, 11, 1.8, col, 3); g.box('rubble', 0, 9.6, sc.gate.z + C / 2, C * 2 + 2, 1.7, 1.6, col, 3);
  G0.quad('grass', [-C, .01, sc.gate.z + C / 2], [C, .01, sc.gate.z + C / 2], [C, .01, sc.gate.z - C / 2], [-C, .01, sc.gate.z - C / 2], [.22, .28, .16], 2, 1, [0, 1, 0]); }
function footprints(sc, pts) { sc.prints = []; const way = pts.map(p => sc.xz(...p)); let sd = 1; for (let i = 0; i < way.length - 1; i++) { const a = way[i], b = way[i + 1], L = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / L, dz = (b.z - a.z) / L; for (let q = 0; q < L; q += 2.1) { sd = -sd; sc.prints.push({ x: a.x + dx * q + dz * sd * .6, z: a.z + dz * q - dx * sd * .6, a: Math.atan2(dx, dz) }); } } }
SCENES.jungle = () => {
  R.reseed(4242); const sc = base('jungle', JUNGLE, 9, { fog: [.36, .52, .4], top: [.12, .3, .34], sun: R.norm([-.42, 1, .3]), sunC: [1, .98, .66], sky: [.42, .56, .5], gnd: [.2, .27, .16], fogD: 1 / 84 }, { big: true, cycle: .3, jungle: true, low: jLow, ramps: JRAMP, climbDefs: JCLIMB, need: [8, 14] });
  const G0 = new Geo(), g = new Geo(), C = sc.cell, h = C / 2, at = (c, r) => sc.xz(c, r);
  const la = at(5, 9), lb = at(14, 10), L = sc.lake = { x0: la.x - h, x1: lb.x + h, z0: la.z - h, z1: lb.z + h, y: LAKE }; L.at = (x, z) => -1 + (BED + 1) * Math.max(0, Math.min(1, Math.min(x - L.x0, L.x1 - x, z - L.z0, L.z1 - z) / 6));
  sc.pits = [[6, 14], [13, 6], [18, 12], [1, 11], [10, 4]].map(([c, r]) => ({ ...at(c, r), c, r, r0: r, r: 3.2, open: false }));
  sc.webs = [[4, 6], [14, 14], [1, 16], [18, 9]].map(([c, r]) => ({ ...at(c, r), r: 3.1 }));
  const busy = (c, r) => sc.pits.some(p => p.c === c && p.r0 === r) || JCLIMB.some(k => k[0] + k[2] === c && k[1] + k[3] === r) || Object.entries(JRAMP).some(([k, d]) => { const [a, b] = k.split(','); return a - d[0] === c && b - d[1] === r; }) || 'GCFV123SD'.split('').some(k => (sc.marks[k] || []).some(m => Math.abs(m.c - c) + Math.abs(m.r - r) <= 1));
  for (let r = 0; r < sc.rows; r++) for (let c = 0; c < sc.cols; c++) { const ch = sc.ch(c, r), { x, z } = at(c, r), park = ch === 'p' || ch === '3';
    if (ch === 'w') { patch(G0, 'rubble', x - h, z - h, x + h, z + h, 6, L.at, (a, b) => mix([.6, .56, .36], [.2, .42, .34], -L.at(a, b) / 10), 3); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (sc.ch(c + dx, r + dz) !== 'w') { const a = [x + dx * h - dz * h, z + dz * h - dx * h], b = [x + dx * h + dz * h, z + dz * h + dx * h]; G0.quad('rubble', [a[0], -1.1, a[1]], [b[0], -1.1, b[1]], [b[0], 0, b[1]], [a[0], 0, a[1]], [.5, .44, .32], 3, .4, [-dx, .1, -dz]); } continue; }
    if (ch === '/') { skirt(G0, sc, c, r, 'rubble', [.5, .5, .4]); const f = (a, b) => sc.floor(Math.max(x - h + .001, Math.min(x + h - .001, a)), Math.max(z - h + .001, Math.min(z + h - .001, b))); patch(G0, 'grass', x - h, z - h, x + h, z + h, 3, f, [.62, .56, .3], 2); const [a, b] = sc.ramps[c + ',' + r]; for (let i = 0; i < 6; i++) { const t = -3.7 + i * 1.5, X = x + a * t, Z = z + b * t; g.at(chain(tr(X, f(X, Z), Z), ry(a ? Math.PI / 2 : 0), rz(Math.PI / 2)), g => g.tube('rubble', [[0, -3.2, 0, .2], [0, 3.2, 0, .2]], 6, [.55, .38, .2])); } continue; }
    if (ch === '#') { const edge = r === 0 || c === 0 || r === sc.rows - 1 || c === sc.cols - 1; cliff(g, sc, c, r, edge ? 15 : 8, edge ? 26 : 13); continue; }
    const pit = sc.pits.find(p => p.c === c && p.r0 === r), dirt = park ? [.4, .56, .24] : mix([.56, .46, .27], [.46, .5, .26], rs());
    if (pit) { const n = 24, q = pit.r, E = i => { const a = i / n * 6.283185, s = Math.sin(a), k = Math.cos(a), m = h / Math.max(Math.abs(s), Math.abs(k)); return [[x + s * q, z + k * q], [x + s * m, z + k * m], [s, k]]; }; // ground with a round hole in it
      const uv = [.56, .46, .27]; for (let i = 0; i < n; i++) { const a = E(i), b = E(i + 1); G0.quad('grass', [a[0][0], 0, a[0][1]], [b[0][0], 0, b[0][1]], [b[1][0], 0, b[1][1]], [a[1][0], 0, a[1][1]], uv, .5, 1, [0, 1, 0]); G0.quad('rubble', [a[0][0], -6.2, a[0][1]], [b[0][0], -6.2, b[0][1]], [b[0][0], 0, b[0][1]], [a[0][0], 0, a[0][1]], [[.1, .08, .06], [.1, .08, .06], [.5, .4, .26], [.5, .4, .26]], .4, 2, [-a[2][0], 0, -a[2][1]]); }
      // the corners between the wedge ends and the square
      for (const i of [-1, 1]) for (const j of [-1, 1]) { const m = E((Math.atan2(i, j) / 6.283185 + 1) % 1 * n); G0.quad('grass', [m[1][0], -.01, m[1][1]], [x + i * h * .7, -.01, z + j * h], [x + i * h, -.01, z + j * h], [x + i * h, -.01, z + j * h * .7], uv, 1, 1, [0, 1, 0]); }
      G0.quad('rubble', [x - q, -6.1, z + q], [x + q, -6.1, z + q], [x + q, -6.1, z - q], [x - q, -6.1, z - q], [.14, .11, .08], 2, 2, [0, 1, 0]); continue; }
    G0.quad('grass', [x - h, 0, z + h], [x + h, 0, z + h], [x + h, 0, z - h], [x - h, 0, z - h], dirt, 3, 3, [0, 1, 0]);
    if (busy(c, r)) continue;
    for (let i = 0; i < (park ? 4 : 2); i++) { const a = x + (rs() - .5) * 8, b = z + (rs() - .5) * 8; if (park || Math.abs(a - x) > 2.8 || Math.abs(b - z) > 2.8) rs() < .75 ? fern(g, a, b, .5 + rs() * .9) : mushroom(g, a, b, .7 + rs() * .9); }
    const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dz]) => sc.ch(c + dx, r + dz) === '#'); if (sides.length && rs() < .22) { const [dx, dz] = pickc(sides), X = x + dx * 3.6, Z = z + dz * 3.6; if (rs() < .5) { g.at(chain(tr(X, .5, Z), ry(dx ? 0 : Math.PI / 2), rx(Math.PI / 2)), g => g.tube('rubble', [[0, -3, 0, .55], [0, 3, 0, .45]], 8, [.4, .3, .18])); for (const o of [-2, 0, 2]) sc.props.push({ x: X + (dz ? o : 0), z: Z + (dx ? o : 0), r: .6, h: 1.1 }); } else { mushroom(g, X, Z, 2.4); sc.props.push({ x: X, z: Z, r: .5, h: 3 }); } }
  }
  for (const [c, r] of [[5, 7], [14, 7], [14, 11], [5, 11], [13, 12], [6, 12], [6, 8]]) { const p = at(c, r); bigTree(g, sc, p.x + (rs() - .5) * 2, p.z + (rs() - .5) * 2, 13 + rs() * 4); }
  // rope bridges: over the river, and between the low cliffs
  for (const [c0, r0, c1, r1] of [[9, 8, 9, 11], [13, 15, 15, 15]]) { const a = at(c0, r0), b = at(c1, r1), ew = r0 === r1, x0 = ew ? a.x + h - .4 : a.x - 2, x1 = ew ? b.x - h + .4 : a.x + 2, z0 = ew ? a.z - 2 : a.z + h - .4, z1 = ew ? a.z + 2 : b.z - h + .4, y = LOW + .1; sc.decks.push({ x0, x1, z0, z1, y }); const len = ew ? x1 - x0 : z1 - z0;
    for (let i = .4; i < len; i += .85) g.box('rubble', ew ? x0 + i : a.x, y - .2, ew ? a.z : z0 + i, ew ? .7 : 4, .2, ew ? 4 : .7, mix([.6, .42, .22], [.46, .32, .18], rs()), 2);
    for (const s of [-1, 1]) { const E = i => ew ? [x0 + i, y + 1 + .5 * Math.pow(i / len * 2 - 1, 2), a.z + s * 2] : [a.x + s * 2, y + 1 + .5 * Math.pow(i / len * 2 - 1, 2), z0 + i]; for (let i = 0; i < 8; i++) { const p = E(i * len / 8), q = E((i + 1) * len / 8); g.tube('plain', [[...p, .07], [...q, .07]], 4, [.75, .62, .35]); g.tube('plain', [[p[0], y, p[2], .04], [...p, .04]], 4, [.75, .62, .35]); } } }
  // the lab's broken glass dome, and its big sign: a dinosaur egg
  const dm = at(17, 9.5); g.at(tr(dm.x - 1, 9, dm.z), g => { for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; if (i % 4 !== 3) g.tube('metal', [0, .5, 1, 1.4].map(t => [Math.sin(a) * 3.4 * Math.cos(t), Math.sin(t) * 3.4, Math.cos(a) * 3.4 * Math.cos(t), .09]), 5, [.85, .9, .9]); } g.ball('plain', 0, 1.2, 0, .8, 1.1, .8, (u, a) => glow(Math.sin(u * 12 + Math.sin(a * 4)) > .3 ? [.2, .7, .45] : [.5, 1, .7]), 12, 9); }); sc.props.push({ x: dm.x - 1, z: dm.z, r: 2.6, h: 13 });
  // the river bed: old lab crates, weeds and glowing coral; a waterfall at one end
  g.at(tr(0, BED, 0), g => { for (let i = 0; i < 26; i++) { const x = L.x0 + 7 + rs() * (L.x1 - L.x0 - 14), z = L.z0 + 6.5 + rs() * (L.z1 - L.z0 - 13); if (i % 4 === 0) g.at(chain(tr(x, 0, z), ry(rs() * 6), rz(.3)), g => g.box('metal', 0, 0, 0, 1.6, 1.3, 1.6, [.6, .75, .7], 2)); else if (i % 4 === 1) for (let k = 0; k < 4; k++) g.tube('plain', [[x + k * .4, 0, z, .16], [x + k * .55 - .3, 1 + rs(), z + rs() - .5, .1]], 6, glow(pickc([[1, .4, .6], [.2, .9, .8], [1, .65, .2]]))); else fern(g, x, z, 1.2 + rs() * 1.5); } });
  sc.water = mesh(g => patch(g, 'plain', L.x0, L.z0, L.x1, L.z1, 1, () => LAKE, [1, 1, 1], 12));
  sc.eggs = [[8, 4], [11.5, 9.5], [15, 12], [16.4, 7.4], [16, 17]].map(p => at(...p));
  sc.doors = [[2, 8, -1, 0, 'friend'], [17, 4, 1, 0, 'trap'], [8, 16, 1, 0, 'loot']].map(([c, r, nx, nz, kind]) => { const m = at(c, r); return { key: c + ',' + r, kind, nx, nz, cx: m.x, cz: m.z, x: m.x + nx * h, z: m.z + nz * h }; });
  sc.trail = [[11.3, 8], [10.7, 8], [10, 8], [9, 8], [9, 8.8], [9, 9.5], [9, 10.2], [9, 11], [13.3, 16], [12.7, 16], [12, 16], [13, 15], [14, 15], [15, 15], [7, 9.5], [8, 9.5], [10.7, 9.5], [12.4, 9.5], ...sc.pits.flatMap(p => [[p.c - .12, p.r0], [p.c + .12, p.r0]])].map(p => at(...p)); // two coins on every pit: bait!
  const k = sc.marks['3'][0]; sc.crane = { x: k.x, z: k.z, y: 5.6 }; bigTree(g, sc, k.x - 4, k.z, 11); g.tube('rubble', [[k.x - 4, 8.6, k.z, .5], [k.x - 1.6, 9.6, k.z, .35], [k.x + .6, 9.5, k.z, .22]], 7, [.4, .3, .2]);
  footprints(sc, [[8, 13], [7, 14.2], [5, 14.2], [5, 16], [3.6, 16]]);
  sc.vents = []; sc.fallZones = [[4, 2], [15, 2], [1, 8], [18, 15]].map(p => at(...p));
  sc.spawns = [['spider', 9, 13.4, 1], ['spider', 4, 14, 1], ['raptor', 2, 14], ['spider', 15, 14, 1], ['spider', 12, 14], ['slime', 11, 12], ['spider', 7, 6, 1], ['raptor', 16, 11], ['tara', 9.5, 6], ['spider', 11, 6.4, 1], ['spider', 1, 9], ['tara', 17, 6], ['tara', 2, 6], ['spider', 18, 10], ['slime', 1, 13], ['rex', 15, 2.2], ['spider', 13, 5, 1], ['carno', 18, 3], ['rex', 4, 2.2], ['spider', 6, 3, 1], ['raptor', 9.5, 2.4], ['ptero', 9, 15], ['ptero', 4, 9], ['ptero', 15, 6]].map(([type, c, r, hang]) => ({ type, ...at(c, r), ram: null, hang: !!hang }));
  sc.friends = [[7, 12], [12, 7], [4, 11], [13, 14]].map(p => at(...p));
  // webs strung across the corners of the cliffs
  for (const [c, r, a, y, s] of [[1, 6, .7, 7, 3.4], [18, 6, -.7, 7, 3.4], [5, 2, 0, 9, 3], [14, 2, 0, 9, 3], [6, 15, 0, 7, 3.6], [1, 14, .8, 7, 3], [18, 14, -.8, 7, 3]]) { const p = at(c, r); g.at(chain(tr(p.x, y, p.z), ry(a), rx(.2)), g => web(g, s, .035)); }
  gateway(sc, g, G0, [.52, .54, .42]); g.at(tr(0, 12, sc.gate.z + h + .9), g => web(g, 4, .06));
  return finish(sc, G0, g);
};
/* ---------- the Spider Queen's nest ---------- */
SCENES.nest = () => {
  R.reseed(808); const sc = base('nest', ARENA, 7, { fog: [.2, .13, .27], top: [.08, .05, .14], sun: R.norm([.3, 1, .35]), sunC: [.7, .62, .88], sky: [.42, .36, .56], gnd: [.2, .16, .26], fogD: 1 / 80, indoor: false }, { arena: true, jungle: true });
  const G0 = new Geo(), g = new Geo(), C = 7, h = C / 2; sc.pools = [];
  for (let r = 0; r < sc.rows; r++) for (let c = 0; c < sc.cols; c++) { const { x, z } = sc.xz(c, r);
    if (sc.ch(c, r) === '#') { const d = Math.hypot(x, z), k = Math.max(0, d - 33); for (let i = 0; i < 3; i++) g.box('rubble', x + rs() - .5, 0, z + rs() - .5, C - i * 1.3, 5 + k * .5 + i * 3 + rs() * 3, C - i * 1.3, mix([.36, .3, .4], [.28, .33, .3], rs()), 5, 'grass', [.2, .3, .2]); if (rs() < .5) g.at(tr(0, 7 + k * .5, 0), g => tree(g, x, z, 7 + rs() * 5)); continue; }
    G0.quad('rubble', [x - h, 0, z + h], [x + h, 0, z + h], [x + h, 0, z - h], [x - h, 0, z - h], [.42 + rs() * .05, .36, .46], 2, 2, [0, 1, 0]); }
  G0.at(chain(tr(0, .05, 0), rx(-Math.PI / 2)), g => web(g, 21, .11, glow([.42, .4, .52]))); // the whole floor is one giant web
  for (let i = 0; i < 14; i++) { const a = i * .449 + .2, d = 30 + rs() * 3, x = Math.sin(a) * d, z = Math.cos(a) * d; if (z > 26) continue; if (i % 3 === 0) { for (let k = 0; k < 5; k++) g.ball('plain', x + rs() * 3 - 1.5, .6 + (k > 2 ? 1 : 0), z + rs() * 3 - 1.5, .8, .95, .8, u => glow(mix([.5, .42, .62], [.85, .8, .9], u)), 9, 7); } else { g.tube('plain', [[x, 22, z, .05], [x, 6, z, .05]], 4, SILK); g.ball('plain', x, 4.6, z, .9, 1.7, .9, (u, a) => Math.sin(a * 3 + u * 22) > .2 ? [.95, .95, .9] : [.7, .7, .68], 10, 9); } }
  for (let i = 0; i < 8; i++) { const a = i * .785 + .4; if (Math.cos(a) > .85) continue; g.at(chain(tr(Math.sin(a) * 33, 8, Math.cos(a) * 33), ry(a + Math.PI), rx(-.25)), g => web(g, 6.5, .06)); }
  return finish(sc, G0, g);
};

/* ---------- 3. the Satellite Base, up in space. l = lava ---------- */
const BASE = [
  '####################',
  '#########GG#########',
  '#..................#',
  '#.####.#....#.####.#',
  '#.D###.#.ll.#.#1#D.#',
  '#.####.#....#.#C##.#',
  '#..................#',
  '#.llllll.##.ll##ll.#',
  '#.ll#lll./#.ll##ll.#',
  '#..................#',
  '#.###wwwwwwwwww###.#',
  '#.###wwwwwwwwww###.#',
  '#.............#....#',
  '#.####.pp3pp.#2###.#',
  '#.#V...ppppp.#F###.#',
  '#.####.####........#',
  '#.####.###D.##/###.#',
  '#.####.####.######.#',
  '#........SS........#',
  '####################'];
const bLow = (c, r) => (r === 7 && (c === 9 || c === 10)) || (r === 8 && (c === 10 || c === 4)) || ((r === 7 || r === 8) && (c === 14 || c === 15)) || (r >= 15 && r <= 17 && c >= 7 && c <= 10) || (r >= 16 && r <= 17 && c >= 12 && c <= 17);
const BCLIMB = [[4, 3, 0, -1, 10], [12, 4, -1, 0, 11], [3, 11, 0, 1, 9], [16, 10, 0, -1, 10], [5, 15, 1, 0, 9], [7, 17, -1, 0, 6]], BRAMP = { '9,8': [1, 0], '14,16': [0, 1] };
const hulls = [[.72, .78, .86], [.6, .68, .78], [.8, .82, .84], [.55, .6, .72]], CY = glow([.15, .7, .95]), OR = glow([1, .5, .1]);
function dish(g, x, y, z, s, a) { g.at(chain(tr(x, y, z), sc(s)), g => { g.tube('metal', [[0, 0, 0, .16], [0, 1.4, 0, .1]], 7, [.6, .65, .7]); g.at(chain(tr(0, 1.5, 0), ry(a), rx(.8)), g => { g.loft('metal', [[0, 0, 0, .1], [0, .12, 0, .8], [0, .45, 0, 1.5], [0, .5, 0, 1.45], [0, .2, 0, .75], [0, .1, 0, .02]], 14, [.88, .9, .95], 3); g.tube('metal', [[0, .1, 0, .05], [0, 1.2, 0, .04]], 5, [.5, .55, .6]); g.ball('plain', 0, 1.25, 0, .13, .13, .13, glow([1, .15, .08]), 7, 5); }); }); }
/* a block of the space station: metal plates, lit windows, pipes and aerials */
function hull(g, sc, c, r, edge) {
  const { x, z } = sc.xz(c, r), low = sc.low(c, r), cl = sc.climbDefs.find(k => k[0] === c && k[1] === r), h = low ? LOW : cl ? cl[4] : edge ? 9 + rs() * 5 : 8 + rs() * 5, H = [], q = sc.cell / 4, col = pickc(hulls);
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const k = low || cl ? h : h * (.75 + rs() * .25); H.push([j, i, k]); g.box('metal', x + i * q, 0, z + j * q, q * 2, k, q * 2, col, 4.5, 'metal', low || cl ? [.5, .58, .66] : [.36, .4, .48]); if (low || cl) continue;
    const u = rs(), X = x + i * q, Z = z + j * q; if (u < .16) dish(g, X, k, Z, .8 + rs() * .5, rs() * 6); else if (u < .4) { g.tube('metal', [[X, k, Z, .1], [X, k + 2 + rs() * 3, Z, .04]], 5, [.7, .72, .75]); g.ball('plain', X, k + 2, Z, .16, .16, .16, glow([1, .15, .1]), 6, 4); } else if (u < .6) g.box('metal', X, k, Z, 2, .9, 1.4, [.5, .55, .62], 2); }
  if (!edge) sc.hts[c + ',' + r] = H.sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(v => v[2]); if (cl) climbWall(g, sc, cl, x, z);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (/[#D]/.test(sc.ch(c + dx, r + dz)) || (cl && cl[2] === dx && cl[3] === dz)) continue; g.at(chain(tr(x + dx * sc.cell / 2, 0, z + dz * sc.cell / 2), ry(Math.atan2(dx, dz))), g => {
      g.box('plain', 0, .35, .03, 8.8, .16, .07, rs() < .75 ? CY : OR, 1); if (rs() < .55) for (let i = -1; i <= 1; i++) g.box('plain', i * 2.7, 2.6, .03, 1.9, 1.1, .08, rs() < .6 ? glow(pickc([[1, .8, .45], [.4, .8, 1], [.3, .55, .8]])) : [.05, .07, .1], 1); else { for (const o of [-3, -2.4, 2.7]) g.tube('metal', [[o, 0, .3, .2], [o, 4.8, .3, .2], [o + .5, 5.3, .1, .2]], 7, pickc([[.75, .42, .15], [.5, .56, .64], [.7, .2, .15]])); g.box('metal', .3, 1.3, .15, 2.4, 1.9, .4, [.4, .46, .54], 2); for (let i = 0; i < 5; i++) g.box('plain', -.5 + i * .4, 2.5, .37, .2, .2, .05, glow(pickc([[1, .2, .1], [.2, 1, .4], [1, .8, .2]])), 1); } }); }
}
const crust = (a, b) => { const n = Math.sin(a * .9 + Math.sin(b * .7) * 2) + Math.sin(b * 1.1 + Math.sin(a * .5) * 2.4); return n > .9 ? glow([1, .82, .25]) : n > -.4 ? glow([1, .36, .04]) : glow([.42, .07, .02]); };
SCENES.base = () => {
  R.reseed(3003); const sc = base('base', BASE, 9, { fog: [.055, .07, .13], top: [.01, .012, .035], sun: R.norm([.55, 1, .35]), sunC: [1, .95, .86], sky: [.42, .5, .68], gnd: [.24, .22, .28], fogD: 1 / 130, space: true }, { big: true, space: true, low: bLow, ramps: BRAMP, climbDefs: BCLIMB, need: [8, 15] });
  const G0 = new Geo(), g = new Geo(), C = sc.cell, h = C / 2, at = (c, r) => sc.xz(c, r);
  const la = at(5, 10), lb = at(14, 11), L = sc.lake = { x0: la.x - h, x1: lb.x + h, z0: la.z - h, z1: lb.z + h, y: LAKE }; L.at = (x, z) => -1 + (BED + 1) * Math.max(0, Math.min(1, Math.min(x - L.x0, L.x1 - x, z - L.z0, L.z1 - z) / 6));
  sc.lava = []; const LV = new Geo();
  for (let r = 0; r < sc.rows; r++) for (let c = 0; c < sc.cols; c++) { const ch = sc.ch(c, r), { x, z } = at(c, r), park = ch === 'p' || ch === '3';
    const rim = (k, col, y) => { for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (sc.ch(c + dx, r + dz) !== k) { const a = [x + dx * h - dz * h, z + dz * h - dx * h], b = [x + dx * h + dz * h, z + dz * h + dx * h]; G0.quad('metal', [a[0], y, a[1]], [b[0], y, b[1]], [b[0], 0, b[1]], [a[0], 0, a[1]], col, 3, .4, [-dx, .1, -dz]); if (sc.ch(c + dx, r + dz) !== '#') g.box('plain', x + dx * (h + .15), 0, z + dz * (h + .15), dx ? .3 : C, .1, dz ? .3 : C, k === 'l' ? glow([1, .7, .1]) : CY, 1); } };
    if (ch === 'w') { patch(G0, 'metal', x - h, z - h, x + h, z + h, 6, L.at, (a, b) => mix([.6, .7, .78], [.2, .4, .5], -L.at(a, b) / 10), 3); rim('w', [.6, .66, .72], -1.1); continue; }
    if (ch === 'l') { sc.lava.push({ x, z }); patch(LV, 'plain', x - h, z - h, x + h, z + h, 8, () => -.35, crust, 1); rim('l', [.4, .16, .1], -.5); continue; }
    if (ch === '/') { skirt(G0, sc, c, r, 'metal', [.5, .56, .64]); const f = (a, b) => sc.floor(Math.max(x - h + .001, Math.min(x + h - .001, a)), Math.max(z - h + .001, Math.min(z + h - .001, b))); patch(G0, 'metal', x - h, z - h, x + h, z + h, 3, f, [.62, .68, .76], 3); const [a, b] = sc.ramps[c + ',' + r]; for (let i = 0; i < 4; i++) { const t = -3.2 + i * 2.1, X = x + a * t, Z = z + b * t; g.at(chain(tr(X, f(X, Z) + .05, Z), ry(Math.atan2(a, b)), rx(-Math.atan(LOW / C))), g => { for (const s of [-1, 1]) g.at(chain(tr(s * .75, 0, 0), ry(-s * .7)), g => g.box('plain', 0, 0, 0, 2, .06, .35, glow([1, .75, .15]), 1)); }); } continue; }
    if (ch === '#') { hull(g, sc, c, r, r === 0 || c === 0 || r === sc.rows - 1 || c === sc.cols - 1); continue; }
    if (park) patch(G0, 'grass', x - h, z - h, x + h, z + h, 3, () => 0, [.36, .62, .3], 3); else G0.quad('metal', [x - h, 0, z + h], [x + h, 0, z + h], [x + h, 0, z - h], [x - h, 0, z - h], pickc([[.5, .55, .62], [.55, .6, .68], [.46, .5, .58]]), 3, 3, [0, 1, 0]);
    if (park) { for (let i = 0; i < 3; i++) { const a = x + (rs() - .5) * 7.5, b = z + (rs() - .5) * 7.5; if (ch === '3' && Math.hypot(a - x, b - z) < 3) continue; rs() < .7 ? fern(g, a, b, .6 + rs()) : mushroom(g, a, b, .8 + rs()); } continue; } // ORBIT's garden: the last green place
    if (ch === '.' && rs() < .3) G0.quad('plain', [x - .14, .02, z + 1.6], [x + .14, .02, z + 1.6], [x + .14, .02, z - 1.6], [x - .14, .02, z - 1.6], CY, 1, 1, [0, 1, 0]);
  }
  sc.lavaMesh = LV.done();
  for (const [c0, r0, c1] of [[10, 7, 14], [10, 17, 12]]) { const a = at(c0, r0), b = at(c1, r0), x0 = a.x + h - .4, x1 = b.x - h + .4, z0 = a.z - 2.2, z1 = a.z + 2.2; sc.decks.push({ x0, x1, z0, z1, y: LOW + .1 }); g.box('metal', (x0 + x1) / 2, LOW - .3, a.z, x1 - x0, .4, 4.4, [.62, .68, .76], 2.5); for (const s of [-1, 1]) g.box('plain', (x0 + x1) / 2, LOW + .1, a.z + s * 2.2, x1 - x0, .4, .14, CY, 1); }
  // laser fences: two posts and three beams that switch on and off
  sc.lasers = [[1, 10], [18, 11], [6, 4], [13, 4], [6, 16], [18, 7.5]].map(([c, r], i) => { const p = at(c, r); for (const s of [-1, 1]) { g.box('metal', p.x + s * 4.2, 0, p.z, .6, 3.7, .8, [.24, .27, .33], 1.5); g.box('plain', p.x + s * 4.2, 3.7, p.z, .5, .3, .6, glow([1, .1, .1]), 1); } return { ...p, t: i * 1.3 }; });
  // Tex's rocket, parked near the start
  const rk = at(13.6, 18.2); g.at(tr(rk.x, 0, rk.z), g => { g.loft('metal', smooth3([[0, 1.2, 0, .9], [0, 2.4, 0, 1.45], [0, 5.5, 0, 1.4], [0, 8, 0, .85], [0, 9.6, 0, .02]]), 16, u => u > .7 ? [.95, .3, .15] : [.94, .93, .88], 2); g.tube('metal', [[0, .3, 0, .95], [0, 1.3, 0, .6]], 12, [.3, .3, .34]); for (let i = 0; i < 3; i++) g.at(ry(i * 2.094 + .5), g => g.loft('metal', [[0, 3.2, 1.3, .06, .1], [0, 1.6, 1.9, .08, .7], [0, 0, 2.5, .1, .5]], 6, [.95, .3, .15], 1)); g.ball('plain', 0, 5.6, -1.25, .5, .5, .25, glow([.4, .85, 1]), 12, 8); }); sc.props.push({ x: rk.x, z: rk.z, r: 1.7, h: 9 });
  // the bottom of the cooling tank: humming computers and pipes
  g.at(tr(0, BED, 0), g => { for (let i = 0; i < 20; i++) { const x = L.x0 + 7 + rs() * (L.x1 - L.x0 - 14), z = L.z0 + 6.5 + rs() * (L.z1 - L.z0 - 13); g.box('metal', x, 0, z, 1.4, 1.2 + rs() * 1.6, 1.4, [.22, .28, .36], 2); for (let k = 0; k < 3; k++) g.box('plain', x, .3 + k * .35, z + .72, .9, .12, .04, glow(pickc([[.2, 1, .5], [.2, .7, 1], [1, .6, .2]])), 1); } });
  sc.water = mesh(g => patch(g, 'plain', L.x0, L.z0, L.x1, L.z1, 1, () => LAKE, [1, 1, 1], 12));
  sc.eggs = [[4, 8], [11.5, 10.5], [4, 3], [16, 10], [15, 7.5]].map(p => at(...p));
  sc.doors = [[2, 4, -1, 0, 'friend'], [10, 16, 1, 0, 'trap'], [17, 4, 1, 0, 'loot']].map(([c, r, nx, nz, kind]) => { const m = at(c, r); return { key: c + ',' + r, kind, nx, nz, cx: m.x, cz: m.z, x: m.x + nx * h, z: m.z + nz * h }; });
  sc.trail = [[8.7, 8], [9.3, 8], [10, 8], [10, 7], [11, 7], [12, 7], [13, 7], [14, 7], [14, 15.7], [14, 16.3], [14, 17], [12.5, 17], [11, 17], [9.5, 17], [7, 10.5], [8, 10.5], [10, 10.5], [13, 10.5], [3, 7.5], [5.5, 7.5]].map(p => at(...p));
  const k = sc.marks['3'][0]; sc.crane = { x: k.x, z: k.z, y: 5.6 }; g.at(tr(k.x - 4, 0, k.z), g => { g.tube('metal', [[0, 0, 0, .9], [0, .8, 0, .7]], 10, [.3, .34, .4]); g.tube('metal', [[0, .6, 0, .4], [-.6, 5, 0, .35]], 8, [.95, .6, .1]); g.ball('metal', -.6, 5, 0, .6, .6, .6, [.3, .34, .4], 10, 7); g.tube('metal', [[-.6, 5, 0, .33], [2.2, 9.4, 0, .26]], 8, [.95, .6, .1]); g.ball('metal', 2.2, 9.4, 0, .42, .42, .42, [.3, .34, .4], 9, 6); g.tube('metal', [[2.2, 9.4, 0, .22], [4, 8.8, 0, .18]], 7, [.95, .6, .1]); }); sc.props.push({ x: k.x - 4, z: k.z, r: .8, h: 6 }); // a robot arm that holds on tight
  footprints(sc, [[6, 12], [6, 14], [3.6, 14]]);
  sc.vents = [[8, 12], [11, 9], [16, 6]].map(p => at(...p)); sc.vents.forEach((v, i) => { v.t = i * 1.3; G0.quad('metal', [v.x - 1.3, .03, v.z + 1.3], [v.x + 1.3, .03, v.z + 1.3], [v.x + 1.3, .03, v.z - 1.3], [v.x - 1.3, .03, v.z - 1.3], [.3, .16, .12], 1, 1, [0, 1, 0]); });
  sc.fallZones = [[4, 9], [3, 6], [16, 9], [16, 12], [12, 2]].map(p => at(...p));
  sc.spawns = [['bot', 12, 12], ['bot', 6, 13], ['slime', 8, 14], ['carno', 16, 15], ['bot', 1, 13], ['bot', 18, 13], ['bot', 8, 6], ['bot', 11, 6.2], ['slime', 5, 9], ['giga', 9.5, 5.5], ['bot', 1, 6], ['slime', 17, 12], ['rex', 4, 2.4], ['bot', 13, 9], ['bot', 18, 6], ['giga', 16, 2.4], ['bot', 13, 2.4], ['carno', 6, 2.4], ['bot', 1, 3], ['carno', 3, 6], ['slime', 8, 9], ['drone', 9, 13], ['drone', 4, 9], ['drone', 15, 9], ['drone', 10, 3], ['drone', 17, 14.6]].map(([type, c, r]) => ({ type, ...at(c, r), ram: null, col: type === 'slime' ? [1, .42, .06] : null }));
  sc.friends = [[5, 12], [11, 14], [2, 9], [16, 12]].map(p => at(...p));
  gateway(sc, g, G0, [.5, .56, .64]);
  return finish(sc, G0, g);
};
const smooth3 = P => { const o = []; for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < 3; j++) { const t = j / 3; o.push(P[i].map((v, k) => v + (P[i + 1][k] - v) * t)); } o.push(P[P.length - 1]); return o; };
/* ---------- the launch pad, where ORBIT's robot T. rex guards the off switch ---------- */
SCENES.pad = () => {
  R.reseed(717); const sc = base('pad', ARENA, 7, { fog: [.08, .06, .13], top: [.012, .012, .04], sun: R.norm([-.35, 1, .5]), sunC: [.95, .88, .85], sky: [.45, .46, .62], gnd: [.26, .18, .2], fogD: 1 / 120, space: true }, { arena: true, space: true, pools: [] });
  const G0 = new Geo(), g = new Geo(), C = 7, h = C / 2;
  for (let r = 0; r < sc.rows; r++) for (let c = 0; c < sc.cols; c++) { const { x, z } = sc.xz(c, r);
    if (sc.ch(c, r) === '#') { const d = Math.hypot(x, z), t = 4 + Math.max(0, d - 33) * .35 + rs() * 3, col = pickc(hulls); g.box('metal', x, 0, z, C, t, C, col, 4); if (Math.abs(x) > 8 || z > 0) { if (rs() < .3) dish(g, x, t, z, 1 + rs(), Math.atan2(-x, -z)); else if (rs() < .5) { g.box('metal', x, t, z, 3, 3 + rs() * 4, 3, [.3, .34, .42], 2); g.box('plain', x, t + 1.4, z, 3.1, .3, 3.1, rs() < .5 ? OR : CY, 1); } } const a = Math.atan2(-x, -z); g.at(chain(tr(x, 0, z), ry(Math.round(a / (Math.PI / 2)) * Math.PI / 2)), g => g.box('plain', 0, 1.4, h + .04, 6.4, .3, .08, OR, 1)); continue; }
    G0.quad('metal', [x - h, 0, z + h], [x + h, 0, z + h], [x + h, 0, z - h], [x - h, 0, z - h], pickc([[.44, .47, .55], [.4, .43, .5]]), 2, 2, [0, 1, 0]); }
  for (const [d, w, c] of [[25, .5, glow([1, .65, .08])], [12, .35, CY], [5, .3, CY]]) for (let i = 0; i < 48; i++) { if (d === 25 && i % 2) continue; const a = i / 48 * 6.283, b = (i + 1) / 48 * 6.283, P = (q, e) => [Math.sin(q) * e, .03, Math.cos(q) * e]; G0.quad('plain', P(a, d), P(b, d), P(b, d + w), P(a, d + w), c, 1, 1, [0, 1, 0]); }
  // the big red off switch
  g.at(tr(0, 0, -34), g => { g.box('metal', 0, 0, 0, 9, 7, 2, [.3, .33, .4], 3); g.box('plain', 0, 1.4, 1.02, 6.4, 4.6, .1, glow([1, .7, .1]), 1); g.box('metal', 0, 1.8, 1.1, 5.6, 3.8, .2, [.2, .22, .28], 2); g.ball('plain', 0, 3.7, 1.4, 1.5, 1.5, .8, glow([1, .08, .05]), 18, 10); });
  return finish(sc, G0, g);
};
})();
