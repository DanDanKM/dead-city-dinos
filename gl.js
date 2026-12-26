'use strict';
/* gl.js: a small WebGL renderer made for this game, in the style of a late-90s console: chunky textured shapes, fog,
   one sun with real shadows on the ground, a few glowing point lights, and billboard particles. No libraries.
   Draws into its own canvas (R.cv); modes copy that onto the 2D game canvas and draw the buttons and hearts on top.
   Forward is +z in a model; yaw a points along (sin a, cos a). */
const R = window.R = {};
(() => {
let RW, RH; const sized = w => { RW = R.W = w; RH = R.H = Math.round(w * G.H / G.W); }; sized(1344); // sharp to start with; R.pace lowers it on a slow device
const cv = R.cv = document.createElement('canvas'); cv.width = RW; cv.height = RH;
const gl = R.gl = cv.getContext('webgl', { antialias: true, stencil: true, alpha: false, powerPreference: 'high-performance' });
if (!gl) { console.error('No WebGL on this device'); return; }
// the iPad can take the graphics away while the app is in the background: start the page fresh when it comes back (progress is saved)
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); R.lost = true; });
cv.addEventListener('webglcontextrestored', () => location.reload());

/* ---------- matrices (column-major) ---------- */
const M = R.M = {
  id: () => [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1],
  mul(a, b) { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c*4+r] = a[r]*b[c*4] + a[4+r]*b[c*4+1] + a[8+r]*b[c*4+2] + a[12+r]*b[c*4+3]; return o; },
  tr: (x, y, z) => [1,0,0,0, 0,1,0,0, 0,0,1,0, x,y,z,1],
  sc: (x, y = x, z = x) => [x,0,0,0, 0,y,0,0, 0,0,z,0, 0,0,0,1],
  rx(a) { const c = Math.cos(a), s = Math.sin(a); return [1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1]; },
  ry(a) { const c = Math.cos(a), s = Math.sin(a); return [c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1]; },
  rz(a) { const c = Math.cos(a), s = Math.sin(a); return [c,s,0,0, -s,c,0,0, 0,0,1,0, 0,0,0,1]; },
  chain: (...ms) => ms.reduce((a, b) => M.mul(a, b)),
  persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2); return [t/asp,0,0,0, 0,t,0,0, 0,0,(f+n)/(n-f),-1, 0,0,2*f*n/(n-f),0]; },
  pt: (m, x, y, z) => [m[0]*x+m[4]*y+m[8]*z+m[12], m[1]*x+m[5]*y+m[9]*z+m[13], m[2]*x+m[6]*y+m[10]*z+m[14], m[3]*x+m[7]*y+m[11]*z+m[15]]
};
const sub = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]], cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const dot = (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2], norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0]/l, a[1]/l, a[2]/l]; };
R.norm = norm;

