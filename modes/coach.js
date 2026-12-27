'use strict';
/* coach.js: the quiet hand behind the ride. It makes the game grow with the player:
     grit   how hard the fights are. It goes up with clean wins and down with knocks, a little at a time, and nobody is told
     talk   which tips a player has already heard. Each one is said a few times ever, then a sound does the job
     pace   one big moment at a time, with a hush and a heartbeat before it, and quiet riding in between
   world.js and beyond.js call in here through G.X. */
(() => {
const { W, H, g, clamp, rnd, pick } = G, X = G.X, PI = Math.PI;
const { talk, spawn, drop, bit, burst, smoke, shake, near, dist, wrap, sees, push, everyone, ready } = G.K;
let S = null; const lerp = (a, b, k) => a + (b - a) * k, idle = () => !S.over && !S.pad && !S.show && !S.win;

/* ---------- aiming: tap the screen, or the aim stick for older players ---------- */
/* 'auto' goes by age: the stick comes in at 7. A grown-up can choose for everybody on this device (⚙️ Grown-ups) */
G.aimStick = () => { if (G.isEasy()) return false; const a = G.settings.aim || 'auto'; return a === 'stick' || (a === 'auto' && G.ageOf() >= 7); };

/* ---------- how hard is it? ---------- */
const TOP = () => S.easy ? 4 : 10, first = () => G.isEasy() ? 0 : G.ageOf() >= 7 ? 4 : 2;
const world = () => Math.max(0, G.C.levels.findIndex(l => l.id === S.world));
/* S.k: 0 is the gentlest, 1 the hardest. Later worlds start a little higher. The easy level never gets past .35 */
const setK = () => { const q = G.prog.grit ?? first(); S.k = S.easy ? clamp(q / 10, 0, .35) : clamp((q + world() * .45) / 10, 0, 1); };
const grow = n => { for (const q of everyone()) q.grit = clamp((q.grit ?? first()) + n, 0, TOP()); setK(); };
X.tough = (a, b) => lerp(a, b, S ? S.k : .3);
X.beat = e => { if (!e.mini) grow(S.easy ? .05 : .09); };
X.knock = () => grow(-.22);
X.lost = () => { grow(-1.5); G.saveProg(); };
X.won = hits => { grow(hits < 3 ? .8 : hits > 7 ? -.3 : .3); };
/* from the middle of the scale, quick little baddies learn to run round behind you. Only once the player knows how to spin */
X.wake = e => { if (!S.easy && !e.k.big && !e.k.flies && ['raptor', 'spider', 'bot', 'gator'].includes(e.type) && (G.prog.spins || 0) > 2 && S.k > .3 && Math.random() < S.k * .7) { e.side = Math.random() < .5 ? -1 : 1; e.sideT = 3.6; } };
X.flank = (e, dir, d, dt) => { if (!e.side || (e.sideT -= dt) <= 0 || d > 16 || d < 4.5) return dir; const p = S.P, a = Math.abs(wrap(Math.atan2(e.x - p.x, e.z - p.z) - (p.view ?? p.yaw))); return a > 2.3 ? dir : wrap(dir + e.side * 1.1); };

/* ---------- lines that have been learned ---------- */
/* how often a tip is said to each player, ever. Anything not listed: 3. Lines that carry the story don't come through here */
const TIMES = { seen_friend: 2, hit_friend: 2, hit_friend_easy: 3, clue_climb: 2, clue_water: 2, clue_door: 2, web_drop: 2, sky: 2, webbed: 2, warp: 2, nap: 2, gator: 2, vent: 2, falling: 2, junk: 2, junk_find: 2, fallout: 4, low_hearts: 4, city_go: 2, boss_go: 2, dead: 3, gate_open: 9, egg_all: 9, egg_more: 4, think_c: 3 };
/* what somebody who has already played knows by now */
const KNOWN = ['seen_friend', 'hit_friend', 'hit_friend_easy', 'clue_climb', 'clue_water', 'clue_door', 'low_hearts', 'sky', 'dead', 'city_go', 'vent', 'falling'];
const base = k => k.replace(/_[jbsnc]$/, ''), book = () => { const q = G.prog; if (!q.heard) { q.heard = {}; if ((q.beat || 0) >= 10) for (const k of KNOWN) q.heard[k] = 9; } return q.heard; };
X.known = k => { const n = book()[k] || 0, most = k.startsWith('great') ? 99 : TIMES[k] ?? TIMES[base(k)] ?? 3; if (n < most) return false;
  if (base(k) === 'hit_friend') { S.oops = (S.oops || 0) + 1; return S.oops % 5 !== 0; } return true; }; // still hitting friends? One reminder
X.heard = k => { const b = book(); b[k] = (b[k] || 0) + 1; G.saveProg(); };
/* the hello at the start of a place: twice, then straight into the ride. The 🔊 button still says it */
X.hello = k => { const v = G.vkey(k); if (X.known(v)) { if (G.pendingSay) G.sayNow(); return; } X.heard(v); G.sayNow(v); };

/* ---------- one big moment at a time ---------- */
/* hush(T, then): the music drops away, a heart beats faster and faster, the edges go dark. Then it happens */
const clear = gap => S.t - (S.bigT ?? -20) > gap;
X.may = gap => !S.omen && clear(gap) && idle() && (S.calm || 0) > 2.5 && S.t > 20;
X.hush = (T, then) => { S.bigT = S.t; S.omen = { t: 0, T, b: 0, then, sc: S.sc }; };
function omen(dt) { const o = S.omen; S.dark = clamp((S.dark || 0) + (o ? dt / 1.6 : -dt / 1.2), 0, 1); G.quieter = 1 - .85 * S.dark; if (!o || S.pad || S.show) return; o.t += dt; const u = o.t / o.T;
  if ((o.b -= dt) <= 0) { o.b = lerp(1.05, .48, u); G.fx('heart'); if (u > .5) shake(.12); } if (o.t >= o.T) { S.omen = null; S.bigT = S.t; if (idle() && o.sc === S.sc) o.then(); } }

/* somebody is close, awake or not, and out of sight: a few heartbeats, once for each of them */
function dread(dt) { if (S.easy || S.omen || (S.calm || 0) < 5 || S.t < 25 || (S.dreadT = (S.dreadT || 0) - dt) > 0) return; const p = S.P; const e = S.dreadE || S.E.find(e => !e.dead && !e.boss && !e.awake && !e.felt && dist(e, p) < 21 && !sees(e, p)); if (!e) { S.dreadT = .6; return; }
  e.felt = (e.felt || 0) + 1; S.dreadE = e.felt < 4 && !e.dead && !e.awake ? e : null; G.fx('heart'); S.dreadT = S.dreadE ? .95 : 9; }

/* half way through a world, once the player is good at this: a pack that comes from behind */
const PACK = { city: 'raptor', jungle: 'spider', base: 'bot', sewer: 'spider', nuke: 'raptor', core: 'bot' };
function ambush() { const s = S.sc; if (S.easy || S.packed || S.k < .3 || (G.prog.spins || 0) < 3 || S.gateOpen || S.kills < S.need * .5 || !X.may(30)) return; S.packed = true;
  X.hush(4.6, () => { const p = S.P, vw = p.view ?? p.yaw, L = []; for (let r = 1; r < s.rows - 1; r++) for (let c = 1; c < s.cols - 1; c++) { if (s.ch(c, r) !== '.' || s.wall(c, r)) continue; const q = s.xz(c, r), d = dist(q, p); if (d > 13 && d < 26) L.push({ ...q, v: Math.cos(Math.atan2(q.x - p.x, q.z - p.z) - vw) * 14 + d }); }
    L.sort((a, b) => a.v - b.v).slice(0, S.k > .6 ? 3 : 2).forEach(q => { const e = spawn(PACK[S.world] || 'raptor', q.x, q.z); e.awake = true; e.mini = true; X.wake(e); smoke(q.x, .5, q.z, 7); }); G.fx('snarl'); G.fx('snarl', .25); }); }

/* loose rocks: a creak and a trickle of dust overhead first, then they fall. Each place only does it now and then */
X.rocks = zones => { const p = S.P; if (p.y > 2 || S.t < 25 || !idle()) return; const z = zones.find(z => dist(z, p) < 13); if (!z) return; const used = S.fell = S.fell || new Map(); if (S.t - (used.get(z) ?? -99) < 80 || !clear(22) || S.omen || S.creak) return; used.set(z, S.t); S.bigT = S.t; S.creak = { t: 0, n: S.easy ? 1 : S.k > .55 ? 3 : S.k > .3 ? 2 : 1 }; G.fx('creak'); };
function creak(dt) { const c = S.creak, p = S.P; if (!c) return; c.t += dt; if (Math.random() < dt * 16) bit(p.x + Math.sin(p.yaw) * p.v * .6 + rnd(-2.5, 2.5), p.y + rnd(8, 12), p.z + Math.cos(p.yaw) * p.v * .6 + rnd(-2.5, 2.5), { vy: -2, g: 7, life: 1.4, s0: .22, s1: .1, c: [.62, .54, .42], a: .8, add: false }); if (c.t < (S.easy ? 2.4 : 1.8)) return; S.creak = null;
  for (let i = 0; i < c.n; i++) { const k = i ? 3.2 : 1.2, x = p.x + Math.sin(p.yaw) * p.v * .5 + rnd(-k, k), z = p.z + Math.cos(p.yaw) * p.v * .5 + rnd(-k, k); if (!S.sc.solid(x, z)) S.rocks.push({ x, z, y: 16, vy: 0, s: 1.7, big: true, wait: (S.easy ? 1.5 : X.tough(1.2, .75)) + i * .45 }); } G.fx('warn'); talk('falling', 30); }

/* ---------- joining in ---------- */
const start = X.start, update = X.update, look = X.look, hud = X.hud;
X.start = s => { S = s; setK(); start(s); G.quieter = 1; };
X.update = dt => { update(dt); omen(dt); if (!S.sc.big || S.over) return; creak(dt); dread(dt); ambush(); };
X.look = (e, o) => { look(e, o); };
X.hud = () => { const k = S.dark || 0; if (k > .01) { const q = g.createRadialGradient(W / 2, H * .46, H * (.62 - .16 * k), W / 2, H * .46, W * .62); q.addColorStop(0, 'rgba(4,2,10,0)'); q.addColorStop(1, 'rgba(4,2,10,' + .8 * k + ')'); g.fillStyle = q; g.fillRect(0, 0, W, H); } hud(); };
})();
