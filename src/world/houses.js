// Houses of a Japanese suburb: gables, tiled roofs, block walls, carports, laundry, garden pines.
import { paint, cell, tint, fine } from './build.js';
import { T, WIN, DOOR, SIGN2, CLOTH, SHOP } from '../paint/layers.js';
import { hex, mixc, mulc, jitter, lerp, TAU, clamp } from '../core/util.js';
import { tree, bush, hedge, tuft, flower, weeds, planter } from './nature.js';

export const C = {
  walls: ['#f4e9cd', '#f3f0e8', '#f0dda6', '#dbe3c2', '#d3e0e8', '#efd2b4', '#d9d6d6', '#ead9cf', '#e9e4c9'], woods: ['#b5713f', '#9a5f3b', '#7a5240', '#c48a55', '#8d6a55'],
  roofs: ['#dc3b40', '#c93a55', '#2f62b5', '#3f8f64', '#8b5844', '#5a6379', '#e27a3c', '#4c4e63', '#3b8792', '#c2487f', '#6f7f95', '#a8433c'], frames: ['#f5f3ef', '#e8e6e2', '#7c4b3b', '#5c5f70', '#b9bcc4'],
};
export const M = {
  white: paint('flat', '#f6f3ec'), trim: paint('flat', '#e9e4da'), dark: paint('flat', '#4a4656'), steel: paint('flat', '#b9bdc6'), wood: paint('planksV', '#a8683f', 2.0, { ab: .8 }), conc: paint('concrete', '#cfcdca', 2.6, { ab: .78 }), concD: paint('concrete', '#a7a6a8', 2.4, { ab: .8 }),
  block: paint('block', '#cfd6db', 2.4, { ab: .66 }), cap: paint('concrete', '#d9d9d6', 2), under: paint('planksH', '#c0a28b', 1.6), grass: paint('grass', '#ffffff', 5, { world: 1 }), dirt: paint('dirt', '#ffffff', 6, { world: 1 }), lane: paint('lane', '#ffffff', 7, { world: 1 }), flag: paint('flag', '#e9e6df', 2.2, { ab: .7 }), stone: paint('stone', '#ffffff', 3, { ab: .7 }),
  gravel: paint('ballast', '#e6e0da', 3, { world: 1 }), soil: paint('soil', '#ffffff', 3, { world: 1 }), glass: paint('flat', '#5a9ad8'), black: paint('flat', '#33323f'),
};
const S01 = r => Math.floor(r() * 250);