/* ---------- shaders ---------- */
function prog(vs, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, 'precision highp float;\n' + fs]]) {
    const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error('shader: ' + gl.getShaderInfoLog(sh));
    gl.attachShader(p, sh);
  }
  ['aP', 'aN', 'aU', 'aC'].forEach((n, i) => gl.bindAttribLocation(p, i, n));
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error('link: ' + gl.getProgramInfoLog(p));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const nm = gl.getActiveUniform(p, i).name; u[nm.replace('[0]', '')] = gl.getUniformLocation(p, nm); }
  return { p, u };
}
const NL = 4;
const solidVS = `
attribute vec3 aP, aN, aC; attribute vec2 aU;
uniform mat4 uVP, uM; uniform vec4 uBend; uniform highp vec3 uSun; uniform highp float uShadow; uniform float uPl;
varying vec3 vN, vC, vW; varying vec2 vU;
void main() {
  vec3 p = aP; float t = max(0., uBend.z - p.z), h = max(0., p.z - uBend.w);
  p.x += uBend.x * t * t + uBend.y * h * h; // tails sway, heads turn
  vec4 w = uM * vec4(p, 1.); vN = (uM * vec4(aN, 0.)).xyz; vC = aC; vU = aU;
  if (uShadow > .5) { w.xyz -= uSun * (max(0., w.y - uPl) / uSun.y); w.y = uPl + .05; } // uPl: the height of the ground below
  vW = w.xyz; gl_Position = uVP * w;
}`, solidFS = `
varying vec3 vN, vC, vW; varying vec2 vU;
uniform sampler2D uT; uniform vec3 uSun, uSunC, uSky, uGnd, uFog, uEye, uGlow, uRim; uniform vec4 uTint, uLP[${NL}]; uniform vec3 uLC[${NL}];
uniform float uFogD, uShadow, uCut, uIn, uNV; uniform vec3 uHero, uSC; uniform vec4 uSP, uSD; // uSP, uSD, uSC: the torch (where, how far; which way, how wide; its colour). uNV: night goggles
float grain() { vec2 p = floor(mod(gl_FragCoord.xy, 4.)), q = floor(p / 2.), r = p - 2. * q; return (4. * mod(2. * r.x + 3. * r.y, 4.) + mod(2. * q.x + 3. * q.y, 4.) + .5) / 16.; }
void main() {
  float d = distance(vW, uEye), f = 1. - exp(-pow(d * uFogD, 2.));
  if (uShadow > .5) { gl_FragColor = vec4(.03, .02, .06, .42 * (1. - f)); return; }
#ifdef CUT
  if (uCut > .5 && (uCut < 2.5 || vW.y > uHero.y - 1.)) { // nothing may hide the rider: uCut 1 = buildings, 2 = creatures, 3 = the ground (only ramps and hills higher than the rider)
    if (uCut == 2.) { if (smoothstep(2.5, 5., d) < grain()) discard; }
    else {
      if (uCut == 1. && uIn > .02 && dot(vN, uEye - vW) < 0.) discard; // the camera is inside a wall: look straight out through it
      vec3 a = uHero - uEye; float L = length(a); a /= L; float t = dot(vW - uEye, a);
      if (t < L - 1.6 && smoothstep(.75, 1.1, length(vW - uEye - a * t) / mix(.7 + 3. * t / L, 26., uIn * uIn)) < grain()) discard; // a soft round window in anything between
    }
  }
#endif
  vec3 c;
  if (vC.r >= 1.99) c = (vC - 2.) * 1.15; // colours stored +2 glow by themselves (eyes, lamps, screens)
  else {
    vec3 n = normalize(vN), v3 = normalize(uEye - vW); float ch = uCut == 1. || uCut == 3. ? 0. : 1., s = dot(n, uSun); // creatures and people get softer light and a gentle shine
    vec3 l = mix(uGnd, uSky, n.y * .5 + .5) + uSunC * max(mix(s, s * .72 + .28, ch), 0.);
    for (int i = 0; i < ${NL}; i++) { vec3 v = uLP[i].xyz - vW; l += uLC[i] * max(dot(n, normalize(v)) * .6 + .4, 0.) / (1. + dot(v, v) * uLP[i].w); }
    if (uSC.r > 0.) { vec3 v = vW - uSP.xyz; float D = length(v), k = dot(v / D, uSD.xyz); l += uSC * smoothstep(uSD.w, uSD.w + (1. - uSD.w) * .55, k) * (.35 + .65 * max(dot(n, -v / D), 0.)) / (1. + D * D * uSP.w); }
    c = texture2D(uT, vU).rgb * 2. * vC * uTint.rgb * l;
    float e = 1. - abs(dot(n, v3)); c += uRim * pow(e, 2.5);
    c += ch * (uSunC * .16 * pow(max(dot(n, normalize(uSun + v3)), 0.), 26.) + uSky * .16 * e * e * e);
  }
  c += uGlow;
  c = mix(c, uFog, f); if (uNV > 0.) c = mix(c, vec3(.1, 1., .38) * pow(max(dot(c, vec3(.4, .5, .3)), 0.), .72) * 1.25, uNV);
  gl_FragColor = vec4(c, uTint.a);
}`;
/* two versions of the same paint: "discard" stops an iPad from skipping hidden pixels, so only the few things that may need to turn see-through use the second one */
const solid = prog(solidVS, solidFS), solidCut = prog(solidVS, '#define CUT\n' + solidFS);
const skyP = prog(`attribute vec3 aP; varying vec2 v; void main() { v = aP.xy; gl_Position = vec4(aP.xy, .9999, 1.); }`, `
varying vec2 v; uniform vec3 uR, uU, uF, uSun, uFog, uTop; uniform float uTime, uDead, uNight, uNV;
float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
/* something round in the sky: xy = where on its face, z = how far that bit bulges out, w = 0 in the middle and 1 at the edge */
vec4 ball(vec3 d, vec3 e, float s) { vec3 r = normalize(cross(vec3(0, 1, 0), e)), u = cross(e, r); vec2 p = vec2(dot(d, r), dot(d, u)) / s; float L = length(p); return vec4(p, sqrt(max(0., 1. - L * L)), dot(d, e) > 0. ? L : 9.); }
/* the Earth, blue and green and cloudy. dry = how much of it is still brown and sick */
vec3 earth(vec4 q, float dry) { vec2 p = q.xy; float zz = q.z, m = ns(p * 2.6 / (.4 + zz) + vec2(uTime * .01, 4.)) + .5 * ns(p * 7. + vec2(uTime * .01, 9.)), w = ns(p * vec2(4., 9.) + vec2(uTime * .02, 1.)); vec3 g = mix(vec3(.05, .2, .5), mix(vec3(.16, .46, .14), vec3(.42, .34, .16), dry), smoothstep(.72, .8, m)); g = mix(g, vec3(.9), smoothstep(.62, .85, w) * .7); return g * (.12 + 1.1 * max(0., dot(vec3(p, zz), normalize(vec3(.6, .5, .6))))); }
/* old rockets and satellites, tangled into a lump with blinking lights */
vec3 junk(vec4 q) { vec2 g = q.xy * 7., i = floor(g), f = fract(g); float n = h(i), l = step(.93, h(i + 5.)) * smoothstep(.3, .05, length(f - .5)) * step(0., sin(uTime * 2.5 + n * 40.)); return vec3(.42, .44, .48) * (.35 + .8 * n) * smoothstep(.0, .12, min(f.x, f.y)) * (.2 + max(0., dot(q.xyz, vec3(.55, .45, .6)))) + vec3(1., .25, .1) * l * 1.4; }
float starry(vec3 d) { vec2 q = vec2(atan(d.x, d.z) * 34., asin(d.y) * 34.), i = floor(q); float n = h(i); return n > .8 ? smoothstep(.16, .0, length(fract(q) - .3 - .4 * vec2(h(i + 7.), h(i + 3.)))) * (.55 + .45 * sin(uTime * 2. + n * 90.)) : 0.; }
void main() {
  vec3 d = normalize(uF + uR * v.x + uU * v.y); float y = d.y, s = max(dot(d, uSun), 0.);
  vec3 c = mix(uFog, uTop, smoothstep(0., .55, y));
  c += vec3(1., .55, .25) * (pow(s, 6.) * .3 + pow(s, 90.) * .7) * (1. - uNight);
  if (uDead < .5 && y > -.02) { // three moons (one is much too blue, one is much too square), two planets and the stars. By day they are only faint
    float up = smoothstep(-.02, .12, y), k = (.13 + .87 * uNight) * up;
    c += up * uNight * (vec3(.8, .9, 1.) * starry(d) + vec3(.3, .26, .5) * .5 * smoothstep(.35, .0, abs(dot(d, normalize(vec3(.6, .5, .62))))) * ns(d.xz * 5. + d.y * 3.));
    vec4 a = ball(d, normalize(vec3(-.55, .5, -.67)), .15); if (a.w < 1.) { float m = ns(a.xy * 3.) * .5 + ns(a.xy * 8.) * .3; c = mix(c, vec3(1., .95, .82) * (.5 + .75 * smoothstep(.2, .6, m)) * (.3 + .8 * max(0., dot(a.xyz, vec3(.4, .3, .86)))), k); } c += vec3(.5, .55, .7) * smoothstep(2.6, 1., a.w) * .3 * step(1., a.w) * uNight * up;
    a = ball(d, normalize(vec3(.12, .4, -.9)), .055); if (a.w < 1.) c = mix(c, earth(a, .5) * 1.5, k); else c += vec3(.2, .5, 1.) * smoothstep(1.7, 1., a.w) * .5 * uNight * up;
    a = ball(d, normalize(vec3(.72, .55, -.32)), .075); if (a.w < .92 + .08 * h(floor(vec2(atan(a.y, a.x) * 5., 2.)))) c = mix(c, junk(a) * 1.5, k);
    a = ball(d, normalize(vec3(-.8, .3, .45)), .022); if (a.w < 1.) c = mix(c, vec3(1., .62, .3) * (.7 + .3 * sin(a.y * 9.)), uNight * up); if (abs(a.y + a.x * .3) < .22 && a.w < 2.1 && a.w > 1.25) c += vec3(1., .8, .5) * .5 * uNight * up;
    a = ball(d, normalize(vec3(.3, .62, .6)), .014); if (a.w < 1.) c = mix(c, vec3(1., .35, .25), uNight * up);
  }
  if (uDead > 2.5) { // from the starship: home at last, filling half the sky, with fifty years of junk around it
    c = mix(uFog, uTop, smoothstep(-.1, .5, y)) + vec3(.8, .9, 1.) * starry(d); vec4 a = ball(d, normalize(vec3(.1, .42, -.9)), .52); c += vec3(.2, .5, 1.) * smoothstep(1.25, .98, a.w) * .5; if (a.w < 1.) c = earth(a, .1) * 1.15;
    vec2 q = vec2(a.x + a.y * .3, a.y - a.x * .3) * vec2(1., 4.6); float L = length(q); if (L > 1.25 && L < 1.75 && (a.w > 1. || a.y < a.x * .3) && a.w < 8.) { vec2 g = vec2(atan(q.y, q.x) * 26. + uTime * .1, L * 14.); float n = h(floor(g)); if (n > .55) c = mix(c, vec3(.75, .74, .7) * (.4 + n * .7), smoothstep(.45, .2, length(fract(g) - .5))); }
  } else if (uDead > 1.5) { // out in space: stars, and the Earth
    c = mix(uFog, uTop, smoothstep(-.1, .5, y)) + vec3(.8, .9, 1.) * starry(d);
    vec4 a = ball(d, normalize(vec3(-.42, .5, -.8)), .3); c += vec3(.2, .5, 1.) * smoothstep(1.35, .98, a.w) * .45; if (a.w < 1.) c = earth(a, 1.);
  }
  if (uDead < 1.5 && y > .02 && uNight < .9) { vec2 q = d.xz / (y + .12); float n = ns(q * 1.3 + uTime * .02) * .6 + ns(q * 3.1 - uTime * .03) * .3; c = mix(c, uFog * .62, smoothstep(.42, .8, n) * .55 * smoothstep(.02, .2, y) * (1. - uNight)); }
  float a = atan(d.x, d.z) * 22., b = floor(a), e = .05 + .13 * h(vec2(b, 3.)) * step(.25, h(vec2(b, 9.)));
  e -= .03 * h(vec2(floor(a * 4.), 5.)); // broken rooftops far away
  if (uDead < .5 && y < e) c = mix(uFog, uFog * .66, .8);
  vec3 o = normalize(vec3(.45, .52, -.8)); float k = distance(d, o); // ORBIT, watching
  if (uDead < .5) { c += vec3(1., .1, .05) * (smoothstep(.02, .008, k) * (.6 + .4 * sin(uTime * 3.)) + .25 * smoothstep(.16, 0., k)); c += vec3(.8, .2, .1) * smoothstep(.006, .0, abs(k - .045)) * .8; }
  if (uNV > 0.) c = mix(c, vec3(.1, 1., .38) * dot(c, vec3(.4, .5, .3)), uNV);
  gl_FragColor = vec4(c, 1.);
}`);
const partP = prog(`attribute vec3 aP; attribute vec2 aU; attribute vec4 aC; uniform mat4 uVP; varying vec2 vU; varying vec4 vC; void main() { vU = aU; vC = aC; gl_Position = uVP * vec4(aP, 1.); }`,
  `varying vec2 vU; varying vec4 vC; uniform sampler2D uT; void main() { vec4 t = texture2D(uT, vU); gl_FragColor = vec4(vC.rgb, vC.a * t.a); }`);

