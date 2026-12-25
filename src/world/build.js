// Geometry kit: boxes, roofs, tubes, leaf cards. Everything lands in 60 m map tiles, so the whole town is a few dozen draw calls.
import * as THREE from 'three';
import { T } from '../paint/layers.js';
import { hex, clamp, TAU, lerp } from '../core/util.js';

class Buf {
  constructor(leaf) { this.leaf = leaf; this.n = 0; this.cap = 512; this.i = []; this.p = new Float32Array(this.cap * 3); this.u = new Float32Array(this.cap * (leaf ? 4 : 2)); this.nr = new Int8Array(this.cap * 4); this.c = new Uint8Array(this.cap * 4); this.f = new Uint8Array(this.cap * 4); }
  grow() { this.cap *= 2; for (const k of ['p', 'u', 'nr', 'c', 'f']) { const a = new this[k].constructor(this[k].length * 2); a.set(this[k]); this[k] = a; } }
  geo() {
    const g = new THREE.BufferGeometry(), n = this.n; g.setAttribute('position', new THREE.BufferAttribute(this.p.slice(0, n * 3), 3)); g.setAttribute(this.leaf ? 'aCard' : 'uv', new THREE.BufferAttribute(this.u.slice(0, n * (this.leaf ? 4 : 2)), this.leaf ? 4 : 2));
    g.setAttribute(this.leaf ? 'aNor' : 'normal', new THREE.BufferAttribute(this.nr.slice(0, n * 4), 4, true)); g.setAttribute('color', new THREE.BufferAttribute(this.c.slice(0, n * 4), 4, true)); g.setAttribute('aInfo', new THREE.BufferAttribute(this.f.slice(0, n * 4), 4, false));
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1)); return g;
  }
}

// a paint: texture layer, colour, metres per tile, flag, bottom shading
export const paint = (t, c = [1, 1, 1], s = 2.4, o = {}) => ({ t: typeof t === 'string' ? T[t] : t, c: hex(c), s, fl: 0, ab: 1, ...o });
// one cell of an atlas board. n = columns, m = rows
export const cell = (t, i, n = 4, m = 4, o = {}) => { const x = i % n, y = Math.floor(i / n), e = .004; return paint(t, o.c ?? [1, 1, 1], 1, { ...o, uv: [x / n + e, 1 - (y + 1) / m + e, (x + 1) / n - e, 1 - y / m - e] }); };
export const tint = (m, c) => ({ ...m, c: hex(c) });
// marks what a function draws as fine detail: only shown when you are near enough to see it
export const fine = f => function (b, ...a) { const d = b.det; b.det = !b.single; const r = f(b, ...a); b.det = d; return r; };

