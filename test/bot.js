'use strict';
/* bot.js (loaded with ?test=1): a robot player. It drives Blaze to the arrow, shoots, solves the puzzles and beats the king, faster than real time.
     G.botStart({ who: 'Felix', skill: 1, secrets: true })  then read window.__bot
   It never touches the family's real progress. Also counts any spoken line that has no text. */
(() => {
const errors = [], asked = new Set(), noText = new Set();
addEventListener('error', e => errors.push(e.message + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno));
const say0 = G.say; G.say = (...k) => { k.flat().filter(Boolean).forEach(x => { asked.add(x); if (!G.lineText(x)) noText.add(x); }); return say0(...k); };
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), wait = ms => new Promise(r => setTimeout(r, ms));
const vis = id => !G.$(id).classList.contains('hidden');
function go(S, x, z, stop) { // steer with the same keys a child uses
  const p = S.P, d = Math.hypot(x - p.x, z - p.z), K = G.keys; if (!S.bf || S.bfk !== (x | 0) + ',' + (z | 0) || S.t - S.bft > .5) { S.bf = G.worldFlow(x, z); S.bfk = (x | 0) + ',' + (z | 0); S.bft = S.t; }
  const a = wrap(G.worldToward(p, { x, z }, S.bf) - p.yaw); K.left = a > .12; K.right = a < -.12; K.up = d > stop && Math.abs(a) < .9; K.down = false; for (const L of S.sc.lasers || []) if (Math.abs(p.x - L.x) < 4.5 && Math.abs(p.z - L.z) < 5 && Math.abs(p.z - L.z) > 1.4 && (L.on || L.pre) && Math.cos(p.yaw) * (L.z - p.z) > 0) { K.up = false; if (Math.abs(p.z - L.z) < 2.6) K.down = true; return d; }
  if (S.bx !== undefined && K.up && Math.hypot(p.x - S.bx, p.z - S.bz) < .02) S.bs = (S.bs || 0) + 1; else S.bs = Math.max(0, (S.bs || 0) - .2); S.bx = p.x; S.bz = p.z; if (S.bs > 25) { S.bback = 40; S.bs = 0; } if (S.bback > 0) { S.bback--; K.up = false; K.down = true; K.left = true; K.right = false; }
  return d;
}
function think(S, o) {
  const p = S.P, K = G.keys; K.act = false; if (S.over || S.win) return;
  if (S.pad) { K.up = K.left = K.right = false; if (S.pad.bad > 0 || S.pad.ok) return; const c = G.prog[S.world].code, w = c[S.pad.seq.length], i = G.C.symbols.findIndex(s => s[0] === w), t = G.worldTile(i); return G.worldPad({ x: t.x + 20, y: t.y + 20 }); }
  if (S.sc.room) { const t = G.worldGoal(); go(S, t.x, t.z, t === S.sc.term ? 4.6 : 0); K.act = !!S.sight; return; }
  const foe = S.E.filter(e => !e.dead).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
  const nd = e => e.boss ? e.phase : e.k ? e.k.need : e.need;
  if (S.sight && Math.random() < o.skill) { if (!S.easy) G.worldGun(nd(S.sight)); K.act = true; } else if (S.sight) K.act = true;
  if (S.sc.arena) { const k = S.king; if (!k || k.gone) return; S.keyFly = S.waves.some(w => { const d = Math.hypot(w.x - p.x, w.z - p.z) - w.r; return d > -2 && d < 7; }); if (S.herd >= 1 && G.prog.herd && Math.random() < .02) G.worldHerd(); if (k.y > 3) p.look += (.4 - p.look) * .2, S.lookT = S.t; if (k.st === 'aim' || k.st === 'dash') { const a = k.yaw + Math.PI / 2 * (Math.sin(Math.atan2(p.x - k.x, p.z - k.z) - k.yaw) > 0 ? 1 : -1); return go(S, Math.max(-22, Math.min(22, p.x + Math.sin(a) * 9)), Math.max(-22, Math.min(22, p.z + Math.cos(a) * 9)), 0); } if ((k.st === 'crouch' || k.st === 'air') && Math.random() < o.skill) { const a = Math.atan2(p.x - k.to.x, p.z - k.to.z) + .7; return go(S, Math.max(-24, Math.min(24, k.to.x + Math.sin(a) * 14)), Math.max(-24, Math.min(24, k.to.z + Math.cos(a) * 14)), 1); } go(S, k.x, k.z, 15); return; }
  if (foe) { const w = Math.atan2(foe.y + foe.k.h * .55 - p.y - 3.5, Math.max(4, Math.hypot(foe.x - p.x, foe.z - p.z))); p.look += (Math.max(-.4, Math.min(1, w)) - p.look) * .2; S.lookT = S.t; } // looks up at the flying ones
  if (S.bfoe && S.bfoe.dead) S.bfoe = null; if (!S.bfoe && foe && Math.hypot(foe.x - p.x, foe.z - p.z) < 24) S.bfoe = foe; if (S.bfoe) { const foe = S.bfoe; // sticks with one baddie
    go(S, foe.x, foe.z, 11); return; }
  const c = G.prog[S.world]; if (o.secrets && !c.story) { const ob = S.obj[0], rl = S.items.find(i => i.kind === 'relic');
    if (rl && !S.obj.some(x => (x.id === 'wall' && rl.id === 0) || (x.id === 'fire' && rl.id === 1))) return go(S, rl.x, rl.z, 0);
    if (ob) { const t = ob.id === 'crane' ? [ob.x, ob.z + 9] : [ob.x, ob.z + 10]; if (go(S, ob.x, ob.z, S.sight !== ob ? 4 : ob.id === 'crane' ? 12 : 10) < 13) { S.sight === ob || 0; } return; }
    return go(S, S.sc.door.x + 2, S.sc.door.z, .5); }
  const t = G.worldGoal(); if (t) go(S, t.x, t.z, S.gateOpen ? 0 : 9);
}
G.botStart = async (o = {}) => {
  o = { who: 'Felix', skill: .9, secrets: true, max: 900, ...o }; const B = window.__bot = { running: true, sec: 0, deaths: 0, log: [], errors, noText };
  ['menu', 'agePick', 'settings', 'share', 'card'].forEach(id => G.$(id).classList.add('hidden')); const [n, age] = o.who.split(':'); G.saveProg = () => {}; G.tick = () => {}; G.settings.quiet = true; G.settings.limit = 0; G.keys = {}; G.speaking = () => false; // faster than speech, so never wait for a line to finish
  if (n === 'Team') { G.coop = {}; for (const k of G.KIDS) G.coop[k] = G.blank(); G.player = G.KIDS[0]; G.prog = G.coop[G.player]; } else { G.coop = null; G.player = n; G.prog = G.blank(); G.prog.age = +age || 0; }
  for (const q of G.coop ? Object.values(G.coop) : [G.prog]) { q.unlocked = o.level || 0; if (o.level > 0) q.roar = true; if (o.level > 1) q.shield = true; } G.startLevel(o.level || 0); const wid = G.C.levels[o.level || 0].id; let last = '', minHp = 9, hits = 0, php = 6;
  try { while (B.sec < o.max && (G.run || vis('card'))) {
    if (vis('card')) { const t = G.$('cardTitle').textContent + ' ' + G.$('cardBig').textContent.replace(/\n/g, ' '); B.log.push(Math.round(B.sec) + 's card ' + t); if (t.startsWith('💥')) B.deaths++; G.$('cardBtn').click(); continue; }
    const S = G.worldState(); if (!S || G.mode !== G.modes.world) break;
    for (let i = 0; i < 60; i++) { if (S.gone || vis('card')) break; think(S, o); G.mode.update(1 / 30); if (S.P.hp < php) hits++; php = S.P.hp; if (S.sight === undefined || i % 6 === 0) G.mode.draw(); B.sec += 1 / 30; }
    const s = S.sc.name + (S.gateOpen ? '+gate' : ''); if (s !== last) { last = s; B.log.push(Math.round(B.sec) + 's ' + s + ' kills ' + S.kills + ' hp ' + S.P.hp + ' coins ' + G.prog.coins + ' guns ' + (G.prog.guns || [])); } B.now = s + ' ' + Math.round(S.P.x) + ',' + Math.round(S.P.z) + ' kills ' + S.kills + ' hp ' + S.P.hp + (S.king ? ' king ' + S.king.hp.toFixed(1) + '/' + S.king.phase : '') + ' coins ' + G.prog.coins;
    await wait(0); } } catch (e) { errors.push(e.stack.slice(0, 400)); }
  G.keys = {}; B.hits = hits; B.finished = !G.run; B.stars = G.prog.stars; B.city = G.prog[wid]; B.guns = G.prog.guns; B.asked = asked.size; B.noText = [...noText]; B.running = false; return B;
};
/* G.moves(): puts Blaze at each kind of place and checks that climbing, ramps, bridges, swimming, diving, flying, doors and looking up all work */
G.moves = (who = 'Felix', level = 0) => {
  G.saveProg = () => {}; G.tick = () => {}; G.settings.quiet = true; ['menu', 'agePick', 'settings', 'share', 'card', 'pause'].forEach(id => G.$(id).classList.add('hidden')); G.coop = null; G.player = who; G.prog = G.blank(); G.prog.unlocked = 2; G.startLevel(level); if (vis('card')) G.$('cardBtn').click(); if (!G.worldState()) G.nextStep();
  const S = G.worldState(), p = S.P, s = S.sc, out = {}, cell = s.cell; S.E = []; let top = -99, low = 99;
  const go = (sec, keys = {}, each) => { top = -99; low = 99; for (let i = 0; i < sec * 30; i++) { G.keys = { ...keys }; S.keyFly = !!keys.fly; S.keyDive = !!keys.dive; S.keyLook = keys.look || 0; if (!keys.raw) { p.hp = 6; p.inv = 1; } S.rocks = []; G.mode.update(1 / 30); G.mode.draw(); G.$('card').classList.add('hidden'); top = Math.max(top, p.y); low = Math.min(low, p.y); if (each && each()) return true; } return false; };
  const put = (c, r, yaw) => { const q = s.xz(c, r); Object.assign(p, { x: q.x, z: q.z, lx: q.x, lz: q.z, yaw, v: 0, vy: 0, y: s.floor(q.x, q.z), on: true, fuel: 1, dry: false, wet: false, look: 0 }); S.cam = null; }, r1 = v => Math.round(v * 10) / 10;
  const test = (n, ok, info) => { out[n] = (ok ? 'ok ' : 'FAIL ') + info; };
  s.climbs.forEach((k, i) => { const a = Math.atan2(-k.nx, -k.nz), q = s.cr(k.x + k.nx * 3, k.z + k.nz * 3); put(q.c, q.r, a); const ok = go(6, { up: true }, () => p.on && p.y > k.h - .5); test('climb ' + i, ok, 'to ' + r1(p.y) + ' of ' + k.h); });
  const inWall = l => l.filter(q => s.solid(q.x, q.z)).map(q => (q.type || '') + r1(q.x / cell + s.cols / 2) + ',' + r1(q.z / cell + s.rows / 2)); { const b = [...inWall(s.spawns), ...inWall(s.friends), ...inWall(s.fallZones), ...inWall(s.webs), ...inWall(s.pits)]; test('nothing inside a wall', !b.length, b.join(' ')); }
  if (level === 2) {
    put(8, 8, Math.PI / 2); go(3, { up: true }); test('ramp north', top > 5.8, r1(top)); put(10, 7, Math.PI / 2); go(3, { up: true }); test('bridge over lava', low > 5.5, r1(low) + ' col ' + r1(p.x / cell + s.cols / 2)); put(14, 15, 0); go(3, { up: true }); test('ramp south', top > 5.8, r1(top)); put(12, 17, -Math.PI / 2); go(2, { up: true }); test('bridge south', low > 5.5, r1(low));
    put(7, 10.5, Math.PI / 2); go(4, { dive: true }); test('dive', p.y < -8, r1(p.y)); go(4); test('float up', p.y > -2.6, r1(p.y)); p.yaw = Math.PI; go(16, { up: true }, () => p.on && p.y === 0); test('climb out', p.y === 0, r1(p.y));
    for (const [c, r, a] of [[4, 6, 0], [3, 9, Math.PI], [8, 7, -Math.PI / 2], [11, 8, Math.PI / 2], [10, 5, Math.PI]]) { put(c, r, a); p.safe = null; go(.2); go(1.6, { up: true }, () => p.hop); const burnt = !!p.hop; go(2.5); const q = s.cr(p.x, p.z); test('lava ' + c + ',' + r, burnt && p.y === 0 && s.ch(q.c, q.r) !== 'l', burnt + ' out at ' + q.c + ',' + q.r + ' y ' + r1(p.y)); }
    s.lasers.forEach((L, i) => { S.over = 0; p.hp = 6; p.inv = 0; const q = s.cr(L.x, L.z); put(q.c, q.r, 0); p.z = L.z; let hurt = false; go(5, { raw: 1 }, () => { p.z = L.z; p.x = L.x; p.kz = 0; hurt = hurt || p.hp < 6; return hurt; }); const lowHit = hurt; p.hp = 6; p.inv = 0; hurt = false; p.y = 4; p.vy = 0; go(5, { raw: 1 }, () => { p.x = L.x; p.z = L.z; p.y = 4; p.vy = 0; hurt = hurt || p.hp < 6; }); test('laser ' + i, lowHit && !hurt, 'hits low ' + lowHit + ', high ' + hurt); }); p.hp = 6; S.over = 0;
    G.prog.herd = true; S.herd = 1; put(12, 12, Math.PI / 2); G.worldHerd(); test('stampede', S.stam.length === 7, S.stam.length + ''); go(3.2); test('stampede ends', !S.stam.length, '');
  } else if (level === 1) {
    put(12, 8, -Math.PI / 2); go(3, { up: true }); test('ramp north', top > 5.8, r1(top)); put(9, 8, 0); go(2.3, { up: true }); test('rope bridge over the river', low > 5.5, 'lowest ' + r1(low) + ' ended row ' + r1(p.z / cell + s.rows / 2)); put(14, 16, -Math.PI / 2); go(3, { up: true }); test('ramp south', top > 5.8, r1(top)); put(13, 15, Math.PI / 2); go(2, { up: true }); test('rope bridge', low > 5.5, r1(low));
    put(7, 9.5, Math.PI / 2); go(4, { dive: true }); test('dive', p.y < -8, r1(p.y)); go(4); test('float up', p.y > -2.6, r1(p.y)); go(16, { up: true }, () => p.on && p.y === 0); test('climb out', p.y === 0, r1(p.y));
    s.pits.forEach((q, i) => { q.open = q.hurt = false; put(q.c, q.r0, 0); const open0 = q.open; go(1); const fell = low < -4; go(4.5); test('pit ' + i, !open0 && q.open && fell && p.y === 0 && Math.hypot(p.x - q.x, p.z - q.z) > q.r, 'low ' + r1(low) + ' out at ' + r1(Math.hypot(p.x - q.x, p.z - q.z))); });
    put(4, 6, 0); go(.3); test('sticky web', S.webT > 0, r1(S.webT)); G.prog.shield = true; S.shield = 1; G.worldShield(); test('shield', S.guard > 5, r1(S.guard));
    { put(9, 13.2, 0); const e = { ...s.friends[0] }; for (const [g, n] of [[0, 'explode'], [1, 'freeze'], [2, 'melt'], [2, 'vaporise']]) { const f = S.F[g === 2 && n === 'vaporise' ? 3 : g]; f.love = 0; G.worldHitFriend(f, g); go(3.5); test('friend ' + n, who === 'Remi' ? !f.die : f.die && f.die.gone, f.die ? f.die.k : 'unhurt'); } go(24); test('friends come back', S.F.every(f => !f.die), ''); }
  } else {
  put(6, 12, -Math.PI / 2); go(3, { up: true }); test('ramp west', top > 5.8, r1(top)); put(12, 14, 0); go(3, { up: true }); test('ramp south', top > 5.8, r1(top));
  put(3, 13, 0); go(2.2, { up: true }); test('bridge', low > 5.5, 'lowest ' + r1(low) + ' ended z ' + r1((p.z / cell + s.rows / 2)));
  put(12, 9.6, -Math.PI / 2); go(1.6, { up: true }); test('hill', top > 2, r1(top));
  put(13, 4, Math.PI / 2); go(3, { up: true }); test('float', p.wet && p.y > -3, r1(p.y)); put(15.5, 4, Math.PI / 2); go(4, { dive: true }); test('dive', p.y < -8.5, r1(p.y)); go(4); test('float up', p.y > -2.6, r1(p.y)); go(5, { up: true }, () => p.on && p.y === 0); test('climb out', p.y === 0, r1(p.y) + ' at col ' + r1(p.x / cell + s.cols / 2)); }
  const OP = level === 2 ? [11, 13] : [9.5, 14]; put(...OP, 0); go(2, { fly: true }); const h = p.y; test('fly', h > 8, r1(h)); go(4); test('soft landing', p.y <= .1, r1(p.y)); go(9, { fly: true }); test('fuel', who === 'Remi' ? top > 20 : p.fuel < .5, 'top ' + r1(top));
  put(...OP, 0); go(1.5, { look: 1 }); test('look up', p.look > .9, r1(p.look)); go(2, { look: -1 }); test('look down', p.look < -.4, r1(p.look));
  for (const d of S.doors) { const q = s.cr(d.x + d.nx * 3, d.z + d.nz * 3); put(q.c, q.r, Math.atan2(-d.nx, -d.nz)); go(.3); const seen = S.hand === d; G.worldHand(); go(2, { up: true }); test('door ' + d.kind, seen && d.open && Math.hypot(p.x - d.cx, p.z - d.cz) < 4.5, seen + ''); S.E = []; }
  test('eggs', s.eggs.length === 5, s.eggs.map(q => r1(s.floor(q.x, q.z))).join()); test('errors', !errors.length, errors.join('|').slice(0, 500)); G.keys = {}; S.keyFly = S.keyDive = false; return out;
};
G.unasked = () => Object.keys(LINES).filter(k => !asked.has(k));
})();
