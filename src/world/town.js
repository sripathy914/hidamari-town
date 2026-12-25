// Puts the whole town together and collects what the living part needs (gates, seats, signals, lamps, parked cars...).
import { Build, paint, cell, tint } from './build.js';
import { T, SHOP, CLOTH, WIN, DOOR, SIGN2 } from '../paint/layers.js';
import { rng, hex, clamp, lerp, hypot, TAU, smooth } from '../core/util.js';
import * as P from './plan.js';
import { WORLD } from '../render/engine.js';
import { M, C, plot, house, cellLots, lotCol, blockWall, pillar, body, win, door, lamp, VENT, bikeProp, balconyRail, meter, ac } from './houses.js';
import { roads, blockBase, lanes, avenue, busStop, bench, vending, mailbox, streetLamp, bins, poster, PAVE, ASPH, WH, YE } from './streets.js';
import { SPOTS, arcade, shop, flat, sign, sign2, board, lantern, meshFence, crate } from './landmarks.js';
import { railway, steps, PLAT_Y } from './rail.js';
import { grand, bellHouse } from './grand.js';
import { valley, bridges, hill, fields, south, far } from './land.js';
import { tree, bush, flower, tuft, hedge, puff, weeds, planter } from './nature.js';

const FRONT = { bath: 's', akichi: 's', candy: 's', villa: 'n', kinder: 's', school: 's', post: 'n', clinic: 'n', koban: 'n', super: 'n', site: 's', fire: 'n', danchi: 's', park: 's', eastmix: 'w', fields: 's' };
const YAW = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 };

