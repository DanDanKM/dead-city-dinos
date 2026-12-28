'use strict';
/* engine.js: the shared kids-game engine, taken from Croc Crossing (Dec 2026).
   Helpers, the iPad-proof audio engine, voices, music, input, profiles, grown-up settings, share, offline and the level flow.
   Game-specific things live in content.js (data + every spoken line) and modes/*.js (one mini game per file).
   Change the audio section only with care: every line in it fixes a real iPad glitch (see the skill's references/audio-ios.md). */
const G = window.G = {};
(() => {
const C = G.C = window.CONTENT, LINES = window.LINES = window.LINES || {}, CFG = C.game;
const W = G.W = CFG.width || 704, H = G.H = CFG.height || 832, T = G.T = 64;
const cv = G.cv = document.getElementById('game'), g = G.g = cv.getContext('2d');
const HD = 1.5; cv.width = W * HD; cv.height = H * HD; g.setTransform(HD, 0, 0, HD, 0, 0); // drawn finer than its own W x H, so it is crisp on an iPad
const FONT = G.FONT = (CFG.font ? "'" + CFG.font + "', " : '') + 'system-ui, sans-serif';
const KEY = CFG.slug; // localStorage prefix: <slug>-<player>, <slug>-settings ...
G.rnd = (a, b) => a + Math.random() * (b - a);
G.ri = (a, b) => Math.floor(G.rnd(a, b + 1));
G.pick = a => a[Math.floor(Math.random() * a.length)];
G.shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
G.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
G.LET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
G.KIDS = C.kids.map(k => k.name);
G.COLORS = { Guest: '#8e44ad' }; C.kids.forEach(k => G.COLORS[k.name] = k.colour);
G.kid = n => C.kids.find(k => k.name === n);
if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) { this.rect(x, y, w, h); };

/* ---------- drawing helpers ---------- */
G.rr = (x, y, w, h, r, fill, stroke, lw = 3) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); } };
G.txt = (s, x, y, size, col, align = 'center', weight = 800) => { g.font = weight + ' ' + size + 'px ' + FONT; g.fillStyle = col; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y); };
G.fitTxt = (s, x, y, maxW, size, col, weight = 800) => { g.font = weight + ' ' + size + 'px ' + FONT; const w = g.measureText(s).width; if (w > maxW) size = Math.max(10, Math.floor(size * maxW / w)); G.txt(s, x, y, size, col, 'center', weight); };
G.circle = (x, y, r, col) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = col; g.fill(); };
/* the player's little character: their colour, their initial (★ for a friend). Give each kid something of their own (hair, a bow, a hat) in drawKidExtra. */
G.drawKid = (x, y, s, who) => {
  who = who || G.player; const col = G.COLORS[who] || '#ff7a1a';
  g.save(); g.translate(x, y); g.scale(s, s);
  g.globalAlpha = .25; G.circle(0, 22, 18, '#000'); g.globalAlpha = 1;
  G.rr(-16, -2, 32, 26, 10, col); G.txt(who === 'Guest' ? '★' : who[0], 0, 11, 18, '#fff');
  G.circle(0, -14, 16, '#ffd9b3');
  g.beginPath(); g.arc(0, -18, 16, Math.PI, 0); g.fillStyle = '#7a4a22'; g.fill();
  G.circle(-6, -12, 3, '#222'); G.circle(6, -12, 3, '#222');
  g.beginPath(); g.arc(0, -7, 6, .2, Math.PI - .2); g.strokeStyle = '#a33'; g.lineWidth = 2; g.stroke();
  G.drawKidExtra && G.drawKidExtra(who);
  g.restore();
};
G.hudBar = (mid, right) => {
  g.fillStyle = CFG.bar || '#123b2c'; g.fillRect(0, 0, W, T);
  G.drawKid(36, T / 2 + 4, .8);
  if (mid) G.fitTxt(mid, W / 2, T / 2 + 1, W - 280, 26, '#ffe14d');
  if (right) G.txt(right, W - 70, T / 2, 20, '#fff', 'right', 700);
  G.txt('🔊', W - 36, T / 2, 30, '#fff'); // tap = hear it again
};
G.hint = s => { G.rr(W / 2 - 260, T + 10, 520, 40, 14, '#00000066'); G.fitTxt(s, W / 2, T + 31, 500, 21, '#fff', 700); };

/* ---------- audio: one context, one mixer ---------- */
/* Voice, music and sound effects all go through one master gain and a limiter, so sounds that overlap never clip
   (clipping is what crackles on the iPad). The 'playback' latency hint gives iOS a bigger audio buffer, so a busy
   frame can't make the sound stutter. Only the Web Audio path is used: switching to <audio> elements or the
   device voice changes the iPad's audio session mid-game, which is another source of glitches. */
let ac = null, master = null, unlocked = false, badSince = 0;
try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {} // iOS 17+: sound plays like a video, even with the iPad on silent
function ctx() {
  if (ac) return ac;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  try { try { ac = new AC({ latencyHint: 'playback' }); } catch (e) { ac = new AC(); } } catch (e) { ac = null; return null; }
  const lim = ac.createDynamicsCompressor();
  lim.threshold.value = -6; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = .003; lim.release.value = .2;
  master = ac.createGain(); master.gain.value = .85; master.connect(lim); lim.connect(ac.destination);
  ac.onstatechange = () => { if (ac.state === 'running') { badSince = 0; if (G.resumeMusic) G.resumeMusic(); } };
  return ac;
}
G.ac = ctx;
G.out = () => (ctx(), master);
G.audioInit = () => {
  if (!ctx()) return;
  const now = performance.now();
  if (G.audioDead || (ac.state !== 'running' && badSince && now - badSince > 1500)) rebuildAudio(); // stuck: start a fresh one
  if (ac.state !== 'running') { if (!badSince) badSince = now; ac.resume().catch(() => {}); } // 'suspended', or iOS 'interrupted' after a call, Siri or an app switch
  if (!unlocked) { unlocked = true; try { const s = ac.createBufferSource(); s.buffer = ac.createBuffer(1, 1, 22050); s.connect(ac.destination); s.start(0); } catch (e) {} } // unlocks older iOS
  if (ac.state === 'running' && G.resumeMusic) G.resumeMusic();
};
// iOS only lets audio start inside a touch, click or key press: every one of them wakes the audio
['pointerdown', 'touchend', 'keydown'].forEach(ev => addEventListener(ev, () => G.audioInit(), { capture: true, passive: true }));
// leaving the app pauses the sound; coming back picks it up again
document.addEventListener('visibilitychange', () => {
  if (!ac) return;
  if (document.hidden) { G.stopVoice(); ac.suspend().catch(() => {}); } else ac.resume().catch(() => {});
});
const audioOn = () => ac && ac.state === 'running';

/* ---------- sound effects ---------- */
const SFX = { hop: ['square', 520, 780, .08, .05], ding: ['triangle', 880, 1320, .25, .12], chomp: ['sawtooth', 200, 50, .3, .14],
  splash: ['triangle', 500, 80, .4, .12], bonk: ['square', 300, 120, .25, .1], bump: ['square', 130, 70, .12, .1], star: ['sine', 1200, 1800, .12, .08],
  cast: ['sine', 300, 900, .35, .08], reel: ['square', 900, 700, .04, .03], honk: ['square', 440, 400, .18, .06], whoosh: ['sawtooth', 200, 800, .3, .05],
  drum: ['sine', 170, 55, .28, .4], snap: ['square', 2400, 900, .06, .07], kick: ['triangle', 260, 120, .1, .2], motor: ['sawtooth', 90, 80, .15, .025] };
