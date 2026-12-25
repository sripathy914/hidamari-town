// Roads, pavements, lanes, poles, wires, signals and all the small things that stand along a street.
import { paint, cell, tint, fine } from './build.js';
import { T, SIGN2, DOOR, SIGNS } from '../paint/layers.js';
import { hex, lerp, TAU, clamp, mulc, hypot } from '../core/util.js';
import * as P from './plan.js';
import { M, C, lamp } from './houses.js';
import { tree, bush, weeds, planter, flower } from './nature.js';

const ASPH = paint('asphalt', '#ffffff', 7, { world: 1 }), PAVE = paint('pave', '#ffffff', 2.4, { world: 1 }), KERB = paint('concrete', '#dcd9d4', 2), WH = paint('flat', '#fbfaf5', 1.5, { fl: 14 }), YE = paint('flat', '#f7c948', 1.5, { fl: 14 }), GUT = paint('concrete', '#bfbcb8', 1.6, { fl: 14 });
const isBridge = x => P.BRIDGES.includes(x);

// ---------------------------------------------------------------- main roads
export function roads(b, r, meta) {
  for (const [p, q] of P.EDGES) {
    const A = P.NODES[p], B = P.NODES[q], v = A[0] === B[0], t0 = Math.min(v ? A[1] : A[0], v ? B[1] : B[0]) + 6, t1 = Math.max(v ? A[1] : A[0], v ? B[1] : B[0]) - 6, X = v ? A[0] : 0, Z = v ? 0 : A[1], up = v && isBridge(A[0]) && t1 > 100, n = Math.ceil((t1 - t0) / (up ? 6 : 15));
    for (let i = 0; i < n; i++) {
      const a = lerp(t0, t1, i / n), c = lerp(t0, t1, (i + 1) / n), ya = up ? P.roadY(a) : 0, yc = up ? P.roadY(c) : 0, m = (a + c) / 2;
      // work in a frame where the road runs along local z; world yaw stays 0 for v, 90 degrees for east-west roads
      b.at(v ? X : m, 0, v ? m : Z, v ? 0 : Math.PI / 2, () => {
        const h = (c - a) / 2, y0 = v ? ya : 0, y1 = v ? yc : 0; b.obj(); const id = b.id; b.id = 3;   // local z: -h .. h
        const Q = (x0, x1, dy, mat, o) => b.quad([x0, y1 + dy, h], [x1, y1 + dy, h], [x1, y0 + dy, -h], [x0, y0 + dy, -h], mat, o);
        Q(-P.RW, P.RW, 0, ASPH); b.id = 9; Q(P.RW, P.RH, P.KERB, PAVE); Q(-P.RH, -P.RW, P.KERB, PAVE); b.id = 12;
        Q(P.RW, P.RW + .16, P.KERB + .012, KERB); Q(-P.RW - .16, -P.RW, P.KERB + .012, KERB);
        b.quad([P.RW, y0, -h], [P.RW, y1, h], [P.RW, y1 + P.KERB, h], [P.RW, y0 + P.KERB, -h], KERB); b.quad([-P.RW, y1, h], [-P.RW, y0, -h], [-P.RW, y0 + P.KERB, -h], [-P.RW, y1 + P.KERB, h], KERB); b.id = id;
      });
    }
    // paint on the road: broken centre line, edge lines
    for (let t = t0 + 6; t < t1 - 8; t += 7) mark(b, v, X, Z, t, t + 3.6, -.07, .07, up, WH);
    for (const o of [-3.32, 3.32]) for (let t = t0 + 4; t < t1 - 4; t += 14) mark(b, v, X, Z, t, Math.min(t + 14, t1 - 4), o - .05, o + .05, up, WH);
  }
  for (const n in P.NODES) junction(b, n, r, meta);
  P.ZEBRAS.forEach(z => zebra(b, z.x, z.z, !z.v, isBridge(z.x) && z.z > 100 ? P.roadY(z.z) : 0));
}
function mark(b, v, X, Z, a, c, o0, o1, up, mat) { const y = t => (up ? P.roadY(t) : 0) + .014, m = (a + c) / 2, h = (c - a) / 2; b.at(v ? X : m, 0, v ? m : Z, v ? 0 : Math.PI / 2, () => { const y0 = v ? y(a) : .014, y1 = v ? y(c) : .014; b.quad([o0, y1, h], [o1, y1, h], [o1, y0, -h], [o0, y0, -h], { ...mat, id: 3 }); }); }
// acrossX: stripes laid for people walking along x (crossing a north-south road)
function zebra(b, x, z, acrossX, y = 0) { b.at(x, y, z, acrossX ? 0 : Math.PI / 2, () => { for (let i = -3; i <= 3; i++) b.floor(i * 1.0 - .24, -1.25, i * 1.0 + .24, 1.25, .016, { ...WH, id: 3 }); }); }
function junction(b, n, r, meta) {
  const [x, z] = P.NODES[n], h = P.NODES && meta.net.junction[n], W = P.RW, H = P.RH, k = P.KERB, y = 0;
  b.at(x, y, z, 0, () => {
    b.id = 3; b.floor(-W, -W, W, W, 0, ASPH); const arm = { n: [-W, -H, W, -W], s: [-W, W, W, H], w: [-H, -W, -W, W], e: [W, -W, H, W] };
    for (const d in arm) { const [a, c, e, f] = arm[d]; if (h[d]) { b.id = 3; b.floor(a, c, e, f, 0, ASPH); } else { b.id = 9; b.box(a, 0, c, e, k, f, KERB, { t: PAVE }); } }
    b.id = 9; for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(sx > 0 ? W : -H, 0, sz > 0 ? W : -H, sx > 0 ? H : -W, k, sz > 0 ? H : -W, KERB, { t: PAVE });
  });
  const cnt = h.n + h.s + h.e + h.w; if (cnt < 3) return; const sig = P.SIGNALS.includes(n);
  for (const [d, dx, dz] of [['n', 0, -1], ['s', 0, 1], ['w', -1, 0], ['e', 1, 0]]) if (h[d]) {
    zebra(b, x + dx * 7.6, z + dz * 7.6, dx === 0); const yaw = Math.atan2(dx, dz);           // local +z points up this arm, away from the junction
    b.at(x, 0, z, yaw, () => {
      b.id = 3; b.floor(-3.3, 9.5, -.1, 9.95, .016, WH);                                          // stop line for traffic coming in (it keeps left)
      if (!sig) return; signalPole(b, 4.35, -5.0, meta, n, d, r);                                    // far-side signal on this approach
    });
  }
}
// Horizontal three-lamp signal on an arm, facing traffic that comes down local +z
function signalPole(b, x, z, meta, node, arm, r) {
  b.obj(); const m = paint('flat', '#d8d9dc', 1); b.cyl(-x, P.KERB, z, .10, .08, 5.6, 8, m); b.tube([-x, 5.35, z], [-x + 2.9, 5.55, z], .055, .045, 6, m); b.at(-x + 2.3, 5.12, z, 0, () => { b.obj(); b.box(-.66, -.06, -.16, .66, .40, .12, paint('flat', '#e9e9e6', 1)); b.box(-.60, -.01, .12, .60, .35, .14, M.black); for (let i = 0; i < 3; i++) { const X = -.38 + i * .38; b.box(X - .16, .33, .13, X + .16, .36, .34, M.white); meta.lampsig.push({ x: b.wx(X, .155), y: b.Y + .17, z: b.wz(X, .155), yaw: b.yaw, node, arm, i, r: .135 }); } });
  b.at(-x, 2.5, z, 0, () => 0);
  // walkers' signals at the two ends of this arm's crossing
  for (const s of [-1, 1]) b.at(s * 5.6, 0, 6.2, 0, () => { b.obj(); b.cyl(0, P.KERB, 0, .05, .05, 2.9, 6, m); b.at(0, 2.35, 0, -s * Math.PI / 2, () => { b.box(-.15, -.02, .05, .15, .62, .24, paint('flat', '#e9e9e6', 1)); for (const i of [0, 1]) meta.lampped.push({ x: b.wx(0, .26), y: b.Y + (i ? .15 : .45), z: b.wz(0, .26), yaw: b.yaw, node, arm, i }); }); });
}
// ---------------------------------------------------------------- lanes between the plots
export function blockBase(b, B) { b.at((B.x0 + B.x1) / 2, 0, (B.z0 + B.z1) / 2, 0, () => 0); const st = 30; for (let x = B.x0; x < B.x1; x += st) for (let z = B.z0; z < B.z1; z += st) { const x1 = Math.min(B.x1, x + st), z1 = Math.min(B.z1, z + st); b.at((x + x1) / 2, 0, (z + z1) / 2, 0, () => { b.id = 4; b.floor(x - (x + x1) / 2, z - (z + z1) / 2, x1 - (x + x1) / 2, z1 - (z + z1) / 2, 0, M.lane); }); } }
export function lanes(b, r, meta) {
  P.LANES.forEach(([x0, z0, x1, z1, w, name], li) => {
    const v = x0 === x1, L = v ? z1 - z0 : x1 - x0, wide = w > 3, station = name.startsWith('Urayama'); if (station) b.at((x0 + x1) / 2, 0, z0, 0, () => { b.id = 3; b.floor(-L / 2, -4.6, L / 2, 4.6, .012, ASPH); b.id = 9; for (const s of [-1, 1]) b.floor(-L / 2, s > 0 ? 3.0 : -4.6, L / 2, s > 0 ? 4.6 : -3.0, .05, PAVE); });
    const at = (t, o, fn, yaw = 0) => b.at(v ? x0 + o : x0 + t, 0, v ? z0 + t : z0 - o, (v ? 0 : Math.PI / 2) + yaw, fn);  // t along, o to the east/north... local z along the lane
    const crosses = P.LANES.filter((l, j) => j !== li).map(l => { const lv = l[0] === l[2]; if (lv === v) return null; const t = v ? l[1] - z0 : l[0] - x0, o = v ? x0 : z0, a = v ? Math.min(l[0], l[2]) : Math.min(l[1], l[3]), c = v ? Math.max(l[0], l[2]) : Math.max(l[1], l[3]); return t > -3 && t < L + 3 && o >= a - 2.4 && o <= c + 2.4 ? [t, l[4]] : null; }).filter(Boolean), clear = (t, m) => crosses.every(([c, cw]) => Math.abs(t - c) > cw + m) && t > 1.5 && t < L - 1.5;
    if (!station && !wide) for (const s of [-1, 1]) {                                              // gutters with covers and weeds
      for (let t = .6; t < L - .6; t += 6) { const t1 = Math.min(L - .6, t + 6); if (!clear((t + t1) / 2, 1.5)) continue; at((t + t1) / 2, s * (w + .02), () => { const h = (t1 - t) / 2; b.id = 6; b.det = true; b.floor(-.17, -h, .17, h, .012, GUT); b.floor(-.085, -h, -.05, h, .02, { ...M.dark, id: 8, fl: 14 }); b.floor(.05, -h, .085, h, .02, { ...M.dark, id: 8, fl: 14 }); for (let q = -h + .3; q < h; q += .6) b.floor(-.17, q, .17, q + .03, .02, { ...M.dark, id: 8, fl: 14 }); b.det = false; if (r.chance(.8)) weeds(b, s * .13, -h, s * .13, h, r.int(2, 7), r); }); }
    }
    if (!station) for (let t = r.range(8, 16); t < L - 4; t += r.range(18, 34)) if (clear(t, .5)) at(t, r.range(-.6, .6) * w * .5, () => b.disc(0, .016, 0, .34, 14, { ...cell('door', DOOR.manhole), id: 11, fl: 14 }));
    // poles and wires
    const side = wide ? 0 : (li % 2 ? 1 : -1), pts = []; if (side) { for (let t = 5; t < L - 2; t += 24) { let q = t; for (let k = 0; k < 10 && !clear(q, .8); k++) q += .7; if (q > L - 2 || !clear(q, .5)) continue; const x = v ? x0 + side * (w - .36) : x0 + q, z = v ? z0 + q : z0 - side * (w - .36); pts.push([x, z]); } }
    pts.forEach(([x, z], i) => pole(b, x, z, v ? 0 : Math.PI / 2, r, meta, { lamp: i % 2 === li % 2, tr: r.chance(.34), side: -side })); wires(b, pts, r);
    if (!wide && !station) for (let t = r.range(6, 14); t < L - 5; t += r.range(15, 27)) if (clear(t, 1.2) && pts.every(p => Math.abs((v ? p[1] - z0 : p[0] - x0) - t) > 1.8)) { const s = r.sign(); at(t, s * (w - .42), () => prop(b, r, meta), s > 0 ? -Math.PI / 2 : Math.PI / 2); }
    // round mirrors and stop signs at lane mouths
    for (const [t0, dir] of [[0, 1], [L, -1]]) { const cw = crosses.filter(c => Math.abs(c[0] - t0) < 3).reduce((m, c) => Math.max(m, c[1]), .5), t = t0 + dir * (cw + .5); if (!station && !wide) at(t, -dir * (w - .3), () => r.chance(.45) ? mirror(b, r) : stopSign(b), dir > 0 ? Math.PI : 0); }
  });
}
export function pole(b, x, z, yaw, r, meta, { lamp: lm = false, tr = false, h = 8.4, side = 1, ad = r.chance(.45), y = 0 } = {}) {
  b.at(x, y, z, yaw, () => {
    b.obj(); const m = paint('concrete', '#d9d2c6', 2.2, { ab: .85 }), k = M.steel; b.cyl(0, -.3, 0, .165, .115, h + .3, 10, m); b.solid(-.16, -.16, .16, .16, 0, h); b.box(-.45, 0, -.42, .45, .07, .42, M.conc);
    for (const Y of [h - .35, h - .95]) { b.box(-.85, Y, -.045, .85, Y + .09, .045, k); for (const X of [-.75, -.4, .4, .75]) b.cyl(X, Y + .09, 0, .035, .025, .12, 5, M.white); } b.box(-.32, h - 1.9, .10, .32, h - 1.84, .17, k);
    if (tr) { b.cyl(.0, h - 2.35, .36, .20, .20, .72, 10, paint('flat', '#c3c8d0', 1, { ab: .85 })); b.ball(0, h - 1.63, .36, .20, .08, .20, 10, paint('flat', '#c3c8d0', 1), true); }
    for (let i = 0; i < 8; i++) b.box(i % 2 ? .10 : -.24, 2.6 + i * .55, -.012, i % 2 ? .24 : -.10, 2.624 + i * .55, .012, k);
    if (ad) { const p = SIGN2.adA + r.int(0, 2), V = SIGN2.vert, i = r.int(0, 7), uv = [(i * 128) / 1024 + .004, 1 - 768 / 1024 + .003, (i * 128 + 128) / 1024 - .004, 1 - 512 / 1024 - .003], q = paint('sign2', '#ffffff', 1, { uv }); b.box(-.155, 2.0, .155, .155, 3.25, .185, M.white, { s: q, n: false }); b.box(-.155, 2.0, -.185, .155, 3.25, -.155, M.white, { n: q, s: false }); }
    if (lm) { b.obj(); const s = side; b.tube([0, 4.9, 0], [s * 1.05, 5.25, 0], .035, .03, 5, k); b.box(s > 0 ? .85 : -1.45, 5.22, -.11, s > 0 ? 1.45 : -.85, 5.32, .11, M.trim); b.box(s > 0 ? .90 : -1.40, 5.16, -.08, s > 0 ? 1.40 : -.90, 5.22, .08, paint('flat', '#fff3cf', 1, { fl: 8, id: 7 })); meta.lamps.push([b.wx(s * 1.1, 0), b.wz(s * 1.1, 0), 8.5, 1]); }
  });
}
export function wires(b, pts, r, y = 0, h = 8.4) { const m = paint('flat', '#3f3d4c', 1); for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1], [cx, cz] = pts[i], dx = cx - ax, dz = cz - az, L = hypot(dx, dz), nx = -dz / L, nz = dx / L, mx = (ax + cx) / 2, mz = (az + cz) / 2; if (L > 48) continue; b.at(mx, y, mz, 0, () => { b.id = 200; for (const [o, Y, s] of [[-.75, h - .14, .30], [-.4, h - .14, .34], [.4, h - .14, .28], [.75, h - .14, .36], [.4, h - .74, .42], [-.75, h - .74, .36], [.12, h - 1.75, .55]]) b.wire([ax - mx + nx * o, Y, az - mz + nz * o], [cx - mx + nx * o, Y, cz - mz + nz * o], s * L / 24, .0135, m, 6); }); } }
export function mirror(b, r) { b.obj(); const o = paint('flat', '#f08a2c', 1); b.cyl(0, 0, 0, .045, .04, 2.7, 7, o); b.at(0, 2.45, .05, 0, () => { b.tube([0, 0, 0], [0, 0, .07], .36, .36, 16, o, true); b.tube([0, 0, .071], [0, 0, .085], .31, .31, 16, paint('flat', '#a9d4ee', 1), true); }); b.solid(-.06, -.06, .06, .06, 0, 2.5); }
export function stopSign(b) { b.obj(); const m = M.steel, R = paint('flat', '#d8342e', 1); b.cyl(0, 0, 0, .035, .035, 2.75, 6, m); b.at(0, 2.1, .045, 0, () => { b.tri3([0, 0, .012], [.42, .72, .012], [-.42, .72, .012], M.white); b.tri3([0, .09, .02], [.345, .68, .02], [-.345, .68, .02], R); b.tri3([-.42, .72, -.01], [.42, .72, -.01], [0, 0, -.01], M.steel); const q = cell('sign2', SIGN2.stop, 4, 8); b.quad([-.23, .40, .027], [.23, .40, .027], [.23, .63, .027], [-.23, .63, .027], q); }); b.solid(-.05, -.05, .05, .05, 0, 2.5); }
// something small against a wall; local +z faces the lane
export const prop = fine(prop_); function prop_(b, r, meta) {
  const k = r(); if (k < .15) vending(b, 0, 0, r, meta); else if (k < .28) bins(b, r); else if (k < .42) { for (let i = 0; i < r.int(2, 4); i++) planter(b, i * .5 - .6, r.range(-.05, .08), r); } else if (k < .50) mailbox(b, 0, 0); else if (k < .62) poster(b, r); else if (k < .76) meta.bikes.push({ x: b.wx(0, 0), z: b.wz(0, 0), y: 0, yaw: b.yaw + Math.PI / 2 + r.range(-.08, .08), col: r.pick(['#d8463c', '#3f7fc4', '#4d9a6a', '#e9e4da', '#f0b43c']) }); else if (k < .86) { b.obj(); b.box(-.45, 0, -.12, .45, .42, .14, paint('concrete', '#c9c2ba', 1.5)); for (let i = 0; i < 4; i++) flower(b, -.3 + i * .2, .02, .26, 3, .34); } else cones(b, r); }
