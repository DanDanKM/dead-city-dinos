'use strict';
/* models.js: every creature, person and prop, made from smooth lofted skins. Each model is { draw(m, a, o) }:
   m = where it stands, a = animation (walk phase, speed, jaw ...), o = look (tint, glow, rim, a = see-through).
   Forward is +z, feet at y = 0. */
const MODELS = {};
(() => {
const { M, Geo, mesh, glow, mix } = R, { chain, tr, rx, ry, rz, sc } = M;
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), ss = (a, b, v) => { v = cl((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
/* more rings between the given ones, along a smooth curve */
const smooth = (P, k = 3) => { const o = []; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; for (let j = 0; j < k; j++) { const t = j / k; o.push(b.map((_, q) => { const v = .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t); return q > 2 ? Math.max(.002, v) : v; })); } } o.push(P[P.length - 1]); return o; };
const hide = p => (u, g) => { const s = Math.sin(g), st = p.stripe && s > -.1 && Math.sin(u * (p.bands || 46) + Math.cos(g) * 1.2) > .35; return mix(p.belly, st ? p.stripe : p.back, ss(-.65, .1, s)); };
const WHITE = [1, .97, .88], BLACK = [.03, .03, .04], TOOTH = [1, .95, .78];

/* ---------- two-legged dinosaurs: raptor, carnotaurus, T. rex, parasaurolophus ---------- */
function theropod(p) {
  const K = p.mat || 'skin';
  const DP = p.deep || 1, H = p.head || 1, b = p.bulk || 1, hz = z => 1.2 + (z - 1.2) * H * (p.snout || 1), hy = y => 1.62 + (y - 1.62) * H;
  const rings = smooth([[0, 1.18, -2.3, .015, .015], [0, 1.1, -1.6, .07 * b, .08 * b], [0, 1.03, -1.05, .14 * b, .17 * b], [0, 1, -.5, .23 * b, .29 * b], [0, 1, 0, .29 * b, .37 * b], [0, 1.02, .42, .3 * b, .37 * b], [0, 1.13, .78, .23 * b, .29 * b],
    [0, 1.33, 1.02, .16 * b, .21 * b], [0, 1.53, 1.15, .13 * b * Math.sqrt(H), .18 * b], [0, hy(1.7), hz(1.32), .165 * H, .16 * H * DP], [0, hy(1.73), hz(1.55), .17 * H, .15 * H * DP], [0, hy(1.7), hz(1.78), .13 * H, .11 * H * DP], [0, hy(1.66), hz(2), p.duck ? .15 * H : .095 * H, p.duck ? .05 * H : .085 * H * DP], [0, hy(1.63), hz(2.1), .03 * H, .03 * H]], 3);
  const body = mesh(g => {
    g.loft(K, rings, 14, hide(p), 3);
    for (const s of [-1, 1]) {
      if (p.friendly) { g.ball('plain', s * .15 * H, hy(1.79), hz(1.5), .045 * H, .07 * H, .07 * H, WHITE, 8, 6); g.ball('plain', s * .185 * H, hy(1.79), hz(1.52), .02 * H, .04 * H, .04 * H, BLACK, 6, 5); }
      else { g.ball('plain', s * .155 * H, hy(1.79), hz(1.54), .035 * H, .042 * H, .05 * H, glow(p.eye), 8, 5); // glowing eye under an angry brow
        g.loft(K, [[s * .13 * H, hy(1.85), hz(1.38), .01], [s * .145 * H, hy(1.835 + (DP - 1) * .06), hz(1.5), .038 * H, .018 * H], [s * .12 * H, hy(1.79), hz(1.66), .015]], 6, p.stripe || p.back, 1); }
      g.ball('plain', s * .05 * H, hy(1.72), hz(2.03), .015 * H, .015 * H, .02 * H, BLACK, 5, 4);
      if (p.teeth) for (let i = 0; i < 7; i++) { const z = 1.6 + i * .062; g.loft('plain', [[s * (.135 - i * .009) * H, hy(1.64 - (DP - 1) * .12), hz(z), .017 * H], [s * (.13 - i * .009) * H, hy(1.64 - (DP - 1) * .12) - (.055 + (i % 2) * .03) * H, hz(z), .002]], 4, TOOTH, 1); }
      const al = p.arms || .5; g.tube(K, [[s * .22 * b, 1.02, .75, .07 * b], [s * .3 * b, .92 - al * .15, .82, .055 * b], [s * .26 * b, .86 - al * .2, .95 + al * .25, .035 * b]], 7, p.back); // arms and claws
      for (const c of [-1, 0, 1]) g.loft('plain', [[s * .26 * b + c * .03, .86 - al * .2, .95 + al * .25, .015], [s * .25 * b + c * .05, .8 - al * .2, 1.03 + al * .25, .002]], 4, p.friendly ? p.belly : BLACK, 1);
      if (p.horns) g.tube('plain', [[s * .13 * H, hy(1.84), hz(1.46), .05 * H], [s * .24 * H, hy(1.98), hz(1.5), .035 * H], [s * .29 * H, hy(2.08), hz(1.6), .006]], 7, [.75, .68, .55]);
    }
    if (p.crest) g.loft(K, smooth([[0, hy(1.74), hz(1.72), .05, .05], [0, hy(1.95), hz(1.42), .06, .09], [0, hy(2.18), hz(1.02), .055, .08], [0, hy(2.24), hz(.72), .02, .03]], 3), 8, (u) => mix(p.back, p.crest, ss(.2, .6, u)), 1);
    if (p.spikes) for (let i = 0; i < 15; i++) { const r = rings[3 + i * 2]; if (r && r[2] < 1.3) g.loft('plain', [[0, r[1] + r[4] * .9, r[2], .035 * b, .06], [0, r[1] + r[4] + (.09 + .07 * Math.sin(i / 14 * 3.1)) * b, r[2] - .07, .003]], 4, p.spikes, 1); }
  });
  const jaw = mesh(g => { g.loft(K, [[0, 0, 0, .1 * H, .05 * H], [0, -.03 * H, .25 * H, .12 * H, .045 * H], [0, -.02 * H, .5 * H, .08 * H, .035 * H], [0, 0, .62 * H, .02]], 8, (u, a) => Math.sin(a) > .3 ? [.5, .12, .14] : p.belly, 1);
    if (p.teeth) for (const s of [-1, 1]) for (let i = 0; i < 6; i++) g.cone('plain', s * (.1 - i * .009) * H, .01 * H, (.2 + i * .065) * H, .014 * H, .055 * H, TOOTH, 4); });
  const legC = (u, a) => mix(p.back, p.belly, .15 + .3 * u);
  const thigh = mesh(g => g.loft(K, [[0, .12, -.02, .05, .1], [0, .04, 0, .13 * b, .22 * b], [0, -.18, .08, .125 * b, .17 * b], [0, -.42, .18, .07 * b, .085 * b], [0, -.46, .19, .01]], 9, legC, 1));
  const shin = mesh(g => { g.tube(K, [[0, 0, 0, .075 * b], [0, -.17, -.14, .07 * b], [0, -.33, -.26, .04 * b], [0, -.52, -.1, .042 * b]], 8, legC); for (const t of [-1, 0, 1]) { g.tube(K, [[t * .04, -.52, -.1, .04 * b], [t * .11, -.545, .1, .028 * b]], 6, p.belly); g.loft('plain', [[t * .11, -.54, .1, .024 * b], [t * .13, -.555, .19, .002]], 4, BLACK, 1); } });
  return { r: p.s, draw(m, a, o = {}) {
    const S = Math.sin(a.ph), sp = cl(a.sp, 0, 1), bob = Math.abs(Math.cos(a.ph)) * .05 * sp + Math.sin(a.t * 2) * .012, base = chain(m, sc(p.s));
    const bm = chain(base, tr(0, bob - (a.crouch || 0) * .25, 0), rx(-.04 * sp + (a.rear || 0) * -.35), rz(S * .03 * sp)), wag = Math.sin(a.t * 2.3 + a.ph * .5) * (.05 + .06 * sp), turn = a.turn || 0;
    R.draw(body, bm, { ...o, bend: [wag, turn * .35, -.4, .7] });
    const jz = hz(1.42), jh = jz - .7; R.draw(jaw, chain(bm, tr(turn * .35 * jh * jh, hy(1.61 - (DP - 1) * .13), jz), ry(turn * .7 * jh), rx((a.jaw || 0) * .6 + .06)), o);
    for (const s of [-1, 1]) { const w = S * s, th = w * .62 * sp, kn = Math.max(0, Math.cos(a.ph) * s) * .8 * sp, hip = chain(bm, tr(s * .22 * b, .98, 0), rx(-th)); R.draw(thigh, hip, o); R.draw(shin, chain(hip, tr(0, -.42, .18), rx(th * .7 + kn)), o); }
  } };
}
MODELS.raptor = theropod({ s: 1.35, back: [.42, .3, .14], stripe: [.1, .07, .05], belly: [.72, .58, .36], eye: [1, .75, .1], teeth: true, arms: 1, bulk: .92, spikes: [.75, .2, .08] });
MODELS.carno = theropod({ s: 2.15, back: [.5, .12, .12], stripe: [.18, .04, .08], belly: [.75, .5, .38], eye: [1, .9, .2], teeth: true, horns: true, arms: .2, head: 1.18, deep: 1.25, bulk: 1.1, bands: 60, spikes: [.2, .06, .08] });
MODELS.rex = theropod({ s: 3.2, back: [.17, .22, .13], stripe: [.05, .06, .05], belly: [.5, .46, .32], eye: [1, .2, .05], teeth: true, arms: .1, head: 1.5, snout: .95, deep: 1.4, bulk: 1.38, bands: 52, spikes: [.07, .08, .06] });
MODELS.para = theropod({ s: 1.8, back: [.12, .42, .75], stripe: [.3, .72, .95], belly: [.8, .92, .95], friendly: true, duck: true, crest: [1, .62, .2], arms: 1.2, bulk: 1.08, bands: 30 });

/* ---------- Blaze the triceratops, with a saddle ---------- */
const BL = { back: [.72, .32, .1], stripe: [.42, .14, .06], belly: [.93, .74, .46], bands: 34 }, HORN = u => mix([.55, .45, .32], [1, .96, .86], u);
const blaze = mesh(g => {
  const col = hide(BL);
  g.loft('skin', smooth([[0, .62, -2.15, .015, .015], [0, .8, -1.6, .13, .14], [0, 1.02, -1.1, .33, .36], [0, 1.22, -.5, .6, .6], [0, 1.3, .1, .7, .66], [0, 1.27, .7, .62, .6], [0, 1.22, 1.15, .45, .46], [0, 1.2, 1.45, .36, .38], [0, 1.12, 1.8, .31, .33], [0, .98, 2.15, .21, .24], [0, .84, 2.42, .11, .16], [0, .7, 2.55, .02, .04]], 3), 16, col, 4);
  // frill: a big shield with a bright pattern and bony points
  g.at(chain(tr(0, 1.42, 1.38), rx(-.42)), g => { g.ball('skin', 0, .35, 0, .88, .82, .1, (u, a, p) => { const d = Math.hypot(p[0] / .88, (p[1] - .35) / .82); return d > .82 ? BL.stripe : d > .5 && Math.abs(Math.sin(Math.atan2(p[0], p[1] - .35) * 4)) > .55 ? [1, .72, .16] : [.85, .38, .12]; }, 24, 12);
    for (let i = 0; i < 13; i++) { const t = (i / 12 - .5) * 4.1, x = Math.sin(t), y = Math.cos(t); g.loft('plain', [[x * .82, .35 + y * .76, 0, .085, .07], [x * 1.04, .35 + y * .97, .02, .004]], 5, HORN, 1); } });
  for (const s of [-1, 1]) {
    g.loft('plain', smooth([[s * .2, 1.36, 1.72, .1], [s * .27, 1.62, 2.02, .08], [s * .31, 1.86, 2.36, .05], [s * .3, 2, 2.72, .004]], 3), 8, HORN, 1);
    g.ball('plain', s * .275, 1.2, 1.88, .05, .075, .075, WHITE, 8, 6); g.ball('plain', s * .315, 1.2, 1.9, .022, .045, .045, BLACK, 6, 5);
    g.ball('plain', s * .09, .95, 2.42, .02, .03, .03, BLACK, 5, 4);
    g.loft('skin', [[s * .3, 1.05, 1.62, .06], [s * .46, .9, 1.55, .05], [s * .54, .84, 1.5, .004]], 5, BL.back, 1); // cheek horns
  }
  g.loft('plain', [[0, 1.12, 2.22, .09], [0, 1.32, 2.32, .05], [0, 1.44, 2.38, .004]], 7, HORN, 1);
  g.loft('plain', [[0, .86, 2.32, .13, .13], [0, .78, 2.5, .08, .12], [0, .6, 2.62, .005]], 7, [.3, .24, .18], 1); // beak
  // saddle, straps and packs
  g.loft('plain', [[0, 1.42, -.62, .5, .5], [0, 1.45, -.58, .6, .56], [0, 1.45, .5, .62, .56], [0, 1.42, .55, .5, .5]], 14, (u, a) => Math.sin(a) > -.2 ? [.32, .13, .08] : [.2, .09, .06], 1);
  for (const z of [-.45, .38]) g.loft('plain', [[0, 1.3, z - .06, .72, .7], [0, 1.3, z, .75, .72], [0, 1.3, z + .06, .72, .7]], 14, [.85, .65, .2], 1);
  for (const s of [-1, 1]) g.box('plain', s * .78, 1.08, -.35, .2, .36, .46, [.36, .3, .16], 1);
});
const bThigh = mesh(g => g.loft('skin', [[0, .2, 0, .02], [0, .1, 0, .21, .26], [0, -.2, .02, .2, .22], [0, -.52, .04, .14, .15], [0, -.6, .04, .02]], 10, BL.back, 2));
const bShin = mesh(g => { g.loft('skin', [[0, .06, 0, .02], [0, 0, 0, .14], [0, -.35, 0, .125], [0, -.52, .02, .18], [0, -.62, .03, .185], [0, -.625, .03, .01]], 10, mix(BL.back, BL.stripe, .4), 2); for (const t of [-1, 0, 1]) g.ball('plain', t * .1, -.57, .17, .05, .05, .05, [.9, .85, .7], 6, 4); });
/* ---------- people ---------- */
const SKIN = [.95, .68, .5];
function person(suit, trim, hair, long, sign) {
  const torso = mesh(g => {
    g.loft('plain', smooth([[0, 0, 0, .15, .12], [0, .1, 0, .17, .13], [0, .32, 0, .19, .13], [0, .46, 0, .15, .1], [0, .5, 0, .06, .06], [0, .56, 0, .055, .055]], 2), 10, (u) => u < .24 ? trim : suit, 1);
    g.ball('plain', 0, .27, .115, .085, .085, .03, trim, 10, 5); if (sign) g.ball('plain', 0, .27, .135, .045, .045, .025, glow(sign), 8, 5);
    g.ball('plain', 0, .72, 0, .165, .185, .17, SKIN, 14, 10);
    g.ball('plain', 0, .79, -.035, .185, .16, .175, hair, 12, 8);
    for (let i = -2; i <= 2; i++) g.ball('plain', i * .062, .845 - Math.abs(i) * .02, .11, .05, .05, .045, hair, 7, 5);
    if (long) { for (const s of [-1, 1]) { g.tube('plain', [[s * .17, .76, -.06, .05], [s * .25, .64, -.09, .065], [s * .25, .5, -.08, .03]], 7, hair); g.ball('plain', s * .18, .76, -.06, .04, .04, .04, trim, 7, 5); } }
    for (const s of [-1, 1]) { g.ball('plain', s * .06, .72, .155, .025, .032, .02, WHITE, 7, 5); g.ball('plain', s * .06, .72, .172, .013, .02, .012, BLACK, 6, 4); g.ball('plain', s * .165, .7, 0, .025, .04, .03, SKIN, 6, 4); }
    g.loft('plain', [[0, .75, .1, .15, .045], [0, .75, .13, .125, .045], [0, .75, .15, .1, .03]], 10, suit === trim ? BLACK : trim, 1); // superhero mask
    for (const s of [-1, 1]) g.ball('plain', s * .055, .75, .165, .028, .022, .014, WHITE, 7, 5), g.ball('plain', s * .055, .75, .178, .012, .015, .008, BLACK, 6, 4);
    for (const s of [-1, 1]) { g.tube('plain', [[s * .1, .04, .02, .085], [s * .38, .02, .2, .075], [s * .5, -.12, .22, .065]], 8, trim); g.tube('plain', [[s * .5, -.12, .22, .065], [s * .53, -.38, .16, .055]], 7, suit); g.ball('plain', s * .53, -.42, .21, .07, .06, .12, trim, 7, 5); } // legs astride
  });
  const arm = mesh(g => { g.tube('plain', [[0, 0, 0, .06], [0, -.02, .19, .05], [0, .02, .36, .045]], 7, suit); g.ball('plain', 0, .02, .4, .055, .055, .06, trim, 7, 5); });
  return { torso, arm };
}
const HERO = { Felix: person([.95, .3, .06], [.98, .75, .1], [.36, .19, .08], false, [.2, .8, 1]), Remi: person([.1, .36, .85], [.95, .3, .6], [.5, .28, .1], true, [1, .8, .2]), Guest: person([.42, .16, .62], [.95, .8, .2], [.1, .07, .05], false, [.3, 1, .5]) };
const CAPE = { Felix: [.85, .06, .06], Remi: [.95, .3, .6], Guest: [.95, .75, .15] };
/* a cape in three hinged strips, so it can flap */
const capeSeg = c => mesh(g => { g.quad('plain', [-.17, 0, 0], [.17, 0, 0], [.2, -.24, 0], [-.2, -.24, 0], c); });
const CAPES = {}; for (const k in CAPE) CAPES[k] = capeSeg(CAPE[k]);
/* ---------- the three guns ---------- */
const DK = [.12, .13, .16];
const GUNS = [
  mesh(g => { g.box('metal', 0, -.07, .1, .13, .16, .5, [.55, .58, .62], 1); for (const [x, y] of [[-.04, .02], [.04, .02], [0, -.05]]) g.tube('metal', [[x, y, .3, .032], [x, y, .85, .03]], 6, [.75, .72, .62]); g.tube('metal', [[0, 0, .55, .09], [0, 0, .62, .09]], 8, [.9, .7, .2]); g.box('plain', 0, -.25, .06, .09, .2, .13, DK, 1); }),
  mesh(g => { g.tube('metal', [[0, 0, -.1, .1], [0, 0, .35, .12], [0, 0, .75, .06], [0, 0, .85, .09]], 9, [.75, .9, 1]); g.ball('plain', 0, .13, .15, .1, .1, .16, glow([.2, .75, 1]), 9, 6); for (let i = 0; i < 3; i++) g.ball('plain', 0, 0, .45 + i * .11, .1 - i * .012, .1 - i * .012, .022, glow([.45, .9, 1]), 9, 4); g.box('plain', 0, -.25, .02, .09, .2, .13, DK, 1); }),
  mesh(g => { g.tube('metal', [[0, 0, -.16, .13], [0, 0, .3, .16], [0, 0, .62, .12], [0, 0, .9, .19]], 9, [.4, .2, .14]); g.ball('plain', 0, 0, .87, .13, .13, .05, glow([1, .45, .05]), 9, 5); for (const s of [-1, 1]) g.tube('plain', [[s * .15, .05, -.05, .05], [s * .17, .05, .4, .05]], 7, glow([1, .3, .02])); g.box('plain', 0, -.28, .02, .1, .2, .14, DK, 1); })
];
MODELS.guns = GUNS;
MODELS.hero = { draw(m, a, o = {}) {
  const sp = cl(a.sp, 0, 1), S = Math.sin(a.ph), s = 1.25, bob = Math.abs(S) * .05 * sp + Math.sin(a.t * 2) * .01;
  const bm = chain(m, sc(s), tr(0, bob, 0), rx(-(a.rear || 0) * .4 + Math.sin(a.ph * 2) * .015 * sp), rz(S * .025 * sp));
  const hue = k => 1.1 + .75 * Math.sin(a.t * 1.6 + k); // all five jungle eggs: rainbow Blaze
  R.draw(blaze, bm, { ...o, ...(a.galaxy ? { tint: [.75 + .25 * Math.sin(a.t), .7, 5 + Math.sin(a.t * .7)], rim: [.75 + .35 * Math.sin(a.t * 2.3), .35, 1.2], glow: [.05, .02, .16] } : a.rainbow ? { tint: [hue(0) * 1.4, hue(2.1) * 1.9, hue(4.2) * 3], rim: [hue(0) * .3, hue(2.1) * .3, hue(4.2) * .3] } : a.gold ? { tint: [2, 1.35, .3], rim: [.7, .5, .1] } : null), bend: [Math.sin(a.t * 2) * .05 + (a.turn || 0) * .1, (a.turn || 0) * .06, -.9, 1.1] });
  for (const [x, z, k] of [[-.42, .85, 0], [.42, .85, Math.PI], [-.45, -.55, Math.PI], [.45, -.55, 0]]) { const w = Math.sin(a.ph + k), th = w * .5 * sp, kn = Math.max(0, Math.cos(a.ph + k)) * .75 * sp, hip = chain(bm, tr(x, 1.18, z), rx(-th)); R.draw(bThigh, hip, o); R.draw(bShin, chain(hip, tr(0, -.54, .04), rx(kn)), o); }
  const rider = (n, z, big, aim) => { const h = HERO[n] || HERO.Guest, rm = chain(bm, tr(0, 1.98, z), sc(big), rx(-.05)); R.draw(h.torso, chain(rm, ry(cl(aim * .5, -.6, .6))), o);
    let c = chain(rm, tr(0, .46, -.14)); for (let i = 0; i < 3; i++) { c = chain(c, rx(.25 + sp * .3 + Math.sin(a.t * 9 - i) * (.05 + .12 * sp))); R.draw(CAPES[n] || CAPES.Guest, c, o); c = chain(c, tr(0, -.24, 0)); } return { h, rm }; };
  const A = rider(a.hero, .12, 1.12, a.aim || 0), B = rider(a.buddy, -.42, .95, 0);
  // the hero holds the gun, which points where the shot goes
  const gm = chain(A.rm, tr(0, .4, .05), ry(a.aim || 0), rx(-(a.pitch || 0)));
  for (const q of [-1, 1]) R.draw(A.h.arm, chain(gm, tr(q * .18, 0, 0), ry(-q * .4)), o); R.draw(GUNS[a.gun], chain(gm, tr(0, .05, .33 - (a.kick || 0) * .18), sc(1.15 + (a.kick || 0) * .1)), o);
  const wave = Math.sin(a.t * 12) * .5; for (const q of [-1, 1]) R.draw(B.h.arm, chain(B.rm, tr(q * .18, .4, 0), ry(-q * .3), rx(a.cheer > 0 ? -1.5 + wave * q : .3)), o);
} };

/* ---------- slimes and spiders ---------- */
const blob = mesh(g => g.loft('plain', smooth([[0, 0, 0, .01], [0, .02, 0, .98], [0, .25, 0, 1.02], [0, .6, 0, .86], [0, .95, 0, .5], [0, 1.08, 0, .01]], 3), 18, (u) => mix([.75, .75, .75], [1.15, 1.15, 1.15], u), 1));
const core = mesh(g => { g.ball('plain', .15, .35, -.1, .28, .22, .28, [.7, .7, .7], 8, 6); g.box('metal', -.35, .25, .1, .22, .22, .06, [.6, .6, .65], 1); g.ball('plain', .4, .55, .1, .07, .07, .07, [1, 1, 1], 6, 4); g.ball('plain', -.2, .7, -.2, .09, .09, .09, [1, 1, 1], 6, 4); });
const slimeFace = mesh(g => { for (const s of [-1, 1]) { g.ball('plain', s * .3, .58, .8, .17, .19, .1, WHITE, 9, 6); g.ball('plain', s * .27, .57, .89, .075, .1, .04, BLACK, 7, 5); g.loft('plain', [[s * .1, .7, .92, .02], [s * .3, .8, .86, .05], [s * .48, .88, .72, .02]], 5, BLACK, 1); } g.loft('plain', [[-.3, .3, .92, .01], [0, .24, 1, .12, .07], [.3, .3, .92, .01]], 8, [.05, .1, .05], 1); for (let i = -1; i <= 1; i++) g.cone('plain', i * .12, .24, 1.03, .03, .09, WHITE, 4); });
const crown = mesh(g => { const Y = [1, .75, .15]; g.loft('metal', [[0, 0, 0, .36], [0, .02, 0, .42], [0, .16, 0, .44], [0, .17, 0, .34]], 14, Y, 1); for (let i = 0; i < 7; i++) { const t = i / 7 * 6.283; g.cone('metal', Math.sin(t) * .39, .14, Math.cos(t) * .39, .1, .28, Y, 5); g.ball('plain', Math.sin(t) * .39, .44, Math.cos(t) * .39, .045, .045, .045, glow(i % 2 ? [1, .15, .15] : [.2, .7, 1]), 6, 4); } });
MODELS.slime = { draw(m, a, o = {}) { const q = 1 + (a.squash || 0) + Math.sin(a.t * 4) * .035, b = chain(m, sc(a.s || 1), sc(1 / Math.sqrt(q), q, 1 / Math.sqrt(q))), c = a.col || [.3, .95, .2];
  R.draw(core, b, { tint: mix(c, [.6, .6, .6], .6), glow: o.glow }); R.draw(slimeFace, b, { glow: o.glow }); if (a.crown) R.draw(crown, chain(b, tr(0, 1, 0), rz(Math.sin(a.t * 3) * .07)), { glow: o.glow });
  R.draw(blob, b, { ...o, tint: c, a: .72, rim: c.map(v => v * .8) }); } };
const spBody = mesh(g => { const c = [.07, .06, .08]; g.ball('skin', 0, .62, -.55, .48, .42, .6, (u, a, p) => Math.abs(p[0]) < .1 + .1 * Math.sin(p[2] * 9) && p[1] > .7 ? [.8, .08, .05] : c, 14, 10); g.ball('skin', 0, .52, .16, .3, .23, .36, [.12, .09, .11], 10, 7);
  for (const [x, y, r] of [[.07, .64, .055], [-.07, .64, .055], [.17, .6, .035], [-.17, .6, .035], [.06, .74, .03], [-.06, .74, .03]]) g.ball('plain', x, y, .42 - Math.abs(x) * .3, r, r, r, glow([1, .12, .05]), 6, 4);
  for (const s of [-1, 1]) g.tube('plain', [[s * .1, .45, .45, .05], [s * .12, .3, .58, .03], [s * .06, .18, .56, .005]], 6, [.55, .1, .08]); });
const spU = mesh(g => g.tube('skin', [[0, 0, 0, .055], [0, .42, .5, .045]], 6, [.14, .1, .12])), spL = mesh(g => g.tube('skin', [[0, 0, 0, .05], [0, -.35, .4, .035], [0, -.93, .62, .01]], 6, [.07, .05, .07]));
MODELS.spider = { draw(m, a, o = {}) { const b = chain(m, sc(a.s || 1)); R.draw(spBody, chain(b, tr(0, Math.sin(a.ph * 2) * .04, 0)), o);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const p = a.ph + i * 1.6 + (s > 0 ? 3.14 : 0), l = chain(b, tr(s * .22, .5, .3 - i * .16), ry(s * (.55 + i * .62) + Math.sin(p) * .25 * a.sp), rx(-Math.max(0, Math.cos(p)) * .3 * a.sp)); R.draw(spU, l, o); R.draw(spL, chain(l, tr(0, .42, .5)), o); } } };

/* ---------- things to find and collect ---------- */
const flatten = (fn) => { const k = mesh(fn); return { draw: (m, a, o) => R.draw(k, m, o) }; };
MODELS.coin = flatten(g => { const Y = [1, .74, .12]; g.loft('metal', [[0, 0, -.05, .01], [0, 0, -.05, .36], [0, 0, .05, .36], [0, 0, .05, .01]], 14, Y, 1); g.at(tr(0, 0, 0), g => { for (const z of [-.06, .06]) g.ball('plain', 0, 0, z, .2, .2, .02, glow([1, .8, .25]), 10, 4); }); });
MODELS.heart = flatten(g => { const c = [1, .12, .16]; for (const s of [-1, 1]) g.at(chain(tr(s * .17, .1, 0), rz(s * .75)), g => g.ball('plain', 0, 0, 0, .23, .4, .18, glow(c), 10, 8)); });
MODELS.crown = crown;
/* ORBIT's robots: the same dinosaurs, in metal */
MODELS.bot = theropod({ mat: 'metal', s: 1.45, back: [.7, .76, .84], stripe: [.95, .5, .1], belly: [.28, .32, .4], eye: [1, .1, .05], teeth: true, arms: 1, bulk: .95, bands: 24, spikes: glow([.1, .75, 1]) });
MODELS.giga = theropod({ mat: 'skin', s: 4.1, back: [.3, .1, .32], stripe: [.95, .4, .08], belly: [.6, .45, .4], eye: [1, .7, .05], teeth: true, horns: true, arms: .3, head: 1.42, deep: 1.35, bulk: 1.45, bands: 34, spikes: glow([1, .35, .05]) }); // the biggest dinosaur of all
const mech = theropod({ mat: 'metal', s: 4.3, back: [.62, .66, .74], stripe: [.16, .18, .22], belly: [.3, .32, .38], eye: [1, .08, .03], teeth: true, arms: .1, head: 1.5, snout: .95, deep: 1.4, bulk: 1.42, bands: 22, spikes: glow([1, .15, .08]) });
const mechKit = mesh(g => { for (const s of [-1, 1]) { g.box('metal', s * .5, 1.12, -.2, .22, .3, .75, [.85, .5, .1], 1); for (let i = 0; i < 4; i++) g.at(chain(tr(s * .5 + (i % 2 - .5) * .1, 1.2 + (i > 1 ? .12 : 0), .2), rx(Math.PI / 2)), g => g.cone('plain', 0, 0, 0, .045, .14, glow([1, .2, .1]), 6)); g.box('metal', s * .37, .72, .3, .1, .4, .5, [.4, .44, .5], 1); g.tube('metal', [[s * .2, 1.35, -.4, .06], [s * .26, 1.75, -.55, .07]], 7, [.25, .26, .3]); }
  g.ball('plain', 0, .98, .74, .15, .15, .12, glow([.3, .85, 1]), 10, 7); g.tube('metal', [[0, 1.3, -.1, .05], [0, 1.72, -.1, .03]], 6, [.6, .6, .65]); g.at(chain(tr(0, 1.75, -.1), rx(.7)), g => g.loft('metal', [[0, 0, 0, .03], [0, .06, 0, .2], [0, .16, 0, .3], [0, .17, 0, .28], [0, .08, 0, .17], [0, .04, 0, .01]], 12, [.9, .9, .95], 1)); });
MODELS.mech = { draw(m, a, o = {}) { mech.draw(m, a, o); R.draw(mechKit, chain(m, sc(4.3), tr(0, Math.abs(Math.cos(a.ph)) * .05 * cl(a.sp, 0, 1), 0), rx((a.rear || 0) * -.35)), o); } };
const drBody = mesh(g => { g.ball('metal', 0, 0, 0, .75, .5, .75, [.7, .75, .82], 14, 8); g.ball('plain', 0, -.02, .62, .3, .3, .22, glow([1, .1, .05]), 10, 7); g.tube('metal', [[0, .4, 0, .05], [0, .9, 0, .02]], 5, [.5, .5, .55]); for (const s of [-1, 1]) { g.tube('metal', [[s * .6, .1, 0, .08], [s * 1.35, .2, 0, .07]], 6, [.4, .44, .5]); g.tube('metal', [[s * .4, -.35, .3, .06], [s * .45, -.7, .5, .04]], 5, [.3, .3, .35]); } });
const drFan = mesh(g => { for (let i = 0; i < 3; i++) g.at(ry(i * 2.094), g => g.box('plain', .32, 0, 0, .62, .03, .13, [.15, .17, .2], 1)); g.tube('metal', [[0, -.1, 0, .08], [0, .06, 0, .06]], 6, [.8, .5, .15]); });
MODELS.drone = { draw(m, a, o = {}) { const b = chain(m, sc(1.25), rx(a.tilt || 0)); R.draw(drBody, b, o); for (const s of [-1, 1]) R.draw(drFan, chain(b, tr(s * 1.4, .3, 0), ry(a.t * 26 * s), sc(1.3)), o); } };
MODELS.badge = flatten(g => { g.box('plain', 0, 0, 0, 1.2, .85, .08, [.95, .95, .92], 1); g.box('plain', 0, .6, .05, 1.2, .25, .02, [.15, .5, .85], 1); g.ball('plain', -.3, .38, .06, .16, .19, .03, [.8, .56, .42], 9, 6); g.box('plain', -.3, .06, .05, .38, .14, .02, [.3, .7, .5], 1); for (const y of [.4, .26, .12]) g.box('plain', .22, y, .05, .5, .06, .02, [.3, .32, .36], 1); g.box('metal', 0, .85, 0, .3, .14, .06, [.7, .7, .72], 1); });
MODELS.scope = flatten(g => { g.at(chain(tr(0, 1, 0), rx(-.6)), g => { g.tube('metal', [[0, 0, -.7, .16], [0, 0, 0, .19], [0, 0, .1, .27], [0, 0, .8, .29]], 12, [.95, .7, .2]); g.ball('plain', 0, 0, .8, .25, .25, .05, glow([.5, .85, 1]), 12, 6); }); for (let i = 0; i < 3; i++) g.tube('metal', [[0, .95, 0, .05], [Math.sin(i * 2.094) * .55, 0, Math.cos(i * 2.094) * .55, .04]], 5, [.45, .28, .15]); });
MODELS.disc = flatten(g => { g.at(tr(0, .5, 0), g => { g.loft('metal', [[0, 0, -.03, .02], [0, 0, -.03, .7], [0, 0, .03, .7], [0, 0, .03, .02]], 24, (u, a) => glow(mix([.45, .5, .6], [.5 + .5 * Math.sin(a * 2), .5 + .5 * Math.sin(a * 2 + 2), .5 + .5 * Math.sin(a * 2 + 4)], .6)), 1); g.ball('plain', 0, 0, 0, .17, .17, .06, [1, .85, .3], 12, 6); }); });
MODELS.bomb = flatten(g => { g.loft('metal', [[0, -.9, 0, .02], [0, -.5, 0, .3], [0, .5, 0, .3], [0, .7, 0, .18]], 10, (u) => u < .35 ? [1, .15, .1] : [.9, .9, .92], 1); for (let i = 0; i < 4; i++) g.at(ry(i * 1.571), g => g.box('metal', .4, .3, 0, .35, .5, .05, [1, .15, .1], 1)); });
MODELS.tara = { draw: (m, a, o = {}) => MODELS.spider.draw(m, { ...a, s: 2.7 }, { ...o, tint: o.tint || [5.2, 3, 1.6] }) }; // big and hairy
MODELS.torch = flatten(g => { g.at(rz(.5), g => { g.tube('metal', [[0, -.3, 0, .17], [0, .7, 0, .17]], 10, [.85, .2, .12]); g.tube('metal', [[0, .7, 0, .18], [0, 1.05, 0, .33], [0, 1.2, 0, .33]], 12, [.8, .8, .75]); g.ball('plain', 0, 1.2, 0, .28, .06, .28, glow([1, .95, .6]), 10, 5); g.box('plain', 0, .3, .17, .12, .2, .06, [.1, .1, .1], 1); }); });
MODELS.flask = flatten(g => { g.loft('plain', [[0, 0, 0, .01], [0, .02, 0, .5], [0, .3, 0, .46], [0, .62, 0, .22]], 14, glow([.2, .9, .45]), 1); g.tube('plain', [[0, .62, 0, .2], [0, 1.15, 0, .17], [0, 1.2, 0, .23]], 12, [.8, .95, 1]); for (const [x, y, z] of [[.1, .5, .4], [-.15, .3, .46], [.2, .2, .46], [0, 1.4, 0], [.12, 1.65, 0]]) g.ball('plain', x, y, z, .07, .07, .07, glow([.7, 1, .8]), 6, 4); });
MODELS.teddy = flatten(g => { const c = [.62, .4, .2], d = [.85, .66, .42]; g.ball('plain', 0, .4, 0, .4, .42, .34, c, 12, 8); g.ball('plain', 0, .38, .2, .25, .28, .18, d, 10, 6); g.ball('plain', 0, 1, 0, .34, .32, .3, c, 12, 8); g.ball('plain', 0, .92, .26, .15, .12, .1, d, 8, 6); g.ball('plain', 0, .97, .36, .05, .04, .03, BLACK, 6, 4); for (const s of [-1, 1]) { g.ball('plain', s * .26, 1.28, 0, .13, .13, .07, c, 8, 6); g.ball('plain', s * .12, 1.07, .27, .04, .05, .03, BLACK, 6, 4); g.ball('plain', s * .4, .55, .12, .13, .22, .13, c, 8, 6); g.ball('plain', s * .24, .06, .2, .15, .14, .24, c, 8, 6); } g.box('plain', 0, .68, .28, .3, .12, .06, [.85, .12, .15], 1); });
MODELS.crate = flatten(g => { g.box('metal', 0, 0, 0, 1.3, 1.1, 1.3, [.32, .42, .3], 1.3); for (const s of [-1, 1]) { g.box('plain', s * .4, 0, 0, .14, 1.13, 1.34, glow([1, .7, .1]), 1); } g.box('plain', 0, .45, .66, .4, .3, .04, glow([.2, .9, 1]), 1); });
MODELS.egg = flatten(g => g.loft('metal', smooth([[0, -.6, 0, .01], [0, -.55, 0, .25], [0, -.2, 0, .52], [0, .2, 0, .47], [0, .6, 0, .22], [0, .72, 0, .01]], 3), 16, (u, a) => Math.sin(u * 16 + Math.sin(a * 5)) > .4 ? [1, .95, .6] : [1, .7, .12], 1));
/* a flying baddie: leathery wings that flap in two hinged parts */
const ptBody = mesh(g => { const c = (u, a, p) => p[1] < -.12 ? [.75, .5, .35] : [.45, .16, .2]; g.loft('skin', smooth([[0, 0, -1.3, .01], [0, 0, -1, .12], [0, .02, -.3, .34, .3], [0, .08, .35, .36, .32], [0, .22, .8, .17], [0, .36, 1.1, .2, .19], [0, .34, 1.5, .1, .09], [0, .26, 2.3, .015]], 3), 12, c, 2); g.loft('skin', [[0, .45, 1.1, .12, .1], [0, .75, .6, .07, .09], [0, .95, .15, .01]], 7, [.9, .35, .12], 1); for (const s of [-1, 1]) { g.ball('plain', s * .16, .43, 1.22, .05, .07, .07, glow([1, .8, .1]), 7, 5); g.tube('skin', [[s * .2, -.15, -.5, .07], [s * .25, -.4, -1, .04]], 5, [.4, .15, .18]); } });
const ptWing = (a, b, c, d, e) => mesh(g => { g.quad('skin', [0, 0, a], [b, 0, c], [b, 0, d], [0, 0, e], [[.8, .32, .2], [.7, .25, .2], [.5, .15, .2], [.6, .22, .2]], 1.5, 1.5, [0, 1, 0]); g.tube('skin', [[0, 0, a, .09], [b, 0, c, .05]], 5, [.4, .13, .16]); }), ptIn = ptWing(.55, 1.5, .75, -.55, -.75), ptOut = ptWing(.75, 1.9, -.35, -.45, -.55);
MODELS.ptero = { draw(m, a, o = {}) { const f = Math.sin(a.t * (a.jaw > 0 ? 4 : 8)) * (a.jaw > 0 ? .2 : .6), b = chain(m, sc(1.35), tr(0, -f * .25, 0), rx(a.tilt || 0)); R.draw(ptBody, b, o); for (const s of [-1, 1]) { const w = chain(b, sc(s, 1, 1), tr(.25, .12, 0), rz(f)); R.draw(ptIn, w, o); R.draw(ptOut, chain(w, tr(1.5, 0, 0), rz(f * .8 - .15)), o); } } };
MODELS.phone = flatten(g => { g.box('plain', 0, 0, 0, .8, 1.5, .1, [.08, .08, .1], 1); g.box('plain', 0, .12, .06, .68, 1.2, .02, glow([.15, .6, .85]), 1); g.box('plain', .1, .5, .075, .35, .35, .01, glow([1, .95, .6]), 1); });
MODELS.robot = flatten(g => { const c = [.75, .2, .15]; g.box('metal', 0, .3, 0, .7, .65, .45, c, 1); g.box('metal', 0, 1, 0, .55, .42, .42, [.75, .75, .7], 1); for (const s of [-1, 1]) { g.box('plain', s * .13, 1.17, .22, .12, .1, .02, glow([1, .85, .2]), 1); g.box('metal', s * .2, 0, 0, .2, .32, .3, [.3, .3, .35], 1); g.box('metal', s * .45, .35, .05, .15, .5, .2, [.3, .3, .35], 1); } g.tube('plain', [[0, 1.42, 0, .02], [0, 1.65, 0, .02]], 5, DK); g.ball('plain', 0, 1.7, 0, .07, .07, .07, glow([1, .2, .1]), 7, 5); });
MODELS.photo = flatten(g => { g.box('plain', 0, 0, 0, 1.3, 1, .08, [.4, .24, .1], 1); g.box('plain', 0, .1, .05, 1.1, .8, .02, [.95, .9, .75], 1); g.box('plain', 0, .1, .065, 1.1, .28, .01, [.35, .6, .25], 1); g.box('plain', 0, .38, .065, 1.1, .52, .01, [.45, .7, .9], 1); for (const [x, c] of [[-.3, [.9, .3, .1]], [0, [.2, .4, .9]], [.28, [.9, .4, .6]]]) { g.box('plain', x, .28, .08, .13, .26, .02, c, 1); g.ball('plain', x, .62, .09, .07, .08, .02, SKIN, 8, 4); } });
MODELS.ice = flatten(g => { const c = [.65, .88, 1]; for (const [x, z, h, r, t] of [[0, 0, 1.25, .5, 0], [.45, .2, .8, .3, .3], [-.4, .3, .9, .32, -.25], [.1, -.45, .85, .34, .1], [-.3, -.4, .6, .26, -.3]]) g.at(chain(tr(x, 0, z), rz(-t)), g => g.loft('plain', [[0, 0, 0, r], [0, h * .7, 0, r * .85], [0, h, 0, .02]], 6, (u) => mix(c, [1, 1, 1], u), 1)); });
MODELS.shard = flatten(g => g.loft('plain', [[0, 0, -.45, .01], [0, 0, 0, .15], [0, 0, .5, .01]], 5, glow([.55, .92, 1]), 1));
MODELS.rock = flatten(g => g.ball('rubble', 0, 0, 0, .9, .75, .85, (u, a) => { const k = .55 + .35 * Math.sin(a * 5 + u * 17); return [k, k * .92, k * .85]; }, 8, 5));
MODELS.fly = flatten(g => { g.tube('metal', [[0, 0, -.18, .05], [0, 0, .25, .035]], 6, glow([1, .85, .35])); });
MODELS.flag = flatten(g => { g.tube('metal', [[0, 0, 0, .09], [0, 5, 0, .07]], 6, [.7, .7, .7]); g.quad('plain', [0, 3.4, 0], [2.6, 3.5, .2], [2.6, 5, .2], [0, 4.9, 0], [.2, .8, .35]); g.quad('plain', [.9, 3.75, .1], [1.7, 3.8, .16], [1.7, 4.6, .16], [.9, 4.55, .1], [1, .85, .2]); });
})();
