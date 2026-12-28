'use strict';
/* sound.js: made-up sound effects and a small music player, so the game sounds alive without any audio files.
   Everything goes through the shared engine's mixer (G.out), which keeps the iPad from crackling. */
(() => {
let noise = null, live = 0;
const ready = () => { const ac = G.ac(); return ac && ac.state === 'running' && !G.settings.quiet ? ac : null; };
function nz(ac) { if (noise && noise.sampleRate === ac.sampleRate) return noise; noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return noise; }
function play(ac, src, nodes, t, len, vol, att = .005) {
  const g = ac.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  let n = src; for (const x of nodes) { n.connect(x); n = x; } n.connect(g); g.connect(G.out()); live++;
  src.onended = () => { live--; [src, ...nodes, g].forEach(x => { try { x.disconnect(); } catch (e) {} }); }; src.start(t); src.stop(t + len + .03);
}
const filt = (ac, type, f0, f1, t, len, q = 1) => { const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); return f; };
const hiss = (ac, t, len, vol, type, f0, f1, q, att) => { const s = ac.createBufferSource(); s.buffer = nz(ac); s.loop = true; play(ac, s, [filt(ac, type, f0, f1, t, len, q)], t, len, vol, att); };
const tone = (ac, t, len, vol, type, f0, f1, att, cut) => { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); play(ac, o, cut ? [filt(ac, 'lowpass', cut, cut * .5, t, len)] : [], t, len, vol, att); };
const growl = (ac, t, len, vol, f) => { const o = ac.createOscillator(), l = ac.createOscillator(), lg = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * .8, t); o.frequency.linearRampToValueAtTime(f * 1.4, t + len * .3); o.frequency.exponentialRampToValueAtTime(f * .6, t + len); l.frequency.value = 27; lg.gain.value = f * .35; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + len); play(ac, o, [filt(ac, 'lowpass', f * 9, f * 4, t, len, 3)], t, len, vol, len * .15); hiss(ac, t, len, vol * .5, 'bandpass', f * 6, f * 3, 1.5, len * .2); };
const FX = {
  gun: (a, t) => { hiss(a, t, .09, .16, 'lowpass', 5000, 500); tone(a, t, .07, .1, 'square', 320, 90); },
  ice: (a, t) => { tone(a, t, .3, .09, 'sine', 1900, 700); hiss(a, t, .28, .09, 'highpass', 3000, 7000); },
  lava: (a, t) => { hiss(a, t, .5, .32, 'lowpass', 1400, 120); tone(a, t, .35, .2, 'sawtooth', 140, 45, .005, 500); },
  boom: (a, t) => { hiss(a, t, .9, .5, 'lowpass', 900, 60); tone(a, t, .6, .4, 'sine', 95, 32); },
  jet: (a, t) => hiss(a, t, .22, .13, 'lowpass', 900, 350, 1, .03),
  splash: (a, t) => { hiss(a, t, .6, .3, 'bandpass', 2400, 500, .8, .02); tone(a, t + .05, .25, .1, 'sine', 420, 140); },
  thud: (a, t) => { tone(a, t, .3, .35, 'sine', 80, 34); hiss(a, t, .15, .1, 'lowpass', 500, 80); },
  step: (a, t) => tone(a, t, .12, .1, 'sine', 70, 40),
  roar: (a, t) => growl(a, t, 1.3, .34, 62), snarl: (a, t) => growl(a, t, .5, .16, 150), mega: (a, t) => { growl(a, t, 1.7, .5, 48); hiss(a, t, 1.4, .3, 'lowpass', 1200, 80); },
  friend: (a, t) => { tone(a, t, .45, .12, 'triangle', 330, 500, .06); tone(a, t + .4, .5, .12, 'triangle', 500, 390, .06); },
  boing: (a, t) => { tone(a, t, .16, .2, 'sine', 170, 520); tone(a, t + .13, .3, .16, 'triangle', 520, 260); },
  shriek: (a, t) => { const f = 900 + Math.random() * 500; tone(a, t, .16, .12, 'sawtooth', f, f * 1.9, .02, 5200); tone(a, t + .14, .5, .13, 'sawtooth', f * 1.9, f * .7, .02, 5200); for (let i = 0; i < 5; i++) tone(a, t + .16 + i * .09, .09, .07, 'square', f * (1.9 - i * .22), f * (1.5 - i * .2), .01, 4200); },
  hurt: (a, t) => { tone(a, t, .35, .2, 'sawtooth', 260, 80, .005, 900); hiss(a, t, .15, .2, 'lowpass', 1200, 200); },
  coin: (a, t) => { tone(a, t, .07, .06, 'square', 988, 988); tone(a, t + .07, .2, .06, 'square', 1319, 1319); },
  splat: (a, t) => { hiss(a, t, .25, .25, 'lowpass', 1600, 200, 4); tone(a, t, .2, .12, 'sine', 260, 70); },
  smash: (a, t) => { for (let i = 0; i < 4; i++) tone(a, t + i * .04, .18, .06, 'triangle', 1500 + Math.random() * 1800, 900); hiss(a, t, .3, .16, 'highpass', 2500, 5000); },
  clink: (a, t) => tone(a, t, .1, .06, 'square', 1500, 1100), buzz: (a, t) => tone(a, t, .4, .12, 'square', 130, 110),
  beep: (a, t) => tone(a, t, .12, .07, 'sine', 1250, 1250), pick: (a, t) => [523, 659, 784, 1047].forEach((f, i) => tone(a, t + i * .08, .25, .1, 'triangle', f, f)),
  heart: (a, t) => { tone(a, t, .16, .42, 'sine', 66, 40, .012); tone(a, t + .2, .2, .3, 'sine', 58, 34, .012); },
  creak: (a, t) => { for (let i = 0; i < 4; i++) tone(a, t + i * .19 + Math.random() * .05, .16, .07, 'sawtooth', 120 + Math.random() * 50, 85, .03, 700); hiss(a, t + .5, 1, .07, 'highpass', 2600, 1500, 1, .3); },
  note0: (a, t) => tone(a, t, .45, .16, 'triangle', 392, 392), note1: (a, t) => tone(a, t, .45, .16, 'triangle', 494, 494), note2: (a, t) => tone(a, t, .45, .16, 'triangle', 587, 587), note3: (a, t) => tone(a, t, .45, .16, 'triangle', 784, 784),
  /* fuel, and the silly secrets */
  fill: (a, t) => { tone(a, t, .4, .13, 'sine', 260, 1150, .03); hiss(a, t, .3, .06, 'highpass', 2500, 6000, 1, .08); tone(a, t + .36, .3, .1, 'triangle', 1319, 1319); },
  putt: (a, t) => { for (let i = 0; i < 3; i++) { tone(a, t + i * .12, .08, .2, 'square', 120 - i * 18, 60, .005, 600); hiss(a, t + i * .12, .07, .1, 'lowpass', 900, 200); } hiss(a, t + .38, .3, .05, 'bandpass', 1800, 500, 2, .04); },
  quack: (a, t) => { for (const d of [0, .2]) { tone(a, t + d, .15, .13, 'sawtooth', 620, 360, .015, 2300); tone(a, t + d, .15, .06, 'square', 310, 190, .015, 1500); } },
  cluck: (a, t) => { for (let i = 0; i < 3; i++) tone(a, t + i * .13, .07, .1, 'square', 780, 520, .008, 1900); tone(a, t + .42, .3, .12, 'sawtooth', 640, 1150, .05, 2400); },
  snore: (a, t) => { hiss(a, t, .8, .09, 'bandpass', 240, 420, 5, .3); tone(a, t + 1, .5, .05, 'sine', 620, 380, .12); },
  flush: (a, t) => { hiss(a, t, 1.8, .3, 'bandpass', 2200, 260, 1.4, .08); tone(a, t + .3, 1.3, .1, 'sine', 420, 60, .2); for (let i = 0; i < 4; i++) tone(a, t + 1.5 + i * .13, .1, .1, 'sine', 180 + i * 40, 90); },
  pop: (a, t) => tone(a, t, .07, .16, 'sine', 260, 900), hum: (a, t) => { [523, 587, 659, 587].forEach((f, i) => tone(a, t + i * .19, .2, .05, 'triangle', f, f, .04)); },
  bleep: (a, t) => { [660, 880, 550, 990].forEach((f, i) => tone(a, t + i * .08, .07, .05, 'square', f, f)); }, giggle: (a, t) => { for (let i = 0; i < 6; i++) tone(a, t + i * .09, .07, .08, 'triangle', 900 - i * 45, 1250 - i * 60, .01); },
  kick: (a, t) => { tone(a, t, .2, .32, 'sine', 125, 40); hiss(a, t + .2, .05, .06, 'highpass', 7000, 8000); },
  warn: (a, t) => tone(a, t, .5, .07, 'sine', 900, 300), door: (a, t) => { hiss(a, t, 1.4, .25, 'lowpass', 500, 90, 3, .2); tone(a, t, 1.3, .16, 'sawtooth', 50, 70, .2, 300); }
};
G.fx = (n, delay = 0) => { const ac = ready(); if (ac && live < 26 && FX[n]) FX[n](ac, ac.currentTime + delay + .005); };

