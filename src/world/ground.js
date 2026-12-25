// Floors and walls: where feet stand and what bodies bump into.
import * as P from './plan.js';
import { roadH } from '../life/traffic.js';
import { lerp } from '../core/util.js';
const C = 5, key = (i, j) => i * 4096 + j, ci = x => Math.floor((x + 700) / C);
const roofAt = (s, x, z) => { const dx = x - s.x, dz = z - s.z, lx = Math.abs(dx * s.c - dz * s.s), lz = Math.abs(dx * s.s + dz * s.c); return lx > s.hx || lz > s.hz ? -99 : Math.min(s.top, s.ye + (s.hz - lz) * s.kz, s.kx > 90 ? 99 : s.ye + (s.hx - lx) * s.kx); };
export class Ground {
  constructor(meta) { this.g = new Map(); this.d = new Map(); this.r = new Map(); this.all = meta.solids; const R = meta.roofs ?? []; for (const s of R) this.add(this.r, s); for (const s of meta.solids) { for (const q of this.r.get(key(ci(s.x), ci(s.z))) ?? []) { if (q.soft) continue; const dx = s.x - q.x, dz = s.z - q.z, lx = dx * q.c - dz * q.s, lz = dx * q.s + dz * q.c; if (Math.abs(lx) < q.hx && Math.abs(lz) < q.hz && s.y1 > q.ye - .1 && s.y1 <= q.top + 1.3 && s.y0 < q.ye - 1) s.y1 = q.ye - .02; } } for (const s of meta.solids) this.add(this.g, s); for (const s of meta.decks) this.add(this.d, s); }
  add(M, s) { const r = Math.abs(s.hx * s.c) + Math.abs(s.hz * s.s), q = Math.abs(s.hx * s.s) + Math.abs(s.hz * s.c); for (let i = ci(s.x - r - .5); i <= ci(s.x + r + .5); i++) for (let j = ci(s.z - q - .5); j <= ci(s.z + q + .5); j++) { const k = key(i, j); let a = M.get(k); if (!a) M.set(k, a = []); a.push(s); } }
  // height of the floor under (x,z) for somebody whose feet are at y
  floor(x, z, feet = 0, step = .46) {
    let y = P.surfaceY(x, z, feet); { const h = P.LAND ? 0 : roadH(x, z); if (h > .001 && h > y && h < .3) y = h; } const k = key(ci(x), ci(z)), D = this.d.get(k), S = this.g.get(k);
    if (D) for (const s of D) { const dx = x - s.x, dz = z - s.z, lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c; if (Math.abs(lx) > s.hx || Math.abs(lz) > s.hz) continue; const h = lerp(s.y0, s.y1, (lz + s.hz) / (2 * s.hz)); if (h > y && h < feet + .7) y = h; }
    const Q = this.r.get(k); if (Q) for (const s of Q) { const h = roofAt(s, x, z); if (h > y && h < feet + .75) y = h; }
    if (S) for (const s of S) { if (s.y1 <= y || s.y1 > feet + step) continue; const dx = x - s.x, dz = z - s.z, lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c; if (Math.abs(lx) < s.hx && Math.abs(lz) < s.hz) y = s.y1; } return y;
  }
  // push a round body out of everything it overlaps; o = [x, z]
  push(o, r, feet, head = 1.5, step = .46) {
    for (let pass = 0; pass < 3; pass++) { let hit = false; const i0 = ci(o[0] - r), i1 = ci(o[0] + r), j0 = ci(o[1] - r), j1 = ci(o[1] + r); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const S = this.g.get(key(i, j)); if (!S) continue; for (const s of S) { if (s.y1 <= feet + step || s.y0 >= feet + head) continue; const dx = o[0] - s.x, dz = o[1] - s.z, lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c, qx = Math.max(-s.hx, Math.min(s.hx, lx)), qz = Math.max(-s.hz, Math.min(s.hz, lz)); let ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez); if (d >= r) continue; let nx, nz; if (d < 1e-5) { const a = s.hx - Math.abs(lx), b = s.hz - Math.abs(lz); if (a < b) { nx = Math.sign(lx) || 1; nz = 0; d = -a; } else { nx = 0; nz = Math.sign(lz) || 1; d = -b; } } else { nx = ex / d; nz = ez / d; } const m = r - d; o[0] += (nx * s.c + nz * s.s) * m; o[1] += (-nx * s.s + nz * s.c) * m; hit = true; } } if (!hit) break; } return o;
  }
  // the eaves: roofs are solid from the side and from below. Returns the way out for a body in the air, [nx, nz, depth, eaves height], or null
  eaves(x, z, feet, head = 1.55) {
    const Q = this.r.get(key(ci(x), ci(z))); if (Q) for (const s of Q) { if (feet + head < s.ye - .2) continue; const h = roofAt(s, x, z); if (h < feet + .75) continue; const dx = x - s.x, dz = z - s.z, lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c, a = s.hx - Math.abs(lx), b = s.hz - Math.abs(lz), nx = a < b ? Math.sign(lx) || 1 : 0, nz = a < b ? 0 : Math.sign(lz) || 1; return [nx * s.c + nz * s.s, -nx * s.s + nz * s.c, Math.min(a, b), s.ye]; } return null;
  }
  // is a straight line at height y free? used by the third-person camera
  ray(x0, y0, z0, x1, y1, z1, r = .12) { const L = Math.hypot(x1 - x0, y1 - y0, z1 - z0), n = Math.max(2, Math.ceil(L / .22)); let from = null; { const Q = this.r.get(key(ci(x0), ci(z0))); if (Q) for (const s of Q) if (!s.soft && y0 < roofAt(s, x0, z0) + r && y0 > s.ye - .25) from = s; } for (let k = 1; k <= n; k++) { const t = k / n, x = lerp(x0, x1, t), y = lerp(y0, y1, t), z = lerp(z0, z1, t), S = this.g.get(key(ci(x), ci(z))); if (P.LAND && y < P.LAND.h(x, z) + r) return Math.max(0, (k - 1) / n); if (S) for (const s of S) { if (y > s.y1 + r || y < s.y0 - r) continue; const dx = x - s.x, dz = z - s.z, lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c; if (Math.abs(lx) < s.hx + r && Math.abs(lz) < s.hz + r) return Math.max(0, (k - 1) / n); } const Q = this.r.get(key(ci(x), ci(z))); if (Q) for (const s of Q) { if (s.soft) continue; const h = roofAt(s, x, z); if (y < h + r && y > s.ye - .25) { if (s !== from) return Math.max(0, (k - 1) / n); } else if (s === from) from = null; } if (y < P.surfaceY(x, z, y) + .15) return Math.max(0, (k - 1) / n); } return 1; }
}