/* ---------- textures, painted with canvas (mid grey = no change) ---------- */
const tex = (n, paint, repeat = true) => {
  const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); paint(g, n);
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const w = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
  return t;
};
let seed = 7; const rs = R.rs = () => (seed = (seed * 16807) % 2147483647) / 2147483647; R.reseed = s => { seed = s; };
const grey = v => `rgb(${v|0},${v|0},${v|0})`;
const noise = (g, n, base, amp, step = 2) => { const d = g.createImageData(n, n), A = d.data, m = Math.ceil(n / step), v = Array.from({ length: m * m }, () => base + (rs() - .5) * amp); // soft grain: random points with smooth blends between them, so nothing looks like square blocks up close
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = x / step, Y = y / step, i = X | 0, j = Y | 0, f = X - i, h = Y - j, q = (a, b) => v[(b % m) * m + a % m], c = (q(i, j) * (1 - f) + q(i + 1, j) * f) * (1 - h) + (q(i, j + 1) * (1 - f) + q(i + 1, j + 1) * f) * h + (Math.random() - .5) * amp * .5, k = (y * n + x) * 4; A[k] = A[k + 1] = A[k + 2] = c; A[k + 3] = 255; } g.putImageData(d, 0, 0); };
const blots = (g, n, count, r, col) => { for (let i = 0; i < count; i++) { const x = rs() * n, y = rs() * n, q = r * (.4 + rs()); for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) { const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, q); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x + dx - q, y + dy - q, q * 2, q * 2); } } };
const cracks = (g, n, count, col) => { g.strokeStyle = col; for (let i = 0; i < count; i++) { let x = rs() * n, y = rs() * n, a = rs() * 7; g.lineWidth = 1 + rs() * 1.5; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) { a += (rs() - .5) * 1.5; x += Math.cos(a) * n * .05; y += Math.sin(a) * n * .05; g.lineTo(x, y); } g.stroke(); } };
R.MATS = ['plain', 'skin', 'facade', 'brick', 'road', 'grass', 'metal', 'rubble'];
const TEX = [
  tex(64, (g, n) => noise(g, n, 128, 16)),
  tex(128, (g, n) => { g.fillStyle = grey(96); g.fillRect(0, 0, n, n); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const r = 4.4, cx = (x + (y % 2) / 2) * 8 + 2, cy = y * 8 + 4; for (const o of [0, -n]) { g.fillStyle = grey(118 + rs() * 34); g.beginPath(); g.ellipse(cx + o, cy, r, r * .85, 0, 0, 7); g.fill(); } } blots(g, n, 10, 30, 'rgba(0,0,0,.12)'); }), // scales
  tex(256, (g, n) => { noise(g, n, 128, 22); blots(g, n, 16, 60, 'rgba(40,25,15,.3)'); // ruined flats: a 4 x 4 grid of windows
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const X = x * 64 + 14, Y = y * 64 + 12; g.fillStyle = grey(150); g.fillRect(X - 4, Y - 4, 44, 48); g.fillStyle = grey(22 + rs() * 18); g.fillRect(X, Y, 36, 40);
      const k = rs(); if (k < .45) { g.fillStyle = 'rgba(150,170,175,.55)'; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + 36 * rs(), Y); g.lineTo(X + 10, Y + 22); g.lineTo(X, Y + 38); g.fill(); } else if (k < .6) { g.fillStyle = '#7a6248'; g.fillRect(X, Y + 8, 36, 7); g.fillRect(X, Y + 22, 36, 7); }
      g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(X + 4, Y + 44, 5, 14); g.fillRect(X + 24, Y + 44, 4, 9); }
    g.fillStyle = 'rgba(0,0,0,.25)'; for (let y = 0; y < 4; y++) g.fillRect(0, y * 64, n, 3); cracks(g, n, 9, 'rgba(0,0,0,.5)'); }),
  tex(128, (g, n) => { g.fillStyle = grey(78); g.fillRect(0, 0, n, n); for (let y = 0; y < 8; y++) for (let x = -1; x < 4; x++) { g.fillStyle = grey(112 + rs() * 40); g.fillRect(x * 32 + (y % 2) * 16 + 1, y * 16 + 1, 30, 14); } blots(g, n, 8, 34, 'rgba(0,0,0,.2)'); }),
  tex(256, (g, n) => { noise(g, n, 122, 34); blots(g, n, 14, 60, 'rgba(0,0,0,.2)'); blots(g, n, 10, 40, 'rgba(200,170,120,.16)'); cracks(g, n, 13, 'rgba(0,0,0,.55)'); }),
  tex(128, (g, n) => { noise(g, n, 118, 30); for (let i = 0; i < 900; i++) { g.strokeStyle = grey(80 + rs() * 110); g.beginPath(); const x = rs() * n, y = rs() * n; g.moveTo(x, y); g.lineTo(x + (rs() - .5) * 5, y - 3 - rs() * 5); g.stroke(); } blots(g, n, 6, 34, 'rgba(90,60,20,.25)'); }),
  tex(128, (g, n) => { noise(g, n, 128, 12); g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 2; g.strokeRect(1, 1, 126, 126); g.strokeRect(1, 1, 126, 62); g.fillStyle = grey(170); for (let i = 0; i < 8; i++) { g.fillRect(8 + i * 16, 6, 3, 3); g.fillRect(8 + i * 16, 68, 3, 3); } blots(g, n, 14, 26, 'rgba(120,55,15,.45)'); }),
  tex(128, (g, n) => { noise(g, n, 124, 40, 3); for (let i = 0; i < 60; i++) { g.fillStyle = grey(80 + rs() * 90); const x = rs() * n, y = rs() * n, r = 3 + rs() * 9; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r, y + r * .4); g.lineTo(x + r * .6, y + r); g.lineTo(x - r * .3, y + r * .7); g.fill(); } cracks(g, n, 5, 'rgba(0,0,0,.5)'); })
];
// particle atlas, 2 x 2: soft puff, ring, three-toed footprint, warning cross
const PT = tex(256, (g, n) => { const h = n / 2; g.clearRect(0, 0, n, n);
  let gr = g.createRadialGradient(h/2, h/2, 0, h/2, h/2, h/2 - 2); gr.addColorStop(0, '#fff'); gr.addColorStop(.35, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, h, h);
  g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.arc(h * 1.5, h / 2, h / 2 - 9, 0, 7); g.stroke();
  g.fillStyle = '#fff'; const ell = (x, y, a, b, r) => { g.beginPath(); g.ellipse(x, h + y, a, b, r, 0, 7); g.fill(); }; ell(64, 84, 17, 20, 0); ell(64, 42, 9, 27, 0); ell(38, 54, 8, 24, -.5); ell(90, 54, 8, 24, .5);
  g.lineWidth = 14; g.lineCap = 'round'; g.beginPath(); g.moveTo(h + 40, h + 40); g.lineTo(h + 88, h + 88); g.moveTo(h + 88, h + 40); g.lineTo(h + 40, h + 88); g.stroke();
}, false);