/* music: a slow, eerie bass and bells that turns into a chase beat when baddies are near */
const TUNES = { calm: { bpm: 74, bass: [33, 0, 0, 0, 33, 0, 0, 0, 29, 0, 0, 0, 28, 0, 0, 0], bell: [69, 0, 0, 72, 0, 0, 76, 0, 0, 0, 77, 0, 76, 0, 0, 0, 69, 0, 0, 72, 0, 0, 71, 0, 0, 0, 64, 0, 0, 0, 0, 0] },
  fight: { bpm: 126, bass: [33, 33, 0, 33, 36, 0, 33, 0, 31, 31, 0, 31, 29, 0, 28, 0], drums: true, bell: [0, 0, 69, 0, 0, 0, 72, 0, 0, 0, 71, 0, 0, 67, 0, 0] },
  boss: { bpm: 142, bass: [28, 28, 40, 28, 29, 28, 40, 28, 28, 28, 40, 28, 34, 33, 31, 29], drums: true, hard: true, bell: [64, 0, 0, 65, 0, 0, 64, 0, 70, 0, 0, 69, 0, 0, 65, 0] },
  deep: { bpm: 52, bass: [28, 0, 0, 0, 0, 0, 0, 0, 27, 0, 0, 0, 0, 0, 0, 0], bell: [0, 0, 0, 0, 83, 0, 0, 0, 0, 0, 0, 82, 0, 0, 0, 0] } };