let sfxLive = 0;
G.sfx = (type, delay = 0) => {
  const s = SFX[type];
  if (!s || (G.settings && G.settings.quiet) || !audioOn() || sfxLive > 6) return; // at most a handful of beeps at once
  const t = ac.currentTime + delay + .005, o = ac.createOscillator(), gn = ac.createGain();
  o.type = s[0]; o.frequency.setValueAtTime(s[1], t); o.frequency.exponentialRampToValueAtTime(s[2], t + s[3]);
  gn.gain.setValueAtTime(.0001, t); gn.gain.exponentialRampToValueAtTime(s[4], t + .008); gn.gain.exponentialRampToValueAtTime(.0001, t + s[3]); // tiny fade-in: no click
  o.connect(gn); gn.connect(master); sfxLive++;
  o.onended = () => { sfxLive--; o.disconnect(); gn.disconnect(); };
  o.start(t); o.stop(t + s[3] + .02);
};
G.jingle = () => {
  if (!audioOn() || G.settings.quiet) return;
  [0, .12, .24, .4].forEach((d, i) => {
    const t = ac.currentTime + d + .005, o = ac.createOscillator(), gn = ac.createGain();
    o.type = 'triangle'; o.frequency.value = [523, 659, 784, 1047][i];
    gn.gain.setValueAtTime(.0001, t); gn.gain.exponentialRampToValueAtTime(.12, t + .01); gn.gain.exponentialRampToValueAtTime(.0001, t + .3);
    o.connect(gn); gn.connect(master); o.onended = () => { o.disconnect(); gn.disconnect(); }; o.start(t); o.stop(t + .32);
  });
};

/* ---------- voices: ElevenLabs clips, played back-to-back with a short natural pause ---------- */
/* voice/index.json is { key: version }: the version is in the clip's URL, so a re-voiced line replaces the old one in the offline cache. */
/* fetch with a time limit: on weak wifi in the car a request can hang for a minute, which would leave the narrator silent */
const fetchT = (url, ms, opt = {}) => { const ctl = window.AbortController ? new AbortController() : null; const to = setTimeout(() => ctl && ctl.abort(), ms);
  return fetch(url, ctl ? { ...opt, signal: ctl.signal } : opt).finally(() => clearTimeout(to)); };
const have = new Set(), ver = {};
const indexFromCache = () => window.caches ? caches.match('voice/index.json', { ignoreSearch: true }).then(r => r ? r.json() : null).catch(() => null) : Promise.resolve(null);
G.voiceIndexOk = false;
/* the PC download (tools/Make-Release.ps1) is opened straight from a folder, where a page may not fetch files: its voices come along in voice-pack.js */
const PACK = window.VOICE_PACK || null, unpack = k => { const s = atob(PACK.clips[k]), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a.buffer; };
const haveReady = (PACK ? Promise.resolve(PACK.index) : fetchT('voice/index.json', 5000, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null))
  .then(a => a && typeof a === 'object' ? a : indexFromCache()) // offline, or a wifi login page instead of the list: use the saved copy
  .then(a => {
    if (Array.isArray(a)) a.forEach(k => have.add(k)); else if (a) for (const k in a) { have.add(k); ver[k] = a[k]; }
    G.voiceIndexOk = have.size > 0;
    if (window.LOCAL_LINES) for (const k in LOCAL_LINES) { have.add(k); if (!LINES[k]) LINES[k] = LOCAL_LINES[k]; } // local-only lines (gitignored local-lines.js + voice clips): playable here, never published
  }).catch(() => {});
G.voiceUrl = k => 'voice/' + encodeURIComponent(k) + '.mp3' + (ver[k] ? '?v=' + ver[k] : '');
G.voiceKeys = () => haveReady.then(() => Object.keys(ver)); // the published clips (not the local-only Larrakia ones)
const isIOS = /iP(hone|ad|od)/.test(navigator.platform) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); G.isIOS = isIOS || /[?&]pad=1/.test(location.search); // ?pad=1 shows the iPad controls on a PC
G.noClip = new Set(); // lines asked for that have no clip (checked in testing)
let vq = [], vbusy = false, curSrc = null, curGain = null, ttsVoice = null, vToken = 0, talkStart = 0;
/* tap while the narrator talks: skip ahead to the last line queued (usually the question), or stop */
G.skipTalk = () => { if (!vbusy || performance.now() - talkStart < 700) return; const lastK = vq.length ? vq[vq.length - 1] : null; G.stopVoice(); G.caption = null; if (lastK) G.say(lastK); };
/* decoding: one clip at a time (bursts of decoding are what make the iPad's audio stutter), and only the last 60 clips
   are kept in memory, so an hour on a plane can't fill it up */
const bufs = new Map(), MAXBUFS = 60;
const wait = ms => new Promise(r => setTimeout(r, ms));
/* one decode queue for voice and music. The line about to be spoken jumps the queue; a slow decode gives up waiting
   (the line shows as a caption) but the queue still waits for it to finish, so decodes never pile up on top of each other. */