// ------------------------------------------------------------------ fittings, drawn on a wall whose face is z = 0
export function win(b, x, y, w, h, k, r, { fr = '#f5f3ef', hood = null, sill = true, shut = 0, dep = .07, fl = 4, box = false, bars = false } = {}) {
  const f = paint('flat', fr, 1), t = .055; b.quad([x - w / 2, y, .018], [x + w / 2, y, .018], [x + w / 2, y + h, .018], [x - w / 2, y + h, .018], cell('win', k, 4, 4, { fl, seed: S01(r) })); const det0 = b.det; b.det = !b.single;
  b.box(x - w / 2 - t, y - t, 0, x - w / 2, y + h + t, dep, f, { n: false }); b.box(x + w / 2, y - t, 0, x + w / 2 + t, y + h + t, dep, f, { n: false }); b.box(x - w / 2, y + h, 0, x + w / 2, y + h + t, dep, f, { n: false, e: false, w: false }); if (sill) b.box(x - w / 2 - t * 2, y - t * 1.4, 0, x + w / 2 + t * 2, y, dep + .06, f, { n: false });
  if (hood) b.quad([x - w / 2 - .22, y + h + .14, .44], [x + w / 2 + .22, y + h + .14, .44], [x + w / 2 + .22, y + h + .30, 0], [x - w / 2 - .22, y + h + .30, 0], hood).box(x - w / 2 - .22, y + h + .10, 0, x + w / 2 + .22, y + h + .15, .44, f, { t: false, n: false });
  if (shut) { const X = shut > 0 ? x + w / 2 + t : x - w / 2 - t - w * .5; b.box(X, y - .04, 0, X + w * .5, y + h + .05, .13, paint('corr', '#d8d2c6', 1), { n: false }); }
  if (box) { b.box(x - w / 2, y - .02, 0, x + w / 2, y + .04, .34, f, { n: false }); for (let i = 0; i <= 8; i++) b.box(x - w / 2 + i / 8 * w - .012, y, .32, x - w / 2 + i / 8 * w + .012, y + .42, .344, f, { n: false }); b.box(x - w / 2, y + .40, .31, x + w / 2, y + .44, .35, f, { n: false }); }
  if (bars) for (let i = 0; i <= Math.round(w / .13); i++) { const X = x - w / 2 + i / Math.round(w / .13) * w; b.box(X - .012, y - .02, .10, X + .012, y + h + .02, .125, f, { n: false }); } b.det = det0; return b;
}
export function door(b, x, y, w, h, k, r, { canopy = null, step = true, fr = '#6e4a3a', fl = 0 } = {}) {
  const f = paint('flat', fr, 1); b.quad([x - w / 2, y, .02], [x + w / 2, y, .02], [x + w / 2, y + h, .02], [x - w / 2, y + h, .02], cell('door', k, 4, 4, { fl, seed: S01(r) }));
  b.box(x - w / 2 - .07, y, 0, x - w / 2, y + h + .07, .09, f, { n: false }); b.box(x + w / 2, y, 0, x + w / 2 + .07, y + h + .07, .09, f, { n: false }); b.box(x - w / 2, y + h, 0, x + w / 2, y + h + .07, .09, f, { n: false });
  if (step) { b.box(x - w / 2 - .25, 0, 0, x + w / 2 + .25, y, .75, M.conc, { n: false }); b.solid(x - w / 2 - .25, 0, x + w / 2 + .25, .75, 0, y); }
  if (canopy) { b.at(x, 0, 0, 0, () => b.lean(-w / 2 - .35, 0, w / 2 + .35, 1.15, y + h + .52, y + h + .26, canopy, { th: .07, og: .05 })); for (const s of [-1, 1]) b.tube([x + s * (w / 2 + .3), y + h - .15, .05], [x + s * (w / 2 + .3), y + h + .27, .95], .025, .025, 4, f); } return b;
}
export const lamp = (b, x, y, z = .08) => b.ball(x, y, z + .06, .09, .13, .09, 8, paint('flat', '#ffe9b0', 1, { fl: 8, id: 7 }));
export const ac = fine((b, x, z = 0, y = .12) => { b.obj(); b.box(x - .42, y, z + .08, x + .42, y + .62, z + .40, M.trim, { s: cell('door', DOOR.ac) }); b.box(x - .36, 0, z + .12, x - .28, y, z + .36, M.concD); b.box(x + .28, 0, z + .12, x + .36, y, z + .36, M.concD); b.tube([x + .3, y + .5, z + .05], [x + .5, y + 1.9, z + .03], .035, .035, 5, M.trim); });
export const meter = fine((b, x, y) => b.box(x - .13, y, 0, x + .13, y + .3, .12, M.steel, { n: false, s: cell('door', DOOR.meter) }));
export const pipe = fine((b, x, z, y0, y1) => { b.tube([x, y0, z], [x, y1, z], .042, .042, 5, M.trim); });
export const antenna = fine((b, x, y, z, r) => { b.obj(); const m = paint('flat', '#8d90a0', 1), h = r.range(1.5, 2.2); b.at(x, y, z, r() * 6, () => { b.tube([0, -.3, 0], [0, h, 0], .022, .018, 4, m); for (const [yy, L, n] of [[h - .1, 1.25, 7], [h - .55, .9, 5]]) { b.tube([-L / 2, yy, 0], [L / 2, yy, 0], .013, .013, 3, m); for (let i = 0; i < n; i++) { const X = -L / 2 + i / (n - 1) * L, w = lerp(.36, .20, i / (n - 1)); b.tube([X, yy, -w], [X, yy, w], .009, .009, 3, m); } } for (const [a, c] of [[.8, .5], [-.7, .6], [-.1, -.9]]) b.tube([0, h * .6, 0], [a, -.25, c], .008, .008, 3, m); }); });
export const laundry = fine((b, x0, x1, y, z, r, { poles = true } = {}) => {
  b.obj(); const m = paint('flat', '#c8ccd2', 1); b.tube([x0, y, z], [x1, y, z], .02, .02, 5, paint('flat', '#8fb7d8', 1)); if (poles) for (const X of [x0 + .1, x1 - .1]) { b.tube([X, 0, z], [X, y + .1, z], .03, .025, 5, m); b.box(X - .2, 0, z - .2, X + .2, .1, z + .2, M.concD); }
  let X = x0 + .25; while (X < x1 - .5) { const k = r.pick([CLOTH.shirt, CLOTH.sheet, CLOTH.towel, CLOTH.shirt, CLOTH.check, CLOTH.futon]), w = k === CLOTH.sheet || k === CLOTH.futon ? 1.05 : k === CLOTH.towel ? .42 : .62, h = k === CLOTH.towel ? .7 : k === CLOTH.shirt ? .72 : 1.05; if (X + w > x1 - .1) break; const col = k === CLOTH.shirt ? r.pick(['#ffffff', '#f6b8b0', '#a9cdf0', '#ffe08a', '#b9e0b0', '#e9e9f4']) : '#ffffff'; const p = cell('cloth', k, 4, 4, { fl: 9, cut: 1, c: hex(col) }); b.quad([X, y - h, z], [X + w, y - h, z], [X + w, y + .02, z], [X, y + .02, z], p, { ao: [0, 0, 1, 1] }); X += w + r.range(.06, .2); }
});
export function balcony(b, x0, x1, y, dep, r, { col = '#f0ece2', solid = false } = {}) {
  const m = paint('flat', col, 1); b.obj(); b.box(x0, y - .16, 0, x1, y, dep, M.trim, { n: false });
  if (solid) { b.box(x0, y, dep - .08, x1, y + .95, dep, paint('plaster', col, 2.4)); b.box(x0, y, 0, x0 + .08, y + .95, dep, paint('plaster', col, 2.4)); b.box(x1 - .08, y, 0, x1, y + .95, dep, paint('plaster', col, 2.4)); b.box(x0 - .03, y + .95, dep - .12, x1 + .03, y + 1.01, dep + .03, M.steel); }
  else { const d0 = b.det; b.det = !b.single; const n = Math.round((x1 - x0) / .14); for (let i = 0; i <= n; i++) { const X = lerp(x0 + .02, x1 - .02, i / n); b.box(X - .012, y, dep - .04, X + .012, y + .92, dep - .015, m, { n: false }); } for (const X of [x0, x1]) for (let i = 0; i < Math.round(dep / .16); i++) b.box(X - .012, y, i * .16 + .05, X + .012, y + .92, i * .16 + .075, m); b.box(x0 - .02, y + .90, dep - .07, x1 + .02, y + .97, dep, m); for (const X of [x0, x1]) b.box(X - .025, y + .90, 0, X + .025, y + .97, dep, m); b.det = d0; }
  for (const X of [x0 + .1, x1 - .1]) b.tube([X, 0, dep - .1], [X, y - .1, dep - .1], .045, .045, 5, M.trim); b.solid(x0 + .05, dep - .15, x0 + .15, dep - .05, 0, 2.6).solid(x1 - .15, dep - .15, x1 - .05, dep - .05, 0, 2.6);
}
// run of wall between two points with cap and a decorative pierced course
export function blockWall(b, x0, z0, x1, z1, h, r, { kind = 'block', col = null, y = 0 } = {}) {
  const L = Math.hypot(x1 - x0, z1 - z0); if (L < .15) return; const a = Math.atan2(-(z1 - z0), x1 - x0);
  b.at((x0 + x1) / 2, y, (z0 + z1) / 2, a, () => {
    b.obj(); const u0 = r() * 3;
    if (kind === 'wood') { const m = paint('planksV', col ?? '#a77650', 2.1, { ab: .7 }); b.box(-L / 2, .06, -.03, L / 2, h, .03, m); b.box(-L / 2, h, -.06, L / 2, h + .06, .06, paint('flat', '#7f5a45', 1)); for (let i = 0; i <= Math.ceil(L / 2); i++) { const X = lerp(-L / 2 + .05, L / 2 - .05, i / Math.ceil(L / 2)); b.box(X - .05, 0, -.09, X + .05, h + .02, -.03, paint('flat', '#83604c', 1)); } }
    else if (kind === 'iron') { b.box(-L / 2, 0, -.08, L / 2, .42, .08, M.block); const m = paint('flat', col ?? '#4f7f6c', 1); for (let i = 0; i <= Math.round(L / .14); i++) { const X = lerp(-L / 2 + .03, L / 2 - .03, i / Math.round(L / .14)); b.box(X - .011, .42, -.011, X + .011, h, .011, m); } b.box(-L / 2, .52, -.02, L / 2, .56, .02, m); b.box(-L / 2, h - .10, -.02, L / 2, h - .05, .02, m); }
    else {
      const m = kind === 'plaster' ? paint('plaster', col ?? '#ece2cd', 2.4, { ab: .7 }) : kind === 'stone' ? M.stone : kind === 'brick' ? paint('brick', col ?? '#c08468', 2.4, { ab: .7 }) : tint(M.block, col ? mixc(hex(col), [1, 1, 1], .3) : jitter(M.block.c, r, .03)); b.box(-L / 2, 0, -.07, L / 2, h, .07, m); b.box(-L / 2 - .02, h, -.10, L / 2 + .02, h + .06, .10, kind === 'plaster' ? paint('roofTile', '#59607a', .9) : M.cap);
      if (kind === 'block' && h > 1.2) { const p = cell('door', DOOR.vent, 4, 4, { c: [.92, .94, .97] }), y0 = h - .62; for (let X = -L / 2 + 1.1; X < L / 2 - .5; X += 1.6) for (const s of [1, -1]) s > 0 ? b.quad([X, y0, .078], [X + .39, y0, .078], [X + .39, y0 + .20, .078], [X, y0 + .20, .078], p) : b.quad([X + .39, y0, -.078], [X, y0, -.078], [X, y0 + .20, -.078], [X + .39, y0 + .20, -.078], p); }
    }
    b.solid(-L / 2, -.1, L / 2, .1, 0, h + .05);
  });
}
export function pillar(b, x, z, h, r, { plate = true, col = null, kind = 'block', post = true } = {}) {
  b.obj(); const m = kind === 'plaster' ? paint('plaster', col ?? '#d8c2b2', 2, { ab: .75 }) : kind === 'brick' ? paint('brick', col ?? '#b9795f', 2, { ab: .75 }) : tint(M.block, col ? hex(col) : M.block.c); b.box(x - .21, 0, z - .21, x + .21, h, z + .21, m); b.box(x - .26, h, z - .26, x + .26, h + .09, z + .26, M.cap); b.solid(x - .22, z - .22, x + .22, z + .22, 0, h);
  if (plate) b.box(x - .17, h - .46, z + .21, x + .17, h - .29, z + .235, M.white, { s: cell('sign2', SIGN2.plateA + Math.floor(r() * 4), 4, 8) }); if (post) { b.box(x - .13, h - .82, z + .21, x + .13, h - .60, z + .30, paint('flat', r.pick(['#d8463c', '#5a5e6e', '#3f8f6a', '#c9ccd2']), 1)); b.box(x - .10, h - .67, z + .30, x + .10, h - .645, z + .305, M.black); }
}
// ------------------------------------------------------------------ carport; the car itself is added by the traffic module
export function carport(b, x, z, w, d, r, meta, { car = true, col = null, roofCol = '#e9e3d6', drive = false, type = null } = {}) {
  b.obj(); const m = M.steel, h = 2.35; for (const X of [x - w / 2 + .1, x + w / 2 - .1]) for (const Z of [z - d / 2 + .25, z + d / 2 - .4]) { b.box(X - .05, 0, Z - .05, X + .05, h, Z + .05, m); b.solid(X - .06, Z - .06, X + .06, Z + .06, 0, h); }
  b.box(x - w / 2, h, z - d / 2, x + w / 2, h + .09, z + d / 2, paint('flat', roofCol, 1), { b: paint('planksH', '#b8835f', 1.3) }); b.box(x - w / 2 - .03, h - .05, z + d / 2 - .02, x + w / 2 + .03, h + .13, z + d / 2 + .05, M.trim); b.floor(x - w / 2, z - d / 2, x + w / 2, z + d / 2, .02, paint('concrete', '#d6d1c8', 3)); if (car) meta.cars.push({ x: b.wx(x, z), z: b.wz(x, z), y: b.Y + .02, yaw: b.yaw + (r.chance(.75) ? 0 : Math.PI), col, drive, type });
}
export function shed(b, x, z, w, d, h, r, yaw = 0) { b.at(x, 0, z, yaw, () => { b.obj(); const c = r.pick(['#8fae9b', '#c9b99a', '#9fb4c6', '#b7b2a8']); b.box(-w / 2, 0, -d / 2, w / 2, h, d / 2, paint('corr', c, 1.5, { ab: .7 }), { t: false }); b.lean(-w / 2, -d / 2 - .1, w / 2, d / 2 + .2, h + .22, h, paint('corr', mulc(hex(c), .75), 1.5), { th: .05, og: .1 }); b.at(0, 0, d / 2, 0, () => door(b, 0, .05, w * .6, h - .3, DOOR.shutter, r, { step: false, fr: '#8a8c96' })); b.solid(-w / 2, -d / 2, w / 2, d / 2, 0, h); }); }
export function bikeProp(b, x, z, yaw, meta, col) { meta.bikes.push({ x: b.wx(x, z), z: b.wz(x, z), y: b.Y + .02, yaw: b.yaw + yaw, col }); }

