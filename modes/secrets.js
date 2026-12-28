'use strict';
/* secrets.js: three things that sit on top of the ride.
     fuel     the rockets burn fuel, and it only comes from glowing blue fuel cells. An empty rocket still coughs out one little hop
     secrets  three silly ones in every world, found by ear: a chicken in disguise, a rubber duck, a golden toilet and friends (G.prog.sec)
     clues    what the crew wonders about goes on the mystery board (modes/board.js), and gets its answer when the story tells it
   world.js calls in here through G.X. */
(() => {
const { W, H, g, txt, circle, rr, clamp, rnd, pick } = G, { chain, tr, rx, ry, rz, sc } = R.M, PI = Math.PI, X = G.X;
const { talk, toast, sayNow, drop, bit, burst, smoke, shake, near, dist, wrap, sees, push, ground, turnTo, everyone, saveAll, at, can } = G.K;
let S = null; const easy = (a, b) => S.easy ? a : b, idle = () => !S.over && !S.pad && !S.show && !S.win;
const once = k => { const o = G.prog.once = G.prog.once || {}; if (o[k] || !talk(k, 1)) return false; for (const q of everyone()) (q.once = q.once || {})[k] = 1; saveAll(); return true; };

/* ---------- rocket fuel ---------- */
/* a full tank lasts 8 seconds of flying, a bigger tank from the shop longer. On the easy level it burns slowly and never quite runs out */
const TANK = () => 1 + .5 * (G.prog.tank || 0), SECS = () => easy(26, 8) * TANK(), LOW = .26, STREET = 4, ROOF = 2, WAIT = () => easy(40, 60);
X.burn = dt => { const p = S.P; p.fuel = Math.max(easy(.1, 0), p.fuel - dt / SECS()); };
X.cough = () => { const p = S.P; G.fx('putt'); smoke(p.x, p.y + 1, p.z, 6, [.22, .2, .2], 1); for (let i = 0; i < 5; i++) bit(p.x + rnd(-.6, .6), p.y + 1.2, p.z + rnd(-.6, .6), { vy: -3, life: .35, s0: .6, s1: .1, c: [1, .5, .1] }); if (!talk('fuel_out', 45)) toast('🔋 ❓', '#8fe6ff'); };
X.cell = i => { const p = S.P; p.fuel = Math.min(1, p.fuel + .5); p.dry = false; p.cheer = Math.max(p.cheer, .8); G.fx('fill'); burst(i.x, i.y + .4, i.z, 22, [.3, .85, 1], 7); S.rings.push({ x: p.x, z: p.z, y: p.y + .5, r: .5, v: 12, max: 5, c: [.3, .85, 1] }); S.fillT = 1;
  if (i.spot) i.spot.t = WAIT(); for (const q of everyone()) q.cells = (q.cells || 0) + 1; G.saveProg(); if (!once('cell_first') && S.sc.th === 'sewer') once('cell_hand'); };
/* a soft blue beam, so that a cell can be seen from the other end of the street */
X.cellGlow = i => { const k = .8 + .2 * Math.sin(S.t * 4 + i.x), far = dist(i, S.P) > 7; R.puff(i.x, i.y + .55, i.z, 2.1 * k, [.2, .75, 1], .42, true); if (far) for (let n = 0; n < 7; n++) R.puff(i.x, i.y + 1.8 + n * 1.15, i.z, 1 - n * .06, [.25, .8, 1], .3 * (1 - n / 8), true); if (near(i, 26)) R.light(i.x, i.y + 1.4, i.z, [.3, 1.1, 1.8], 7); };
const put = (q, sky) => { const i = { kind: 'cell', x: q.x, z: q.z, y: sky ? 17 : q.y + .75, vx: 0, vz: 0, vy: 0, t: 0, fly: !!sky, spot: sky ? null : q }; S.items.push(i); return i; };
function fuel(dt) { const p = S.P, C = S.items.filter(i => i.kind === 'cell'); S.fillT = Math.max(0, (S.fillT || 0) - dt); S.low = can('fly') && p.fuel < LOW && !S.sc.room; S.cellAt = null;
  if (!can('fly')) return; if (C.length) { const v = i => dist(i, p) + Math.abs(i.y - p.y) * 2.4; S.cellAt = C.reduce((a, b) => v(a) < v(b) ? a : b); }
  if (S.sc.big && S.cells) for (const q of S.cells) { if (C.some(i => i.spot === q)) continue; q.t -= dt * (S.low && !C.length ? 5 : 1); if (q.t <= 0 && dist(q, p) > 7) { q.t = 0; put(q); if (near(q, 40)) burst(q.x, q.y + .8, q.z, 10, [.3, .85, 1], 4); } }
  if (S.sc.arena && !S.win && !S.over) { S.cellT = (S.cellT ?? 3) - dt; if (S.cellT <= 0 && p.fuel < .6 && C.length < 2) { S.cellT = easy(9, 12); for (let n = 0; n < 12; n++) { const a = rnd(0, 6.28), r = rnd(8, 14), q = { x: Math.sin(a) * r, z: Math.cos(a) * r }; if (dist(q, p) < 6 || (S.sc.pools || []).some(k => dist(k, q) < k.s + 1.5) || S.sc.props.some(k => dist(k, q) < k.r + 1.5)) continue; put(q, true); G.fx('beep'); break; } } }
  if (S.low && idle() && S.calm > 1) talk('fuel_low', 60); }

/* ---------- where things go: worked out once for each place, always on streets that can be reached ---------- */
const WORLD = { city: ['nug0', 'duck', 'loo'], jungle: ['nug1', 'choir', 'baby'], base: ['nug2', 'snack', 'arcade'], sewer: ['nug3', 'washer', 'duck2'], nuke: ['nug4', 'micro', 'gnome'], core: ['nug5', 'button', 'dusty'] };
const ALL = G.SECRETS = Object.values(WORLD).flat(); G.secretsIn = w => WORLD[w] || [];
const PIC = { nug: '🐔', duck: '🦆', duck2: '🦆', loo: '🚽', choir: '🍄', baby: '🦖', snack: '🍪', arcade: '🕹️', washer: '🧦', micro: '🍿', gnome: '🎅', button: '🪩', dusty: '🤖' }, kindOf = id => id.replace(/^nug\d$/, 'nug'); G.secretPic = id => PIC[kindOf(id)];
const SOLID = { choir: 1.7, snack: 1.15, arcade: .95, washer: 1.25, micro: 1.3, loo: .8 }, SHOT = { duck: [1.7, 2.6], duck2: [1.7, 2.6], choir: [2.5, 3.4], snack: [1.5, 3.4], washer: [1.6, 2.8], micro: [1.6, 2.6] };
const has = (id, P = G.prog) => (P.sec || []).includes(id), far = (L, n, seeds) => { const out = []; L = [...L]; while (out.length < n && L.length) { let b = 0, bv = -1; L.forEach((q, i) => { const v = Math.min(...[...seeds, ...out].map(k => dist(k, q))); if (v > bv) { bv = v; b = i; } }); out.push(L.splice(b, 1)[0]); } return out; };
function plan(s) { if (s.plan) return s.plan; const m = s.marks, shut = new Set([...'CFG'].flatMap(k => m[k] || []).concat((s.doors || []).map(d => s.cr(d.cx, d.cz))).map(q => q.c + ',' + q.r)), S0 = m.S[0], seen = new Set([S0.c + ',' + S0.r]), Q = [[S0.c, S0.r]];
  while (Q.length) { const [c, r] = Q.shift(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (c + a) + ',' + (r + b); if (!seen.has(k) && !shut.has(k) && !s.wall(c + a, r + b)) { seen.add(k); Q.push([c + a, r + b]); } } }
  const start = s.xz(S0.c, S0.r), keep = [...s.climbs, ...s.doors, s.door, ...Object.values(m).flat(), ...s.vents, ...s.pits, ...s.webs, ...(s.shelters || []), ...(s.warps || []).flatMap(w => [w.a, w.b]), ...(s.kegs || []), ...(s.fires || []), ...s.eggs];
  const busy = (x, z, k) => s.solid(x, z) || Math.abs(s.floor(x, z, .5)) > .05 || keep.some(q => Math.hypot(q.x - x, q.z - z) < k + (q.r || 0) * .7) || s.props.some(q => Math.hypot(q.x - x, q.z - z) < q.r + k * .55);
  const open = [], wall = []; for (let r = 1; r < s.rows - 1; r++) for (let c = 1; c < s.cols - 1; c++) { if (!seen.has(c + ',' + r) || s.ch(c, r) !== '.') continue; const q = s.xz(c, r); if (!busy(q.x, q.z, 3)) open.push({ x: q.x, z: q.z, y: 0, c, r });
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (s.ch(c + a, r + b) !== '#') continue; const x = q.x + a * (s.cell / 2 - 1.75), z = q.z + b * (s.cell / 2 - 1.75); if (busy(x, z, 2.7) || dist({ x, z }, start) < 24) continue; wall.push({ x, z, y: 0, c, r, yaw: Math.atan2(-a, -b) }); } }
  const roofs = s.climbs.filter(k => k.h > 7).map(k => ({ x: k.x - k.nx * s.cell * .5, z: k.z - k.nz * s.cell * .5, h: k.h })).map(q => ({ ...q, y: s.floor(q.x, q.z, 60) })).filter(q => Math.abs(q.y - q.h) < 1 && !s.eggs.some(e => dist(e, q) < 4));
  const P = s.plan = { cells: [...far(open, STREET, [start]), ...far(roofs, ROOF, [start])], sec: {} }, used = [start, ...P.cells], take = (L, near0) => { const q = far(L.filter(q => !used.some(u => dist(u, q) < near0)), 1, used)[0] || far(L, 1, used)[0]; used.push(q); return q; };
  for (const id of G.secretsIn(s.name)) { const k = kindOf(id); let q;
    if (k === 'duck' || k === 'duck2') { const L = s.lake; q = { x: (L.x0 * .62 + L.x1 * .38), z: (L.z0 * .4 + L.z1 * .6), y: -.62, yaw: .6 }; }
    else if (k === 'loo') { const L = []; for (let r = 1; r < s.rows - 1; r++) for (let c = 1; c < s.cols - 1; c++) { const m = s.xz(c, r); if (s.ch(c, r) !== '#' || !s.low(c, r) || Math.abs(s.floor(m.x, m.z, 60) - 6) > .1 || s.eggs.some(e => dist(e, m) < 5) || s.climbs.some(k => dist(k, m) < 6)) continue; L.push({ x: m.x, z: m.z, y: 6, yaw: PI }); } q = take(L, 0); }
    else q = take(k === 'button' || k === 'nug' || k === 'gnome' ? open : wall, 20);
    P.sec[id] = { yaw: 0, ...q }; if (SOLID[k]) s.props.push({ x: q.x, z: q.z, r: SOLID[k], h: q.y + 2.6, sec: true }); }
  return P; }

/* ---------- the secrets ---------- */
function lay(s) { const P = plan(s); S.cells = P.cells.map((q, i) => ({ ...q, t: 0 })); S.sox = []; S.discoT = 0;
  S.sec = G.secretsIn(s.name).map((id, i) => { const k = kindOf(id), q = { id, k, ...P.sec[id], t: rnd(0, 9), ph: 0, sp: 0, n: 0, hold: 0, cd: 0, ear: 3 + i * 2.5, done: has(id), wt: 0, sta: 2, flap: 0 }; q.hx = q.x; q.hz = q.z; q.yh = q.yaw; if (SHOT[k]) S.obj.push({ id: 'sec', sec: q, x: q.x, z: q.z, r: SHOT[k][0], h: q.y + SHOT[k][1], y0: q.y - .8, aimY: q.y + 1.2, need: 0, hp: 1 }); return q; }); }
/* prizes: a duck for six secrets, a Nugget for all six Nuggets, a detective's hat for everything. They wait in the shop's dressing-up page */
G.secretHats = P => { const L = P.sec || []; return [L.length >= 6 && 'duck', L.filter(i => i.startsWith('nug')).length >= 6 && 'nugget', L.length >= ALL.length && 'tec'].filter(Boolean); };
const HATS = { duck: '🦆', nugget: '🐔', tec: '🕵️' };
function got(q) { q.done = true; if (has(q.id)) return false; const was = G.secretHats(G.prog); for (const P of everyone()) { P.sec = P.sec || []; if (!P.sec.includes(q.id)) P.sec.push(q.id); P.own = P.own || []; for (const h of G.secretHats(P)) if (!P.own.includes(h)) P.own.push(h); } saveAll();
  const n = G.prog.sec.length, hats = G.secretHats(G.prog).filter(h => !was.includes(h)), L = [q.k === 'nug' ? 'nug_' + q.id.slice(3) : 'sec_' + q.id]; if (n === 1) L.push('sec_first'); if (hats.includes('duck')) L.push('sec_hat'); if (hats.includes('nugget')) L.push('a_nug'); if (hats.includes('tec')) L.push('sec_all');
  G.earn(25); S.P.cheer = 2.5; G.jingle(); S.secUp = { t: q.k === 'arcade' ? -4.8 : 0, ic: G.secretPic(q.id), n, hats: hats.map(h => HATS[h]).join('') }; sayNow(...L); S.quiet = S.t + 12; return true; }
const rain = (q, n, c = 3) => { for (let i = 0; i < n; i++) drop('coin', q.x, q.z, q.y + 1.6, c); };
/* shooting at something silly */
X.secHit = o => { const q = o.sec; o.hit = 1; if (q.k === 'duck' || q.k === 'duck2') { if (q.up) return; q.n++; q.spin = 1; G.fx('quack'); burst(q.x, q.y + 1.5, q.z, 10, [1, .85, .2], 6); if (q.n >= 3) { q.up = .01; S.obj = S.obj.filter(k => k !== o); G.fx('boing'); rain(q, 4); got(q); } return; }
  if (q.k === 'choir') { if (q.sing > 0) return; G.fx('note' + q.n); q.n++; burst(q.x + (q.n - 2.5) * 1.25 * Math.cos(q.yaw), 2.6, q.z - (q.n - 2.5) * 1.25 * Math.sin(q.yaw), 10, [1, .7, .9], 5); if (q.n >= 4) { q.sing = 7; q.b = .5; got(q); rain(q, 3); } return; }
  if (q.on > 0 || q.cd > 0) return; q.n++; q.jolt = 1; G.fx('clink'); burst(q.x, 1.6, q.z, 6, [1, .9, .6], 5); if (q.n % 3) return; got(q);
  if (q.k === 'snack') { G.fx('smash'); G.fx('pick', .2); q.give = (q.give || 0) + 1; if (q.give < 3) for (let i = 0; i < 2; i++) drop('heart', q.x + Math.sin(q.yaw) * 2, q.z + Math.cos(q.yaw) * 2, 1); rain({ x: q.x + Math.sin(q.yaw) * 2, z: q.z + Math.cos(q.yaw) * 2, y: 0 }, q.give < 3 ? 3 : 1); q.cd = 3; }
  if (q.k === 'washer') { q.on = 4.5; G.fx('splash'); q.cd = 9; } if (q.k === 'micro') { q.on = 2.4; q.b = 0; q.cd = 12; } };
const fling = (q, kind, n) => { for (let i = 0; i < n && S.sox.length < 90; i++) { const a = q.yaw + rnd(-1.1, 1.1), v = rnd(3, 11); S.sox.push({ kind, x: q.x + Math.sin(q.yaw), y: q.y + 1.5, z: q.z + Math.cos(q.yaw), vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: rnd(6, 14), a: rnd(0, 6), t: 0, life: rnd(5, 9), s: rnd(.8, 1.3) }); } };
/* standing still next to something: how much of the wait is done */
const still = (q, dt, r, T) => { const p = S.P, on = idle() && dist(q, p) < r && Math.abs(p.y - q.y) < 2.5 && Math.abs(p.v) < 1 && p.on; q.hold = clamp(q.hold + (on ? dt / T : -dt * 1.5), 0, 1); if (q.hold < 1) return false; q.hold = 0; return true; };

/* Nugget the chicken: pecks about, and runs for it when somebody comes. She gets puffed out, though */
const free = (x, z) => { const s = S.sc, f = s.floor(x, z, .5); return !s.solid(x, z) && f > -.3 && f < 1.3 && !s.props.some(k => Math.hypot(k.x - x, k.z - z) < k.r + .6) && !s.pits.some(k => Math.hypot(k.x - x, k.z - z) < k.r + .5); };
const way = (q, a0, w) => { let b = a0, bv = -1e9; for (let i = 0; i < 14; i++) { const a = a0 + i * PI / 7; let n = 0; while (n < 6 && free(q.x + Math.sin(a) * (n + 1) * 1.5, q.z + Math.cos(a) * (n + 1) * 1.5)) n++; const v = n * 1.1 + Math.cos(a - a0) * w + Math.cos(a - q.yaw) * .8; if (v > bv) { bv = v; b = a; } } return b; };
const step = (q, a, v, dt) => { q.yaw = wrap(q.yaw + clamp(wrap(a - q.yaw), -dt * 11, dt * 11)); q.lx = q.x; q.lz = q.z; q.x += Math.sin(q.yaw) * v * dt; q.z += Math.cos(q.yaw) * v * dt; push(q, .8); if (!free(q.x, q.z)) { q.x = q.lx; q.z = q.lz; q.go = null; } q.y = ground(q); q.sp = v / 7; q.ph += v * dt * 2.6; };
function hen(q, dt) { const p = S.P, d = dist(q, p), away = Math.atan2(q.x - p.x, q.z - p.z); q.flap = Math.max(0, q.flap - dt * 1.4); q.sp = 0; if (!idle()) return;
  if (!q.done && d < 2.7 && Math.abs(p.y - q.y) < 2.6) { q.pop = 1; q.flap = 1; G.fx('cluck'); G.fx('pop'); burst(q.x, q.y + 1.6, q.z, 40, pick([[1, .8, .3], [.6, .9, 1], [1, .5, .7]]), 10, { s0: .6, life: 1 }); for (let i = 0; i < 14; i++) bit(q.x + rnd(-.6, .6), q.y + rnd(.6, 2), q.z + rnd(-.6, .6), { vx: rnd(-3, 3), vy: rnd(1, 4), vz: rnd(-3, 3), g: 2, life: 1.8, s0: .28, s1: .2, c: [1, 1, .95], add: false }); rain(q, 3); got(q); return; }
  if (!q.done && d < easy(7, 10) && Math.abs(p.y - q.y) < 6) { if (!(q.run > 0)) { G.fx('cluck'); q.flap = 1; } q.run = 1.2; }
  q.run = Math.max(0, (q.run || 0) - dt); if (q.run > 0) { if (q.puffed > 0) { q.puffed -= dt; q.flap = 0; return; } if ((q.sta -= dt) < 0) { q.sta = easy(1.5, 3); q.puffed = easy(1.8, 1.2); bit(q.x, q.y + 2.4, q.z, { vy: 1, life: .8, s0: .5, s1: .9, c: [.9, .95, 1], a: .6, add: false }); return; } if ((q.wt -= dt) < 0 || q.go == null) { q.wt = .22; q.go = way(q, away, 3.4); } q.flap = Math.max(q.flap, .5); return step(q, q.go, easy(5.6, 10.3), dt); }
  q.sta = Math.min(2.6, q.sta + dt); if ((q.wt -= dt) < 0) { q.wt = rnd(1.2, 3.4); q.go = Math.random() < .5 ? null : way(q, Math.hypot(q.x - q.hx, q.z - q.hz) > 5 ? Math.atan2(q.hx - q.x, q.hz - q.z) : rnd(0, 6.28), 2); } if (q.go != null) step(q, q.go, 1.7, dt); }
/* the little followers: a baby dinosaur who trusts you, and Dusty, who tidies up behind you */
function tail(q, dt, gap, top) { const p = S.P, a = p.yaw + PI + (q.k === 'dusty' ? .5 : -.5), t = { x: p.x + Math.sin(a) * gap, z: p.z + Math.cos(a) * gap }, d = dist(q, t); q.sp = 0; if (dist(q, p) > 36 && !p.wet && p.y < 2 && free(t.x, t.z)) { q.x = t.x; q.z = t.z; smoke(q.x, .4, q.z, 4); return; } if (d < 1.6) { q.yaw += wrap(p.yaw - q.yaw) * Math.min(1, dt * 3); return; } if ((q.wt -= dt) < 0 || q.go == null) { q.wt = .25; q.go = d < 7 && free(q.x + (t.x - q.x) / d * 1.5, q.z + (t.z - q.z) / d * 1.5) ? Math.atan2(t.x - q.x, t.z - q.z) : S.path0 ? G.worldToward(q, p, S.path0) : Math.atan2(t.x - q.x, t.z - q.z); } step(q, q.go, Math.min(top, 2 + d * 1.6), dt); }
/* is it on the screen, and near enough to notice? */
const inView = q => { const p = S.P, a = Math.abs(wrap(Math.atan2(q.x - p.x, q.z - p.z) - (p.view ?? p.yaw))); return dist(q, p) < 34 && a < .85 && sees(p, { ...q, aimY: (q.y || 0) + 1.2 }); };
function gnome(q, dt) { const p = S.P, v = inView(q); q.see = v ? (q.see || 0) + dt : 0; if (v && q.see > .35) { q.met = true; q.un = 0; if (q.n >= 3 && dist(q, p) < 16) { if (!q.done) { G.fx('giggle'); rain(q, 4); got(q); } } return; }
  if (v || !q.met || !idle() || p.wet || p.y > 3) return; q.un = (q.un || 0) + dt; if (q.un < 1.1) return; const L = []; for (let i = 0; i < 24; i++) { const a = (p.view ?? p.yaw) + PI + rnd(-1.5, 1.5), d = rnd(7, 13), k = { x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d }; if (free(k.x, k.z) && sees(p, { ...k, aimY: 1.2 })) L.push(k); } if (!L.length) return; const k = pick(L); q.x = k.x; q.z = k.z; q.yaw = Math.atan2(p.x - q.x, p.z - q.z); q.met = false; q.n++; q.un = 0; q.see = 0; if (q.n > 6) q.n = 3; G.fx('giggle'); }

const EAR = { nug: 'cluck', duck: 'quack', duck2: 'quack', loo: 'hum', choir: 'hum', baby: 'snore', snack: 'bleep', arcade: 'bleep', washer: 'splash', micro: 'beep', gnome: 'giggle', button: 'beep', dusty: 'bleep' };
function secrets(dt) { const p = S.P; if (S.sec.some(q => q.on === true || q.up === true)) { if ((S.p0T = (S.p0T || 0) - dt) < 0) { S.p0T = .6; S.path0 = G.worldFlow(p.x, p.z); } }
  for (const q of S.sec) { q.t += dt; q.cd = Math.max(0, q.cd - dt); q.jolt = Math.max(0, (q.jolt || 0) - dt * 3); q.note = Math.max(0, (q.note || 0) - dt); const d = dist(q, p), k = q.k;
    /* they give themselves away by the noises they make */
    if (!q.done && k !== 'gnome' && d < 27 && S.t > 14 && S.calm > 1.2 && idle() && !(q.hold > 0) && !(q.on > 0) && (q.ear -= dt) < 0) { q.en = (q.en || 0) + 1; q.ear = (d < 14 ? 5 : 7.5) + Math.min(18, Math.max(0, q.en - 3) * 3); q.note = 1.5; G.fx(EAR[k]); } if (d > 40) q.en = 0; /* calls out a few times, then only now and then */
    if (k === 'nug') hen(q, dt);
    else if (k === 'duck' || k === 'duck2') { q.spin = Math.max(0, (q.spin || 0) - dt * 1.2); if (q.up) { q.up += dt; q.y += dt * (2 + q.up * 7); q.x += Math.sin(q.up * 9) * dt * 7; q.z += Math.cos(q.up * 7) * dt * 7; if (Math.floor(q.up * 6) !== q.uf) { q.uf = Math.floor(q.up * 6); if (q.up < 3) { G.fx('jet'); if (q.uf % 5 === 0) G.fx('quack'); } bit(q.x, q.y, q.z, { vy: -5, life: 1.2, s0: 1, s1: 2, c: [.85, .95, 1], a: .6, add: false }); } } else q.y = -.62 + Math.sin(q.t * 1.4) * .09 + (q.spin > 0 ? Math.sin(q.spin * PI) * 1.1 : 0); q.yaw = q.yh + Math.sin(q.t * .3) * .8 + (q.up ? q.up * 9 : q.spin * 6.28); }
    else if (k === 'loo') { if (q.on > 0) { q.on -= dt; if (Math.random() < dt * 50) bit(q.x + rnd(-.3, .3), q.y + 1.1, q.z + .2, { vx: rnd(-2, 2), vy: rnd(8, 14), vz: rnd(-2, 2), g: 16, life: 1.5, s0: .35, s1: .2, c: [.4, .8, 1], a: .8 }); } else if (!q.cd && still(q, dt, 4, 1.9)) { q.on = 2.6; q.cd = 14; G.fx('flush'); rain(q, q.done ? 1 : 6); got(q); } }
    else if (k === 'arcade') { if (q.on > 0) { q.on -= dt; if ((q.b = (q.b || 0) - dt) < 0) { q.b = .5; G.fx('bleep'); } } else if (!q.cd && still(q, dt, 4.2, 1.9)) { q.on = 5; q.cd = 14; G.fx('pick'); rain(q, q.done ? 1 : 4); got(q); } }
    else if (k === 'choir') { if (q.sing > 0) { q.sing -= dt; if ((q.b -= dt) < 0) { const N = [0, 1, 2, 3, 2, 1, 2, 3, 3, 1, 0, 2]; q.b = .3; q.i = ((q.i ?? -1) + 1) % 12; G.fx('note' + N[q.i]); if (q.i % 4 === 0) G.fx('kick'); } if (q.sing <= 0) q.n = 0; } }
    else if (k === 'snack') { } else if (k === 'washer') { if (q.on > 0) { q.on -= dt; if (Math.random() < dt * 14) fling(q, 'sock', 1); if ((q.b = (q.b || 0) - dt) < 0) { q.b = .22; G.fx('thud'); } } }
    else if (k === 'micro') { if (q.on > 0) { q.on -= dt; if ((q.b -= dt) < 0) { q.b = .4; G.fx('beep'); } if (q.on <= 0) { G.fx('boom'); fling(q, 'corn', 46); shake(.5, q.x, q.z); for (let i = 0; i < 12; i++) G.fx('pop', i * .09); rain(q, 4); } } }
    else if (k === 'baby') { if (q.up) tail(q, dt, 4.6, easy(10, 12.5)); else { if (!q.done && d < 9 && Math.abs(p.v) > 6 && !(q.shy > 0)) { q.shy = 6; q.hold = 0; toast('🤫 🐾', '#cfe8ff'); G.fx('friend'); } q.shy = Math.max(0, (q.shy || 0) - dt); if (still(q, dt, 5, 2.4)) { q.up = true; q.flap = 1; G.fx('friend'); drop('heart', q.x, q.z, 1); drop('heart', q.x, q.z, 1); for (let i = 0; i < 10; i++) bit(q.x + rnd(-1, 1), rnd(1, 2.5), q.z + rnd(-1, 1), { vy: rnd(1, 3), life: 1.2, s0: .5, s1: .1, c: [1, .4, .6] }); got(q); } } }
    else if (k === 'gnome') gnome(q, dt);
    else if (k === 'button') { q.in = clamp((q.in || 0) + (S.discoT > 0 || d < 1.8 && p.y < 1 ? dt * 6 : -dt * 3), 0, 1); if (d < 1.8 && p.y < 1 && p.on && !q.cd && idle()) { q.cd = 30; S.discoT = 9; S.discoB = 0; G.fx('clink'); G.fx('door'); S.flash = .5; got(q); } }
    else if (k === 'dusty') { if (q.on === true) { tail(q, dt, 4.4, 13); if ((q.b = (q.b || 14) - dt) < 0) { q.b = rnd(16, 26); G.fx('bleep'); if (near(q, 14)) drop('coin', q.x, q.z, 1, 2); } } else if (d < 6 && p.y < 3 && idle()) { q.on = true; G.fx('bleep'); got(q); } } }
  for (const b of S.sox) { b.t += dt; b.vy -= 18 * dt; b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt; b.a += dt * (b.still ? 0 : 7); if (b.y < .12 && b.vy < 0) { b.y = .12; b.vy *= -.35; b.vx *= .5; b.vz *= .5; if (Math.abs(b.vy) < 1) { b.vy = 0; b.still = true; } } } S.sox = S.sox.filter(b => b.t < b.life);
  if (S.discoT > 0) { S.discoT -= dt; if ((S.discoB -= dt) < 0) { S.discoB = .42; S.discoN = (S.discoN || 0) + 1; G.fx('kick'); G.fx('note' + [0, 2, 1, 3, 2, 3, 1, 0][S.discoN % 8]); S.rings.push({ x: p.x, z: p.z, r: 1, v: 26, max: 18, c: pick([[1, .3, .7], [.3, .9, 1], [1, .9, .2]]) }); p.cheer = Math.max(p.cheer, .6); } } }
/* everybody dance now */
X.dance = (e, dt) => { if (e.boss || e.hide || e.hang) return false; e.t += dt; e.hit = Math.max(0, e.hit - dt * 5); e.awake = true; e.nap = false; e.wind = e.dash = 0; e.ph += dt * 7; e.sp = .55; e.yaw += Math.sin(S.t * 3.7 + e.t * .1) * dt * 5; e.jaw = .4 + .4 * Math.sin(S.t * 7.5); if (!e.k.flies) e.y = ground(e) + Math.abs(Math.sin(S.t * 7.5 + e.hp)) * .8; if (S.discoT - dt <= .05) { if (!e.k.flies) e.y = ground(e); e.cd = 1.5; } return true; };

/* ---------- clues for the mystery board ---------- */
/* the crew wonders about something once, when it is quiet, and never twice. The answer comes the same way after the story has told it */
function clues(dt) { if ((S.clT = (S.clT ?? 4) - dt) > 0) return; S.clT = .8; const L = G.clueSync(); if (L.length) { S.clQ = S.clQ || []; for (const c of L) { if (c.mute) { toast('🕵️ ' + c.ic + (c.n > 1 ? ' ✅' : ' ❓'), '#ffe9b8'); G.fx('pick'); } else S.clQ.push(c); } }
  const c = S.clQ && S.clQ[0]; if (!c || !idle() || S.calm < 4 || S.t < 30 || S.omen || S.t < (S.quiet || 0) || S.t - (S.clAt ?? -99) < 70 || G.speaking() || S.hand || S.les) return; S.clQ.shift(); S.clAt = S.t; S.quiet = S.t + 14; G.say(c.key); G.fx('pick'); toast('🕵️ ' + c.ic + (c.n > 1 ? ' ✅' : ' ❓'), '#ffe9b8'); }

/* ---------- joining in ---------- */
const start = X.start, load = X.load, update = X.update, draw = X.draw, hud = X.hud, beat = X.beat, bang = X.bang;
X.start = s => { S = s; start(s); S.sec = []; S.sox = []; S.cells = null; G.clueSync(true); };
X.load = s => { load(s); lay(s); };
X.took = i => { if (i.kind === 'egg') G.prog.eggN = (G.prog.eggN || 0) + 1; };
X.bang = o => { G.prog.bangs = (G.prog.bangs || 0) + 1; bang(o); };
X.beat = e => { beat(e); if (can('fly') && !e.mini && (e.k.big || e.type === 'bot' || e.type === 'carno' || e.type === 'tara') && Math.random() < .3 && S.items.filter(i => i.kind === 'cell').length < 9) drop('cell', e.x, e.z, (e.y || 0) + e.k.h * .5); };
X.update = dt => { update(dt); fuel(dt); if (S.secUp && (S.secUp.t += dt) > 4.2) S.secUp = null; if (!S.sc.big || S.over) return; secrets(dt); clues(dt); };
X.draw = (eye, cull, floorAt) => { draw(eye, cull, floorAt); if (!S.sc.big) return; const p = S.P;
  for (const q of S.sec) { if (cull(q) || (q.up > 0 && q.y > 60)) continue; const k = q.k, d = dist(q, p); if (k === 'duck' || k === 'duck2') R.plane = -.62; else floorAt(q); const j = q.jolt > 0 ? Math.sin(q.jolt * 40) * .12 * q.jolt : 0, m = chain(at(q.x + j, q.y, q.z, q.yaw), rz(j * .5)), T = S.t;
    if (k === 'nug') MODELS.hen.draw(m, { t: T, ph: q.ph, sp: q.sp, flap: q.flap, out: q.done ? -1 : +q.id.slice(3) }, { rim: [.35, .3, .2] });
    else if (k === 'duck' || k === 'duck2') { MODELS.duck.draw(chain(m, sc(1.75 * (1 + .12 * Math.sin((q.spin || 0) * 18)))), null, { rim: [.5, .4, .1] }); if (!q.up && Math.random() < .02) S.rings.push({ x: q.x, z: q.z, y: -.62, r: 1.6, v: 2.4, max: 4.5, c: [.6, .9, 1] }); }
    else if (k === 'loo') { MODELS.loo.draw(chain(m, sc(1.35)), null, { rim: [.9, .65, .2] }); R.puff(q.x, q.y + 1.2, q.z, 3.4 + .3 * Math.sin(T * 3), [1, .75, .2], .3, true); if (near(q, 30)) R.light(q.x, q.y + 3, q.z, [1.5, 1.1, .4], 8); }
    else if (k === 'choir') { MODELS.choir.draw(chain(m, sc(1.12)), { t: T, n: q.n }, {}); if (q.sing > 0) { R.light(q.x + Math.sin(q.yaw) * 2, 3, q.z + Math.cos(q.yaw) * 2, [1 + Math.sin(T * 6), 1 + Math.sin(T * 6 + 2), 1 + Math.sin(T * 6 + 4)], 10); } }
    else if (k === 'baby') MODELS.para.draw(chain(m, tr(0, q.up ? Math.abs(Math.sin(q.ph * .8)) * .35 * q.sp : -.72 + .03 * Math.sin(T * 1.6), 0), sc(.56)), { ph: q.ph, sp: q.up ? Math.min(1, q.sp * 1.5) : 0, t: T * (q.up ? 1 : .35), turn: q.up ? 0 : 1.1 }, { tint: [1.6, 1.15, .7], rim: [.5, .35, .15] });
    else if (k === 'snack') { MODELS.snack.draw(chain(m, sc(1.1)), null, {}); if (near(q, 34)) R.light(q.x + Math.sin(q.yaw) * 1.6, 2, q.z + Math.cos(q.yaw) * 1.6, [.7, .9, 1.2], 6); }
    else if (k === 'arcade') { MODELS.arcade.draw(chain(m, sc(1.15)), null, {}); if (near(q, 34)) R.light(q.x + Math.sin(q.yaw) * 1.6, 2.4, q.z + Math.cos(q.yaw) * 1.6, [1.3 + .4 * Math.sin(T * 5), .4, 1.2], 6.5); }
    else if (k === 'washer') MODELS.washer.draw(chain(m, sc(1.1)), { t: T, on: q.on > 0 ? 1 : 0 }, {});
    else if (k === 'micro') { const u = q.on > 0 ? 1 + .06 * Math.sin(T * 50) : 1; MODELS.micro.draw(chain(m, sc(u * 1.1)), null, { glow: q.on > 0 ? [.4, .2, .02] : null }); if (near(q, 34)) R.light(q.x + Math.sin(q.yaw) * 1.4, 1.8, q.z + Math.cos(q.yaw) * 1.4, [1.4, .9, .3], 5.5); }
    else if (k === 'gnome') MODELS.gnome.draw(chain(m, sc(1.05)), null, {});
    else if (k === 'button') { MODELS.button.draw(chain(m, sc(1.1)), { in: q.in || 0 }, {}); if (near(q, 40)) R.light(q.x, 2, q.z, [1.6 + .6 * Math.sin(T * 4), .15, .1], 7); }
    else if (k === 'dusty') { MODELS.dusty.draw(chain(m, tr(0, Math.sin(T * 9) * .02, 0), sc(1.15)), null, { rim: [.2, .5, .6] }); if (d < 26) R.flat(0, q.x, q.z, 1.6, [.2, .8, 1], .3, 0, q.y + .06); } }
  for (const b of S.sox) { floorAt(b); MODELS[b.kind].draw(chain(tr(b.x, b.y, b.z), ry(b.a), rx(b.still ? 1.4 : b.a * 1.3), sc(b.s * (b.life - b.t < 1 ? Math.max(.05, b.life - b.t) : 1))), null, { noShadow: true }); } R.plane = 0;
  if (S.discoT > 0) { const C = [[2.4, .4, 1.4], [.4, 1.8, 2.4], [2.2, 1.9, .3]], b = Math.floor(S.t * 2.4); C.forEach((c, i) => { const a = S.t * 1.9 + i * 2.094; R.light(p.x + Math.sin(a) * 7, 4, p.z + Math.cos(a) * 7, C[(i + b) % 3], 15); }); for (let i = 0; i < 12; i++) { const a = i * 2.4 + S.t * .8, r = 3 + (i * 3.7) % 13; R.flat(0, p.x + Math.sin(a) * r, p.z + Math.cos(a) * r, 1.5, C[(i + b) % 3].map(v => v * .5), .6, 0, .08); } } };
/* over the picture: a note where a noise came from, how long to stay still, the high score, and a cheer for finding something */
const over = (q, up) => { const o = G.K.project(q.x, q.y + up, q.z); return o && o.x > 0 && o.x < W && o.y > 0 && o.y < H ? o : null; };
X.hud = () => { hud(); if (S.pad || S.map) return; const u = S.secUp && S.secUp.t >= 0 ? S.secUp : null;
  if (S.sc.big) for (const q of S.sec) { if (q.note > 0) { const o = inView(q) && over(q, 3.4); if (o) { g.globalAlpha = Math.min(1, q.note); txt('🎵', o.x + Math.sin(S.t * 6) * 6, o.y - (1.5 - q.note) * 26, clamp(700 / o.d, 24, 50), '#fff'); g.globalAlpha = 1; } }
    if (q.k === 'baby' && !q.up) { const o = dist(q, S.P) < 24 && inView(q) && over(q, 2); if (o) txt('💤', o.x, o.y - 6 * Math.sin(S.t * 2), clamp(560 / o.d, 20, 46), '#fff'); }
    if (q.hold > .03) { const o = over(q, q.k === 'arcade' ? 3.6 : 3) || { x: W / 2, y: 170 }; circle(o.x, o.y, 30, 'rgba(20,14,10,.75)'); g.beginPath(); g.arc(o.x, o.y, 30, -PI / 2, -PI / 2 + PI * 2 * q.hold); g.strokeStyle = '#ffe14d'; g.lineWidth = 8; g.stroke(); txt('🤫', o.x, o.y + 1, 34, '#fff'); }
    if (q.k === 'arcade' && q.on > 0) { const k = Math.min(1, q.on * 2, (5 - q.on) * 4), y = 176; g.save(); g.globalAlpha = k; rr(W / 2 - 210, y - 74, 420, 148, 18, '#0a0a2ae8', '#ff4ad0', 6); txt('HIGH SCORES', W / 2, y - 46, 26, '#6affd8'); [['1', 'GRANDMA', 999999, '#ffe14d'], ['2', 'ORBIT', 999998, '#fff'], ['3', (G.player === 'Guest' ? 'YOU' : G.player).toUpperCase(), G.prog.coins || 0, '#7dff5a']].forEach(([n, w, v, c], i) => { txt(n + '  ' + w, W / 2 - 180, y - 12 + i * 32, 25, c, 'left'); txt(String(v), W / 2 + 180, y - 12 + i * 32, 25, c, 'right'); }); g.restore(); } }
  if (S.fillT > 0) { const b = G.K.B && G.K.B.fly; if (b) { g.globalAlpha = S.fillT; g.beginPath(); g.arc(b.x, b.y, 58 + (1 - S.fillT) * 44, 0, 7); g.strokeStyle = '#7de8ff'; g.lineWidth = 9; g.stroke(); g.globalAlpha = 1; } }
  if (u) { const k = clamp(Math.min(u.t * 4, (4.2 - u.t) * 3), 0, 1), s = 1 + .35 * Math.max(0, 1 - u.t * 3), y = 168, w = u.hats ? 440 : 330; g.save(); g.globalAlpha = k; g.translate(W / 2, y); g.scale(s, s); for (let i = 0; i < 10; i++) { const a = i * .628 + S.t; txt('✨', Math.cos(a) * (w / 2 + 14), Math.sin(a) * 66, 22, '#fff'); } rr(-w / 2, -46, w, 92, 30, '#3a1c5cee', '#ffe14d', 6); txt(u.ic, -w / 2 + 58, 2, 60, '#fff'); txt(u.n + ' / ' + ALL.length, -w / 2 + 172, 3, 44, '#ffe14d'); txt('🤫', -w / 2 + 282, 2, 42, '#fff'); if (u.hats) txt('➜ ' + u.hats, w / 2 - 68, 2, 42, '#fff'); g.restore(); } };
})();