const dq = [], hot = new Set(); let dqBusy = false; // hot: lines asked to play now, still downloading
function decode(ab, ms = 4000, hi = false, tag = null) {
  hi = hi || hot.has(tag); hot.delete(tag);
  return new Promise(res => { const it = { ab, ms, res, tag }; hi ? dq.unshift(it) : dq.push(it); pump(); });
}
function bump(tag) { const i = dq.findIndex(x => x.tag === tag); if (i > 0) dq.unshift(dq.splice(i, 1)[0]); }
async function pump() {
  if (dqBusy) return; const it = dq.shift(); if (!it) return; dqBusy = true;
  const real = new Promise(res => { try { const p = ac.decodeAudioData(it.ab, b => res(b), () => res(null)); if (p && p.catch) p.catch(() => res(null)); } catch (e) { res(null); } });
  Promise.race([real, wait(it.ms).then(() => null)]).then(it.res);
  await Promise.race([real, wait(20000)]);
  dqBusy = false; pump();
}
/* some clips end with a second or two of silence: play only the spoken part (plus a breath), so lines follow on naturally */
function trimClip(b, k) {
  try { const d = b.getChannelData(0), sr = b.sampleRate; let s = 0, e = d.length - 1;
    while (s < d.length && Math.abs(d[s]) < .01) s++; while (e > s && Math.abs(d[e]) < .01) e--;    const off = Math.max(0, s / sr - .05), end = Math.min(b.duration, e / sr + .2); if (end - off > .2) b._trim = [off, end - off]; if ((C.level || []).includes((C.who || {})[k])) levelClip(b, s, e); } catch (x) {}
  return b;
}
/* a character whose recordings came out quiet (content.js "level") is brought up to match the others; loud peaks are rounded off, not clipped */
function levelClip(b, s, e) {
  const d = b.getChannelData(0); let q = 0; for (let i = s; i <= e; i++) q += d[i] * d[i];
  const up = Math.min(4, .175 / (Math.sqrt(q / (e - s + 1)) || 1)); if (up <= 1) return;
  for (let c = 0; c < b.numberOfChannels; c++) { const x = b.getChannelData(c); for (let i = 0; i < x.length; i++) { const v = x[i] * up, a = Math.abs(v); x[i] = a <= .7 ? v : Math.sign(v) * (.7 + .28 * Math.tanh((a - .7) / .28)); } }
}
G.clipBuffer = k => haveReady.then(() => loadClip(k)); // for tests: the clip exactly as it is played
function loadClip(k, hi = false) {
  if (!have.has(k) || !ctx()) return Promise.resolve(null);
  let p = bufs.get(k);
  if (hi) { hot.add(k); bump(k); }
  if (p) { bufs.delete(k); bufs.set(k, p); return p; } // most recently used moves to the back
  p = (PACK && PACK.clips[k] ? Promise.resolve().then(() => unpack(k)) : fetchT(G.voiceUrl(k), 8000).then(r => r.ok ? r.arrayBuffer() : null)).then(ab => ab ? decode(ab, 4000, hi, k) : null).then(b => b && trimClip(b, k)).catch(() => null)
    .then(b => { if (!b && bufs.get(k) === p) bufs.delete(k); return b; }); // a failed clip is tried again next time, not remembered as missing
  bufs.set(k, p);
  while (bufs.size > MAXBUFS) bufs.delete(bufs.keys().next().value);
  return p;
}
G.preload = (...keys) => haveReady.then(() => keys.flat().filter(Boolean).slice(0, 12).forEach(k => loadClip(k)));
const gapAfter = k => (LINES[k] || '').endsWith('...') ? .08 : /^(l_|n_|w_)/.test(k) ? .3 : .2; // a longer breath after single letters, numbers and words
G.speaking = () => vbusy;
/* captions: in quiet mode (plane, no headphones), and as a stand-in if a clip can't play */
G.caption = null;
function drawCaption(dt) {
  if (G.comms) return G.comms(dt); // comms.js shows who is talking
  const c = G.caption; if (!c) return; c.t -= dt; if (c.t <= 0 || (!G.settings.quiet && !c.force)) { G.caption = null; return; }
  g.font = '800 30px ' + FONT; const words = c.text.split(' '), lines = [''];
  for (const w of words) { const t = (lines[lines.length - 1] + ' ' + w).trim(); if (g.measureText(t).width > W - 120 && lines[lines.length - 1]) lines.push(w); else lines[lines.length - 1] = t; }
  const show = lines.slice(0, 3), h = 26 + show.length * 38, y = G.mode?.captionTop ?? H - h - 14;
  g.globalAlpha = Math.min(1, c.t * 3); G.rr(24, y, W - 48, h, 22, '#fff8ecee', '#1d2a24', 3);
  G.txt('💬', 52, y + h / 2, 28, '#000');
  show.forEach((l, i) => G.txt(l, W / 2 + 18, y + 32 + i * 38, 30, '#1d2a24'));
  g.globalAlpha = 1;
}
function pickVoice() {
  if (ttsVoice || !window.speechSynthesis) return ttsVoice;
  const vs = speechSynthesis.getVoices();
  ttsVoice = vs.find(v => new RegExp(((C.game && C.game.ttsLang) || 'en-AU'), 'i').test(v.lang)) || vs.find(v => /en-GB/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang)) || null;
  return ttsVoice;
}
if (window.speechSynthesis) speechSynthesis.onvoiceschanged = () => { ttsVoice = null; pickVoice(); };
G.say = (...keys) => { const ks = keys.flat().filter(Boolean).map(k => G.oopsKey ? G.oopsKey(k) : k); G.preload(ks); vq.push(...ks); if (!vbusy) nextVoice(); };
G.pendingSay = null; // e.g. a family host or 'your turn' line, said before the next mode's own intro
G.sayNow = (...keys) => { G.stopVoice(); if (G.pendingSay) { keys = [G.pendingSay, ...keys]; G.pendingSay = null; } G.say(...keys); };
G.stopVoice = () => {
  vq = []; vToken++; G.nowLine = null;
  if (curSrc) { // a 30 ms fade instead of a hard cut, which clicks
    const s = curSrc, gn = curGain; s.onended = null; curSrc = curGain = null;
    try { const t = ac.currentTime; gn.gain.cancelScheduledValues(t); gn.gain.setValueAtTime(gn.gain.value, t); gn.gain.linearRampToValueAtTime(0, t + .03); s.stop(t + .04); } catch (e) { try { s.stop(); } catch (e2) {} }
    setTimeout(() => { try { s.disconnect(); gn.disconnect(); } catch (e) {} }, 150);
  }
  if (window.speechSynthesis && speechSynthesis.speaking) speechSynthesis.cancel();
  vbusy = false;
};
G.lineText = k => LINES[k] || (k.startsWith('w_') ? k.slice(2) : '');
const waitRunning = ms => new Promise(res => { const t0 = performance.now(), chk = () => (audioOn() || performance.now() - t0 > ms) ? res() : setTimeout(chk, 40); chk(); });
function showLine(text, k, tok, force) { // a caption instead of sound, then carry on
  G.caption = { text, t: Math.min(4.5, 1.1 + text.length * .055), k, force };
  setTimeout(() => { if (tok === vToken) nextVoice(); }, G.caption.t * 1000);
}
async function nextVoice() {
  const k = vq.shift(); if (k === undefined) { vbusy = false; G.nowLine = null; return; }
  vbusy = true; const tok = vToken; talkStart = performance.now();
  const text = G.lineText(k);
  if (!text) { nextVoice(); return; }
  G.nowLine = { k, text };
  if (G.settings.quiet) return showLine(text, k, tok, false); // quiet mode: captions only
  await haveReady;
  if (!have.has(k)) { G.noClip.add(k); if (isIOS) showLine(text, k, tok, true); else tts(text, tok, k); return; } // no clip (rare): the PC's own voice reads it; on the iPad a caption (its speech engine grabs the audio session and makes Web Audio stutter)
  const buf = await loadClip(k, true);
  if (tok !== vToken) return;
  if (buf && ac && !audioOn()) { ac.resume().catch(() => {}); await waitRunning(900); if (tok !== vToken) return; }
  if (!buf || !audioOn()) return showLine(text, k, tok, true); // audio still locked or clip missing: show it, don't switch audio paths
  const src = ac.createBufferSource(), gn = ac.createGain(); src.buffer = buf; src.connect(gn); gn.connect(master); curSrc = src; curGain = gn;
  let fin = false;
  const done = () => { if (fin || tok !== vToken) return; fin = true; try { src.disconnect(); gn.disconnect(); } catch (e) {} curSrc = curGain = null; setTimeout(() => { if (tok === vToken) nextVoice(); }, gapAfter(k) * 1000); };
  src.onended = done;
  const [off, len] = buf._trim || [0, buf.duration];
  setTimeout(done, len * 1000 + 700); // in case 'ended' never comes (the iPad's audio was interrupted)
  src.start(ac.currentTime + .01, off, len);
}
const CASTV = { tex: [1.12, 1.15, /guy|mark/i, false], nova: [1.05, 1.25, /aria|jenny|zira|samantha/i, true], jax: [.92, .55, /david|eric/i, false], sarge: [1.08, .75, /george|christopher|david|james/i, false] }; // stand-in voices: speed, pitch, name, female
function tts(text, tok, k = '') {
  if (!window.speechSynthesis) return showLine(text, k, tok, true);
  const u = new SpeechSynthesisUtterance(text), P = CASTV[G.whoSays ? G.whoSays(k) : 'tex'] || CASTV.tex, vs = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)); u.rate = P[0]; u.pitch = P[1];
  u.lang = (C.game && C.game.ttsLang) || 'en-AU'; const v = vs.find(v => P[2].test(v.name)) || vs.find(v => P[3] === /zira|jenny|aria|female|samantha|hazel|susan|karen|catherine/i.test(v.name)) || pickVoice(); if (v) u.voice = v; // the device voice is only a stand-in until the ElevenLabs clips exist
  let done = false; const fin = () => { if (!done && tok === vToken) { done = true; nextVoice(); } };
  u.onend = fin; u.onerror = fin; setTimeout(fin, 1500 + text.length * 110);
  speechSynthesis.speak(u);
}

/* ---------- backing music: one looping track, quietly ducked under the voice ---------- */
/* Only the current and the last track stay decoded (about 20 MB each); the volume is only changed when it needs to
   change (scheduling it every frame piles up automation events, which makes Safari's audio stutter). */