export function vending(b, x, z, r, meta, col = null) { b.obj(); const c = col ?? r.pick(['#d8342e', '#2f6fc0', '#e9ecef', '#2f9a62']); b.box(x - .48, 0, z - .32, x + .48, 1.83, z + .34, paint('flat', c, 1, { ab: .8 }), { s: false }); b.quad([x - .48, 0, z + .34], [x + .48, 0, z + .34], [x + .48, 1.83, z + .34], [x - .48, 1.83, z + .34], cell('door', DOOR.vend, 4, 4, { fl: 5, seed: 5 })); if (meta) (meta.vends ??= []).push({ x: b.wx(x, z + .34), z: b.wz(x, z + .34), y: b.Y, yaw: b.yaw }); b.solid(x - .48, z - .32, x + .48, z + .34, 0, 1.83); meta?.lamps.push([b.wx(x, z + 1.1), b.wz(x, z + 1.1), 3.4, .0, .62]); }
export function bins(b, r) { b.obj(); for (let i = 0; i < 2; i++) { const c = ['#2f74c4', '#3f9a6a', '#c9ccd2'][r.int(0, 2)], X = i * .52 - .26; b.cyl(X, 0, 0, .19, .22, .58, 10, paint('flat', c, 1, { ab: .7 }), false); b.cyl(X, .58, 0, .235, .20, .07, 10, paint('flat', mulc(hex(c), 1.15), 1)); b.box(X - .05, .65, -.02, X + .05, .69, .02, M.dark); } b.solid(-.5, -.2, .5, .2, 0, .65); }
export function mailbox(b, x, z) { b.obj(); const m = paint('flat', '#d8342e', 1, { ab: .8 }); b.cyl(x, 0, z, .24, .22, .12, 12, M.black); b.lathe(x, z, [[.20, .12], [.20, 1.06], [.235, 1.10], [.235, 1.16], [.17, 1.27], [.05, 1.33], [0, 1.34]], 14, m); b.box(x - .11, .96, z + .17, x + .11, .99, z + .215, M.black); b.box(x - .09, .72, z + .175, x + .09, .88, z + .21, M.white, { s: cell('sign2', SIGN2.postbox, 4, 8) }); b.solid(x - .2, z - .2, x + .2, z + .2, 0, 1.3); }
export function poster(b, r) { b.obj(); b.box(-.62, .55, -.05, .62, 1.55, .0, paint('flat', '#8a5f45', 1)); for (const X of [-.55, .55]) b.box(X - .04, 0, -.06, X + .04, 1.7, .01, paint('flat', '#7a523d', 1)); b.quad([-.55, .62, .012], [.55, .62, .012], [.55, 1.48, .012], [-.55, 1.48, .012], cell('sign2', r.pick([SIGN2.board, SIGN2.posterA, SIGN2.posterB, SIGN2.posterC, SIGN2.posterD]), 4, 8)); }
export function cones(b, r) { for (let i = 0; i < 2; i++) { const X = i * .7 - .35; b.obj(); b.box(X - .16, 0, -.16, X + .16, .04, .16, M.dark); b.cyl(X, .04, 0, .12, .025, .58, 10, paint('flat', '#ef5a2c', 1)); b.cyl(X, .24, 0, .092, .066, .13, 10, M.white, false); } }
export const bench = fine(bench_); function bench_(b, x, z, yaw, r, meta, col = '#8f5f3f') { b.at(x, 0, z, yaw, () => { b.obj(); const m = paint('planksH', col, 1.2); for (let i = 0; i < 3; i++) b.box(-.8, .42, -.20 + i * .15, .8, .46, -.08 + i * .15, m); for (let i = 0; i < 2; i++) b.box(-.8, .60 + i * .16, -.27, .8, .72 + i * .16, -.23, m); for (const X of [-.62, .62]) { b.box(X - .04, 0, -.24, X + .04, .42, .20, M.dark); b.box(X - .04, .42, -.27, X + .04, .92, -.22, M.dark); } b.solid(-.8, -.27, .8, .24, 0, .45); meta?.seats.push({ x: b.wx(-.35, .08), z: b.wz(-.35, .08), y: b.Y + .46, yaw: b.yaw }, { x: b.wx(.35, .08), z: b.wz(.35, .08), y: b.Y + .46, yaw: b.yaw }); }); }
export function busStop(b, s, r, meta) {
  const A = P.NODES[s.from], B = P.NODES[s.to], dx = Math.sign(B[0] - A[0]), dz = Math.sign(B[1] - A[1]), lx = dz, lz = -dx, x = s.x + lx * 4.9, z = s.z + lz * 4.9, yaw = Math.atan2(-lx, -lz);           // left kerb; local +z faces the road
  s.px = s.x + lx * 4.7; s.pz = s.z + lz * 4.7; s.hx = dx; s.hz = dz; s.lx = lx; s.lz = lz; s.yaw = yaw;
  b.at(x, P.KERB, z, yaw, () => { b.obj(); b.cyl(-1.9, 0, .75, .16, .16, .10, 10, M.concD); b.cyl(-1.9, .1, .75, .03, .03, 2.2, 6, M.steel); b.box(-2.22, 1.9, .73, -1.58, 2.42, .77, M.white, { s: cell('sign2', SIGN2.bus, 4, 8), n: cell('sign2', SIGN2.bus, 4, 8) }); b.box(-2.12, 1.1, .73, -1.68, 1.75, .77, M.white, { s: cell('sign2', SIGN2.menu, 4, 8), n: cell('sign2', SIGN2.menu, 4, 8) });
    b.obj(); const m = paint('flat', '#3f8f74', 1); for (const X of [-1.2, 1.6]) for (const Z of [-.55, .45]) b.box(X - .035, 0, Z - .035, X + .035, 2.35, Z + .035, m); b.box(-1.35, 2.35, -.75, 1.75, 2.44, .75, m); b.quad([-1.2, .4, -.56], [1.6, .4, -.56], [1.6, 2.2, -.56], [-1.2, 2.2, -.56], paint('flat', '#b9dbe6', 1)); b.quad([1.6, .4, -.57], [-1.2, .4, -.57], [-1.2, 2.2, -.57], [1.6, 2.2, -.57], paint('flat', '#b9dbe6', 1)); b.quad([-.9, .75, -.545], [.3, .75, -.545], [.3, 1.75, -.545], [-.9, 1.75, -.545], cell('sign2', SIGN2.posterA + r.int(0, 3), 4, 8)); bench(b, .2, -.22, 0, r, meta, '#4f8fc0'); b.box(.55, 2.24, -.3, 1.2, 2.33, 0, paint('flat', '#fff3cf', 1, { fl: 8, id: 7 })); meta.lamps.push([b.wx(.4, .4), b.wz(.4, .4), 5, .8]); });
}
// trees, lamps and planters along the main roads
export function avenue(b, r, meta, blocked) {
  for (const [p, q, s] of P.EDGES) {
    const A = P.NODES[p], B = P.NODES[q], v = A[0] === B[0], t0 = Math.min(v ? A[1] : A[0], v ? B[1] : B[0]) + 13, t1 = Math.max(v ? A[1] : A[0], v ? B[1] : B[0]) - 13, up = v && isBridge(A[0]) && t1 > 100, pts = [], green = s === 0 || s === 5 || s === 7 || s === 6;
    for (const o of [-1, 1]) { let i = 0; for (let t = t0 + (o > 0 ? 5 : 0); t < t1; t += 13.5) { i++; const x = v ? A[0] + o * 5.55 : t, z = v ? t : A[1] + o * 5.55; if (blocked(x, z)) continue; const y = up ? P.roadY(t) + P.KERB : P.KERB; if (up && t > 100) { if (i % 2) streetLamp(b, x, z, v ? -o * Math.PI / 2 : (o > 0 ? Math.PI : 0), meta, y); continue; }
      if (o < 0 && i % 2 === 0) { pole(b, x, z, v ? 0 : Math.PI / 2, r, meta, { lamp: true, side: v ? 1 : -1, tr: r.chance(.4), h: 9.2, y }); pts.push([x, z]); } else if (i % 2 === 0) streetLamp(b, x, z, v ? -Math.PI / 2 : Math.PI, meta, y); else if (green && !(s === 0 && P.railDist(x, z) < 12)) { b.at(x, y, z, 0, () => { b.id = 14; b.box(-.6, -.02, -.6, .6, .05, .6, M.conc, { t: paint('soil', '#a8866a', 2) }); }); tree(b, x, z, r, { kind: s === 7 ? 'sakura' : s === 6 ? 'gingko' : 'broad', s: s === 6 ? .72 : .66, y, col: s === 6 ? '#a3c94a' : null }); } else if (r.chance(.5)) b.at(x, y, z, v ? Math.PI / 2 : 0, () => { b.obj(); b.box(-.8, 0, -.28, .8, .45, .28, paint('brick', '#c98a68', 2)); for (let k = 0; k < 5; k++) flower(b, -.6 + k * .3, 0, .32, k % 2 ? 3 : 2, .36); }); } }
    wires(b, pts, r, P.KERB, 9.2);
  }
}
export function streetLamp(b, x, z, yaw, meta, y = 0) { b.at(x, y, z, yaw, () => { b.obj(); const m = paint('flat', '#6f7f8a', 1); b.cyl(0, 0, 0, .10, .055, 5.4, 8, m); b.tube([0, 5.35, 0], [0, 5.75, .55], .05, .04, 6, m); b.tube([0, 5.75, .55], [0, 5.72, 1.35], .04, .04, 6, m); b.box(-.16, 5.66, 1.05, .16, 5.80, 1.75, m); b.box(-.12, 5.60, 1.1, .12, 5.66, 1.7, paint('flat', '#fff3cf', 1, { fl: 8, id: 7 })); b.solid(-.1, -.1, .1, .1, 0, 5); meta.lamps.push([b.wx(0, 1.4), b.wz(0, 1.4), 10.5, 1, 0, b.Y]); }); }
export { ASPH, PAVE, KERB, WH, YE, GUT };
