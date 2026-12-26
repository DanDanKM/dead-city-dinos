'use strict';
/* stuck.js: G.stuckTest(level) stands Blaze on every spot a rider could land on and pushes the stick eight ways.
   If he can't get at least a few steps away, that spot is a trap. */
G.stuckTest = async (lv = 0, who = 'Felix', skills = ['climb']) => {
  G.saveProg = () => {}; G.tick = () => {}; G.settings.quiet = true; ['menu', 'agePick', 'settings', 'share', 'card', 'pause'].forEach(id => G.$(id).classList.add('hidden'));
  G.coop = null; G.player = who; G.prog = G.blank(); G.prog.tut = [0, 1, 2, 3, 4]; G.startLevel(lv); G.$('cardBtn').click(); const M = G.modes.world, up = M.update, dr = M.draw; M.update = M.draw = () => {};
  const S = G.worldState(), p = S.P, s = S.sc, q = s.cell / 4, bad = []; let n = 0; const touch0 = G.worldTouch; if (touch0) touch0(true);
  for (let r = 0; r < s.rows; r++) { for (let c = 0; c < s.cols; c++) for (const i of [-1, 1]) for (const j of [-1, 1]) {
    const o = s.xz(c, r), x = o.x + i * q, z = o.z + j * q, y = s.floor(x, z, 60); if (y > 26 || s.ch(c, r) === 'w' || s.ch(c, r) === 'l' || s.block.has(c + ',' + r)) continue; n++; let best = 0;
    for (let k = 0; k < 8 && best < 6; k++) { G.prog.skills = [...skills]; G.prog.beat = 0; Object.assign(p, { x, z, lx: x, lz: z, y, yaw: k * Math.PI / 4, view: k * Math.PI / 4, v: 0, vy: 0, on: true, look: 0, wet: false, climb: 0, turn: 0, hop: null, leap: null, kx: 0, kz: 0 }); S.cam = null; S.pads = S.stay = null;
      for (let t = 0; t < 150 && best < 6; t++) { S.stick = { ox: 0, oy: 0, x: 0, y: -90 }; S.E = []; S.F = []; S.rocks = []; p.hp = 6; p.inv = 1; S.said = {}; S.speakT = 0; up(1 / 30); G.$('card').classList.add('hidden'); best = Math.max(best, Math.hypot(p.x - x, p.z - z)); } }
    if (best < 6) bad.push([c, r, i, j, +y.toFixed(1), +best.toFixed(1)].join(' ')); } await new Promise(r => setTimeout(r)); }
  S.stick = null; M.update = up; M.draw = dr; return { spots: n, stuck: bad.length, bad };
};