/* ---------- shape builder ---------- */
/* Colours are [r,g,b] 0..1; glow(c) makes one that shines by itself. */
R.glow = c => [c[0] + 2, c[1] + 2, c[2] + 2];
R.mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
R.hex = h => [1, 3, 5].map(i => Math.pow(parseInt(h.substr(i, 2), 16) / 255, 1.5));
const upload = v => { const parts = []; v.forEach((a, mat) => { if (!a.length) return; const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STATIC_DRAW); parts.push({ mat, buf, n: a.length / 11 }); }); return { parts }; };
class Geo {
  constructor() { this.v = R.MATS.map(() => []); this.m = null; }
  at(m, fn) { const o = this.m; this.m = o ? M.mul(o, m) : m; fn(this); this.m = o; return this; }
  vert(k, p, n, u, v, c) { const m = this.m;
    if (m) { p = M.pt(m, p[0], p[1], p[2]); n = norm([m[0]*n[0]+m[4]*n[1]+m[8]*n[2], m[1]*n[0]+m[5]*n[1]+m[9]*n[2], m[2]*n[0]+m[6]*n[1]+m[10]*n[2]]); }
    this.v[k].push(p[0], p[1], p[2], n[0], n[1], n[2], u, v, c[0], c[1], c[2]); }
  quad(mat, a, b, c, d, col, us = 1, vs = 1, n = null, u0 = 0, v0 = 0) { const k = R.MATS.indexOf(mat); n = n || norm(cross(sub(b, a), sub(d, a)));
    const U = [[u0, v0 + vs], [u0 + us, v0 + vs], [u0 + us, v0], [u0, v0]], P = [a, b, c, d]; for (const i of [0, 1, 2, 0, 2, 3]) this.vert(k, P[i], n, U[i][0], U[i][1], Array.isArray(col[0]) ? col[i] : col); return this; }
  /* box standing on y; uv = world units per texture tile */
  box(mat, x, y, z, w, h, d, col, uv = 4, top = mat, topCol = col) { const a = x - w / 2, b = x + w / 2, c = z - d / 2, e = z + d / 2, t = y + h, W = w / uv, D = d / uv, V = h / uv, r = Math.round(x * 3 + z * 7) / 4 % 1;
    this.quad(mat, [a, y, e], [b, y, e], [b, t, e], [a, t, e], col, W, V, [0, 0, 1], r); this.quad(mat, [b, y, c], [a, y, c], [a, t, c], [b, t, c], col, W, V, [0, 0, -1], r);
    this.quad(mat, [b, y, e], [b, y, c], [b, t, c], [b, t, e], col, D, V, [1, 0, 0], r); this.quad(mat, [a, y, c], [a, y, e], [a, t, e], [a, t, c], col, D, V, [-1, 0, 0], r);
    this.quad(top, [a, t, e], [b, t, e], [b, t, c], [a, t, c], topCol, W, D, [0, 1, 0]); if (y > .3) this.quad(mat, [a, y, c], [b, y, c], [b, y, e], [a, y, e], col, W, D, [0, -1, 0]); return this; }
  /* a smooth skin stretched over oval rings [x, y, z, rx, ry]: bodies, tails, necks, horns, legs */
  loft(mat, rings, seg, col, tile = 2) { const k = R.MATS.indexOf(mat), n = rings.length, P = [], C = []; let side = null;
    rings.forEach((r, i) => { let i0 = Math.max(0, i - 1), i1 = Math.min(n - 1, i + 1), dv = sub(rings[i1], rings[i0]); while (Math.hypot(dv[0], dv[1], dv[2]) < 1e-5 && (i0 > 0 || i1 < n - 1)) { i0 = Math.max(0, i0 - 1); i1 = Math.min(n - 1, i1 + 1); dv = sub(rings[i1], rings[i0]); } const t = norm(dv); // end caps repeat a point: look further along
      side = side ? norm(sub(side, t.map(v => v * dot(side, t)))) : norm(cross(Math.abs(t[1]) > .9 ? [0, 0, -1] : [0, 1, 0], t)); const up = cross(t, side), row = [], cr = [], ry = r[4] ?? r[3];
      for (let j = 0; j <= seg; j++) { const g = j / seg * Math.PI * 2, q = r[5] || 1, k = v => q === 1 ? v : Math.sign(v) * Math.pow(Math.abs(v), q), c = k(Math.cos(g)) * r[3], s = k(Math.sin(g)) * ry; const p = [0, 1, 2].map(q => r[q] + side[q] * c + up[q] * s); row.push(p); cr.push(typeof col === 'function' ? col(i / (n - 1), g, p) : col); }
      P.push(row); C.push(cr); });
    const N = P.map((row, i) => row.map((p, j) => { const a = P[Math.max(0, i - 1)][j], b = P[Math.min(n - 1, i + 1)][j], c = row[j === 0 ? seg - 1 : j - 1], d = row[j === seg ? 1 : j + 1]; let m = norm(cross(sub(b, a), sub(d, c))); if (!isFinite(m[0]) || dot(m, m) < .5) m = [0, 1, 0]; const o = sub(p, rings[i]); return dot(m, o) < 0 ? m.map(v => -v) : m; }));
    let len = 0; for (let i = 0; i < n - 1; i++) { const l2 = len + Math.hypot(...sub(rings[i + 1], rings[i]).slice(0, 3)); for (let j = 0; j < seg; j++) for (const [q, w] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) this.vert(k, P[i + q][j + w], N[i + q][j + w], (j + w) / seg * tile, (q ? l2 : len) * .8, C[i + q][j + w]); len = l2; }
    return this; }
  tube(mat, pts, seg, col) { const a = pts[0], b = pts[pts.length - 1]; return this.loft(mat, [[a[0], a[1], a[2], .001], ...pts, [b[0], b[1], b[2], .001]], seg, col, 1); }
  ball(mat, x, y, z, rx, ry, rz, col, seg = 10, rows = 7) { const g = []; for (let i = 0; i <= rows; i++) { const a = i / rows * Math.PI; g.push([x, y, z - Math.cos(a) * rz, Math.max(.0005, Math.sin(a) * rx), Math.max(.0005, Math.sin(a) * ry)]); } return this.loft(mat, g, seg, col, 1); }
  /* like box, with soft round edges: for bags, packs and guns */
  rbox(mat, x, y, z, w, h, d, col, r = .25) { const e = Math.min(w, h, d) * r, a = w / 2, b = h / 2, c = d / 2, Y = y + b, q = .38; return this.loft(mat, [[x, Y, z - c, .001, .001, q], [x, Y, z - c, a - e, b - e, q], [x, Y, z - c + e * .3, a - e * .3, b - e * .3, q], [x, Y, z - c + e, a, b, q], [x, Y, z + c - e, a, b, q], [x, Y, z + c - e * .3, a - e * .3, b - e * .3, q], [x, Y, z + c, a - e, b - e, q], [x, Y, z + c, .001, .001, q]], 20, col, 1); }
  cone(mat, x, y, z, r, h, col, seg = 6) { return this.loft(mat, [[x, y, z, r], [x, y + h, z, .01]], seg, col, 1); }
  done() { const m = upload(this.v); this.v = null; return m; }
  /* a whole world cut into square tiles, so only what the camera can see gets drawn */
  tiles(size) { const T = new Map(); this.v.forEach((a, mat) => { for (let i = 0; i < a.length; i += 33) { const k = Math.floor((a[i] + a[i + 11] + a[i + 22]) / 3 / size) + ',' + Math.floor((a[i + 2] + a[i + 13] + a[i + 24]) / 3 / size); let t = T.get(k); if (!t) T.set(k, t = R.MATS.map(() => [])); const o = t[mat]; for (let j = 0; j < 33; j++) o.push(a[i + j]); } }); this.v = null;
    return [...T.values()].map(v => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const a of v) for (let i = 0; i < a.length; i += 11) for (let j = 0; j < 3; j++) { lo[j] = Math.min(lo[j], a[i + j]); hi[j] = Math.max(hi[j], a[i + j]); } const m = upload(v); m.c = lo.map((q, j) => (q + hi[j]) / 2); m.r = Math.hypot(...lo.map((q, j) => (hi[j] - q) / 2)); m.top = hi[1]; return m; }); }
}
R.Geo = Geo; R.mesh = fn => { const g = new Geo(); fn(g); return g.done(); };