// ------------------------------------------------------------------ the house itself. Front is +z; footprint x0..x1, z0..z1
function dress(b, x0, x1, z0, z1, floors, r, o) {
  const w = x1 - x0, d = z1 - z0, { fr, hood, H1 = 2.85, style } = o, kinds = [WIN.plain, WIN.curtain, WIN.lace, WIN.plain, WIN.curtain, WIN.plant];
  const face = (x, z, yaw, L, f) => b.at(x, 0, z, yaw, () => f(L));
  // front
  face((x0 + x1) / 2, z1, 0, w, L => {
    const dx = o.doorX ?? (r.chance(.5) ? -1 : 1) * (L / 2 - .95); o.outDoor = dx + (x0 + x1) / 2;
    door(b, dx, .28, 1.0, 2.05, r.pick([DOOR.wood, DOOR.lattice, DOOR.wood, DOOR.metal, DOOR.blue]), r, { canopy: o.noCanopy ? null : hood ?? tint(paint('roofMetal', '#8a5a48', 1.8), o.roofC), fr: o.fr2 }); lamp(b, dx + .72, 2.0); if (r.chance(.6)) meter(b, dx - .85, 1.3);
    const room = L - 2.0, sx = dx > 0 ? -1 : 1, cx = sx * (L / 2 - room / 2 - .15); if (room > 2.2) win(b, cx, .42, Math.min(room - .5, r.range(2.0, 3.0)), 1.95, r.pick([WIN.tall, WIN.tallCurtain, WIN.lace, WIN.lattice]), r, { fr, hood: r.chance(.4) ? hood : null, shut: r.chance(.4) ? sx : 0 });
    if (r.chance(.5)) planter(b, dx + (dx > 0 ? -1 : 1) * .95, .5, r);
  });
  if (floors > 1 && !o.setback) upper(b, x0, x1, z0, z1, H1, r, o, face, kinds);
  // sides
  for (const [x, yaw] of [[x1, Math.PI / 2], [x0, -Math.PI / 2]]) face(x, (z0 + z1) / 2, yaw, d, L => {
    const n = Math.max(1, Math.round(L / 3.4)); for (let i = 0; i < n; i++) { const X = (i + .5) / n * L - L / 2 + r.range(-.3, .3); if (r.chance(.78)) { const small = r.chance(.45); win(b, X, small ? 1.35 : .95, small ? .8 : 1.5, small ? .62 : 1.15, small ? WIN.frost : r.pick(kinds), r, { fr, hood: r.chance(.3) ? hood : null, bars: small && r.chance(.4) }); } }
    if (r.chance(.6)) ac(b, L / 2 - .9); if (r.chance(.3)) { b.obj(); for (const q of [0, .42]) b.cyl(-L / 2 + .7 + q, 0, .28, .17, .17, 1.15, 9, paint('flat', '#c9cdd3', 1, { ab: .8 })); }
  });
  face((x0 + x1) / 2, z0, Math.PI, w, L => { win(b, -L * .22, 1.15, 1.4, .8, WIN.plain, r, { fr }); if (L > 5) win(b, L * .25, 1.4, .8, .6, WIN.frost, r, { fr, bars: true }); if (r.chance(.6)) meter(b, L * .05, 1.2); ac(b, L * .02 + .9); });
}
function upper(b, x0, x1, z0, z1, y, r, o, face, kinds) {
  const w = x1 - x0, d = z1 - z0, { fr, hood } = o;
  face((x0 + x1) / 2, z1, 0, w, L => {
    if (o.balcony) { const bw = Math.min(L - .6, r.range(3, 4.6)), cx = r.range(-1, 1) * (L - bw) / 2 * .8; win(b, cx - bw * .2, y + .22, bw * .46, 1.9, WIN.tallCurtain, r, { fr }); win(b, cx + bw * .3, y + .22, bw * .3, 1.9, WIN.tall, r, { fr }); balcony(b, cx - bw / 2, cx + bw / 2, y + .1, 1.15, r, { col: r.pick(['#f2eee4', '#cfe0ea', '#e9d9c4', '#8fae9b']), solid: r.chance(.4) }); if (r.chance(.65)) b.at(cx, y + .1, .78, 0, () => laundry(b, -bw / 2 + .1, bw / 2 - .1, 1.75, 0, r, { poles: false })); else if (r.chance(.6)) { b.obj(); b.quad([cx - .7, y + .35, 1.2], [cx + .5, y + .35, 1.2], [cx + .5, y + 1.12, 1.19], [cx - .7, y + 1.12, 1.19], cell('cloth', CLOTH.futon, 4, 4, { fl: 9, cut: 1 }), { ao: [.6, .6, 1, 1] }); } }
    else { const n = L > 5.4 ? 2 : 1; for (let i = 0; i < n; i++) { const X = n === 1 ? r.range(-.4, .4) : (i ? 1 : -1) * L * .235; win(b, X, y + .85, r.range(1.5, 1.9), 1.2, r.pick(kinds), r, { fr, hood: o.hoods ? hood : null, shut: r.chance(.4) ? (i ? 1 : -1) : 0, box: r.chance(.22) }); } }
  });
  for (const [x, yaw] of [[x1, Math.PI / 2], [x0, -Math.PI / 2]]) face(x, (z0 + z1) / 2, yaw, d, L => { const n = L > 5 && r.chance(.6) ? 2 : 1; for (let i = 0; i < n; i++) { const X = n === 1 ? r.range(-.8, .8) : (i ? 1 : -1) * L * .24; const sm = r.chance(.35); win(b, X, y + (sm ? 1.1 : .9), sm ? .75 : 1.45, sm ? .7 : 1.1, sm ? WIN.frost : r.pick(kinds), r, { fr, hood: o.hoods ? hood : null }); } });
  face((x0 + x1) / 2, z0, Math.PI, w, L => { win(b, -L * .24, y + .95, 1.4, 1.05, r.pick(kinds), r, { fr }); if (L > 5) win(b, L * .24, y + 1.1, .8, .7, WIN.frost, r, { fr }); });
}
const ROOF = { metal: c => paint('roofMetal', c, 1.8), tile: c => paint('roofTile', c, 1.9), slate: c => paint('roofSlate', c, 1.9) };
export function pickStyle(r) {
  const wood = r.chance(.24), wall = wood ? paint(r.chance(.6) ? 'planksV' : 'planksH', r.pick(C.woods), 2.3, { ab: .74 }) : paint('plaster', r.pick(C.walls), 3.2, { ab: .80 }), roofC = hex(r.pick(C.roofs)), rk = r.pick(['metal', 'tile', 'tile', 'slate']);
  return { wall, wall2: wood && r.chance(.6) ? paint('plaster', '#eee6d8', 3, { ab: .8 }) : wall, roof: ROOF[rk](jitter(roofC, r, .04)), roofC, fr: wood ? r.pick(['#7c4b3b', '#e9e2d4']) : r.pick(C.frames), fr2: r.pick(['#6e4a3a', '#8a8d98', '#e8e2d6']), edge: paint('flat', r.pick(['#f6f2ea', '#f6f2ea', '#e6dccb', '#7a5546', '#dfe3e6']), 1), skirt: !wood && r.chance(.3) ? paint(r.pick(['brick', 'planksV', 'planksH']), r.pick(['#c98a68', '#a8754f', '#b9a28c', '#8c6a5a']), 2.3, { ab: .75 }) : null };
}
export function body(b, x0, z0, x1, z1, h, st, { skirtH = 2.85, y = 0 } = {}) {
  b.obj(); b.box(x0 - .06, y, z0 - .06, x1 + .06, y + .28, z1 + .06, M.conc); if (st.skirt && y < .1) { b.box(x0, y + .28, z0, x1, skirtH, z1, st.skirt, { t: false, b: false }); b.box(x0 - .03, skirtH - .07, z0 - .03, x1 + .03, skirtH + .07, z1 + .03, st.edge); b.box(x0, skirtH, z0, x1, h, z1, st.wall, { t: false, b: false }); } else b.box(x0, y + (y < .1 ? .28 : 0), z0, x1, h, z1, st.wall, { t: false, b: false });
  for (const [X, Z] of [[x0 - .06, z1 + .05], [x1 + .06, z0 - .05]]) pipe(b, X, Z, y, h - .15);
}
export const VENT = cell('door', DOOR.vent);
export function house(b, w, d, r, meta, o = {}) {
  const st = o.st ?? pickStyle(r), rf = { edge: st.edge, wall: st.wall2, vent: r.chance(.8) ? VENT : null }, hood = tint(paint('roofMetal', '#888888', 1.4), mulc(st.roofC, .92)), type = o.type ?? r.pick(['gable', 'gable', 'gable', 'step', 'step', 'hip', 'bung', 'flat']);
  const D = { fr: st.fr, fr2: st.fr2, hood, roofC: st.roofC, hoods: r.chance(.4), balcony: r.chance(.42), doorX: o.doorX };
  const x0 = -w / 2, x1 = w / 2, z0 = -d / 2, z1 = d / 2;
  if (type === 'bung') {
    const h = 3.0; body(b, x0, z0, x1, z1, h, st); dress(b, x0, x1, z0, z1, 1, r, D); r.chance(.5) ? b.hip(x0, z0, x1, z1, h, d * .30, st.roof, { ov: .85, edge: st.edge }) : b.gable(x0, z0, x1, z1, h, d * .27, st.roof, { ...rf, axis: 'x', ov: .85, og: .7 }); antenna(b, r.range(-1.5, 1.5), h + d * .27, 0, r); b.solid(x0, z0, x1, z1, 0, 4);
  } else if (type === 'flat') {
    const h = r.chance(.35) ? 8.4 : 5.7; body(b, x0, z0, x1, z1, h, st); dress(b, x0, x1, z0, z1, 2, r, D); if (h > 7) b.at(0, 0, 0, 0, () => upper(b, x0, x1, z0, z1, 5.6, r, D, (x, z, yaw, L, f) => b.at(x, 0, z, yaw, () => f(L)), [WIN.plain, WIN.curtain]));
    b.obj(); b.box(x0 - .12, h, z0 - .12, x1 + .12, h + .16, z1 + .12, st.edge); b.box(x0, h + .16, z1 - .14, x1, h + .72, z1, st.wall); b.box(x0, h + .16, z0, x1, h + .72, z0 + .14, st.wall); b.box(x0, h + .16, z0, x0 + .14, h + .72, z1, st.wall); b.box(x1 - .14, h + .16, z0, x1, h + .72, z1, st.wall); b.cyl(x0 + 1.4, h + .5, z0 + 1.3, .65, .65, 1.1, 12, paint('flat', '#cfe3ec', 1)); for (const [a, c] of [[.9, .9], [1.9, .9], [.9, 1.8], [1.9, 1.8]]) b.tube([x0 + a, h, z0 + c], [x0 + a, h + .5, z0 + c], .04, .04, 4, M.steel); if (r.chance(.6)) b.at(1, h + .16, .4, 0, () => laundry(b, -1.7, 1.9, 1.7, 0, r)); antenna(b, x1 - 1, h, z0 + 1, r); b.solid(x0, z0, x1, z1, 0, h);
  } else if (type === 'step') {                                     // wide ground floor, smaller upper floor, skirt roof between
    const h1 = 2.95, h2 = 5.75, in_ = [r.range(.5, 1.1), r.range(.9, 1.5), r.range(.4, 1.0), r.range(.2, .5)], a0 = x0 + in_[0], a1 = x1 - in_[2], c0 = z0 + in_[3], c1 = z1 - in_[1]; body(b, x0, z0, x1, z1, h1, st); dress(b, x0, x1, z0, z1, 2, r, { ...D, setback: true });
    const slope = .46, k = Math.max(in_[1], .9), yh = h1 + (k) * slope; b.lean(a0, c1, a1, z1 + .6, h1 + (z1 - c1) * slope, h1 - .6 * slope, st.roof, { edge: st.edge, og: a0 - x0 + .5 });
    for (const [s, X, A] of [[-1, x0, a0], [1, x1, a1]]) b.at(A, 0, (z0 + z1) / 2, s * Math.PI / 2, () => b.lean(-(z1 - z0) / 2, 0, (z1 - z0) / 2, Math.abs(X - A) + .5, h1 + Math.abs(X - A) * slope, h1 - .5 * slope, st.roof, { edge: st.edge, og: .02 }));
    b.obj(); b.box(a0, h1 - .1, c0, a1, h2, c1, st.wall, { t: false, b: false }); upper(b, a0, a1, c0, c1, 3.2, r, { ...D, balcony: false }, (x, z, yaw, L, f) => b.at(x, 0, z, yaw, () => f(L)), [WIN.plain, WIN.curtain, WIN.lace, WIN.lattice]);
    r.chance(.45) ? b.hip(a0, c0, a1, c1, h2, (c1 - c0) * .30, st.roof, { ov: .75, edge: st.edge }) : b.gable(a0, c0, a1, c1, h2, Math.min(a1 - a0, c1 - c0) * .30, st.roof, { ...rf, axis: r.chance(.5) ? 'z' : 'x', ov: .7, og: .6 }); antenna(b, 0, h2 + 1.1, (c0 + c1) / 2, r); b.solid(x0, z0, x1, z1, 0, 3.2).solid(a0, c0, a1, c1, 3.2, 6);
  } else {                                                          // two full floors, often with a low wing
    const wing = w > 7.4 && r.chance(.6), s = r.sign(), ww = wing ? r.range(2.3, 3.0) : 0, m0 = s > 0 ? x0 : x0 + ww, m1 = s > 0 ? x1 - ww : x1, h = 5.7; body(b, m0, z0, m1, z1, h, st); dress(b, m0, m1, z0, z1, 2, r, { ...D, doorX: D.doorX !== undefined ? clamp(D.doorX - (m0 + m1) / 2, m0 - (m0 + m1) / 2 + .8, m1 - (m0 + m1) / 2 - .8) : undefined });
    type === 'hip' ? b.hip(m0, z0, m1, z1, h, Math.min(m1 - m0, d) * .30, st.roof, { ov: .7, edge: st.edge }) : b.gable(m0, z0, m1, z1, h, Math.min(m1 - m0, d) * r.range(.28, .40), st.roof, { ...rf, axis: r.chance(.55) ? 'z' : 'x', ov: .65, og: .55 });
    if (wing) { const a0 = s > 0 ? m1 : x0, a1 = s > 0 ? x1 : m0, c0 = z0 + .5, c1 = z1 - r.range(0, .9); body(b, a0, c0, a1, c1, 2.8, st); b.at(a0 === m1 ? a1 : a0, 0, (c0 + c1) / 2, s * Math.PI / 2, () => { win(b, .2, .9, 1.5, 1.1, WIN.curtain, r, { fr: st.fr, hood }); }); b.at((a0 + a1) / 2, 0, c1, 0, () => win(b, 0, .85, Math.min(1.7, ww - .6), 1.25, WIN.lace, r, { fr: st.fr })); b.at(s > 0 ? m1 : m0, 0, (c0 + c1) / 2, s * Math.PI / 2, () => b.lean(-(c1 - c0) / 2, 0, (c1 - c0) / 2, ww + .45, 3.75, 2.8, st.roof, { edge: st.edge, og: .35 })); b.solid(a0, c0, a1, c1, 0, 3.4); }
    if (!D.balcony && r.chance(.4)) b.lean(m0, z1, m1, z1 + .95, 3.15, 2.82, st.roof, { edge: st.edge, og: .1, th: .08 }); antenna(b, (m0 + m1) / 2, h + 1.2, 0, r); b.solid(m0, z0, m1, z1, 0, h);
  } return st;
}
// ------------------------------------------------------------------ one plot: yard, wall, gate, house. Street side is +z
export function plot(b, w, d, r, meta, o = {}) {
  const x0 = -w / 2, x1 = w / 2, z0 = -d / 2, z1 = d / 2, y = .05, port = o.port ?? (w > 11.5 && r.chance(.36)), side = r.sign();
  const yard = r.pick([M.grass, M.grass, M.dirt, M.gravel]); b.obj(); b.floor(x0, z0, x1, z1, y, tint(yard, jitter([1, 1, 1], r, .04)));
  const hw = Math.min(w - (port ? 3.9 : 2.0), r.range(7.6, 9.6)), hd = Math.min(d - 4.2, r.range(6.2, 7.8)), hx = port ? -side * ((w - hw) / 2 - .75) : r.range(-1, 1) * Math.max(0, (w - hw) / 2 - 1.0), hz = z0 + hd / 2 + r.range(.75, 1.05), front = hz + hd / 2;
  const gx = clamp(hx + r.sign() * (hw / 2 - 1), x0 + 1.6, x1 - 1.6), gate = port && Math.abs(gx - side * (w / 2 - 1.7)) < 2.8 ? clamp(hx - side * (hw / 2 - 1), x0 + 1.6, x1 - 1.6) : gx, st = b.at(hx, y, hz, 0, () => { meta.st = house(b, hw, hd, r, meta, { ...o, doorX: gate - hx }); });
  // front boundary
  const kind = o.wall ?? r.pick(['block', 'block', 'block', 'block', 'hedge', 'plaster', 'wood', 'iron', 'brick']), h = kind === 'iron' ? 1.3 : kind === 'hedge' ? 1.35 : r.range(1.4, 1.75), zf = z1 - .12, gw = 1.45, run = (a, c) => { if (c - a < .2) return; kind === 'hedge' ? hedge(b, a, zf - .15, c, zf - .15, h, r) : blockWall(b, a, zf, c, zf, h, r, { kind, col: kind === 'plaster' ? r.pick(['#efe6d2', '#e3d6c4', '#d8ddd4']) : null }); };
  const px0 = side > 0 ? x1 - 3.45 : x0 + .1, px1 = side > 0 ? x1 - .1 : x0 + 3.45; const cuts = [[gate - gw / 2, gate + gw / 2]]; if (port) cuts.push([px0, px1]); cuts.sort((p, q) => p[0] - q[0]); let X = x0; for (const [a, c] of cuts) { run(X, a - .2); X = c + .2; } run(X, x1);
  const pk = kind === 'plaster' || kind === 'brick' ? kind : 'block'; pillar(b, gate - gw / 2 - .2, zf, h + .18, r, { kind: pk }); pillar(b, gate + gw / 2 + .2, zf, h + .18, r, { plate: false, post: false, kind: pk });
  if (r.chance(.6)) { b.obj(); const m = paint('flat', r.pick(['#4d5262', '#7c4b3b', '#3f7d66', '#e6e3dc']), 1), open = r.range(.9, 1.5); b.at(gate - gw / 2, 0, zf, -open, () => { b.box(.02, .08, -.02, gw - .1, .14, .02, m); b.box(.02, 1.05, -.02, gw - .1, 1.12, .02, m); for (let i = 0; i <= 8; i++) b.box(.02 + i * (gw - .14) / 8, .08, -.012, .05 + i * (gw - .14) / 8, 1.1, .012, m); }); }
  // path, plants, washing
  for (let z = front + 1.0; z < zf - .2; z += .72) { b.obj(); b.box(gate - .42 + r.range(-.08, .08), y, z, gate + .42 + r.range(-.08, .08), y + .06, z + .58, tint(M.flag, [.95, .94, .92])); }
  if (port) carport(b, (px0 + px1) / 2, z1 - 2.95, 3.3, 5.5, r, meta); const fz = [front + 1.2, zf - .75]; if (fz[1] > fz[0] + .2) {
    const spots = []; for (let i = 0; i < 6; i++) { const x = r.range(x0 + .9, x1 - .9); if (Math.abs(x - gate) < 1.35 || (port && x > px0 - .7 && x < px1 + .7) || spots.some(q => Math.abs(q - x) < 1.3)) continue; spots.push(x); const z = zf - .85, k = r(); if (k < .30) tree(b, x, z - .1, r, { kind: 'pine', s: r.range(.75, .95), y }); else if (k < .44) tree(b, x, z - .4, r, { kind: r.pick(['maple', 'broad', 'maple']), s: r.range(.62, .82), y }); else if (k < .52) tree(b, x, z, r, { kind: 'cypress', s: r.range(.8, 1.1), y }); else if (k < .86) bush(b, x, z, r.range(.55, .85), r, null, y); else flower(b, x, z, r.range(.5, .62), 2, y); }
    if (r.chance(.4) && !port) { const lx = hx + (gate > hx ? -1 : 1) * 1.6; laundry(b, clamp(lx - 1.6, x0 + .6, x1 - 3.8), clamp(lx - 1.6, x0 + .6, x1 - 3.8) + 3.2, 1.85, front + 1.55, r); }
  }
  for (const sx of [x0 + .5, x1 - .5]) if (r.chance(.45)) bush(b, sx, r.range(z0 + 1, front), r.range(.4, .7), r, null, y); if (r.chance(.22)) shed(b, side * -(w / 2 - .95), z0 + 1.1, 1.5, 1.3, 1.95, r); weeds(b, x0 + .2, zf - .32, x1 - .2, zf - .32, 7, r, y); if (r.chance(.35)) bikeProp(b, gate + (r.chance(.5) ? .95 : -.95), front + 1.25, Math.PI / 2 + r.range(-.2, .2), meta, r.pick(['#d8463c', '#3f7fc4', '#4d9a6a', '#e9e4da', '#f0b43c']));
  meta.homes.push({ x: b.wx(gate, z1 + .7), z: b.wz(gate, z1 + .7) }); return st;
}
// small two-floor flats with an outside stair
export function flats(b, w, d, r, meta) {
  const st = pickStyle(r), x0 = -w / 2, x1 = w / 2, z0 = -d / 2, z1 = d / 2, hd = Math.min(6.2, d - 3.4), hz = z0 + hd / 2 + .8, hw = w - 2.6; b.obj(); b.floor(x0, z0, x1, z1, .05, M.gravel);
  b.at(-.5, .05, hz, 0, () => { const a0 = -hw / 2, a1 = hw / 2, c0 = -hd / 2, c1 = hd / 2, h = 5.6, n = Math.max(2, Math.floor(hw / 3)); body(b, a0, c0, a1, c1, h, st); for (const y of [0, 2.85]) b.at(0, y, c1, 0, () => { for (let i = 0; i < n; i++) { const X = a0 + (i + .5) * hw / n; door(b, X - .55, .18, .85, 2.0, DOOR.metal, r, { step: false, fr: '#8a8d98' }); win(b, X + .7, 1.0, .9, .85, WIN.frost, r, { fr: st.fr, bars: true }); lamp(b, X - .55, 2.35); } }); b.obj(); b.box(a0, 2.70, c1, a1 + .9, 2.85, c1 + 1.2, M.conc); balconyRail(b, a0, a1 + .9, 2.85, c1 + 1.16, '#7d8b9c'); for (let i = 0; i <= n; i++) { const X = lerp(a0 + .06, a1 - .06, i / n); b.box(X - .05, 0, c1 + 1.06, X + .05, 5.3, c1 + 1.16, M.steel); } for (let i = 0; i < 12; i++) { const y = (i + 1) * 2.85 / 12, X = a1 + .92, z = c1 + 1.2 - 3.4 + i * 0 + (11 - i) * -.0; b.box(X, y - .06, c1 - 2.2 + i * .28, X + .85, y, c1 - 2.2 + i * .28 + .3, M.steel); } b.at(0, 0, c0, Math.PI, () => { for (const y of [0, 2.85]) for (let i = 0; i < n; i++) { const X = a0 + (i + .5) * hw / n; win(b, X, y + .35, 1.7, 1.85, WIN.tallCurtain, r, { fr: st.fr }); if (y) balconyRail(b, X - 1.1, X + 1.1, y + .1, .8, '#7d8b9c'); } }); b.gable(a0, c0, a1, c1 + 1.0, h, 1.5, st.roof, { axis: 'x', edge: st.edge, wall: st.wall, ov: .3, og: .35 }); b.solid(a0, c0, a1, c1, 0, 6); });
  blockWall(b, x0, z1 - .12, -1.2, z1 - .12, 1.0, r); blockWall(b, 1.2, z1 - .12, x1, z1 - .12, 1.0, r); for (let i = 0; i < 4; i++) bikeProp(b, x0 + 1 + i * .7, z1 - 1.3, 0, meta, r.pick(['#d8463c', '#3f7fc4', '#4d9a6a', '#e9e4da'])); for (const X of [-1.7, 1.7]) bush(b, X, z1 - .7, .5, r, null, .05); meta.homes.push({ x: b.wx(0, z1 + .7), z: b.wz(0, z1 + .7) });
}
export const balconyRail = fine((b, x0, x1, y, z, col, h = .95) => { const m = paint('flat', col, 1), n = Math.round((x1 - x0) / .16); b.box(x0, y + h - .05, z - .03, x1, y + h, z + .03, m); b.box(x0, y + .06, z - .02, x1, y + .1, z + .02, m); for (let i = 0; i <= n; i++) { const X = lerp(x0, x1, i / n); b.box(X - .012, y, z - .012, X + .012, y + h, z + .012, m, { n: false }); } });