const TILE = 60;
export class Build {
  constructor(single = false) { this.tiles = new Map(); this.single = single; this.st = []; this.X = 0; this.Y = 0; this.Z = 0; this.co = 1; this.si = 0; this.sc = 1; this.yaw = 0; this.id = 1; this.seed = 0; this.solids = []; this.decks = []; this.roofs = []; this.key = 0; this.tri = 0; this.sway = 1; this.det = false; this.setTile(); }
  setTile() { this.key = this.single ? 0 : Math.floor((this.X + 600) / TILE) * 1000 + Math.floor((this.Z + 600) / TILE); }
  bufs(k) { if (this.det) k += 'D'; let t = this.tiles.get(this.key); if (!t) this.tiles.set(this.key, t = {}); return t[k] ??= new Buf(k.startsWith('leaf')); }
  // draw something in its own local space: x right, y up, z towards the viewer; yaw turns it
  at(x, y, z, yaw, fn, s = 1) {
    this.st.push([this.X, this.Y, this.Z, this.co, this.si, this.sc, this.yaw, this.key]);
    const k = this.sc; this.X += (x * this.co + z * this.si) * k; this.Z += (-x * this.si + z * this.co) * k; this.Y += y * k; this.yaw += yaw; this.co = Math.cos(this.yaw); this.si = Math.sin(this.yaw); this.sc = k * s;
    if (this.st.length === 1) this.setTile(); fn(this); [this.X, this.Y, this.Z, this.co, this.si, this.sc, this.yaw, this.key] = this.st.pop(); return this;
  }
  obj() { this.id = (this.id * 73 + 41) % 251 + 1; return this; }
  wx(x, z) { return this.X + (x * this.co + z * this.si) * this.sc; }
  wz(x, z) { return this.Z + (-x * this.si + z * this.co) * this.sc; }
  // four corners, counter-clockwise seen from outside. uv: [u0,v0,u1,v1] or automatic in metres
  quad(a, b, c, d, m, o) {
    const B = this.bufs(m.cut ? 'cut' : 'solid'), n0 = B.n; while (B.n + 4 > B.cap) B.grow();
    const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2], e2x = d[0] - a[0], e2y = d[1] - a[1], e2z = d[2] - a[2], e3x = c[0] - a[0], e3y = c[1] - a[1], e3z = c[2] - a[2];
    let nx = e1y * e3z - e1z * e3y + e3y * e2z - e3z * e2y, ny = e1z * e3x - e1x * e3z + e3z * e2x - e3x * e2z, nz = e1x * e3y - e1y * e3x + e3x * e2y - e3y * e2x; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const L1 = Math.hypot(e1x, e1y, e1z) || 1e-6, L2 = Math.hypot(e2x, e2y, e2z) || 1e-6, s = m.s, Nx = nx * this.co + nz * this.si, Nz = -nx * this.si + nz * this.co;
    const ux = e1x / L1, uy = e1y / L1, uz = e1z / L1, d2 = e2x * ux + e2y * uy + e2z * uz; let vx = e2x - ux * d2, vy = e2y - uy * d2, vz = e2z - uz * d2; const vl = Math.hypot(vx, vy, vz) || 1; vx /= vl; vy /= vl; vz /= vl;
    const uv = o?.uv ?? m.uv, ou = o?.u ?? 0, ov = o?.v ?? 0, ao = o?.ao, P = [a, b, c, d], lo = Math.min(a[1], b[1], c[1], d[1]), hi = Math.max(a[1], b[1], c[1], d[1]), cr = clamp(m.c[0]) * 255, cg = clamp(m.c[1]) * 255, cb = clamp(m.c[2]) * 255, sd = o?.seed ?? m.seed ?? this.seed;
    for (let i = 0; i < 4; i++) {
      const p = P[i], j = B.n++, x = p[0], y = p[1], z = p[2]; B.p[j * 3] = this.X + (x * this.co + z * this.si) * this.sc; B.p[j * 3 + 1] = this.Y + y * this.sc; B.p[j * 3 + 2] = this.Z + (-x * this.si + z * this.co) * this.sc;
      if (uv) { B.u[j * 2] = i === 0 || i === 3 ? uv[0] : uv[2]; B.u[j * 2 + 1] = i < 2 ? uv[1] : uv[3]; } else if (m.world) { B.u[j * 2] = B.p[j * 3] / s; B.u[j * 2 + 1] = -B.p[j * 3 + 2] / s; } else { const qx = x - a[0], qy = y - a[1], qz = z - a[2]; B.u[j * 2] = (qx * ux + qy * uy + qz * uz) / s + ou; B.u[j * 2 + 1] = (qx * vx + qy * vy + qz * vz) / s + ov; }
      B.nr[j * 4] = Nx * 127; B.nr[j * 4 + 1] = ny * 127; B.nr[j * 4 + 2] = Nz * 127;
      B.c[j * 4] = cr; B.c[j * 4 + 1] = cg; B.c[j * 4 + 2] = cb; B.c[j * 4 + 3] = 255 * (ao ? ao[i] : hi - lo > .02 ? lerp(m.ab, 1, (y - lo) / (hi - lo)) : 1);
      B.f[j * 4] = m.t; B.f[j * 4 + 1] = m.id ?? this.id; B.f[j * 4 + 2] = sd; B.f[j * 4 + 3] = m.fl;
    }
    B.i.push(n0, n0 + 1, n0 + 2, n0, n0 + 2, n0 + 3); this.tri += 2; return this;
  }
  tri3(a, b, c, m, o) { return this.quad(a, b, c, c, m, o); }
  // box with optional per-face paint: {t,b,n,s,e,w}; false leaves a face out. +z is "s" (front), +x is "e"
  box(x0, y0, z0, x1, y1, z1, m, f = {}) {
    const q = (k, a, b, c, d) => { const p = f[k] === undefined ? m : f[k]; if (p) this.quad(a, b, c, d, p); };
    q('s', [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); q('n', [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    q('e', [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]); q('w', [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    q('t', [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); if (f.b || (f.b === undefined && this.Y + y0 * this.sc > .06)) q('b', [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]); return this;
  }
  // centred box
  cbox(x, y, z, w, h, d, m, f) { return this.box(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, m, f); }
  floor(x0, z0, x1, z1, y, m, o) { return this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], m, o); }
  // rounded surfaces: smooth normals pushed directly
  mesh(verts, idx, m) {      // verts: [x,y,z,nx,ny,nz,u,v,ao?]
    const B = this.bufs(m.cut ? 'cut' : 'solid'), n0 = B.n; while (B.n + verts.length > B.cap) B.grow();
    for (const v of verts) {
      const j = B.n++, [x, y, z, nx, ny, nz, u, w, a = 1, cr = m.c[0], cg = m.c[1], cb = m.c[2]] = v; B.p[j * 3] = this.X + (x * this.co + z * this.si) * this.sc; B.p[j * 3 + 1] = this.Y + y * this.sc; B.p[j * 3 + 2] = this.Z + (-x * this.si + z * this.co) * this.sc; const l = Math.hypot(nx, ny, nz) || 1;
      B.nr[j * 4] = (nx * this.co + nz * this.si) / l * 127; B.nr[j * 4 + 1] = ny / l * 127; B.nr[j * 4 + 2] = (-nx * this.si + nz * this.co) / l * 127; B.u[j * 2] = u; B.u[j * 2 + 1] = w; B.c[j * 4] = clamp(cr) * 255; B.c[j * 4 + 1] = clamp(cg) * 255; B.c[j * 4 + 2] = clamp(cb) * 255; B.c[j * 4 + 3] = a * 255; B.f[j * 4] = m.t; B.f[j * 4 + 1] = m.id ?? this.id; B.f[j * 4 + 2] = this.seed; B.f[j * 4 + 3] = m.fl;
    }
    for (const i of idx) B.i.push(n0 + i); this.tri += idx.length / 3; return this;
  }
  // tube between two points
  tube(a, b, r0, r1, n, m, caps = false) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz) || 1e-6, t = [dx / L, dy / L, dz / L], up = Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
    let u = [up[1] * t[2] - up[2] * t[1], up[2] * t[0] - up[0] * t[2], up[0] * t[1] - up[1] * t[0]]; const ul = Math.hypot(...u); u = u.map(v => v / ul); const w = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
    const V = [], I = [], uv = m.uv, g = m.inv ? -1 : 1;
    for (let i = 0; i <= n; i++) { const q = i / n * TAU, c = Math.cos(q), s = Math.sin(q), nx = u[0] * c + w[0] * s, ny = u[1] * c + w[1] * s, nz = u[2] * c + w[2] * s, U = uv ? lerp(uv[0], uv[2], i / n) : i / n * TAU * r0 / m.s; V.push([a[0] + nx * r0, a[1] + ny * r0, a[2] + nz * r0, nx * g, ny * g, nz * g, U, uv ? uv[1] : 0, m.ab], [b[0] + nx * r1, b[1] + ny * r1, b[2] + nz * r1, nx * g, ny * g, nz * g, U, uv ? uv[3] : L / m.s]); if (i < n) { const k = i * 2; g > 0 ? I.push(k, k + 2, k + 3, k, k + 3, k + 1) : I.push(k, k + 3, k + 2, k, k + 1, k + 3); } }
    if (caps) for (const [p, r, sg, o] of [[a, r0, -1, 0], [b, r1, 1, 1]]) { if (r < .001) continue; const c0 = V.length; V.push([...p, t[0] * sg, t[1] * sg, t[2] * sg, uv ? (uv[0] + uv[2]) / 2 : .5, uv ? (uv[1] + uv[3]) / 2 : .5]); for (let i = 0; i <= n; i++) { const q = i / n * TAU, c = Math.cos(q), s = Math.sin(q); V.push([p[0] + (u[0] * c + w[0] * s) * r, p[1] + (u[1] * c + w[1] * s) * r, p[2] + (u[2] * c + w[2] * s) * r, t[0] * sg, t[1] * sg, t[2] * sg, uv ? lerp(uv[0], uv[2], .5 + c * .5) : .5 + c * .45, uv ? lerp(uv[1], uv[3], .5 + s * .5) : .5 + s * .45]); if (i < n) sg > 0 ? I.push(c0, c0 + 1 + i, c0 + 2 + i) : I.push(c0, c0 + 2 + i, c0 + 1 + i); } }
    return this.mesh(V, I, m);
  }
  cyl(x, y, z, r0, r1, h, n, m, top = true) { this.tube([x, y, z], [x, y + h, z], r0, r1, n, m); if (top && r1 > .001) this.disc(x, y + h, z, r1, n, m.cap ?? m); return this; }
  disc(x, y, z, r, n, m, dir = 1) { const V = [[x, y, z, 0, dir, 0, .5, .5]], I = [], uv = m.uv; for (let i = 0; i <= n; i++) { const q = i / n * TAU, c = Math.cos(q), s = Math.sin(q); V.push([x + c * r, y, z + s * r, 0, dir, 0, uv ? lerp(uv[0], uv[2], .5 + c * .5) : c * r / m.s, uv ? lerp(uv[1], uv[3], .5 - s * .5) : -s * r / m.s]); if (i < n) dir > 0 ? I.push(0, i + 2, i + 1) : I.push(0, i + 1, i + 2); } if (uv) { V[0][6] = (uv[0] + uv[2]) / 2; V[0][7] = (uv[1] + uv[3]) / 2; } return this.mesh(V, I, m); }
  ball(x, y, z, rx, ry, rz, n, m, half = false) { const V = [], I = [], k = Math.max(3, n >> 1), t1 = half ? Math.PI / 2 : Math.PI; for (let j = 0; j <= k; j++) for (let i = 0; i <= n; i++) { const p = j / k * t1, q = i / n * TAU, a = Math.sin(p) * Math.cos(q), b = Math.cos(p), c = Math.sin(p) * Math.sin(q); V.push([x + a * rx, y + b * ry, z + c * rz, a / rx, b / ry, c / rz, i / n * TAU * rx / m.s, b * ry / m.s]); if (j < k && i < n) { const e = j * (n + 1) + i; I.push(e, e + 1, e + n + 2, e, e + n + 2, e + n + 1); } } return this.mesh(V, I, m); }
  // spin a profile [[r,y],...] around the y axis (smooth)
  lathe(x, z, prof, n, m) { const V = [], I = [], K = prof.length; for (let j = 0; j < K; j++) { const a = prof[Math.max(0, j - 1)], b = prof[Math.min(K - 1, j + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1; for (let i = 0; i <= n; i++) { const q = i / n * TAU, c = Math.cos(q), s = Math.sin(q); V.push([x + c * prof[j][0], prof[j][1], z + s * prof[j][0], c * dy / l, -dr / l, s * dy / l, i / n * 4, prof[j][1] / m.s]); if (j < K - 1 && i < n) { const e = j * (n + 1) + i; I.push(e, e + n + 1, e + n + 2, e, e + n + 2, e + 1); } } } return this.mesh(V, I, m); }
  // hollow concrete pipe
  hollow(a, c, R, r, n, m) { this.tube(a, c, R, R, n, m); this.tube(a, c, r, r, n, { ...m, inv: true, c: m.c.map(v => v * .72) }); const d = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], L = Math.hypot(...d), t = d.map(v => v / L), up = Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0], x = [up[1] * t[2] - up[2] * t[1], up[2] * t[0] - up[0] * t[2], up[0] * t[1] - up[1] * t[0]], l = Math.hypot(...x), u = x.map(v => v / l), w = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
    for (let i = 0; i < n; i++) { const P = (o, q, k) => { const A = q / n * TAU, C = Math.cos(A), S = Math.sin(A); return [0, 1, 2].map(j => o[j] + (u[j] * C + w[j] * S) * k); }; this.quad(P(c, i, r), P(c, i, R), P(c, i + 1, R), P(c, i + 1, r), m); this.quad(P(a, i + 1, r), P(a, i + 1, R), P(a, i, R), P(a, i, r), m); } return this; }
  // hanging wire with a natural sag
  wire(a, b, sag, r, m, n = 7) { let p = a; for (let i = 1; i <= n; i++) { const t = i / n, q = [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)]; this.tube(p, q, r, r, 3, m); p = q; } return this; }
  // flat polygon (convex) at height y, facing up
  poly(pts, y, m) { let ar = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; ar += p[0] * q[1] - q[0] * p[1]; }); if (ar > 0) pts = [...pts].reverse(); const V = pts.map(p => [p[0], y, p[1], 0, 1, 0, p[0] / m.s, -p[1] / m.s]), I = []; for (let i = 1; i < pts.length - 1; i++) I.push(0, i, i + 1); if (m.world) V.forEach(v => { v[6] = this.wx(v[0], v[2]) / m.s; v[7] = -this.wz(v[0], v[2]) / m.s; }); return this.mesh(V, I, m); }
  // ---------------------------------------------------------- roofs
  // gable roof over x0..x1, z0..z1 with eaves at y and height h. axis 'x' = ridge runs along x
  gable(x0, z0, x1, z1, y, h, m, { axis = 'x', ov = .6, og = .5, th = .14, edge = paint('flat', '#f4f0ea'), under = paint('planksH', '#b89c86', 1.6), wall = null, ridge = true, vent = null } = {}) {
    if (axis === 'z') { const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0; return this.at(cx, 0, cz, Math.PI / 2, () => this.gable(-d / 2, -w / 2, d / 2, w / 2, y, h, m, { axis: 'x', ov, og, th, edge, under, wall, ridge, vent })); }
    const zc = (z0 + z1) / 2, hd = (z1 - z0) / 2, k = h / hd, X0 = x0 - og, X1 = x1 + og, zf = z1 + ov, zb = z0 - ov, ye = y - ov * k, yr = y + h;
    this.quad([X0, ye + th, zf], [X1, ye + th, zf], [X1, yr + th, zc], [X0, yr + th, zc], m); this.quad([X1, ye + th, zb], [X0, ye + th, zb], [X0, yr + th, zc], [X1, yr + th, zc], m);
    this.quad([X1, ye, zf], [X0, ye, zf], [X0, yr, zc], [X1, yr, zc], under); this.quad([X0, ye, zb], [X1, ye, zb], [X1, yr, zc], [X0, yr, zc], under);
    this.quad([X0, ye - .05, zf], [X1, ye - .05, zf], [X1, ye + th, zf], [X0, ye + th, zf], edge); this.quad([X1, ye - .05, zb], [X0, ye - .05, zb], [X0, ye + th, zb], [X1, ye + th, zb], edge);
    for (const [X, s] of [[X1, 1], [X0, -1]]) { const f = [X, ye - .06, zf], f2 = [X, ye + th + .01, zf], r = [X, yr - .06, zc], r2 = [X, yr + th + .01, zc], g = [X, ye - .06, zb], g2 = [X, ye + th + .01, zb]; if (s > 0) { this.quad(f, r, r2, f2, edge); this.quad(r, g, g2, r2, edge); } else { this.quad(r, f, f2, r2, edge); this.quad(g, r, r2, g2, edge); } }
    this.roof(X0, zb, X1, zf, ye + th, yr + th, k);
    if (ridge) this.box(X0 - .03, yr + th - .05, zc - .13, X1 + .03, yr + th + .09, zc + .13, tint(m, m.c.map(v => v * .86)));
    if (wall) { this.tri3([x1, y, z1], [x1, y, z0], [x1, yr, zc], wall); this.tri3([x0, y, z0], [x0, y, z1], [x0, yr, zc], wall); if (vent) for (const s of [1, -1]) { const q = Math.min(.36, h * .2), X = (s > 0 ? x1 : x0) + s * .03, cy = y + h * .52; if (s > 0) this.quad([X, cy - q, zc + q], [X, cy - q, zc - q], [X, cy + q, zc - q], [X, cy + q, zc + q], vent); else this.quad([X, cy - q, zc - q], [X, cy - q, zc + q], [X, cy + q, zc + q], [X, cy + q, zc - q], vent); } }
    return this;
  }
  hip(x0, z0, x1, z1, y, h, m, { ov = .6, th = .14, edge = paint('flat', '#f4f0ea'), under = paint('planksH', '#b89c86', 1.6) } = {}) {
    const w = x1 - x0, d = z1 - z0; if (w < d) return this.at((x0 + x1) / 2, 0, (z0 + z1) / 2, Math.PI / 2, () => this.hip(-d / 2, -w / 2, d / 2, w / 2, y, h, m, { ov, th, edge, under }));
    const zc = (z0 + z1) / 2, hd = d / 2, k = h / hd, X0 = x0 - ov, X1 = x1 + ov, Z0 = z0 - ov, Z1 = z1 + ov, ye = y - ov * k + th, yr = y + h + th, r0 = x0 + hd * .92, r1 = x1 - hd * .92; this.roof(X0, Z0, X1, Z1, ye, yr, (yr - ye) / (hd + ov), (yr - ye) / (hd * .92 + ov));
    this.quad([X0, ye, Z1], [X1, ye, Z1], [r1, yr, zc], [r0, yr, zc], m); this.quad([X1, ye, Z0], [X0, ye, Z0], [r0, yr, zc], [r1, yr, zc], m); this.tri3([X1, ye, Z1], [X1, ye, Z0], [r1, yr, zc], m); this.tri3([X0, ye, Z0], [X0, ye, Z1], [r0, yr, zc], m);
    this.box(X0, ye - th - .05, Z0, X1, ye, Z1, edge, { t: false, b: under }); const rm = tint(m, m.c.map(v => v * .84)); this.box(r0 - .1, yr - .06, zc - .13, r1 + .1, yr + .10, zc + .13, rm);
    for (const [a, b] of [[[X0, ye, Z1], [r0, yr, zc]], [[X1, ye, Z1], [r1, yr, zc]], [[X0, ye, Z0], [r0, yr, zc]], [[X1, ye, Z0], [r1, yr, zc]]]) this.tube(a, b, .10, .10, 4, rm); return this;
  }
  // single slope roof; high side at the wall (z0), low side at z1
  lean(x0, z0, x1, z1, yh, yl, m, { th = .1, edge = paint('flat', '#f4f0ea'), under = paint('planksH', '#b89c86', 1.6), og = .3 } = {}) {
    const X0 = x0 - og, X1 = x1 + og; this.quad([X0, yl + th, z1], [X1, yl + th, z1], [X1, yh + th, z0], [X0, yh + th, z0], m); this.quad([X1, yl, z1], [X0, yl, z1], [X0, yh, z0], [X1, yh, z0], under); this.quad([X0, yl - .03, z1], [X1, yl - .03, z1], [X1, yl + th, z1], [X0, yl + th, z1], edge);
    this.quad([X1, yl - .03, z1], [X1, yh - .03, z0], [X1, yh + th, z0], [X1, yl + th, z1], edge); this.quad([X0, yh - .03, z0], [X0, yl - .03, z1], [X0, yl + th, z1], [X0, yh + th, z0], edge); return this;
  }
  // a roof one can stand on: eaves at ye, rising kz per metre from the long sides and kx from the short ones, up to top
  roof(x0, z0, x1, z1, ye, top, kz, kx = 99) { if (this.single || x1 - x0 < 2.2 || z1 - z0 < 2.2) return this; const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, k = this.sc; this.roofs.push({ x: this.wx(cx, cz), z: this.wz(cx, cz), hx: (x1 - x0) / 2 * k, hz: (z1 - z0) / 2 * k, c: this.co, s: this.si, ye: this.Y + ye * k, top: this.Y + top * k, kz, kx }); return this; }
  // ---------------------------------------------------------- leaves
  card(x, y, z, size, nx, ny, nz, col, { t = T.leafA, tone = 0, k = .8, mode = 0, rot = 0, sway = 1, th = this.th ?? 0 } = {}) {
    const B = this.bufs('leaf'), n0 = B.n; while (B.n + 4 > B.cap) B.grow(); const X = this.wx(x, z), Z = this.wz(x, z), Y = this.Y + y * this.sc, Nx = nx * this.co + nz * this.si, Nz = -nx * this.si + nz * this.co, l = Math.hypot(Nx, ny, Nz) || 1;
    for (let i = 0; i < 4; i++) { const j = B.n++; B.p[j * 3] = X; B.p[j * 3 + 1] = Y; B.p[j * 3 + 2] = Z; B.u[j * 4] = i === 0 || i === 3 ? -1 : 1; B.u[j * 4 + 1] = i < 2 ? -1 : 1; B.u[j * 4 + 2] = size * this.sc; B.u[j * 4 + 3] = rot; B.nr[j * 4] = Nx / l * 127; B.nr[j * 4 + 1] = ny / l * 127; B.nr[j * 4 + 2] = Nz / l * 127; B.c[j * 4] = clamp(col[0]) * 255; B.c[j * 4 + 1] = clamp(col[1]) * 255; B.c[j * 4 + 2] = clamp(col[2]) * 255; B.c[j * 4 + 3] = clamp(k) * 255; B.f[j * 4] = t; B.f[j * 4 + 1] = clamp(sway * this.sway) * 255; B.f[j * 4 + 2] = tone + 8 * th; B.f[j * 4 + 3] = mode; }
    B.i.push(n0, n0 + 1, n0 + 2, n0, n0 + 2, n0 + 3); this.tri += 2; return this;
  }
  // collision box in local space (yaw kept)
  solid(x0, z0, x1, z1, y0 = 0, y1 = 3, o) { const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, k = this.sc; this.solids.push({ x: this.wx(cx, cz), z: this.wz(cx, cz), hx: Math.abs(x1 - x0) / 2 * k, hz: Math.abs(z1 - z0) / 2 * k, c: this.co, s: this.si, y0: this.Y + y0 * k, y1: this.Y + y1 * k, ...o }); return this; }
  // walkable sloping floor in local space: height y0 at z0, y1 at z1
  deck(x0, z0, x1, z1, y0, y1) { const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, k = this.sc; this.decks.push({ x: this.wx(cx, cz), z: this.wz(cx, cz), hx: Math.abs(x1 - x0) / 2 * k, hz: Math.abs(z1 - z0) / 2 * k, c: this.co, s: this.si, y0: this.Y + y0 * k, y1: this.Y + y1 * k }); return this; }
  bake(engine, shadow = true) { for (const [, t] of this.tiles) for (const k in t) engine.addStatic(t[k].geo(), k.replace('D', ''), shadow, k.endsWith('D')); this.tiles.clear(); }
  geo(kind = 'solid') { return this.tiles.get(0)?.[kind]?.geo(); }
}