/* ---------- a frame ---------- */
/* R.begin(camera, scene look) -> R.draw(mesh, matrix, options)... R.puff / R.flat ... -> R.end() */
const quadBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), gl.STATIC_DRAW);
const MAXP = 1400, pd = new Float32Array(MAXP * 6 * 9), pBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pBuf); gl.bufferData(gl.ARRAY_BUFFER, pd.byteLength, gl.DYNAMIC_DRAW);
let q = [], ghosts = [], lights = [], puffs = [], cam = null, env = null;
R.begin = (eye, at, fov, e) => {
  const f = norm(sub(at, eye)), r = norm(cross(f, [0, 1, 0])), u = cross(r, f), V = [r[0],u[0],-f[0],0, r[1],u[1],-f[1],0, r[2],u[2],-f[2],0, -dot(r,eye),-dot(u,eye),dot(f,eye),1];
  R.torch = null; R.goggles = 0; cam = R.cam = { eye, f, r, u, t: Math.tan(fov / 2), VP: M.mul(M.persp(fov, RW / RH, .3, 260), V) }; env = e; q = []; ghosts = []; lights = []; puffs = [];
};
/* can the camera see any of this ball? (behind, off to the side, or lost in the fog = no) */
R.sees = (c, r, fog = true) => { const d = sub(c, cam.eye), z = dot(d, cam.f); if (z < -r) return false; if (fog && Math.hypot(d[0], d[1], d[2]) - r > 2.5 / env.fogD) return false; const h = cam.t, w = h * RW / RH, x = Math.abs(dot(d, cam.r)), y = Math.abs(dot(d, cam.u)); return x - z * w < r * Math.hypot(1, w) && y - z * h < r * Math.hypot(1, h); };
/* the tiles of a world, nearest first. A tile's shadow falls to one side, so it counts as a bit bigger than it is */
R.world = (tiles, o) => { const L = []; for (const t of tiles) { const e = t.c, big = o && o.noShadow ? t.r : t.r + Math.min(9, t.top); if (R.sees(e, big)) L.push([Math.hypot(e[0] - cam.eye[0], e[2] - cam.eye[2]), t]); } L.sort((a, b) => a[0] - b[0]); for (const [, t] of L) R.draw(t, null, o); };
R.draw = (mesh, m, o) => { (o && o.a < 1 ? ghosts : q).push({ mesh, m, o: o || NOOPT, pl: R.plane, cut: R.cut }); };
R.cut = 0; // what is being drawn: 1 = scenery, 2 = creatures, 0 = everything else (see uCut). R.hero = the rider's middle, R.inside = how far the camera has gone into a wall, 0 to 1
R.hero = [0, 0, 0]; R.inside = 0; R.torch = null; R.goggles = 0; // the torch: { p: where, d: which way, w: how wide (cosine), r: how far, c: colour }. Both are set again every frame, after R.begin
/* call once a frame with the time it took: a device that can't keep up gets a slightly less sharp picture, never a jerky one */
let slow = 0, frames = 0, late = 0; R.ms = 16; R.pace = ms => { if (ms > 100 || document.hidden) return; frames++; slow += ms; if (frames < 60) return; const a = R.ms = slow / frames; frames = slow = 0; late = a > 19.5 ? late + 1 : Math.max(0, late - .5); if (late >= 2 && RW > 832) { late = 0; sized(Math.max(832, Math.round(RW * .86 / 8) * 8)); cv.width = RW; cv.height = RH; } };
R.plane = 0; // set to the floor height under a thing before drawing it, so its shadow lands there
/* could this thing be between the camera and the rider? Only then does it need the see-through paint */
const mayHide = d => { if (!d.cut) return false; const e = cam.eye, h = R.hero, a = d.mesh.c, r = d.mesh.r; if (d.cut === 2) return Math.hypot(d.m[12] - e[0], d.m[13] - e[1], d.m[14] - e[2]) < 16; if (!a) return true; if (R.inside > .02) return Math.hypot(a[0] - e[0], a[1] - e[1], a[2] - e[2]) < r + 28;
  const v = sub(h, e), w = sub(a, e), t = Math.max(0, Math.min(1, dot(w, v) / dot(v, v))); return Math.hypot(w[0] - v[0] * t, w[1] - v[1] * t, w[2] - v[2] * t) < r + 5; };