const special = {
  // the corner house: brown boards, red roof, red car
  home(b, w, d, r, meta) {
    const st = { wall: paint('planksV', '#a4663f', 2.2, { ab: .74 }), wall2: paint('planksV', '#a4663f', 2.2), roof: paint('roofMetal', '#e0393f', 1.8), roofC: hex('#e0393f'), fr: '#f3ebdc', fr2: '#5d3b30', edge: flat('#f6efe2'), skirt: null };
    plot(b, w, d, r, meta, { st, type: 'step', wall: 'block', port: true }); const c = meta.cars[meta.cars.length - 1]; c.col = '#d8332f'; c.type = 'kei'; c.mine = true; meta.home = { x: b.wx(0, d / 2 + 2.2), z: b.wz(0, d / 2 + 2.2), yaw: b.yaw };
  },
  bonsai(b, w, d, r, meta) {
    const X = w / 2, Z = d / 2, st = { wall: paint('plaster', '#f3ead4', 3, { ab: .8 }), wall2: paint('plaster', '#f3ead4', 3), roof: paint('roofTile', '#5a6580', 1.9), roofC: hex('#5a6580'), fr: '#7c4b3b', fr2: '#5d3b30', edge: flat('#7a5546'), skirt: paint('planksV', '#8c5e44', 2, { ab: .75 }) };
    b.floor(-X, -Z, X, Z, .05, M.gravel); b.at(.4, .05, -Z + 4.4, 0, () => house(b, 9, 6.4, r, meta, { st, type: 'bung' })); blockWall(b, -X, Z - .12, -1.6, Z - .12, 1.5, r, { kind: 'plaster', col: '#efe6d2' }); blockWall(b, .6, Z - .12, X, Z - .12, 1.5, r, { kind: 'plaster', col: '#efe6d2' }); pillar(b, -1.7, Z - .12, 1.8, r, { kind: 'plaster' }); pillar(b, .7, Z - .12, 1.8, r, { kind: 'plaster', plate: false, post: false });
    for (const [z, h] of [[Z - 1.5, .7], [Z - 2.7, .45]]) for (const s of [-1, 1]) { const x0 = s < 0 ? -X + .6 : 1.3, x1 = s < 0 ? -2.0 : X - .5; b.obj(); b.box(x0, h - .06, z - .3, x1, h, z + .3, paint('planksH', '#a87a58', 1.2)); for (const x of [x0 + .2, x1 - .2]) b.box(x - .05, 0, z - .25, x + .05, h - .06, z + .25, flat('#7a523d')); b.solid(x0, z - .3, x1, z + .3, 0, h); const n = Math.floor((x1 - x0) / .82); for (let i = 0; i < n; i++) { const x = x0 + .45 + i * .82; b.obj(); b.box(x - .22, h, z - .15, x + .22, h + .15, z + .15, flat(r.pick(['#4f7a94', '#a85a40', '#6d6470', '#3f7d66']))); const k = r(); if (k < .6) { let px = x, py = h + .15; for (let q = 0; q < 3; q++) { const nx = px + r.range(-.12, .12), ny = py + .13; b.tube([px, py, z], [nx, ny, z], .035 - q * .008, .028 - q * .008, 5, flat('#6e5145')); px = nx; py = ny; puff(b, px + r.range(-.12, .12), py + .02, z + r.range(-.06, .06), .15, hex('#4c9a55'), r, { sq: .5, H: .3, t: T.leafB, v: [0, 3], dens: .8, size: .62, sway: .05 }); } } else if (k < .8) puff(b, x, h + .36, z, .2, hex('#d9683c'), r, { H: .4, dens: .9, sway: .05 }); else flower(b, x, z, .2, 2, h + .14); } }
    tree(b, -X + 2, .6, r, { kind: 'pine', s: 1.15 }); tree(b, X - 1.8, .4, r, { kind: 'maple', s: .8, col: '#d9683c' }); b.at(X - 3.6, 0, 1.2, 0, () => { b.obj(); for (const [x, z, q] of [[0, 0, .5], [.8, .3, .35], [-.6, .4, .3]]) b.ball(x, q * .3, z, q, q * .8, q * .85, 8, M.stone); }); meta.homes.push({ x: b.wx(-.5, Z + .7), z: b.wz(-.5, Z + .7) }); meta.gardener = { x: b.wx(-3.6, Z - 3.6), z: b.wz(-3.6, Z - 3.6), yaw: b.yaw };
  },
};
function plaza(b, r, meta) {                                                                       // west: station, east: Station Avenue. world coordinates
  const x0 = -229, x1 = -186, z0 = -4, z1 = 89; for (let z = z0; z < z1; z += 31) b.at((x0 + x1) / 2, 0, z + 15.5, 0, () => { b.id = 4; b.floor(-21.5, -15.5, 21.5, 15.5, .04, PAVE); });
  // the station: long wooden hall with a clock gable, open passage through the middle
  b.at(-223.6, .04, 32, Math.PI / 2, () => {
    const wall = paint('plaster', '#fbf1da', 3, { ab: .82 }), wood = paint('planksV', '#9b6a48', 2, { ab: .75 }), roof = paint('roofTile', '#c9493d', 2), D = 5.0, W = 11.5, g = 3.0; const dark = flat('#7a4f3b');
    for (const s of [-1, 1]) { const a = s > 0 ? g : -W, c = s > 0 ? W : -g; b.obj(); b.box(a, 0, -D, c, 1.15, D, wood, { t: false }); b.box(a, 1.15, -D, c, 4.2, D, wall, { t: false }); b.box(a - .03, 1.12, -D - .03, c + .03, 1.24, D + .03, dark); b.solid(a, -D, c, D, 0, 6); for (const X of [a, c]) for (const Z of [-D, D]) b.box(X - .1, 0, Z - .1, X + .1, 4.2, Z + .1, dark); }
    b.gable(-W, -D, W, D, 4.2, 2.7, roof, { axis: 'x', ov: 1.1, og: .8, wall, edge: dark, vent: VENT }); b.box(-g, 3.3, -D, g, 4.2, D, wall, { t: false, b: M.under });
    // clock gable over the entrance
    b.obj(); b.box(-g - .3, 4.0, D - 1.2, g + .3, 6.2, D + .5, wall, { t: false }); b.gable(-g - .3, -1, g + .3, D + .5, 6.2, 2.1, roof, { axis: 'z', ov: .6, og: .7, wall, edge: dark }); b.at(0, 0, D + .5, 0, () => { b.obj(); b.tube([0, 6.55, 0], [0, 6.55, .16], .78, .78, 22, dark, true); meta.clocks.push({ x: b.wx(0, .2), y: b.Y + 6.55, z: b.wz(0, .2), yaw: b.yaw, r: .68, face: true }); board(b, 0, 4.35, .22, 4.6, 1.15, sign(16), .18); for (const s of [-1, 1]) lantern(b, s * 2.75, 2.7, .35, 1.0, '#fff0cc'); });
    b.lean(-W, D, W, D + 2.6, 3.95, 3.25, roof, { og: .4, edge: dark }); for (const X of [-W + .3, -7.2, -g - .1, g + .1, 7.2, W - .3]) { b.box(X - .09, 0, D + 2.2, X + .09, 3.3, D + 2.38, dark); b.solid(X - .1, D + 2.2, X + .1, D + 2.4, 0, 3.3); }
    b.at(0, 0, D, 0, () => { for (const [x, w, k] of [[-9.2, 2.6, WIN.tall], [-5.6, 2.6, WIN.shopfront], [5.6, 2.6, WIN.office], [9.2, 2.6, WIN.tall]]) win(b, x, 1.3, w, 1.7, k, r, { fr: '#7a4f3b', fl: 5 }); b.quad([-4.3, 1.5, .03], [-3.3, 1.5, .03], [-3.3, 2.6, .03], [-4.3, 2.6, .03], sign2(SIGN2.posterA)); b.quad([3.3, 1.5, .03], [4.1, 1.5, .03], [4.1, 2.6, .03], [3.3, 2.6, .03], sign2(SIGN2.board)); bench(b, -7.3, 1.2, 0, r, meta); bench(b, 7.3, 1.2, 0, r, meta); vending(b, 10.6, .6, r, meta, '#d8342e'); vending(b, -10.6, .6, r, meta, '#2f6fc0'); });
    b.at(0, 0, -D, Math.PI, () => { for (const x of [-8.6, -5.4, 5.4, 8.6]) win(b, x, 1.4, 2.0, 1.4, WIN.office, r, { fr: '#7a4f3b', fl: 5 }); });
    // hall: floor, ticket gates, steps up to the platform
    b.id = 4; b.floor(-g, -D, g, D + 2.6, .06, paint('flag', '#efe8dc', 2.4)); for (const X of [-2.2, -.75, .75, 2.2]) { b.obj(); b.box(X - .11, 0, .4, X + .11, 1.0, 2.1, flat('#e3e6e8'), { t: flat('#4f9fd0') }); b.box(X - .12, .75, 2.1, X + .12, .95, 2.14, flat('#35c07a')); b.solid(X - .11, .4, X + .11, 2.1, 0, 1.0); } b.box(-g, 2.75, 1.1, g, 3.15, 1.2, flat('#2f8f6a')); b.quad([-1.6, 2.78, 1.21], [1.6, 2.78, 1.21], [1.6, 3.12, 1.21], [-1.6, 3.12, 1.21], cell('veh', 6, 4, 4, { fl: 6 }));
    steps(b, -g + .02, g - .02, -D + 1.4, -D - .4, .06, PLAT_Y - .04, M.conc, 7); meta.lamps.push([b.wx(0, 0), b.wz(0, 0), 7, 1, 0, 0], [b.wx(-7, D + 1.5), b.wz(-7, D + 1.5), 7, .9], [b.wx(7, D + 1.5), b.wz(7, D + 1.5), 7, .9]);
  });
  // round flower island with a big tree
  b.at(-201, .04, 33, 0, () => { b.obj(); b.cyl(0, 0, 0, 4.2, 4.2, .45, 26, paint('brick', '#c98a68', 2.2, { ab: .75 }), false); b.disc(0, .4, 0, 4.0, 26, paint('grass', '#ffffff', 4)); b.solid(-3.8, -3.8, 3.8, 3.8, 0, .45).solid(-4.2, -1.8, 4.2, 1.8, 0, .45).solid(-1.8, -4.2, 1.8, 4.2, 0, .45); tree(b, 0, 0, r, { kind: 'broad', s: 1.25, col: '#69b340', y: .4 }); for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; flower(b, Math.cos(a) * 3.3, Math.sin(a) * 3.3, .42, 3, .38); } });
  // taxi and bus loop paint, parked taxis
  for (const z of [16, 22, 48, 54]) meta.cars.push({ x: -191.5, z, y: .05, yaw: Math.PI, col: r.pick(['#f2b632', '#3f9a6a']), type: 'taxi' }); b.at(-191.5, 0, 35, 0, () => { b.id = 3; for (const s of [-1, 1]) b.floor(s * 1.5 - .06, -23, s * 1.5 + .06, -9.5, .055, WH), b.floor(s * 1.5 - .06, 9.5, s * 1.5 + .06, 23, .055, WH); });
  // covered bicycle park
  b.at(-222, .04, 62, Math.PI / 2, () => { b.obj(); for (let i = 0; i <= 4; i++) { const x = -8 + i * 4; b.box(x - .05, 0, -1.6, x + .05, 2.6, -1.5, M.steel); b.box(x - .04, 2.3, -1.6, x + .04, 2.4, 1.4, M.steel); } b.lean(-8.3, -1.8, 8.3, 1.6, 2.65, 2.4, paint('corr', '#a9c6d2', 2), { og: .1, th: .05 }); for (let i = 0; i < 22; i++) if (r.chance(.86)) bikeProp(b, -7.5 + i * .7, -.2, Math.PI + r.range(-.05, .05), meta, r.pick(['#d8463c', '#3f7fc4', '#4d9a6a', '#e9e4da', '#f0b43c', '#5a5e6e'])); b.solid(-8.3, -1.7, 8.3, .7, 0, 1.0); });
  // kiosk, phone box, map, clock, flowers
  b.at(-205, .04, 12, Math.PI / 2, () => { b.obj(); b.box(-1.8, 0, -1.3, 1.8, 2.7, 1.1, paint('planksV', '#b87b52', 1.8, { ab: .75 }), { t: false }); b.hip(-1.8, -1.3, 1.8, 1.1, 2.7, .9, paint('roofTile', '#5a6580', 1.8), { ov: .7, edge: flat('#7a5546') }); b.quad([-1.5, 1.0, 1.12], [1.5, 1.0, 1.12], [1.5, 2.2, 1.12], [-1.5, 2.2, 1.12], cell('shop', SHOP.goods, 2, 4, { fl: 5, seed: 3 })); b.box(-1.7, .9, 1.1, 1.7, 1.0, 1.55, flat('#d9b27a')); board(b, 0, 2.28, 1.6, 2.6, .5, sign(28)); b.solid(-1.8, -1.3, 1.8, 1.5, 0, 2.7); meta.shops.push({ x: b.wx(0, .5), z: b.wz(0, .5), yaw: b.yaw, kind: 'kiosk', hidden: true }); });
  b.at(-209, .04, 47, Math.PI / 2, () => { b.obj(); const m = flat('#d8342e'); for (const s of [-1, 1]) for (const t of [-1, 1]) b.box(s * .42 - .04, 0, t * .42 - .04, s * .42 + .04, 2.25, t * .42 + .04, m); b.box(-.5, 2.25, -.5, .5, 2.45, .5, m); b.box(-.46, 0, -.46, .46, .12, .46, m); b.box(-.2, 1.0, -.38, .2, 1.6, -.2, flat('#3fae72')); for (const yaw of [Math.PI / 2, Math.PI, -Math.PI / 2]) b.at(0, 0, 0, yaw, () => b.quad([-.38, .5, .42], [.38, .5, .42], [.38, 2.2, .42], [-.38, 2.2, .42], paint('flat', '#bfe0ec', 1, {}))); b.solid(-.46, -.46, .46, .46, 0, 2.4); });
  b.at(-207, .04, 24, Math.PI / 2, () => { b.obj(); board(b, 0, .9, .06, 2.4, 1.2, sign2(SIGN2.board)); for (const x of [-1.05, 1.05]) b.box(x - .06, 0, -.12, x + .06, 2.2, -.04, flat('#7a523d')); });
  mailbox(b, -209, 42); for (const [x, z, y] of [[-195, 26, -Math.PI / 2], [-195, 41, -Math.PI / 2], [-207, 29, Math.PI / 2], [-207, 37.4, Math.PI / 2]]) bench(b, x, z, y, r, meta, '#4f8f6a'); for (const [x, z] of [[-196, 6], [-214, 6], [-196, 60], [-212, 58]]) b.at(x, .04, z, 0, () => { b.obj(); b.box(-1.6, 0, -.7, 1.6, .5, .7, paint('brick', '#c98a68', 2)); for (let i = 0; i < 9; i++) flower(b, -1.35 + i * .34, r.range(-.3, .3), .36, i % 2 ? 3 : 2, .42); b.solid(-1.6, -.7, 1.6, .7, 0, .5); });
  for (const [x, z] of [[-194, 14], [-194, 52], [-211, 20], [-211, 45]]) streetLamp(b, x, z, x < -200 ? Math.PI / 2 : -Math.PI / 2, meta, .04); for (const [x, z] of [[-189, 2], [-189, 66], [-216, 1], [-204, -1]]) tree(b, x, z, r, { kind: 'gingko', s: .72, col: '#a3c94a' }); meta.birds.push([-206, 33], [-198, 18]);
  // little restaurant row on the south side
  [[SHOP.cafe, 8, CLOTH.awningR], [SHOP.cafe, 6, CLOTH.awningG], [SHOP.goods, 31, CLOTH.awningB], [SHOP.books, 3, CLOTH.awningG]].forEach(([k, s, a], i) => b.at(-223.4 + i * 10.4, .04, 77, Math.PI, () => shop(b, 9.8, 10, r, meta, { kind: k, sign: s, awn: a, lantern: i === 0, goods: i === 2 ? [9, 13] : [] }))); for (let i = 0; i < 4; i++) meta.scooters.push({ x: -224 + i * .9, z: 74.6, yaw: Math.PI, y: .05, col: r.pick(['#d8463c', '#4d9a6a', '#e9e4da', '#3f7fc4']) });
  hedge(b, -228.6, -3.4, -203, -3.4, 1.0, r); hedge(b, -197, -3.4, -186.6, -3.4, 1.0, r); meshFence(b, -229.2, -4, -229.2, 4.6, 1.6, r); meshFence(b, -229.2, 60, -229.2, 89, 1.6, r);
}
export async function buildTown(E, progress = () => {}) {
  const b = new Build(), r = rng(20261225), net = new P.Net(), tick = () => new Promise(f => setTimeout(f, 0));
  const meta = { net, lamps: [], lampsig: [], lampped: [], clocks: [], cars: [], bikes: [], scooters: [], homes: [], shops: [], play: [], seats: [], swings: [], smoke: [], birds: [], fire: [], barriers: [], xlamps: [], staff: [], boats: [], farm: [] };
  const step = async (t, f) => { b.sway = 1; f(); progress(t); await tick(); };
  await step(.08, () => roads(b, r, meta));
  let k = 0; for (const B of P.BLOCKS) await step(.08 + .5 * ++k / P.BLOCKS.length, () => { if (B.n !== 'WP') blockBase(b, B); for (const row of B.rows) for (const c of row.c) {
    const x0 = c.x0, x1 = c.x1, z0 = row.z0, z1 = row.z1, rr = rng(Math.round(x0 * 31 + z0 * 7 + 5000)); if (c.k === 'lots') { const sp = {}; for (const i in c.special ?? {}) sp[i] = special[c.special[i]]; cellLots(b, x0, x1, z0, z1, rr, meta, { special: sp, single: c.single }); }
    else if (c.k === 'col') lotCol(b, x0, x1, z0, z1, c.face, rr, meta); else if (c.k === 'shops') { } else if (c.k === 'plaza') plaza(b, rr, meta);
    else { const f = FRONT[c.k], y = YAW[f], side = f === 'e' || f === 'w', w = side ? z1 - z0 : x1 - x0, d = side ? x1 - x0 : z1 - z0; b.at((x0 + x1) / 2, 0, (z0 + z1) / 2, y, () => (c.k === 'fields' ? fields : SPOTS[c.k])(b, w, d, rr, meta)); }
  } });
  await step(.62, () => { arcade(b, rng(77), meta); lanes(b, rng(78), meta); });
  const near = P.LANES.map(l => [l[0] - (l[0] === l[2] ? l[4] + 1.5 : 8), l[1] - (l[1] === l[3] ? l[4] + 1.5 : 8), l[2] + (l[0] === l[2] ? l[4] + 1.5 : 8), l[3] + (l[1] === l[3] ? l[4] + 1.5 : 8)]);
  const blocked = (x, z) => near.some(n => x > n[0] && x < n[2] && z > n[1] && z < n[3]) || P.ZEBRAS.some(q => hypot(q.x - x, q.z - z) < 7.4 && (q.v ? Math.abs(q.x - x) < 2.6 : Math.abs(q.z - z) < 2.6)) || P.BUS_STOPS.some(s => hypot(s.x - x, s.z - z) < 8.4) || Math.abs(x + 235) < 11 || meta.homes.some(h => hypot(h.x - x, h.z - z) < 1.9) || meta.cars.some(c => { const dx = x - c.x, dz = z - c.z; return hypot(dx, dz) < 9 && Math.abs(dx * Math.cos(c.yaw) - dz * Math.sin(c.yaw)) < 2.3; }) || (x > 111 && x < 134 && z > -6 && z < 0) || (x > 150 && z > -26 && z < 5) || (x > 154 && z < -140) || (Math.abs(x - 34) < 4 && z > -7 && z < 0) || (x > 135 && x < 146 && z < -140) || P.PATHS.some(p => p[0] === p[2] && Math.abs(p[0] - x) < 2.6 && z > Math.min(p[1], p[3]) - 5 && z < Math.max(p[1], p[3]) + 5) || (x < -186 + 1 && x > -190 && z > -6 && z < 92 && Math.abs(z - 32) < 4) || (z > 26 && z < 38 && x > 0 && x < 8 && false);
  await step(.70, () => { avenue(b, rng(79), meta, blocked); P.BUS_STOPS.forEach(s => busStop(b, s, r, meta)); });
  await step(.78, () => railway(b, rng(80), meta));
  await step(.84, () => { valley(b, rng(81), meta, E); bridges(b, rng(82), meta); });
  await step(.90, () => hill(b, rng(83), meta)); await step(.95, () => south(b, rng(84), meta)); await step(.97, () => { grand(b, meta); b.at(P.HILL.x + 9.5, P.HILL.top, P.HILL.z + 4.5, -.7, () => bellHouse(b, meta, 3, { roof: '#4a6a9a' })); });
  const tri = b.tri; b.bake(E); await tick(); const f = new Build(); far(f, rng(85)); f.bake(E, false); E.makeTop(); progress(1); lampMap(E, meta);
  meta.pray = { x: 208.25, z: -198.25, y: P.HILL.top + .75, yaw: Math.PI * .75 }; meta.phone = { x: -209, z: 47 }; meta.vends ??= []; meta.solids = b.solids; meta.decks = b.decks; meta.roofs = b.roofs; meta.tri = [tri, f.tri]; return meta;
}
// every street lamp goes into one top-down picture of light
export function lampMap(E, meta) {
  const N = 1024, a = new Uint8Array(N * N * 4), w = new Float32Array(N * N), c = new Float32Array(N * N), sx = (WORLD.x1 - WORLD.x0) / N, sz = (WORLD.z1 - WORLD.z0) / N;
  for (const [x, z, R, warm, cool = 0] of meta.lamps) { const i0 = Math.max(0, Math.floor((x - R - WORLD.x0) / sx)), i1 = Math.min(N - 1, Math.ceil((x + R - WORLD.x0) / sx)), j0 = Math.max(0, Math.floor((z - R - WORLD.z0) / sz)), j1 = Math.min(N - 1, Math.ceil((z + R - WORLD.z0) / sz)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = hypot(WORLD.x0 + (i + .5) * sx - x, WORLD.z0 + (j + .5) * sz - z) / R; if (d >= 1) continue; const f = (1 - d * d) ** 2; w[j * N + i] += warm * f; c[j * N + i] += cool * f; } }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, x = WORLD.x0 + (i + .5) * sx, z = WORLD.z0 + (j + .5) * sz; a[k * 4] = 255 * (1 - Math.exp(-w[k] * 1.1)); a[k * 4 + 2] = 255 * (1 - Math.exp(-c[k])); const y = P.LAND || (z > 101 && z < 268) || (x > 140 && z < -130) ? P.surfaceY(x, z, 9) : 0; a[k * 4 + 3] = clamp(Math.max(0, y) / 32) * 255; }
  E.setLamps(a, N);
}