const mus = { name: null, src: null, gain: null, bufs: new Map(), want: null, target: -1 };
/* The tracks start and end with a little MP3 silence, and some fade out at the end, so a plain loop drops out and
   jumps back in every minute. This trims the silence and the fade, then crossfades the end into the start (1.5 s,
   equal power). The loop point is picked where the beat lines up with the start, so the crossfade doesn't stumble. */
function makeLoop(b) {
  try {
    const sr = b.sampleRate, ch = b.numberOfChannels, d0 = b.getChannelData(0), n = b.length, win = Math.floor(sr / 4);
    let start = 0; while (start < sr && Math.abs(d0[start]) < 1e-3) start++;
    const rms = i => { let x = 0; for (let j = i; j < i + win; j++) x += d0[j] * d0[j]; return Math.sqrt(x / win); };
    const env = []; for (let i = start; i + win <= n; i += win) env.push(rms(i));
    const ref = [...env].sort((a, b) => a - b)[Math.floor(env.length / 2)];
    let k = env.length - 1, cut = 0; while (k > 0 && env[k] < ref * .6 && cut < 32) { k--; cut++; } // drop up to 8 s of fade-out
    const end = start + (k + 1) * win, X = Math.floor(sr * 1.5);
    let M = end - start - X;
    if (M < sr * 12) return b;
    // beat match: onset strength every 10 ms, then the loop length (within the last 6 s) whose crossfade region best matches the start
    const hop = Math.floor(sr / 100), on = new Float32Array(Math.floor((end - start) / hop)); let prev = 0;
    for (let f = 0; f < on.length; f++) { let x = 0; const i0 = start + f * hop; for (let j = i0; j < i0 + hop; j += 4) x += Math.abs(d0[j]); on[f] = Math.max(0, x - prev); prev = x; }
    const L = Math.floor(X / hop), maxF = Math.floor(M / hop), minF = Math.max(Math.floor(sr * 12 / hop), maxF - 600);
    let bestF = maxF, best = -Infinity;
    for (let f = maxF; f >= minF; f--) { let c = 0; for (let i = 0; i < L; i++) c += on[i] * on[f + i]; if (c > best) { best = c; bestF = f; } }
    M = bestF * hop;
    const out = ac.createBuffer(ch, M, sr);
    for (let c = 0; c < ch; c++) {
      const s = b.getChannelData(c), o = out.getChannelData(c);
      o.set(s.subarray(start, start + M));
      for (let i = 0; i < X; i++) { const t = i / X; o[i] = s[start + i] * Math.sin(t * Math.PI / 2) + s[start + M + i] * Math.cos(t * Math.PI / 2); }
    }
    return out;
  } catch (e) { return b; }
}
function musBuf(n) {
  let p = mus.bufs.get(n);
  if (p) { mus.bufs.delete(n); mus.bufs.set(n, p); return p; }
  p = fetchT('music/' + n + '.mp3', 20000).then(r => r.ok ? r.arrayBuffer() : null).then(ab => ab ? decode(ab, 15000) : null).then(b => b && makeLoop(b)).catch(() => null)
    .then(b => { if (!b && mus.bufs.get(n) === p) mus.bufs.delete(n); return b; }); // not found or too slow: try again next time
  mus.bufs.set(n, p);
  while (mus.bufs.size > 2) mus.bufs.delete(mus.bufs.keys().next().value);
  return p;
}
function fadeOut(src, gn) {
  if (!src) return;
  try { gn.gain.cancelScheduledValues(ac.currentTime); gn.gain.setValueAtTime(gn.gain.value, ac.currentTime); gn.gain.linearRampToValueAtTime(0, ac.currentTime + .6); } catch (e) {}
  setTimeout(() => { try { src.stop(); } catch (e) {} try { src.disconnect(); gn.disconnect(); } catch (e) {} }, 800);
}
G.playMusic = n => {
  if (!(CFG.music || []).includes(n)) { mus.want = null; return; } // no music file: sound.js plays instead
  mus.want = n;
  if (!G.settings.music || G.settings.quiet || !ctx() || !audioOn()) return;
  if (mus.name === n && mus.src) return;
  fadeOut(mus.src, mus.gain); mus.name = n; mus.src = null; mus.gain = null;
  musBuf(n).then(buf => {
    if (!buf || mus.name !== n || mus.src || !audioOn()) return;
    const s = ac.createBufferSource(), gn = ac.createGain(); s.buffer = buf; s.loop = true;
    gn.gain.value = .0001; s.connect(gn); gn.connect(master); s.start(ac.currentTime + .02); mus.src = s; mus.gain = gn; mus.target = -1;
  });
};
G.stopMusic = () => { fadeOut(mus.src, mus.gain); mus.src = null; mus.gain = null; mus.name = null; };
let lastTalk = 0, wdT = 0, wdCT = 0;
G.musicTick = () => {
  // watchdog: 'running' but the audio clock has stopped (the iPad sometimes does this after a call, Siri or headphones). Rebuilt on the next tap.
  if (ac && ac.state === 'running' && !document.hidden) {
    const now = performance.now();
    if (now - wdT > 1000) { if (wdT && now - wdT < 3000 && ac.currentTime === wdCT) G.audioDead = true; wdT = now; wdCT = ac.currentTime; }
  } else wdT = 0;
  if (G.settings.quiet && mus.src) G.stopMusic();
  if (!mus.gain || !audioOn()) return;
  const now = performance.now(); if (vbusy) lastTalk = now;
  const tg = now - lastTalk < 800 ? .05 : .16 * (G.settings.musicVol ?? 1); // stays down between lines, so it doesn't pump
  if (tg !== mus.target) {
    mus.target = tg; const p = mus.gain.gain, t = ac.currentTime;
    try { if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t); else { p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); } } catch (e) {}
    p.setTargetAtTime(tg, t, .3);
  }
};
G.resumeMusic = () => { if (mus.want && G.settings.music) G.playMusic(mus.want); };
/* last resort: throw the stuck audio away and start a fresh one (must happen inside a tap on the iPad). Decoded clips are kept. */
G.audioRebuilds = 0;
function rebuildAudio() {
  const old = ac; G.audioDead = false; badSince = 0; G.audioRebuilds++;
  try { G.stopVoice(); } catch (e) {}
  mus.src = null; mus.gain = null; mus.name = null; sfxLive = 0;
  ac = null; master = null; unlocked = false;
  try { old.onstatechange = null; old.close().catch(() => {}); } catch (e) {}
  ctx();
}
G.rebuildAudio = rebuildAudio;
G.musicBuffer = () => mus.src && mus.src.buffer; // for checks
G.audioDebug = () => ({ state: ac && ac.state, dead: !!G.audioDead, rebuilds: G.audioRebuilds, rate: ac && ac.sampleRate, clips: bufs.size, tracks: mus.bufs.size, music: mus.name, playing: !!mus.src, loopSec: mus.src && +mus.src.buffer.duration.toFixed(2), target: mus.target, sfxLive, talking: vbusy });