const NOOPT = {}, ID = M.id(), W3 = [1, 1, 1], Z3 = [0, 0, 0], NB = [0, 0, -1e3, 1e3];
R.light = (x, y, z, c, r = 8) => { const d = Math.hypot(x - cam.eye[0], z - cam.eye[2]); lights.push({ x, y, z, c, k: 6 / (r * r), d }); };
/* a camera-facing sprite (add = glowing), or one lying flat on the ground. kind: 0 puff, 1 ring, 2 footprint, 3 cross */
R.puff = (x, y, z, s, c, a, add) => { if (puffs.length < MAXP) puffs.push([x, y, z, s, c, a, add ? 2 : 1, 0, 0]); };
R.flat = (kind, x, z, s, c, a, rot = 0, y = .09) => { if (puffs.length < MAXP) puffs.push([x, y, z, s, c, a, 0, kind, rot]); };
/* where a point lands on the 2D game canvas; null if behind the camera */
R.project = (x, y, z) => { const p = M.pt(cam.VP, x, y, z); return p[3] < .3 ? null : { x: (p[0] / p[3] * .5 + .5) * G.W, y: (.5 - p[1] / p[3] * .5) * G.H, d: p[3] }; };
R.ray = (px, py) => { const x = (px / G.W * 2 - 1) * cam.t * RW / RH, y = (1 - py / G.H * 2) * cam.t; return norm([0, 1, 2].map(i => cam.f[i] + cam.r[i] * x + cam.u[i] * y)); };
function mesh(d, P = solid) {
  const o = d.o, u = P.u; gl.uniformMatrix4fv(u.uM, false, d.m || ID); gl.uniform4fv(u.uBend, o.bend || NB); gl.uniform1f(u.uPl, d.pl); gl.uniform1f(u.uCut, d.cut || 0);
  const t = o.tint || W3; gl.uniform4f(u.uTint, t[0], t[1], t[2], o.a ?? 1); gl.uniform3fv(u.uGlow, o.glow || Z3); gl.uniform3fv(u.uRim, o.rim || Z3);
  for (const p of d.mesh.parts) { gl.bindTexture(gl.TEXTURE_2D, TEX[p.mat]); gl.bindBuffer(gl.ARRAY_BUFFER, p.buf);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 44, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 44, 12); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 44, 24); gl.vertexAttribPointer(3, 3, gl.FLOAT, false, 44, 32); gl.drawArrays(gl.TRIANGLES, 0, p.n); }
}
const attrs = n => { for (let i = 0; i < 4; i++) i < n ? gl.enableVertexAttribArray(i) : gl.disableVertexAttribArray(i); };
R.end = time => {
  if (R.lost) return;
  gl.viewport(0, 0, cv.width, cv.height); gl.depthMask(true); gl.clearColor(...env.fog, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
  gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
  attrs(4); lights.sort((a, b) => a.d - b.d); const lp = new Float32Array(NL * 4), lc = new Float32Array(NL * 3); lights.slice(0, NL).forEach((l, i) => { lp.set([l.x, l.y, l.z, l.k], i * 4); lc.set(l.c, i * 3); });
  let u; for (const P of [solidCut, solid]) { u = P.u; gl.useProgram(P.p);
  gl.uniformMatrix4fv(u.uVP, false, cam.VP); gl.uniform3fv(u.uSun, env.sun); gl.uniform3fv(u.uSunC, env.sunC); gl.uniform3fv(u.uSky, env.sky); gl.uniform3fv(u.uGnd, env.gnd);
  gl.uniform3fv(u.uFog, env.fog); gl.uniform1f(u.uFogD, env.fogD); gl.uniform3fv(u.uEye, cam.eye); gl.uniform1f(u.uShadow, 0); gl.uniform3fv(u.uHero, R.hero); gl.uniform1f(u.uIn, R.inside);
  gl.uniform4fv(u.uLP, lp); gl.uniform3fv(u.uLC, lc); const T = R.torch; gl.uniform1f(u.uNV, R.goggles); if (T) { gl.uniform4f(u.uSP, ...T.p, 9 / (T.r * T.r)); gl.uniform4f(u.uSD, ...T.d, T.w); } gl.uniform3fv(u.uSC, T ? T.c : Z3); }
  const holes = []; for (const d of q) mayHide(d) ? holes.push(d) : mesh(d);
  gl.useProgram(solidCut.p); for (const d of holes) mesh(d, solidCut);
  // sky, only where nothing was drawn
  gl.useProgram(skyP.p); attrs(1); gl.disableVertexAttribArray(1); u = skyP.u; const a = cam.t * RW / RH;
  gl.uniform3fv(u.uF, cam.f); gl.uniform3fv(u.uR, cam.r.map(v => v * a)); gl.uniform3fv(u.uU, cam.u.map(v => v * cam.t)); gl.uniform3fv(u.uSun, env.sun); gl.uniform3fv(u.uFog, env.fog); gl.uniform3fv(u.uTop, env.top || env.fog); gl.uniform1f(u.uTime, time % 1000); gl.uniform1f(u.uDead, env.home ? 3 : env.space ? 2 : env.indoor ? 1 : 0); gl.uniform1f(u.uNight, env.night || 0); gl.uniform1f(u.uNV, R.goggles);
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
  // shadows: everything squashed onto the ground, each spot darkened once (stencil)
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
  gl.useProgram(solid.p); attrs(4); u = solid.u;
  if (!env.indoor) { gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); gl.uniform1f(u.uShadow, 1); for (const d of q) if (!d.o.noShadow) mesh(d); for (const d of ghosts) if (!d.o.noShadow) mesh(d); gl.uniform1f(u.uShadow, 0); gl.disable(gl.STENCIL_TEST); }
  gl.depthMask(true); for (const d of ghosts) mesh(d); gl.depthMask(false);
  // particles: flat marks, then smoke, then glows
  gl.useProgram(partP.p); gl.uniformMatrix4fv(partP.u.uVP, false, cam.VP); attrs(4); gl.disableVertexAttribArray(1); gl.bindTexture(gl.TEXTURE_2D, PT);
  puffs.sort((A, B) => A[6] - B[6]); let n = 0, addAt = -1;
  for (const p of puffs) { if (p[6] === 2 && addAt < 0) addAt = n; let ax, bx; const s = p[3];
    if (p[6] === 0) { const c = Math.cos(p[8]) * s, k = Math.sin(p[8]) * s; ax = [-c, 0, k]; bx = [k, 0, c]; } else { ax = cam.r.map(v => v * s); bx = cam.u.map(v => v * s); }
    const U = (p[7] % 2) * .5, V = p[7] > 1 ? .5 : 0;
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { pd.set([p[0] + ax[0]*i + bx[0]*j, p[1] + ax[1]*i + bx[1]*j, p[2] + ax[2]*i + bx[2]*j, U + (i + 1) * .25, V + (1 - j) * .25, p[4][0], p[4][1], p[4][2], p[5]], n * 9); n++; } }
  if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, pBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, pd.subarray(0, n * 9)); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 36, 12); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 36, 20);
    if (addAt < 0) addAt = n; if (addAt) gl.drawArrays(gl.TRIANGLES, 0, addAt); if (n > addAt) { gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.drawArrays(gl.TRIANGLES, addAt, n - addAt); } }
  gl.depthMask(true);
};
})();