// ------------------------------------------------------------------ rows of plots. f = frontage side: 1 south, -1 north
export function lotRow(b, x0, x1, z0, z1, f, r, meta, { special = {}, width = 13.4, start = 0 } = {}) {
  const L = x1 - x0, n = Math.max(1, Math.round(L / width)), w = L / n, d = z1 - z0; for (let i = 0; i < n; i++) { const cx = x0 + (i + .5) * w, cz = (z0 + z1) / 2, sp = special[start + i]; b.at(cx, 0, cz, f > 0 ? 0 : Math.PI, () => sp ? sp(b, w, d, r, meta) : r.chance(.09) && w > 11 ? flats(b, w, d, r, meta) : plot(b, w, d, r, meta)); if (i) b.at(0, 0, 0, 0, () => 0).at(x0 + i * w, 0, cz, 0, () => blockWall(b, 0, -d / 2 + .1, 0, d / 2 - .3, r.range(1.25, 1.6), r, { kind: r.pick(['block', 'block', 'block', 'wood']) })); }
  return n;
}
export function lotCol(b, x0, x1, z0, z1, face, r, meta, { width = 13.8 } = {}) {              // plots along a north-south street; face 1 = east
  const L = z1 - z0, n = Math.max(1, Math.round(L / width)), w = L / n, d = x1 - x0; for (let i = 0; i < n; i++) { const cz = z0 + (i + .5) * w; b.at((x0 + x1) / 2, 0, cz, face * Math.PI / 2, () => r.chance(.10) ? flats(b, w, d, r, meta) : plot(b, w, d, r, meta)); b.at((x0 + x1) / 2, 0, z0 + i * w, 0, () => blockWall(b, -d / 2 + .3, 0, d / 2 - .3, 0, 1.4, r)); } b.at((x0 + x1) / 2, 0, z1, 0, () => blockWall(b, -d / 2 + .2, 0, d / 2 - .2, 0, 1.4, r));
  const bx = face > 0 ? x0 + .08 : x1 - .08; b.at(bx, 0, (z0 + z1) / 2, 0, () => blockWall(b, 0, -L / 2, 0, L / 2, 1.5, r));
}
export function cellLots(b, x0, x1, z0, z1, r, meta, { special = {}, single = null } = {}) {
  if (single) { lotRow(b, x0, x1, z0, z1, single === 's' ? 1 : -1, r, meta, { special }); const bz = single === 's' ? z0 + .08 : z1 - .08; b.at((x0 + x1) / 2, 0, bz, 0, () => blockWall(b, -(x1 - x0) / 2, 0, (x1 - x0) / 2, 0, 1.5, r)); }
  else { const zm = (z0 + z1) / 2, n = lotRow(b, x0, x1, z0, zm, -1, r, meta, { special }); lotRow(b, x0, x1, zm, z1, 1, r, meta, { special, start: n }); b.at((x0 + x1) / 2, 0, zm, 0, () => blockWall(b, -(x1 - x0) / 2, 0, (x1 - x0) / 2, 0, 1.55, r)); }
  for (const X of [x0 + .08, x1 - .08]) b.at(X, 0, (z0 + z1) / 2, 0, () => blockWall(b, 0, -(z1 - z0) / 2, 0, (z1 - z0) / 2, 1.55, r));
}
