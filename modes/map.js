'use strict';
/* map.js: pick a world. Blaze, Felix and Remi stand in the ruined city while the camera circles them. */
(() => {
const { W, H, g, C, txt, circle, rr, fitTxt } = G, { chain, tr, ry } = R.M;
let S = null; const X = i => W / 2 + (i % 3 - 1) * 262, YY = i => H - (i < 3 ? 204 : 76), CW = 248, CH = 114; // six worlds: two rows of three
const SHOP = { x: 72, y: 138, r: 48 }, open = i => G.prog && !C.levels[i].soon && i <= G.prog.unlocked;
G.modes.map = {
  music: 'none', animateUnderCards: true,
  start(quiet) { S = { t: S ? S.t : 0 }; G.setPad('none'); G.run = null; G.keys = {}; if (!quiet && G.prog) G.say('map'); },
  update(dt) { S.t += dt; if (!document.getElementById('menu').classList.contains('hidden') || G.prog) G.tune('calm'); },
  draw() {
    const s = G.scene('city'), c = s.xz(9.5, 14), a = Math.sin(S.t * .12) * .75 + .35, d = 8.6; R.begin([c.x + Math.sin(a) * d, 2.9 + Math.sin(S.t * .2) * .5, c.z + Math.cos(a) * d], [c.x, .35, c.z], 1.02, G.skyAt(s.env, .5 + S.t / 90)); const nt = G.nightAt(.5 + S.t / 90); if (nt > .1) { R.light(c.x + 2.5, 3.5, c.z + 3, [1.7 * nt, 1.1 * nt, .5 * nt], 11); R.light(c.x - 4, 3, c.z - 1, [1.2 * nt, .6 * nt, .2 * nt], 9); } s.draw(); // the days go by behind the menu
    const who = G.player || 'Felix'; MODELS.hero.draw(chain(tr(c.x, 0, c.z), ry(.5)), { ph: 0, sp: 0, t: S.t, turn: Math.sin(S.t * .7) * .4, aim: Math.sin(S.t * .5) * .3, pitch: .1, gun: G.prog ? (G.prog.guns || [1]).reduce((a, v, i) => v > 0 && Math.floor(S.t / 4) % 3 >= i ? i : a, 0) : Math.floor(S.t / 4) % 3, gear: G.prog, skin: G.X.skin(G.prog, S.t), kick: 0, hero: who, buddy: who === 'Remi' ? 'Felix' : 'Remi', cheer: Math.sin(S.t * .8) > .7 ? 1 : 0 });
    const q = s.xz(8.6, 10.5); MODELS.para.draw(chain(tr(q.x, 0, q.z), ry(1)), { ph: 0, sp: 0, t: S.t, turn: Math.sin(S.t * .5) }, { rim: [.15, .5, 1] });    if (G.prog && G.prog.saved) for (const [n, c0, r0, a] of [['rex', -10, -11, .6], ['raptor', -4.5, -6, .5], ['carno', 4, -10, .1]]) { const v = { x: c.x + c0, z: c.z + r0 }; MODELS[n].draw(chain(tr(v.x, 0, v.z), ry(a)), { ph: 0, sp: 0, t: S.t, turn: Math.sin(S.t * .6 + c0) * .4, jaw: Math.max(0, Math.sin(S.t * .9 + r0)) * .5 }, { rim: [.15, .5, 1] }); } // the world is saved: everybody is friends now
    R.end(S.t); G.show3d();
    if (!G.prog || G.overlayOpen()) return;
    C.levels.forEach((l, i) => { const x = X(i), Y = YY(i), ok = open(i), st = G.prog.stars[l.id], next = ok && !st, b = next ? Math.sin(S.t * 3) * 4 : 0; rr(x - CW / 2, Y - CH / 2 + b, CW, CH, 24, ok ? '#fff8ec' : 'rgba(28,20,16,.8)', next ? '#7dff5a' : ok ? '#ff7a1a' : 'rgba(255,255,255,.22)', next ? 8 : 5); g.globalAlpha = ok ? 1 : .5; txt(l.emoji, x, Y - 15 + b, 56, '#fff'); g.globalAlpha = 1; fitTxt(l.name, x, Y + 37 + b, CW - 26, 25, ok ? '#1d2a24' : '#d9c9b2'); txt(String(i + 1), x - CW / 2 + 24, Y - CH / 2 + 25 + b, 26, ok ? '#ff7a1a' : '#a99a86'); if (!ok) txt('🔒', x + CW / 2 - 28, Y - 30, 28, '#fff'); for (let k = 0; k < (st || 0); k++) txt('⭐', x + CW / 2 - 24, Y - 34 + k * 27 + b, 23, '#fff'); });
    rr(14, 12, 270, 56, 18, 'rgba(28,20,16,.7)'); txt(G.player === 'Guest' ? '🙂' : G.coop ? '👫 ' + G.KIDS.join(' + ') : G.player, 32, 41, 28, '#fff', 'left'); txt('🪙 ' + (G.prog.coins || 0), 268, 41, 26, '#ffe14d', 'right'); if (G.prog.saved) { rr(W / 2 - 60, 12, 120, 56, 18, 'rgba(28,20,16,.7)'); txt(G.prog.home ? '🌍 🏠' : '🌍 🏆', W / 2, 41, 32, '#fff'); }
    { const d = G.shopDeal && G.shopDeal(), k = d ? 1 + .05 * Math.sin(S.t * 6) : 1; if (d) circle(SHOP.x, SHOP.y, SHOP.r * k + 9, 'rgba(125,255,90,' + (.35 + .25 * Math.sin(S.t * 6)) + ')'); circle(SHOP.x, SHOP.y, SHOP.r * k, '#ff8a3a'); g.beginPath(); g.arc(SHOP.x, SHOP.y, SHOP.r * k, 0, 7); g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke(); txt('🛒', SHOP.x, SHOP.y + 2, 54 * k, '#fff'); } circle(W - 36, 34, 24, 'rgba(28,20,16,.7)'); txt('🔊', W - 36, 35, 28, '#fff');
  },
  tap(p) { if (!G.prog) return; if (Math.hypot(p.x - SHOP.x, p.y - SHOP.y) < SHOP.r + 12) { G.sfx('ding'); return G.setMode(G.modes.shop); } const i = C.levels.findIndex((l, j) => Math.abs(p.x - X(j)) < CW / 2 + 6 && Math.abs(p.y - YY(j)) < CH / 2 + 6); if (i < 0) return; if (!open(i)) { G.sfx('bonk'); return G.sayNow(C.levels[i].soon ? 'soon' : 'locked'); } G.sfx('ding'); G.startLevel(i); },
  repeat() { G.sayNow('map'); }
};
})();
