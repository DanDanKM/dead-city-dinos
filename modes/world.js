'use strict';
/* world.js: the game itself. Ride Blaze, shoot the baddies, spare the friends, find the relics, open the secret door, beat the monster.
   step.map picks the place: city, jungle or base, then its monster: arena, nest or pad. The secret room is visited from inside each world. */
(() => {
const { W, H, g, C, txt, circle, rr, clamp, rnd, pick } = G, { chain, tr, rx, ry, rz, sc } = R.M;
const PI = Math.PI, wrap = a => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; }, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const GUN = [{ cd: .17, sp: 60, dmg: .5, ic: '🔫', col: '#ffd34d', c: [1, .8, .3], snd: 'gun' }, { cd: .42, sp: 42, dmg: 1, ic: '❄️', col: '#6fd6ff', c: [.35, .8, 1], snd: 'ice' }, { cd: .62, sp: 32, dmg: 1, ic: '🌋', col: '#ff6a2a', c: [1, .4, .08], snd: 'lava' }];
const KIND = { // need = which gun hurts it: 0 bullets, 1 ice, 2 lava
  raptor: { hp: 2, need: 0, sp: 7.4, r: .9, h: 2.6, dmg: 1, coins: 3, snd: 'snarl' }, slime: { hp: 2, need: 0, sp: 6, r: 1.1, h: 1.6, dmg: 1, coins: 2, snd: 'splat' }, spider: { hp: 1.5, need: 0, sp: 6.4, r: 1, h: 1.5, dmg: 1, coins: 3, snd: 'snarl' },
  carno: { hp: 3, need: 1, sp: 5.6, r: 1.4, h: 4.2, dmg: 1, coins: 8, snd: 'roar' }, rex: { hp: 5, need: 2, sp: 4.6, r: 2, h: 7, dmg: 2, coins: 15, snd: 'roar' }, ptero: { hp: 1.5, need: 0, sp: 9, r: 1.5, h: 1.8, dmg: 1, coins: 5, snd: 'snarl' }, king: { hp: 24, need: 0, sp: 0, r: 4.2, h: 6, dmg: 2, coins: 40, snd: 'mega' } };
Object.assign(KIND, { tara: { hp: 3, need: 1, sp: 4.6, r: 1.8, h: 2.7, dmg: 1, coins: 8, snd: 'roar' }, queen: { hp: 24, need: 0, sp: 0, r: 3.6, h: 5, dmg: 2, coins: 40, snd: 'mega' } });
Object.assign(KIND, { bot: { hp: 2.5, need: 0, sp: 7, r: 1, h: 2.8, dmg: 1, coins: 4, snd: 'warn' }, drone: { ...KIND.ptero, snd: 'beep' }, giga: { hp: 7, need: 2, sp: 4, r: 2.6, h: 9, dmg: 2, coins: 25, snd: 'mega', big: true }, mech: { hp: 24, need: 0, sp: 0, r: 3.4, h: 9.5, dmg: 1, coins: 40, snd: 'mega' } });
KIND.ptero.flies = KIND.drone.flies = KIND.rex.big = true;
const RL = () => (S && S.run.level.relics) || C.relics, V = G.vkey, say = (...k) => G.say(...k.flat().map(V)), sayNow = (...k) => G.sayNow(...k.flat().map(V)); // V: the jungle has its own version of some lines
const RELIC_OF = { 1: 0, 2: 1, 3: 2 }, HOP = { x: 0, z: 0 };
let S = null, scenes = {};
/* worlds 4 to 6, the night creatures, space junk, red barrels, new powers and brain puzzles live in modes/beyond.js. X holds what it adds; th() is the
   theme of a new world (its monster, colours and pictures), or undefined in worlds 1 to 3 */
const X = G.X = {}, th = () => S && S.sc && X.TH[S.sc.th], KS = dt => S.slowT > 0 ? dt * .28 : dt; // KS: time for everything that isn't Blaze
const scene = n => scenes[n] || (scenes[n] = SCENES[n]());
G.scene = scene;
/* what this player has found so far: kept even if Blaze is beaten */
const found = (w = S ? S.world : 'city') => { const P = G.prog; P.guns = P.guns || [1, 0, 0]; P[w] = P[w] || { relics: [], code: G.shuffle(C.symbols.map(s => s[0])).slice(0, 3), door: false, story: false }; return P[w]; };
const talk = (k, gap = 14, now = false) => { if (S.said[k] !== undefined && S.t - S.said[k] < gap) return false; const tut = k.startsWith('tut_'); if (!now && (G.speaking() || (!tut && S.t < (S.quiet || 0)))) return false; if (!tut && X.known(V(k))) return false; S.said[k] = S.t; if (!tut) X.heard(V(k)); if (!now) S.quiet = S.t + 14; now ? sayNow(k) : say(k); return true; }; // each tip is only said a few times ever (coach.js), and never two chats in a row
const toast = (s, col = '#ffe14d') => { S.toast = { s, col, t: 2.4 }; };

/* ---------- skills: Blaze learns to climb, dive and fly as the game goes on ---------- */
/* n: how many baddies to beat first (easy, normal). Flying has no number: it is the prize for beating the first monster. */
const SKILL = [{ id: 'climb', ic: '🌿', n: [2, 4], pic: '🦕 ➜ 🌿⬆️', say: 'clue_climb' }, { id: 'dive', ic: '🤿', n: [6, 10], pic: '🦕 ➜ 🌊⬇️', say: 'clue_water' }, { id: 'fly', ic: '🚀', pic: '🦕 + 🚀 ➜ ☁️', say: 'tut_fly' }];
const everyone = () => G.coop ? Object.values(G.coop) : [G.prog];
const saveAll = () => { if (!G.coop) return G.saveProg(); const was = G.player; for (const n of Object.keys(G.coop)) { G.usePlayer(n); G.saveProg(); } G.usePlayer(was); };
const can = id => (G.prog.skills || []).includes(id), nextSkill = () => SKILL.find(k => !can(k.id));
function startSkills() { for (const q of everyone()) { q.skills = q.skills || []; q.beat = q.beat || 0; if (q.unlocked > 0 || (q.city && q.city.king)) { q.skills = SKILL.map(k => k.id); q.guns = (q.guns || [1, 0, 0]).map(v => Math.max(1, v)); } } } // anyone past World 1 has them all
/* the ice gun and the lava gun are earned the same way, in World 1. Making them stronger costs coins in the shop (modes/shop.js) */
const GIFT = [{ gun: 1, n: [4, 7], say: 'up_1' }, { gun: 2, n: [7, 12], say: 'up_2' }], nextGun = () => GIFT.find(k => !(G.prog.guns || [])[k.gun]);
function giveGun(k) { for (const q of everyone()) { q.guns = q.guns || [1, 0, 0]; q.guns[k.gun] = Math.max(1, q.guns[k.gun]); } saveAll(); S.fire = S.stick = S.aimS = null; S.held = {}; G.keys = {}; G.jingle(); sayNow(k.say); G.cardReplay = () => sayNow(k.say); S.P.cheer = 2; S.gun = k.gun; G.showCard(GUN[k.gun].ic + ' ⭐', '🔫 ' + GUN[k.gun].ic + '\n➜ ' + (k.gun === 1 ? '🦖' : '🦖🦖'), '', '▶'); }
/* what comes next, and how far along it is: a skill or a gun */
const nextPrize = () => { const e = S.easy ? 0 : 1, a = nextSkill(), b = nextGun(); if (b && !(a && a.n && a.n[e] <= b.n[e])) return { ic: GUN[b.gun].ic, n: b.n[e] }; return a && { ic: a.ic, n: a.n && a.n[e] }; };
function learn(k, done) { for (const q of everyone()) { q.skills = q.skills || []; if (!q.skills.includes(k.id)) q.skills.push(k.id); } saveAll(); S.fire = S.stick = S.aimS = null; S.held = {}; G.keys = {}; G.jingle(); sayNow(k.say); G.cardReplay = () => sayNow(k.say); S.P.cheer = 2; G.showCard(k.ic + ' ⭐', k.pic, '', '▶', done || (() => {})); }
function skills() { const k = nextSkill(); if (k && k.n && S.sc.big && !S.over && !S.pad && G.prog.beat >= k.n[S.easy ? 0 : 1]) return learn(k); const q = nextGun(); if (q && S.sc.big && !S.over && !S.pad && !S.show && G.prog.beat >= q.n[S.easy ? 0 : 1]) giveGun(q); }
function locked(id) { if (S.t - (S.lockT ?? -9) < 5) return; S.lockT = S.t; const k = SKILL.find(k => k.id === id); G.fx('clink'); toast('🔒 ' + k.ic + '  🦖 ' + G.prog.beat + '/' + k.n[S.easy ? 0 : 1]); }
/* ---------- starting ---------- */
function start(run, step) {
  const easy = G.isEasy();
  S = { run, step, easy, world: run.level.id, guard: 0, shield: 1, herd: 1, stam: [], waves: [], webT: 0, t: 0, said: {}, hits: 0, kills: 0, need: 0, E: [], F: [], shots: [], bad: [], items: [], fx: [], rocks: [], rings: [], obj: [], shake: 0, gun: 0, cool: 0, roar: 1, cam: null, flash: 0,
    P: { x: 0, z: 0, yaw: PI, v: 0, turn: 0, ph: 0, hp: 6, max: 6, inv: 0, kick: 0, aim: 0, pitch: 0, rear: 0, cheer: 0, y: 0, vy: 0, on: true, wet: false, fly: 0, fuel: 1, climb: 0, look: 0, tilt: 0 }, held: {}, stick: null, fire: null, over: 0, idle: 0, path: null, pathT: 0 };
  S.buddy = G.player === 'Remi' ? 'Felix' : 'Remi'; X.start(S);
  found(); startSkills(); G.setPad('none'); S.P.max = S.P.hp = 6 + 2 * (G.prog.armour || 0); S.zip = 1; S.zipT = 0; load(step.map);
  setButtons(); S.title = { t0: .3, big: S.sc.big ? run.level.name.toUpperCase() : BOSSN[S.world], small: S.sc.big ? 'CHAPTER ' + (C.levels.indexOf(run.level) + 1) : '' };
  if (S.sc.big) { S.need = S.sc.need[easy ? 0 : 1]; X.hello('city_go'); if (run.kept) { S.kills = Math.min(run.kept, S.need); run.kept = 0; if (S.kills >= S.need) openGate(); } }
  else { spawnKing(); X.hello('boss_go'); if (G.shopDeal()) G.showCard('🛒', '🪙 ' + (G.prog.coins || 0) + ' ➜ 🛡️ ⭐ 🎩', '', '▶', null, '🛒', shopStop); } // coins are lost if the monster wins, so there is one last chance to spend them
}
/* a quick visit to the shop, then straight back to where the rider was */
function shopStop() { const w = G.mode; letGo(); G.setMode(G.modes.shop, () => { G.mode = w; const p = S.P, m = 6 + 2 * (G.prog.armour || 0); p.hp += m - p.max; p.max = m; S.saveT = S.t; }); }
function load(name) {
  S.sc = scene(name); const s = S.sc, p = S.P, m = s.marks.S; s.block.clear();
  p.x = m.reduce((a, b) => a + b.x, 0) / m.length; p.z = m[0].z - (s.room ? 0 : s.cell * 1.1); p.yaw = PI; p.v = 0; p.y = p.vy = p.climb = p.tilt = p.look = 0; p.fuel = S.back ? p.fuel : 1; p.wet = false; p.hop = p.leap = S.show = S.stay = null; S.held = {}; S.doors = []; S.cam = null; S.E = []; S.F = []; S.items = []; S.shots = []; S.bad = []; S.rocks = []; S.obj = []; S.path = null; S.stam = []; S.waves = []; p.safe = null;
  if (s.big) {
    S.clock = s.cycle ?? 0; S.night = s.dark ? 1 : 0; S.light = undefined; for (const q of s.pits) q.open = q.hurt = false;
    const c = found(); s.marks.G.forEach(q => s.block.add(q.c + ',' + q.r)); S.gateY = 0; S.gateOpen = false; S.doorY = c.door ? 6 : 0;
    s.spawns.forEach((q, i) => { if (S.easy && (i % 3 === 2)) return; const e = spawn(q.type, q.x, q.z, q.ram); if (q.col) e.col = q.col; if (q.hang) { e.hang = true; e.y = 8.5; } });
    s.friends.forEach(q => S.F.push({ x: q.x, z: q.z, yaw: rnd(0, 6), ph: 0, sp: 0, t: rnd(0, 9), go: null, flee: 0, love: 0 }));
    const has = i => c.relics.includes(i), cr = s.marks.C[0], fi = s.marks.F[0];
    if (!has(0)) { S.obj.push({ id: 'wall', x: cr.x, z: cr.z, r: 3.2, h: 6, aimY: 2.6, need: 2, hp: 3, key: cr.c + ',' + cr.r }); s.block.add(cr.c + ',' + cr.r); }
    if (!has(1)) { S.obj.push({ id: 'fire', x: fi.x, z: fi.z, r: 3, h: 5, aimY: 1.6, need: 1, hp: 4, max: 4, key: fi.c + ',' + fi.r }); s.block.add(fi.c + ',' + fi.r); }
    if (!has(2)) S.obj.push({ id: 'crane', x: s.crane.x, z: s.crane.z, r: 1.2, h: 7.6, y0: 4, aimY: s.crane.y, need: 0, hp: 2 });
    for (const n of [1, 2]) if (!has(RELIC_OF[n])) { const q = s.marks[n][0]; S.items.push({ kind: 'relic', id: RELIC_OF[n], x: q.x, z: q.z, y: 1, vy: 0, t: 0 }); }
    c.eggs = c.eggs || []; s.eggs.forEach((q, id) => { if (!c.eggs.includes(id)) S.items.push({ kind: 'egg', id, x: q.x, z: q.z, y: s.floor(q.x, q.z) + 1.1, vy: 0, t: 0 }); });
    s.trail.forEach((q, i) => i % 2 || S.items.push({ kind: 'coin', n: 2, x: q.x, z: q.z, y: s.floor(q.x, q.z) + .9, vy: 0, t: 0 }));
    X.load(s); S.doors = s.doors.map(d => { s.block.add(d.key); return { ...d, up: 0 }; }); { const d = S.doors[0]; S.F.push({ x: d.cx, z: d.cz, yaw: Math.atan2(d.nx, d.nz), ph: 0, sp: 0, t: 0, go: null, flee: 0, love: 0, lost: true }); }
    for (const [cc, rr] of [[1, 18], [18, 18], [18, 2], [2, 11]]) { const q = s.xz(cc, rr); if (!s.solid(q.x, q.z)) S.items.push({ kind: rr === 18 ? 'heart' : 'crate', x: q.x, z: q.z, y: .8, vy: 0, t: 0 }); }
  }
}
function spawn(type, x, z, ram = null) { const k = KIND[type], hp = k.hp * (S.easy ? .6 : 1); const e = { type, k, x, z, y: k.flies ? 11 : ground({ x, z }), home0: { x, z }, hp, max: hp, yaw: ram ?? rnd(0, 6), ph: rnd(0, 6), sp: 0, t: rnd(0, 9), awake: false, ram, cd: 1, wind: 0, freeze: 0, slow: 0, hit: 0, tip: 0, jaw: 0, dash: 0, squash: 0 }; S.E.push(e); return e; }
const own = i => (G.prog.guns || [1])[i] > 0, need = e => { const n = e.boss ? e.phase : e.k ? e.k.need : e.need; return !e.k || own(n) ? n : 0; }; // until a gun is earned, bullets do its job

/* ---------- moving about ---------- */
const ground = o => { const f = S.sc.floor(o.x, o.z, .5); return f > 5 || f < 0 ? 0 : f; }; // where a walker's feet go
const ready = () => !S.sc.big || S.t > 22 || (S.moved || 0) > 14; // nobody attacks until the rider has had a go at moving
const level = (e, p) => p.y - e.y < e.k.h * .5 + 1.4 && e.y - p.y < 4; // can it reach that high?
/* can a see b, over roofs and through gaps? */
function sees(a, b) { const L = dist(a, b), n = Math.ceil(L / 1.5), ya = (a.y || 0) + 2.6, yb = b.aimY || (b.y || 0) + 2; for (let i = 1; i < n; i++) { const t = i / n, y = ya + (yb - ya) * t; if (S.sc.floor(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, y) > y) return false; } return true; }
/* Blaze's body: walk, climb vines, fly, float and dive. Everything asks the scene how high the floor is. */
const FLOAT = -1.9, TOP = 26;
/* a great big jump, over whatever is in the way: up to a roof that is a bit too high, or out of a place where Blaze is stuck */
function leapTo(x, z, y) { const p = S.P, L = Math.hypot(x - p.x, z - p.z); let top = 1.8; for (let i = 1; i < 14; i++) { const u = i / 14, fl = S.sc.floor(p.x + (x - p.x) * u, p.z + (z - p.z) * u, 60); if (fl > 40) return false; top = Math.max(top, (fl + 1 - p.y - (y - p.y) * u) / (4 * u * (1 - u))); }
  p.leap = { x0: p.x, z0: p.z, y0: p.y, x, z, y, top: Math.min(top, 22), t: 0, T: clamp(.5 + L * .03 + top * .035, .6, 1.7), yaw: Math.atan2(x - p.x, z - p.z) }; p.v = 0; p.on = false; G.fx('boing'); smoke(p.x, p.y + .3, p.z, 6); return true; }
function leaping(dt) { const p = S.P, q = p.leap; q.t += dt; const u = Math.min(1, q.t / q.T); p.x = q.x0 + (q.x - q.x0) * u; p.z = q.z0 + (q.z - q.z0) * u; p.y = q.y0 + (q.y - q.y0) * u + q.top * 4 * u * (1 - u); p.yaw += wrap(q.yaw - p.yaw) * Math.min(1, dt * 7); p.tilt += (Math.cos(u * PI) * .55 - p.tilt) * Math.min(1, dt * 9); p.vy = 0; p.on = false; p.fly = p.climb = 0; p.wet = false;
  if (u >= 1) { p.leap = null; p.y = q.y; p.on = true; p.lx = p.x; p.lz = p.z; G.fx('thud'); smoke(p.x, p.y + .2, p.z, 7); shake(.2); S.stay = null; } }
/* nobody ever stays stuck: pushing at a slightly higher roof hops up to it, and pushing without getting anywhere jumps back to the street */
function unstick(dt, going) { const p = S.P, s = S.sc, q = S.stay; if (!s.big || p.leap || p.hop || p.climb || p.wet || p.fly || S.over || S.win) return void (S.stay = null); if (!q || Math.hypot(p.x - q.x, p.z - q.z) > 1.7 || Math.abs(p.y - q.y) > 1.5) return void (S.stay = { x: p.x, z: p.z, y: p.y, t: 0 }); if (!going) return; q.t += dt; const roof = p.y > 1.5;
  if (roof && q.t > .4) for (const d of [2.6, 3.6, 4.6]) { const x = p.x + Math.sin(p.yaw) * d, z = p.z + Math.cos(p.yaw) * d, h = s.floor(x, z, p.y + 8.5); if (h > p.y + 1.25 && h < p.y + 8.5 && leapTo(x, z, h)) return; }
  if (q.t > (roof ? 1.7 : 8)) street(); }
function street() { const p = S.P, s = S.sc, o = s.cr(p.x, p.z), L = []; for (let r = 1; r < s.rows - 1; r++) for (let c = 1; c < s.cols - 1; c++) { if (!/[.pS]/.test(s.ch(c, r)) || s.wall(c, r)) continue; const q = s.xz(c, r), d = dist(q, p); if (d < 4 || d > 45 || Math.abs(s.floor(q.x, q.z, .5)) > .3 || s.props.some(k => dist(k, q) < k.r + 1.6) || s.pits.some(k => dist(k, q) < k.r + 2)) continue; L.push([d, q]); } L.sort((a, b) => a[0] - b[0]); for (const [, q] of L) if (leapTo(q.x, q.z, 0)) return true; return false; }
G.worldStreet = () => street();
function ride(dt, f) {
  if (S.P.leap) return leaping(dt);
  const p = S.P, s = S.sc, q = s.cr(p.x, p.z), lake = s.ch(q.c, q.r) === 'w', C2 = s.cell / 2, ox = s.cols * C2, oz = s.rows * C2, was = p.wet; p.wet = lake && p.y < -.8;
  const step = p.wet && p.y > -3 ? 3.4 : 1.25, up = can('fly') && (S.held.fly || S.keyFly), down = can('dive') && (S.held.dive || S.keyDive); let hit = false;
  const i0 = Math.floor((p.x + ox) / C2), j0 = Math.floor((p.z + oz) / C2);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const X = (i0 + i) * C2 - ox, Z = (j0 + j) * C2 - oz, nx = clamp(p.x, X + .02, X + C2 - .02), nz = clamp(p.z, Z + .02, Z + C2 - .02); if (s.floor(nx, nz, p.y) <= p.y + step) continue; const dx = p.x - nx, dz = p.z - nz, d = Math.hypot(dx, dz); if (d >= 1.5) continue; hit = true; if (d > .03) { p.x = nx + dx / d * 1.5; p.z = nz + dz / d * 1.5; } else if (p.lx !== undefined) { p.x = p.lx; p.z = p.lz; } }
  const high = () => { let f = s.floor(p.x, p.z, p.y), c = false; if (p.y > -.5 && f < 1.5) for (const o of s.props) if (o.h < 2 && o.h > 1.2 && Math.hypot(p.x - o.x, p.z - o.z) < o.r + .5) c = true; if (c && !p.car && p.on) { G.fx('clink'); smoke(p.x, 1, p.z, 3); } p.car = c; return c ? 1.5 : f; }; // Blaze stomps right over cars
  for (const o of s.props) { if (p.y > o.h || (o.h < 2 && o.h > 1.2)) continue; const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), m = 1.3 + o.r; if (d < m && d > .001) { p.x = o.x + dx / d * m; p.z = o.z + dz / d * m; } }
  let fl = high(); if (fl <= p.y + step + .3) { p.lx = p.x; p.lz = p.z; }
  const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw), v = s.climbs.find(k => { const a = (p.x - k.x) * k.nx + (p.z - k.z) * k.nz, b = Math.abs((p.x - k.x) * k.nz + (p.z - k.z) * k.nx); return a > -1 && a < 2.3 && b < 4 && p.y < k.h - .4 && -(fx * k.nx + fz * k.nz) > .45; });
  const wasClimb = p.climb; p.climb = 0; p.fly = 0; S.warp = 0;
  if (v && f > .1 && !can('climb') && p.y < 2) locked('climb');
  if (v && can('climb') && (f > .1 || up)) { p.climb = 1; p.vy = 6.5; p.yaw += wrap(Math.atan2(-v.nx, -v.nz) - p.yaw) * dt * 4; p.y += p.vy * dt; if (p.y >= v.h - 1.2) { p.y = v.h; p.vy = 0; p.x -= v.nx * 2; p.z -= v.nz * 2; p.on = true; } if (Math.floor(S.t * 5) !== S.cl) { S.cl = Math.floor(S.t * 5); G.fx('step'); burst(p.x + fx * 1.6, p.y + 1, p.z + fz * 1.6, 2, [.3, .7, .15], 3, { add: false, life: .5 }); } if (!wasClimb) p.on = false; }
  else if (up && p.fuel > 0) { p.fly = 1; X.burn(dt); p.vy += ((p.wet ? 7 : 8.5) - p.vy) * Math.min(1, dt * 4); if (Math.floor(S.t * 9) !== S.jet) { S.jet = Math.floor(S.t * 9); G.fx('jet'); } S.flew = (S.flew || 0) + dt; }
  else if (up && p.on && !p.wet && S.t - (S.cough ?? -9) > .95) { S.cough = S.t; X.cough(); p.vy = 10.5; p.on = false; } /* an empty rocket still coughs out one little hop: enough to clear a stomp */
  else if (p.wet) p.vy += ((down ? -5.5 : clamp((FLOAT - p.y) * 2.4, -5, 4.5)) - p.vy) * Math.min(1, dt * 4);
  else p.vy = Math.max(p.vy - 24 * dt, down ? -14 : -7.5); // always a soft landing
  if (!p.climb) { if (p.on && !p.fly && !p.wet && p.vy <= 0 && p.y - fl < 1.1) p.y = fl; else { p.y += p.vy * dt; } }
  if (p.y > (s.top || TOP)) { p.y = s.top || TOP; p.vy = Math.min(0, p.vy); }
  fl = high(); const air = !p.on; p.on = false; if (p.y <= fl + .02 && !p.climb) { if (fl <= p.y + step + .3) { if (air && p.vy < -5 && !p.wet) { G.fx('thud'); smoke(p.x, fl + .2, p.z, 6); shake(.15); } p.y = fl; } p.vy = Math.max(0, p.vy); p.on = !p.fly; }
  p.dry = p.fuel <= 0; /* fuel only comes from fuel cells: modes/secrets.js */
  if (p.wet !== was) { G.fx('splash'); burst(p.x, -.4, p.z, 22, [.6, .9, 1], 8, { s0: .5 }); S.rings.push({ x: p.x, z: p.z, y: -.6, r: .6, v: 7, max: 7, c: [.7, .95, 1] }); }
  if (p.wet && Math.random() < dt * (p.y < -3 ? 9 : 4)) p.y < -3 ? bit(p.x + rnd(-1, 1), p.y + 2.5, p.z + rnd(-1, 1), { vy: 3, life: 1, s0: .14, s1: .3, c: [.8, 1, 1], a: .7 }) : S.rings.push({ x: p.x, z: p.z, y: -.62, r: 1.4, v: 3, max: 4, c: [.6, .9, 1] });
  /* tip Blaze's nose up or down to match */
  const sl = p.on ? (s.floor(p.x + fx * 1.2, p.z + fz * 1.2, p.y + 1.2) - s.floor(p.x - fx * 1.2, p.z - fz * 1.2, p.y + 1.2)) / 2.4 : 0, want = p.climb ? 1.15 : p.fly ? .22 : p.wet ? clamp(p.vy * .09, -.6, .5) : p.on && Math.abs(sl) < 1 ? Math.atan(sl) : 0; p.tilt += (want - p.tilt) * Math.min(1, dt * 8);
}
/* looking about: a finger, the mouse or the keys tip the view up and down; it settles level again as you ride */
function lookAbout(dt) {
  const p = S.P; if (S.keyLook) { p.look += S.keyLook * dt * 1.3; S.lookT = S.t; }
  const m = !touch && S.mouse; if (m && !S.keyLook && !S.held.look) { const n = (H / 2 - m.y) / (H / 2), w = n > .42 ? (n - .42) / .58 * .95 : n < -.62 && m.x < W * .6 ? (n + .62) / .38 * .4 : 0; if (S.t - (S.lookT ?? -9) > 1.5) p.look += (w - p.look) * Math.min(1, dt * 4); }
  else if (S.t - (S.lookT ?? -9) > 2.2 && (Math.abs(p.v) > 2 || S.easy)) { const e = S.sight, el = e ? Math.atan2((e.aimY || e.y + e.k.h * .55) - p.y - 3.5, Math.max(3, dist(e, p))) : 0, w = p.wet && p.y < -3 ? .1 : S.easy && el > .25 ? el * .8 : p.y > 6 && !p.climb ? -.12 : 0; p.look += (w - p.look) * Math.min(1, dt * 1.6); }
  p.look = clamp(p.look, -.55, 1.05);
}
function push(o, r, pl) { // keep a circle out of walls and props
  const s = S.sc, C2 = s.cell, q = s.cr(o.x, o.z);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (s.wall(q.c + i, q.r + j)) { const m = s.xz(q.c + i, q.r + j), nx = clamp(o.x, m.x - C2 / 2, m.x + C2 / 2), nz = clamp(o.z, m.z - C2 / 2, m.z + C2 / 2), dx = o.x - nx, dz = o.z - nz, d = Math.hypot(dx, dz); if (d < r) { if (d > .001) { o.x = nx + dx / d * r; o.z = nz + dz / d * r; } else if (o.lx !== undefined) { o.x = o.lx; o.z = o.lz; } } }
  for (const p of s.props) { const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz), R2 = r * .85 + p.r; if (d < R2 && d > .001) { o.x = p.x + dx / d * R2; o.z = p.z + dz / d * R2; } }
  if (!s.solid(o.x, o.z)) { o.lx = o.x; o.lz = o.z; }
}
function clear(a, b) { const L = dist(a, b) || 1, n = Math.ceil(L / 1.5), sx = (b.z - a.z) / L * 1.4, sz = -(b.x - a.x) / L * 1.4; for (let i = 1; i < n; i++) for (const k of [-1, 0, 1]) if (S.sc.solid(a.x + (b.x - a.x) * i / n + sx * k, a.z + (b.z - a.z) * i / n + sz * k)) return false; return true; } // wide enough for a body, so nobody clips a corner
/* steps from every square to a target square, so nobody gets stuck behind buildings */
/* D: warp pads. The route only goes over one when there is no other way */
function flow(x, z) { const s = S.sc, q = s.cr(x, z), d = new Map([[q.c + ',' + q.r, 0]]), L = [[q.c, q.r]], D = []; for (let i = 0; i < L.length || D.length; i++) { if (i === L.length) L.push(D.shift()); const [c, r] = L[i], v = d.get(c + ',' + r); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (c + a) + ',' + (r + b); if (!d.has(k) && !s.wall(c + a, r + b)) { const w = s.pads && s.pads.has(k); d.set(k, v + (w ? 30 : 1)); (w ? D : L).push([c + a, r + b]); } } } return d; }
function toward(o, tgt, path) { // which way to walk
  if (dist(o, tgt) < 26 && clear(o, tgt)) return Math.atan2(tgt.x - o.x, tgt.z - o.z);
  const s = S.sc, q = s.cr(o.x, o.z); let best = null, bv = path.get(q.c + ',' + q.r) ?? 1e9;
  for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const v = path.get((q.c + a) + ',' + (q.r + b)); if (v !== undefined && v < bv) { bv = v; best = [q.c + a, q.r + b]; } }
  if (!best) return Math.atan2(tgt.x - o.x, tgt.z - o.z); const m = s.xz(...best); return Math.atan2(m.x - o.x, m.z - o.z);
}
G.worldFlow = (x, z) => flow(x, z); G.worldToward = (o, t, p) => toward(o, t, p);

