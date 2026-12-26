'use strict';
/* comms.js: the crew on the heroes' headsets. Each spoken line belongs to someone (content.js "who"); their live 3D face pops up
   in a hologram window with a moving mouth while they talk. The faces are built from the same shapes as the dinosaurs. */
(() => {
const { W, C, g, rr, txt } = G, { M, mesh, glow, mix } = R, { chain, tr, rx, ry, rz } = M;
const smooth = (P, k = 3) => { P = P.map(r => r.length > 4 ? r : [...r, r[3]]); const o = []; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; for (let j = 0; j < k; j++) { const t = j / k; o.push(b.map((_, q) => { const v = .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t); return q > 2 ? Math.max(.002, v) : v; })); } } o.push(P[P.length - 1]); return o; };
const WHITE = [1, .98, .95], DARK = [.05, .04, .05];
/* one head: open = how wide the mouth is (0..1), blink = eyes shut */
function head(g, p, open, blink) {
  const s = p.skin, sh = s.map(v => v * .82), w = p.jaw || 1;
  g.loft('plain', smooth([[0, -.56 - open * .05, .1, .02, .02], [0, -.52 - open * .05, .09, .13 * w, .13], [0, -.38 - open * .03, .05, .27 * w, .28], [0, -.1, .02, .365, .4], [0, .18, 0, .385, .42], [0, .42, -.02, .33, .37], [0, .57, -.04, .17, .2], [0, .61, -.04, .01, .01]], 3), 22, (u, a, q) => q[2] > .15 && Math.abs(Math.abs(q[0]) - .23) < .1 && q[1] < 0 && q[1] > -.2 ? mix(s, p.blush || [1, .55, .42], .35) : s, 1);
  g.loft('plain', [[0, .12, .39, .035, .02], [0, 0, .45, .05, .04], [0, -.065, .475, .065, .05], [0, -.1, .43, .03, .02]], 9, s, 1); // nose
  for (const k of [-1, 1]) {
    g.ball('plain', k * .385, -.02, -.02, .05, .1, .07, sh, 8, 6); // ears
    if (!(p.patch === k)) {
      if (blink) g.loft('plain', [[k * .07, .07, .385, .012], [k * .15, .055, .4, .018], [k * .235, .07, .365, .012]], 6, sh.map(v => v * .5), 1);
      else { g.ball('plain', k * .15, .08, .335, .082, p.eyeH || .058, .06, WHITE, 12, 8); g.ball('plain', k * .145, .08, .384, .036, .04, .018, p.iris, 10, 6); g.ball('plain', k * .145, .08, .398, .018, .021, .01, DARK, 8, 5); g.ball('plain', k * .135, .096, .404, .008, .009, .006, glow([1, 1, 1]), 6, 4);
        g.loft('plain', [[k * .06, .095, .39, .01], [k * .15, .145, .4, p.lash || .014], [k * .24, .1 + (p.lash ? .02 : 0), .36, .009]], 6, p.lash ? DARK : sh, 1); } // eyelids
    }
    g.loft('plain', [[k * .06, .2 + (p.brow || 0), .4, .014], [k * .15, .235, .4, p.browW || .02], [k * .26, .2, .34, .008]], 6, p.hair, 1);
  }
  const L = p.lips || sh, y = -.25, sm = p.smile ?? .03, d = open * .085; // mouth
  if (open > .05) { g.ball('plain', 0, y - d * .5, .37, .115 - open * .02, .02 + d * .75, .03, [.28, .05, .06], 12, 6); g.box('plain', 0, y - .005, .385, .13, .025, .02, WHITE, 1); }
  g.loft('plain', smooth([[-.13, y + sm, .345, .006], [-.06, y + .012, .4, .016], [0, y + .006, .412, .018], [.06, y + .012, .4, .016], [.13, y + sm, .345, .006]], 2), 6, L, 1);
  g.loft('plain', smooth([[-.13, y + sm, .345, .005], [-.06, y - .018 - d, .392, .018], [0, y - .026 - d, .404, .022], [.06, y - .018 - d, .392, .018], [.13, y + sm, .345, .005]], 2), 6, L, 1);
  g.loft('plain', [[0, -.95, -.08, .19], [0, -.6, -.06, .17], [0, -.35, -.05, .19]], 14, sh, 1); // neck
}
const body = (g, col, w = 1) => g.loft('plain', smooth([[0, -1.9, -.05, .78 * w, .4], [0, -1.3, -.06, .8 * w, .38], [0, -1.02, -.08, .62 * w, .3], [0, -.88, -.08, .3, .22], [0, -.8, -.08, .17, .16]], 3), 22, col, 2);
const headset = (g, c) => { for (const k of [-1, 1]) g.ball('metal', k * .42, -.02, -.02, .06, .13, .13, [.2, .22, .26], 12, 6); g.loft('plain', smooth([[-.42, -.08, .04, .018], [-.36, -.25, .28, .016], [-.17, -.33, .43, .016]], 3), 6, [.2, .22, .26], 1); g.ball('plain', -.15, -.33, .44, .035, .028, .028, glow(c), 8, 5); };
const CAST = {
  /* Tex: big hat, bigger moustache */
  tex: { skin: [.86, .56, .4], hair: [.45, .22, .08], iris: [.2, .42, .6], jaw: 1.12, browW: .03, brow: .01, extra(g, o) {
    body(g, (u, a, q) => Math.abs(q[0]) < .05 ? [.9, .85, .7] : Math.abs(Math.sin(q[0] * 14)) > .82 || Math.abs(Math.sin(q[1] * 14)) > .82 ? [.95, .8, .55] : [.72, .12, .08], 1.1);
    g.loft('plain', smooth([[0, -1.08, .02, .32, .3], [0, -.9, .03, .35, .33], [0, -.72, .01, .26, .26]], 3), 16, (u, a) => Math.sin(a * 6) * Math.sin(u * 20) > .5 ? WHITE : [.12, .25, .62], 1); // bandana
    for (const k of [-1, 1]) g.loft('plain', smooth([[0, -.165, .455, .035, .03], [k * .1, -.185, .435, .055, .04], [k * .22, -.23, .36, .045, .035], [k * .3, -.17, .32, .022], [k * .31, -.1, .33, .003]], 3), 9, [.5, .26, .1], 1);
    for (const k of [-1, 1]) g.ball('plain', k * .37, .05, .02, .05, .2, .13, [.45, .22, .08], 8, 6);
    const H = [.62, .42, .2]; g.at(chain(tr(0, .33, -.02), rx(-.08)), g => { for (let i = 0; i < 40; i++) { const f = t => { const c = Math.sin(t), d = Math.cos(t); return [[c * .39, .02, d * .43], [c * .88, .02 + .3 * Math.pow(Math.abs(c), 3), d * .74]]; }, [a, b] = f(i / 40 * 6.283), [c, d] = f((i + 1) / 40 * 6.283); g.quad('plain', a, b, d, c, H, 1, 1, [0, 1, 0]); g.quad('plain', a.map((v, j) => j === 1 ? v - .03 : v), b.map((v, j) => j === 1 ? v - .03 : v), d.map((v, j) => j === 1 ? v - .03 : v), c.map((v, j) => j === 1 ? v - .03 : v), H.map(v => v * .6), 1, 1, [0, -1, .3]); }
      g.loft('plain', smooth([[0, 0, 0, .4, .44], [0, .2, 0, .37, .41], [0, .48, 0, .3, .36], [0, .56, 0, .2, .28], [0, .5, 0, .02, .1]], 3), 20, H, 1); g.loft('plain', [[0, .02, 0, .41, .45], [0, .12, 0, .4, .44]], 20, [.25, .1, .05], 1); g.at(tr(0, .08, .45), g => { for (let i = 0; i < 5; i++) g.at(rz(i * 1.2566), g => g.quad('plain', [-.025, 0, .01], [.025, 0, .01], [0, .085, .01], [0, .085, .01], glow([1, .8, .2]), 1, 1, [0, 0, 1])); }); }); } },
  /* Doctor Nova Wren: the young scientist */
  nova: { skin: [.62, .39, .26], blush: [.8, .35, .28], hair: [.05, .03, .03], iris: [.3, .17, .08], jaw: .9, lash: .02, eyeH: .066, browW: .013, lips: [.82, .25, .28], smile: .045, extra(g, o) {
    body(g, (u, a, q) => Math.abs(q[0]) < .16 + (q[1] + 1.9) * -.05 ? [.05, .5, .55] : [.93, .95, .97], .86);
    for (const k of [-1, 1]) g.quad('plain', [k * .1, -1.5, .4], [k * .36, -1.05, .27], [k * .24, -.84, .16], [k * .12, -.95, .26], [1, 1, 1], 1, 1, [k * .3, .2, 1]); // lab coat collar
    const h = [.06, .035, .04], hl = (u, a) => mix(h, [.26, .13, .12], Math.max(0, Math.sin(a * 5 + u * 3)) * .45);
    g.ball('plain', 0, .2, -.12, .455, .47, .42, hl, 18, 12); for (const k of [-1, 1]) g.loft('plain', smooth([[k * .1, .6, .18, .1, .07], [k * .32, .42, .24, .12, .09], [k * .43, .1, .1, .11, .12], [k * .45, -.35, -.02, .13, .16], [k * .42, -.78, .06, .1, .12], [k * .33, -.95, .13, .01]], 3), 10, hl, 1);
    g.loft('plain', smooth([[.12, .61, .2, .06], [-.08, .5, .36, .09, .06], [-.26, .33, .35, .07, .05], [-.37, .16, .27, .01]], 3), 9, hl, 1);
    for (const k of [-1, 1]) for (let i = 0; i < 18; i++) { const t = i / 18 * 6.283, t2 = (i + 1) / 18 * 6.283, f = a => [k * .155 + Math.cos(a) * .115, .075 + Math.sin(a) * .1, .425 - Math.abs(k * .155 + Math.cos(a) * .115) * .12]; g.tube('plain', [[...f(t), .009], [...f(t2), .009]], 5, [.1, .6, .75]); } g.tube('plain', [[-.045, .09, .43, .009], [.045, .09, .43, .009]], 5, [.1, .6, .75]);
    headset(g, [.2, 1, .8]); } },
  /* Jax: bounty hunter, one glowing eye */
  jax: { skin: [.36, .21, .14], blush: [.42, .2, .14], hair: [.07, .05, .05], iris: [.45, .28, .1], jaw: 1.08, browW: .026, brow: -.03, smile: .012, patch: 1, extra(g, o) {
    body(g, (u, a, q) => Math.abs(q[0] - q[1] * .4 - .55) < .07 ? [.55, .35, .15] : [.17, .18, .2], 1.12); for (const k of [-1, 1]) g.ball('metal', k * .72, -1.12, -.06, .26, .2, .28, [.4, .36, .3], 12, 7);
    g.loft('plain', smooth([[0, -1.1, .02, .4, .36], [0, -.92, .04, .42, .4], [0, -.72, 0, .33, .34]], 3), 16, (u, a) => [.5 + .1 * Math.sin(a * 9), .1, .08], 1);
    g.loft('plain', smooth([[0, -.7, -.12, .4, .3], [0, -.3, -.2, .5, .38], [0, .2, -.17, .53, .47], [0, .55, -.1, .43, .46], [0, .73, -.1, .2, .26], [0, .77, -.1, .01]], 3), 20, [.13, .2, .17], 1); g.loft('plain', smooth(Array.from({ length: 11 }, (_, i) => { const t = (i / 10 - .5) * 4.4; return [Math.sin(t) * .5, .14 + Math.cos(t) * .56, .2, .055]; }), 2), 8, [.17, .26, .22], 1); // hood
    g.loft('plain', smooth([[-.27, -.2, .3, .02], [-.2, -.4, .33, .05, .03], [0, -.47 - o * .05, .37, .07, .04], [.2, -.4, .33, .05, .03], [.27, -.2, .3, .02]], 3), 8, [.1, .07, .06], 1); // beard
    g.at(tr(.155, .08, .34), g => { g.loft('metal', [[0, 0, 0, .13], [0, 0, .08, .12], [0, 0, .1, .07]], 14, [.35, .35, .38], 1); g.ball('plain', 0, 0, .1, .058, .058, .025, glow([1, .12, .06]), 12, 6); }); g.tube('metal', [[.25, .1, .33, .025], [.42, .16, 0, .025]], 6, [.3, .3, .33]);
    g.tube('plain', [[-.25, .02, .345, .008], [-.2, -.17, .375, .008]], 5, [.62, .4, .32]); } },
  /* Sarge: old war veteran */
  sarge: { skin: [.84, .6, .48], hair: [.88, .88, .86], iris: [.3, .38, .45], jaw: 1.16, browW: .036, brow: -.025, smile: .005, extra(g, o) {
    body(g, (u, a, q) => { const n = Math.sin(q[0] * 9 + Math.sin(q[1] * 7) * 2) + Math.sin(q[1] * 8 + q[2] * 5); return n > .8 ? [.2, .22, .12] : n < -.7 ? [.5, .44, .28] : [.33, .38, .2]; }, 1.16);
    [[1, .2, .15], [.2, .4, 1], [1, .8, .2]].forEach((c, i) => { g.box('plain', .26 + i * .13, -1.22, .3 - i * .035, .1, .1, .03, c, 1); g.ball('metal', .26 + i * .13, -1.28, .33 - i * .035, .045, .045, .02, [1, .78, .25], 8, 5); });
    for (const k of [-1, 1]) g.loft('plain', smooth([[0, -.17, .455, .04, .035], [k * .12, -.2, .425, .055, .045], [k * .21, -.28, .35, .03], [k * .22, -.33, .34, .004]], 3), 9, [.93, .93, .9], 1);
    for (const k of [-1, 1]) g.ball('plain', k * .36, .12, -.02, .05, .17, .2, [.8, .8, .78], 8, 6);
    g.at(chain(tr(0, .36, -.03), rz(.13)), g => { g.loft('plain', [[0, -.05, 0, .4, .43], [0, .06, 0, .41, .44]], 18, [.08, .06, .05], 1); g.loft('plain', smooth([[0, .04, 0, .41, .44], [.06, .2, 0, .5, .47], [.12, .27, -.02, .42, .4], [.13, .29, -.02, .02]], 3), 18, [.5, .08, .08], 1); g.at(tr(-.17, .15, .41), g => g.ball('metal', 0, 0, 0, .065, .075, .03, [1, .8, .3], 10, 5)); }); // beret
    for (const y of [.33, .29]) g.tube('plain', [[-.14, y, .345, .006], [.14, y, .345, .006]], 4, [.66, .44, .34]); } }
};
/* film each face once (three mouth shapes and a blink), then just show the pictures: cheap enough for an iPad */
const N = 220, film = {};
function shoot(who) {
  const c = CAST[who], out = []; for (const [o, b] of [[0, 0], [.5, 0], [1, 0], [0, 1]]) { const m = mesh(g => { head(g, c, o, b); c.extra(g, o); });
    R.begin([.12, .02, 3.05], [0, -.17, 0], .62, { fog: [.02, .13, .17], sun: R.norm([.6, .7, .9]), sunC: [.95, .9, .82], sky: [.85, .88, .92], gnd: [.62, .56, .55], fogD: .02, indoor: true }); R.light(-2, .5, -.6, [.2, 1.3, 1.6], 4);
    R.draw(m, chain(ry(-.2), rx(.02)), { rim: [.05, .22, .28] }); R.end(0); const k = document.createElement('canvas'); k.width = k.height = N; k.getContext('2d').drawImage(R.cv, (R.W - R.H) / 2, 0, R.H, R.H, 0, 0, N, N); out.push(k); m.parts.forEach(p => R.gl.deleteBuffer(p.buf)); }
  G.filmed = true; return film[who] = out;
}
G.whoSays = k => (C.who && C.who[k]) || 'tex';
let show = 0, cur = 'tex', text = '', t = 0, blink = 2;
const face = () => { const F = film[cur] || shoot(cur), n = G.nowLine && (G.speaking() || G.caption) ? Math.abs(Math.sin(t * 11) + Math.sin(t * 17.3) * .7) : 0; blink -= 1 / 60; if (blink < -.12) blink = 1.5 + Math.random() * 3; return F[blink < 0 && n < .5 ? 3 : n > 1.05 ? 2 : n > .45 ? 1 : 0]; };
function holo(k, x, y, s, a) { // the picture, with scan lines and a flicker
  k.save(); k.beginPath(); k.roundRect(x, y, s, s, s * .1); k.clip(); k.globalAlpha = a; k.drawImage(face(), x, y, s, s); k.globalAlpha = a * .07; k.fillStyle = '#6ff'; k.fillRect(x, y, s, s); k.globalAlpha = a * .13; k.fillStyle = '#002028'; for (let i = (t * 14) % 4; i < s; i += 4) k.fillRect(x, y + i, s, 1.3); k.globalAlpha = a * .2; k.fillStyle = '#bff'; k.fillRect(x, y + (t * 55) % (s * 1.6), s, 5); k.restore();
}
/* called by the engine after every frame, in place of plain captions */
G.comms = dt => {
  t += dt; const on = !!G.nowLine; if (G.caption && (G.caption.t -= dt) <= 0) G.caption = null; if (on) { if (cur !== G.whoSays(G.nowLine.k) && show > .5) t += .01; cur = G.whoSays(G.nowLine.k); text = G.nowLine.text; } show = Math.max(0, Math.min(1, show + (on ? dt * 6 : -dt * 3)));
  const cf = G.$('cardFace'), card = !G.$('card').classList.contains('hidden'); if (cf) { cf.classList.toggle('hidden', !(card && on)); if (card && on) { const k = cf.getContext('2d'); k.clearRect(0, 0, 160, 160); holo(k, 0, 0, 160, 1); } }
  if (show <= 0 || G.overlayOpen()) return; const who = C.cast[cur], s = 138, x = 14 - (1 - show) * 40, y = 108, w = 396; g.save(); g.globalAlpha = show;
  rr(x, y, w, s + 12, 18, 'rgba(3,26,34,.74)', who.col, 2.5); holo(g, x + 6, y + 6, s, show); g.globalAlpha = show;
  g.strokeStyle = who.col; g.lineWidth = 4; g.lineCap = 'round'; for (const [a, b, i, j] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + s + 12, 1, -1], [x + w, y + s + 12, -1, -1]]) { g.beginPath(); g.moveTo(a + i * 26, b - j * 5); g.lineTo(a - i * 5, b - j * 5); g.lineTo(a - i * 5, b + j * 26); g.stroke(); } // viewer corners
  let ns = 23; for (; ns > 13; ns--) { g.font = '800 ' + ns + 'px ' + G.FONT; if (g.measureText(who.name).width < w - s - 90) break; } txt(who.name, x + s + 20, y + 24, ns, who.col, 'left'); // long names shrink to fit for (let i = 0; i < 7; i++) { const h = on ? 3 + Math.abs(Math.sin(t * 9 + i * 1.7)) * 13 : 2; g.fillStyle = who.col; g.fillRect(x + w - 62 + i * 7, y + 24 - h / 2, 4, h); }
  let size = 22; for (; size > 12; size--) { if (wrapText(size, w - s - 34).length * (size + 4) <= s - 38) break; } wrapText(size, w - s - 34).forEach((l, i) => txt(l, x + s + 20, y + 52 + i * (size + 4), size, '#e8fbff', 'left', 600)); g.restore();
};
function wrapText(size, max) { g.font = '600 ' + size + 'px ' + G.FONT; const o = ['']; for (const w of text.split(' ')) { const q = (o[o.length - 1] + ' ' + w).trim(); if (g.measureText(q).width > max && o[o.length - 1]) o.push(w); else o[o.length - 1] = q; } return o; }
/* film the crew in quiet moments after the page has loaded, so nobody's first word causes a hiccup */
Object.keys(CAST).forEach((k, i) => setTimeout(() => film[k] || shoot(k), 600 + i * 350)); G.film = film;
})();
