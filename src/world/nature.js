// Trees, hedges, flowers. Crowns are puffs of leaf cards lit as if each puff were a ball.
import { paint, tint, fine } from './build.js';
import { T } from '../paint/layers.js';
import { hex, mixc, mulc, jitter, lerp, TAU, clamp } from '../core/util.js';

export const GREENS = ['#63b341', '#74bd48', '#4fa04a', '#8cc24a', '#46955a', '#5aa63c'].map(hex);
const BARK = paint('flat', '#8d6a55', 1.2, { ab: .8 });

// one ball of leaves. o.t layer, o.v cells to use, o.dens density
export function puff(b, x, y, z, R, col, r, { cx = x, cy = y, cz = z, H = R * 2, sq = 1, t = T.leafA, v = [0, 1, 2, 3], dens = 1, mode = 0, size = .56, sway = 1 } = {}) {
  const n = Math.round((9 + R * R * 7) * dens), g = Math.PI * (3 - Math.sqrt(5)), o = r() * TAU;
  for (let i = 0; i < n; i++) {
    const yy = 1 - (i + .5) / n * 1.86, q = Math.sqrt(Math.max(0, 1 - yy * yy)), a = i * g + o, k = r.range(.62, .84), dx = Math.cos(a) * q, dz = Math.sin(a) * q;
    const px = x + dx * R * k, py = y + yy * R * k * sq, pz = z + dz * R * k; const nx = dx * .62 + (px - cx) / H * .75, ny = yy * .62 + (py - cy) / H * .75 + .16, nz = dz * .62 + (pz - cz) / H * .75;
    b.card(px, py, pz, R * size * r.range(.84, 1.16), nx, ny, nz, jitter(col, r, .055), { t, tone: r.pick(v), k: clamp(.62 + .36 * (py - cy) / H + yy * .14), rot: r.range(-.5, .5) + (r.chance(.5) ? Math.PI : 0) * 0, mode, sway });
  }
}
export function tree(b, x, z, r, { kind = 'broad', s = 1, col = null, y = 0, solid = true } = {}) {
  const c = col ? hex(col) : jitter(r.pick(GREENS), r, .05);
  const h = Math.abs(Math.floor(x * 7.3) * 31 + Math.floor(z * 5.1) * 17); b.th = kind === 'sakura' ? 24 + h % 8 : kind === 'gingko' ? 20 + h % 4 : kind === 'maple' ? 16 + h % 4 : h % 16;
  b.at(x, y, z, r() * TAU, () => {
    b.obj();
    if (kind === 'broad' || kind === 'sakura' || kind === 'maple' || kind === 'gingko') {
      const H = (kind === 'gingko' ? 9 : kind === 'maple' ? 5 : 7.2) * s, tr = (kind === 'maple' ? .13 : .22) * s, cw = (kind === 'gingko' ? 1.5 : kind === 'maple' ? 1.9 : 2.7) * s, y0 = H * .38, bark = kind === 'sakura' ? tint(BARK, '#5f4745') : BARK;
      const bend = r.range(-.25, .25) * s; b.tube([0, -.1, 0], [bend * .4, H * .3, 0], tr * 1.35, tr, 7, bark); b.tube([bend * .4, H * .3, 0], [bend, H * .62, 0], tr, tr * .55, 6, bark);
      const n = kind === 'maple' ? 6 : 8, ps = [[0, H * .80, 0, cw * .62]]; for (let i = 0; i < n; i++) { const a = i / n * TAU + r.range(-.3, .3), up = i % 2, q = cw * (up ? .52 : .72) * r.range(.85, 1.1); ps.push([Math.cos(a) * q + bend, H * (up ? .74 : .55) + r.range(-.04, .05) * H, Math.sin(a) * q, cw * r.range(.42, .56)]); }
      for (let i = 1; i < 5; i++) { const p = ps[i * 2 - 1] ?? ps[i]; b.tube([bend * .5, H * .34, 0], [p[0] * .72, p[1] - p[3] * .3, p[2] * .72], tr * .5, tr * .18, 5, bark); }
      for (const p of ps) puff(b, p[0], p[1], p[2], p[3], c, r, { cx: bend, cy: H * .62, cz: 0, H: cw * 1.15, ...(kind === 'sakura' ? { t: T.leafA, v: [1, 3] } : kind === 'maple' ? { v: [0, 3], size: .5 } : {}) });
      if (solid) b.solid(-tr * 1.2, -tr * 1.2, tr * 1.2, tr * 1.2, 0, H * .4);
    } else if (kind === 'pine') {                                     // clipped garden pine: bent trunk, flat pads
      const H = 4.4 * s, m = tint(BARK, '#6e5145'); let px = 0, pz = 0, py = -.1; const pts = [[0, -.1, 0]]; for (let i = 1; i <= 4; i++) { px += r.range(-.42, .42) * s; pz += r.range(-.3, .3) * s; py = i / 4 * H * .92; b.tube(pts[i - 1], [px, py, pz], .15 * s * (1.25 - i * .22), .15 * s * (1.03 - i * .2), 6, m); pts.push([px, py, pz]); }
      const pads = [[pts[4][0], H, pts[4][2], .95 * s]]; for (let i = 0; i < 5; i++) { const a = i * 2.3 + r.range(-.3, .3), k = 1 + i * .55, P = pts[Math.min(4, 1 + (i >> 1))], q = r.range(.85, 1.35) * s; pads.push([P[0] + Math.cos(a) * q, H * (.34 + i * .115), P[2] + Math.sin(a) * q, r.range(.62, .92) * s]); b.tube(P, [P[0] + Math.cos(a) * q * .8, H * (.32 + i * .115), P[2] + Math.sin(a) * q * .8], .06 * s, .03 * s, 5, m); }
      const gc = col ? hex(col) : jitter(hex('#4c9a55'), r, .05); for (const p of pads) puff(b, p[0], p[1], p[2], p[3], gc, r, { sq: .46, H: p[3] * 1.3, t: T.leafB, v: [0, 3], dens: 1.5, size: .52, sway: .35 }); if (solid) b.solid(-.2, -.2, .2, .2, 0, 2);
    } else if (kind === 'cedar') {
      const H = 11 * s; b.tube([0, -.1, 0], [0, H * .9, 0], .24 * s, .05 * s, 6, tint(BARK, '#6b4c40')); const gc = col ? hex(col) : jitter(hex('#3f8656'), r, .05); for (let i = 0; i < 9; i++) { const t = i / 8, R = lerp(1.75, .42, t) * s; puff(b, r.range(-.15, .15), H * (.24 + t * .74), r.range(-.15, .15), R, gc, r, { cx: 0, cy: H * .5, cz: 0, H: H * .6, sq: .8, t: T.leafB, v: [0, 2], dens: .9, size: .62, sway: .5 }); } if (solid) b.solid(-.3, -.3, .3, .3, 0, 5);
    } else if (kind === 'cypress') {
      const H = 3.4 * s, gc = col ? hex(col) : jitter(hex('#4c9a4e'), r, .05); for (let i = 0; i < 5; i++) puff(b, 0, H * (.16 + i * .185), 0, lerp(.55, .26, i / 4) * s, gc, r, { cy: H * .5, H: H * .6, t: T.leafB, v: [0, 3], size: .7, dens: 1.2, sway: .5 });
    } else if (kind === 'bamboo') {
      for (let i = 0; i < 7; i++) { const a = r() * TAU, q = r.range(.1, 1.1) * s, H = r.range(5, 8) * s, dx = r.range(-.7, .7); b.tube([Math.cos(a) * q, 0, Math.sin(a) * q], [Math.cos(a) * q + dx, H, Math.sin(a) * q], .055 * s, .03 * s, 5, paint('flat', '#9cc25c', 1)); for (let k = 0; k < 4; k++) puff(b, Math.cos(a) * q + dx * (.6 + k * .12), H * (.55 + k * .15), Math.sin(a) * q, .62 * s, hex('#8cc454'), r, { t: T.leafB, v: [2], H: 3, dens: .6, size: .85 }); }
    }
  }); b.th = 0; return b;
}
export function bush(b, x, z, R, r, col = null, y = 0, o = {}) { const c = col ? hex(col) : jitter(r.pick(GREENS), r, .06); puff(b, x, y + R * .62, z, R, c, r, { sq: .82, H: R * 1.5, sway: .4, dens: 1.15, ...o }); return b; }
// box hedge from (x0,z0) to (x1,z1)
export function hedge(b, x0, z0, x1, z1, h, r, { w = .55, col = '#5ca244', y = 0, solid = true } = {}) {
  const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(-(z1 - z0), x1 - x0), c = hex(col); b.at((x0 + x1) / 2, y, (z0 + z1) / 2, a, () => {
    b.obj(); b.box(-L / 2, 0, -w / 2, L / 2, h - .06, w / 2, paint('hedge', mulc(c, 1.35), 1.5, { ab: .6 })); const n = Math.ceil(L * 2.6);
    for (let i = 0; i < n; i++) { const x = -L / 2 + (i + r.range(.1, .9)) / n * L; b.card(x, h - .08, r.range(-.5, .5) * w, .30, r.range(-.3, .3), 1, r.range(-.4, .4), jitter(c, r, .06), { tone: r.int(0, 3) + 4, k: .95, sway: .25, rot: r() * 6 }); for (const s of [-1, 1]) if (r.chance(.75)) b.card(x + r.range(-.2, .2), r.range(.15, h - .15), s * (w / 2), .27, 0, .25, s, jitter(c, r, .06), { tone: r.int(0, 3) + 4, k: .7, sway: .2, rot: r() * 6 }); }
    if (solid) b.solid(-L / 2, -w / 2, L / 2, w / 2, 0, h);
  }); return b;
}
export function tuft(b, x, z, s, r, col = '#86b84a', y = 0, v = [0, 1]) { b.card(x, y, z, s, 0, 1, .2, jitter(hex(col), r, .08), { t: T.tuft, tone: r.pick(v) + 4, k: .85, mode: 1, sway: .5 }); return b; }
export function flower(b, x, z, s, v, y = 0, c = [1, 1, 1], sway = .4) { b.card(x, y, z, s, 0, .6, .4, c, { t: T.flower, tone: v, mode: 3, sway }); return b; }
export const weeds = fine((b, x0, z0, x1, z1, n, r, y = 0, s = [.14, .32]) => { for (let i = 0; i < n; i++) { const t = r(); tuft(b, lerp(x0, x1, t) + r.range(-.12, .12), lerp(z0, z1, t) + r.range(-.12, .12), r.range(s[0], s[1]), r, r.pick(['#8fbf4e', '#a9c654', '#74a84a']), y); } return b; });
export const planter = fine((b, x, z, r, y = 0, s = 1) => { b.obj(); b.cyl(x, y, z, .15 * s, .2 * s, .3 * s, 8, paint('flat', r.pick(['#c4694a', '#e8e2d6', '#5d86a8', '#b8553f']), 1, { ab: .75 }), false); b.disc(x, y + .27 * s, z, .18 * s, 8, paint('soil', '#8a6a55', 1)); if (r.chance(.55)) bush(b, x, z, .24 * s, r, null, y + .26 * s, { sway: .3 }); else flower(b, x, z, .30 * s, 3, y + .24 * s); return b; });