/* ---------- sparkle ---------- */
const bit = (x, y, z, o) => { if (S.fx.length < 420) S.fx.push({ x, y, z, vx: 0, vy: 0, vz: 0, g: 0, t: 0, life: .6, s0: .5, s1: .1, c: [1, 1, 1], a: .9, add: true, ...o }); };
/* in a big fight there is less smoke and sparkle, so you can see who is who */
const calmer = n => { const k = S.crowd || 0; return k > 2 ? Math.ceil(n * (k > 4 ? .4 : .6)) : n; };
const burst = (x, y, z, n, c, sp = 6, o = {}) => { n = calmer(n); for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), u = rnd(-.4, 1); bit(x, y, z, { vx: Math.cos(a) * sp * rnd(.3, 1), vz: Math.sin(a) * sp * rnd(.3, 1), vy: u * sp, g: 9, life: rnd(.35, .8), c, ...o }); } };
const smoke = (x, y, z, n, c = [.55, .48, .42], s = 1.4) => { n = calmer(n); for (let i = 0; i < n; i++) bit(x + rnd(-1, 1), y + rnd(0, .6), z + rnd(-1, 1), { vx: rnd(-1.5, 1.5), vy: rnd(.5, 2), vz: rnd(-1.5, 1.5), life: rnd(.7, 1.5), s0: s * .5, s1: s * 1.8, c, a: .4, add: false }); };
const shake = (v, x, z) => { const d = x === undefined ? 0 : Math.hypot(x - S.P.x, z - S.P.z); S.shake = Math.max(S.shake, v * clamp(1 - d / 45, 0, 1)); };
const near = (o, d = 45) => dist(o, S.P) < d;

/* ---------- shooting ---------- */
/* two ways to aim by touch: tap or hold the screen where the shot should go (the younger ones), or the aim stick on the right (from 7, or if a grown-up says so) */
const tapAim = () => !G.aimStick();
/* what the hero would hit: the closest thing in front (or near the finger). Friends are never aimed at, but they can get in the way! */
function target(px, py) {
  const p = S.P, L = [...S.E.filter(e => !e.dead && e.awake !== null), ...S.obj]; let best = null, bs = 1e9;
  for (const e of L) { const d = dist(e, p); if (d > 46 || (e.sec && px === undefined && d > 13)) continue; const y = e.aimY || (e.y + e.k.h * .55), dv = Math.abs(Math.atan2(y - p.y - 3.5, Math.max(4, d)) - p.look);
    let v; if (px !== undefined) { const q = R.project(e.x, y, e.z); if (!q) continue; v = Math.hypot(q.x - px, q.y - py); if (v > (70 + 500 / Math.max(4, q.d) * (e.r || e.k.r)) * (touch ? X.tough(1.5, 1) : 1)) continue; v += d; }
    else { const a = Math.abs(wrap(Math.atan2(e.x - p.x, e.z - p.z) - (p.view ?? p.yaw))); if (a > (S.easy ? 1 : S.aimS ? .4 : tapAim() && touch ? X.tough(.95, .6) : .62) || dv > (S.easy ? 1.4 : tapAim() && touch ? .8 : .5)) continue; v = d * (S.easy ? 1 + a * 2.5 + dv * 1.5 : .6 + a * 5 + dv * 2.5) + (e.k ? 0 : e.id === 'keg' ? 6 : 16); if (e.id && d > 24) continue; if (e.id === 'keg' && !X.handy(e, d)) continue; } // the easy level likes what is near, the others what they point at
    if (v < bs && (e.id || sees(p, e))) { bs = v; best = e; } }
  return best;
}
function fire(px, py) {
  const p = S.P, t = target(px, py) || (px !== undefined && touch && tapAim() ? target() : null); if (S.easy && t) S.gun = need(t);
  const u = GUN[S.gun], lv = G.prog.guns[S.gun], mx = p.x + Math.sin(p.yaw) * .6, mz = p.z + Math.cos(p.yaw) * .6, my = p.y + 3.55; let ax, ay, az;
  if (t) { ax = t.x; ay = t.aimY || t.y + t.k.h * .55; az = t.z; }
  else if (R.cam) { const d = R.ray(px ?? W / 2, py ?? AIMY), e = R.cam.eye; let k = 12; while (k < 60 && S.sc.floor(e[0] + d[0] * k, e[2] + d[2] * k, e[1] + d[1] * k) < e[1] + d[1] * k) k += 1.5; ax = e[0] + d[0] * k; ay = e[1] + d[1] * k; az = e[2] + d[2] * k; const vw = p.view ?? p.yaw; if (Math.abs(wrap(Math.atan2(ax - mx, az - mz) - vw)) > 1.6) { ax = mx + Math.sin(vw) * 30; az = mz + Math.cos(vw) * 30; } }
  else { ax = mx + Math.sin(p.yaw) * 30; az = mz + Math.cos(p.yaw) * 30; ay = 1.4; }
  if (t && t.k && px !== undefined) S.face = { e: t, t: .7 }; const a = Math.atan2(ax - mx, az - mz), L = Math.hypot(ax - mx, az - mz); p.aim = wrap(a - p.yaw); p.pitch = Math.atan2(ay - my, L); p.kick = 1; S.cool = u.cd;
  const n = S.gun === 0 ? lv : 1;
  for (let i = 0; i < n; i++) { const b = a + (i - (n - 1) / 2) * .045, c = Math.cos(p.pitch); S.shots.push({ gun: S.gun, lv, x: mx + Math.sin(b) * 1.1, y: my + Math.sin(p.pitch), z: mz + Math.cos(b) * 1.1, vx: Math.sin(b) * c * u.sp, vy: Math.sin(p.pitch) * u.sp, vz: Math.cos(b) * c * u.sp, t: 0, tgt: t }); }
  G.fx(u.snd); burst(mx + Math.sin(a) * 1.4, my + .1, mz + Math.cos(a) * 1.4, S.gun ? 4 : 2, u.c, 2.5, { life: .15, s0: .5, g: 0 });
}
function shotLand(s, e) {
  const u = GUN[s.gun], splash = s.gun === 1 ? [0, 0, 3, 4.5][s.lv] : s.gun === 2 ? [0, 2.2, 4, 6][s.lv] : 0;
  if (s.gun === 0) burst(s.x, s.y, s.z, 5, u.c, 5, { life: .25, s0: .25 }); else if (s.gun === 1) { G.fx('smash'); burst(s.x, s.y, s.z, 12, u.c, 6, { s0: .4 }); smoke(s.x, s.y, s.z, 3, [.8, .93, 1], .9); }
  else { G.fx('boom'); burst(s.x, s.y, s.z, 20, [1, .45, .08], 8, { s0: .8 }); smoke(s.x, s.y, s.z, 5, [.2, .16, .14], 1.4); shake(.35, s.x, s.z); S.rings.push({ x: s.x, z: s.z, y: s.y, r: .5, v: 14, max: 2 + splash, c: [1, .5, .1] }); }
  if (e && e.k) hurt(e, s.gun, u.dmg * (s.gun ? 1 + (s.lv - 1) * .5 : 1)); else if (e) hitObj(e, s.gun);
  if (splash) for (const o of [...S.E]) if (o !== e && !o.dead && Math.hypot(o.x - s.x, o.z - s.z) < splash + o.k.r && need(o) === s.gun) hurt(o, s.gun, u.dmg * .6);
}
function hurt(e, gun, dmg) {
  if (e.nap && !e.awake) { dmg *= 2; toast('💤 ×2'); G.fx('coin'); } e.nap = false; e.awake = true; e.ram = null; e.hit = 1; const ok = gun < 0 || gun === need(e);
  if (!ok) { dmg *= .15; e.tip = 3; G.fx('clink'); if (!e.told) { e.told = true; talk((e.boss ? "boss_" : "need_") + need(e), 9); } }
  if (e.boss) return hurtKing(e, dmg);
  e.hp -= dmg; if (gun === 1 && ok) e.slow = 2; if (gun < 0) e.freeze = 2;
  if (e.hp <= 0) kill(e, gun);
}
function kill(e, gun) {
  e.dead = true; const y = e.y + e.k.h * .5; G.fx(gun === 1 ? 'smash' : e.type === 'slime' ? 'splat' : 'boom'); burst(e.x, y, e.z, 26, gun === 1 ? [.5, .9, 1] : gun === 2 ? [1, .45, .1] : [1, .85, .4], 9, { s0: .7 }); smoke(e.x, y - e.k.h * .2, e.z, 8, [.5, .45, .4], e.k.r * 1.6); shake(e.k.big ? .7 : .2, e.x, e.z);
  { const m = Math.min(5, Math.ceil(e.k.coins / 3)); for (let i = 0; i < m; i++) drop('coin', e.x, e.z, y, Math.max(1, Math.round(e.k.coins / m))); } // a few good coins, not a carpet of them
  S.stop = e.k.big ? .13 : .05; { const q = S.streak = S.streak && S.t - S.streak.t < 5 ? S.streak : { n: 0 }; q.n++; q.t = S.t; if (q.n > 1 && !e.mini) { G.fx('coin', .1); G.earn(Math.min(5, q.n)); } }
  X.beat(e); if (e.mini) return; S.kills++; for (const q of everyone()) q.beat = (q.beat || 0) + 1;
  if (e.k.big) drop('crate', e.x, e.z, y); else if (S.P.hp < S.P.max && Math.random() < (S.easy ? .4 : X.tough(.42, .2))) drop('heart', e.x, e.z, y);
  if (e.home) { S.flags = S.flags || []; S.flags.push({ x: e.home.x, z: e.home.z, y: 0 }); G.earn(20); toast('🏢 +20 🪙'); talk('saved', 1); }
  else if (Math.random() < .14) talk(G.nameKey('great'), 100);
  if (S.sc.big && !S.gateOpen && S.kills >= S.need) openGate();
}
function openGate() { S.gateOpen = true; G.fx('door'); G.fx('pick', .3); S.sc.marks.G.forEach(q => S.sc.block.delete(q.c + ',' + q.r)); S.path = null; talk('gate_open', 5, true); toast('⬆️ 🚪'); }
function drop(kind, x, z, y = 1, n = 1) { const a = rnd(0, 6.28), v = kind === 'coin' ? rnd(1.5, 5) : 1; S.items.push({ kind, n, x, z, y, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rnd(5, 8), t: 0, fly: true }); }
function hitObj(o, gun) {
  if (o.id === 'keg') return X.bang(o); if (o.sec) return X.secHit(o);
  if (gun !== o.need) { G.fx('clink'); if (!own(o.need) && S.t - (S.lockT ?? -9) > 5) { const k = GIFT.find(k => k.gun === o.need); S.lockT = S.t; toast('🔒 ' + GUN[o.need].ic + '  🦖 ' + (G.prog.beat || 0) + '/' + k.n[S.easy ? 0 : 1]); } if (o.id === 'wall') talk('clue_wall', 10); if (o.id === 'fire') talk('clue_fire', 10); return; }
  o.hp--; o.hit = 1; if (o.hp > 0) { if (o.id === 'fire') G.fx('ice', .1); return; }
  S.obj = S.obj.filter(x => x !== o); S.path = null; G.fx('pick', .4);
  if (o.key) S.sc.block.delete(o.key);
  if (th()) th().smash(o); if (o.id === 'wall') { if (S.sc.space) { burst(o.x, 3, o.z + 3, 50, [.6, .9, 1], 11, { s0: .8 }); smoke(o.x, 2, o.z + 3, 18, [.85, .93, 1], 2); } if (S.sc.jungle) { smoke(o.x, 2, o.z, 14, [.9, .9, .95], 1.6); } G.fx('boom'); shake(.8); burst(o.x, 3, o.z, 40, [1, .5, .15], 10); smoke(o.x, 2, o.z, 16); for (let i = 0; i < 9; i++) S.rocks.push({ x: o.x + rnd(-3, 3), z: o.z + rnd(-1, 1), y: rnd(1, 6), vy: 2, s: rnd(.4, .8), land: true }); }
  if (o.id === 'fire') { smoke(o.x, 1, o.z, 24, [.92, .95, 1], 2); G.fx('smash'); }
  if (o.id === 'crane') { G.fx('smash'); S.items.push({ kind: 'relic', id: 2, x: o.x, z: o.z, y: S.sc.crane.y, vx: 0, vz: 0, vy: 0, t: 0, fly: true }); }
}
/* friendly fire: a different big cartoon ending for each gun. No blood, and a new friend wanders in later */
function friendEnds(f, dt) {
  const d = f.die, t0 = d.t; d.t += dt; f.sp = 0; const y = f.y || 0, at = v => t0 < v && d.t >= v;
  if (d.gone) { if (d.t > 14) { const o = pick(S.sc.friends); if (dist(o, S.P) > 25) { Object.assign(f, { x: o.x, z: o.z, y: 0, die: null, love: 0, flee: 0, go: null, lx: o.x, lz: o.z }); } } return; }
  if (at(.01) || at(.45)) G.fx('shriek');
  if (d.k === 'pop') { f.yaw += dt * (4 + d.t * 14); if (d.t > .95) { G.fx('boom'); G.fx('splat'); shake(.7, f.x, f.z); for (const c of [[1, .3, .3], [1, .85, .2], [.3, .7, 1], [.4, 1, .4], [1, .5, .9]]) burst(f.x, y + 2, f.z, 14, c, 15, { s0: .9, life: rnd(.7, 1.3) }); S.rings.push({ x: f.x, z: f.z, y: y + 1.5, r: .5, v: 22, max: 10, c: [.4, .8, 1] }); smoke(f.x, y + 1, f.z, 9, [.8, .85, .9], 1.8); d.gone = true; } }
  else if (d.k === 'ice') { if (d.t > 1.15) { G.fx('smash'); G.fx('smash', .12); shake(.4, f.x, f.z); burst(f.x, y + 1.8, f.z, 40, [.6, .92, 1], 12, { s0: .7, life: 1 }); for (let i = 0; i < 9; i++) S.rocks.push({ x: f.x + rnd(-1, 1), z: f.z + rnd(-1, 1), y: y + rnd(1, 4), vy: rnd(4, 9), s: rnd(.2, .5), land: true, ice: true }); d.gone = true; } }
  else if (d.k === 'melt') { if (Math.random() < dt * 20) bit(f.x + rnd(-1, 1), y + rnd(.3, 1.6), f.z + rnd(-1, 1), { vy: rnd(1, 3), life: .8, s0: .5, s1: .1, c: [.3, .75, 1], a: .8 }); if (at(.9)) G.fx('splat'); if (d.t > 2.6) { smoke(f.x, y + .4, f.z, 8, [.7, .85, 1], 1.4); d.gone = true; } }
  else { bit(f.x + rnd(-.8, .8), y + rnd(.2, 3.6), f.z + rnd(-.8, .8), { vy: rnd(3, 8), life: .7, s0: .8, s1: .1, c: [1, rnd(.5, .9), .3], a: .8 }); if (d.t > 1.1) { G.fx('jet'); G.fx('boom', .05); S.flash = .5; for (let i = 0; i < 26; i++) bit(f.x + rnd(-.5, .5), y + i * .16, f.z + rnd(-.5, .5), { vy: rnd(1, 5), vx: rnd(-2, 2), life: rnd(.8, 1.6), s0: .9, s1: 2, c: [.35, .33, .36], a: .5, add: false }); d.gone = true; } }
  if (d.gone) d.t = 0;
}
function hitFriend(f, gun = 0) {
  if (f.love > 0 || f.die) return;
  if (!S.easy) f.die = { k: gun === 0 ? 'pop' : gun === 1 ? 'ice' : (S.meltN = (S.meltN || 0) + 1) % 2 ? 'melt' : 'vapour', t: 0 }; f.flee = 3; f.love = 2.5; S.hits++;
  if (S.easy) { G.fx('friend'); return talk('hit_friend_easy', 8); }
  const lose = Math.min(10, G.prog.coins || 0); G.prog.coins = (G.prog.coins || 0) - lose; G.saveProg(); G.fx('buzz'); toast('💙 −' + lose + ' 🪙', '#ff9a8a'); talk('hit_friend', 4, true);
}
function roar() {
  if (!G.prog.roar || S.roar < 1) return; S.roar = 0; const p = S.P; p.rear = 1; G.fx('mega'); shake(1); S.flash = .5;
  for (let i = 0; i < 3; i++) S.rings.push({ x: p.x, z: p.z, y: p.y, r: 1 - i * 3, v: 26, max: 20, c: [1, .75, .25] });
  for (const e of S.E) if (!e.dead && dist(e, p) < 18) { if (e.boss) hurtKing(e, 1.5); else hurt(e, -1, 2); }
}

/* ---------- the hero gets hurt ---------- */
function ouch(n, x, z) {
  const p = S.P; if (p.inv > 0 || S.novaT > 0 || S.safeT > 0 || S.over || S.win || S.show || p.leap) return; if (S.guard > 0) { p.inv = .5; G.fx('clink'); burst(p.x, p.y + 2.5, p.z, 14, [.4, .9, 1], 9); return; } p.inv = 1.6; G.fx('hurt'); shake(.7); S.red = 1;
  if (x !== undefined) { const a = Math.atan2(p.x - x, p.z - z); p.kx = Math.sin(a) * 9; p.kz = Math.cos(a) * 9; }
  if (S.easy) { X.knock(); p.hp = Math.max(1, p.hp - 1); if (x !== undefined && Math.abs(wrap(Math.atan2(x - p.x, z - p.z) - (p.view ?? p.yaw))) > 1.2) spin({ x, z }); return; } // the easy level never ends in tears
  p.hp -= n; X.knock(); if (p.hp <= 0) { p.hp = 0; S.over = 3; G.fx('mega'); if (!X.known('dead')) { X.heard('dead'); sayNow('dead'); } smoke(p.x, 1, p.z, 14); } else if (p.hp <= 2) talk('low_hearts', 15);
}
function beaten() { X.lost(); // all the coins are gone; this world starts again. Relics, secrets and better guns are kept.
  G.prog.coins = 0; G.forgetRest(); G.saveProg(); S.gone = true;
  G.showCard('💥', '🪙 ➜ 0', '', '🔁', () => { if (!G.run) return; G.run.oops += 3; G.run.i = -1; G.nextStep(); });
}

/* ---------- baddies ---------- */
function thinkEnemy(e, dt) {
  const p = S.P, k = e.k, slow = (S.easy ? X.tough(.58, .8) : X.tough(.84, 1.16)) * (e.slow > 0 ? .45 : 1), d = dist(e, p); if (e.awake && !e.woke) { e.woke = true; X.wake(e); }
  e.t += dt; e.hit = Math.max(0, e.hit - dt * 5); e.tip = Math.max(0, e.tip - dt); e.slow -= dt; e.cd -= dt;
  if (e.freeze > 0) { e.freeze -= dt; e.sp = 0; return; }
  if (e.lift > 0) return X.lifted(e, dt); if (S.discoT > 0 && X.dance(e, dt)) return; if (e.hide && X.hidden(e, dt, d)) return;
  if (e.boss) return e.k.own ? X.boss(e, dt) : e.type === 'mech' ? thinkMech(e, dt) : e.type === 'queen' ? thinkQueen(e, dt) : thinkKing(e, dt);
  if (e.k.flies) return thinkPtero(e, dt, d);
  if (e.hang) { // spiders wait up on a thread, then drop
    if (!e.awake) { e.y = 8.5 + Math.sin(e.t * 1.3) * .7; e.yaw += dt * .6; e.sp = .3; e.ph += dt * 2; if (d < (S.easy ? 11 : 14) && ready()) { e.awake = true; G.fx('snarl'); talk('web_drop', 30); } return; }
    e.y -= dt * 13; e.sp = 1; e.ph += dt * 20; if (e.y <= ground(e)) { e.y = ground(e); e.hang = false; e.cd = .8; G.fx('thud'); smoke(e.x, e.y + .2, e.z, 5); push(e, k.r); } return; }
  if (e.type !== 'slime') e.y = ground(e); if (e.awake) X.awake(e, dt); else if (e.ram === null && X.nap(e, dt, d)) return;
  if (!e.awake) {
    if (e.ram !== null) { // bashing a building until someone stops it
      e.yaw = e.ram; const c = e.t % 4.8; e.jaw = c < .5 ? 1 : 0; e.rear = c > 1.7 && c < 2.1 ? 1 : 0; e.lunge = c > 2.05 && c < 2.3 ? 1.4 : 0;
      if (!e.home) { e.home = { x: e.x + Math.sin(e.ram) * 4.5, z: e.z + Math.cos(e.ram) * 4.5 }; }
      if (c < e.lc && near(e, 36)) { G.fx('thud'); shake(.3, e.x, e.z); smoke(e.x + Math.sin(e.ram) * 3.4, 4, e.z + Math.cos(e.ram) * 3.4, 5); for (let i = 0; i < 2; i++) S.rocks.push({ x: e.x + Math.sin(e.ram) * 3 + rnd(-2, 2), z: e.z + Math.cos(e.ram) * 3 + rnd(-2, 2), y: rnd(7, 11), vy: 0, s: rnd(.25, .5), land: true }); } e.lc = c;
    } else { e.sp = .25; e.yaw += Math.sin(e.t * .5) * dt * .5; e.x += Math.sin(e.yaw) * dt; e.z += Math.cos(e.yaw) * dt; e.ph += dt * 3; push(e, k.r); }
    if (d < (e.k.big ? 24 : S.easy ? 18 : 22) && ready() && sees(e, p)) { e.awake = true; e.lunge = e.rear = 0; G.fx(k.snd); e.jaw = 1; if (k.need && !S.said['need_' + k.need]) talk('need_' + k.need, 60, false); }
    return;
  }
  if (!S.path || S.pathT <= 0) { S.path = flow(p.x, p.z); S.pathT = .5; }
  const reach = k.r + 1.9; e.jaw = Math.max(0, e.jaw - dt * 1.5); e.lunge = Math.max(0, (e.lunge || 0) - dt * 4);
  if (e.wind > 0) { e.wind -= dt; e.sp = 0; e.jaw = 1; turnTo(e, Math.atan2(p.x - e.x, p.z - e.z), dt * 3); if (e.wind <= 0) { e.lunge = 1; e.cd = S.easy ? 2.6 : X.tough(2.2, 1.1); G.fx(k.need ? 'snarl' : 'clink'); if (dist(e, p) < reach + .7 && level(e, p)) ouch(k.dmg, e.x, e.z); } return; }
  if (d < reach) { e.sp = Math.max(0, e.sp - dt * 4); if (e.cd <= 0 && !S.over && !S.win && level(e, p) && S.E.filter(o => o.wind > 0).length < (S.easy || S.k < .3 ? 1 : S.k < .7 ? 2 : 3)) e.wind = (k.need ? .75 : .55) * (S.easy ? 1.3 : X.tough(1.45, .8)); else turnTo(e, Math.atan2(p.x - e.x, p.z - e.z), dt * 3); return; }
  if ((e.type === 'carno' || e.type === 'gator') && e.dash <= 0 && e.cd <= 0 && d > 8 && d < 19 && clear(e, p)) { e.dash = 1.5; G.fx('snarl'); } // lowers its horns, then charges
  if (e.type === 'tara' && e.cd <= 0 && d > 7 && d < 20 && p.y < 5 && clear(e, p)) { e.cd = S.easy ? 5 : 3.4; e.jaw = 1; webShot(e, 2); }
  let v = k.sp * slow, dir = X.flank(e, toward(e, p, S.path), d, dt);
  if (e.dash > 0) { e.dash -= dt; if (e.dash > .9) { v = 0; e.jaw = 1; smoke(e.x, .2, e.z, Math.random() < .3 ? 1 : 0); } else { v *= 2.3; dir = e.yaw + clamp(wrap(dir - e.yaw), -.4, .4); if (e.dash <= 0) e.cd = 3; } }
  for (const o of S.E) if (o !== e && !o.dead) { const q = dist(o, e), m = o.k.r + k.r; if (q < m && q > .01) { e.x += (e.x - o.x) / q * (m - q) * .5; e.z += (e.z - o.z) / q * (m - q) * .5; } }
  turnTo(e, dir, dt * (e.k.big ? 2.4 : 5));
  if (e.type === 'slime') { e.hop = (e.hop || 0) + dt * 1.6 * slow; const h = e.hop % 1; e.y = ground(e) + Math.sin(Math.min(1, h / .6) * PI) * 1.3; e.squash = h > .6 ? -.25 * Math.sin((h - .6) / .4 * PI) : .15; v = h < .6 ? v * 1.6 : 0; if (h < e.lh) smoke(e.x, .1, e.z, 0); e.lh = h; }
  e.sp = v / k.sp; e.x += Math.sin(e.yaw) * v * dt; e.z += Math.cos(e.yaw) * v * dt; e.ph += v * dt / (k.h * .28); push(e, k.r);
  if (e.k.big && Math.floor(e.ph / PI) !== e.lf) { e.lf = Math.floor(e.ph / PI); if (near(e, 35)) { G.fx('thud'); shake(.18, e.x, e.z); } }
}
/* circles up high, then swoops. The only baddie you have to look up for. */
function thinkPtero(e, dt, d) {
  const p = S.P, sl = S.easy ? .6 : 1; let tx, tz, ty, v = e.k.sp * sl; e.sw = (e.sw ?? 3) - dt;
  if (!e.awake) { const a = e.t * .5; tx = e.home0.x + Math.sin(a) * 9; tz = e.home0.z + Math.cos(a) * 9; ty = 11; v = 5; if (d < 26 && ready()) { e.awake = true; G.fx('snarl'); talk('sky', 40); } }
  else if (e.dive > 0) { e.dive -= dt; tx = p.x; tz = p.z; ty = p.y + 1.6; v = 14 * sl; e.jaw = 1; if (Math.hypot(d, e.y - p.y - 1.6) < 2.7) { ouch(1, e.x, e.z); e.dive = 0; } if (e.dive <= 0) { e.jaw = 0; e.sw = S.easy ? 6 : 4; } }
  else { const a = e.t * .7; tx = p.x + Math.sin(a) * 11; tz = p.z + Math.cos(a) * 11; ty = Math.max(p.y + 6.5, 9); if (e.sw <= 0 && d < 20 && !S.over && !S.win && p.y > -2) { e.dive = 2.2; G.fx('snarl'); } }
  turnTo(e, Math.atan2(tx - e.x, tz - e.z), dt * 3); e.x += Math.sin(e.yaw) * v * dt; e.z += Math.cos(e.yaw) * v * dt; const vy = clamp((ty - e.y) * 1.6, -9 * sl, 6); e.y += vy * dt; e.tilt = clamp(-vy * .08, -.4, .6);
  const f = S.sc.floor(e.x, e.z, e.y); if (f < 40 && e.y < f + 1.5) e.y = f + 1.5; if (f > 40) turnTo(e, Math.atan2(-e.x, -e.z), dt * 9);
}
/* a ball of sticky web: it doesn't hurt, it slows Blaze down */
function webShot(e, y, off = 0, hurts = false) { const p = S.P, d = Math.max(3, dist(e, p)), a = Math.atan2(p.x - e.x, p.z - e.z) + off, v = S.easy ? 9 : 14; S.bad.push({ web: true, hurts, x: e.x + Math.sin(a) * e.k.r, y: e.y + y, z: e.z + Math.cos(a) * e.k.r, vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: clamp((p.y + 1.6 - e.y - y) * v / d + 2.5 * d / v, -14, 14), t: 0, c: [.95, .97, 1] }); G.fx('splat'); }
const turnTo = (e, a, m) => { const d = wrap(a - e.yaw); e.turn = clamp(d, -1, 1); e.yaw += clamp(d, -m, m); };
function thinkFriend(f, dt) {
  if (f.die) return friendEnds(f, dt);
  f.t += dt; f.love = Math.max(0, f.love - dt); f.flee -= dt; const s = S.sc, p = S.P;
  if (!f.go || dist(f, f.go) < 1.2 || f.stuck > 2) { const q = s.cr(f.x, f.z), o = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => !s.wall(q.c + a, q.r + b)), [a, b] = o.length ? pick(o) : [0, 0]; f.go = s.xz(q.c + a, q.r + b); f.go.x += rnd(-2.5, 2.5); f.go.z += rnd(-2.5, 2.5); f.stuck = 0; f.wait = f.flee > 0 ? 0 : rnd(0, 3); }
  f.wait -= dt; if (f.wait > 0) { f.sp = 0; return; } const v = f.flee > 0 ? 8 : 2.6, ox = f.x, oz = f.z;
  turnTo(f, Math.atan2(f.go.x - f.x, f.go.z - f.z), dt * 3); f.x += Math.sin(f.yaw) * v * dt; f.z += Math.cos(f.yaw) * v * dt; push(f, 1.1); const m = Math.hypot(f.x - ox, f.z - oz); f.stuck = m < v * dt * .4 ? (f.stuck || 0) + dt : 0; f.sp = v / 6; f.ph += v * dt / 1.1;
  f.y = ground(f); const d = dist(f, p); if (d < 2.6 && p.y < 3) { f.x += (f.x - p.x) / d * (2.6 - d); f.z += (f.z - p.z) / d * (2.6 - d); push(f, 1.1); }
  if (d < 16 && Math.random() < dt * .12) G.fx('friend'); if (d < 20 && !f.lost && sees(f, p)) talk('seen_friend', 90);
}