let next = 0, step = 0;
const hz = n => 440 * Math.pow(2, (n - 69) / 12);
G.tune = name => {
  const ac = ready(); if (!ac || !G.settings.music) { next = 0; return; }
  const T = TUNES[name], now = ac.currentTime; if (next < now) next = now + .06; if (next > now + .15) return;
  const len = 60 / T.bpm / 2, v = (G.speaking() ? .35 : 1) * (G.settings.musicVol ?? 1) * Math.max(.02, G.quieter ?? 1), t = next, b = T.bass[step % T.bass.length], m = T.bell[step % T.bell.length];
  if (b) { tone(ac, t, len * (T.drums ? 1.1 : 6), .13 * v, 'sawtooth', hz(b), hz(b), .02, T.drums ? 420 : 240); if (!T.drums) tone(ac, t, len * 7, .035 * v, 'triangle', hz(b + 24), hz(b + 24) * 1.003, .8); }
  if (m) { tone(ac, t, T.drums ? .25 : 1.6, .035 * v, T.hard ? 'square' : 'sine', hz(m), hz(m), .01); if (!T.drums) tone(ac, t + len * 1.5, 1.2, .014 * v, 'sine', hz(m), hz(m)); }
  if (T.drums) { if (step % 4 === 0) tone(ac, t, .2, .24 * v, 'sine', 120, 38); if (step % 8 === 4) hiss(ac, t, .16, .11 * v, 'bandpass', 1900, 900); if (step % 2 || T.hard) hiss(ac, t, .04, .04 * v, 'highpass', 7000, 8000); }
  next += len; step++;
};
})();
