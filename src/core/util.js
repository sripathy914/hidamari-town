// Small maths, colour and random helpers shared by every module.
export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const wrapAngle = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
export const dampAngle = (a, b, k, dt) => a + wrapAngle(b - a) * (1 - Math.exp(-k * dt));
export const dist2 = (ax, az, bx, bz) => { const x = ax - bx, z = az - bz; return x * x + z * z; };
export const hypot = (x, z) => Math.sqrt(x * x + z * z);

// Seeded random numbers, so the town is the same every time.
export function rng(seed) {
  let s = (seed >>> 0) || 1;
  const f = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.range = (a, b) => a + (b - a) * f();
  f.int = (a, b) => Math.floor(a + (b - a + 1) * f());
  f.pick = arr => arr[Math.floor(f() * arr.length) % arr.length];
  f.chance = p => f() < p;
  f.sign = () => f() < .5 ? -1 : 1;
  return f;
}
export const hash2 = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// Colours are plain [r,g,b] in display space (0..1): this is a painting, not a photo.
export const hex = h => { if (Array.isArray(h)) return h; if (typeof h === 'string') h = parseInt(h.slice(1), 16); return [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255]; };
export const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const mulc = (a, k) => Array.isArray(k) ? [a[0] * k[0], a[1] * k[1], a[2] * k[2]] : [a[0] * k, a[1] * k, a[2] * k];
export const css = (c, a = 1) => `rgba(${Math.round(clamp(c[0]) * 255)},${Math.round(clamp(c[1]) * 255)},${Math.round(clamp(c[2]) * 255)},${a})`;
export const jitter = (c, r, k = .05) => { const d = 1 + (r() - .5) * 2 * k; return [clamp(c[0] * d + (r() - .5) * k * .5), clamp(c[1] * d + (r() - .5) * k * .5), clamp(c[2] * d + (r() - .5) * k * .5)]; };

// Tileable value noise on the CPU (for textures and terrain).
export function noise2(x, y, period = 0, seed = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const w = v => period ? ((v % period) + period) % period : v;
  const a = hash2(w(xi) + seed * 57, w(yi)), b = hash2(w(xi + 1) + seed * 57, w(yi));
  const c = hash2(w(xi) + seed * 57, w(yi + 1)), d = hash2(w(xi + 1) + seed * 57, w(yi + 1));
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}
export function fbm2(x, y, oct = 4, period = 0, seed = 0) {
  let s = 0, a = .5, n = 0;
  for (let i = 0; i < oct; i++) { s += a * noise2(x, y, period, seed + i); n += a; a *= .5; x *= 2; y *= 2; period *= 2; }
  return s / n;
}