/* ---------- the Slime King: changes colour three times, and each colour needs a different gun ---------- */
const KCOL = [[.3, .95, .2], [1, .38, .08], [.55, .88, 1]];
const QCOL = [[.75, .3, 1], [1, .3, .2], [.95, .95, .88]], MCOL = [[.25, .65, 1], [1, .35, .08], [.75, .95, 1]], BC = i => (th() ? th().bc : S.sc.space ? MCOL : S.sc.jungle ? QCOL : KCOL)[i];
function spawnKing() { const q = S.sc.marks.K[0], e = spawn(th() ? th().boss : S.sc.space ? 'mech' : S.sc.jungle ? 'queen' : 'king', q.x, q.z - 6); e.boss = true; if (S.sc.jungle) e.y = 7; e.phase = 0; e.part = S.easy ? 6 : th() ? th().part : S.sc.space ? 17 : 13; e.hp = e.max = e.part * 3; e.awake = true; e.st = 'rest'; e.stT = S.easy ? 6 : 4.5; e.yaw = 0; S.king = e; }
function hurtKing(e, dmg) {
  if (S.win || e.shield > 0) return; e.hp -= Math.min(dmg, 1.5) * (e.stun > 0 ? 2 : 1); const ph = Math.min(2, Math.floor((e.max - e.hp) / e.part + 1e-6)); if (Math.random() < .3) G.fx(e.type === 'mech' ? 'clink' : 'splat');
  if (e.hp <= 0) { S.win = 4.6; e.dead = true; e.gone = true; S.bad = []; S.waves = []; G.fx('boom'); G.fx('mega'); shake(1.2); S.flash = 1; for (let i = 0; i < 4; i++) burst(e.x + rnd(-3, 3), rnd(1, 6), e.z + rnd(-3, 3), 26, BC(i % 3), 13, { s0: 1.1, life: 1.1 }); for (let i = 0; i < 40; i++) drop('coin', e.x, e.z, 4); for (const m of S.E) if (m !== e && !m.dead) kill(m, 0); talk('boss_win', 1, true); found().king = true; G.saveProg(); G.jingle(); return; }
  if (ph !== e.phase) { e.hp = e.max - e.part * ph; e.phase = ph; e.shield = 1.6; e.told = false; G.fx('mega'); shake(.8); burst(e.x, e.y + 3, e.z, 50, BC(ph), 12, { s0: 1 }); S.flash = .4; if (e.type !== 'king') { e.st = 'rest'; e.stT = 2.4; } talk('boss_' + ph, 0, true); drop('heart', e.x, e.z, 5); drop('heart', e.x, e.z, 5); }
}
/* the Spider Queen: first up on her web (look up!), then charging about on the ground, then wrapped in silk and leaping */
function babies(e, n) { for (let i = 0; i < n && S.E.filter(o => !o.dead).length < (S.easy ? 3 : 5); i++) { const a = rnd(0, 6.28), m = spawn('spider', clamp(e.x + Math.sin(a) * 6, -22, 22), clamp(e.z + Math.cos(a) * 6, -22, 22)); m.awake = m.hang = m.mini = true; m.y = 8; push(m, 1); } G.fx('snarl'); }
function thinkQueen(e, dt) {
  const p = S.P, calm = S.easy ? 1.7 : X.tough(1.3, .85), d = dist(e, p);
  if (e.phase === 2 && e.y <= 0) return thinkKing(e, dt); if (e.phase === 2 && e.st === 'air') return thinkKing(e, dt);
  e.shield = (e.shield || 0) - dt; e.stT -= dt; e.sp = 0;
  if (e.phase > 0 && e.y > 0) { e.y = Math.max(0, e.y - dt * 15); e.ph += dt * 18; e.sp = 1; if (!e.y) { G.fx('boom'); shake(1); smoke(e.x, .3, e.z, 14); S.rings.push({ x: e.x, z: e.z, r: 1, v: 20, max: 10, c: BC(1) }); if (d < 5.5 && p.y < 4) ouch(1, e.x, e.z); e.st = 'rest'; e.stT = 2 * calm; } return; }
  if (e.phase === 0) { e.a = (e.a || 0) + dt * (S.easy ? .22 : .34); const tx = Math.sin(e.a) * 9, tz = Math.cos(e.a * 1.3) * 9 - 3; e.x += (tx - e.x) * Math.min(1, dt); e.z += (tz - e.z) * Math.min(1, dt); e.y = 7 + Math.sin(e.t * 1.1) * .8; e.ph += dt * 4; e.sp = .5; turnTo(e, Math.atan2(p.x - e.x, p.z - e.z), dt * 2);
    if (!S.over && !S.win && e.stT <= 0) { e.n = (e.n || 0) + 1; if (e.n % 3 === 0) babies(e, S.easy ? 1 : 2); else for (const o of S.easy ? [0] : [-.25, 0, .25]) webShot(e, 2, o, true); e.stT = 2.6 * calm; } return; }
  if (S.over || S.win) return;
  if (e.st === 'rest') { if (d > 7) { const v = 3.4 / calm; turnTo(e, Math.atan2(p.x - e.x, p.z - e.z), dt * 2.5); e.x += Math.sin(e.yaw) * v * dt; e.z += Math.cos(e.yaw) * v * dt; e.ph += dt * 7; e.sp = .7; } else turnTo(e, Math.atan2(p.x - e.x, p.z - e.z), dt * 2);
    if (e.stT <= 0) { e.n = (e.n || 0) + 1; if (e.n % 3 === 0) { babies(e, S.easy ? 1 : 2); e.stT = 1.6 * calm; } else { e.st = 'aim'; e.stT = (S.easy ? 1.7 : 1) ; e.yaw = Math.atan2(p.x - e.x, p.z - e.z); G.fx('warn'); talk('boss_jump', 14); } } }
  else if (e.st === 'aim') { e.ph += dt * 26; e.sp = 1; if (e.stT <= 0) { e.st = 'dash'; e.stT = 1.1; G.fx('roar'); } }
  else if (e.st === 'dash') { const v = S.easy ? 15 : 23; e.x += Math.sin(e.yaw) * v * dt; e.z += Math.cos(e.yaw) * v * dt; e.ph += dt * 30; e.sp = 1; if (Math.random() < .6) smoke(e.x, .3, e.z, 1); if (d < 4.6 && p.y < 4) ouch(1, e.x, e.z); const r = Math.hypot(e.x, e.z); if (r > 25) { e.x *= 25 / r; e.z *= 25 / r; e.stT = 0; G.fx('thud'); shake(.6); } if (e.stT <= 0) { e.st = 'rest'; e.stT = 2.6 * calm; } }
  if (e.st !== 'dash' && dist(e, p) < 4.8 && p.y < 5) { const q = dist(e, p) + .01; p.x += (p.x - e.x) / q * (4.8 - q); p.z += (p.z - e.z) / q * (4.8 - q); }
}
/* ORBIT's robot T. rex: laser eyes (get off the red line), rockets from the sky (get off the crosses) and stomps (fly over the wave) */
const MOVES = [['aim', 'rain', 'aim', 'bots'], ['aim', 'stomp', 'rain', 'bots'], ['stomp', 'aim', 'rain', 'stomp', 'bots']];
function thinkMech(e, dt) {
  const p = S.P, calm = S.easy ? 1.7 : X.tough(1.3, .85), d = dist(e, p), to = Math.atan2(p.x - e.x, p.z - e.z); e.shield = (e.shield || 0) - dt; e.stT -= dt; e.sp = 0; e.jaw = Math.max(0, e.jaw - dt); e.rear = Math.max(0, (e.rear || 0) - dt * 2);
  if (Math.random() < dt * 5) smoke(e.x - Math.sin(e.yaw) * 2, 7.5, e.z - Math.cos(e.yaw) * 2, 1, e.phase === 1 ? [1, .4, .1] : e.phase === 2 ? [.8, .95, 1] : [.4, .4, .45], .8);
  if (S.over || S.win) return;
  if (e.st === 'rest') { turnTo(e, to, dt * 1.6); if (d > 11) { const v = 4 / calm; e.x += Math.sin(e.yaw) * v * dt; e.z += Math.cos(e.yaw) * v * dt; e.ph += dt * 3.4; e.sp = .8; const f = Math.floor(e.ph / PI); if (f !== e.lf) { e.lf = f; G.fx('thud'); shake(.25, e.x, e.z); } }
    if (e.stT <= 0) { const L = MOVES[e.phase], m = L[(e.n = (e.n ?? -1) + 1) % L.length];
      if (m === 'aim') { e.st = 'aim'; e.stT = S.easy ? 2 : 1.25; e.yaw = to; e.jaw = 1; G.fx('warn'); talk('boss_jump', 14); }
      else if (m === 'stomp') { e.st = 'stomp'; e.stT = S.easy ? 1.4 : .9; G.fx('warn'); talk('boss_wave', 12); }
      else if (m === 'rain') { e.st = 'rest'; e.stT = 3 * calm; G.fx('jet'); G.fx('jet', .2); talk('boss_rain', 14); for (let i = 0; i < (S.easy ? 2 : 4 + e.phase); i++) { const a = rnd(0, 6.28), k = i ? rnd(3, 9) : 0; S.rocks.push({ x: clamp(p.x + Math.sin(a) * k, -24, 24), z: clamp(p.z + Math.cos(a) * k, -24, 24), y: 18, vy: 0, s: 1.7, big: true, bomb: true, wait: (S.easy ? 1.5 : .8) + i * .3 }); } for (const s of [-1, 1]) burst(e.x + s * 2, 7, e.z, 10, [1, .6, .2], 8); }
      else { e.st = 'rest'; e.stT = 1.6 * calm; G.fx('beep'); for (let i = 0; i < (S.easy ? 1 : 2) && S.E.filter(o => !o.dead).length < 4; i++) { const a = rnd(0, 6.28), m = spawn('bot', clamp(e.x + Math.sin(a) * 6, -22, 22), clamp(e.z + Math.cos(a) * 6, -22, 22)); m.awake = m.mini = true; push(m, 1); smoke(m.x, 1, m.z, 6); } } } }
  else if (e.st === 'aim') { if (e.stT <= 0) { e.st = 'dash'; e.stT = .75; G.fx('jet'); G.fx('boom', .02); shake(.5); } }
  else if (e.st === 'dash') { const f = Math.sin(e.yaw) * (p.x - e.x) + Math.cos(e.yaw) * (p.z - e.z), w = Math.abs(Math.cos(e.yaw) * (p.x - e.x) - Math.sin(e.yaw) * (p.z - e.z)); if (f > 0 && w < 1.6 && p.y < 5) ouch(1); e.jaw = 1; if (e.stT <= 0) { e.st = 'rest'; e.stT = 1.7 * calm; } }
  else if (e.st === 'stomp') { e.rear = 1.4; if (e.stT <= 0) { e.rear = 0; G.fx('boom'); G.fx('thud'); shake(1); smoke(e.x, .4, e.z, 14); for (let i = 0; i < (S.easy ? 1 : e.phase); i++) S.waves.push({ x: e.x, z: e.z, r: 3 - i * 9, v: S.easy ? 8 : 12 }); e.st = 'rest'; e.stT = 3 * calm; } }
  const q = dist(e, p) + .01; if (q < 5.4 && p.y < 9) { p.x += (p.x - e.x) / q * (5.4 - q); p.z += (p.z - e.z) / q * (5.4 - q); }
}
function thinkKing(e, dt) {
  const p = S.P; e.shield = (e.shield || 0) - dt; e.stT -= dt; const first = e.type === 'king', calm = S.easy ? 1.7 : (first ? 1.2 : 1) * X.tough(1.3, .85); // the very first monster gives a new rider more time
  if (e.st !== 'air') { turnTo(e, Math.atan2(p.x - e.x, p.z - e.z), dt * 2); e.squash = Math.sin(e.t * 3) * .04; }
  if (S.over || S.win) return;
  if (e.st === 'rest' && e.stT <= 0) { e.n = (e.n || 0) + 1; if (e.n % 3 === 0 && S.E.filter(o => !o.dead).length < (first ? 3 : 4)) { if (e.type === 'queen') babies(e, S.easy ? 1 : 2); else for (let i = 0; i < (S.easy || e.phase ? 1 : 2); i++) { const a = rnd(0, 6.28), m = spawn('slime', e.x + Math.sin(a) * 6, e.z + Math.cos(a) * 6); m.awake = true; m.hp = .4; m.mini = true; m.col = KCOL[0]; push(m, 1); } G.fx('splat'); e.st = 'rest'; e.stT = 1.5 * calm; }
    else if (e.n % 3 === 1) { e.st = 'crouch'; e.stT = .9 * calm; e.to = { x: p.x, z: p.z }; talk('boss_jump', 14); G.fx('warn'); } else { e.st = 'spit'; e.stT = 1.8; e.left = S.easy || first ? 2 : 3 + e.phase; e.sn = .3; } }
  else if (e.st === 'crouch') { e.squash = -.35; if (e.stT <= 0) { e.st = 'air'; e.stT = 1.1 * (S.easy ? 1.35 : 1); e.air = e.stT; e.from = { x: e.x, z: e.z }; G.fx('roar'); } }
  else if (e.st === 'air') { const q = 1 - Math.max(0, e.stT) / e.air; e.x = e.from.x + (e.to.x - e.from.x) * q; e.z = e.from.z + (e.to.z - e.from.z) * q; e.y = Math.sin(q * PI) * 9; e.squash = .2;
    if (e.stT <= 0) { e.y = 0; push(e, 3.6); G.fx('boom'); G.fx('splat'); shake(1); S.rings.push({ x: e.x, z: e.z, r: 1, v: 20, max: 10, c: BC(e.phase) }); burst(e.x, .6, e.z, 34, BC(e.phase), 10, { s0: .9 }); smoke(e.x, .3, e.z, 10); if (dist(e, p) < 7 && p.y < 4) ouch(first ? 1 : e.k.dmg, e.x, e.z); e.st = 'rest'; e.stT = 2.4 * calm; e.squash = -.3; } }
  else if (e.st === 'spit') { e.sn -= dt; if (e.sn <= 0 && e.left > 0) { e.left--; e.sn = .5; const a = Math.atan2(p.x - e.x, p.z - e.z) + rnd(-.25, .25) * (first ? 1.6 : 1), v = S.easy ? 9 : first ? 10 : 14; S.bad.push({ x: e.x + Math.sin(a) * 3.5, y: 3.6, z: e.z + Math.cos(a) * 3.5, vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: p.y > 1 ? clamp((p.y - 2) * v / dist(e, p) + 2.5 * dist(e, p) / v, 2, 14) : 2, t: 0, c: BC(e.phase), web: e.type === 'queen', hurts: true }); G.fx('splat'); e.squash = .15; } if (e.stT <= 0) { e.st = 'rest'; e.stT = 1.6 * calm; } }
  const d = dist(e, p); if (e.st !== 'air' && d < 5.2 && d > .1 && p.y < 6) { p.x += (p.x - e.x) / d * (5.2 - d); p.z += (p.z - e.z) / d * (5.2 - d); if (e.phase === 1) ouch(1, e.x, e.z); }
}

/* ---------- steering ---------- */
/* The thumb stick works like the big console games: Blaze goes the way it is pushed, as seen on the screen, and the view swings round
   behind him. Pulling right back walks backwards, still facing (and shooting) forwards. The harder the push, the faster he goes. */
const THROW = () => STK.r * .6;
function steer(dt) { const p = S.P, k = S.stick, m = THROW(), dx = (k.x - k.ox) / m, dy = (k.oy - k.y) / m, L = Math.min(1, Math.hypot(dx, dy)); if (L < .15) { S.rev = false; p.turn *= 1 - Math.min(1, dt * 8); return 0; }
  const e = S.easy ? .24 : .12; let a = Math.atan2(dx, dy); a = Math.sign(a) * Math.max(0, Math.abs(a) - e) * PI / (PI - e); const aiming = !tapAim() && (S.t - (S.aimT ?? -9) < .8 || S.fire);
  /* tapping players: pulling back with nobody in front whips Blaze round, and he runs that way. With a baddie in front he backs off, still facing it */
  if (tapAim()) { const raw = Math.atan2(dx, dy); if (k.flip && (Math.abs(raw) < 1.9 || L < .3)) k.flip = false; if (Math.abs(raw) < 2.35 || L < .5 || ahead()) k.bt = 0; else if (!k.flip && !S.spin && (k.bt = (k.bt || 0) + dt) > .09) { k.flip = true; spin(lurker()); } if (k.flip) a = wrap(a + PI); } if (S.spin) { S.rev = false; return .25; } // nearly straight up counts as straight up
  S.rev = Math.abs(a) > (S.rev ? 1.95 : 2.3); let want; if (S.rev) want = p.view - clamp(a - Math.sign(a) * PI, -.8, .8); else want = p.view - (aiming ? clamp(a, -1.5, 1.5) : a);
  /* a helping nose: if a corner is just ahead and there is room beside it, lean that way instead of bumping */
  if (!S.rev && p.on && p.y < 1 && S.sc.big && L > .5 && !S.hand && !S.sc.climbs.some(c => dist(c, p) < 7)) { const free = w => { for (const d of [2.6, 4.2]) for (const q of [-1.2, 1.2]) if (S.sc.floor(p.x + Math.sin(w) * d + Math.cos(w) * q, p.z + Math.cos(w) * d - Math.sin(w) * q, p.y) > p.y + 1.25) return false; return true; }; if (!free(want)) for (const o of [.3, -.3, .6, -.6, .85, -.85]) if (free(want + o)) { want += o; break; } }
  const d = wrap(want - p.yaw), r = (S.zipT > 0 ? 4 : p.wet || p.fly ? 4.5 : 7) * dt, st = clamp(d * (1 - Math.exp(-dt * 11)), -r, r); p.yaw = wrap(p.yaw + st); p.turn += (clamp(-st / dt / 2.6, -1, 1) - p.turn) * Math.min(1, dt * 12);
  const go = .22 + .78 * Math.pow((L - .15) / .85, 1.15); return S.rev ? -.72 * go : go * clamp(Math.cos(d) * 1.15, .3, 1); }
/* which way the player looks. With the stick, the view follows Blaze gently; the gun stick (or a finger on the right) turns it by hand */
function look2(dt, keys) { const p = S.P; if (!S.cam || p.view === undefined) p.view = p.yaw; if (spinning(dt)) return; const A = S.aimS;
  /* holding a finger near the edge turns that way, and standing still Blaze turns to what was tapped */
  if (touch && tapAim() && !keys) { const q = S.fire && S.fire.tap ? S.fire : null, m = W * .15, e = q ? (q.x < m ? (m - q.x) / m : q.x > W - m ? (W - m - q.x) / m : 0) : 0; if (e) { p.view = wrap(p.view + e * 2.6 * dt); S.lookT = S.aimT = S.t; } else if (S.face && !S.stick && (S.face.t -= dt) > 0 && !S.face.e.dead) { const v = wrap(Math.atan2(S.face.e.x - p.x, S.face.e.z - p.z) - p.view); if (Math.abs(v) > .2) { p.view = wrap(p.view + clamp(v * 3, -1.8, 1.8) * dt); S.aimT = S.t; } } }
  if (A) { const m = 62, dx = (A.x - A.ox) / m, dy = (A.y - A.oy) / m, L = Math.hypot(dx, dy); if (L > .14) { const v = Math.pow(Math.min(1, (L - .14) / .86), 1.7) * (S.sight ? .72 : 1); p.view = wrap(p.view - dx / L * v * 3 * dt); p.look = clamp(p.look - dy / L * v * 1.5 * dt, -.55, 1.05); S.lookT = S.aimT = S.t; S.looked = (S.looked || 0) + v * dt; } }
  const d = wrap(p.yaw - p.view), hand = S.t - (S.aimT ?? -9) < .8; if (keys) p.view = wrap(p.view + d * (1 - Math.exp(-dt * 9)));
  else if (S.stick || p.leap) p.view = wrap(p.view + clamp(d * 2.1, -2.7, 2.7) * dt * (hand ? .1 : S.fire && !tapAim() ? .5 : S.rev ? .45 : 1));
  else if (hand || S.fire) { if (Math.abs(d) > .3) p.yaw = wrap(p.yaw - d * (1 - Math.exp(-dt * 6))); } // standing still: Blaze turns to face where the gun points
  else p.view = wrap(p.view + d * (1 - Math.exp(-dt * 1.6))); }
/* the whip-round: a quick spin to face whoever is sneaking up. Nobody can bite Blaze while he turns, and his tail knocks the small ones back */
const unseen = e => { const p = S.P; return !e.dead && !e.hide && (e.awake || e.boss) && e.awake !== null && dist(e, p) < 24 && Math.abs(wrap(Math.atan2(e.x - p.x, e.z - p.z) - (p.view ?? p.yaw))) > .95; };
const lurker = () => S.E.filter(unseen).sort((a, b) => dist(a, S.P) - dist(b, S.P))[0] || null, ahead = () => { const p = S.P; return S.E.some(e => !e.dead && !e.hide && (e.awake || e.boss) && dist(e, p) < 26 && Math.abs(wrap(Math.atan2(e.x - p.x, e.z - p.z) - p.view)) < 1.1); };
function spin(e) { const p = S.P; if (S.spin || S.over || S.win || S.pad || S.show || p.leap || p.climb) return; S.spin = { e: e || null, to: e ? Math.atan2(e.x - p.x, e.z - p.z) : wrap((p.view ?? p.yaw) + PI), t: 0 }; S.safeT = Math.max(S.safeT || 0, .8); S.auto = false; S.spinN = (S.spinN || 0) + 1; if (e) G.prog.spins = (G.prog.spins || 0) + 1; G.fx('jet'); smoke(p.x, p.y + .3, p.z, 5);
  if ((S.whipT ?? -9) > S.t - 3 || !p.on) return; let n = 0; for (const o of S.E) if (!o.dead && !o.boss && !o.hide && dist(o, p) < o.k.r + 5 && Math.abs(o.y - p.y) < 3.5) { n++; o.wind = 0; o.cd = Math.max(o.cd, 1.1); if (o.k.big) continue; const a = Math.atan2(o.x - p.x, o.z - p.z); for (let i = 0; i < 4; i++) { o.x += Math.sin(a) * .9; o.z += Math.cos(a) * .9; push(o, o.k.r); } o.freeze = Math.max(o.freeze || 0, .45); burst(o.x, o.y + 1.4, o.z, 8, [1, .85, .4], 6); } if (n) { S.whipT = S.t; G.fx('smash'); S.rings.push({ x: p.x, z: p.z, y: p.y + .4, r: 1, v: 18, max: 6, c: [1, .8, .3] }); } }
function spinning(dt) { const q = S.spin, p = S.P; if (!q) return false; q.t += dt; if (q.e && !q.e.dead) q.to = Math.atan2(q.e.x - p.x, q.e.z - p.z); const m = 9.5 * dt, a = wrap(q.to - p.yaw), b = wrap(q.to - p.view), st = clamp(a, -m, m); p.yaw = wrap(p.yaw + st); p.view = wrap(p.view + clamp(b, -m, m)); p.turn = clamp(-st / Math.max(dt, .001) / 4, -1, 1);
  if (q.e && q.e.k) { p.look += (clamp(Math.atan2((q.e.aimY || q.e.y + q.e.k.h * .5) - p.y - 3.5, Math.max(4, dist(q.e, p))), -.3, .9) - p.look) * Math.min(1, dt * 10); S.lookT = S.t; } if ((Math.abs(a) < .05 && Math.abs(b) < .05) || q.t > .8) S.spin = null; return true; }