/* ---------- progress + settings (localStorage, per player) ---------- */
G.player = G.KIDS[0];
const blank = () => ({ unlocked: 0, stars: {}, stickers: {}, skill: {}, coins: 0, age: 0, lastDay: '', streak: 0 });
G.blank = blank;
G.loadProg = n => { try { const p = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY + '-' + n)) || {}), L = CONTENT.levels; while (p.unlocked < L.length - 1 && p.stars[L[p.unlocked].id]) p.unlocked++; return p; } catch (e) { return blank(); } }; // beat the last world before a new one was added? Then the new one is open
G.saveProg = () => { try { localStorage.setItem(KEY + '-' + G.player, JSON.stringify(G.prog)); } catch (e) {} };
G.settings = (() => { const d = { limit: 30, music: true, musicVol: 1, quiet: false, v: 14 }; try { const o = JSON.parse(localStorage.getItem(KEY + '-settings')) || {}; if (!o.v && o.limit === 20) delete o.limit; delete o.v; return Object.assign(d, o); } catch (e) { return d; } })();
G.saveSettings = () => { try { localStorage.setItem(KEY + '-settings', JSON.stringify(G.settings)); } catch (e) {} };
/* play-time: a gentle stop after the grown-ups' limit (30 minutes unless they change it). One clock for the whole device, whoever plays. A 30-minute rest starts it afresh. */
const REST = 30 * 60e3, saveClock = () => { try { localStorage.setItem(KEY + '-clock', JSON.stringify(G.clock)); } catch (e) {} }, rested = () => { if (Date.now() - G.clock.last > REST) { G.clock = { sec: 0, last: Date.now() }; saveClock(); } };
G.clock = (() => { try { const c = JSON.parse(localStorage.getItem(KEY + '-clock')) || {}; if (!c.last || Date.now() - c.last > 30 * 60e3) return { sec: 0, last: Date.now() }; return c; } catch (e) { return { sec: 0, last: Date.now() }; } })();
G.tick = dt => { rested(); G.clock.sec += dt; G.clock.last = Date.now(); if (Math.random() < dt) saveClock(); };
G.timeLeft = () => { rested(); return G.settings.limit > 0 ? G.settings.limit * 60 - G.clock.sec : Infinity; }; // seconds
G.timeUp = () => G.timeLeft() <= 0;
/* the easy level: a kid marked easy (the littlest), or a friend aged 4. Modes branch on this: fewer, bigger targets, slower, no fail states, no reading. */
G.isEasy = () => { if (G.player === 'Guest') return (G.prog && G.prog.age || 6) <= 4; const k = G.kid(G.player); return !!(k && k.easy); };
G.ageOf = () => G.player === 'Guest' ? (G.prog && G.prog.age || 6) : ((G.kid(G.player) || {}).easy ? 3 : 5);
G.nameKey = p => p + '_' + G.player.toLowerCase(); // great_<kid>, hi_<kid> ... Build-Lines makes one per kid + guest
G.earn = n => { if (!G.prog || n <= 0) return; G.prog.coins = (G.prog.coins || 0) + n; G.saveProg(); G.coinPop = { n, t: 1.6 }; };
/* smart practice: remember what each child gets right and wrong, and bring the tricky ones back more often */
G.skillMark = (key, ok) => { if (!key || !G.prog) return; const s = G.prog.skill[key] || [0, 0, 0]; if (ok) s[0]++; else s[1]++; s[2] = Date.now(); G.prog.skill[key] = s; G.saveProg(); };
G.skillWeight = key => { const s = G.prog && G.prog.skill[key]; if (!s) return 1.3; return Math.max(.35, 1 + s[1] * 2 - Math.min(s[0], 5) * .6); };
G.wpick = (list, keyFn) => {
  if (!G.prog) return G.pick(list);
  const ws = list.map(x => G.skillWeight(keyFn(x))), tot = ws.reduce((a, b) => a + b, 0); let r = Math.random() * tot;
  for (let i = 0; i < list.length; i++) { r -= ws[i]; if (r <= 0) return list[i]; } return list[list.length - 1];
};
G.today = (off = 0) => { const d = new Date(Date.now() - off * 864e5); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
G.drawCoinPop = dt => { const p = G.coinPop; if (!p) return; p.t -= dt; if (p.t <= 0) { G.coinPop = null; return; }
  const y = T + 92 - (1.6 - p.t) * 20; g.globalAlpha = Math.min(1, p.t); G.rr(W / 2 - 80, y - 22, 160, 44, 16, '#fff8ec'); G.txt('+' + p.n + ' ' + (CFG.coin || '⭐'), W / 2, y, 26, '#ff7a1a'); g.globalAlpha = 1; };

/* ---------- input: touch, mouse, keyboard, on-screen pad ---------- */
G.keys = {};
const KEYMAP = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right', ' ': 'act', Enter: 'act' };
/* space bar = a click where the mouse points (easier than the mouse button for a 3-year-old on the PC) */
let hover = null;
addEventListener('mousemove', e => { hover = { x: e.clientX, y: e.clientY }; }, { passive: true });
function spaceClick() {
  if (G.overlayOpen()) {
    const el = hover && document.elementFromPoint(hover.x, hover.y)?.closest('button');
    if (el && !el.closest('#pad')) { G.audioInit(); el.click(); return true; }
    if (!$('card').classList.contains('hidden')) { G.audioInit(); $('cardBtn').click(); return true; }
    return false;
  }
  const m = G.mode; if (!m) return false;
  if (m.ownSpace) return false; // the 3D world uses space to fire
  if ((m.press && !m.noAct && !G.isEasy()) || !hover) return false; // older kids keep space = jump / act in action games
  const el = document.elementFromPoint(hover.x, hover.y);
  if (el === cv) {
    G.audioInit(); const p = G.canvasXY({ clientX: hover.x, clientY: hover.y });
    if (p.y < T && p.x > W - 80) { m.repeat?.(); return true; }
    G.lastTap = p; G.skipTalk(); m.pdown?.(p); m.pup?.(p, p); m.tap?.(p); return true;
  }
  const b = el?.closest('button'); if (b && !b.closest('#pad')) { G.audioInit(); b.click(); return true; }
  return false;
}
addEventListener('keydown', e => {
  if (e.key === ' ' && !e.repeat && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName || '')) {
    e.preventDefault(); if (G.keys.act) return;
    if (spaceClick()) { G.keys.act = true; return; }
  }
  const k = KEYMAP[e.key] || KEYMAP[e.key.toLowerCase?.()]; if (!k || G.overlayOpen()) return; e.preventDefault(); if (!G.keys[k]) { G.keys[k] = true; G.mode?.press?.(k); } });
