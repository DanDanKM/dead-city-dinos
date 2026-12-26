'use strict';
/* shop.js: spend the coins. Blaze turns on a stand on the left; tap a picture on the right to try it on, then the big button buys it.
   Guns are earned in World 1; making them stronger, armour (more hearts) and dressing up cost coins. Everything bought is kept for good. */
(() => {
const { W, H, g, txt, circle, rr } = G, { chain, tr, ry, sc } = R.M, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const GI = ['🔫', '❄️', '🌋'], GC = ['#ffd34d', '#6fd6ff', '#ff6a2a'], PRICE = { gun: [0, 120, 350], armour: [150, 400, 800] };
const WEAR = [['hat', 'party', '🥳', 40], ['hat', 'cowboy', '🤠', 90], ['hat', 'pirate', '🏴‍☠️', 120], ['hat', 'top', '🎩', 150], ['hat', 'crown', '👑', 400], ['eyes', 'shades', '😎', 60], ['eyes', 'rose', '🕶️', 110], ['tail', 'bow', '🎀', 50], ['tail', 'mace', '⚔️', 180], ['horns', 'ice', '💎', 200], ['horns', 'lava', '🔥', 250], ['trail', 'stars', '⭐', 160], ['trail', 'rainbow', '🌈', 300]].map(([slot, id, ic, n]) => ({ slot, id, ic, n }));
const TABS = ['🔫', '🛡️', '🎩', '🏛️'], TORCH = 150, TW = 126; let S = null; // the last page is the museum: things from 2026 that fell out of the sky, nothing to buy
const P = () => G.prog, prep = () => { const p = P(); p.guns = p.guns || [1, 0, 0]; p.armour = p.armour || 0; p.own = p.own || []; p.wear = p.wear || {}; return p; };
const has = w => (P().own || []).includes(w.id);
/* everything for sale on a page: { x, y, w, h, ic, price, own, get() } */
function goods(tab) { const p = prep(), L = [], Y = 106, A = BUY.y - 12 - Y, grid = (i, r, h) => { const k = Math.min(h, (A - (r - 1) * 8) / r); return { x: 500 + i % 4 * 127, y: Y + Math.floor(i / 4) * (k + 8), w: 118, h: k }; }; // everything fits above the button, on a phone too
  if (tab === 3) MODELS.tech.list.forEach((id, i) => { const got = (p.tech || []).includes(i); L.push({ ...grid(i, 3, 130), tech: id, n: i, ic: got ? MODELS.tech.ic[i] : '❓', done: got, locked: !got, buy() {} }); });
  if (tab === 0) for (let i = 0; i < 3; i++) { const lv = p.guns[i], k = Math.min(126, (A - 24) / 3); L.push({ x: 500, y: Y + 6 + i * (k + 12), w: 500, h: k, gun: i, ic: GI[i], lv, locked: !lv, price: lv && lv < 3 ? PRICE.gun[lv] : 0, done: lv >= 3, buy() { p.guns[i]++; } }); }
  if (tab === 1) { const k = Math.min(240, A * .66); L.push(...[0, 1].map(i => ({ x: 500 + i * 255, y: Y + 14 + k + 14, w: 245, h: Math.min(120, A - k - 28), torch: i + 2, ic: i ? '🥽' : '🔦', price: !i && p.torch === 1 ? TORCH : 0, done: (p.torch || 0) > i + 1, locked: i ? !(p.torch > 2) : !p.torch, buy() { p.torch = 2; } }))); for (let i = 0; i < 3; i++) L.push({ x: 500 + i * 170, y: Y + 14, w: 158, h: k, arm: i + 1, ic: '🛡️', price: i === p.armour ? PRICE.armour[i] : 0, done: i < p.armour, locked: i > p.armour, buy() { p.armour = i + 1; } }); }
  if (tab === 2) WEAR.forEach((w, i) => { const own = has(w); L.push({ ...grid(i, 4, 100), w0: w, ic: w.ic, price: own ? 0 : w.n, done: own, on: p.wear[w.slot] === w.id, buy() { p.own.push(w.id); p.wear[w.slot] = w.id; } }); });
  return L; }
/* is anything new affordable? The shop button on the map glows then */
G.shopDeal = () => P() && [0, 1, 2].some(t => goods(t).some(q => q.price && !q.locked && q.price <= (P().coins || 0)));
const pickd = () => goods(S.tab)[S.sel] || goods(S.tab)[0], BUY = { x: 630, y: H - 142, w: 244, h: 92 }; // the button at the bottom
const bestSel = t => { const L = goods(t), i = L.findIndex(q => q.price && !q.locked && q.price <= (P().coins || 0)); return i >= 0 ? i : Math.max(0, L.findIndex(q => q.price && !q.locked)); };
G.modes.shop = {
  music: 'none',
  start(back) { prep(); S = { back: typeof back === 'function' ? back : null, t: 0, tab: 0, sel: 0, yaw: 2.6, spin: 0, puffs: [], no: 0, yes: 0 }; const t = [1, 0, 2].find(t => goods(t).some(q => q.price && !q.locked && q.price <= (P().coins || 0))); S.tab = t ?? 2; S.sel = bestSel(S.tab); G.setPad('none'); G.fx && G.fx('pick'); },
  update(dt) { S.t += dt; S.no = Math.max(0, S.no - dt * 2); S.yes = Math.max(0, S.yes - dt * .7); G.tune('calm'); if (!S.drag) { S.spin += ((S.tab === 2 && ['eyes', 'horns'].includes((pickd().w0 || {}).slot) ? 0 : .5) - S.spin) * Math.min(1, dt * 3); S.yaw += S.spin * dt; if (S.spin < .25) { const q = Math.atan2(Math.sin(.55 - S.yaw), Math.cos(.55 - S.yaw)); S.yaw += q * Math.min(1, dt * 3); } }
    const w = look().trail; if (w && Math.random() < dt * 26) S.puffs.push({ t: 0, a: Math.random() * 6.28, r: Math.random() * .8, n: S.puffs.length, k: w }); for (const b of S.puffs) b.t += dt; S.puffs = S.puffs.filter(b => b.t < 1.2); },
  draw() {
    const s = G.scene('city'), c = s.xz(9.5, 14), p = P(), w = look(), q = pickd(), arm = Math.max(p.armour || 0, S.tab === 1 ? q.arm || 0 : 0), gun = S.tab === 0 ? q.gun : 0;
    R.begin([c.x + 2.75, 3.6, c.z + 10.6], [c.x + 2.75, 1.75, c.z], .82, s.env); s.draw(); R.light(c.x - 3, 5, c.z + 4, [1.5, 1.2, .8], 12); R.flat(1, c.x, c.z, 3.4, [1, .7, .2], .8, 0, .1); R.flat(0, c.x, c.z, 4, [1, .6, .15], .35, 0, .09);
    if (S.tab === 3) { const y = 1.1 + .12 * Math.sin(S.t * 2); if (q.done) MODELS.tech.draw(chain(tr(c.x, y, c.z), ry(S.yaw), sc(2.1)), { id: q.n }, { rim: [.4, .4, .5] }); else for (let i = 0; i < 18; i++) { const a = i * 2.4 + S.t; R.puff(c.x + Math.sin(a) * .9, 1.4 + (i % 6) * .4, c.z + Math.cos(a) * .9, .7, [.5, .6, .8], .25, true); } }
    else MODELS.hero.draw(chain(tr(c.x, 0, c.z), ry(S.yaw)), { skin: G.X.skin(p, S.t), ph: S.t * 5, sp: w.trail ? .6 : 0, t: S.t, turn: Math.sin(S.t * .7) * .3, aim: 0, pitch: .05, gun, kick: 0, hero: G.player, buddy: G.player === 'Remi' ? 'Felix' : 'Remi', cheer: S.yes > 0 ? 1 : 0, gear: { armour: arm, wear: w }, galaxy: p.base && (p.base.eggs || []).length >= 5, gold: p.city && (p.city.eggs || []).length >= 5, rainbow: p.jungle && (p.jungle.eggs || []).length >= 5 });
    for (const b of S.puffs) { const k = b.t / 1.2, d = 2.8 + k * 2.2, a = S.yaw + Math.PI, x = c.x + Math.sin(a) * d + Math.cos(b.a) * b.r, z = c.z + Math.cos(a) * d + Math.sin(b.a) * b.r; G.trailPuff(b.k, x, .5 + b.r + k * .6, z, k, b.n); }
    if (S.yes > 0) for (let i = 0; i < 14; i++) { const a = i * 2.4 + S.t, u = 1 - S.yes; R.puff(c.x + Math.sin(a) * (1 + u * 3), 1 + u * 4 + (i % 3) * .5, c.z + Math.cos(a) * (1 + u * 3), .35, [1, .8, .25], S.yes, true); }
    R.end(S.t); G.show3d(); if (G.overlayOpen()) return;
    rr(484, 14, 528, H - 28, 30, 'rgba(24,17,13,.86)', '#ffb347', 4);
    TABS.forEach((ic, i) => { const x = 500 + i * TW, on = S.tab === i, deal = goods(i).some(q => q.price && !q.locked && q.price <= p.coins); rr(x, 28, TW - 8, 66, 20, on ? '#ff8a3a' : 'rgba(255,255,255,.12)', on ? '#fff' : 'rgba(255,255,255,.25)', on ? 4 : 2); txt(ic, x + TW / 2 - 4, 62, 40, '#fff'); if (deal && !on) circle(x + TW - 22, 40, 9 + 2 * Math.sin(S.t * 6), '#7dff5a'); });
    goods(S.tab).forEach((q, i) => { const on = i === S.sel, can = q.price && !q.locked && q.price <= p.coins, cx = q.x + q.w / 2, my = q.y + q.h / 2; g.globalAlpha = q.locked ? .55 : 1; rr(q.x, q.y, q.w, q.h, 20, on ? '#fff3d6' : q.on ? '#2f8f4a' : 'rgba(255,255,255,.13)', on ? '#ff8a3a' : can ? '#7dff5a' : 'rgba(255,255,255,.22)', on ? 5 : can ? 4 : 2); const ink = on ? '#3a2412' : '#fff';
      if (q.gun !== undefined) { circle(q.x + 66, my, Math.min(46, q.h * .4), GC[q.gun] + 'cc'); txt(q.ic, q.x + 66, my + 3, Math.min(54, q.h * .45), '#fff'); for (let k = 0; k < 3; k++) { const a = g.globalAlpha; if (k >= q.lv) g.globalAlpha = .25; txt('⭐', q.x + 170 + k * 62, my + 1, k < q.lv ? 46 : 32, '#fff'); g.globalAlpha = a; } if (q.locked) txt('🔒', q.x + 420, my + 1, 44, '#fff'); else if (q.done) txt('✅', q.x + 420, my + 1, 40, '#fff'); else price(q, q.x + 420, my + 1, 30, ink); }
      else if (q.arm) { const y = k => q.y + q.h * k; txt('🛡️', cx, y(.27), Math.min(64, q.h * .3), '#fff'); txt('❤️'.repeat(q.arm), cx, y(.575), 34, '#fff'); if (q.done) txt('✅', cx, y(.82), 38, '#fff'); else if (q.locked) txt('🔒', cx, y(.82), 38, '#fff'); else price(q, cx, y(.82), 30, ink); }
      else if (q.torch) { txt(q.ic, q.x + 62, my + 2, Math.min(60, q.h * .62), '#fff'); if (q.torch === 2) txt('⭐', q.x + 98, q.y + q.h * .3, 24, '#fff'); if (q.done) txt('✅', q.x + 176, my + 2, 38, '#fff'); else if (q.locked) txt(q.torch === 3 ? '🔒 🐊' : '🔒', q.x + 172, my + 2, 32, '#fff'); else price(q, q.x + 168, my + 2, 28, ink); }
      else if (q.tech) txt(q.ic, cx, my + 2, Math.min(66, q.h * .6), '#fff');
      else { txt(q.ic, cx, q.y + q.h * .4, Math.min(48, q.h * .5), '#fff'); if (q.on) txt('✅', q.x + q.w - 20, q.y + 20, 24, '#fff'); if (!q.done) price(q, cx, q.y + q.h * .8, 21, ink); else if (!q.on) circle(cx, q.y + q.h * .8, 6, '#7dff5a'); } g.globalAlpha = 1; });
    /* the big button: buy it, or put it on and take it off */
    { const can = q.price && !q.locked && q.price <= p.coins, jig = S.no > 0 ? Math.sin(S.no * 30) * 9 : 0, b = BUY, k = can ? 1 + .03 * Math.sin(S.t * 6) : 1; g.save(); g.translate(b.x + b.w / 2 + jig, b.y + b.h / 2); g.scale(k, k); const col = q.done ? (q.w0 ? (q.on ? '#8a5a3a' : '#2f8f4a') : '#3a4a40') : can ? '#2f8f4a' : '#5a4438'; rr(-b.w / 2, -b.h / 2, b.w, b.h, 30, col, can || (q.done && q.w0) ? '#fff' : 'rgba(255,255,255,.3)', 5);
      if (q.tech) txt(q.done ? q.ic + ' 🔊' : '🏛️ ' + (p.tech || []).length + ' / 12', 0, 3, 42, '#fff'); else if (q.done) txt(q.w0 ? (q.on ? q.ic + ' ⬇️' : q.ic + ' ⬆️') : '✅', 0, 3, 46, '#fff'); else if (q.locked) txt('🔒', 0, 3, 46, '#fff'); else if (can) txt('🪙 ' + q.price + ' 👍', 0, 3, 38, '#fff'); else { txt('🪙 ' + q.price, 0, -12, 32, '#ffd9a8'); const u = clamp((p.coins || 0) / q.price, 0, 1); rr(-90, 16, 180, 16, 8, '#0007'); rr(-90, 16, Math.max(16, 180 * u), 16, 8, '#ffe14d'); } g.restore(); }
    circle(56, H - 60, 40, '#ff8a3a'); g.beginPath(); g.arc(56, H - 60, 40, 0, 7); g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke(); txt('⬅️', 56, H - 58, 40, '#fff');
    rr(14, 12, 190, 60, 20, 'rgba(24,17,13,.8)'); txt('🪙', 46, 43, 34, '#fff'); txt(String(p.coins || 0), 74, 45, 34, '#ffe14d', 'left');
  },
  tap(q) { if (Math.hypot(q.x - 56, q.y - H + 60) < 56) { G.sfx('ding'); return S.back ? S.back() : G.setMode(G.modes.map, true); }
    const t = TABS.findIndex((_, i) => q.x > 500 + i * TW && q.x < 492 + (i + 1) * TW && q.y > 20 && q.y < 100); if (t >= 0) { S.tab = t; S.sel = bestSel(t); return G.sfx('ding'); }
    const i = goods(S.tab).findIndex(b => q.x > b.x && q.x < b.x + b.w && q.y > b.y && q.y < b.y + b.h); if (i >= 0) { const b = goods(S.tab)[i]; if (S.sel === i && b.done && b.w0) return wear(b); S.sel = i; if (b.tech && b.done) hear(b); return G.sfx('ding'); }
    if (q.x > BUY.x - 14 && q.x < BUY.x + BUY.w + 14 && q.y > BUY.y - 12 && q.y < BUY.y + BUY.h + 12) buy(); },
  repeat() {}
};
const price = (q, x, y, z, ink) => txt('🪙 ' + q.price, x, y, z, q.price <= (P().coins || 0) ? (ink === '#fff' ? '#9dff7a' : '#1f7a35') : ink);
/* what Blaze is wearing now, plus the thing being tried on */
function look() { const p = P(), w = { ...(p.wear || {}) }, q = S && S.tab === 2 && pickd(); if (q && q.w0) w[q.w0.slot] = q.w0.id; return w; }
function wear(b) { const p = P(), s = b.w0.slot; if (p.wear[s] === b.w0.id) delete p.wear[s]; else p.wear[s] = b.w0.id; G.fx('clink'); G.saveProg(); }
/* on a team, whoever pays, both kids get it */
const hear = q => G.sayNow('tech_' + q.tech);
function buy() { const p = P(), q = pickd(); if (q.tech) return q.done ? hear(q) : G.sfx('bonk'); if (q.done) return q.w0 ? wear(q) : G.sfx('bonk'); if (q.locked || q.price > (p.coins || 0)) { S.no = 1; return G.sfx('bonk'); }
  p.coins -= q.price; q.buy(); if (G.coop) { const was = G.player; for (const n of Object.keys(G.coop)) { const o = G.coop[n]; if (o === p) continue; o.guns = p.guns.map((v, i) => Math.max(v, (o.guns || [1, 0, 0])[i])); o.armour = Math.max(o.armour || 0, p.armour); o.torch = Math.max(o.torch || 0, p.torch || 0); o.own = [...new Set([...(o.own || []), ...p.own])]; } for (const n of Object.keys(G.coop)) { G.usePlayer(n); G.saveProg(); } G.usePlayer(was); } else G.saveProg();
  S.yes = 1; G.jingle(); G.fx('pick'); if (q.gun !== undefined) G.sayNow('up_' + q.gun); if (q.torch) G.sayNow('torch_2'); }
/* what comes out behind Blaze: used here and while riding. k = age, 0 to 1 */
const RB = [[1, .2, .2], [1, .6, .1], [1, .95, .2], [.25, .9, .3], [.25, .55, 1], [.7, .3, 1]];
G.trailPuff = (kind, x, y, z, k, n) => kind === 'rainbow' ? R.puff(x, y, z, .6 + k * .5, RB[n % 6], .85 * (1 - k), true) : R.puff(x, y, z, (.24 + .2 * Math.abs(Math.sin(n + k * 9))) * (1.2 - k), n % 3 ? [1, .85, .3] : [.8, .9, 1], 1 - k, true);
let grab = null; G.cv.addEventListener('pointerdown', e => { if (G.mode !== G.modes.shop) return; const q = G.canvasXY(e); if (q.x < 470 && q.y < H - 110) { grab = q.x; S.drag = true; } }); G.cv.addEventListener('pointermove', e => { if (!S || !S.drag) return; const q = G.canvasXY(e); S.yaw += (q.x - grab) * .012; grab = q.x; }); for (const ev of ['pointerup', 'pointercancel']) G.cv.addEventListener(ev, () => { if (S) S.drag = false; });
})();