/* a short, wild charge. It fills up again in a few seconds, and small baddies in the way go flying */
const ZIP = 1.5; function charge() { const p = S.P; if (S.zip < 1 || S.over || S.win || S.pad || S.show || p.leap || p.climb) return; S.zip = 0; S.zipT = S.easy ? 1.8 : ZIP; S.zipHit = new Set(); S.zipN = (S.zipN || 0) + 1; G.fx('jet'); G.fx('snarl', .05); smoke(p.x, p.y + .4, p.z, 10); shake(.2); }
function charging(dt) { const p = S.P; S.zipT = Math.max(0, S.zipT - dt); if (!S.zipT) { S.zip = Math.min(1, S.zip + dt / 5); return; } if (p.on && Math.random() < dt * 40) bit(p.x - Math.sin(p.yaw) * 2 + rnd(-1, 1), p.y + .4, p.z - Math.cos(p.yaw) * 2 + rnd(-1, 1), { vy: 1.5, life: .7, s0: .7, s1: 2, c: [.75, .62, .48], a: .35, add: false });
  for (const e of S.E) if (!e.dead && !e.boss && !S.zipHit.has(e) && dist(e, p) < e.k.r + 2.6 && Math.abs(e.y - p.y) < 4) { S.zipHit.add(e); p.inv = Math.max(p.inv, .01); S.safeT = .6; const a = Math.atan2(e.x - p.x, e.z - p.z); if (!e.k.big) { e.x += Math.sin(a) * 2.5; e.z += Math.cos(a) * 2.5; push(e, e.k.r); } G.fx('smash'); burst(e.x, e.y + 1.5, e.z, 14, [1, .85, .4], 9); shake(.4); S.stop = .06; hurt(e, -1, e.k.big ? .8 : 1.6); } }

/* the grown-ups' time limit: a little clock for the last five minutes, then a stop at the next quiet moment (at most 75 s later, or 3 minutes to finish a boss) */
function clockOut() {
  const l = G.timeLeft(), was = S.left ?? l; S.left = l; for (const m of [5, 1]) if (was > m * 60 && l <= m * 60) { G.sfx('ding'); toast('⏳ ' + m); S.tock = 1; }
  if (l > 0 || S.over || S.win || S.show) return false; if (-l > (S.sc.big ? 75 : 180)) return true;
  return S.sc.big && !S.pad && !S.omen && S.P.on && !S.E.some(e => !e.dead && e.awake && dist(e, S.P) < 16);
}
const QUICK = [.1, .26, .38]; // how soon the next tap can shoot: quick fingers beat holding
function clockHud() { const l = G.timeLeft(); if (l > 300) return; const k = Math.max(0, l / 300), x = W - 36, y = 88, r = 21 * (1 + .25 * (S.tock = Math.max(0, (S.tock || 0) - .02))); circle(x, y, r + 3, 'rgba(20,14,10,.62)'); g.beginPath(); g.arc(x, y, r, -PI / 2, -PI / 2 + 2 * PI * k); g.strokeStyle = l < 60 ? '#ff5a3a' : '#ffe14d'; g.lineWidth = 5; g.stroke(); txt('⏳', x, y + 1, 22, '#fff'); }
/* ---------- each moment ---------- */
function update(dt) {
  if (!S || S.gone || S.map) return; if (S.stop > 0) { S.stop -= dt; dt *= .12; } const p = S.P, s = S.sc; S.t += dt; G.tick(dt); if (clockOut()) { letGo(); return G.restTime(S.kills); } S.pathT -= dt; S.cool -= dt; S.roar = Math.min(1, S.roar + dt / 18); S.guard = Math.max(0, S.guard - dt); if (!S.guard) S.shield = Math.min(1, S.shield + dt / 20); S.webT = Math.max(0, S.webT - dt); S.herd = Math.min(1, S.herd + dt / 24); stampede(dt);
  S.shake = Math.max(0, S.shake - dt * 1.8); S.flash = Math.max(0, S.flash - dt * 2); S.red = Math.max(0, (S.red || 0) - dt * 2); p.inv -= dt; p.kick = Math.max(0, p.kick - dt * 8); p.rear = Math.max(0, p.rear - dt * 1.1); p.cheer -= dt; if (S.toast && (S.toast.t -= dt) <= 0) S.toast = null;
  if (S.over) { S.over -= dt; if (S.over <= 0) return beaten(); }
  if (S.win) { S.win -= dt; p.cheer = 1; if (S.win <= 0) { S.gone = true; const n = Math.min(6, S.hits), last = S.world === 'base' ? theEnd : S.world === 'core' ? X.finale : null, key = found().story || (S.easy && last); if (!key) G.run.extra = "no_secret"; if (key && last) return last(() => G.stepDone(n)); if (!can('fly')) { for (const k of SKILL.slice(0, 2)) for (const q of everyone()) if (!q.skills.includes(k.id)) q.skills.push(k.id); return learn(SKILL[2], () => G.stepDone(n)); } return G.stepDone(n); } }
  daylight(dt); const busy = S.over || S.pad || S.show; if (S.show && (S.show.t += dt) > S.show.T) { S.show = null; S.calm = 0; } S.safeT = Math.max(0, (S.safeT || 0) - dt); charging(dt);
  /* steering: up/down to go, left/right to turn (or the thumb stick) */
  let f = 0, t = 0, keys = !touch; if (!busy) { const K = G.keys; f = (K.up ? 1 : 0) - (K.down ? .6 : 0); t = (K.right ? 1 : 0) - (K.left ? 1 : 0); if (f || t) { keys = true; S.rev = f < 0; } else S.rev = false; }
  look2(dt, keys || S.auto); if (!busy) { const A = autoRide(); if (A) { f = A.f; t = A.t; } else if (S.stick && !p.leap) f = steer(dt); if (S.zipT > 0 && !S.rev) f = Math.max(f, .95); } guide(dt); const going = Math.abs(f) > .3;
  if (busy) { S.held = {}; S.keyFly = S.keyDive = false; } lookAbout(dt);
  if (p.hop) { const h = p.hop; h.t -= dt; if (p.y > -1) { const a = h.x - p.x, b = h.z - p.z, L = Math.hypot(a, b), m = Math.min(L, dt * 9); if (L > .01) { p.x += a / L * m; p.z += b / L * m; } } p.v = 0; f = 0; if (h.t <= 0) p.hop = null; }
  p.v += (f * (S.webT > 0 ? .4 : 1) * (S.easy ? 9.5 : 11.5) * (S.zipT > 0 ? 1.95 : 1) * (p.climb ? .25 : p.wet ? .7 : p.fly || !p.on ? 1.12 : 1) - p.v) * Math.min(1, dt * 5); if (!S.stick || t) { p.turn += (t - p.turn) * Math.min(1, dt * 9); if (keys || S.auto) p.yaw = wrap(p.yaw - p.turn * dt * 2.15); } if (p.leap) p.v = 0;
  p.kx = (p.kx || 0) * Math.max(0, 1 - dt * 6); p.kz = (p.kz || 0) * Math.max(0, 1 - dt * 6); p.x += (Math.sin(p.yaw) * p.v + p.kx) * dt; p.z += (Math.cos(p.yaw) * p.v + p.kz) * dt; ride(dt, f); unstick(dt, going);
  const lf = Math.floor(p.ph / PI); p.ph += p.v * dt * .95 + Math.abs(p.turn) * dt * 3; if (Math.floor(p.ph / PI) !== lf && Math.abs(p.v) > 2 && p.on) { G.fx('step'); if (!s.env.indoor) bit(p.x + rnd(-.8, .8), p.y + .2, p.z + rnd(-.8, .8), { vy: .7, life: .8, s0: .4, s1: 1.3, c: [.66, .54, .42], a: .3, add: false }); }
  holds(); S.taps = (S.taps || []).filter(q => S.t - q.t < 1.1); if (!busy && !S.win && S.taps.length && S.cool <= 0) { const q = S.taps.shift(); S.shotN = (S.shotN || 0) + 1; fire(q.x, q.y); S.cool = Math.min(S.cool, QUICK[S.gun]); }
  if (!busy && !S.win && (S.fire || G.keys.act) && S.cool <= 0) { const q = S.fire && S.fire.x !== undefined ? S.fire : null; S.shotN = (S.shotN || 0) + 1; fire(q?.x, q?.y); }
  if (S.cool < -1) { p.aim *= 1 - dt * 3; p.pitch *= 1 - dt * 3; }
  if (!S.pad && !S.show) { for (const e of S.E) if (!e.dead && dist(e, p) < 75) thinkEnemy(e, KS(dt)); }
  S.E = S.E.filter(e => !e.dead || e === S.king); for (const q of S.F) thinkFriend(q, dt);
  shots(dt); things(dt); if (s.big) city(dt); if (s.room) vault(dt); if (S.sc === s && !S.gone) X.update(dt);
  for (const b of S.fx) { b.t += dt; b.vy -= b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < .1 && b.y > -.4 && b.g) { b.y = .1; b.vy *= -.3; b.vx *= .7; b.vz *= .7; } } S.fx = S.fx.filter(b => b.t < b.life);
  { const w = G.prog.wear && G.prog.wear.trail; S.trail = S.trail || []; if (w && Math.abs(p.v) > 3 && (S.trailT = (S.trailT || 0) - dt) < 0) { S.trailT = .035; const n = S.trailN = (S.trailN || 0) + 1, q = rnd(-.8, .8); S.trail.push({ x: p.x - Math.sin(p.yaw) * 2.8 + Math.cos(p.yaw) * q, z: p.z - Math.cos(p.yaw) * 2.8 - Math.sin(p.yaw) * q, y: p.y + rnd(.4, 1.3), t: 0, n, w }); } for (const b of S.trail) b.t += dt; S.trail = S.trail.filter(b => b.t < 1); }
  for (const r of S.rings) r.r += r.v * dt; S.rings = S.rings.filter(r => r.r < r.max);
  S.crowd = S.E.filter(e => !e.dead && e.awake && dist(e, p) < 26).length; const foe = S.E.some(e => !e.dead && e.awake && dist(e, p) < 30); S.calm = foe ? 0 : (S.calm || 0) + dt; G.tune(s.arena ? 'boss' : s.room ? 'deep' : S.calm < 2.5 && S.t > 3 ? 'fight' : 'calm');
}
function shots(dt) {
  for (const s of S.shots) {
    s.t += dt; const e = s.tgt, u = GUN[s.gun];
    if (e && !e.dead && (e.k || S.obj.includes(e))) { const dx = e.x - s.x, dy = (e.aimY || e.y + e.k.h * .55) - s.y, dz = e.z - s.z, L = Math.hypot(dx, dy, dz) || 1, k = Math.min(1, dt * 7); s.vx += (dx / L * u.sp - s.vx) * k; s.vy += (dy / L * u.sp - s.vy) * k; s.vz += (dz / L * u.sp - s.vz) * k; }
    for (let i = 0; i < 2 && !s.done; i++) { s.x += s.vx * dt / 2; s.y += s.vy * dt / 2; s.z += s.vz * dt / 2;
      for (const o of S.E) if (!o.dead && Math.hypot(o.x - s.x, o.z - s.z) < o.k.r + .45 && s.y > o.y - .3 && s.y < o.y + o.k.h + .7) { s.done = true; shotLand(s, o); break; }
      if (!s.done) for (const f of S.F) if (!f.die && Math.hypot(f.x - s.x, f.z - s.z) < 1.15 && s.y < (f.y || 0) + 3.8 && s.y > (f.y || 0) - .3) { if (S.easy) { hitFriend(f); continue; } s.done = true; burst(s.x, s.y, s.z, 8, [.3, .7, 1], 5); hitFriend(f, s.gun); break; }
      if (!s.done) for (const o of S.obj) if (Math.hypot(o.x - s.x, o.z - s.z) < o.r + .6 && s.y > (o.y0 || -1) && s.y < o.h + .5) { s.done = true; shotLand(s, o); break; }
      if (!s.done && s.y < S.sc.floor(s.x, s.z, s.y) + .12) { const q = S.sc.cr(s.x, s.z), o = S.obj.find(o => o.key === q.c + "," + q.r); s.done = true; shotLand(s, o || null); } // cracked walls and fires fill a whole square
      if (!s.done) for (const q of S.sc.props) if (Math.hypot(q.x - s.x, q.z - s.z) < q.r && s.y < q.h) { s.done = true; shotLand(s, null); break; } }
    if (s.gun === 2 && !s.done) bit(s.x, s.y, s.z, { life: .4, s0: .75, s1: .1, c: [1, .4, .06], a: .7 }); if (s.gun === 1 && !s.done && Math.random() < .6) bit(s.x, s.y, s.z, { life: .35, s0: .35, s1: .05, c: [.5, .9, 1] });
    if (s.t > 2) s.done = true; }
  S.shots = S.shots.filter(s => !s.done); const p = S.P;
  const kd = KS(dt); for (const b of S.bad) { b.t += kd; b.vy -= (b.g ?? 5) * kd; b.x += b.vx * kd; b.y += b.vy * kd; b.z += b.vz * kd; if (Math.hypot(b.x - p.x, b.z - p.z) < 1.8 && Math.abs(b.y - p.y - 1.6) < 2.2) { b.done = true; if (b.web && !S.guard) { S.webT = S.easy ? 1.2 : 2.2; talk('webbed', 40); } if (!b.web || b.hurts) ouch(1, b.x, b.z); burst(b.x, b.y, b.z, 14, b.c, 6); G.fx('splat'); } else if (b.y < S.sc.floor(b.x, b.z, b.y) + .2) { b.done = true; burst(b.x, b.y + .2, b.z, 9, b.c, 5); } } S.bad = S.bad.filter(b => !b.done && b.t < 6);
}
function things(dt) {
  const p = S.P;
  for (const i of S.items) { i.t += dt; if (i.fly) { i.vy -= 16 * dt; i.x += (i.vx || 0) * dt; i.z += (i.vz || 0) * dt; i.y += i.vy * dt; let fl = S.sc.floor(i.x, i.z, i.y); if (fl > i.y + 1) { i.x -= i.vx * dt * 2; i.z -= i.vz * dt * 2; i.vx = i.vz = 0; fl = S.sc.floor(i.x, i.z, i.y); } if (fl < 90 && i.y < fl + .8) { i.y = fl + .8; i.vy *= -.45; i.vx *= .5; i.vz *= .5; if (Math.abs(i.vy) < 1) i.fly = false; } }
    const d = dist(i, p), dy = p.y + 1 - i.y, full = i.kind === 'cell' && p.fuel > .97, pull = i.kind === 'relic' || i.kind === 'egg' || full ? 0 : i.loot ? 4.2 : S.easy ? 11 : 8; if (S.show && i.loot) continue; if (i.t > .8 && d < pull && Math.abs(dy) < 6 && !S.over) { const k = Math.min(d, dt * (24 - d * 1.2)); i.x += (p.x - i.x) / (d + .01) * k; i.z += (p.z - i.z) / (d + .01) * k; i.y += clamp(dy, -1, 1) * Math.min(Math.abs(dy), dt * 14); }
    if (d < 2.5 && i.t > .4 && Math.abs(dy) < 3.6 && !S.over && !full) { i.done = true; take(i); } }
  S.items = S.items.filter(i => !i.done);
  for (const r of S.rocks) { if (r.wait > 0) { r.wait -= dt; continue; } r.vy -= 20 * dt; r.y += r.vy * dt; const fl = Math.min(30, S.sc.floor(r.x, r.z, r.y)); if (r.y < fl + r.s * .4) { r.done = true; if (r.big) { G.fx('boom'); smoke(r.x, fl + .4, r.z, 8); shake(.6, r.x, r.z); if (Math.hypot(r.x - p.x, r.z - p.z) < 2.9 && Math.abs(p.y - fl) < 3) ouch(1, r.x, r.z); } else smoke(r.x, fl + .2, r.z, 1, undefined, .7); } } S.rocks = S.rocks.filter(r => !r.done);
}
function take(i) {
  const p = S.P, P = G.prog; burst(i.x, i.y, i.z, 5, [1, .85, .4], 4, { life: .3, s0: .3 });
  X.took(i); if (i.kind === 'coin') { P.coins = (P.coins || 0) + (i.n || 1); S.pop = 1; G.fx('coin'); if (!S.saveT || S.t - S.saveT > 2) { S.saveT = S.t; G.saveProg(); } }
  else if (i.kind === 'heart') { p.hp = Math.min(p.max, p.hp + 2); G.fx('pick'); toast('❤️'); }
  else if (i.kind === 'crate') { G.fx('pick'); p.cheer = 2; const n = i.n > 1 ? i.n : 20; burst(i.x, i.y + .5, i.z, 16, [1, .8, .2], 7); for (let k = 0; k < 4; k++) G.fx('coin', k * .07); G.earn(n); toast('💰 +' + n); }
  else if (i.kind === 'cell') X.cell(i);
  else if (i.kind === 'tech') X.tech(i);
  else if (i.kind === 'egg') { const c = found(); c.eggs.push(i.id); const n = c.eggs.length; G.fx('pick'); G.fx('coin', .3); p.cheer = 3; G.earn(n === 5 ? 100 : 20); G.saveProg(); burst(i.x, i.y, i.z, 24, [1, .8, .2], 8); toast('🥚 ' + n + ' / 5'); talk(n === 5 ? 'egg_all' : n === 1 ? 'egg' : 'egg_more', 0, true); }
  else if (i.kind === 'relic') { const c = found(), sy = C.symbols.find(s => s[0] === c.code[i.id]), rl = RL()[i.id]; if (!c.relics.includes(i.id)) c.relics.push(i.id); G.saveProg(); G.fx('pick'); G.earn(15); S.fire = S.stick = S.aimS = null; G.keys = {};
    if (th()) { const n = c.relics.length; sayNow('relic_' + rl[0]); G.cardReplay = () => sayNow('relic_' + rl[0]); return G.showCard('🔎 ' + n + ' / 3', rl[1] + (n === 3 ? ' ➜ 🐾 🧠 🚪' : ''), '', '▶', () => { if (n === 3) say('clue_prints'); }); } // no code here: the new secret doors have a puzzle to solve
    sayNow('relic_' + rl[0], 'sym_' + sy[0], 'dots_' + (i.id + 1)); G.cardReplay = () => sayNow('sym_' + sy[0], 'dots_' + (i.id + 1)); G.showCard('🔎 ' + c.relics.length + ' / 3', rl[1] + ' ➜ ' + sy[1] + '\n' + '⚫'.repeat(i.id + 1), '', '▶', () => { if (c.relics.length === 3) say('door_code'); }); }
}
/* the dinosaurs you set free come running through, and flatten everything in the way */
function callHerd() { if (!G.prog.herd || S.herd < 1 || S.over || S.sc.room) return; S.herd = 0; const p = S.P, vw = p.view ?? p.yaw, fx = Math.sin(vw), fz = Math.cos(vw); G.fx('mega'); G.fx('friend', .2); shake(.8); p.cheer = 2; for (let i = 0; i < 7; i++) { const s = (i - 3) * 2.3, b = 9 + Math.abs(i - 3) * 1.6; S.stam.push({ x: p.x - fx * b + fz * s, z: p.z - fz * b - fx * s, yaw: vw, ph: i * 1.7, t: 0, hit: new Set() }); } }
function stampede(dt) { for (const q of S.stam) { q.t += dt; q.ph += dt * 17; q.x += Math.sin(q.yaw) * 21 * dt; q.z += Math.cos(q.yaw) * 21 * dt; if (Math.random() < .3) smoke(q.x, .3, q.z, 1); if (Math.floor(q.t * 5) !== q.st) { q.st = Math.floor(q.t * 5); if (Math.random() < .4) G.fx('thud'); }
    for (const e of S.E) if (!e.dead && !q.hit.has(e) && e.y < 7.5 && dist(e, q) < e.k.r + 1.6) { q.hit.add(e); if (e.boss) hurtKing(e, .7); else hurt(e, -1, 3); } } S.stam = S.stam.filter(q => q.t < 2.8);
  const p = S.P; for (const w of S.waves) { w.r += w.v * KS(dt); if (w.r > 0 && Math.abs(dist(w, p) - w.r) < 1 && p.y < 1.3) ouch(1, w.x, w.z); } S.waves = S.waves.filter(w => w.r < 34); }
/* the space base's traps: lava, and laser fences that switch on and off */
function spaceTraps(dt) { const s = S.sc, p = S.P, q = s.cr(p.x, p.z), hot = s.ch(q.c, q.r) === 'l';
  if (p.on && !hot && !s.solid(p.x, p.z)) p.safe = { x: p.x, z: p.z };
  if (hot && p.y < .15 && !S.over) { G.fx('lava'); burst(p.x, .3, p.z, 26, th() ? th().goo : [1, .5, .08], 9, { s0: .8 }); smoke(p.x, .6, p.z, 6, [.25, .2, .18]); ouch(1); talk('lava_ouch', 20, true); const a = p.safe || s.marks.S[0]; p.y = .2; p.vy = 17; p.on = false; G.fx('boing'); p.hop = { x: a.x, z: a.z, t: Math.min(1.6, dist(a, p) / 9 + .5) }; }
  if (S.t > 10 && !hot && s.lava.some(l => dist(l, p) < 8.5)) talk('lava', 150);
  for (const L of s.lasers) { const c = (S.t + L.t) % 4.6, was = L.on; L.on = c > (S.easy ? 3 : 2.3); L.pre = c > (S.easy ? 2.3 : 1.6); if (!near(L, 40)) continue; if (L.on && !was && near(L, 18)) G.fx('beep'); if (dist(L, p) < 14) talk('laser', 90); if (L.on && Math.abs(p.z - L.z) < 1.2 && Math.abs(p.x - L.x) < 4.4 && p.y < 3) { ouch(1, p.x, L.z + (p.z > L.z ? -1 : 1)); burst(p.x, p.y + 1.5, L.z, 8, [1, .2, .1], 6); } } }
/* the end of the story: the key goes in, ORBIT goes to sleep */
function theEnd(done) { const L = [['🔑 ➜ 🔴', '🛰️ 💤'], ['🦖 😡 ➜ 😊', '💙💙💙'], ['🌍 🌱', '🦕 🦖 👦👧'], ['🏆', '🦖 🚀 ⭐'], ['📡 ❓', '🏚️\n⬇️ 🕳️ 👀']]; G.run.told = true; for (const q of G.coop ? Object.values(G.coop) : [G.prog]) q.saved = true; G.saveProg();
  const page = i => { if (!G.run) return; if (i === L.length) return done(); if (!i) G.fx('door'); if (i === 1) G.fx('friend'); if (i > 1) G.jingle(); sayNow('end_' + (i + 1)); G.cardReplay = () => sayNow('end_' + (i + 1)); G.showCard(L[i][0], L[i][1], '', '▶', () => page(i + 1)); }; page(0); }
/* ---------- the city's traps, clues, gate and secret door ---------- */
function city(dt) {
  const s = S.sc, p = S.P, c = found();
  if (S.gateOpen) { S.gateY = Math.min(10, S.gateY + dt * 4); if (p.z < s.gate.z + 1) { S.gone = true; X.won(S.hits); S.fire = S.stick = S.aimS = null; G.saveProg(); return G.stepDone(Math.min(6, S.hits)); } }
  for (const v of s.vents) { const q = (S.t + v.t) % 5; v.on = q > 2.6; v.pre = q > 1.8; if (v.on && near(v, 50)) { for (let i = 0; i < 2; i++) if (Math.random() < .7) bit(v.x + rnd(-.8, .8), .2, v.z + rnd(-.8, .8), { vy: rnd(5, 9), life: .55, s0: 1, s1: s.th ? 1.8 : .3, c: s.th ? [.75, .8, .8] : [1, .45, .1], a: s.th ? .4 : .7 }); if (dist(v, p) < 2.2 && p.y < 3) ouch(1, v.x, v.z); } if (v.pre && dist(v, p) < 12) talk('vent', 40); }
  X.rocks(s.fallZones);
  for (const o of S.obj) { o.hit = Math.max(0, (o.hit || 0) - dt * 4); if (o.id === 'keg' || o.sec) continue; const d = dist(o, p); if (o.id === 'fire') { const k = o.hp / o.max; for (let i = 0; i < 2; i++) if (near(o, 55) && Math.random() < .8) bit(o.x + rnd(-4, 4), .2, o.z + rnd(-1.4, 1.4), { vy: rnd(3, 7) * k, life: .7, s0: 1.5 * k + .3, s1: .3, c: s.th ? th().fire : s.jungle ? [.35, 1, .12] : [1, rnd(.3, .6), .08], a: .7, add: s.th !== 'sewer' }); } if (d < (o.id === 'crane' ? 13 : 14) && p.y < 3 && !(o.id !== 'crane' && c.relics.includes(o.id === 'wall' ? 0 : 1)) && clear2(p, o)) talk('clue_' + o.id, 45); }
  /* climbing, swimming, doors */
  if (S.t > 14) { if (can('climb') && p.y < 2 && s.climbs.some(k => dist(k, p) < 11)) talk('clue_climb', 150); if (can('dive') && p.x > s.lake.x0 - 6 && p.x < s.lake.x1 + 6 && p.z > s.lake.z0 - 6 && p.z < s.lake.z1 + 6) talk('clue_water', 150); if (S.doors.some(d => !d.open && dist(d, p) < 9)) talk('clue_door', 150); }
  S.hand = null; for (const d of S.doors) { if (d.open) { d.up = Math.min(6, d.up + dt * 4); const t0 = d.oT || 0; d.oT = t0 + dt; if (d.kind === 'loot' && t0 < 1.15 && d.oT >= 1.15) spill(d); } else if (dist(d, p) < 6.5 && p.y < 3) S.hand = d; } if (dist(s.door, p) < 6 && c.relics.length === 3 && !c.door && !S.pad && S.shut) S.hand = s.door;
  skills(); tutor(dt); traps(dt); if (s.space || s.th) spaceTraps(dt);
  if (c.relics.length >= 1 && !c.door && s.prints.some(q => dist(q, p) < 5)) talk('clue_prints', 60);
  const d = dist(s.door, p); if (d > 9) S.shut = false;
  if (d < 5.2 && p.y < 3 && !S.over) { if (c.door) { S.doorY = Math.min(6, S.doorY + dt * 3); if (d < 3.6 && S.doorY >= 5 && !S.shut) enterVault(); } else if (c.relics.length < 3) talk('door_locked', 25); else if (!S.pad && !S.shut) { S.pad = X.brain(s.th || 'code'); S.fire = S.stick = S.aimS = null; p.v = 0; sayNow(S.pad.say || 'door_code'); } }
  if (S.pad) { S.pad.t += dt; S.pad.bad = Math.max(0, S.pad.bad - dt); if (S.pad.tick) S.pad.tick(dt); if (S.pad.ok && (S.pad.ok -= dt) <= 0 && S.pad.lock) { const q = S.pad.lock; q.solved = true; S.pad = null; S.hand = q; useHand(); } else if (S.pad.ok && S.pad.ok <= 0) { S.pad = null; c.door = true; G.saveProg(); G.fx('door'); shake(.5); p.cheer = 2; } }
}
/* the jungle's traps: pits hidden under leaves (a bouncy mushroom throws you back out) and sticky webs on the ground */
function traps(dt) { const s = S.sc, p = S.P;
  for (const q of s.pits) { const d = dist(q, p); q.sq = Math.max(0, (q.sq || 0) - dt * 2);
    if (!q.open) { if (d < q.r * .72 && p.y < .6 && p.on) { q.open = true; p.on = false; G.fx('smash'); G.fx('thud'); shake(.4); burst(q.x, .4, q.z, 30, [.4, .65, .15], 7, { add: false, life: 1 }); smoke(q.x, .3, q.z, 8); talk('pit', 0, true); } else if (d < 13 && S.t > 10) talk('pit_look', 120); continue; }
    if (d < q.r && p.y < -1.3) { const m = q.r - 1.6; if (d > m) { p.x = q.x + (p.x - q.x) / d * m; p.z = q.z + (p.z - q.z) / d * m; }
      if (p.y < -4.6 && p.vy <= 0) { if (!q.hurt) { q.hurt = true; ouch(1); } q.sq = 1; p.y = -4.6; p.vy = 20; p.on = false; G.fx('boing'); burst(p.x, -4, p.z, 16, [1, .5, .4], 6); const go = k => ({ x: q.x + Math.sin(p.yaw) * k * (q.r + 1.9), z: q.z + Math.cos(p.yaw) * k * (q.r + 1.9), t: 1.5 }), a = go(1); p.hop = s.floor(a.x, a.z, 1) === 0 && clear(q, a) ? a : go(-1); } }
    for (const e of S.E) if (!e.dead && !e.boss && !e.hang && !e.k.flies && dist(e, q) < q.r * .7) { const a = Math.atan2(p.x - q.x, p.z - q.z); G.fx('friend'); smoke(e.x, 0, e.z, 8); e.x = q.x + Math.sin(a) * (q.r + 1); e.z = q.z + Math.cos(a) * (q.r + 1); kill(e, 0); toast('🕳️ 😆'); } // baddies can fall in too
    for (const f of S.F) { const k = dist(f, q); if (k < q.r + .6 && k > .01) { f.x = q.x + (f.x - q.x) / k * (q.r + .6); f.z = q.z + (f.z - q.z) / k * (q.r + .6); } } }
  for (const w of s.webs) if (dist(w, p) < w.r && p.y < 1 && !S.guard) { S.webT = Math.max(S.webT, .2); talk('webbed', 60); } }
