'use strict';
/* board.js: the mystery board. Everything the crew has wondered about is pinned up here as a picture, tied together with red string.
   A card starts dark, turns into a question when somebody in the game asks it, and is solved when the story gives the answer. Tap to hear.
   G.prog.board = { id: 1 (a question) or 2 (solved) }, G.prog.fresh = the cards that nobody has tapped yet. */
(() => {
const { W, H, g, C, txt, circle, rr, clamp } = G, story = (P, w) => !!(P[w] && P[w].story), nugs = P => (P.sec || []).filter(i => i.startsWith('nug')).length, once = (P, k) => !!(P.once && P.once[k]);
const eggs = P => C.levels.reduce((n, l) => n + ((P[l.id] && P[l.id].eggs) || []).length, 0);
/* q, a: the lines. mq, ma: the ride has already said this one in its own way, so it is not said again there. tie: the card its string runs to */
const CLUES = G.CLUES = [
  { id: 'made', ic: '🦕', pic: '👵🧪', q: 'q_made', a: 'story_1', ma: 1, ask: P => (P.beat || 0) >= 3, ans: P => story(P, 'city') },
  { id: 'dino', ic: '😡', pic: '📡🦖', q: 'q_dino', a: 'story_1_j', ma: 1, ask: P => (P.beat || 0) >= 12, ans: P => story(P, 'jungle') },
  { id: 'coins', ic: '🪙', pic: '🦖😋', q: 'q_coins', a: 'a_coins', ask: P => (P.beat || 0) >= 24, ans: P => story(P, 'base') },
  { id: 'orbit', ic: '📡', pic: '🛰️💙', q: 'end_5', mq: 1, a: 'story_2_c', ma: 1, ask: P => P.unlocked >= 3, ans: P => story(P, 'core') },
  { id: 'eggs', ic: '🥚', pic: '🎂👵', q: 'q_eggs', a: 'a_eggs', ask: P => eggs(P) >= 2, ans: P => story(P, 'core') },
  { id: 'keg', ic: '🛢️', pic: '🚀🚀', q: 'q_keg', a: 'a_keg', ask: P => (P.bangs || 0) >= 2, ans: P => story(P, 'sewer') },
  { id: 'cell', ic: '🔋', pic: '🎁👩🏽‍🚀', q: 'q_cell', a: 'a_cell', ask: P => (P.cells || 0) >= 3, ans: P => story(P, 'nuke') },
  { id: 'silver', ic: '👽', pic: '👩🏽‍🚀👋', q: 'watch_2', mq: 1, a: 'story_2_n', ma: 1, ask: P => once(P, 'watch'), ans: P => story(P, 'nuke') },
  { id: 'nug', ic: '🐔', pic: '🐣➜🦖', q: 'q_nug', a: 'a_nug', ma: 1, ask: P => nugs(P) >= 2, ans: P => nugs(P) >= 6 },
  { id: 'door', ic: '🧩', pic: '🧠💡', q: 'q_door', a: 'a_door', ask: P => Object.keys(P.puz || {}).length > 0, ans: P => story(P, 'core') },
  { id: 'king', ic: '👑', pic: '🔒👧👦', q: 'q_king', a: 'a_king', ask: P => P.unlocked >= 1, ans: P => story(P, 'core') },
  { id: 'moon', ic: '🌙', pic: '🌍', q: 'moon_2', mq: 1, a: 'earth', ma: 1, ask: P => once(P, 'moon_2'), ans: P => once(P, 'earth') }
];
const everyone = () => G.coop ? Object.values(G.coop) : [G.prog], TIES = [[0, 1], [1, 2], [0, 4], [1, 5], [3, 7], [4, 8], [5, 6], [6, 7], [7, 11], [8, 9], [9, 10], [2, 3], [10, 5]];
/* move every card on as far as the story has got. Gives back what is new, for the ride to talk about. quiet: somebody who has played before the board existed */
G.clueSync = quiet => { const P = G.prog, first = !P.board, B = P.board = P.board || {}, out = []; P.fresh = P.fresh || [];
  for (const c of CLUES) { const was = B[c.id] || 0, n = c.ans(P) ? 2 : c.ask(P) ? 1 : 0; if (n <= was) continue; B[c.id] = n; if (!P.fresh.includes(c.id)) P.fresh.push(c.id); if (!(first && quiet)) out.push({ ic: n > 1 ? c.pic : c.ic, n, key: n > 1 ? c.a : c.q, mute: n > 1 ? c.ma : c.mq }); for (const q of everyone()) if (q !== P) { q.board = q.board || {}; q.board[c.id] = Math.max(q.board[c.id] || 0, n); q.fresh = q.fresh || []; if (!q.fresh.includes(c.id)) q.fresh.push(c.id); } }
  if (out.length || first) { if (!G.coop) G.saveProg(); else { const was = G.player; for (const n of Object.keys(G.coop)) { G.usePlayer(n); G.saveProg(); } G.usePlayer(was); } } return out; };
G.boardNews = () => G.prog ? (G.prog.fresh || []).length : 0;
const solved = () => CLUES.filter(c => (G.prog.board || {})[c.id] === 2).length;

/* ---------- the board itself ---------- */
const CW = 212, Y0 = 92, FOOT = 26, CH = () => (H - Y0 - FOOT) / 3 - 16, X = i => 152 + (i % 4) * 240, Y = i => Y0 + CH() / 2 + Math.floor(i / 4) * (CH() + 16), tilt = i => ((i * 37) % 7 - 3) * .012;
let S = null;
const card = (i, m) => { const c = CLUES[i], n = (G.prog.board || {})[c.id] || 0, h = CH(), f = S.flip[c.id] ?? 0, x = X(i), y = Y(i), on = S.on === i, z = on ? 1.06 : 1, fresh = n && (G.prog.fresh || []).includes(c.id); g.save(); g.translate(x, y + 0); g.rotate(tilt(i)); g.scale(z * Math.max(.04, Math.abs(Math.cos(f * Math.PI))), z);
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(-CW / 2 + 5, -h / 2 + 7, CW, h); rr(-CW / 2, -h / 2, CW, h, 8, n === 2 ? '#fff6dc' : n ? '#f1e3c4' : '#4a3a2c', on ? '#ff8a3a' : n === 2 ? '#3fae5a' : 'rgba(0,0,0,.25)', on ? 6 : n === 2 ? 5 : 2);
  if (!n) { g.globalAlpha = .4; txt('❓', 0, 6, Math.min(56, h * .42), '#fff'); g.globalAlpha = 1; } else if (n === 1) { txt(c.ic, -30, 6, Math.min(74, h * .52), '#fff'); txt('?', 56, 8, Math.min(84, h * .6), '#d1382a'); } else { txt(c.ic, -CW / 2 + 32, -h / 2 + 32, 30, '#fff'); txt(c.pic, 0, 10, c.pic.length > 5 ? Math.min(46, h * .38) : Math.min(60, h * .46), '#fff'); txt('✅', CW / 2 - 24, h / 2 - 22, 28, '#fff'); }
  if (fresh) { const k = 1 + .12 * Math.sin(m * 6 + i); g.scale(k, k); circle((CW / 2 - 14) / k, (-h / 2 + 12) / k, 19, '#ff4a35'); txt('!', (CW / 2 - 14) / k, (-h / 2 + 13) / k, 28, '#fff'); } g.restore(); circle(x, y - h / 2 + 5, 9, '#7a1610'); circle(x - 2, y - h / 2 + 2, 7, '#ff4a35'); };
G.modes.board = {
  music: 'none',
  start(back) { S = { t: 0, on: -1, flip: {}, back: typeof back === 'function' ? back : null }; G.clueSync(true); G.setPad('none'); G.fx && G.fx('pick'); const P = G.prog; if (!P.boardSeen) { P.boardSeen = 1; G.saveProg(); G.sayNow('board_go'); } else if (solved() === CLUES.length && P.boardSeen < 2) { P.boardSeen = 2; G.saveProg(); G.sayNow('board_all'); } },
  update(dt) { S.t += dt; G.tune('calm'); for (const k of Object.keys(S.flip)) { S.flip[k] = Math.max(0, S.flip[k] - dt * 2.4); if (!S.flip[k]) delete S.flip[k]; } },
  draw() { const t = S.t, B = G.prog.board || {}; g.fillStyle = '#5a3b22'; g.fillRect(0, 0, W, H); rr(12, 12, W - 24, H - 24, 16, '#b98a55', '#3a2412', 10); g.fillStyle = 'rgba(80,45,20,.22)'; for (let i = 0; i < 260; i++) g.fillRect(18 + (i * 97) % (W - 40), 18 + (i * 61) % (H - 40), 3, 2);
    { const v = g.createRadialGradient(W / 2, H * .45, 200, W / 2, H * .5, 720); v.addColorStop(0, 'rgba(255,220,150,.22)'); v.addColorStop(1, 'rgba(20,8,0,.55)'); g.fillStyle = v; g.fillRect(12, 12, W - 24, H - 24); }
    CLUES.forEach((c, i) => card(i, t));
    /* red string between the cards that belong together, once both are up */
    const h = CH(); for (const [a, b] of TIES) { if (!B[CLUES[a].id] || !B[CLUES[b].id]) continue; const x0 = X(a), y0 = Y(a) - h / 2 + 4, x1 = X(b), y1 = Y(b) - h / 2 + 4, both = B[CLUES[a].id] === 2 && B[CLUES[b].id] === 2; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + 18 + 2 * Math.sin(t * 1.5 + a), x1, y1); g.strokeStyle = both ? '#e0241a' : 'rgba(200,40,30,.5)'; g.lineWidth = both ? 5 : 3; g.stroke(); }
    circle(52, 48, 34, '#ff8a3a'); g.beginPath(); g.arc(52, 48, 34, 0, 7); g.strokeStyle = '#fff'; g.lineWidth = 4; g.stroke(); txt('⬅️', 52, 50, 34, '#fff'); rr(W / 2 - 130, 20, 260, 54, 18, 'rgba(30,16,8,.8)'); txt('🕵️ ' + solved() + ' / ' + CLUES.length, W / 2, 49, 34, '#ffe14d');
    const sec = G.prog.sec || []; rr(W - 196, 20, 172, 54, 18, 'rgba(30,16,8,.8)'); txt('🤫 ' + sec.length + ' / ' + G.SECRETS.length, W - 110, 49, 30, '#fff'); },
  tap(q) { if (Math.hypot(q.x - 52, q.y - 48) < 52) { G.sfx('ding'); return S.back ? S.back() : G.setMode(G.modes.map, true); } const h = CH(), i = CLUES.findIndex((c, i) => Math.abs(q.x - X(i)) < CW / 2 + 10 && Math.abs(q.y - Y(i)) < h / 2 + 7); if (i < 0) return; const c = CLUES[i], n = (G.prog.board || {})[c.id] || 0; S.on = i; if (!n) { G.sfx('bonk'); return; } const F = G.prog.fresh || [], k = F.indexOf(c.id); if (k >= 0) { F.splice(k, 1); G.saveProg(); } S.flip[c.id] = 1; G.fx('pop'); G.sayNow(n === 2 ? c.a : c.q); },
  repeat() { const c = CLUES[S.on], n = c && (G.prog.board || {})[c.id]; G.sayNow(n ? n === 2 ? c.a : c.q : 'board_go'); }
};
})();
