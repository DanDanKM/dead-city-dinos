'use strict';
/* view.js: G.viewTest(who, level) stands Blaze against walls all over a world, facing eight ways, and counts how much of Blaze
   can be seen (0 = hidden behind a wall, 1 = as in the open). It also rides along walls and looks for sudden camera jumps. */
G.viewTest = async (who = 'Felix', lv = 0, max = 40) => {
  G.saveProg = () => {}; G.tick = () => {}; G.settings.quiet = true; ['menu', 'agePick', 'settings', 'share', 'card', 'pause'].forEach(id => G.$(id).classList.add('hidden'));
  G.coop = null; G.player = who; G.prog = G.blank(); G.prog.unlocked = 2; G.prog.tut = [0, 1, 2, 3]; G.startLevel(lv); G.$('cardBtn').click(); const M = G.modes.world, up = M.update, dr = M.draw; M.update = M.draw = () => {};
  const S = G.worldState(), p = S.P, s = S.sc, W = R.cv.width, H = R.cv.height, c = document.createElement('canvas'); c.width = 224; c.height = 156; const x = c.getContext('2d', { willReadFrequently: true });
  const shot = () => { dr(); x.drawImage(R.cv, 0, 0, 224, 156); return x.getImageData(0, 0, 224, 156).data; }, hero = MODELS.hero.draw, step = n => { for (let i = 0; i < n; i++) { S.E = []; S.F = []; p.hp = 6; p.inv = 0; S.said = {}; up(1 / 60); dr(); } };
  const seen = () => { p.inv = 0; S.shake = 0; const a = shot(); MODELS.hero.draw = () => {}; const b = shot(); MODELS.hero.draw = hero; let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) n++; return n; };
  const stand = (X, Z, yaw) => { Object.assign(p, { x: X, z: Z, lx: X, lz: Z, yaw, v: 0, vy: 0, y: Math.max(0, s.floor(X, Z, .5)), on: true, look: 0, wet: false, climb: 0, turn: 0 }); S.cam = null; };
  const spots = []; for (let r = 1; r < s.rows - 1; r++) for (let q = 1; q < s.cols - 1; q++) { if (s.wall(q, r)) continue; const o = s.xz(q, r); if (s.floor(o.x, o.z, .5) !== 0) continue; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (s.wall(q + a, r + b)) spots.push([o.x + a * (s.cell / 2 - 1.55), o.z + b * (s.cell / 2 - 1.55), a, b]); }
  const pickd = spots.filter((_, i) => i % Math.ceil(spots.length / max) === 0), v = []; let worst = [9];
  const open = (() => { const m = s.marks.S[0]; stand(m.x, m.z - s.cell, Math.PI); step(40); return seen(); })();
  for (const [X, Z] of pickd) { for (let k = 0; k < 8; k++) { stand(X, Z, k * Math.PI / 4); step(25); const n = seen() / open; v.push(n); if (n < worst[0]) worst = [+n.toFixed(2), +X.toFixed(1), +Z.toFixed(1), k]; } await new Promise(r => setTimeout(r)); }
  /* riding with the thumb held forward and turning, close to walls: how far does the picture jump between two frames? */
  let jump = 0, jumps = 0, N = 0; for (const [X, Z] of pickd.slice(0, 14)) { stand(X, Z, 0); let e0 = null, d0 = null; for (let i = 0; i < 240; i++) { S.stick = { ox: 0, oy: 0, x: Math.sin(i / 40) * 50, y: -50 }; step(1); const e = [...R.cam.eye]; if (e0) { const d = Math.hypot(e[0] - e0[0], e[1] - e0[1], e[2] - e0[2]); if (d0 !== null) { const j = Math.abs(d - d0); jump = Math.max(jump, j); if (j > .12) jumps++; N++; } d0 = d; } e0 = e; } S.stick = null; await new Promise(r => setTimeout(r)); }
  M.update = up; M.draw = dr; v.sort((a, b) => a - b);
  return { spots: v.length, hidden: v.filter(n => n < .35).length, poor: v.filter(n => n < .6).length, median: +v[v.length >> 1].toFixed(2), worst, jump: +jump.toFixed(2), jerks: jumps + '/' + N };
};