/* the bubble shield: nothing can touch Blaze for a few seconds */
function shieldUp() { if (!G.prog.shield || S.shield < 1 || S.guard || S.over) return; S.guard = 6; S.shield = 0; S.webT = 0; G.fx('pick'); G.fx('ice', .2); S.rings.push({ x: S.P.x, z: S.P.z, y: S.P.y + 1, r: 1, v: 12, max: 7, c: [.4, .9, 1] }); }
/* the hand button: open a door and see what was behind it */
/* what is behind a door gets a little moment of its own: the camera looks in, and nobody can grab or bite anything until it is over */
function spill(d) { const x = d.cx - d.nx * 2.4, z = d.cz - d.nz * 2.4, put = (kind, n) => { const a = Math.atan2(d.nx, d.nz) + rnd(-.9, .9), v = rnd(1.5, 4.6); S.items.push({ kind, n, x, z, y: 1.6, vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: rnd(7, 10), t: 0, fly: true, loot: true }); }; for (let i = 0; i < 9; i++) put('coin', 3); put('crate', 30); put('heart', 1); G.fx('pick'); for (let i = 0; i < 6; i++) G.fx('coin', i * .08); burst(x, 1.8, z, 34, [1, .82, .25], 9, { s0: .7, life: 1 }); }
function useHand() { const d = S.hand; if (!d || S.over || S.show) return; if (d === S.sc.door) { S.shut = false; return; }
  if (d.kind === 'loot' && !d.solved) { S.shut = true; S.hand = null; S.pad = X.lock(d); letGo(); S.P.v = 0; G.fx('clink'); return sayNow(S.pad.say); } /* treasure is won by thinking */ S.hand = null; S.fire = S.stick = S.aimS = null; G.keys = {}; S.P.v = 0; S.show = { d, t: 0, T: d.kind === 'loot' ? 3.4 : d.kind === 'friend' ? 2.4 : 1.8 }; d.open = true; S.sc.block.delete(d.key); S.path = null; G.fx('door'); shake(.3); smoke(d.x, 1, d.z, 10);
  if (d.kind === 'friend') { const f = S.F.find(f => f.lost); if (f) { f.lost = false; f.love = 0; f.go = { x: d.x + d.nx * 5, z: d.z + d.nz * 5 }; f.wait = 0; } G.earn(20); toast('💙 +20 🪙'); G.fx('friend', .3); talk('door_friend', 0, true); }
  else if (d.kind === 'trap') { for (let i = 0; i < (S.easy ? 1 : 3); i++) { const e = spawn(th() ? th().mob : S.sc.space ? 'bot' : S.sc.jungle ? 'spider' : 'slime', d.cx + (i - 1) * 1.6, d.cz + rnd(-2, 2)); e.awake = true; e.mini = true; } drop('crate', d.cx - d.nx * 2, d.cz); G.fx('splat'); talk('door_trap', 0, true); }
  else talk('door_loot', 0, true); }
/* the first ride: one thing at a time, with a picture of what to press. Each lesson ends when the child does it (or moves on by themselves) */
const LESSON = [['tut_move', () => S.moved > 9], ['tut_shoot', () => S.shotN > 2, () => S.sight], ['tut_look', () => S.looked > .5, () => !S.easy], ['tut_fly', () => S.flew > .7, () => can('fly')], ['tut_run', () => S.zipN > 0, () => S.moved > 40], ['tut_spin', () => S.spinN > 0, () => (S.dz || []).some(z => z.near)]];
function tutor(dt) { const T = G.prog.tut = G.prog.tut || [], p = S.P; S.moved = (S.moved || 0) + Math.abs(p.v) * dt; S.looked = (S.looked || 0) + Math.abs(p.look - (S.lk0 || 0)) * (S.held.look || S.keyLook || (!touch && S.mouse) ? 1 : 0); S.lk0 = p.look; if (S.t < 6 || S.over) return;
  S.les = null; if (p.wet || p.climb) return; const i = LESSON.findIndex((l, i) => !T.includes(i) && (!l[2] || l[2]())); if (i < 0) return; const l = LESSON[i]; if (l[1]()) { T.push(i); S.lesT = 0; G.fx('pick'); G.saveProg(); S.lesWait = 3; return; } if ((S.lesWait = (S.lesWait || 0) - dt) > 0) return; S.les = l[0]; if (l[0] !== 'tut_run') talk(l[0] === 'tut_shoot' && touch && !S.easy && tapAim() ? 'tut_tap' : l[0], 60); S.lesT = (S.lesT || 0) + dt; if (S.lesT > 30) { T.push(i); S.lesT = 0; } }
const clear2 = (p, o) => { const L = dist(p, o), k = Math.max(0, L - 5.5) / L; return clear(p, { x: p.x + (o.x - p.x) * k, z: p.z + (o.z - p.z) * k }); };
function padTap(q) { const P = S.pad, c = found(); if (P.ok || P.bad > .3) return; if (Math.hypot(q.x - (W / 2 + 290), q.y - 96) < 44) { S.pad = null; S.shut = true; return; } P.tap(q); }
/* ---------- the secret room ---------- */
const KEEP = ['sec', 'cells', 'sc', 'doors', 'E', 'F', 'items', 'obj', 'gateY', 'gateOpen', 'doorY', 'flags', 'wreck'];
function enterVault() { const lab = S.sc.jungle, keep = {}, blk = new Set(S.sc.block); KEEP.forEach(k => keep[k] = S[k]); S.fx = []; load(th() ? th().room : S.sc.space ? 'hub' : lab ? 'lab' : 'vault'); S.gateOpen = keep.gateOpen; S.flags = null; S.back = { keep, blk }; S.fire = S.stick = S.aimS = null; G.fx('door');
  if (!found().story) { const k = th() ? th().guard : S.sc.space ? 'bot' : 'spider'; if (k) for (const x of [-9, 9]) { const e = spawn(k, x, -3); e.mini = true; } if (k && !S.easy) spawn(k, 9, 4).mini = true; } sayNow('vault_go'); }
function vault(dt) {
  const s = S.sc, p = S.P, x = s.marks.X[0], c = found(); if (Math.random() < dt * 3) G.fx('beep');
  if (!c.story && !S.told && Math.hypot(p.x - s.term.x, p.z - s.term.z) < 5.4) { S.told = true; S.fire = S.stick = S.aimS = null; G.keys = {}; p.v = 0; const T = th(), PW = T ? T.power : s.space ? 'herd' : s.jungle ? 'shield' : 'roar', pics = T ? T.pics : s.space ? ['🔑 ½ + ½ ➜ 🔑', '👩‍🔬 💙 🦖', '🤖🦖 ➜ 🔴'] : s.jungle ? ['🛰️ ➜ 📡🦖 ➜ 😡', '🔌 ➜ 💥\n🔑 ½ 😀', '🔑 ½ ➜ 🛰️\n🚀 🤠'] : ['👩‍🔬 💻 ➜ 🦖🦕', '💻 ➜ 🛰️🛰️🛰️ ➜ 🌍💥', '🛰️ ➜ 🦖😡\n🔌 ➜ 🌴🧪'];
    const page = i => { if (i === 3) { c.story = true; for (const q of Object.values(G.coop || {})) if (q !== G.prog) { q[S.world] = { ...(q[S.world] || {}), relics: [...c.relics], code: c.code, door: true, story: true }; q[PW] = true; } // playing together: you both found it
  G.prog[PW] = true; if (T) S.pw[PW] = 1; else S[PW] = 1; S.pow = PW; G.saveProg(); G.earn(50); p.cheer = 3; G.fx('mega'); toast(T ? T.shout : s.space ? '🦕 STAMPEDE!' : s.jungle ? '🛡️ BUBBLE SHIELD!' : '📢 MEGA ROAR!'); sayNow('power', 'vault_exit'); return; } G.fx('beep'); sayNow('story_' + (i + 1)); G.cardReplay = () => sayNow('story_' + (i + 1)); G.showCard(T && T.who ? T.who[i] : '👩‍🔬 Doctor Priya Pixel', pics[i], '', '▶', () => page(i + 1)); }; page(0); }
  if (p.z > x.z - 1.5) { const b = S.back; load(s.name); S.sc = b.keep.sc; KEEP.forEach(k => S[k] = b.keep[k]); S.sc.block = b.blk; S.back = null; p.x = S.sc.door.x + 5; p.z = S.sc.door.z; p.yaw = PI / 2; S.cam = null; S.path = null; S.shut = true; G.fx('door'); }
}

/* ---------- drawing ---------- */
const at = (x, y, z, a) => chain(tr(x, y, z), ry(a)), BADRIM = [.35, .06, .02], HOTRIM = [1, .2, .06], GOOD = [.1, .4, .85];
let wallMesh, doorMesh, gateMesh, gateMesh2, gateMesh3, shutMesh, packMesh, J, Q;
function extras() { if (wallMesh) return; const { mesh, glow } = R;
  wallMesh = mesh(g => { g.box('brick', 0, 0, 0, 9, 7, 2.2, [.72, .5, .4], 4); for (const z of [-1.14, 1.14]) { let x = -2, y = .3; for (let i = 0; i < 9; i++) { const nx = x + rnd(-.3, 1), ny = y + rnd(.4, 1), w = .1; g.quad('plain', [x - w, y, z], [x + w, y, z], [nx + w, ny, z], [nx - w, ny, z], glow([1, .5, .12]), 1, 1, [0, 0, Math.sign(z)]); if (i % 3 === 1) g.quad('plain', [x, y - w, z], [x, y + w, z], [x - 1.8, y + 1, z], [x - 1.8, y + .85, z], glow([1, .42, .1]), 1, 1, [0, 0, Math.sign(z)]); x = nx; y = ny; } } });
  doorMesh = mesh(g => { g.box('metal', 0, 0, 0, .5, 5, 4.6, [.35, .5, .6], 2.5); [[1.2, .8], [0, 2], [-1.2, 3.2]].forEach(([z]) => g.box('plain', .28, 2.6, z, .06, .75, .75, glow([.2, .85, 1]), 1)); });
  shutMesh = mesh(g => { g.box('metal', 0, 0, 0, 9, 6, .5, [.75, .5, .25], 2.5); g.box('metal', 0, 0, .3, 4.4, 4.8, .3, [.3, .5, .62], 2); for (const y of [.8, 2.2, 3.6]) g.box('metal', 0, y, .5, 4.2, .18, .12, [.2, .3, .4], 1); g.box('plain', 0, 5.05, .32, 4.4, .3, .1, glow([1, .8, .2]), 1); g.ball('plain', 1.5, 2.6, .6, .32, .32, .2, glow([.3, 1, .4]), 10, 6); });
  packMesh = mesh(g => { for (const s of [-1, 1]) { const x = s * .98; g.loft('metal', [[x, 1.35, -1.36, .1], [x, 1.35, -1.36, .21], [x, 1.35, -1.32, .25], [x, 1.35, -1.12, .17], [x, 1.35, -1.06, .2], [x, 1.35, -.9, .225], [x, 1.35, -.3, .225], [x, 1.35, -.05, .19], [x, 1.35, .12, .11], [x, 1.35, .2, .005]], 22, u => u < .3 ? [.45, .47, .52] : u > .8 ? [1, .78, .2] : [.9, .22, .1], 1); g.ball('plain', x, 1.35, -1.33, .16, .16, .04, glow([1, .5, .1]), 16, 7); for (const z of [-.85, -.35]) g.loft('metal', [[x, 1.35, z, .2], [x, 1.35, z + .01, .24], [x, 1.35, z + .05, .24], [x, 1.35, z + .06, .2]], 22, [1, .78, .2], 1);
    g.loft('metal', [[s * 1.12, 1.36, -.62, .015, .38], [s * 1.5, 1.4, -.82, .03, .28], [s * 1.95, 1.47, -1.05, .025, .17], [s * 2.1, 1.5, -1.13, .004, .06]].map(r => [r[0], r[1], r[2], r[4], r[3]]), 16, u => u > .75 ? [.9, .22, .1] : [1, .8, .25], 1); g.tube('metal', [[s * .6, 1.35, -.55, .06], [s * .95, 1.35, -.55, .06]], 10, [.3, .3, .33]); } });
  J = { web: R.webMesh(4.6, .07), floor: R.webMesh(3.1, .06), thread: mesh(g => g.tube('plain', [[0, 0, 0, .035], [0, 1, 0, .035]], 4, glow([.75, .8, .85]))), bubble: mesh(g => g.ball('plain', 0, 0, 0, 1, 1, 1, [.5, .9, 1], 20, 14)),
    cocoon: mesh(g => { g.ball('plain', 0, 0, 0, .95, 1.6, .95, (u, a) => Math.sin(a * 3 + u * 26) > .1 ? [1, 1, .96] : [.74, .75, .72], 12, 12); g.ball('plain', 0, .1, .75, .35, .4, .35, glow([1, .75, .25]), 9, 6); }),
    leaves: mesh(g => { for (let i = 0; i < 70; i++) { const a = rnd(0, 6.28), d = Math.sqrt(Math.random()) * 3.1, x = Math.sin(a) * d, z = Math.cos(a) * d, b = rnd(0, 6.28), s = rnd(.4, .8), y = .06 + rnd(0, .16), c = pick([[.45, .6, .15], [.6, .5, .15], [.3, .48, .12], [.7, .42, .12]]); g.quad('grass', [x + Math.sin(b) * s, y, z + Math.cos(b) * s], [x + Math.cos(b) * s * .5, y + .05, z - Math.sin(b) * s * .5], [x - Math.sin(b) * s, y + .02, z - Math.cos(b) * s], [x - Math.cos(b) * s * .5, y + .08, z + Math.sin(b) * s * .5], c, .4, .4, [0, 1, 0]); } for (const a of [.5, 2.1]) g.at(chain(tr(0, .22, 0), ry(a), rx(PI / 2)), g => g.tube('rubble', [[0, -2.9, 0, .1], [0, 2.9, 0, .08]], 5, [.5, .35, .2])); }),
    under: mesh(g => g.at(tr(0, .03, 0), g => g.loft('plain', [[0, 0, 0, .01], [0, .001, 0, 3.25]], 20, [.42, .4, .16], 1))),
    shroom: mesh(g => { g.tube('plain', [[0, 0, 0, .7], [0, .8, 0, .55]], 9, [.9, .86, .75]); g.loft('plain', [[0, .6, 0, 2], [0, .95, 0, 1.9], [0, 1.4, 0, 1.2], [0, 1.6, 0, .01]], 14, [1, .22, .16], 1); for (let i = 0; i < 7; i++) g.ball('plain', Math.sin(i * .9) * 1.2, 1.28, Math.cos(i * .9) * 1.2, .26, .14, .26, [1, .97, .9], 7, 5); }) };
  Q = { beam: mesh(g => g.tube('plain', [[0, 0, 0, 1], [0, 0, 1, 1]], 7, glow([1, .12, .06]))), core: mesh(g => g.tube('plain', [[0, 0, 0, .4], [0, 0, 1, .4]], 6, glow([1, .8, .7]))),
    ice: mesh(g => { for (let i = 0; i < 26; i++) { const x = rnd(-4.2, 4.2), z = rnd(-.7, .7), h = rnd(3, 7) * (1 - Math.abs(x) * .06); g.at(chain(tr(x, 0, z), rz(rnd(-.18, .18))), g => g.loft('plain', [[0, 0, 0, rnd(.6, 1)], [0, h * .75, 0, rnd(.4, .7)], [0, h, 0, .02]], 6, u => R.mix([.5, .78, 1], [.92, .98, 1], u), 1)); } }),
    pod: mesh(g => { g.ball('metal', 0, 0, 0, .95, 1.05, .95, (u, a) => Math.abs(u - .5) < .12 ? glow([.3, .85, 1]) : [.9, .92, .95], 14, 12); g.tube('metal', [[0, .9, 0, .3], [0, 1.4, 0, .2]], 8, [.4, .44, .5]); }) };
  gateMesh3 = mesh(g => { for (const s of [-1, 1]) { g.box('metal', s * 4.5, 0, 0, 9, 9.6, .8, [.55, .6, .7], 3); for (let i = 0; i < 4; i++) g.box('metal', s * (1.4 + i * 2.1), 0, .5, .3, 9.6, .3, [.3, .34, .42], 2); for (const y of [1.5, 8.2]) g.box('plain', s * 4.5, y, .45, 8.6, .22, .1, glow([1, .5, .1]), 1); } g.ball('metal', 0, 5, .5, 2.2, 2.2, .6, [.25, .28, .34], 18, 8); g.ball('plain', 0, 5, .95, 1.4, 1.4, .4, glow([.8, .06, .03]), 16, 8); g.ball('plain', 0, 5, 1.25, .5, .7, .2, glow([1, .8, .3]), 10, 6); });
  gateMesh2 = mesh(g => { for (const s of [-1, 1]) { g.box('rubble', s * 4.5, 0, 0, 9, 9.6, .8, [.5, .53, .42], 3); for (let i = 0; i < 4; i++) g.tube('rubble', [[s * (1.2 + i * 2.2), 0, .5, .28], [s * (1.4 + i * 2.1), 9.6, .5, .2]], 6, [.4, .3, .18]); } g.ball('plain', 0, 5, .8, 1.1, 1.3, .4, glow([.5, .12, .75]), 14, 6); for (const s of [-1, 1]) { g.ball('plain', s * .4, 5.3, 1.15, .2, .28, .12, glow([1, .2, .1]), 8, 5); for (let i = 0; i < 4; i++) g.tube('plain', [[s * .9, 5.4 - i * .3, .8, .1], [s * 2.1, 6.6 - i * .9, .9, .09], [s * 2.7, 5.4 - i * 1, .9, .05]], 5, glow([.5, .12, .75])); } });
  gateMesh = mesh(g => { for (const s of [-1, 1]) { g.box('metal', s * 4.5, 0, 0, 9, 9.6, .8, [.45, .42, .38], 3); for (let i = 0; i < 4; i++) g.box('metal', s * (1.4 + i * 2.1), 0, .5, .3, 9.6, .3, [.7, .55, .2], 2); } g.at(tr(0, 5, .8), g => { g.ball('plain', 0, 0, 0, 1.5, 1.5, .25, glow([.2, .8, .15]), 14, 6); for (const s of [-1, 1]) g.ball('plain', s * .5, .3, .2, .25, .35, .12, [.02, .05, .02], 8, 5); }); }); }
