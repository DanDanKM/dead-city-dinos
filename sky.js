'use strict';
/* sky.js: day and night. A clock runs from 0 to 1: morning, midday, dusk (.5), night (.58 to .92), dawn.
     G.skyAt(env, clock) -> the same scene look, lit for that time of day, with .night (0 to 1)
     G.nightAt(clock)    -> 0 by day, 1 at night
   Scenes marked "indoor", "space" or "dark" have no days: they are left as they are. */
(() => {
const ss = (a, b, v) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
G.DAY = 200; // seconds in a whole day and night
G.nightAt = c => { c = ((c % 1) + 1) % 1; return ss(.52, .6, c) * (1 - ss(.9, .98, c)); };
const glowAt = c => Math.max(1 - Math.abs(c - .53) / .09, 1 - Math.abs(c - .95) / .07, 0); // how orange the sky is
const MOON = R.norm([-.5, 1, -.55]), NFOG = [.05, .07, .13], NTOP = [.012, .02, .055], out = {};
G.skyAt = (env, c) => {
  if (env.indoor || env.space) return env; c = ((c % 1) + 1) % 1; const n = G.nightAt(c), o = glowAt(c); Object.assign(out, env); out.night = n; if (!n && !o) return out;
  const low = mix(env.fog, [.95, .42, .2], .55 * o); out.fog = mix(low, mix(NFOG, env.fog, .07), n); out.top = mix(mix(env.top, [.3, .16, .34], .6 * o), NTOP, n);
  /* the sun fades out before the moon fades in, so shadows never jump */
  const moon = n > .5; out.sun = moon ? MOON : R.norm([env.sun[0] * (1 + o), env.sun[1] * (1 - .35 * o), env.sun[2] * (1 + o)]); out.sunC = moon ? [.26, .34, .56].map(v => v * (n - .5) * 2) : mix(env.sunC, [1.2, .5, .22], .7 * o).map(v => v * (1 - n * 2));
  out.sky = mix(mix(env.sky, [.6, .4, .42], .5 * o), [.17, .22, .38], n); out.gnd = mix(env.gnd, [.08, .09, .15], n); out.fogD = env.fogD * (1 + .12 * n); return out;
};
})();