addEventListener('keyup', e => { const k = KEYMAP[e.key] || KEYMAP[e.key.toLowerCase?.()]; if (k) { G.keys[k] = false; G.mode?.release?.(k); } });
document.querySelectorAll('#pad button').forEach(b => {
  const k = b.dataset.k;
  b.addEventListener('pointerdown', e => { e.preventDefault(); G.audioInit(); G.keys[k] = true; G.mode?.press?.(k); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, () => { if (G.keys[k]) { G.keys[k] = false; G.mode?.release?.(k); } }));
});
G.canvasXY = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; };
let ptr = null;
cv.addEventListener('pointerdown', e => { G.audioInit(); ptr = { ...G.canvasXY(e), t: performance.now() }; G.lastTap = ptr; if (!G.mode?.keepTalk) G.skipTalk(); cv.setPointerCapture?.(e.pointerId); G.mode?.pdown?.(ptr); });
cv.addEventListener('pointermove', e => { if (ptr) G.mode?.pmove?.(G.canvasXY(e), ptr); });
cv.addEventListener('pointerup', e => {
  if (!ptr) return; const p = G.canvasXY(e), s0 = ptr; ptr = null;
  const dx = p.x - s0.x, dy = p.y - s0.y, tap = Math.hypot(dx, dy) < 25;
  if (tap && s0.y < T && s0.x > W - 80) { G.mode?.repeat?.(); return; } // 🔊 hear it again
  G.mode?.pup?.(p, s0);
  if (tap) G.mode?.tap?.(p); else G.mode?.swipe?.(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
});
G.setPad = (kind, actLabel) => { // 'arrows' | 'act' | 'both' | 'none'
  const pad = $('pad'); pad.dataset.kind = kind; pad.querySelector('.act').textContent = actLabel || '⭐'; fit();
};

/* ---------- overlays (HTML cards over the canvas) ---------- */
const $ = G.$ = id => document.getElementById(id);
let cardCb = null, card2Cb = null;
G.overlayOpen = () => !!document.querySelector('#stage .overlay:not(.hidden)');
G.showCard = (title, big, text, btn, cb, btn2, cb2) => {
  // kid-first: the narrator says the long sentences, so cards show a picture, a few words and a big ▶
  if (btn === 'Next ▶' || btn === 'Go!') btn = '▶';
  $('cardTitle').textContent = title; $('cardBig').textContent = big; $('cardText').textContent = text && text.length <= 34 ? text : '';
  $('cardBtn').textContent = btn; cardCb = cb;
  $('cardBtn2').classList.toggle('hidden', !btn2); $('cardBtn2').textContent = btn2 || ''; card2Cb = cb2;
  $('card').classList.remove('hidden');
};
$('cardBtn').addEventListener('click', () => { G.audioInit(); $('card').classList.add('hidden'); const cb = cardCb; cardCb = null; cb && cb(); });
$('cardBtn2').addEventListener('click', () => { G.audioInit(); $('card').classList.add('hidden'); const cb = card2Cb; card2Cb = null; cb && cb(); });
$('cardBig').addEventListener('click', () => G.cardReplay && G.cardReplay());

/* ---------- modes + main loop ---------- */
/* A mode is { start(...args), update(dt), draw(), tap(p), swipe(dir), press(k), release(k), repeat(), music, noAct, animateUnderCards }.
   Every mode ends with G.stepDone(oops) so the level carries on. */
G.modes = {};
G.mode = null;
G.setMode = (m, ...args) => { document.body.classList.toggle('easy', G.isEasy()); G.mode = m; m.start && m.start(...args); G.playMusic(typeof m.music === 'function' ? m.music() : m.music || 'game'); };
function fit() {
  const pad = $('pad'), padH = pad.dataset.kind === 'none' ? 8 : pad.offsetHeight + 20;
  const s = Math.min(innerWidth / W, (innerHeight - (padH > 8 ? padH : 0)) / H); // fills the whole screen
  for (const c of [cv, G.under]) if (c) { c.style.width = (W * s) + 'px'; c.style.height = (H * s) + 'px'; }
}
/* the 3D picture sits on its own canvas right under the 2D one, so it never has to be copied: much lighter work for an iPad */
G.show3d = () => { if (!G.under && window.R && R.cv) { G.under = R.cv; R.cv.id = 'world3d'; cv.parentNode.insertBefore(R.cv, cv); fit(); } g.clearRect(0, 0, W, H); };
G.fit = fit;
addEventListener('resize', fit);
let last = 0, even = 1 / 60;
function loop(ts) {
  const raw = (ts - last) / 1000 || 0; last = ts; if (window.R && R.pace) R.pace(raw * 1000);
  even += (Math.min(.05, raw) - even) * (Math.abs(raw - even) > .02 ? 1 : .15); const dt = even; // evens out tiny differences between frames, which look like stutter
  if (G.mode) { if (!G.overlayOpen() || G.mode.animateUnderCards) G.mode.update && G.mode.update(dt, G.overlayOpen()); G.mode.draw && G.mode.draw(); G.drawCoinPop(dt); G.filmed = false; drawCaption(dt); if (G.filmed && G.mode.draw) { G.mode.draw(); drawCaption(0); } } // a speaker's portrait was just filmed with the 3D camera: put the game's picture back
  G.musicTick();
  requestAnimationFrame(loop);
}
G.step = sec => { for (let i = 0; i < sec * 60; i++) G.mode.update && G.mode.update(1 / 60, false); G.mode.draw && G.mode.draw(); }; // for tests: run the game faster than real time

/* ---------- menu: one button per kid, play together, and Friend (ages 4 to 9) ---------- */
function buildMenu() {
  const box = $('players'); box.innerHTML = '';
  const row = document.createElement('div'); row.className = 'players family';
  for (const k of C.kids) {
    const b = document.createElement('button'); b.className = 'pbtn'; b.style.background = k.colour; b.dataset.player = k.name;
    b.innerHTML = '<b>' + k.name + '</b><span id="lv' + k.name + '"></span>'; row.appendChild(b);
  }
  box.appendChild(row);
  if (C.kids.length >= 2) {
    const r2 = document.createElement('div'); r2.className = 'players family';
    r2.innerHTML = '<button class="pbtn team" style="background:#3fa34d" data-player="Team"><b>👫 ' + G.KIDS.join(' + ') + '</b><span>Play together</span></button>';
    box.appendChild(r2);
  }
  const r3 = document.createElement('div'); r3.className = 'players';
  r3.innerHTML = '<button class="pbtn team" style="background:#8e44ad" data-player="Guest"><b>🙂 Friend</b><span id="lvGuest">Ages 4 to 9</span></button>';
  box.appendChild(r3);
  box.querySelectorAll('.pbtn').forEach(b => b.addEventListener('click', () => pickPlayer(b.dataset.player)));
}
function refreshMenu() {
  const gp = G.loadProg('Guest'); $('lvGuest').textContent = gp.age ? 'Age ' + gp.age + ' · ' + starCount(gp) + ' ⭐' : 'Ages 4 to 9';
  for (const n of G.KIDS) { const p = G.loadProg(n), lv = C.levels[Math.min(p.unlocked, C.levels.length - 1)]; $('lv' + n).textContent = lv.emoji + ' ' + lv.name + ' · ' + starCount(p) + ' ⭐'; }
}
const starCount = p => Object.values(p.stars || {}).reduce((a, b) => a + b, 0);
G.toMenu = () => { G.stopVoice(); $('card').classList.add('hidden'); $('pause').classList.add('hidden'); $('pauseBtn').classList.add('hidden'); refreshMenu(); $('menu').classList.remove('hidden'); G.setMode(G.modes.map, true); };
G.coop = null; // play together: { name: prog, ... }, taking turns
G.usePlayer = who => { if (G.coop) { G.player = who; G.prog = G.coop[who]; } };
function pickPlayer(who) {
  G.audioInit();
  if (who === 'Team') {
    G.coop = {}; for (const n of G.KIDS) G.coop[n] = G.loadProg(n);
    G.player = G.KIDS[0]; G.prog = G.coop[G.player];
    $('menu').classList.add('hidden'); $('pauseBtn').classList.remove('hidden');
    G.sayNow('team'); return G.setMode(G.modes.map);
  }
  G.coop = null; G.player = who; G.prog = G.loadProg(who);
  $('menu').classList.add('hidden');
  if (who === 'Guest') return pickAge();
  enterGame();
}
/* friends pick their age: 4 plays the easy level, 5-6 the normal level, 7-9 the normal level with every level open */
function pickAge() {
  G.sayNow('age_pick');
  $('ages').innerHTML = '';
  for (let n = 4; n <= 9; n++) {
    const b = document.createElement('button'); b.className = 'age'; b.textContent = n; b.style.background = ['#ff7a1a', '#2f7fd8', '#3fa34d', '#8e44ad', '#e84393', '#00a3a3'][n - 4];
    b.onclick = () => {
      const P = G.prog; if (P.age !== n) { P.age = n; if (n >= 7) P.unlocked = Math.max(P.unlocked, C.levels.length - 1); G.saveProg(); }
      $('agePick').classList.add('hidden'); enterGame();
    };
    $('ages').appendChild(b);
  }
  $('agePick').classList.remove('hidden');
}
$('ageBack').onclick = () => { $('agePick').classList.add('hidden'); G.toMenu(); };
function enterGame() {
  $('pauseBtn').classList.remove('hidden');
  G.sayNow(G.nameKey('hi'));
  G.setMode(G.modes.map);
}
$('pauseBtn').onclick = () => { G.keys = {}; $('pause').classList.remove('hidden'); };
$('playBtn').onclick = () => { G.audioInit(); $('pause').classList.add('hidden'); };
$('menuBtn').onclick = () => G.toMenu();
$('mapBtn').onclick = () => { $('pause').classList.add('hidden'); G.stopVoice(); $('card').classList.add('hidden'); G.run = null; G.setMode(G.modes.map); };
$('quietBtn').onclick = () => { G.audioInit(); G.settings.quiet = !G.settings.quiet; G.saveSettings(); quietUi(); if (G.settings.quiet) { G.stopVoice(); G.stopMusic(); } else G.resumeMusic(); };
function quietUi() { $('quietBtn').textContent = G.settings.quiet ? '🔇' : '🔊'; $('musicBtn').style.opacity = G.settings.music && !G.settings.quiet ? 1 : .45; }
$('musicBtn').onclick = () => { G.audioInit(); G.settings.music = !G.settings.music; G.saveSettings(); quietUi(); G.settings.music ? G.resumeMusic() : G.stopMusic(); };

/* ---------- grown-ups: settings behind a sum ---------- */
let lockAns = 0;
$('setBtn').onclick = () => { $('pause').classList.add('hidden');
  const a = G.ri(12, 29), b = G.ri(13, 28); lockAns = a + b;
  $('lockQ').textContent = 'Grown-ups: what is ' + a + ' + ' + b + '?'; $('lockA').value = '';
  $('lockBox').classList.remove('hidden'); $('setBox').classList.add('hidden'); $('settings').classList.remove('hidden');
};
$('lockGo').onclick = () => {
  if (parseInt($('lockA').value, 10) !== lockAns) { $('lockQ').textContent = 'Not quite — ask a grown-up!'; return; }
  $('lockBox').classList.add('hidden'); $('setBox').classList.remove('hidden');
  $('setLimit').value = String(G.settings.limit); $('setMusic').checked = !!G.settings.music; $('setAim').value = G.settings.aim || 'auto';
  $('setFriend').checked = document.documentElement.classList.contains('friend');
  playedFor();
  progressReport(); showOffline();
};
/* what each child has done, and what the smart practice is bringing back */
function progressReport() {
  const box = $('report'); box.innerHTML = '';
  for (const n of [...G.KIDS, 'Guest']) {
    if (n === 'Guest' && !G.loadProg('Guest').age && G.player !== 'Guest') continue;
    const p = G.coop && G.coop[n] ? G.coop[n] : !G.coop && n === G.player && G.prog ? G.prog : G.loadProg(n);
    const sk = Object.entries(p.skill || {}), tricky = sk.filter(([, s]) => s[1] > 0).sort((a, b) => (b[1][1] * 2 - b[1][0]) - (a[1][1] * 2 - a[1][0])).slice(0, 6);
    const tries = sk.reduce((a, [, s]) => a + s[0] + s[1], 0), right = sk.reduce((a, [, s]) => a + s[0], 0);
    const d = document.createElement('div'); d.className = 'rep';
    d.innerHTML = '<b>' + (n === 'Guest' ? '🙂 Friend' + (p.age ? ' (' + p.age + ')' : '') : n) + '</b> · ' + Math.min(p.unlocked + 1, C.levels.length) + '/' + C.levels.length + ' levels · ' + starCount(p) + ' ⭐ · ' + (p.coins || 0) + ' ' + (CFG.coin || '⭐') + '<br>' +
      (tries ? tries + ' answers, ' + Math.round(right * 100 / tries) + '% first try' : 'No answers yet') +
      (tricky.length ? '<br><span class="small">Practising more: ' + tricky.map(([k, s]) => k + ' (' + s[0] + '✓ ' + s[1] + '✗)').join(', ') + '</span>' : '');
    box.appendChild(d);
  }
}
$('setMusic').onchange = () => { G.settings.music = $('setMusic').checked; G.saveSettings(); quietUi(); G.settings.music ? G.resumeMusic() : G.stopMusic(); };
$('setAim').onchange = () => { G.settings.aim = $('setAim').value; G.saveSettings(); };
function playedFor() { const l = G.timeLeft(); $('playedFor').textContent = l === Infinity ? 'No time limit' : l <= 0 ? 'Time is up' : Math.ceil(l / 60) + ' min left'; }
$('setLimit').onchange = () => { G.settings.limit = parseInt($('setLimit').value, 10); G.saveSettings(); playedFor(); };
$('setMore').onclick = () => { if (G.settings.limit > 0) G.clock.sec = Math.min(G.clock.sec, G.settings.limit * 60) - 600; G.clock.last = Date.now(); saveClock(); playedFor(); };
$('setReset').onclick = () => { G.clock = { sec: 0, last: Date.now() }; saveClock(); playedFor(); };
$('setUnlock').onclick = () => { const who = G.coop ? Object.keys(G.coop) : [G.player]; const was = G.player; for (const n of who) { if (G.coop) G.usePlayer(n); G.prog.unlocked = C.levels.length - 1; G.saveProg(); } if (G.coop) G.usePlayer(was); $('playedFor').textContent = 'All levels unlocked for ' + who.join(' + '); };
$('setWipe').onclick = () => { if (G.prog && confirm('Clear all of ' + G.player + "'s progress?")) { G.prog = blank(); G.saveProg(); $('playedFor').textContent = G.player + ' reset'; } };
$('setClose').onclick = () => { $('settings').classList.add('hidden'); if (restAsk) { restAsk = false; if (G.timeUp()) return restCard(); if (G.run) { if (G.run.held) { G.run.held = false; G.run.i--; G.nextStep(); } return; } } if (G.mode === G.modes.map) G.modes.map.start(); };

/* ---------- share with friends: QR code for the friend link (that menu only shows Friend) ---------- */
G.FRIEND_URL = CFG.url + '?friend=1';
G.openShare = () => {
  if (!$('qrBox').innerHTML && window.QR) $('qrBox').innerHTML = QR.svg(G.FRIEND_URL);
  $('shareLink').textContent = G.FRIEND_URL.replace('https://', '');
  $('settings').classList.add('hidden'); $('share').classList.remove('hidden');
};
$('setShare').onclick = () => G.openShare();
$('shareClose').onclick = () => $('share').classList.add('hidden');
$('shareCopy').onclick = () => { try { navigator.clipboard.writeText(G.FRIEND_URL).then(() => { $('shareCopy').textContent = 'Copied ✓'; }); } catch (e) {} };
$('setFriend').onchange = () => { const on = $('setFriend').checked; try { localStorage.setItem(KEY + '-friend', on ? '1' : '0'); } catch (e) {} document.documentElement.classList.toggle('friend', on); };

/* ---------- offline: every voice clip and music track saved, so it plays in the car or on a plane ---------- */
const MEDIA = KEY + '-media-v1'; // must match sw.js
const relUrl = u => { const x = new URL(u); return x.pathname.split('/').slice(-2).join('/') + x.search; };
G.offlineStatus = async () => {
  if (!window.caches) return null;
  const keys = await G.voiceKeys(), c = await caches.open(MEDIA);
  const need = [...keys.map(G.voiceUrl), ...(CFG.music || []).map(m => 'music/' + m + '.mp3')], want = new Set(need);
  const cached = await c.keys(), got = new Set();
  const tidy = keys.length > 20; // never tidy up from an empty or broken list (offline, or a wifi login page)
  const local = window.LOCAL_LINES ? new Set(Object.keys(LOCAL_LINES).map(k => 'voice/' + k + '.mp3')) : new Set();
  for (const r of cached) { const u = relUrl(r.url); if (want.has(u)) got.add(u); else if (tidy && /^voice\//.test(u) && !local.has(u.split('?')[0])) c.delete(r); } // old versions of re-voiced lines
  for (const u of need) if (!got.has(u) && u.startsWith('music/') && await caches.match(u)) got.add(u); // map + game music are pre-cached in the shell cache by sw.js
  return { got: got.size, all: need.length, missing: need.filter(u => !got.has(u)) };
};
/* three at a time, pausing while the narrator talks so the game never stutters. G.offline drives the menu line. */
G.offline = null; let dlRun = null, dlFast = false;
G.downloadAll = onProg => {
  if (onProg) dlFast = true; // the grown-ups' button: don't wait for quiet moments
  if (dlRun) return dlRun.then(() => onProg && G.offline && onProg(G.offline.got, G.offline.all));
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {} // ask the iPad to keep the saved sounds
  dlRun = (async () => {
    for (let round = 0; round < 2; round++) { // a second pass picks up anything that failed
      const st = await G.offlineStatus(); if (!st) return;
      const todo = st.missing, all = st.all; let done = st.got;
      G.offline = { got: done, all, busy: todo.length > 0 }; offlineUi();
      if (!todo.length) break;
      const pause = () => new Promise(res => { const chk = () => (dlFast || (!G.speaking() && !document.hidden)) ? res() : setTimeout(chk, 400); chk(); });
      for (let i = 0; i < todo.length; i += 3) {
        await pause();
        const ok = await Promise.all(todo.slice(i, i + 3).map(u => fetchT(u, 20000).then(r => r.ok, () => false)));
        done = Math.min(all, done + ok.filter(Boolean).length); G.offline = { got: done, all, busy: true };
        onProg && onProg(done, all); if (i % 30 === 0) offlineUi();
      }
    }
    const st = await G.offlineStatus(); if (st) G.offline = { got: st.got, all: st.all, busy: false }; offlineUi();
  })().finally(() => { dlRun = null; dlFast = false; });
  return dlRun;
};
function offlineUi() {
  const el = $('offlineMenu'), o = G.offline; if (!el || !o || !o.all) return;
  el.textContent = o.got >= o.all ? '✈️ Ready to play offline ✓' : '✈️ Saving sounds for offline… ' + Math.floor(o.got * 100 / o.all) + '%' + (o.busy ? '' : ' (needs wifi)');
}
G.offlineUi = offlineUi;
async function showOffline() {
  const st = await G.offlineStatus(); if (!st) { $('offlineState').textContent = 'needs the home-screen app'; return; }
  $('offlineState').textContent = st.got >= st.all ? '✅ all ' + st.all + ' sounds saved' : st.got + ' / ' + st.all + ' saved';
}
$('setOffline').onclick = () => { $('offlineState').textContent = 'downloading…'; G.downloadAll((n, all) => { $('offlineState').textContent = n + ' / ' + all; }).then(showOffline); };

/* ---------- levels: each level is a list of steps (mode ids). About 70% play, 30% learning. ---------- */
G.run = null;
G.startLevel = idx => {
  if (G.timeUp()) { G.run = null; G.sayNow('break'); return restCard(); }
  const level = C.levels[idx], steps = [];
  const list = level.steps.map(s => typeof s === 'string' ? { mode: s } : s);
  if (G.coop) { list.forEach((s, i) => steps.push({ ...s, who: G.KIDS[i % G.KIDS.length] })); } // take turns
  else steps.push(...list);
  G.run = { idx, level, steps, i: -1, oops: 0 };
  { const q = G.prog.rest; if (q && q.lv === level.id && !!q.team === !!G.coop && q.i < steps.length) { G.run.i = q.i - 1; G.run.kept = q.kills; } } // the time ran out here last time: carry on from there
  G.sayNow('lv_' + level.id);
  G.showCard(level.emoji + ' ' + level.name, level.emoji, '', '▶', () => G.nextStep());
};
G.nextStep = () => {
  const R = G.run; if (!R) return; R.i++;
  if (R.i < R.steps.length && G.timeUp()) { R.held = true; return G.restTime(); }
  if (R.i >= R.steps.length) return levelDone();
  const st = R.steps[R.i];
  if (G.coop && st.who && st.who !== G.player) { G.usePlayer(st.who); G.pendingSay = 'turn_' + st.who.toLowerCase(); }
  const m = G.modes[st.mode]; if (!m) { console.error('no mode ' + st.mode); return G.nextStep(); }
  G.setMode(m, R, st);
};
G.stepDone = (oops = 0) => { const R = G.run; if (!R) return G.setMode(G.modes.map); R.oops += oops; G.forgetRest(); G.earn(2); G.nextStep(); };
G.pendingSay = null; // e.g. "Remi's turn!", said before the next mode's own intro (sayNow picks it up)
/* time for a rest: remember the place (which part, how many baddies are done), then a card that only a grown-up can get past */
let restAsk = false;
const eachProg = f => { const was = G.player; for (const n of G.coop ? Object.keys(G.coop) : [G.player]) { G.usePlayer(n); f(G.prog); G.saveProg(); } G.usePlayer(was); };
G.forgetRest = () => { if (G.prog && G.prog.rest) eachProg(p => { delete p.rest; }); };
G.restTime = (kills = 0) => { const R = G.run; if (!R) return; eachProg(p => { p.rest = { lv: R.level.id, i: R.i, kills, team: !!G.coop }; }); saveClock(); G.keys = {}; G.sayNow('break'); restCard(); };
function restCard() {
  const at = new Date(G.clock.last + REST).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  G.showCard('😴', '🧃🤸📚', 'Back at ' + at, '🗺️', () => { G.run = null; if (G.mode !== G.modes.map) G.setMode(G.modes.map, true); }, '⚙️', () => { restAsk = true; $('setBtn').click(); });
}
/* a level can have its own version of a line: with "v": "_j" the key gate_open becomes gate_open_j when that line exists */
G.vkey = k => { const v = G.run && G.run.level.v; return v && k && C.lines[k + v] ? k + v : k; };
function levelDone() {
  const R = G.run, stars = R.oops <= 2 ? 3 : R.oops <= 6 ? 2 : 1;
  let unlockedNew = false;
  for (const who of G.coop ? Object.keys(G.coop) : [G.player]) {
    G.usePlayer(who);
    G.prog.stars[R.level.id] = Math.max(G.prog.stars[R.level.id] || 0, stars);
    if (R.idx === G.prog.unlocked && R.idx < C.levels.length - 1) { G.prog.unlocked++; unlockedNew = true; }
    G.saveProg(); G.earn(stars * 2);
  }
  G.jingle();
  G.sayNow(...['level_done', R.extra || (unlockedNew && !R.told ? 'next_open' : null)].filter(Boolean).map(G.vkey));
  const nx = C.levels[R.idx + 1];
  G.showCard('🎉', '⭐'.repeat(stars), unlockedNew && nx ? '➡️ ' + nx.emoji + ' ' + nx.name : '', '🗺️', () => { G.run = null; G.setMode(G.modes.map); });
}

/* a secret for whoever finds it: tap the game's name five times for the old video tape look */
let tapN = 0; document.querySelector('#menu h1').addEventListener('click', () => { if (++tapN % 5) return; G.settings.tape = !G.settings.tape; G.saveSettings(); G.audioInit(); G.sfx('ding'); document.querySelector('#menu h1').style.letterSpacing = G.settings.tape ? '.12em' : ''; });

G.boot = () => {
  G.prog = G.loadProg(G.player);
  buildMenu(); refreshMenu(); quietUi(); fit();
  G.setMode(G.modes.map, true);
  requestAnimationFrame(loop);
  if (/[?&]test\b/.test(location.search)) for (const f of ['bot','touch','view','stuck','drive','limit','extras']) { const s = document.createElement('script'); s.src = 'test/' + f + '.js'; document.body.appendChild(s); } // test harness (online only)
};
})();