function draw() {
  if (!S) return; if (S.btns !== !!(touch && !S.easy && tapAim())) setButtons(); extras(); const p = S.P, s = S.sc, fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
  /* the camera follows behind like a camera on a spring. Walls never push it about: it moves in a little, and any wall in the way turns see-through (R.cut) */
  const far = S.cam && Math.hypot(p.x - S.cam.x, p.z - S.cam.z) > 7, c = !S.cam || far ? (S.cam = { yaw: far ? S.cam.yaw : p.yaw, d: 9.6, x: p.x, y: p.y, z: p.z, k: p.look, t: S.t }) : S.cam, dc = clamp(S.t - c.t, 0, .1), ez = r => 1 - Math.exp(-r * dc); c.t = S.t;
  c.yaw += wrap((p.view ?? p.yaw) - c.yaw) * ez(24); c.x += (p.x - c.x) * ez(18); c.z += (p.z - c.z) * ez(18); c.y += (p.y - c.y) * ez(p.leap ? 6 : p.climb || p.wet ? 7 : 11); c.fov = (c.fov ?? 1.08) + ((S.zipT > 0 ? 1.27 : 1.08) - (c.fov ?? 1.08)) * ez(6); c.k += (p.look - c.k) * ez(16); const cx = Math.sin(c.yaw), cz = Math.cos(c.yaw);
  const under = s.lake && p.y < -3.2 && s.ch(s.cr(p.x, p.z).c, s.cr(p.x, p.z).r) === 'w', full = under ? 7 : S.rev && p.v < -1 ? 13.5 : p.leap ? 12.5 : 9.6, v = c.k - .23 - Math.max(0, c.d - 9.6) * .012, cv = Math.cos(v), sv = Math.sin(v), oy = c.y + (under ? 3.2 : 3.9), low = Math.max(-9, s.floor(p.x, p.z, p.y)) + .7, hy = d => Math.max(oy - sv * d, low); let D = full;
  for (let d = 2; d < full + .6; d += .5) { const y = hy(d); if (s.floor(c.x - cx * cv * d, c.z - cz * cv * d, y) > y - .4) { D = under ? 6 : full > 9.6 ? 9.6 : 8; break; } }
  c.d += (D - c.d) * ez(2.5); const nr = Math.max(0, 9.6 - c.d), q = S.shake * .35, j = () => rnd(-q, q), eye = [c.x - cx * cv * c.d + j(), hy(c.d) + nr * (under ? 0 : .35) + j(), c.z - cz * cv * c.d + j()]; if (under) eye[1] = Math.min(eye[1], -1.2);
  R.hero = [c.x, c.y + 2.1, c.z]; c.in = (c.in || 0) + ((s.floor(eye[0], eye[2], eye[1]) > eye[1] + .05 ? 1 : 0) - (c.in || 0)) * ez(7); R.inside = c.in;
  const aim = [eye[0] + cx * cv * 9, eye[1] + sv * 9 - nr * .3 * (under ? 0 : 1), eye[2] + cz * cv * 9]; let peek = 0;
  if (S.show) { const w = S.show, d = w.d, sm = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }, k = peek = sm(w.t / .5) * sm((w.T - w.t) / .5), E = [d.x + d.nx * 4.6 + d.nz * 1.2, 4.7 - w.t * .25, d.z + d.nz * 4.6 - d.nx * 1.2], T = [d.cx - d.nx * .8, 1.5, d.cz - d.nz * .8]; for (let i = 0; i < 3; i++) { eye[i] += (E[i] - eye[i]) * k; aim[i] += (T[i] - aim[i]) * k; } if (k > .05) { R.hero = [d.cx, 2, d.cz]; R.inside = 0; } }
  const sea = s.lake && eye[1] < -.7, look = sea ? { ...SEA, ...(S.night > .5 ? NSEA : null) } : s.dark || s.cycle === undefined ? s.env : G.skyAt(s.env, S.clock); R.begin(eye, aim, c.fov, look); lamp(p); s.draw(); S.sea = sea;
  if (s.water && near({ x: (s.lake.x0 + s.lake.x1) / 2, z: (s.lake.z0 + s.lake.z1) / 2 }, 110)) R.draw(s.water, tr(0, Math.sin(S.t * 1.3) * .05, 0), { a: sea ? .35 : .6, noShadow: true, tint: [.3, .75, .85], rim: [.35, .4, .4] });
  const floorAt = (o, y = o.y) => { R.plane = Math.min(60, s.floor(o.x, o.z, (y || 0) + .3)); return R.plane; };
  const cull = o => { const dx = o.x - eye[0], dz = o.z - eye[2], d = Math.hypot(dx, dz); return d > 95 || (d > 9 && dx * R.cam.f[0] + dz * R.cam.f[2] < -4); };
  const blink = peek > .35 || (p.inv > .05 && !S.over && Math.floor(S.t * 14) % 2);
  floorAt(p); if (!blink) { const hm = chain(at(p.x, p.y, p.z, p.yaw), tr(0, p.climb ? 1.2 : 0, 0), rx(-p.tilt)); if (!S.over && can('fly')) { R.draw(packMesh, chain(hm, sc(1.25)), {}); if (p.fly) for (const q of [-1, 1]) for (let i = 0; i < 3; i++) { const w = R.M.pt(hm, q * 1.19, 1.6 - i * .35, -1.7 - i * .45); R.puff(w[0], w[1], w[2], .75 - i * .16 + rnd(0, .15), i ? [1, .45, .08] : [1, .9, .5], .9, true); } if (p.fly) R.light(p.x, p.y + .5, p.z, [2, .9, .3], 8); } }
  if (!blink) MODELS.hero.draw(chain(at(p.x, p.y, p.z, p.yaw), tr(0, p.climb ? 1.2 : 0, 0), rx(-p.tilt), rz(S.over ? Math.min(1.3, (3 - S.over) * 1.6) : 0)), { ph: p.ph, sp: Math.min(1, Math.abs(p.v) / 9 + Math.abs(p.turn) * .3), t: S.t, turn: -p.turn, aim: p.aim, pitch: p.pitch - p.tilt, skin: X.skin(G.prog, S.t, S.novaT), galaxy: G.prog.base && (G.prog.base.eggs || []).length >= 5, gold: G.prog.city && (G.prog.city.eggs || []).length >= 5, rainbow: G.prog.jungle && (G.prog.jungle.eggs || []).length >= 5, gear: G.prog, dash: S.zipT > 0, gun: S.gun, kick: p.kick, rear: p.rear, hero: G.player, buddy: S.buddy, cheer: p.cheer });
  R.cut = 2;
  for (const e of S.E) { if (e.dead || cull(e)) continue; floorAt(e); const L = e.lunge || 0, m = at(e.x + Math.sin(e.yaw) * L * 1.1, e.y, e.z + Math.cos(e.yaw) * L * 1.1, e.yaw), o = { glow: e.hit > 0 ? [e.hit * .5, e.hit * .45, e.hit * .4] : null, rim: e.slow > 0 ? [.3, .7, 1] : e.awake ? HOTRIM : BADRIM, tint: e.slow > 0 || e.freeze > 0 ? [.65, .95, 1.4] : null }; X.look(e, o); if (e.k.own) { X.drawBoss(e, m, o); continue; }
    if (e.hang || (e.type === 'queen' && e.phase === 0)) { const y = e.y + (e.boss ? 4 : .9); R.draw(J.thread, chain(tr(e.x, y, e.z), sc(e.boss ? 4 : 1, 26 - y, e.boss ? 4 : 1)), { noShadow: true }); }
    if (e.type === 'mech') { const col = BC(e.phase), hot = [null, [1.9, .75, .5], [.95, 1.5, 2]][e.phase]; MODELS.mech.draw(m, { ph: e.ph, sp: Math.min(1, e.sp), t: e.t, jaw: e.jaw, turn: e.turn, rear: e.rear || 0 }, { tint: hot, glow: e.shield > 0 ? [.4, .4, .4] : o.glow, rim: col.map(v => v * .6) }); R.light(e.x, 8, e.z, col.map(v => v * 1.5), 15); R.flat(0, e.x, e.z, 6, [0, 0, 0], .35);
      if (e.phase === 1) for (let i = 0; i < 3; i++) R.puff(e.x + Math.sin(S.t * 5 + i * 2) * 2, 5 + Math.sin(S.t * 7 + i) * 2, e.z + Math.cos(S.t * 4 + i * 2) * 2, 1.6, [1, .45, .1], .45, true); if (e.phase === 2) for (let i = 0; i < 4; i++) R.draw(ICE(), chain(m, ry(i * 1.57 + .6), tr(0, 3.4, 1.6), rx(.9), sc(1.5)), { rim: [.3, .5, .7] });
      if (e.st === 'aim') for (let i = 1; i < 12; i++) R.flat(3, e.x + Math.sin(e.yaw) * (2 + i * 3), e.z + Math.cos(e.yaw) * (2 + i * 3), 1.6, [1, .15, .05], .5 + .5 * Math.sin(S.t * 18 - i));
      if (e.st === 'dash') for (const s of [-1, 1]) { const b = chain(m, tr(s * .8, 9, 6.4), rx(.27), sc(.32, .32, 34)); R.draw(Q.beam, b, { a: .55, noShadow: true }); R.draw(Q.core, b, { noShadow: true }); }
      if (e.st === 'stomp') R.flat(1, e.x, e.z, 5 + 2 * Math.sin(S.t * 14), [1, .3, .1], .9); }
    else if (e.type === 'queen') { const col = BC(e.phase), hot = [[3.4, 1.6, 4.6], [5, 1.5, 1.4], [3.2, 3.2, 3]][e.phase]; MODELS.spider.draw(m, { ph: e.ph, sp: Math.min(1, e.sp), t: e.t, s: 4.4 * (1 + (e.squash || 0) * .3) }, { tint: hot, glow: e.shield > 0 ? [.4, .4, .4] : o.glow, rim: col.map(v => v * .5) }); R.draw(MODELS.crown, chain(m, tr(0, 3.35, .9), sc(2.4), rz(Math.sin(e.t * 3) * .07)), {}); R.light(e.x, e.y + 5, e.z, col.map(v => v * 1.6), 14);
      if (e.phase === 2) { R.draw(J.cocoon, chain(m, tr(0, 2.8, -2.4), rx(PI / 2), sc(2.5, 1.9, 2.1)), { glow: o.glow }); for (let i = 0; i < 3; i++) R.draw(J.web, chain(m, tr(0, 2.7, -1.5 + i * 1.4), sc(.5)), { noShadow: true }); }
      if (e.phase === 0) { R.flat(1, e.x, e.z, 3.4, [.7, .3, 1], .5); }
      if (e.st === 'aim') for (let i = 1; i < 9; i++) R.flat(3, e.x + Math.sin(e.yaw) * i * 3.2, e.z + Math.cos(e.yaw) * i * 3.2, 1.7, [1, .15, .05], .5 + .5 * Math.sin(S.t * 18 - i));
      if (e.phase === 2 && (e.st === 'crouch' || e.st === 'air')) { R.flat(0, e.to.x, e.to.z, 7, [1, .1, .05], .28 + .15 * Math.sin(S.t * 14)); R.flat(1, e.to.x, e.to.z, 7, [1, .2, .1], .9); } }
    else if (e.boss) { const col = KCOL[e.phase]; MODELS.slime.draw(m, { t: e.t, s: 4.6, squash: e.squash, col, crown: true }, { glow: e.shield > 0 ? [.4, .4, .4] : o.glow }); R.light(e.x, 6, e.z, col.map(v => v * 1.6), 14); R.flat(0, e.x, e.z, 5.5, [0, 0, 0], .35); if (e.phase === 1 && !S.pausedFx) for (let i = 0; i < 3; i++) R.puff(e.x + Math.sin(S.t * 5 + i * 2) * 3, e.y + 3 + Math.sin(S.t * 7 + i) * 1.4, e.z + Math.cos(S.t * 4 + i * 2) * 3, 1.5, [1, .5, .1], .5, true); if (e.phase === 2) for (let i = 0; i < 5; i++) R.draw(ICE(), chain(m, ry(i * 1.26), tr(0, 0, 3.7), rx(.35), sc(1.7)), { rim: [.3, .5, .7] }); if (e.st === 'crouch' || e.st === 'air') { R.flat(0, e.to.x, e.to.z, 7, [1, .1, .05], .28 + .15 * Math.sin(S.t * 14)); R.flat(1, e.to.x, e.to.z, 7, [1, .2, .1], .9); } }
    else if (e.type === 'slime') MODELS.slime.draw(m, { t: e.t, s: 1.35, squash: e.squash, col: e.col || (e.colr = e.colr || pick([[.3, .95, .2], [.75, .3, .95], [.95, .8, .15]])) }, o);
    else MODELS[e.type].draw(m, { ph: e.ph, sp: Math.min(1, e.sp), t: e.t, jaw: e.jaw, turn: e.turn, tilt: e.tilt, rear: (e.rear || 0) - L * .6, s: 1.5, crouch: e.nap && !e.awake ? 1.5 : e.wind > 0 || e.dash > .9 ? .8 : 0 }, o); }
  for (const f of S.F) { if (f.die) { drawEnd(f); continue; } if (cull(f)) continue; floorAt(f); const u = .7 + .3 * Math.sin(S.t * 3), fy = (f.y || 0) + .12; MODELS.para.draw(at(f.x, f.y || 0, f.z, f.yaw), { ph: f.ph, sp: Math.min(1, f.sp), t: f.t, turn: f.turn }, { rim: GOOD.map(v => v * u * 1.5) }); R.flat(1, f.x, f.z, 1.9, [.3, .7, 1], .75 * u, 0, fy); R.flat(0, f.x, f.z, 2.6, [.2, .5, 1], .22, 0, fy); }
  R.cut = 0;
  footprints();
  for (const i of S.items) { if (cull(i) || (!S.show && Math.hypot(i.x - eye[0], i.y - eye[1], i.z - eye[2]) < 5)) continue; floorAt(i); const m = at(i.x, i.y + Math.sin(i.t * 3) * .12, i.z, i.t * 2.6);
    if (i.kind === 'relic') { MODELS[RL()[i.id][0]].draw(chain(m, sc(1.25)), null, { rim: [.6, .5, .15] }); R.puff(i.x, i.y + .7, i.z, 2.2 + .3 * Math.sin(S.t * 4), [1, .8, .3], .35, true); R.light(i.x, i.y + 1.5, i.z, [1.6, 1.2, .4], 8); }
    else if (i.kind === 'tech') { MODELS.tech.draw(chain(m, sc(1.35)), { id: i.id }, { rim: [.5, .5, .6] }); R.puff(i.x, i.y + .7, i.z, 2.6 + .3 * Math.sin(S.t * 4), [.5, .8, 1], .4, true); R.light(i.x, i.y + 1.5, i.z, [.7, 1, 1.5], 8); }
    else if (i.kind === 'egg') { MODELS.egg.draw(chain(m, sc(1.3)), null, { rim: [.9, .7, .2] }); R.puff(i.x, i.y + .2, i.z, 2.4 + .4 * Math.sin(S.t * 3), [1, .75, .2], .4, true); }
    else { MODELS[i.kind].draw(chain(m, sc(i.kind === 'crate' ? 1.1 : i.kind === 'heart' ? 1.5 : 1.05)), null, { noShadow: i.kind === 'coin' && dist(i, p) > 20 }); if (i.kind === 'heart') R.puff(i.x, i.y, i.z, 1.6, [1, .2, .2], .4, true); if (i.kind === 'crate') R.puff(i.x, i.y + .6, i.z, 2, [1, .7, .2], .3, true); if (i.kind === 'cell') X.cellGlow(i); } }
  R.plane = 0; for (const b of S.shots) { floorAt(b); const a = Math.atan2(b.vx, b.vz), u = GUN[b.gun], m = chain(at(b.x, b.y, b.z, a), rx(-Math.asin(clamp(b.vy / u.sp, -1, 1)))); if (b.gun === 0) { MODELS.fly.draw(m, null, { noShadow: true }); R.puff(b.x, b.y, b.z, .4, u.c, .7, true); } else if (b.gun === 1) { MODELS.shard.draw(chain(m, rz(b.t * 14), sc(1 + b.lv * .25)), null, {}); R.puff(b.x, b.y, b.z, .8, u.c, .6, true); } else { R.puff(b.x, b.y, b.z, 1 + b.lv * .2, [1, .5, .1], .95, true); R.puff(b.x, b.y, b.z, .6, [1, .9, .5], 1, true); } R.light(b.x, b.y, b.z, u.c.map(v => v * (b.gun === 2 ? 2.4 : 1.1)), b.gun === 2 ? 9 : 5); }
  if (p.kick > .3) R.light(p.x + fx * 2, p.y + 3.8, p.z + fz * 2, GUN[S.gun].c.map(v => v * p.kick * 1.5), 6);
  for (const b of S.bad) { R.puff(b.x, b.y, b.z, 1.1, b.c.map(v => v * .7), .95, false); R.puff(b.x, b.y, b.z, 1.5, b.c, .4, true); R.flat(0, b.x, b.z, 1, [0, 0, 0], .4); }
  for (const r of S.rocks) { const y = Math.max(0, floorAt(r)) + .12; if (r.big) { R.flat(3, r.x, r.z, 2.2, [1, .15, .05], .75 + .25 * Math.sin(S.t * 18), 0, y); R.flat(1, r.x, r.z, 2.8, [1, .2, .05], .8, 0, y); } if (!(r.wait > 0)) if (r.look) X.rock(r); else if (r.bomb) { MODELS.bomb.draw(chain(at(r.x, r.y, r.z, S.t * 4), sc(1.5)), null, {}); R.puff(r.x, r.y + 1.8, r.z, 1.4, [1, .6, .15], .9, true); } else if (r.big && s.space) { MODELS.rock.draw(chain(at(r.x, r.y, r.z, r.x * 7 + S.t * 2), sc(r.s)), null, { rim: [1, .4, .1] }); for (let i = 0; i < 3; i++) R.puff(r.x, r.y + 1 + i, r.z, 1.8 - i * .4, [1, .45, .08], .7, true); } else MODELS.rock.draw(chain(at(r.x, r.y, r.z, r.x * 7 + S.t * 2), sc(r.s)), null, r.ice ? { tint: [1.2, 2, 2.6], rim: [.4, .7, .9] } : {}); }
  R.plane = 0; for (const r of S.rings) if (r.r > 0) R.flat(1, r.x, r.z, r.r, r.c, clamp(1 - r.r / r.max, 0, 1) * .9, 0, (r.y || 0) + .12);
  for (const b of S.trail || []) G.trailPuff(b.w, b.x, b.y, b.z, b.t, b.n);
  for (const b of S.fx) { const k = b.t / b.life, n = Math.hypot(b.x - eye[0], b.y - eye[1], b.z - eye[2]); if (n < 3.5) continue; R.puff(b.x, b.y, b.z, b.s0 + (b.s1 - b.s0) * k, b.c, b.a * (1 - k) * Math.min(1, (n - 3.5) / 6), b.add); } // sparks right in front of the camera would only get in the way
  for (const e of S.E) if (!e.dead && e.awake && !e.boss && e.wind > 0) R.flat(1, e.x, e.z, e.k.r + 1.2 + e.wind * 2, [1, .25, .1], .95, 0, (e.y || 0) + .14); // a red ring: about to bite!
  for (const q of S.stam) { const y = S.sc.floor(q.x, q.z, 3); if (y > 7) continue; const v = Math.max(0, y); R.plane = v; MODELS.para.draw(at(q.x, v, q.z, q.yaw), { ph: q.ph, sp: 1, t: S.t, jaw: .6, turn: 0 }, { rim: [.3, .9, 1.6] }); R.puff(q.x, v + 1.6, q.z, 3, [.2, .6, 1], .3, true); } R.plane = 0;
  for (const w of S.waves) if (w.r > 0) for (const k of [0, .7, 1.4]) if (w.r > k) R.flat(1, w.x, w.z, w.r - k, k ? [1, .4, .1] : [1, .9, .5], .9 - k * .4);
  if (s.lavaMesh) { const k = 1 + .12 * Math.sin(S.t * 1.7), LC = s.th ? th().glow : [1.9, .6, .12], BU = s.th ? th().goo : [1, .5, .08]; R.draw(s.lavaMesh, tr(0, Math.sin(S.t * 1.1) * .04, 0), { noShadow: true, tint: [k, k, k] }); const hot = s.lava.filter(l => near(l, 42)).sort((a, b) => dist(a, p) - dist(b, p)); if (LC) hot.slice(0, 2).forEach(l => R.light(l.x, 1.5, l.z, LC, 12)); if (LC) for (const l of hot.slice(0, 7)) { const u = (S.t * .7 + l.x * .37 + l.z * .21) % 1, a = Math.floor(S.t * .7 + l.x * .37 + l.z * .21) * 2.4; R.puff(l.x + Math.sin(a) * 3, -.2 + u * 1.6, l.z + Math.cos(a) * 3, .4 + u * .9, BU, .8 * (1 - u), true); }
    for (const L of s.lasers) if (near(L, 60)) { if (L.on) { for (const y of [.9, 1.9, 2.9]) { const m = chain(tr(L.x - 4.1, y, L.z), ry(PI / 2), sc(.13, .13, 8.2)); R.draw(Q.beam, m, { a: .5, noShadow: true }); R.draw(Q.core, m, { noShadow: true }); } if (near(L, 25)) R.light(L.x, 2, L.z, [2, .2, .1], 8); R.flat(0, L.x, L.z, 4, [1, .1, .05], .4); } else if (L.pre && Math.floor(S.t * 12) % 2) for (const y of [.9, 1.9, 2.9]) R.draw(Q.core, chain(tr(L.x - 4.1, y, L.z), ry(PI / 2), sc(.05, .05, 8.2)), { noShadow: true }); } }
  if (S.guard > 0) { const k = 3.1 + Math.sin(S.t * 5) * .1; R.draw(J.bubble, chain(tr(p.x, p.y + 1.9, p.z), sc(k)), { a: S.guard < 1.5 && Math.floor(S.t * 8) % 2 ? .1 : .24, noShadow: true, rim: [.4, .9, 1.1], glow: [.05, .15, .2] }); }
  if (S.webT > 0) R.draw(J.floor, chain(at(p.x, p.y + .3, p.z, p.yaw), rx(-PI / 2), sc(.8)), { noShadow: true });
  for (const q of s.pits) if (near(q, 60)) { if (!q.open) { R.draw(J.under, tr(q.x, 0, q.z), { noShadow: true }); R.draw(J.leaves, tr(q.x, 0, q.z), { noShadow: true }); } else { const k = 1 - Math.sin(q.sq * PI) * .45; R.draw(J.shroom, chain(tr(q.x, -6.1, q.z), sc(1, k, 1)), { noShadow: true, glow: [.1, .04, .03] }); } }
  for (const w of s.webs) if (near(w, 60)) R.draw(J.floor, chain(tr(w.x, .07, w.z), rx(-PI / 2)), { noShadow: true });
  R.cut = 1;
  if (s.big) {
    for (const d of S.doors) { if (d.kind === 'loot' && d.open && near(d, 60)) { const x = d.cx - d.nx * 2.7, z = d.cz - d.nz * 2.7, k = clamp(((d.oT || 0) - .8) * 2.6, 0, 1); R.cut = 0; MODELS.chest.draw(chain(tr(x, 0, z), ry(Math.atan2(d.nx, d.nz)), sc(1.5)), { open: k * k * (3 - 2 * k) }, {}); R.light(x + d.nx * 2, 2.6, z + d.nz * 2, [1.1 * k + .3, .8 * k + .25, .3], 8); if (k > 0) R.puff(x, 2, z, 3.4 + .4 * Math.sin(S.t * 5), [1, .75, .25], .4 * k * Math.max(.3, 1 - (d.oT - 3) * .2), true); R.cut = 1; } if (d.up < 6) R.draw(shutMesh, chain(tr(d.x - d.nx * .2, -d.up, d.z - d.nz * .2), ry(Math.atan2(d.nx, d.nz))), null); if (!d.open && near(d, 30)) { R.light(d.x + d.nx * 3, 3, d.z + d.nz * 3, [1.2, .95, .35], 7); R.puff(d.x + d.nx * .5, 5.2, d.z + d.nz * .5, 2.2, [1, .8, .2], .25 + .1 * Math.sin(S.t * 4), true); } }
    for (const k of s.climbs) if (near(k, 45)) for (let i = 0; i < 3; i++) { const u = (S.t * .45 + i / 3) % 1; R.puff(k.x + k.nx * .9, .8 + u * (k.h - 1), k.z + k.nz * .9, .32, [.6, 1, .3], .7 * Math.sin(u * PI), true); } // sparks that climb the vines, to show the way
    for (const q of s.prints) if (dist(q, p) < 50) R.flat(2, q.x, q.z, .85, [.25, .65, 1], .62, q.a, .07);
    for (const v of s.vents) { if (v.pre || v.on) { R.flat(0, v.x, v.z, 2, [1, .3, .05], .7); if (near(v, 40)) R.light(v.x, 1.5, v.z, [2, .8, .2].map(k => k * (v.on ? 1 : .3)), 7); } }
    for (const o of S.obj) { if (o.sec) continue; const gl = o.hit > 0 ? [o.hit * .4, o.hit * .25, 0] : null; if (o.id === 'keg' || s.th) { X.obj(o, gl); continue; } if (s.space) { spaceObj(o, gl); continue; } if (s.jungle) { jungleObj(o, gl); continue; } if (o.id === 'wall') { R.draw(wallMesh, tr(o.x, 0, o.z + 3), { glow: gl }); if (near(o, 40)) R.light(o.x, 2, o.z + 4, [1.2, .5, .1], 8); } if (o.id === 'fire') { R.light(o.x, 2.5, o.z + 1, [2.2, .9, .2], 11); R.flat(0, o.x, o.z, 5, [1, .4, .05], .4); }
      if (o.id === 'crane') { const sw = Math.sin(S.t * 1.4) * .12; MODELS.crate.draw(chain(tr(o.x, 9.3, o.z), rz(sw), tr(0, 5 - 9.3, 0), sc(1.3)), null, { glow: gl }); R.puff(o.x, 5.6, o.z, 2.4, [1, .7, .2], .35, true); for (let y = 6.6; y < 9.2; y += .35) R.puff(o.x + sw * (9.3 - y), y, o.z, .13, [.2, .2, .2], 1, false); } }
    if (S.doorY < 6) R.draw(doorMesh, tr(s.door.x + .15, -S.doorY, s.door.z), null); else R.puff(s.door.x + .6, 2.4, s.door.z, 3, [.2, .8, 1], .35, true); if (near(s.door, 40)) R.light(s.door.x + 3, 3, s.door.z, [.2, .9, 1.3], 9);
    if (S.gateY < 10) R.draw(s.th ? X.gate(s.th) : s.space ? gateMesh3 : s.jungle ? gateMesh2 : gateMesh, tr(0, -S.gateY, s.gate.z + s.cell / 2 - .6), null); if (S.gateOpen) { R.light(0, 4, s.gate.z, [.4, 1.8, .3], 14); R.puff(0, 4, s.gate.z, 7, [.3, 1, .2], .35, true); }
    for (const f of S.flags || []) { f.y = Math.min(1, f.y + .02); MODELS.flag.draw(chain(tr(f.x - Math.sign(f.x - p.x || 1) * 3.2, 1 + f.y * 5, f.z), rz(.05 * Math.sin(S.t * 2)), sc(f.y * 1.2 + .01)), null, {}); }
  }
  R.cut = 0;
  if (s.arena) for (const q of s.pools) { R.flat(0, q.x, q.z, q.s * 1.5, [.3, .95, .15], .85); R.flat(1, q.x, q.z, q.s * (.6 + .3 * Math.sin(S.t * 2 + q.x)), [.6, 1, .4], .5); if (Math.random() < .03) bit(q.x + rnd(-1, 1), .2, q.z + rnd(-1, 1), { vy: 2, life: .8, s0: .5, s1: .1, c: [.4, 1, .2], a: .7 }); }
  if (s.room) { const k = 1 + .15 * Math.sin(S.t * 9) * Math.sin(S.t * 3.1); R.light(s.term.x, 3.4, s.term.z + 2, (s.th ? th().screen : [.3, 2.4, 1.1]).map(v => v * k), 15); R.light(p.x + fx * 4, 4, p.z + fz * 4, [1.1, .95, .75], 11); const x = s.marks.X[0]; R.light(x.x, 3, x.z - 2, [1.6, 1.1, .6], 9); R.flat(0, x.x, x.z - 1, 3, [1, .8, .4], .7); if (!s.th) R.puff(s.term.x, 3.6, s.term.z + .3, 4.5, [.1, .8, .35], .22, true); }
  X.draw(eye, cull, floorAt); R.end(S.t); G.show3d(); tape(); hud(); if (!S.map && !S.pad) { streak(); titleCard(); }
}
/* ---------- night: the torch, then the night goggles ---------- */
const NSEA = { fog: [.02, .12, .18], top: [.03, .2, .26], sunC: [.14, .26, .3], sky: [.1, .24, .3], gnd: [.04, .12, .14] };
/* 0 = nothing yet, 1 = the old torch, 2 = the big torch, 3 = night goggles as well */
const lit = () => (S.night || 0) > .3 && (G.prog.torch || 0) > 0 && S.light !== 'off', goggles = () => lit() && G.prog.torch > 2 && S.light !== 'torch';
function lamp(p) { if (!lit()) return; const k = clamp((S.night - .3) * 3, 0, 1); if (goggles()) { R.goggles = .82 * k; R.torch = { p: [p.x, p.y + 4.4, p.z], d: [0, -1, 0], w: -1, r: 46, c: [.55 * k, .55 * k, .55 * k] }; return; }
  const big = G.prog.torch > 1, a = p.view ?? p.yaw, l = clamp((p.look || 0) - .1, -.5, .9), c = Math.cos(l); R.torch = { p: [p.x - Math.sin(a) * .6, p.y + 4.1, p.z - Math.cos(a) * .6], d: [Math.sin(a) * c, Math.sin(l), Math.cos(a) * c], w: big ? .72 : .84, r: big ? 58 : 36, c: [2.1 * k, 1.85 * k, 1.35 * k].map(v => v * (big ? 1.25 : 1)) }; }
function swapLight() { if (!(G.prog.torch > 0) || !(S.night > .3)) return; G.fx('clink'); S.light = G.prog.torch > 2 ? { undefined: 'torch', torch: 'off', off: undefined }[S.light] : S.light === 'off' ? undefined : 'off'; }
/* the first time it gets dark, the crew hand over a torch. Brighter ones come later */
function giveTorch(n, say) { for (const q of everyone()) q.torch = Math.max(q.torch || 0, n); saveAll(); letGo(); G.jingle(); sayNow(say); G.cardReplay = () => sayNow(say); S.P.cheer = 2; G.showCard(['', '🔦 ⭐', '🔦 ⭐⭐', '🥽 ⭐'][n], ['', '🌙 🌎 🛰️\n🔦 ➜ 👀', '🔦 ➜ 🔦🔦', '🌑 ➜ 🟢👀🟢'][n], '', '▶'); }
/* the clock: only the big outdoor worlds have days. Underground it is always dark */
function daylight(dt) { const s = S.sc; if (s.dark) S.night = 1; else if (s.cycle === undefined) { S.night = 0; return; } else { S.clock += dt / G.DAY; S.night = G.nightAt(S.clock); } if (S.night > .45 && !(G.prog.torch > 0) && !S.over && !S.pad && !S.show && !S.win) giveTorch(1, s.dark ? 'torch_dark' : 'night_1'); }
/* the jungle's three puzzles: a giant web (lava), a bubbling goo pool (ice) and a cocoon up high (bullets) */
function jungleObj(o, gl) {
  if (o.id === 'wall') { for (const z of [2.6, 3.4]) R.draw(J.web, chain(tr(o.x, 3.6, o.z + z), rz(z)), { glow: gl, noShadow: true }); if (near(o, 40)) R.light(o.x, 3, o.z + 5, [.6, .7, .9], 9); }
  if (o.id === 'fire') { const k = .5 + .5 * o.hp / o.max; R.light(o.x, 2, o.z + 1, [.5, 1.9, .3], 11); for (const [a, b, r] of [[0, 0, 5.2], [-2, 2, 3], [2.2, -1.6, 3]]) R.flat(0, o.x + a, o.z + b, r, [.35, 1, .12], .85 * k); for (let i = 0; i < 5; i++) { const u = (S.t * .6 + i * .2) % 1; R.puff(o.x + Math.sin(i * 2.4) * 3, u * 4.5, o.z + Math.cos(i * 2.4) * 3, .5 + u * 1.6, [.4, 1, .15], .7 * (1 - u) * k, i % 2 > 0); } }
  if (o.id === 'crane') { const sw = Math.sin(S.t * 1.4) * .12, m = chain(tr(o.x, 9.4, o.z), rz(sw)); R.draw(J.cocoon, chain(m, tr(0, -3.8, 0)), { glow: gl }); R.draw(J.thread, chain(m, tr(0, -2.4, 0), sc(2, 2.4, 2)), { noShadow: true }); R.puff(o.x, 5.7, o.z, 2.6, [1, .75, .25], .3, true); }
}
/* the space base's puzzles: a door frozen solid (lava), a lava spill (ice) and a pod held by a robot arm (bullets) */
function spaceObj(o, gl) {
  if (o.id === 'wall') { R.draw(Q.ice, chain(tr(o.x, 0, o.z + 3), sc(1, .4 + .6 * o.hp / 3, 1)), { glow: gl, rim: [.25, .45, .6] }); if (near(o, 40)) R.light(o.x, 3, o.z + 5, [.4, .9, 1.4], 9); }
  if (o.id === 'fire') { const k = .5 + .5 * o.hp / o.max; R.light(o.x, 2, o.z + 1, [2.4, .8, .15], 12); for (const [a, b, r] of [[0, 0, 5.2], [-2, 2, 3], [2.2, -1.6, 3]]) R.flat(0, o.x + a, o.z + b, r, [1, .4, .05], .95 * k); }
  if (o.id === 'crane') { const sw = Math.sin(S.t * 1.4) * .12, m = chain(tr(o.x, 8.8, o.z), rz(sw)); R.draw(Q.pod, chain(m, tr(0, -3.2, 0)), { glow: gl }); R.draw(J.thread, chain(m, tr(0, -1.9, 0), sc(3, 1.9, 3)), { noShadow: true }); R.puff(o.x, 5.6, o.z, 2.6, [.3, .8, 1], .35, true); }
}
/* what a friend looks like while something dreadful (and silly) happens to it */
function drawEnd(f) { const d = f.die, y = f.y || 0; if (d.gone) { if (d.k === 'melt' && d.t < 5) R.flat(0, f.x, f.z, 3.2, [.2, .6, 1], .7 * (1 - d.t / 5)); else if (d.k === 'vapour' && d.t < 6) R.flat(0, f.x, f.z, 2.2, [.04, .03, .03], .8 * (1 - d.t / 6)); return; }
  const a = { ph: S.t * 26, sp: 1, t: S.t * 5, turn: Math.sin(S.t * 30) * .6, jaw: 1 }, o = {}; let m = at(f.x, y, f.z, f.yaw);
  if (d.k === 'pop') { const k = 1 + d.t * .9 + Math.sin(S.t * 40) * .06; m = chain(m, sc(k, 1 + d.t * .5, k)); o.glow = [d.t * .7, d.t * .15, 0]; }
  else if (d.k === 'ice') { a.ph = 1; a.t = 0; a.turn = 0; o.tint = [.9, 2, 3]; o.rim = [.5, .9, 1.2]; m = chain(m, tr(d.t > .8 ? rnd(-.08, .08) : 0, 0, 0)); R.draw(ICE(), chain(m, sc(3, 1, 3)), { a: .5, rim: [.4, .7, .9] }); }
  else if (d.k === 'melt') { const k = clamp(d.t / 2.5, 0, 1); m = chain(m, sc(1 + k * 1.1, Math.max(.04, 1 - k), 1 + k * 1.1)); a.ph = f.ph; a.sp = 0; o.glow = [.15 * k, .1 * k, 0]; R.flat(0, f.x, f.z, 1 + k * 2.4, [.2, .6, 1], .75, 0, y + .1); }
  else { const k = clamp(d.t / 1.1, 0, 1); o.glow = [1.4 * k, 1 * k, .5 * k]; o.a = Math.max(.05, 1 - k * .95); m = chain(m, tr(0, k * 1.2, 0), sc(1 - k * .3, 1 + k * .5, 1 - k * .3)); R.light(f.x, y + 2, f.z, [3 * k, 1.8 * k, .6 * k], 10); }
  R.plane = y; MODELS.para.draw(m, a, o); R.plane = 0; const q = R.project(f.x, y + 5.4, f.z); S.yell = q && d.t < 1 ? { x: q.x, y: q.y, k: clamp(460 / q.d, 18, 60), t: S.t } : S.yell; }
