'use strict';
/* map.js: pick a world. Blaze, Felix and Remi stand in the ruined city while the camera circles them. */
(() => {
const { W, H, g, C, txt, circle, rr, fitTxt } = G, { chain, tr, ry } = R.M;
let S = null; const X = i => W / 2 + (i - (C.levels.length - 1) / 2) * 300, Y = H - 118;
const open = i => G.prog && !C.levels[i].soon && i <= G.prog.unlocked;
G.modes.map = {
  music: 'none', animateUnderCards: true,
  start(quiet) { S = { t: S ? S.t : 0 }; G.setPad('none'); G.run = null; G.keys = {}; if (!quiet && G.prog) G.say('map'); },
  update(dt) { S.t += dt; if (!document.getElementById('menu').classList.contains('hidden') || G.prog) G.tune('calm'); },
  draw() {
    const s = G.scene('city'), c = s.xz(9.5, 14), a = Math.sin(S.t * .12) * .75 + .35, d = 8.6; R.begin([c.x + Math.sin(a) * d, 2.9 + Math.sin(S.t * .2) * .5, c.z + Math.cos(a) * d], [c.x, 1.55, c.z], 1, s.env); s.draw();
    const who = G.player || 'Felix'; MODELS.hero.draw(chain(tr(c.x, 0, c.z), ry(.5)), { ph: 0, sp: 0, t: S.t, turn: Math.sin(S.t * .7) * .4, aim: Math.sin(S.t * .5) * .3, pitch: .1, gun: Math.floor(S.t / 4) % 3, kick: 0, hero: who, buddy: who === 'Remi' ? 'Felix' : 'Remi', cheer: Math.sin(S.t * .8) > .7 ? 1 : 0 });
    const q = s.xz(8.6, 10.5); MODELS.para.draw(chain(tr(q.x, 0, q.z), ry(1)), { ph: 0, sp: 0, t: S.t, turn: Math.sin(S.t * .5) }, { rim: [.15, .5, 1] });    if (G.prog && G.prog.saved) for (const [n, c0, r0, a] of [['rex', -10, -11, .6], ['raptor', -4.5, -6, .5], ['carno', 4, -10, .1]]) { const v = { x: c.x + c0, z: c.z + r0 }; MODELS[n].draw(chain(tr(v.x, 0, v.z), ry(a)), { ph: 0, sp: 0, t: S.t, turn: Math.sin(S.t * .6 + c0) * .4, jaw: Math.max(0, Math.sin(S.t * .9 + r0)) * .5 }, { rim: [.15, .5, 1] }); } // the world is saved: everybody is friends now
    R.end(S.t); g.drawImage(R.cv, 0, 0, W, H);
    if (!G.prog || G.overlayOpen()) return;
    C.levels.forEach((l, i) => { const x = X(i), ok = open(i), b = ok ? Math.sin(S.t * 3) * 4 : 0; rr(x - 135, Y - 78 + b, 270, 156, 26, ok ? '#fff8ec' : 'rgba(28,20,16,.78)', ok ? '#ff7a1a' : 'rgba(255,255,255,.25)', 6); txt(l.emoji, x, Y - 24 + b, 66, '#fff'); fitTxt(l.name, x, Y + 42 + b, 230, 28, ok ? '#1d2a24' : '#d9c9b2'); if (!ok) txt('🔒', x + 100, Y - 48, 30, '#fff'); const st = G.prog.stars[l.id]; if (st) txt('⭐'.repeat(st), x, Y - 86 + b, 26, '#fff'); });
    rr(14, 12, 270, 56, 18, 'rgba(28,20,16,.7)'); txt(G.player === 'Guest' ? '🙂' : G.coop ? '👫 ' + G.KIDS.join(' + ') : G.player, 32, 41, 28, '#fff', 'left'); txt('🪙 ' + (G.prog.coins || 0), 268, 41, 26, '#ffe14d', 'right'); if (G.prog.saved) { rr(W / 2 - 60, 12, 120, 56, 18, 'rgba(28,20,16,.7)'); txt('🌍 🏆', W / 2, 41, 32, '#fff'); } circle(W - 36, 34, 24, 'rgba(28,20,16,.7)'); txt('🔊', W - 36, 35, 28, '#fff');
  },
  tap(p) { if (!G.prog) return; const i = C.levels.findIndex((l, j) => Math.abs(p.x - X(j)) < 140 && Math.abs(p.y - Y) < 90); if (i < 0) return; if (!open(i)) { G.sfx('bonk'); return G.sayNow(C.levels[i].soon ? 'soon' : 'locked'); } G.sfx('ding'); G.startLevel(i); },
  repeat() { G.sayNow('map'); }
};
})();
