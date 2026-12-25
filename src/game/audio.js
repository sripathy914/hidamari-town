// Everything you hear. The music, birds, water, leaves, snow and the big bell are real recordings (assets/, see CREDITS.md),
// smaller sounds are painted here with maths. All of it is panned and faded by distance.
//
// The town is a quiet place. The rule for everything in this file: nothing may buzz, hum, hiss or ring sharply.
// No insects, no engines, no steady tones, no bare high notes. Only soft air, water where there is water, single gentle
// sounds with silence between them, and slow piano and strings. `python tools/listen.py` measures recordings for exactly that.
import * as P from '../world/plan.js';
import { clamp, lerp, smooth, hypot, TAU, rng } from '../core/util.js';
const SR = 32000, r = rng(5150), S = Math.sin, N = () => r() * 2 - 1;

// ------------------------------------------------------------ tools for painting a sound
const make = (d, f) => { const n = Math.floor(d * SR), a = new Float32Array(n); f(a, n); return a; };
const norm = (a, g = .9) => { let m = 1e-6; for (const v of a) m = Math.max(m, Math.abs(v)); for (let i = 0; i < a.length; i++) a[i] *= g / m; return a; };
const bp = (f, q) => {
  const w = TAU * f / SR, al = S(w) / (2 * q), c = Math.cos(w), a0 = 1 + al; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return x => { const y = (al * x - al * x2 + 2 * c * y1 - (1 - al) * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
};
const lp = f => { const k = 1 - Math.exp(-TAU * f / SR); let y = 0; return x => y += (x - y) * k; };
const hp = f => { const l = lp(f); return x => x - l(x); };
const lp2 = f => { const a = lp(f), b = lp(f); return x => b(a(x)); };
// a loop without a seam: the end melts into the start
const loop = (a, x = 2) => { const n = Math.floor(x * SR), L = a.length - n, o = a.slice(0, L); for (let i = 0; i < n; i++) { const t = i / n; o[i] = a[i] * Math.sqrt(t) + a[L + i] * Math.sqrt(1 - t); } return o; };
// a level that wanders slowly and never repeats a rhythm: between lo and hi, a new aim every `sec` seconds
const wander = (lo, hi, sec) => { let v = (lo + hi) / 2, aim = v, k = 0; const c = 1 - Math.exp(-2.2 / (sec * SR)); return () => { if (--k <= 0) { k = Math.floor(sec * SR * r.range(.7, 1.4)); aim = r.range(lo, hi); } return v += (aim - v) * c; }; };
// a pure voice gliding through points [time, pitch, loudness]
const whistle = (a, t0, pts, g) => {
  let p = 0, k = 0; const T = pts.at(-1)[0], i0 = Math.floor(t0 * SR);
  for (let i = 0; i < T * SR && i0 + i < a.length; i++) {
    const t = i / SR; while (k < pts.length - 2 && t > pts[k + 1][0]) k++;
    const A = pts[k], B = pts[k + 1], u = smooth(0, 1, (t - A[0]) / (B[0] - A[0])); p += TAU * lerp(A[1], B[1], u) / SR; a[i0 + i] += (S(p) + .06 * S(2 * p)) * lerp(A[2], B[2], u) * g;
  }
};
const coo = (a, list) => { for (const [t, d, f, g] of list) whistle(a, t, [[0, f * .95, 0], [d * .35, f, 1], [d * .7, f * .985, .75], [d, f * .95, 0]], g); };
const bell = (a, t0, f, d, g, parts = [[1, 1], [2, .28], [3, .08]], att = .005) => {
  const i0 = Math.floor(t0 * SR), n = Math.min(a.length - i0, Math.floor(d * SR));
  for (const [m, k] of parts) for (let i = 0; i < n; i++) { const t = i / SR; a[i0 + i] += S(TAU * f * m * t) * k * g * Math.exp(-t * (3.2 / d) * (1 + m * .5)) * smooth(0, att, t) * (1 - smooth(d * .8, d, t)); }
};
// a soft knock: filtered noise that dies away at once
const knock = (a, t0, f, q, fall, g) => { const F = bp(f, q), D = lp2(Math.max(500, f * 1.8)), i0 = Math.floor(t0 * SR); for (let i = 0; i0 + i < a.length; i++) { const t = i / SR; a[i0 + i] += D(F(N()) * smooth(0, .006, t) * Math.exp(-t * fall)) * g; } };
const puff = (d, lo, hi, env, g) => norm(make(d, (a, n) => { const f = lp2(hi), h = hp(lo); for (let i = 0; i < n; i++) a[i] = h(f(N())) * env(i / SR); }), g);

const RECIPES = {
  // --- things that go on: only air, water and the soft rolling of wheels
  wind: () => [norm(loop(make(15, (a, n) => { const f = lp2(300), g = hp(70), e = wander(.55, 1, 1.6); for (let i = 0; i < n; i++) a[i] = g(f(N())) * e(); })), .5)],
  roll: () => [norm(loop(make(9, (a, n) => { const f = lp2(210), g = hp(45), e = wander(.8, 1, .8); for (let i = 0; i < n; i++) a[i] = g(f(N())) * e(); })), .5)],
  // --- steps
  stone: () => [0, 1, 2, 3, 4].map(() => norm(make(.16, a => { const f = r.range(620, 900); knock(a, 0, f, .7, 55, 1); knock(a, 0, 150, .8, 40, 1.3); knock(a, r.range(.045, .06), f * 1.2, .7, 75, .3); }), .5)),
  grass: () => [0, 1, 2, 3].map(() => puff(.26, 500, 2400, t => smooth(0, .03, t) * Math.exp(-t * 17), .34)),
  wood: () => [0, 1, 2].map(() => norm(make(.2, a => { knock(a, 0, r.range(210, 280), 3, 38, 2.4); knock(a, 0, r.range(520, 640), 3, 60, .9); }), .5)),
  gravel: () => [0, 1, 2].map(() => norm(make(.24, a => { for (let k = 0; k < 9; k++) knock(a, r.range(0, .12), r.range(1100, 2300), 1.4, 90, r.range(.2, .7)); knock(a, 0, 180, .8, 40, .8); }), .4)),
  // --- bells and chimes
  furin: () => [1568, 1760, 1976].map(f => norm(make(2.6, a => { bell(a, 0, f, 2.4, 1, [[1, 1], [2.32, .10]], .004); bell(a, r.range(.25, .5), f, 2.0, .35, [[1, 1]], .006); }), .3)),
  kan: () => [622, 659].map(f => norm(make(.8, a => bell(a, 0, f, .75, 1, [[1, 1], [2, .16], [3, .04]], .008)), .4)),
  walk: () => [[784, 659], [659, 523]].map(q => norm(make(.9, a => { bell(a, 0, q[0], .5, 1, [[1, 1]], .015); bell(a, .26, q[1], .6, .9, [[1, 1]], .015); }), .3)),
  dingdong: () => [norm(make(2.0, a => { bell(a, 0, 784, 1.3, 1, [[1, 1], [2, .15]], .008); bell(a, .46, 622, 1.5, 1, [[1, 1], [2, .15]], .008); }), .4)],
  melody: () => [norm(make(6.4, a => { [[0, 784], [.5, 988], [1.0, 1175], [2.0, 988], [2.5, 880], [3.0, 784], [4.0, 1175]].forEach(([t, f]) => bell(a, t, f, 2.0, .7, [[1, 1], [2, .16]], .008)); [[0, 392], [2, 330], [4, 392]].forEach(([t, f]) => bell(a, t, f, 2.2, .45, [[1, 1], [2, .2]], .01)); }), .4)],
  chime: () => [norm(make(12, a => { const G = 392; for (const [t, f] of [[0, 659], [.75, 523], [1.5, 587], [2.25, G], [4.2, G], [4.95, 587], [5.7, 659], [6.45, 523]]) bell(a, t, f, 3.4, .7, [[1, 1], [2, .3], [3, .08]], .01); }), .45)],
  dusk: () => [norm(make(19, a => { for (const [b, f] of [[0, 440], [2, 523], [3, 587], [5, 523], [6, 440], [7.5, 392], [8, 349], [9, 392], [12, 440], [13, 523], [14, 587], [15, 698], [17, 587], [18, 523], [20, 440], [21, 392], [23, 349]]) bell(a, b * .66, f, 3.0, .7, [[1, 1], [2, .25], [3, .06]], .012); }), .45)],
  suzu: () => [norm(make(2.0, a => { for (let k = 0; k < 9; k++) bell(a, k * .15 + r.range(0, .05), r.range(820, 1150), .6, r.range(.4, 1) * (1 - k / 12), [[1, 1], [1.41, .4]], .004); }), .4)],
  bikebell: () => [norm(make(1.4, a => { bell(a, 0, 1760, 1.0, 1, [[1, 1], [1.5, .18]], .003); bell(a, .22, 1760, 1.1, .8, [[1, 1], [1.5, .18]], .003); }), .35)],
  toot: () => [norm(make(.8, a => { for (const t of [0, .26]) for (const f of [392, 494]) whistle(a, t, [[0, f, 0], [.03, f, 1], [.13, f, .8], [.18, f, 0]], .6); }), .35)],
  // --- doors, rails, water, play
  hush: () => [puff(1.1, 200, 1500, t => smooth(0, .12, t) * Math.exp(-t * 4), .3)],
  slide: () => [puff(1.0, 120, 700, t => smooth(0, .25, t) * (1 - smooth(.6, .95, t)), .35)],
  clack: () => [0, 1].map(() => norm(make(.4, a => { for (const [t, g] of [[0, 1], [.14, .75]]) { knock(a, t, 165, 1.6, 26, g); knock(a, t, 420, 1.4, 50, g * .25); } }), .5)),
  oar: () => [0, 1].map(() => puff(1.2, 150, 900, t => smooth(0, .22, t) * Math.exp(-t * 3.4), .4)),
  flap: () => [norm(make(1.0, (a, n) => { const f = lp2(900), h = hp(200); for (let i = 0; i < n; i++) { const t = i / SR; a[i] = h(f(N())) * Math.max(0, S(TAU * 7 * t)) ** 2 * (1 - t) ** 1.6; } }), .35)],
  bark: () => [norm(make(.3, a => { const f = lp2(900); let p = 0; for (let i = 0; i < .2 * SR; i++) { const u = i / (.2 * SR); p += TAU * (330 - 120 * u) / SR; a[i] = f(S(p) + .5 * S(2 * p) + .25 * S(3 * p) + N() * .2) * smooth(0, .1, u) * (1 - u) ** 1.3; } }), .4)],
  meow: () => [0, 1].map(k => norm(make(.9, a => { let p = 0; for (let i = 0; i < .75 * SR; i++) { const u = i / (.75 * SR), f = (k ? 560 : 500) * (1 + .38 * S(u * Math.PI) ** 1.4 - .12 * u); p += TAU * f / SR; const o = S(u * Math.PI); a[i] = (S(p) + (.22 + .30 * o) * S(2 * p) + .12 * o * S(3 * p)) * smooth(0, .18, u) * (1 - u) ** .8; } }), .4)),
  boom: () => [0, 1].map(k => norm(make(3.2, (a, n) => { const f = lp2(k ? 90 : 120), g = lp2(320); for (let i = 0; i < n; i++) { const t = i / SR, w = N(); a[i] = (f(w) * Math.exp(-t * 2.2) * 7 + g(w) * Math.exp(-t * 6) * .9) * smooth(0, .012, t); } }), .8)),
  batball: () => [norm(make(.3, a => { knock(a, 0, 620, 3, 40, 2); bell(a, 0, 988, .25, .4, [[1, 1]], .002); }), .4)],
  knock: () => [0, 1].map(() => norm(make(.25, a => knock(a, 0, r.range(380, 470), 3, 34, 1)), .35)),
  thud: () => [norm(make(.3, a => { knock(a, 0, 110, .9, 20, 1.6); knock(a, 0, 300, .9, 45, .4); }), .5)],
  can: () => [norm(make(1.4, a => { bell(a, 0, 1047, .3, .4, [[1, 1]], .006); bell(a, .16, 1319, .4, .4, [[1, 1]], .006); knock(a, .8, 210, 1.6, 26, 1.6); knock(a, .92, 260, 1.6, 34, .7); }), .45)],
  // --- the pages of the notebook, buttons, camera
  coin: () => [norm(make(1.0, a => { bell(a, 0, 1568, .5, 1, [[1, 1], [1.7, .2]], .003); bell(a, .16, 1319, .6, .6, [[1, 1], [1.7, .2]], .003); }), .3)],
  clap: () => [norm(make(.3, a => knock(a, 0, 760, .8, 42, 1)), .45)],
  stamp: () => [norm(make(.35, a => { knock(a, 0, 130, .9, 24, 1.6); knock(a, 0, 480, .9, 60, .5); }), .5)],
  page: () => [puff(.34, 500, 2600, t => S(Math.min(1, t / .32) * Math.PI) ** 2, .22)],
  tok: () => [norm(make(.14, a => knock(a, 0, 640, 3.5, 48, 1)), .35)],
  shutter: () => [norm(make(.28, a => { knock(a, 0, 1100, 1, 80, 1); knock(a, .09, 850, 1, 70, .8); }), .4)],
};
export const paintSounds = async progress => {
  const o = {}, K = Object.keys(RECIPES); let t = performance.now();
  for (let i = 0; i < K.length; i++) { o[K[i]] = RECIPES[K[i]](); if (performance.now() - t > 24) { progress?.((i + 1) / K.length); await new Promise(f => setTimeout(f, 0)); t = performance.now(); } } return o;
};

// ------------------------------------------------------------ recordings, packed into the page as text (tools/build.mjs)
const unpack = id => { const e = document.getElementById(id); if (!e) return null; const t = atob(e.textContent.trim()), a = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); e.remove(); return a; };
const TAKES = { river: 1, leaves: 1, black: 3, cap: 2, robin: 2, nightin: 1, owl: 2, snow: 5, grassy: 5, splash: 1, gong: 1, glide: 1, cloth: 1 }, SONGS = ['summer', 'spring', 'autumn', 'winter', 'night', 'flight'];

export class Audio {
  constructor(G, raw) { this.G = G; this.raw = raw; this.on = false; this.loops = {}; this.t = 0; this.next = {}; this.vol = G.set.vol; this.duckT = -1; this.tapes = {}; for (const k of SONGS) { const a = unpack('snd-' + k); if (a) this.tapes[k] = URL.createObjectURL(new Blob([a], { type: 'audio/webm' })); } this.takes = {}; for (const k in TAKES) this.takes[k] = Array.from({ length: TAKES[k] }, (_, i) => unpack('snd-' + k + (TAKES[k] > 1 || /black|cap|robin|nightin|owl|snow|grassy|splash/.test(k) ? i : ''))).filter(Boolean); }
  // Setting up takes a moment, so it happens behind the loading screen. Browsers let the sound itself begin only after a click: start().
  build() {
    const C = window.AudioContext || window.webkitAudioContext; if (!C || !this.raw) return;
    try {
      // "playback" gives the sound card longer portions: a busy computer then cannot make it crackle
      const c = this.ctx = new C({ latencyHint: 'playback' }), G = v => { const g = c.createGain(); g.gain.value = v; return g; };
      this.b = {}; for (const k in this.raw) this.b[k] = this.raw[k].map(a => { const b = c.createBuffer(1, a.length, SR); b.copyToChannel(a, 0); return b; }); this.raw = null; for (const k in this.takes) this.takes[k].forEach((a, i) => c.decodeAudioData(a.buffer).then(b => { (this.b[k] ??= [])[i] = b; }).catch(e => console.error('recording', k, e))); this.takes = {};
      // the limiter only guards against accidents; nothing in the town comes near it
      const L = c.createDynamicsCompressor(); L.threshold.value = -9; L.knee.value = 9; L.ratio.value = 10; L.attack.value = .006; L.release.value = .35;
      this.master = G(0); this.end = G(1); const low = c.createBiquadFilter(); low.type = 'highpass'; low.frequency.value = 95; low.Q.value = .7; /* small speakers rattle when very deep tones reach them */ this.master.connect(G(3)).connect(low).connect(L); L.connect(this.end).connect(c.destination);
      // three groups with a slider each, and for each the share that goes into the echo
      this.sfx = G(1); this.amb = G(1); this.mus = G(1); this.air = c.createBiquadFilter(); this.air.type = 'lowpass'; this.air.frequency.value = 9000; this.air.Q.value = 0; this.air.connect(this.amb);
      const n = Math.floor(c.sampleRate * 3), ir = c.createBuffer(2, n, c.sampleRate), k1 = SR / c.sampleRate; /* an echo has to be at the sound card's own rate */
      for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k), f = lp2(2400 * k1), g = lp2(900 * k1), h = hp(160 * k1); for (let i = 0; i < n; i++) { const u = i / n, w = N(); d[i] = h(lerp(f(w), g(w) * 1.6, Math.min(1, u * 2.2))) * Math.exp(-u * 5.5) * smooth(0, .012, u) * (1 - smooth(.8, 1, u)); } }
      this.verb = c.createConvolver(); this.verb.buffer = ir; this.verb.connect(G(.8)).connect(this.master);
      this.wet = new Map(); for (const g of [this.sfx, this.amb, this.mus]) { g.connect(this.master); const w = G(1); w.connect(this.verb); this.wet.set(g, w); } this.wet.set(this.air, this.wet.get(this.amb));
    } catch (e) { this.ctx = null; console.error('sound', e); }
  }
  start() { if (!this.ctx) this.build(); const c = this.ctx; if (!c) return; try { c.resume?.()?.catch?.(() => { }); } catch { } if (this.on) return; this.on = true; this.levels(); this.master.gain.cancelScheduledValues(c.currentTime); this.master.gain.setTargetAtTime(this.vol.all, c.currentTime, 1.2); }
  levels() {
    if (!this.on) return; const v = this.vol, t = this.ctx.currentTime, set = (g, x, s) => { g.gain.setTargetAtTime(x, t, s); this.wet.get(g).gain.setTargetAtTime(x, t, s); };
    this.master.gain.setTargetAtTime(this.hush ? 0 : v.all, t, .25); set(this.amb, v.amb, .2); set(this.sfx, v.amb, .2); set(this.mus, v.music * .9 * (this.ducked ? .2 : 1), this.ducked ? .4 : 1.5);
  }
  quiet(h) { this.hush = h; this.levels(); }
  // a bell or a tune in the town: the piano steps back while it sounds
  duck(sec) { this.duckT = Math.max(this.duckT, this.t + sec); if (!this.ducked) { this.ducked = true; this.levels(); } }
  play(k, { g = 1, rate = 1, pan = 0, to = this.sfx, at = 0, wet = 0, i = -1 } = {}) {
    if (!this.on || g < .002) return null; const c = this.ctx, B = this.b[k]; if (!B) return null;
    const s = c.createBufferSource(), v = c.createGain(); s.buffer = B[i < 0 ? Math.floor(Math.random() * B.length) : i % B.length]; s.playbackRate.value = rate; v.gain.value = g; s.connect(v); let o = v;
    if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); v.connect(p); o = p; } o.connect(to); if (wet) { const w = c.createGain(); w.gain.value = wet; o.connect(w).connect(this.wet.get(to)); }
    s.start(c.currentTime + at); return s;
  }
  // a sound somewhere in the town; R is how far away it is still clearly heard
  at(k, x, z, { g = 1, R = 14, rate = 1, y = 0, wet = 0, delay = false, i = -1, to = this.air } = {}) {
    const e = this.G.player.eye, dx = x - e[0], dz = z - e[2], d = Math.hypot(dx, dz, y ? y - e[1] : 0); if (d > R * 4) return 0;
    const a = g / (1 + (d / (R * .5)) ** 2) * (1 - smooth(R * 2, R * 4, d)); this.play(k, { g: a, rate, pan: this.pan(dx, dz, d), wet, at: delay ? d / 340 : 0, i, to }); return a;
  }
  pan(dx, dz, d) { const y = this.G.view.yaw; return clamp((dx * -Math.cos(y) + dz * Math.sin(y)) / Math.max(4, d) * .7, -.7, .7); }
  // a sound that goes on: loudness, pitch and side follow slowly what happens
  hum(id, k, g, rate = 1, pan = 0, to = this.air) {
    if (!this.on) return; let l = this.loops[id]; const c = this.ctx;
    if (!l) { if (g < .003) return; const s = c.createBufferSource(), v = c.createGain(), p = c.createStereoPanner?.(); s.buffer = this.b[k][0]; s.loop = true; v.gain.value = 0; s.connect(v); if (p) { v.connect(p); p.connect(to); } else v.connect(to); s.start(0, Math.random() * s.buffer.duration); l = this.loops[id] = { s, v, p }; }
    const t = c.currentTime; l.v.gain.setTargetAtTime(g < .003 ? 0 : g, t, .4); l.s.playbackRate.setTargetAtTime(clamp(rate, .3, 2), t, .3); l.p?.pan.setTargetAtTime(pan, t, .3);
    if (g < .003) { if ((l.idle = (l.idle ?? 0) + 1) > 240) { try { l.s.stop(); } catch { } delete this.loops[id]; } } else l.idle = 0;
  }
  // ------------------------------------------------------------ things that happen
  ground(x, z, y, inside) {
    if (P.LAND) { const T = this.G.trip, s = T?.q.step ?? 'grass'; return y > P.LAND.h(x, z) + .25 && T?.q.deck !== null ? T?.q.deck ?? 'wood' : typeof s === 'function' ? s(x, z, y, T) : s; }
    if (inside) return 'wood'; if (z > 173 && z < 181 && x > 30 && x < 52) return 'wood'; if (P.onPavement(x, z) || Math.abs(x) < 6 || y > 1 && z < 101) return 'stone';
    if (hypot(x - 205, z + 195) < 58) return hypot(x - 208, z + 198) < 14 || Math.abs((x - 154.8) + (z + 144.8)) < 3 ? 'stone' : 'grass';
    if (x > 52 && x < 144 && z > -112 && z < -54 || hypot(x + 113, z + 95) < 15) return 'gravel'; if (z > 120 && z < 248 || x < -122 && x > -174 && z > 62.6 && z < 89 || z > 281 || z < -178) return 'grass'; return 'stone';
  }
  ev(k, o = {}) {
    if (!this.on) return;
    switch (k) {
      case 'step': { let g = this.ground(o.x, o.z, o.y, o.in); if (g !== 'wood' && (this.G.season ?? 1) === 3 && this.b.snow) g = 'snow'; else if (g === 'grass' && this.b.grassy) g = 'grassy'; return this.play(g, { g: (.045 + .05 * smooth(1.5, 6, o.v)) * (g === 'stone' ? 1 : .85) * r.range(.75, 1), rate: r.range(.9, 1.08), pan: r.range(-.08, .08) }); }
      case 'jump': return this.play('grass', { g: .04 });
      case 'open': return this.play('cloth', { g: .052, rate: r.range(.86, .98) });
      case 'grab': return this.play('grassy', { g: .07, rate: .8 });
      case 'light': return this.play('gong', { g: .042, rate: 2 * [1, 1.125, 1.25, 1.5, 1.667][(this.lp = (this.lp ?? 0) + 1) % 5], wet: .6 });
      case 'bellnote': return this.play('gong', { g: .06, rate: 1.6 * (o.rate ?? 1), wet: .5 });
      case 'gong': this.duck(9); return this.play('gong', { g: .15, wet: .5 });
      case 'splash': return this.play('splash', { g: .16, wet: .1 });
      case 'drum': return this.play('boom', { g: .22, rate: 1.7, wet: .3 });
      case 'crack': return this.play('batball', { g: .14, wet: .2 });
      case 'land': return this.play('thud', { g: clamp(o.v * .02, .04, .14) });
      case 'bump': return this.play('thud', { g: clamp(o.v * .03, .06, .22) });
      case 'meow': return this.play('meow', { g: .10, rate: r.range(.95, 1.1), wet: .1 });
      case 'pant': return this.play('bark', { g: .06, rate: 1.1 });
      case 'door': return this.play('slide', { g: .09 });
      case 'vend': return this.play('can', { g: .13 });
      case 'bell': return this.play('bikebell', { g: .08, wet: .2 });
      case 'honk': return this.play('toot', { g: .10, wet: .1 });
      case 'suzu': return this.play('suzu', { g: .16, wet: .4 });
      case 'clap': return this.play('clap', { g: .14, wet: .35 });
      case 'creak': case 'tick': case 'blip': return;                                       // small noises that would only repeat
      default: return this.play(k, { g: (o.g ?? .5) * .3, rate: o.rate ?? 1 });
    }
  }
  life() {
    const L = this.G.life, T = L.traffic, R = L.trains, Th = L.things, me = this.G.player.ride?.V;
    for (const { k, v, open } of T.events) if (k === 'door') { this.at('hush', v.x, v.z, { g: .09, R: 10 }); if (open && v !== me) this.at('dingdong', v.x, v.z, { g: .05, R: 9 }); } else if (k === 'next' && v === me) this.play('dingdong', { g: .07, wet: .15 });
    for (const e of R.events) {
      const c = e.T?.cars[1]; if (e.k === 'open' || e.k === 'close') this.at('slide', c.x, c.z, { g: .10, R: 14 }); else if (e.k === 'soon' && e.T === me) this.play('dingdong', { g: .07, rate: 1.12, wet: .15 });
      else if (e.k === 'chime') { const s = P.STATIONS[e.st]; if (this.at('melody', s.x, s.z, { g: .12, R: 22, wet: .3 }) > .012) this.duck(6); }
    }
    for (const e of Th.events) if (e.k === 'bark') this.at('bark', e.x, e.z, { g: .07, R: 14, wet: .2 }); else if (e.k === 'flap') this.at('flap', e.x, e.z, { g: .07, R: 9 }); else if (e.k === 'oar') this.at('oar', e.x, e.z, { g: .09, R: 12 }); else if (e.k === 'boom') this.at('boom', e.x, e.z, { g: e.big ? .26 : .18, R: 210, y: e.y, delay: true, wet: .3, rate: r.range(.85, 1.1) });
    for (const e of L.people.events ?? []) if (e.k === 'batball') this.at('batball', e.x, e.z, { g: .06, R: 18, rate: r.range(.94, 1.06), wet: .2 });
    this.forget();
  }
  forget() { const L = this.G.life; L.traffic.events.length = L.trains.events.length = L.things.events.length = 0; if (L.people.events) L.people.events.length = 0; }
  every(id, a, b, f) { const t = this.t; if (this.next[id] === undefined) this.next[id] = t + r.range(a * .4, b); if (t >= this.next[id]) { this.next[id] = t + r.range(a, b); f(); } }
  update(dt) {
    if (!this.on) return this.forget(); this.t += dt; this.life(); const G = this.G, L = G.life, p = G.player, [x, y, z] = p.eye, h = G.E.hour, me = p.ride?.V, car = p.veh?.k === 'car', ins = !!me || car, day = h > 5.4 && h < 18.4, m = ins ? .35 : 1;
    if (this.ducked && this.t > this.duckT) { this.ducked = false; this.levels(); } if (this.wasIn !== ins) { this.wasIn = ins; this.air.frequency.setTargetAtTime(ins ? 700 : 9000, this.ctx.currentTime, .4); }
    if (G.trip) return this.away(h);
    const box = (a, b, c, d) => hypot(Math.max(a - x, 0, x - c), Math.max(b - z, 0, z - d)), near = (d, R) => 1 / (1 + (d / R) ** 2) * (1 - smooth(R * 3, R * 5, d));
    // the air: it comes and goes, and between the gusts there is nothing
    const t = this.t, gust = clamp(.45 + .34 * S(t * .19) + .24 * S(t * .071 + 1.3) + .12 * S(t * .43 + 4)), open = .5 + .5 * smooth(118, 140, z) + .4 * smooth(4, 18, y), green = Math.max(near(hypot(x - 205, z + 195), 34), near(box(-174, 63, -112, 89), 9));
    { const k = p.glide ? smooth(4, 15, hypot(p.vx, p.vz)) : p.mode === 'koi' ? .3 + .5 * smooth(9, 28, p.v) : p.air ? .7 * smooth(6, 16, -p.vy) : 0; this.hum('glide', 'glide', this.G.state === 'play' ? .058 * k : 0, .82 + .34 * k); }
    this.hum('wind', 'wind', (.010 + .030 * gust * open + (p.veh && !car ? .03 * clamp(Math.abs(p.v) / 9) : 0)) * m); this.hum('leaves', 'leaves', .022 * gust * gust * green * m, 1, .2); this.hum('river', 'river', .075 * near(box(-310, 181, 250, 207), 11) * m);
    // one bird now and then, a dove in the morning, an owl at night
    if (day && !ins) {
      const some = (k, g) => this.play(k, { g: g * r.range(.6, 1.1), pan: r.range(-.7, .7), rate: r.range(.96, 1.03), wet: .7, to: this.air });
      if ((G.season ?? 1) !== 3) { this.every('black', 11, 30, () => some('black', .045)); this.every('robin', 26, 70, () => some(r() < .5 ? 'robin' : 'cap', .03)); } else this.every('robin', 40, 100, () => some('robin', .028));
    } else if (!ins && (h > 19.2 || h < 4.6)) { this.every('owl', 45, 120, () => this.play('owl', { g: .05, pan: r.range(-.6, .6), wet: .9, to: this.air })); if ((G.season ?? 1) < 2) this.every('nightin', 60, 150, () => this.play('nightin', { g: .02, pan: r.range(-.6, .6), wet: .9, to: this.air })); }
    // wheels: a soft rush when something passes close by, nothing from further away
    const seen = new Set(), pass = L.traffic.list.map(v => [hypot(v.x - x, v.z - z), v]).filter(q => q[0] < 24 && q[1] !== me).sort((a, b) => a[0] - b[0]).slice(0, 2);
    for (const [d, v] of pass) { seen.add('v' + v.id); this.hum('v' + v.id, 'roll', .11 * near(d, 4.6) * smooth(.5, 8, v.v) * m, (v.bus || v.type === 'truck' ? .8 : 1.05) + v.v * .02, this.pan(v.x - x, v.z - z, d)); } for (const id in this.loops) if (id[0] === 'v' && !seen.has(id)) this.hum(id, 'roll', 0);
    const own = car ? .010 + .030 * clamp(Math.abs(p.veh.v) / 13) : p.veh?.k === 'bike' ? .018 * clamp(p.v / 6) : me?.kind === 'bus' || me?.bus ? .012 + .026 * clamp(me.v / 9) : 0; this.hum('mine', 'roll', own, .85 + .3 * clamp(Math.abs(p.veh?.v ?? me?.v ?? 0) / 13), 0, this.sfx);
    for (const T of L.trains.list) {
      let b = 1e9, c = null; for (const q of T.cars) { const d = hypot(q.x - x, q.z - z); if (d < b) { b = d; c = q; } } const mine = me === T, g = mine ? .32 : near(Math.max(0, b - 4), 11) * m, side = mine ? 0 : this.pan(c.x - x, c.z - z, b), to = mine ? this.sfx : this.air;
      this.hum('r' + T.i, 'roll', .15 * g * smooth(.3, 11, T.v), .72 + T.v * .02, side, to); T.jt = (T.jt ?? 0) + T.v * dt; if (T.jt > 25) { T.jt = 0; this.play('clack', { g: .11 * g * smooth(2, 10, T.v), pan: side, rate: r.range(.95, 1.02), to }); }
    }
    // the level crossing and the green man speak softly, and only to those who stand there
    P.CROSSINGS.forEach((c, i) => { if (!L.trains.closed[i]) return; const n = Math.floor(L.trains.t * 1.25); if (n !== this['kan' + i]) { this['kan' + i] = n; const d = hypot(-235 - x, c.z - z); this.play('kan', { g: .055 * near(d, 10) * m, pan: this.pan(-235 - x, c.z - z, d), i: n % 2, to: this.air }); } });
    { let b = null, bd = 17; for (const n of P.SIGNALS) { const [a, c] = P.NODES[n], d = hypot(a - x, c - z); if (d < bd) { bd = d; b = n; } } if (b && L.traffic.phase(b).walk === 'w') { const k = Math.floor(L.traffic.t / 2.6); if (k !== this.pip) { this.pip = k; const [a, c] = P.NODES[b]; this.play('walk', { g: .035 * near(bd, 8) * m, i: k % 2, pan: this.pan(a - x, c - z, bd), to: this.air }); } } }
    // somebody knocks on wood at the building site; wind chimes ring in their lane
    if (h > 8 && h < 17) { const d = hypot(x - 88, z - 14); if (d < 45) this.every('knock', 7, 20, () => { for (let i = 0; i < 2; i++) this.play('knock', { g: .035 * near(d, 13) * m, pan: this.pan(88 - x, 14 - z, d), at: i * .5, wet: .2, to: this.air }); }); }
    { const d = hypot(x + 63.7, Math.max(0, Math.abs(z + 63.4) - 16)); if (d < 26) this.every('furin', 4, 13, () => this.play('furin', { g: .05 * near(d, 8) * m * (.5 + .5 * gust), pan: this.pan(-63.7 - x, 0, Math.max(3, d)), wet: .4, to: this.air })); }
    // the hour: the school bell, and the evening tune
    const was = this.hr ?? h; this.hr = h; if (h !== was && Math.abs(h - was) < .3) for (const [T0, k, g, R] of [[8.5, 'chime', .07, 70], [12.25, 'chime', .07, 70], [15.5, 'chime', .07, 70], [17, 'dusk', .06, 0]]) if (was < T0 && h >= T0) { const d = hypot(98 - x, -110 - z), a = g * (R ? near(d, R) : 1); if (a > .008) { this.play(k, { g: a, wet: .5, pan: this.pan(98 - x, -110 - z, d) * .4, to: this.air }); this.duck(k === 'dusk' ? 17 : 10); } }
    this.music(h);
  }
  // in a far-away place: soft air, its own water and leaves, a bird now and then
  away(h) {
    const G = this.G, p = G.player, A = G.trip.q.air2 ?? {}, t = this.t, gust = clamp(.45 + .34 * S(t * .19) + .24 * S(t * .071 + 1.3) + .12 * S(t * .43 + 4)), v = p.mode === 'trip' ? p.ctl?.wind?.(p) ?? 0 : p.glide ? smooth(4, 15, hypot(p.vx, p.vz)) : p.air ? .7 * smooth(6, 16, -p.vy) : 0, val = k => typeof A[k] === 'function' ? A[k](p, G.trip) : A[k] ?? 0;
    for (const id in this.loops) if (!['glide', 'wind', 'leaves', 'river'].includes(id)) this.hum(id, 'roll', 0); this.hum('glide', 'glide', G.state === 'play' && !A.still ? .058 * v : 0, .82 + .34 * v); this.hum('wind', 'wind', (A.wind ?? 1) * (.010 + .028 * gust)); this.hum('leaves', 'leaves', .022 * gust * gust * val('leaves'), 1, .2); this.hum('river', 'river', .07 * val('water'));
    const some = (k, g) => this.play(k, { g: g * r.range(.6, 1.1), pan: r.range(-.7, .7), rate: r.range(.96, 1.03), wet: .7, to: this.air }), B = A.birds ?? []; if (B.length) this.every('far', A.every ?? 14, (A.every ?? 14) * 2.6, () => { const k = B[Math.floor(r() * B.length)]; some(k, k === 'owl' ? .05 : k === 'nightin' ? .02 : .038); }); this.music(h);
  }
  // Slow piano and strings. One piece at a time; when it has faded out the town has a while to itself.
  music(h) {
    const M = this.mu ??= { now: null, t: this.t + 1.2, last: '' }, c = this.ctx, want = this.piece(h);
    if (this.vol.music < .01) { if (M.now) { this.fade(M.now, .4); M.now = null; M.t = this.t; } return; }
    if (M.now && M.now.k !== want && (this.t > (M.keep ?? 0) || want === 'flight' || M.now.k === 'flight')) { this.fade(M.now, want === 'flight' ? 2.2 : 5); M.now = null; M.t = this.t + (want === 'flight' ? .4 : 3.5); }
    if (!M.now && this.t >= M.t && this.tapes[want]) {
      const el = document.createElement('audio'); el.src = this.tapes[want]; el.preload = 'auto'; const s = c.createMediaElementSource(el), g = c.createGain(); g.gain.value = 0; s.connect(g).connect(this.mus); g.gain.setTargetAtTime(want === 'flight' ? .95 : .62, c.currentTime + .05, want === 'flight' ? .8 : 2.2);
      const now = M.now = { k: want, el, g }; el.onended = () => { g.disconnect(); if (M.now === now) { M.now = null; M.t = this.t + r.range(9, 18); } }; const p = el.play(); p?.catch?.(() => { if (M.now === now) { M.now = null; M.t = this.t + 2; } });
    }
  }
  fade(n, sec) { const c = this.ctx; n.g.gain.cancelScheduledValues(c.currentTime); n.g.gain.setTargetAtTime(0, c.currentTime, sec / 3); setTimeout(() => { n.el.pause(); n.g.disconnect(); n.el.removeAttribute('src'); n.el.load(); }, sec * 1000 + 600); }
  piece(h) { if (this.song) return this.song; if (h > 19.4 || h < 4.6) return 'night'; return ['spring', 'summer', 'autumn', 'winter'][this.G.season ?? 1]; }
}