const SEA = { fog: [.05, .3, .38], top: [.1, .5, .55], sun: R.norm([.3, 1, .2]), sunC: [.45, .7, .65], sky: [.3, .6, .65], gnd: [.12, .3, .32], fogD: 1 / 34, indoor: true };
const ICE = () => ICE.m || (ICE.m = R.mesh(g => g.loft('plain', [[0, 0, 0, .55], [0, 1.4, 0, .42], [0, 2.1, 0, .02]], 6, u => [.6 + u * .4, .88, 1], 1)));

/* ---------- style: title cards, streaks and an old video tape look ---------- */
const BOSSN = { city: 'THE SLIME KING', jungle: 'THE SPIDER QUEEN', base: 'ROBO-REX', sewer: 'KING CROC', nuke: 'EVO REX', core: 'SHADOW BLAZE' }, STREAK = ['', '', 'WILD!', 'RADICAL!', 'DINO-MITE!', 'TOTALLY PREHISTORIC!'];
/* chunky film-poster letters: a dark block behind, a hot gradient on the front */
function poster(s, x, y, size, a = 1, tilt = -.04) { g.save(); g.globalAlpha = a; g.translate(x, y); g.rotate(tilt); g.font = '900 ' + size + 'px ' + G.FONT; const w = g.measureText(s).width; if (w > W - 90) g.scale((W - 90) / w, (W - 90) / w); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; for (let i = Math.round(size / 9); i > 0; i--) { g.fillStyle = i > 1 ? '#5a1208' : '#1c0a06'; g.fillText(s, i, i); } g.strokeStyle = '#1c0a06'; g.lineWidth = size / 8; g.strokeText(s, 0, 0); const gr = g.createLinearGradient(0, -size / 2, 0, size / 2); gr.addColorStop(0, '#fff3a8'); gr.addColorStop(.48, '#ffb52e'); gr.addColorStop(.52, '#ff6a1a'); gr.addColorStop(1, '#d81e1e'); g.fillStyle = gr; g.fillText(s, 0, 0); g.restore(); }
function titleCard() { const q = S.title; if (!q) return; const u = S.t - q.t0, T = 3.4; if (u > T) return S.title = null; const a = clamp(Math.min(u * 3, (T - u) * 2.5), 0, 1), b = 54 * a, z = 1 + Math.pow(1 - clamp(u * 2.4, 0, 1), 3) * 1.6; g.fillStyle = '#000'; g.fillRect(0, H - b, W, b); g.fillRect(0, 0, W, b * .16); if (q.small) { g.globalAlpha = a; txt(q.small, W / 2, H * .47, 26, '#fff3c8'); g.globalAlpha = 1; } poster(q.big, W / 2, H * .56, 78 * z, a); }
function streak() { const q = S.streak; if (!q || q.n < 2 || S.t - q.t > 1.5) return; const u = S.t - q.t, z = 1 + Math.pow(1 - clamp(u * 5, 0, 1), 2) * .9; poster(STREAK[Math.min(5, q.n)], 478, H - 52 - u * 8, (q.n > 4 ? 27 : 38) * z, clamp((1.5 - u) * 3, 0, 1), .05 * Math.sin(q.n * 9)); } // at the bottom, between the thumbs: never over the fight
let tapeCv = null; function tape() { if (!G.settings.tape) return; if (!tapeCv) { tapeCv = document.createElement('canvas'); tapeCv.width = 4; tapeCv.height = 4; const c = tapeCv.getContext('2d'); c.fillStyle = 'rgba(0,0,0,.26)'; c.fillRect(0, 0, 4, 2); } g.save(); g.globalAlpha = .22; g.globalCompositeOperation = 'lighter'; g.drawImage(R.cv, 5, 0, W, H); g.restore(); g.fillStyle = g.createPattern(tapeCv, 'repeat'); g.fillRect(0, 0, W, H); const y = (S.t * 90) % (H + 200) - 100; g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(0, y, W, 46); txt('PLAY ▶', 28, H - 24, 24, '#e8fff0', 'left', 700); }
/* ---------- hearts, coins, map and buttons ---------- */
const B = { fire: { x: 886, y: H - 128, r: 100 }, fly: { x: 960, y: H - 296, r: 52 }, dive: { x: 852, y: H - 298, r: 48 }, gun: { x: 724, y: H - 62, r: 54 }, run: { x: 714, y: H - 190, r: 52 }, pow: { x: 746, y: H - 296, r: 48 }, hand: { x: W / 2, y: H - 150, r: 58 }, light: { x: 46, y: 136, r: 30 } }, STK = { x: 150, y: H - 150, r: 118 }, AIMY = H * .4;
/* the littlest gets fewer and much bigger buttons */
function setButtons() { const e = S.easy, tp = touch && !e && tapAim(); S.btns = !!tp; Object.assign(B.fire, e ? { x: 896, y: H - 124, r: 104 } : { x: 886, y: H - 128, r: 100 }); Object.assign(B.fly, e ? { x: 944, y: H - 296, r: 60 } : { x: 960, y: H - 296, r: 52 }); Object.assign(B.dive, e ? { x: 812, y: H - 290, r: 58 } : { x: 852, y: H - 298, r: 48 }); Object.assign(B.run, e ? { x: 706, y: H - 84, r: 64 } : { x: 714, y: H - 190, r: 52 }); Object.assign(B.pow, e ? { x: 690, y: H - 218, r: 56 } : { x: 746, y: H - 296, r: 48 }); B.hand.r = e ? 72 : 58; Object.assign(STK, e ? { x: 164, y: H - 164, r: 130 } : { x: 150, y: H - 150, r: 118 });
  if (tp) for (const [k, x, y, r] of [['run', 928, H - 100, 72], ['gun', 794, H - 66, 54], ['pow', 812, H - 192, 50], ['fly', 942, H - 250, 58], ['dive', 836, H - 306, 50]]) Object.assign(B[k], { x, y, r }); } // no gun button to make room for: everything sits under the right thumb
const guns = () => !S.easy && G.prog.guns.filter(v => v > 0).length > 1, diving = () => S.P.wet && can('dive'); // Remi's guns choose themselves
/* an iPad always gets the finger controls, even with a keyboard case, trackpad or mouse. Key letters show there only after a key is used. */
const PAD = G.isIOS; let touch = PAD || ('ontouchstart' in window && matchMedia('(pointer: coarse)').matches), typed = false;
/* one button for all the powers: it shows one that is ready. With few hearts left the shield comes first. */
const POWER = [{ id: 'herd', ic: '🦕', col: '#4db26ecc', v: () => S.herd, go: callHerd, k: 'T' }, { id: 'shield', ic: '🛡️', col: '#3a9ad8cc', v: () => S.shield, go: shieldUp, k: 'G' }, { id: 'roar', ic: '📢', col: '#ffb347cc', v: () => S.roar, go: roar, k: 'R' }, { id: 'slow', ic: '⏳', col: '#8a5ad8cc', v: () => S.pw.slow, go: () => X.slow(), k: 'Y' }, { id: 'lift', ic: '🛸', col: '#2fb8a8cc', v: () => S.pw.lift, go: () => X.saucer(), k: 'U' }, { id: 'nova', ic: '🌟', col: '#ff5a9acc', v: () => S.pw.nova, go: () => X.nova(), k: 'N' }];
function power() { const L = POWER.filter(o => G.prog[o.id] && !(o.id === 'herd' && S.sc.room)); if (!L.length) return null; const rdy = L.filter(o => o.v() >= 1); let c = L.find(o => o.id === S.pow); if (S.P.hp <= 2 && rdy.some(o => o.id === 'shield')) c = rdy.find(o => o.id === 'shield'); else if (!c || (c.v() < 1 && rdy.length)) c = rdy[0] || L.reduce((a, b) => b.v() > a.v() ? b : a); S.pow = c.id; return { c, more: rdy.length - (c.v() >= 1 ? 1 : 0) }; }
function hud() {
  const p = S.P, s = S.sc, P = G.prog; let gr;
  if (S.flash > 0) { g.fillStyle = 'rgba(255,240,200,' + S.flash * .5 + ')'; g.fillRect(0, 0, W, H); }
  if (S.red > 0 || p.hp <= 2) { gr = g.createRadialGradient(W / 2, H / 2, 240, W / 2, H / 2, 640); gr.addColorStop(0, 'rgba(200,0,0,0)'); gr.addColorStop(1, 'rgba(200,10,0,' + Math.max(S.red * .6, p.hp <= 2 && !S.easy ? .25 + .12 * Math.sin(S.t * 6) : 0) + ')'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
  rr(12, 12, 236, 86, 18, 'rgba(20,14,10,.62)'); { const n = Math.ceil(p.max / 2), w = n < 5 ? 42 + (4 - n) * 4 : 204 / n; for (let i = 0; i < n; i++) { const v = p.hp - i * 2; g.globalAlpha = v > 0 ? 1 : .25; txt(v === 1 ? '💔' : '❤️', 42 + i * w, 38, n < 5 ? 30 : 26, '#fff'); } } g.globalAlpha = 1; S.pop = Math.max(0, (S.pop || 0) - .06); txt('🪙', 40, 75, 24 + S.pop * 5, '#fff'); txt(String(P.coins || 0), 62, 77, 28, '#ffe14d', 'left');
  if (s.big) { if (S.gateOpen) txt('🚪 ⬆️', 196, 75, 24, '#fff'); else { txt('🦖', 160, 75, 24, '#fff'); txt(Math.min(S.kills, S.need) + '/' + S.need, 182, 77, 24, '#fff', 'left'); }
    const c = found(); if (!c.story) clues(c); }
  /* names over heads: which gun to use, and hearts on friends */
  for (const e of S.E) { if (e.dead || e.boss || !e.awake) continue; const d = dist(e, p); if (d > 32) continue; const q = R.project(e.x, e.y + e.k.h + .9, e.z); if (!q || q.x < 0 || q.x > W) continue; const k = clamp(14 / q.d, .5, 1.1); if (e.hp < e.max) { rr(q.x - 32 * k, q.y, 64 * k, 9 * k, 4, '#0009'); rr(q.x - 32 * k, q.y, Math.max(3, 64 * k * e.hp / e.max), 9 * k, 4, GUN[need(e)].col); } if (S.easy || e.tip > 0 || (e.k.need && G.ageOf() < 7 && d < 24)) { circle(q.x, q.y - 20 * k, 17 * k, '#1c1410cc'); txt(GUN[need(e)].ic, q.x, q.y - 19 * k, 22 * k, '#fff'); } }
  for (const f of S.F) { const d = dist(f, p); if (d > 34 || f.die) continue; const q = R.project(f.x, 5.1, f.z); if (q) txt(f.love > 0 ? '💧' : '💙', q.x, q.y, clamp(420 / q.d, 14, 34), '#fff'); }
  if (S.yell && S.t - S.yell.t < .1) { const y = S.yell; g.save(); g.translate(y.x, y.y); g.rotate(Math.sin(S.t * 40) * .12); txt('EEEEK!', 0, 0, y.k, '#ffe14d'); g.restore(); }
  if (S.king && !S.king.gone) { const e = S.king, w = 430, x = W / 2 - w / 2; rr(x - 8, 18, w + 16, 40, 14, 'rgba(20,14,10,.7)'); for (let i = 0; i < 3; i++) { const v = clamp((e.hp - (2 - i) * e.part) / e.part, 0, 1), c = BC(i).map(v => Math.round(Math.min(1, v) * 255)).join(); rr(x + i * w / 3 + 2, 26, w / 3 - 4, 24, 7, '#0008'); if (v > 0) rr(x + i * w / 3 + 2, 26, (w / 3 - 4) * v, 24, 7, 'rgb(' + c + ')'); txt(GUN[i].ic, x + (i + .5) * w / 3, 39, 20, '#fff'); } txt('👑', x - 4, 36, 34, '#fff'); }
  X.hud(); dangers(); aimSpot(); arrow(); finder(); if (S.zipT > 0) speed();
  if (S.toast) { const k = Math.min(1, S.toast.t * 2, (2.4 - S.toast.t) * 6); g.globalAlpha = clamp(k, 0, 1); g.font = '800 38px ' + G.FONT; const w = g.measureText(S.toast.s).width + 50; rr(W / 2 - w / 2, 150, w, 62, 22, 'rgba(20,14,10,.8)', S.toast.col); txt(S.toast.s, W / 2, 183, 38, S.toast.col); g.globalAlpha = 1; }
  if (touch && !S.pad) { const k = S.stick, x = k ? k.ox : STK.x, y = k ? k.oy : STK.y; circle(x, y, STK.r, 'rgba(255,255,255,.14)'); g.beginPath(); g.arc(x, y, STK.r, 0, 7); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 3; g.stroke(); let dx = k ? k.x - k.ox : 0, dy = k ? k.y - k.oy : 0; const L = Math.hypot(dx, dy), m = STK.r * .66; if (L > m) { dx *= m / L; dy *= m / L; } for (let i = 0; i < 4; i++) { const a = i * PI / 2, u = Math.sin(a), v = -Math.cos(a), on = k && L > 12 && (dx * u + dy * v) / L > .6; g.beginPath(); g.moveTo(x + u * STK.r * .93, y + v * STK.r * .93); g.lineTo(x + u * STK.r * .76 - v * STK.r * .13, y + v * STK.r * .76 + u * STK.r * .13); g.lineTo(x + u * STK.r * .76 + v * STK.r * .13, y + v * STK.r * .76 - u * STK.r * .13); g.closePath(); g.fillStyle = on ? '#ffe14d' : 'rgba(255,255,255,.5)'; g.fill(); } circle(x + dx, y + dy, STK.r * .4, k ? 'rgba(255,255,255,.8)' : 'rgba(255,255,255,.6)'); txt('🦕', x + dx, y + dy + 1, STK.r * .4, '#fff'); }
  const btn = (b, ic, on, col, sz) => { circle(b.x, b.y, b.r, on ? col : 'rgba(20,14,10,.62)'); g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.strokeStyle = on ? '#fff' : 'rgba(255,255,255,.45)'; g.lineWidth = on ? 5 : 3; g.stroke(); txt(ic, b.x, b.y + 2, sz, '#fff'); };
  if (touch && !tapAim()) { const b = B.fire, k = S.aimS, on = !!S.fire, m = b.r * .55; let dx = k ? k.x - k.ox : 0, dy = k ? k.y - k.oy : 0; const L = Math.hypot(dx, dy); if (L > m) { dx *= m / L; dy *= m / L; } circle(b.x, b.y, b.r, on ? GUN[S.gun].col + '55' : 'rgba(20,14,10,.4)'); g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.strokeStyle = on ? '#fff' : 'rgba(255,255,255,.5)'; g.lineWidth = on ? 5 : 3; g.stroke(); g.fillStyle = 'rgba(255,255,255,.55)'; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(b.x + q * b.r * .92, b.y); g.lineTo(b.x + q * b.r * .76, b.y - b.r * .12); g.lineTo(b.x + q * b.r * .76, b.y + b.r * .12); g.closePath(); g.fill(); g.beginPath(); g.moveTo(b.x, b.y + q * b.r * .92); g.lineTo(b.x - b.r * .12, b.y + q * b.r * .76); g.lineTo(b.x + b.r * .12, b.y + q * b.r * .76); g.closePath(); g.fill(); } circle(b.x + dx, b.y + dy, b.r * .56, GUN[S.gun].col + (on ? 'ff' : 'bb')); txt('🎯', b.x + dx, b.y + dy + 2, b.r * .74, '#fff'); } // the gun is a stick too: hold it to shoot, push it to aim
  else if (S.easy || !touch) btn(B.fire, '🎯', S.fire || G.keys.act, GUN[S.gun].col + 'cc', B.fire.r * .9); const cap = (b, k) => { if (!touch || typed) { circle(b.x + b.r * .75, b.y + b.r * .7, 13, '#fff8ec'); txt(k, b.x + b.r * .75, b.y + b.r * .7 + 1, 16, '#1c1410'); } }, ring = (b, v, col) => { g.beginPath(); g.arc(b.x, b.y, b.r, -PI / 2, -PI / 2 + v * 2 * PI); g.strokeStyle = col; g.lineWidth = 7; g.stroke(); };
  if (can('fly')) { btn(B.fly, '🚀', p.fly, '#ff8a3acc', 48); ring(B.fly, 1, 'rgba(10,8,6,.75)'); if (p.fuel > .01) ring(B.fly, p.fuel, p.fuel > .55 ? '#7dff5a' : p.fuel > .3 ? '#ffe14d' : '#ff4a35'); if (S.low) { const k = 1 + .14 * Math.sin(S.t * 9); circle(B.fly.x + 40, B.fly.y - 40, 23 * k, '#1c1410'); txt('🔋', B.fly.x + 40, B.fly.y - 39, 28 * k, '#fff'); } cap(B.fly, 'F'); } /* the ring is the tank */
  if (!S.pad) { const z = S.zipT > 0, on = S.zip >= 1; btn(B.run, '💨', on || z, z ? '#ffe14dee' : '#ff8a3acc', B.run.r * .95); if (!on) ring(B.run, z ? S.zipT / (S.easy ? 1.8 : ZIP) : S.zip, z ? '#fff' : '#ffe14d'); cap(B.run, 'Q'); }
  { const k = nextPrize(); if (k && !s.room) { const x = 416, y = 36, v = k.n ? clamp(P.beat / k.n, 0, 1) : 0; circle(x, y, 22, 'rgba(20,14,10,.62)'); g.globalAlpha = .55 + .45 * v; txt(k.ic, x, y + 1, 25, '#fff'); g.globalAlpha = 1; ring({ x, y, r: 22 }, v, '#7dff5a'); txt(k.n ? '🔒' : '👑', x + 17, y + 17, 16, '#fff'); } } // the next skill to earn, filling up
  if (S.night > .3 && P.torch > 0 && !S.easy) { btn(B.light, goggles() ? '🥽' : '🔦', lit(), '#c9a43acc', 32); cap(B.light, 'L'); }
  if (diving()) { btn(B.dive, '⬇️', S.held.dive || S.keyDive, '#2f9ac8cc', 44); cap(B.dive, 'C'); }
  if (S.hand) { const b = B.hand, q = R.project(S.hand.x + (S.hand.nx || 1) * .4, 2.4, S.hand.z); if (q) { b.x = clamp(q.x, 90, W - 90); b.y = clamp(q.y, 220, H - 300); } else { b.x = W / 2; b.y = H - 300; } const k = 1 + .08 * Math.sin(S.t * 7); circle(b.x, b.y, b.r * k, '#2f8f4acc'); g.beginPath(); g.arc(b.x, b.y, b.r * k, 0, 7); g.strokeStyle = '#fff'; g.lineWidth = 6; g.stroke(); txt('✋', b.x, b.y + 3, 62 * k, '#fff'); cap(b, 'E'); }
  if (guns()) { const b = B.gun, i = S.gun, w = S.sight ? need(S.sight) : i; if (w !== i) circle(b.x, b.y, b.r + 10 + 6 * Math.sin(S.t * 9), GUN[w].col + '99'); btn(b, GUN[i].ic, true, GUN[i].col + 'cc', 50); const n = P.guns[i]; if (n > 1) txt('★'.repeat(n - 1), b.x, b.y - 40, 20, '#ffe14d'); // one gun button: tap for the next gun
    if (w !== i) { circle(b.x + 42, b.y - 40, 21, '#1c1410'); txt(GUN[w].ic, b.x + 42, b.y - 39, 27, '#fff'); } else for (let j = 0; j < 3; j++) if (own(j)) circle(b.x - 14 + j * 14, b.y + 38, j === i ? 5 : 3, j === i ? '#fff' : '#ffffff88'); cap(b, '1-3'); }
  { const w = power(); if (w) { const b = B.pow, o = w.c, v = o.v(), on = v >= 1; btn(b, o.ic, on, o.col, 44); if (!on) ring(b, v, '#ffe14d'); cap(b, o.k); for (let j = 0; j < w.more; j++) circle(b.x - 8 + j * 16, b.y - b.r - 9, 5, '#ffe14d'); } }
  if (s.big) { const n = (found().eggs || []).length; if (n) { rr(258, 68, 84, 32, 12, 'rgba(20,14,10,.62)'); txt('🥚 ' + n + '/5', 300, 85, 20, '#ffe14d'); } }
  if (S.sea) { g.fillStyle = 'rgba(20,150,190,.12)'; g.fillRect(0, 0, W, H); }
  for (const q of S.rip || []) { q.t += .05; g.beginPath(); g.arc(q.x, q.y, 14 + 34 * q.t, 0, 7); g.strokeStyle = 'rgba(255,240,190,' + .85 * Math.max(0, 1 - q.t) + ')'; g.lineWidth = 5 * (1 - q.t) + 1; g.stroke(); } if (S.rip) S.rip = S.rip.filter(q => q.t < 1);
  if (S.les && !S.pad) hint();
  circle(W - 36, 34, 24, 'rgba(20,14,10,.62)'); txt('🔊', W - 36, 35, 28, '#fff'); clockHud(); if (S.pad) padDraw(); if (S.map) bigMap();
}
/* a picture of what to do: a hand that slides on glass, or the keys */
function hint() { const u = S.t % 1.6 / 1.6, e = Math.sin(u * PI), hand = (x, y) => txt('👆', x, y + 30, 62, '#fff'), box = (s, w) => { rr(W / 2 - w / 2, H - 92, w, 66, 20, 'rgba(20,14,10,.78)', '#ffe14d', 3); txt(s, W / 2, H - 57, 32, '#fff'); }, pulse = b => { g.beginPath(); g.arc(b.x, b.y, b.r + 8 + 26 * u, 0, 7); g.strokeStyle = 'rgba(255,225,77,' + (1 - u) + ')'; g.lineWidth = 8; g.stroke(); };
  if (S.les === 'tut_move') { if (touch) { pulse(STK); hand(STK.x, STK.y - 55 * e); } else box('⬆️ ⬇️ ⬅️ ➡️ 🦕', 300); }
  if (S.les === 'tut_spin') { const z = (S.dz || [])[0]; if (z && touch) hand(z.x + 30, z.y + 18 - 8 * e); else if (z) box('X 🔄', 160); }
  if (S.les === 'tut_shoot') { const t = S.sight, q = touch && !S.easy && tapAim() && t && R.project(t.x, t.aimY || t.y + t.k.h * .5, t.z), b = q ? { x: q.x, y: q.y, r: 44 } : B.fire; pulse(b); if (touch) hand(b.x, b.y - 8 * e); else box('🖱️ click 🎯', 260); }
  if (S.les === 'tut_run') { pulse(B.run); if (touch) hand(B.run.x, B.run.y - 8 * e); else box('Q 💨', 160); }
  if (S.les === 'tut_look') { if (touch) { const w = Math.sin(u * 2 * PI), b = tapAim() ? { x: W * .72, y: H * .5 } : B.fire; if (!tapAim()) pulse(b); hand(b.x + w * 70, b.y); } else box('🖱️ ⬆️ ⬇️ 👀', 260); }
  if (S.les === 'tut_fly') { pulse(B.fly); if (touch) hand(B.fly.x, B.fly.y); else box('F 🚀', 160); } }
/* a big red button at the edge for each side a baddie is hiding on (left, right, behind), with its picture. Tap it and Blaze whips round to face it.
   Always the same three places, so a thumb learns them. S.dz is what can be tapped right now */
function dangers() { S.dz = []; if (S.over || S.win || S.pad || S.show || S.spin) return; const p = S.P, y = Math.max(228, Math.min(H * .42, H - 400)), at = { l: { x: 60, y }, r: { x: W - 58, y: Math.max(216, Math.min(H * .42, H - 400)) }, b: { x: W / 2 - 10, y: H - 62 } };
  for (const e of S.E.filter(unseen).sort((a, b) => dist(a, p) - dist(b, p))) { const q = R.project(e.x, e.y + e.k.h * .5, e.z), a = wrap(Math.atan2(e.x - p.x, e.z - p.z) - (p.view ?? p.yaw)); if (q && Math.abs(a) < 1.2 && q.x > 40 && q.x < W - 40) continue; const k = Math.abs(a) > 2.1 ? 'b' : a > 0 ? 'l' : 'r'; if (S.dz.some(z => z.k === k)) continue; S.dz.push({ k, e, ...at[k], r: 42, near: dist(e, p) < 15 }); }
  for (const z of S.dz) { const hot = z.e.wind > 0, u = (z.near ? 1.12 : .86) * (1 + (z.near ? .09 : .04) * Math.sin(S.t * (z.near ? 11 : 6))), r = z.r * u; circle(z.x, z.y, r + 5, '#1c1410'); circle(z.x, z.y, r, hot ? '#fff' : z.near ? '#ff3a25' : '#c4402fcc'); txt(z.e.boss ? '👑' : PIC[z.e.type] || '🦖', z.x, z.y + 3, 42 * u, '#fff');
    /* the arrow round the edge shows which way he will turn */
    g.save(); g.translate(z.x, z.y); if (z.k === 'l') g.scale(-1, 1); g.strokeStyle = hot ? '#ff3a25' : '#ffe14d'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, r + 1, -2.5, -.35); g.stroke(); g.fillStyle = g.strokeStyle; g.translate(Math.cos(-.35) * (r + 1), Math.sin(-.35) * (r + 1)); g.rotate(1.3); g.beginPath(); g.moveTo(15, 0); g.lineTo(-4, -13); g.lineTo(-4, 13); g.closePath(); g.fill(); g.restore(); g.lineCap = 'butt'; } }
