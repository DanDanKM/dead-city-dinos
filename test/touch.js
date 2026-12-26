'use strict';
/* touch.js: G.touchTest() plays with pretend fingers: every control must work by touch alone, and skills must be locked until earned.
   Open ?test=1&pad=1, then run it in the console. It never touches the family's real progress. */
G.touchTest = (type = 'touch') => {
  const out = {}, test = (n, ok, info = '') => { out[n] = (ok ? 'ok ' : 'FAIL ') + info; }, W = G.W, H = G.H, vis = () => !G.$('card').classList.contains('hidden');
  G.saveProg = () => {}; G.tick = () => {}; G.settings.quiet = true; ['menu', 'agePick', 'settings', 'share', 'card', 'pause'].forEach(id => G.$(id).classList.add('hidden')); const cap = G.cv.setPointerCapture; G.cv.setPointerCapture = () => {};
  const ev = (t, id, x, y) => { const r = G.cv.getBoundingClientRect(); G.cv.dispatchEvent(new PointerEvent(t, { pointerId: id, pointerType: type, clientX: r.left + x * r.width / W, clientY: r.top + y * r.height / H, bubbles: true })); };
  const down = (id, x, y) => ev('pointerdown', id, x, y), move = (id, x, y) => ev('pointermove', id, x, y), up = (id, x, y) => ev('pointerup', id, x, y), tap = (x, y) => { down(9, x, y); up(9, x, y); };
  let S, p; const go = (sec, each) => { for (let i = 0; i < sec * 30; i++) { p.hp = Math.max(p.hp, 3); p.inv = 1; G.mode.update(1 / 30); G.mode.draw(); if (vis()) return; if (each) each(); } };
  const begin = (who, lv, un) => { G.coop = null; G.player = who; G.prog = G.blank(); G.prog.unlocked = un; G.prog.tut = [0, 1, 2, 3]; G.startLevel(lv); G.$('cardBtn').click(); S = G.worldState(); p = S.P; S.E = []; go(.2); };
  const put = (c, r, yaw) => { const q = S.sc.xz(c, r); Object.assign(p, { x: q.x, z: q.z, lx: q.x, lz: q.z, yaw, v: 0, vy: 0, y: S.sc.floor(q.x, q.z), on: true, look: 0 }); S.cam = null; };
  const B = G.worldB;
  begin('Felix', 0, 0);
  { const x = p.x, z = p.z; down(1, 200, H - 200); move(1, 200, H - 300); go(1.5); test('left thumb rides', Math.hypot(p.x - x, p.z - z) > 5); up(1, 200, H - 300); go(.5); test('stops when let go', Math.abs(p.v) < 1, p.v.toFixed(1)); }
  { const y = p.yaw; down(2, 700, 300); for (let i = 1; i < 9; i++) move(2, 700 + i * 12, 300); up(2, 796, 300); test('right thumb looks', Math.abs(p.yaw - y) > .2); }
  { const n = S.shotN || 0; tap(600, 300); go(.6); test('tap shoots', S.shotN === n + 1); tap(200, 300); go(.6); test('tap on the left shoots', S.shotN === n + 2); down(3, B.fire.x, B.fire.y); go(1.5); up(3, B.fire.x, B.fire.y); test('hold the target', S.shotN > n + 4, String(S.shotN - n)); }
  { const a = [S.gun]; for (let i = 0; i < 3; i++) { tap(B.gun.x, B.gun.y); a.push(S.gun); } test('gun button', a.join() === '0,1,2,0', a.join()); }
  { down(4, B.fly.x, B.fly.y); go(1); up(4, B.fly.x, B.fly.y); test('no flying yet', p.y < 1, p.y.toFixed(1)); }
  const wall = () => { const k = S.sc.climbs[0], q = S.sc.cr(k.x + k.nx * 3, k.z + k.nz * 3); put(q.c, q.r, Math.atan2(-k.nx, -k.nz)); S.E = []; down(1, 200, H - 200); move(1, 200, H - 300); let top = 0; G.lockSaid = false; go(5, () => { G.lockSaid = G.lockSaid || !!S.toast && S.toast.s.includes('🔒'); top = Math.max(top, p.y); }); up(1, 200, H - 300); return [top, k.h]; };
  { const [t] = wall(); test('no climbing yet', t < 2 && G.lockSaid, t.toFixed(1)); }
  G.prog.beat = 5; go(.2); test('climb card', vis() && G.prog.skills.join() === 'climb', G.prog.skills.join()); G.$('cardBtn').click(); { const [t, h] = wall(); test('climbs after earning', t > h - .6, t.toFixed(1) + ' of ' + h); }
  const lake = () => { S.E = []; const L = S.sc.lake; Object.assign(p, { x: (L.x0 + L.x1) / 2, z: (L.z0 + L.z1) / 2, y: -1.9, vy: 0, v: 0 }); p.lx = p.x; p.lz = p.z; go(.5); down(5, B.dive.x, B.dive.y); let low = 0; go(3, () => { low = Math.min(low, p.y); }); up(5, B.dive.x, B.dive.y); return low; };
  test('no diving yet', lake() > -4); G.prog.beat = 10; go(.2); test('dive card', vis() && G.prog.skills.includes('dive')); G.$('cardBtn').click(); test('dives after earning', lake() < -8);
  { const d = S.doors[0]; const q = S.sc.cr(d.x + d.nx * 5, d.z + d.nz * 5); put(q.c, q.r, Math.atan2(-d.nx, -d.nz)); go(.6); const seen = S.hand === d; tap(B.hand.x, B.hand.y); test('tap the door', seen && d.open, Math.round(B.hand.x) + ',' + Math.round(B.hand.y)); }
  test('no power button yet', !G.worldPower());
  G.nextStep(); S = G.worldState(); p = S.P; go(.3); S.win = .1; go(.5); test('first monster gives the rocket', vis() && G.prog.skills.includes('fly'), G.prog.skills.join()); G.$('cardBtn').click(); test('then the world ends as usual', vis()); G.$('card').classList.add('hidden');
  begin('Felix', 1, 1); test('later worlds have all skills', G.prog.skills.length === 3); down(4, B.fly.x, B.fly.y); go(1.5); test('rocket flies', p.y > 5, p.y.toFixed(1)); up(4, B.fly.x, B.fly.y);
  begin('Remi', 2, 2); G.prog.roar = G.prog.shield = G.prog.herd = true; go(.2); const seen = []; for (let i = 0; i < 3; i++) { const w = G.worldPower(); seen.push(w.c.id); tap(B.pow.x, B.pow.y); go(.2); } test('power button', seen.sort().join() === 'herd,roar,shield' && S.guard > 0 && S.stam.length > 0, seen.join()); S.shield = 1; S.guard = 0; S.herd = 1; p.hp = 2; test('few hearts: shield first', G.worldPower().c.id === 'shield'); { const g0 = S.gun; tap(B.gun.x, B.gun.y); test('Remi has no gun button', S.gun === g0); }
  { begin('Remi', 0, 0); S.t = 30; const e = G.worldState(), t0 = { kind: 1 }; e.E = []; const s = e.sc, far = s.xz(1, 2); e.E.push({ dead: false, x: far.x, z: far.z, y: 0, yaw: 0, k: { hp: 1, need: 0, sp: 0, r: 1, h: 2, dmg: 0, coins: 0 }, type: 'raptor', hp: 1, max: 1, ph: 0, sp: 0, t: 0, awake: false, cd: 9, wind: 0, freeze: 99, slow: 0, hit: 0, tip: 0, jaw: 0, dash: 0, squash: 0 }); const n = G.worldNav(); test('finder is bigger for Remi', n.r > 100, String(n.r)); const d = () => Math.hypot(p.x - far.x, p.z - far.z), d0 = d(); tap(n.x, n.y); const on = e.auto; go(45, () => { p.inv = 1; }); test('tap the finder: Blaze walks there', on && d() < 17, d0.toFixed(0) + ' to ' + d().toFixed(0)); tap(n.x, n.y); e.auto = true; down(1, 200, H - 200); move(1, 200, H - 280); go(.2); test('a thumb takes over', !e.auto); up(1, 200, H - 280); }
  { begin('Felix', 0, 0); const n = G.worldNav(); tap(n.x, n.y); const open = S.map, t = S.t; go(.5); test('finder opens the map and the game waits', open && S.t === t); tap(500, 400); go(.2); test('tap closes the map', !S.map && S.t > t); }
  G.cv.setPointerCapture = cap; return out;
};