/* streaks at the edges while Blaze charges */
function speed() { const k = Math.min(1, S.zipT * 3); g.strokeStyle = 'rgba(255,255,255,' + .5 * k + ')'; g.lineCap = 'round'; for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283 + Math.floor(S.t * 20) * 1.7, r0 = 400 + (i * 97 + Math.floor(S.t * 20) * 53) % 90, r1 = r0 + 90 + (i % 5) * 30; g.lineWidth = 2 + i % 3; g.beginPath(); g.moveTo(W / 2 + Math.cos(a) * r0, H * .48 + Math.sin(a) * r0 * .75); g.lineTo(W / 2 + Math.cos(a) * r1, H * .48 + Math.sin(a) * r1 * .75); g.stroke(); } g.lineCap = 'butt'; }
function aimSpot() { if (touch && !tapAim() && !S.over && !S.win && !S.pad) { g.globalAlpha = .75; circle(W / 2, AIMY, 3.5, '#fff'); g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); for (const a of [0, 1, 2, 3]) { const c = Math.cos(a * PI / 2), s = Math.sin(a * PI / 2); g.moveTo(W / 2 + c * 11, AIMY + s * 11); g.lineTo(W / 2 + c * 20, AIMY + s * 20); } g.stroke(); g.globalAlpha = 1; } if (S.over || S.win || S.pad) return; const m = !touch && S.mouse, h = S.fire && S.fire.tap ? S.fire : null, t = m ? target(m.x, m.y) : (h && target(h.x, h.y)) || target(); S.sight = t; if (m) { g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(m.x, m.y, 15, 0, 7); g.moveTo(m.x - 23, m.y); g.lineTo(m.x + 23, m.y); g.moveTo(m.x, m.y - 23); g.lineTo(m.x, m.y + 23); g.stroke(); }
  if (!t) return; const q = R.project(t.x, t.aimY || t.y + t.k.h * .5, t.z); if (!q) return; const r = clamp(300 / q.d * (t.r || t.k.r), 18, 120), a = S.t * 2; g.strokeStyle = t.id ? '#ffd34d' : '#ff4a35'; g.lineWidth = 5; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(q.x, q.y, r, a + i * PI / 2, a + i * PI / 2 + .8); g.stroke(); } }
/* where to go: the nearest baddie, then the open gate */
function goal() { const p = S.P, s = S.sc; if (s.room) return found().story ? s.marks.X[0] : s.term; if (s.arena) return S.king && !S.king.gone ? S.king : null; if (S.gateOpen) return { x: 0, z: s.gate.z }; let b = null, v = 1e9; for (const e of S.E) if (!e.dead) { const d = dist(e, p); if (d < v) { v = d; b = e; } } return b; }
G.worldGoal = () => goal(); G.worldState = () => S;
/* ---------- finding the way ---------- */
/* One idea everywhere: "what am I going to, and which way". A picture of the goal sits on the edge of a round finder that turns with the
   rider, so up is always straight ahead; golden footprints on the road lead there; and tapping the finder helps more
   (littlest: Blaze walks there himself. Bigger: the whole map opens). Always on for the easy level; for the others the footprints come out when they seem lost. */
const PIC = { slime: '🟢', spider: '🕷️', tara: '🕷️', drone: '🛸', bot: '🤖', ptero: '🦅', gator: '🐊' }, goalPic = t => !t ? '' : S.sc.room ? (found().story ? '🚪' : '💻') : S.gateOpen && !S.sc.arena ? '🚪' : t.boss ? '👑' : PIC[t.type] || '🦖';
const NAV = () => { const r = S.easy ? 112 : 92; return { x: W - 74 - r, y: (S.easy ? 48 : 40) + r, r, see: S.easy ? 48 : 58 }; };
const goalCol = () => S.gateOpen ? '#7dff5a' : S.sc.room ? '#6fd6ff' : '#ff5a3a';
/* the path as a list of points a few steps apart, worked out twice a second */
function route() { const t = goal(), p = S.P; if (!t) return S.way = null; if (S.wayT && S.t - S.wayT < .5 && S.way) return S.way; S.wayT = S.t; S.gp = flow(t.x, t.z); const o = { x: p.x, z: p.z, y: 0 }, L = []; let turn = null;
  for (let i = 0; i < 26 && dist(o, t) > 4; i++) { const a = toward(o, t, S.gp); turn = turn === null ? a : turn + wrap(a - turn) * .7; o.x += Math.sin(turn) * 2.6; o.z += Math.cos(turn) * 2.6; if (S.sc.solid(o.x, o.z) && !(S.gateOpen && S.sc.big)) { o.x -= Math.sin(turn) * 2.6; o.z -= Math.cos(turn) * 2.6; turn = a; o.x += Math.sin(a) * 2.6; o.z += Math.cos(a) * 2.6; } L.push({ x: o.x, z: o.z, a: turn }); } return S.way = L; }
/* lost = not getting any nearer for a while */
function guide(dt) { const t = goal(), p = S.P; S.near = S.near ?? 1e9; if (!t || S.over || S.win || S.pad) { S.lead = 0; S.auto = false; return; } const d = (S.way ? S.way.length * 2.6 : 0) || dist(t, p); if (S.goalWas !== t) { S.goalWas = t; S.near = d; S.lost = Math.min(S.lost || 0, 4); }
  if (d < S.near - 2) { S.near = d; S.lost = Math.max(0, (S.lost || 0) - 3); } else S.lost = (S.lost || 0) + (S.calm > 1 ? dt : 0); if (S.lost > 14) S.near = d + 2; S.lead += ((S.easy || S.lost > 9 || S.auto ? 1 : 0) - (S.lead || 0)) * Math.min(1, dt * 2.5); if (!(S.lead > .02)) S.lead = S.lead || 0; if (S.lead > .02 || S.auto) route(); }
/* Blaze knows the way: he trots to the goal by himself and stops when it is close, or when a thumb takes over */
function autoRide() { const p = S.P, t = goal(); if (!S.auto) return null; if (!t || S.stick || G.keys.up || G.keys.down || G.keys.left || G.keys.right || (!S.gateOpen && !S.sc.room && dist(t, p) < 15 && clear(p, t))) { S.auto = false; return null; } if (!S.gp || !S.way) route(); const a = wrap(toward(p, t, S.gp) - p.yaw); return { t: clamp(-a * 1.8, -1, 1), f: Math.abs(a) > 1.1 ? .15 : .85 }; }
function footprints() { if (!(S.lead > .02) || !S.way || S.over || S.win) return; const p = S.P, c = S.gateOpen ? [.4, 1, .3] : [1, .78, .2]; S.way.slice(0, 13).forEach((q, i) => { if (dist(q, p) < 3.4) return; const y = S.sc.floor(q.x, q.z, 1.5); if (y > 3 || y < -1) return; const k = .55 + .45 * Math.sin(S.t * 6 - i * .8), sd = (i % 2 ? .5 : -.5), x = q.x + Math.cos(q.a) * sd, z = q.z - Math.sin(q.a) * sd; R.flat(2, x, z, 1 + k * .2, c, S.lead * (1 - i / 15) * (.45 + .5 * k), q.a, y + .1); if (i % 3 === 0) R.puff(x, y + .5, z, .9 * k, c, .22 * S.lead, true); }); }
function finder() { const s = S.sc, p = S.P, n = NAV(), t = goal(), yaw = S.cam ? S.cam.yaw : p.yaw, k = n.r / n.see, big = S.easy; if (S.over || S.win || S.pad) return;
  const at = (x, z) => { const dx = x - p.x, dz = z - p.z, c = Math.cos(yaw), q = Math.sin(yaw); return { x: -(dx * c - dz * q) * k, y: -(dx * q + dz * c) * k }; }, pin = (o, ic, sz, col, edge) => { const q = at(o.x, o.z), L = Math.hypot(q.x, q.y), m = n.r - (edge ? 4 : 12); if (L > m) { if (!edge) return; q.x *= m / L; q.y *= m / L; } if (col) circle(n.x + q.x, n.y + q.y, ic ? sz * .78 : sz, col); if (ic) txt(ic, n.x + q.x, n.y + q.y + 1, sz, '#fff'); return q; };
  g.save(); circle(n.x, n.y, n.r + 7, '#1c1410'); g.beginPath(); g.arc(n.x, n.y, n.r, 0, 7); g.clip(); g.fillStyle = s.th ? th().floor : s.space ? '#2a3440' : s.jungle ? '#33402a' : '#3a3029'; g.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
  if (!s.room) { g.translate(n.x, n.y); g.rotate(yaw - PI); g.scale(k, k); g.translate(-p.x, -p.z); g.imageSmoothingEnabled = true; g.drawImage(s.mini, -s.cols * s.cell / 2, -s.rows * s.cell / 2, s.cols * s.cell, s.rows * s.cell); } g.restore();
  g.save(); g.beginPath(); g.arc(n.x, n.y, n.r, 0, 7); g.clip(); const gr = g.createRadialGradient(n.x, n.y, n.r * .55, n.x, n.y, n.r); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.5)'); g.fillStyle = gr; g.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
  if (S.lead > .02 && S.way) S.way.forEach((q, i) => { const a = at(q.x, q.z); if (i % 2) circle(n.x + a.x, n.y + a.y, big ? 5 : 4, 'rgba(255,205,60,' + S.lead + ')'); });
  if (!big) { for (const d of S.doors) if (!d.open) pin(d, '', 4.5, '#ffd34d'); for (const o of S.obj) if (o.id === 'keg') pin(o, '', 4, '#ff2a1a88'); else if (!o.sec && dist(o, p) < 45 || (S.seen = S.seen || {})[o.id]) { (S.seen = S.seen || {})[o.id] = true; pin(o, '❓', 20); } }
  for (const i of S.items) if (i.kind === 'cell' && !(S.low && i === S.cellAt)) pin(i, '', big ? 6 : 4.5, '#5fe0ff');
  for (const f of S.F) if (!f.die) pin(f, big ? '💙' : '', big ? 20 : 5, big ? '' : '#4db2ff'); for (const e of S.E) if (!e.dead && e !== t) pin(e, '', e.boss ? 9 : 4 + e.k.need, '#ff4a35'); g.restore();
  g.beginPath(); g.arc(n.x, n.y, n.r + 3, 0, 7); g.strokeStyle = '#ffb347'; g.lineWidth = 6; g.stroke(); g.beginPath(); g.arc(n.x, n.y, n.r + 7.5, 0, 7); g.strokeStyle = '#1c1410'; g.lineWidth = 3; g.stroke();
  /* a beam of light ahead, the rider in the middle, and the goal on the edge */
  g.beginPath(); g.moveTo(n.x, n.y); g.arc(n.x, n.y, n.r * .62, -PI / 2 - .42, -PI / 2 + .42); g.closePath(); g.fillStyle = 'rgba(255,240,190,.2)'; g.fill(); const me = big ? 44 : 32; circle(n.x, n.y, me * .62, '#fff8ec'); txt('🦕', n.x, n.y + 1, me, '#fff');
  if (S.low && S.cellAt) { g.save(); const q = pin(S.cellAt, '🔋', (big ? 34 : 27) * (1 + .1 * Math.sin(S.t * 8)), '#0d4a5c', true); g.restore(); } /* running dry: the nearest fuel cell sits on the edge too */
  if (!t) return; if (!S.gp || !S.wayT || S.t - S.wayT > .5) route(); const near = dist(t, p) < 13, a = wrap((S.way && S.way.length > 2 && !near ? toward(p, t, S.gp) : Math.atan2(t.x - p.x, t.z - p.z)) - yaw), ux = -Math.sin(a), uy = -Math.cos(a), col = goalCol(), b = 1 + .1 * Math.sin(S.t * 5), R0 = n.r + 4, X = n.x + ux * R0, Y = n.y + uy * R0, sz = (big ? 27 : 21) * b;
  g.save(); g.translate(n.x, n.y); g.rotate(-a); g.beginPath(); g.moveTo(0, -R0 - sz - 13); g.lineTo(sz * .85, -R0 - sz * .35); g.lineTo(-sz * .85, -R0 - sz * .35); g.closePath(); g.fillStyle = col; g.strokeStyle = '#1c1410'; g.lineWidth = 5; g.lineJoin = 'round'; g.stroke(); g.fill(); g.restore(); circle(X, Y, sz + 3, '#1c1410'); circle(X, Y, sz, col); txt(goalPic(t), X, Y + 1, sz * 1.25, '#fff');
  if (big) { const w = S.auto ? '🦕💨' : '👆', y = n.y + n.r + 34; if (S.auto || (S.calm > 3 && S.lost > 5)) { rr(n.x - 46, y - 22, 92, 46, 20, S.auto ? '#2f8f4aee' : 'rgba(20,14,10,.75)', '#ffe14d', 3); txt(w, n.x, y + (S.auto ? 1 : 1 + 4 * Math.sin(S.t * 6)), 30, '#fff'); } } }
/* the big arrow floats over the road just ahead: point Blaze at it and go */
function arrow() { const t = goal(); if (!t || S.over || S.win || S.pad || (dist(t, S.P) < 13 && !S.sc.room)) return; if (!S.gp) route(); const a = wrap(toward(S.P, t, S.gp) - S.cam.yaw), z = S.easy ? 1.25 : 1, on = Math.abs(a) < .3; if (!S.easy && !(S.lead > .3) && on) return; S.arw = (S.arw ?? a) + wrap(a - (S.arw ?? a)) * .2; g.save(); g.translate(W / 2, S.sc.arena ? 112 : 74); g.scale(z, z * .82); g.rotate(-S.arw); g.beginPath(); g.moveTo(0, -44); g.lineTo(36, 4); g.lineTo(14, 0); g.lineTo(11, 36); g.lineTo(-11, 36); g.lineTo(-14, 0); g.lineTo(-36, 4); g.closePath(); g.lineJoin = 'round'; g.strokeStyle = '#1c1410'; g.lineWidth = 11; g.stroke(); g.fillStyle = on ? '#7dff5a' : goalCol(); g.fill(); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 2.5; g.stroke(); g.restore(); }
/* the whole map, for bigger kids: the game waits while it is open. Tap anywhere to close */
function bigMap() { const s = S.sc, p = S.P, c = found(), Z = Math.min(H - 110, 570), k = Z / (s.rows * s.cell), w = s.cols * s.cell * k, x0 = 700 - w / 2, y0 = H / 2 - Z / 2 + 14, X = x => x0 + (x + s.cols * s.cell / 2) * k, Y = z => y0 + (z + s.rows * s.cell / 2) * k; g.fillStyle = 'rgba(10,8,6,.8)'; g.fillRect(0, 0, W, H); rr(x0 - 16, y0 - 16, w + 32, Z + 32, 26, '#e9d3a2', '#1c1410', 8); g.drawImage(s.mini, x0, y0, w, Z); g.fillStyle = 'rgba(190,140,70,.22)'; g.fillRect(x0, y0, w, Z);
  const pic = (o, ic, z) => { circle(X(o.x), Y(o.z), z * .74, '#1c1410cc'); txt(ic, X(o.x), Y(o.z) + 1, z, '#fff'); }; for (const d of S.doors) if (!d.open) pic(d, '🚪', 20); if (s.big) { for (const o of S.obj) if ((S.seen || {})[o.id]) pic(o, '❓', 26); if (c.relics.length === 3 && !c.story) pic(s.door, '🔐', 30); pic({ x: 0, z: s.gate.z }, S.gateOpen ? '👑' : '🔒', 34); }
  for (const i of S.items) if (i.kind === 'cell') pic(i, '🔋', 20); for (const f of S.F) if (!f.die) pic(f, '💙', 18); for (const e of S.E) if (!e.dead) pic(e, PIC[e.type] || '🦖', e.k.big ? 30 : 22);
  const u = 1 + .12 * Math.sin(performance.now() / 160); circle(X(p.x), Y(p.z), 26 * u, '#fff'); g.save(); g.translate(X(p.x), Y(p.z)); g.rotate(PI - p.yaw); g.beginPath(); g.moveTo(0, -44); g.lineTo(13, -24); g.lineTo(-13, -24); g.closePath(); g.fillStyle = '#ffe14d'; g.strokeStyle = '#1c1410'; g.lineWidth = 5; g.stroke(); g.fill(); g.restore(); txt('🦕', X(p.x), Y(p.z) + 1, 34, '#fff'); circle(W - 60, 64, 32, '#ff5a3a'); txt('✖', W - 60, 66, 34, '#fff'); }
/* on a phone the panel shrinks so that all of it fits */
const PK = Math.min(1, (H - 8) / 640), unPad = q => ({ x: W / 2 + (q.x - W / 2) / PK, y: q.y / PK });
function padDraw() { g.fillStyle = 'rgba(6,10,14,.78)'; g.fillRect(0, 0, W, H); g.save(); g.translate(W / 2, 0); g.scale(PK, PK); g.translate(-W / 2, 0); padBody(); g.restore(); }
function padBody() { const P = S.pad, c = found(); rr(W / 2 - 330, 50, 660, 580, 34, '#24333d', P.bad > 0 ? '#ff4a35' : P.ok ? '#7dff5a' : '#6fd6ff', 7); circle(W / 2 + 290, 96, 26, '#0006'); txt('✖', W / 2 + 290, 98, 28, '#fff'); P.draw(); X.helpHand(P); }
/* the three pictures of the code, kept at the top of the screen from the moment they are found */
function clues(c) { const codes = !th(); for (let i = 0; i < 3; i++) { const h = c.relics.includes(i), x = 272 + i * 42; circle(x, 36, 18, h ? '#ffe9b0' : 'rgba(20,14,10,.62)'); txt(h ? codes ? C.symbols.find(q => q[0] === c.code[i])[1] : RL()[i][1] : '?', x, 38, h ? 20 : 22, h ? '#000' : '#c9b899'); if (h && codes) for (let d = 0; d <= i; d++) circle(x + (d - i / 2) * 8, 59, 3, '#fff'); } }


/* ---------- fingers, mouse and keys (several fingers at once) ---------- */
const WOB = 24; // how far a small finger may wobble and still count as a tap
const live = () => S && G.mode === G.modes.world && !G.overlayOpen() && !S.gone, fingers = new Map();
const inB = (q, b, m = 10) => Math.hypot(q.x - b.x, q.y - b.y) < b.r + m;
function tapFinder() { if (S.easy || S.sc.room) { S.auto = !S.auto && !!goal(); if (S.auto) { route(); G.fx('friend'); S.P.cheer = 1; } } else if (S.sc.big) { S.fire = S.stick = S.aimS = null; S.held = {}; G.keys = {}; S.map = true; G.fx('pick'); } else { S.lost = 12; } }
function setGun(i) { if (!own(i)) { if (S.t - (S.lockT ?? -9) > 2) { const k = GIFT.find(k => k.gun === i); S.lockT = S.t; G.fx('clink'); toast('🔒 ' + GUN[i].ic + '  🦖 ' + (G.prog.beat || 0) + '/' + k.n[S.easy ? 0 : 1]); } return; } if (S.gun !== i) { S.gun = i; G.fx('clink'); } }
const swapGun = () => { for (let i = 1; i < 3; i++) if (own((S.gun + i) % 3)) return setGun((S.gun + i) % 3); };
G.cv.addEventListener('pointerdown', e => { if (!live()) return; const q = G.canvasXY(e); touch = PAD || e.pointerType !== 'mouse'; if (touch) typed = false; if (S.map) { S.map = false; G.fx('clink'); return; } if (q.x > W - 66 && q.y < 64) return; if (!S.pad && !S.show) { const z = (S.dz || []).find(z => Math.hypot(q.x - z.x, q.y - z.y) < z.r + 14); if (z) return spin(z.e); } if (!S.pad && !S.over && !S.win && Math.hypot(q.x - NAV().x, q.y - NAV().y) < NAV().r + 12) return tapFinder(); if (S.pad) return padTap(unPad(q));
  if (S.show) return; if (guns() && inB(q, B.gun, 6)) return swapGun(); if (inB(q, B.run, 8)) return charge(); if (inB(q, B.pow, 6)) { const w = power(); if (w) return w.c.go(); }
  if (S.hand && inB(q, B.hand, 14)) return useHand(); if (S.night > .3 && G.prog.torch > 0 && !S.easy && inB(q, B.light, 10)) return swapLight();
  const F = { k: '', x: q.x, y: q.y, x0: q.x, y0: q.y, t: S.t, far: 0 }; fingers.set(e.pointerId, F);
  if (diving() && inB(q, B.dive)) { F.k = 'dive'; S.held.dive = true; } else if (can('fly') && inB(q, B.fly)) { F.k = 'fly'; S.held.fly = true; }
  else if ((S.easy || !touch || !tapAim()) && inB(q, B.fire, 18)) { F.k = 'fire'; S.fire = { id: e.pointerId }; if (touch && tapAim()) tapShot(); if (touch && !tapAim()) S.aimS = { id: e.pointerId, ox: q.x, oy: q.y, x: q.x, y: q.y }; }
  else if (touch && q.x < W * .45 && !S.stick && (!tapAim() || q.y > H * .42)) { F.k = 'stick'; const x = Math.max(q.x, 70), y = Math.min(q.y, H - 70); S.stick = { id: e.pointerId, ox: x, oy: y, x: q.x, y: q.y }; }
  else if (touch) { F.k = 'look'; if (tapAim() && !S.over && !S.win && target(q.x, q.y)) { F.shot = true; tapShot(q.x, q.y); } } else { F.k = 'aim'; S.fire = { id: e.pointerId, x: q.x, y: q.y }; } });
/* every tap is a shot. It goes off the moment the finger lands on a baddie, and up to three quick taps wait their turn while a slow gun loads */
function tapShot(x, y) { S.taps = S.taps || []; if (S.taps.length < 3) S.taps.push({ x, y, t: S.t }); if (x !== undefined) (S.rip = S.rip || []).push({ x, y, t: 0 }); }
/* tap players: a finger that rests on the screen keeps shooting at that spot, and can be slid onto the next baddie */
function holds() { if (!touch || !tapAim() || S.pad || S.over || S.show) return; for (const [id, F] of fingers) if (F.k === 'look' && !F.aim && F.far < WOB && S.t - F.t > .13 && !S.fire) { F.aim = true; F.n = S.shotN || 0; S.fire = { id, x: F.x, y: F.y, tap: true }; } }
/* sliding a finger on the empty right side looks around too. It also works while holding the rocket, so one thumb can do both */
function drag(F, q) { const dx = q.x - F.x, dy = q.y - F.y; F.x = q.x; F.y = q.y; F.far = Math.max(F.far, Math.hypot(q.x - F.x0, q.y - F.y0)); if (F.far < WOB) return; const p = S.P; p.view = wrap((p.view ?? p.yaw) - dx * .0052); p.look = clamp(p.look - dy * .0042, -.55, 1.05); S.lookT = S.aimT = S.t; S.held.look = true; }
/* a stick's middle follows the thumb when it slides too far, so a thumb never runs out of stick */
function follow(k, q, m) { k.x = q.x; k.y = q.y; const dx = k.x - k.ox, dy = k.y - k.oy, L = Math.hypot(dx, dy); if (L > m) { k.ox = k.x - dx / L * m; k.oy = k.y - dy / L * m; } }
G.cv.addEventListener('pointermove', e => { if (!S) return; const q = G.canvasXY(e), F = fingers.get(e.pointerId), k = F && F.k; if (e.pointerType === 'mouse' && !PAD) { S.mouse = q; touch = false; } if (touch && F && !F.aim && live() && (k === 'look' || k === 'fly')) drag(F, q); if (F && F.aim && S.fire && S.fire.id === e.pointerId) { S.fire.x = q.x; S.fire.y = q.y; } if (k === 'fire' && S.aimS && S.aimS.id === e.pointerId) follow(S.aimS, q, 84); if (k === 'stick' && S.stick) { S.stick.far = Math.max(S.stick.far || 0, Math.hypot(q.x - F.x0, q.y - F.y0)); follow(S.stick, q, STK.r * .85); } if (k === 'aim' && S.fire) { S.fire.x = q.x; S.fire.y = q.y; } });
for (const ev of ['pointerup', 'pointercancel']) G.cv.addEventListener(ev, e => { const F = fingers.get(e.pointerId); fingers.delete(e.pointerId); if (!S) return; if (F && (F.k === 'fly' || F.k === 'dive')) S.held[F.k] = false; if (F && F.k !== 'stick') S.held.look = false;
  if (F && F.k === 'stick') F.far = Math.max(F.far, S.stick ? S.stick.far || 0 : 0);
  if (F && touch && tapAim() && !F.shot && (F.k === 'look' || F.k === 'stick') && F.far < WOB && (F.aim ? (S.shotN || 0) === F.n : S.t - F.t < .45) && ev === 'pointerup' && live() && !S.pad && !S.over) tapShot(F.x0, F.y0); // a quick tap: one shot, right there
  if (S.aimS && S.aimS.id === e.pointerId) S.aimS = null; if (S.stick && S.stick.id === e.pointerId) S.stick = null; if (S.fire && S.fire.id === e.pointerId) S.fire = null; });
addEventListener('keydown', e => { if (!live() || S.pad) return; typed = true; if ('123'.includes(e.key)) setGun(+e.key - 1); const k = e.key.toLowerCase(); if (k === 'r') roar(); if (k === 'g') shieldUp(); if (k === 't') callHerd(); if (k === 'y') X.slow(); if (k === 'u') X.saucer(); if (k === 'n') X.nova(); if (k === 'e') useHand(); if (k === 'q') charge(); if (k === 'x') spin(lurker()); if (k === 'l') swapLight(); if (k === 'm') { if (S.map) S.map = false; else tapFinder(); } if (k === 'f' || k === 'shift') S.keyFly = true; if (k === 'c') S.keyDive = true; if (k === 'i') S.keyLook = 1; if (k === 'k') S.keyLook = -1; });
addEventListener('keyup', e => { if (!S) return; const k = e.key.toLowerCase(); if (k === 'f' || k === 'shift') S.keyFly = false; if (k === 'c') S.keyDive = false; if (k === 'i' || k === 'k') S.keyLook = 0; });
function letGo() { G.keys = {}; fingers.clear(); if (S) { S.taps = []; S.spin = null; S.fire = S.stick = S.aimS = null; S.held = {}; S.keyFly = S.keyDive = false; S.keyLook = 0; } }
addEventListener('blur', letGo); document.addEventListener('visibilitychange', letGo); G.$('pauseBtn').addEventListener('click', letGo); G.worldHand = () => useHand();
G.worldRun = () => charge(); G.worldSpin = e => spin(e || lurker()); G.worldLurker = () => lurker(); G.worldTouch = v => { touch = v; }; G.worldPrize = () => nextPrize(); G.GUNS = GUN; G.worldRoar = roar; G.worldShield = shieldUp; G.worldHerd = callHerd; G.worldB = B; G.worldPower = power; G.worldNav = NAV; G.worldRoute = route; G.worldHitFriend = hitFriend; G.worldGun = setGun; G.worldPad = padTap;

G.K = { project: (x, y, z) => R.project(x, y, z), GUN, KIND, B, POWER, talk, toast, say, sayNow, spawn, hurt, hurtKing, ouch, kill, drop, bit, burst, smoke, shake, near, dist, wrap, sees, clear, clear2, push, ground, flow, toward, turnTo, level, webShot, found, everyone, saveAll, letGo, giveTorch, ready, at, need, own, can, inB, ice: () => ICE(), J: () => J, Q: () => Q }; // for modes/beyond.js
G.modes.world = { music: 'none', ownSpace: true, keepTalk: true, captionTop: 118, start, update, draw, press() {}, release() {},
  repeat() { if (!S) return; if (S.pad) return sayNow(S.pad.say || 'door_code'); if (S.sc.room) return sayNow(found().story ? 'vault_exit' : 'vault_go'); if (S.king) return sayNow('boss_' + S.king.phase); sayNow(S.gateOpen ? 'gate_open' : 'city_goal'); } };
})();
