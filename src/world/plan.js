// The plan of Hidamari: roads, rails, river, hill, blocks, named places and the footpath network.
// x = east, z = south, 1 unit = 1 metre.
import { clamp, smooth, lerp, hypot, TAU } from '../core/util.js';

export const RW = 3.6, RH = 6.0, WALK = 4.8, KERB = .12;     // half roadway, half street, pavement centre line, kerb height
export const NODES = { a: [-275, -150], b: [-275, -10], c: [-180, -150], d: [-180, -10], e: [-180, 95], f: [0, -150], g: [0, -10], h: [0, 95], i: [0, 275], j: [150, -150], k: [150, -10], l: [150, 95], m: [150, 275] };
export const EDGES = [['a', 'c', 0], ['c', 'f', 0], ['f', 'j', 0], ['b', 'd', 1], ['d', 'g', 1], ['g', 'k', 1], ['e', 'h', 2], ['h', 'l', 2], ['i', 'm', 3], ['a', 'b', 4], ['c', 'd', 5], ['d', 'e', 5], ['f', 'g', 6], ['g', 'h', 6], ['h', 'i', 6], ['j', 'k', 7], ['k', 'l', 7], ['l', 'm', 7]];
export const STREETS = [['North Avenue', '北大通り'], ['Central Avenue', '中央通り'], ['Riverside Avenue', '土手通り'], ['Rice Field Road', '稲穂街道'], ['Trackside Road', '線路通り'], ['Station Avenue', '駅前通り'], ['Bridge Avenue', '大橋通り'], ['School Avenue', '学校通り']];
export const SIGNALS = ['c', 'd', 'f', 'g', 'h', 'k', 'l'];

// ------------------------------------------------------------------ heights
export const HILL = { x: 205, z: -195, R: 62, H: 26, top: 22 };
export let WATER_Y = -1.75;
// Away from town (src/trips) another land lies under your feet: { h(x, z), water }. null = Hidamari itself.
export let LAND = null;
export const setLand = L => { LAND = L; WATER_Y = L ? L.water : -1.75; };
const PROF = [[120, 0], [134, 2.8], [138, 2.8], [150, -.8], [178, -.8], [181, -3], [207, -3], [210, -.8], [218, -.8], [230, 2.8], [234, 2.8], [248, 0]];
export function valleyY(z) { if (z <= 120 || z >= 248) return 0; let i = 0; while (PROF[i + 1][0] < z) i++; const a = PROF[i], b = PROF[i + 1]; return a[1] === b[1] ? a[1] : lerp(a[1], b[1], smooth(0, 1, (z - a[0]) / (b[0] - a[0])) * .5 + .5 * (z - a[0]) / (b[0] - a[0])); }
export const roadY = z => z < 103 || z > 266 ? 0 : z < 134 ? 3.4 * smooth(103, 134, z) : z > 234 ? 3.4 * (1 - smooth(234, 266, z)) : 3.4;
export const BRIDGES = [0, 150];
// The railway runs under the hill. In front of a portal wall the slope opens into a cutting (kind 1), behind it the hill closes over the tunnel (kind 0).
export const mouth = (x, z) => x > 190 ? z + 155.25 : 167.25 - x;      // metres in front of the nearer portal
export function hillY(x, z, kind = -1) {
  const r = hypot(x - HILL.x, z - HILL.z); if (r >= HILL.R) return 0;
  const bump = 1 + .05 * Math.sin(Math.atan2(z - HILL.z, x - HILL.x) * 5 + 1) * smooth(.95, .5, r / HILL.R) * smooth(.25, .5, r / HILL.R); let h = Math.min(HILL.top, HILL.H * 1.12 * smooth(0, 1, (1 - r / HILL.R) * 1.28) * bump);
  const d = railDist(x, z); if (d > 10) return h; const f = mouth(x, z); if (f < -6) return h; h = lerp(h, Math.min(h, 9.7), smooth(-6, -.6, f) * smooth(10, 5.5, d)); if (kind < 0 ? f > 0 : kind === 1) h *= smooth(3.6, 7.5, d); return h;
}
export function groundY(x, z) {
  if (LAND) return LAND.h(x, z);
  if (x > 140 && z < -130) return hillY(x, z);
  if (z <= 101 || z >= 268) return 0; let y = valleyY(z);
  for (const b of BRIDGES) { const d = Math.abs(x - b); if (d < 14 && (z < 138.5 || z > 229.5)) { const r = roadY(z); if (r > y) y = lerp(r - .02, y, smooth(6.2, 13.5, d)); } }
  for (const b of [-235, 215]) { const d = Math.abs(x - b); if (d < 12 && (z < 138.5 || z > 229.5)) { const r = railYz(z) - .35; if (r > y) y = lerp(r, y, smooth(3, 10, d)); } } return y;
}
const railYz = z => z < 74 || z > 296 ? .3 : z < 132 ? lerp(.3, 3.25, smooth(74, 132, z)) : z > 236 ? lerp(3.25, .3, smooth(236, 296, z)) : 3.25;
// what you stand on: pavements, bridge decks, ground
export function surfaceY(x, z, feet = 0) {
  if (LAND) return LAND.h(x, z);
  for (const b of BRIDGES) if (Math.abs(x - b) < 6.05 && z > 101 && z < 268) { const r = roadY(z) + (Math.abs(x - b) > RW ? KERB : 0); if (z < 138 || z > 230 || feet > r - 1.4) return r; }
  const g = groundY(x, z); if (g > .3 || g < -.3) return g; return g + (onPavement(x, z) ? KERB : 0);
}
export function onPavement(x, z) { let walk = false; for (const [p, q] of EDGES) { const A = NODES[p], B = NODES[q], v = A[0] === B[0], o = Math.abs(v ? x - A[0] : z - A[1]), t = v ? z : x, lo = Math.min(v ? A[1] : A[0], v ? B[1] : B[0]) - 6, hi = Math.max(v ? A[1] : A[0], v ? B[1] : B[0]) + 6; if (o > RH || t < lo || t > hi) continue; if (o < RW) { if (t > lo + 6 - RW && t < hi - 6 + RW) return false; } walk = true; } return walk; }

// ------------------------------------------------------------------ railway: one loop line, trains run anticlockwise
export const RAIL = { x0: -235, x1: 215, z0: -205, z1: 322, R: 45 };
const { x0: rx0, x1: rx1, z0: rz0, z1: rz1, R } = RAIL, Q = Math.PI / 2 * R, LW = rz1 - rz0 - 2 * R, LB = rx1 - rx0 - 2 * R;
export const RAIL_LEN = 2 * LW + 2 * LB + 4 * Q;
export function railAt(s) {                                  // {x,z,y,h} h = heading angle (yaw) of travel
  s = ((s % RAIL_LEN) + RAIL_LEN) % RAIL_LEN; let x, z, h; const arc = (cx, cz, a0, u) => { const a = a0 - u / R; x = cx + Math.cos(a) * R; z = cz + Math.sin(a) * R; h = Math.atan2(Math.sin(a), -Math.cos(a)); };
  if (s < LW) { x = rx0; z = rz0 + R + s; h = 0; }
  else if ((s -= LW) < Q) arc(rx0 + R, rz1 - R, Math.PI, s);
  else if ((s -= Q) < LB) { x = rx0 + R + s; z = rz1; h = Math.PI / 2; }
  else if ((s -= LB) < Q) arc(rx1 - R, rz1 - R, Math.PI / 2, s);
  else if ((s -= Q) < LW) { x = rx1; z = rz1 - R - s; h = Math.PI; }
  else if ((s -= LW) < Q) arc(rx1 - R, rz0 + R, 0, s);
  else if ((s -= Q) < LB) { x = rx1 - R - s; z = rz0; h = -Math.PI / 2; }
  else { s -= LB; arc(rx0 + R, rz0 + R, -Math.PI / 2, s); }
  return { x, z, h, y: railYz(z) };
}
export function railDist(x, z) { const cx = clamp(x, rx0 + R, rx1 - R), cz = clamp(z, rz0 + R, rz1 - R), inX = x > rx0 + R && x < rx1 - R, inZ = z > rz0 + R && z < rz1 - R; if (inX || inZ) { let d = 1e9; if (inZ) d = Math.min(Math.abs(x - rx0), Math.abs(x - rx1)); if (inX) d = Math.min(d, Math.abs(z - rz0), Math.abs(z - rz1)); return d; } return Math.abs(hypot(x - cx, z - cz) - R); }
export const sAtWest = z => z - rz0 - R, sAtSouth = x => LW + Q + x - rx0 - R, sAtEast = z => LW + Q + LB + Q + (rz1 - R - z);
export const STATIONS = [
  { id: 'hidamari', name: 'Hidamari', jp: 'ひだまり', x: -235, z: 32, s: sAtWest(32), yaw: 0, sign: 16 },
  { id: 'inaho', name: 'Inaho', jp: 'いなほ', x: 75, z: 322, s: sAtSouth(75), yaw: Math.PI / 2, sign: 17 },
  { id: 'urayama', name: 'Urayama', jp: 'うらやま', x: 215, z: -32, s: sAtEast(-32), yaw: Math.PI, sign: 18 },
];
export const CROSSINGS = [{ z: -150, s: sAtWest(-150) }, { z: -10, s: sAtWest(-10) }];
export const TUNNEL = [sAtEast(-154), LW + Q + LB + Q + LW + Q + (rx1 - R - 166)];

// ------------------------------------------------------------------ blocks. Rows run west-east; the gaps between cells are the lanes
const lots = (x0, x1, o = {}) => ({ x0, x1, k: 'lots', ...o }), spot = (x0, x1, k, o = {}) => ({ x0, x1, k, ...o });
export const BLOCKS = [
  { n: 'NW', x0: -174, x1: -6, z0: -144, z1: -16, rows: [
    { z0: -144, z1: -115.4, c: [lots(-174, -122), spot(-117.4, -90, 'bath'), lots(-90, -66), lots(-61.4, -6)] },
    { z0: -110.8, z1: -82.2, c: [lots(-174, -134), spot(-129.4, -97, 'akichi'), spot(-97, -80, 'candy'), lots(-75.4, -6)] },
    { z0: -77.6, z1: -49.2, c: [spot(-174, -148, 'villa'), lots(-148, -122), lots(-117.4, -66, { special: { 0: 'home' } }), lots(-61.4, -6, { special: { 3: 'bonsai' } })] },
    { z0: -44.6, z1: -16, c: [lots(-174, -104), lots(-99.4, -44), lots(-39.4, -6)] }] },
  { n: 'NE', x0: 6, x1: 144, z0: -144, z1: -16, rows: [
    { z0: -144, z1: -115.4, c: [lots(6, 47.4)] }, { z0: -110.8, z1: -82.2, c: [lots(6, 47.4)] }, { z0: -77.6, z1: -54, c: [spot(6, 47.4, 'kinder')] },
    { z0: -144, z1: -54, c: [spot(52, 144, 'school')], solo: true },
    { z0: -49.4, z1: -16, c: [lots(6, 50), lots(54.6, 98.6), lots(103.2, 144)] }] },
  { n: 'SW', x0: -174, x1: -6, z0: -4, z1: 89, rows: [
    { z0: -4, z1: 17.4, c: [spot(-174, -148, 'post'), spot(-148, -122, 'clinic'), lots(-117.4, -64, { single: 'n' }), lots(-59.4, -22, { single: 'n' }), spot(-22, -6, 'koban')] },
    { z0: 22, z1: 58, c: [spot(-174, -122, 'shops'), spot(-117.4, -64, 'shops'), spot(-59.4, -6, 'shops')] },
    { z0: 62.6, z1: 89, c: [spot(-174, -112, 'park'), lots(-107.4, -57), lots(-52.4, -6)] }] },
  { n: 'SE', x0: 6, x1: 144, z0: -4, z1: 89, rows: [
    { z0: -4, z1: 26, c: [spot(6, 62, 'super'), spot(66.6, 108, 'site'), spot(112.6, 144, 'fire')] },
    { z0: 30.6, z1: 89, c: [spot(6, 62, 'danchi')], solo: true }, { z0: 30.6, z1: 58, c: [lots(66.6, 144)] }, { z0: 62.6, z1: 89, c: [lots(66.6, 144)] }] },
  { n: 'W', x0: -229, x1: -186, z0: -144, z1: -16, rows: [{ z0: -144, z1: -16, c: [{ x0: -229, x1: -208.6, k: 'col', face: 1 }, { x0: -204, x1: -186, k: 'col', face: 1 }] }] },
  { n: 'WP', x0: -229, x1: -186, z0: -4, z1: 89, rows: [{ z0: -4, z1: 89, c: [spot(-229, -186, 'plaza')] }] },
  { n: 'N', x0: -174, x1: 144, z0: -199, z1: -156, rows: [{ z0: -199, z1: -178.6, c: [spot(-174, 130, 'fields')] }, { z0: -174, z1: -156, c: [lots(-174, -6, { single: 's' }), lots(6, 128, { single: 's' })] }] },
  { n: 'E', x0: 156, x1: 209, z0: -128, z1: 89, rows: [{ z0: -128, z1: -38, c: [{ x0: 156, x1: 174, k: 'col', face: -1 }, { x0: 178.6, x1: 204, k: 'col', face: -1 }] }, { z0: -26, z1: 89, c: [spot(156, 174, 'eastmix'), { x0: 178.6, x1: 204, k: 'col', face: -1 }] }] },
  { n: 'FW', x0: -269, x1: -241, z0: -144, z1: -16, rows: [{ z0: -144, z1: -16, c: [{ x0: -269, x1: -249, k: 'col', face: -1 }] }] },
];

// ------------------------------------------------------------------ footpaths: [x0,z0,x1,z1,halfWidth,name,jp]
export const LANES = [
  [-174, -113.1, -6, -113.1, 2.1, 'Morning Glory Lane', '朝顔小路'], [-174, -79.9, -6, -79.9, 2.1, 'Swallow Lane', 'つばめ小路'], [-174, -46.9, -6, -46.9, 2.1, 'Cat Lane', 'ねこ小路'],
  [-119.7, -144, -119.7, -113.1, 2.1, 'Bathhouse Lane', '湯の花通り'], [-63.7, -144, -63.7, -113.1, 2.1, 'Persimmon Lane', '柿の木通り'], [-131.7, -113.1, -131.7, -79.9, 2.1, 'Playground Lane', '原っぱ通り'], [-77.7, -113.1, -77.7, -79.9, 2.1, 'Sweets Lane', 'あめ玉通り'],
  [-119.7, -79.9, -119.7, -46.9, 2.1, 'Home Lane', '陽だまり小路'], [-63.7, -79.9, -63.7, -46.9, 2.1, 'Wind Chime Lane', '風鈴通り'], [-101.7, -46.9, -101.7, -16, 2.1, 'Tofu Lane', '豆腐屋通り'], [-41.7, -46.9, -41.7, -16, 2.1, 'Piano Lane', 'ピアノ通り'],
  [6, -113.1, 49.7, -113.1, 2.1, 'Gingko Lane', '銀杏小路'], [6, -79.9, 49.7, -79.9, 2.1, 'Acorn Lane', 'どんぐり小路'], [49.7, -144, 49.7, -51.7, 2.1, 'Schoolyard Lane', '校庭通り'], [6, -51.7, 144, -51.7, 2.1, 'School Lane', '学校前通り'], [52.3, -51.7, 52.3, -16, 2.1, 'Hydrangea Lane', '紫陽花通り'], [100.9, -51.7, 100.9, -16, 2.1, 'Sparrow Lane', 'すずめ通り'],
  [-174, 19.7, -6, 19.7, 2.1, 'Back Lane', '裏小路'], [-174, 40, -6, 40, 3.8, 'Shopping Street', '陽だまり商店街'], [-174, 60.3, -6, 60.3, 2.1, 'Lantern Lane', '提灯小路'], [-119.7, -4, -119.7, 60.3, 2.1, 'Post Office Lane', '郵便局通り'], [-61.7, -4, -61.7, 60.3, 2.1, 'Barber Lane', '床屋通り'], [-109.7, 60.3, -109.7, 89, 2.1, 'Park Lane', '公園通り'], [-54.7, 60.3, -54.7, 89, 2.1, 'Maple Lane', 'もみじ通り'],
  [64.3, -4, 64.3, 89, 2.1, 'Market Lane', '市場通り'], [6, 28.3, 144, 28.3, 2.1, 'Crane Lane', 'つるの小路'], [110.3, -4, 110.3, 28.3, 2.1, 'Fire Bell Lane', '半鐘通り'], [64.3, 60.3, 144, 60.3, 2.1, 'Laundry Lane', '洗濯通り'],
  [-206.3, -144, -206.3, -16, 2.1, 'Railside Lane', '線路ぎわ小路'], [-174, -176.3, -6, -176.3, 2.1, 'Radish Lane', '大根畑通り'], [6, -176.3, 130, -176.3, 2.1, 'Cabbage Lane', 'キャベツ畑通り'], [-63.7, -176.3, -63.7, -156, 2.1, 'Field Lane', '畑道'], [66, -176.3, 66, -156, 2.1, 'Field Lane', '畑道'],
  [176.3, -128, 176.3, 89, 2.1, 'Hillfoot Lane', '山すそ小路'], [156, -32, 206, -32, 4.6, 'Urayama Station Road', '裏山駅前'],
];
export const PATHS = [      // open walks
  [-226, 136, 206, 136, 1.7, 'Levee Path', '土手の道'], [-100, 232, 206, 232, 1.7, 'South Levee', '南の土手'],
  [-140, 101, -140, 136, 1.4, 'Levee Steps', '土手の階段'], [-60, 101, -60, 136, 1.4, 'Levee Steps', '土手の階段'], [75, 101, 75, 136, 1.4, 'Levee Steps', '土手の階段'], [-116, 136, -116, 173, 1.4, 'Ball Ground', '河川敷'], [40, 136, 40, 174, 1.4, 'Boat Landing', '舟着き場'], [-160, 173, 205, 173, 1.6, 'Riverside', '河川敷'],
  [75, 281, 75, 312, 1.8, 'Sunflower Path', 'ひまわり道'], [-80, 296, 105, 296, 1.5, 'Sunflower Path', 'ひまわり道'], [154.8, -144.8, 189.4, -179.4, 1.6, 'Stone Steps', '石段'], [189.4, -179.4, 206, -196, 2.2, 'Hilltop Shrine', '裏山神社'],
  [-212, 8, -212, 62, 2.0, 'Station Square', '駅前広場'], [-212, 32, -186, 32, 2.0, 'Station Square', '駅前広場'], [-200, -4, -200, 32, 1.5, 'Station Square', '駅前広場'], [-212, 32, -231, 32, 1.4, 'Hidamari Station', 'ひだまり駅'], [-231, 6, -231, 58, 1.0, 'Hidamari Station', 'ひだまり駅'], [49, 318, 101, 318, 1.0, 'Inaho Station', 'いなほ駅'], [75, 312, 75, 318, 1.4, 'Inaho Station', 'いなほ駅'], [211, -58, 211, -6, 1.0, 'Urayama Station', 'うらやま駅'], [206, -32, 211, -32, 1.6, 'Urayama Station', 'うらやま駅'],
  [-174, 76, -112, 76, 1.6, 'Hidamari Park', '陽だまり公園'], [-143, 60.3, -143, 89, 1.6, 'Hidamari Park', '陽だまり公園'], [-113, -96, -113, -80, 2, 'Vacant Lot', '空き地'],
];
export const ZEBRAS = [{ v: false, x: 150, z: -98 }, { v: false, x: 150, z: -32 }, { v: false, x: 0, z: 40 }, { v: false, x: -180, z: 32 }, { v: true, x: -140, z: 95 }, { v: true, x: -60, z: 95 }, { v: true, x: 75, z: 95 }, { v: true, x: -119.7, z: -10 }, { v: true, x: 64.3, z: -10 }, { v: false, x: 0, z: -79.9 }, { v: true, x: 75, z: 275 }, { v: true, x: -63.7, z: -150 }, { v: true, x: 66, z: -150 }]; // v: crosses an east-west street

export const PLACES = [      // id, name, jp, x, z, look direction (yaw), radius
  ['home', 'Home', '角の家', -107.4, -82.0, -.12, 13], ['akichi', 'Vacant lot', '空き地', -113, -92, Math.PI, 13], ['candy', 'Sweet shop', 'だがし屋', -88, -79.6, Math.PI, 10], ['school', 'Hidamari School', '陽だまり小学校', 98, -51.5, Math.PI, 26], ['kinder', 'Kindergarten', 'ひかり幼稚園', 27, -50.6, Math.PI, 14], ['bath', 'Bathhouse', '松の湯', -104, -111.6, Math.PI, 13], ['villa', 'The old villa', '洋館', -160, -81.6, 0, 13],
  ['bonsai', 'Bonsai garden', '盆栽の庭', -13, -80.6, 0, 10], ['shops', 'Shopping street', '陽だまり商店街', -150, 40, -Math.PI / 2, 26], ['station', 'Hidamari Station', 'ひだまり駅', -203, 32, -Math.PI / 2, 18], ['crossing', 'Level crossing', '踏切', -224, -5.6, -Math.PI / 2, 12], ['koban', 'Police box', '交番', -15.6, -5.4, .05, 9], ['post', 'Post office', '郵便局', -161, -5.4, 0, 10], ['clinic', 'Ogawa Clinic', '小川医院', -135, -5.4, 0, 9],
  ['park', 'Hidamari Park', '陽だまり公園', -140.6, 64.4, -.14, 28], ['super', 'Supermarket', 'スーパー サンサン', 34, -5.4, 0, 15], ['site', 'Building site', '工事現場', 87, 28.6, Math.PI, 14], ['fire', 'Fire station', '消防署', 128, -5.4, 0, 12], ['danchi', 'Danchi flats', '団地', 61.5, 70, -2.2, 24], ['gas', 'Petrol station', 'ガソリンスタンド', 155.5, 4, 2.1, 13],
  ['shrine', 'Hilltop shrine', '裏山神社', 199, -189, -Math.PI * .25, 11], ['urayama', 'Urayama Station', 'うらやま駅', 203, -32, Math.PI / 2, 13], ['bridge', 'The big bridge', 'ひだまり大橋', 4.8, 184, 0, 26], ['ball', 'Riverside ball ground', '河川敷グラウンド', -107, 149.5, 1.05, 26], ['boat', 'Boat landing', '舟着き場', 40, 172, 0, 10], ['sun', 'Sunflower field', 'ひまわり畑', 20, 296, 0, 30], ['inaho', 'Inaho Station', 'いなほ駅', 75, 312, 0, 11], ['paddy', 'Rice fields', '田んぼ', 140, 296, 0, 26],
].map(([id, name, jp, x, z, yaw, r]) => ({ id, name, jp, x, z, yaw, r }));

export const BUS_STOPS = [     // on the left kerb, in route order. e = edge as driven, t = metres along
  { name: 'Hidamari Station', jp: '駅前', from: 'e', to: 'd', z: 32, x: -180 }, { name: 'Post Office', jp: '郵便局前', from: 'd', to: 'g', x: -140, z: -10 }, { name: 'Swallow Lane', jp: 'つばめ小路', from: 'g', to: 'f', x: 0, z: -92 }, { name: 'North Avenue', jp: '北大通り', from: 'f', to: 'j', x: 72, z: -150 },
  { name: 'School', jp: '小学校前', from: 'j', to: 'k', x: 150, z: -92 }, { name: 'Danchi', jp: '団地前', from: 'k', to: 'l', x: 150, z: 44 }, { name: 'Sunflower Field', jp: 'ひまわり畑', from: 'm', to: 'i', x: 88, z: 275 }, { name: 'Riverside', jp: '土手下', from: 'h', to: 'e', x: -70, z: 95 },
];
export const BUS_ROUTE = ['e', 'd', 'g', 'f', 'j', 'k', 'l', 'm', 'i', 'h'];

// ------------------------------------------------------------------ footpath graph with A*
export class Net {
  constructor() {
    const W = WALK, L = this.lines = [];
    const add = (x0, z0, x1, z1, w, o = {}) => L.push({ x0, z0, x1, z1, w, ...o });
    for (const [p, q, s] of EDGES) { const A = NODES[p], B = NODES[q], v = A[0] === B[0]; for (const o of [-W, W]) v ? add(A[0] + o, Math.min(A[1], B[1]) + W, A[0] + o, Math.max(A[1], B[1]) - W, 1.0, { k: 'walk', s }) : add(Math.min(A[0], B[0]) + W, A[1] + o, Math.max(A[0], B[0]) - W, A[1] + o, 1.0, { k: 'walk', s }); }
    this.junction = {};
    for (const n in NODES) {
      const [x, z] = NODES[n], has = { n: 0, s: 0, e: 0, w: 0 }; for (const [p, q] of EDGES) if (p === n || q === n) { const o = NODES[p === n ? q : p]; has[o[0] > x ? 'e' : o[0] < x ? 'w' : o[1] > z ? 's' : 'n'] = 1; } this.junction[n] = has;
      if (!has.n) add(x - W, z - W, x + W, z - W, 1, { k: 'walk' }); if (!has.s) add(x - W, z + W, x + W, z + W, 1, { k: 'walk' }); if (!has.w) add(x - W, z - W, x - W, z + W, 1, { k: 'walk' }); if (!has.e) add(x + W, z - W, x + W, z + W, 1, { k: 'walk' });
      const sig = SIGNALS.includes(n) ? n : null; if (has.n + has.s + has.e + has.w > 2) { if (has.n) add(x - W, z - 7.6, x + W, z - 7.6, 1.2, { k: 'zebra', sig }); if (has.s) add(x - W, z + 7.6, x + W, z + 7.6, 1.2, { k: 'zebra', sig }); if (has.w) add(x - 7.6, z - W, x - 7.6, z + W, 1.2, { k: 'zebra', sig }); if (has.e) add(x + 7.6, z - W, x + 7.6, z + W, 1.2, { k: 'zebra', sig }); }
    }
    ZEBRAS.forEach((c, i) => c.v ? add(c.x, c.z - W, c.x, c.z + W, 1.2, { k: 'zebra', zb: i }) : add(c.x - W, c.z, c.x + W, c.z, 1.2, { k: 'zebra', zb: i }));
    // lanes stop at the block edge; stretch them to the pavement line
    const near = v => { for (const n in NODES) for (const k of [0, 1]) for (const s of [-1, 1]) if (Math.abs(v - (NODES[n][k] + s * RH)) < .02) return NODES[n][k] + s * W; return v; };
    LANES.forEach(([a, b, c, d, w, name, jp], i) => add(a === c ? a : near(a), b === d ? b : near(b), a === c ? c : near(c), b === d ? d : near(d), w - .6, { k: 'lane', name, jp, li: i }));
    PATHS.forEach(([a, b, c, d, w, name, jp]) => add(near(a), near(b), near(c), near(d), w - .3, { k: 'path', name, jp }));
    // cut every line where another meets it
    const nodes = this.nodes = [], key = new Map(), node = (x, z) => { const k = Math.round(x * 2) + ',' + Math.round(z * 2); if (!key.has(k)) { key.set(k, nodes.length); nodes.push({ x, z, e: [] }); } return key.get(k); };
    const cut = L.map(l => [0, 1]), on = (l, x, z) => { const dx = l.x1 - l.x0, dz = l.z1 - l.z0, q = dx * dx + dz * dz, t = clamp(((x - l.x0) * dx + (z - l.z0) * dz) / q); return [t, hypot(l.x0 + dx * t - x, l.z0 + dz * t - z)]; };
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j], d1x = a.x1 - a.x0, d1z = a.z1 - a.z0, d2x = b.x1 - b.x0, d2z = b.z1 - b.z0, cr = d1x * d2z - d1z * d2x;
      if (Math.abs(cr) > 1e-6) { const t = ((b.x0 - a.x0) * d2z - (b.z0 - a.z0) * d2x) / cr, u = ((b.x0 - a.x0) * d1z - (b.z0 - a.z0) * d1x) / cr, la = 1.6 / hypot(d1x, d1z), lb = 1.6 / hypot(d2x, d2z); if (t > -la && t < 1 + la && u > -lb && u < 1 + lb) { cut[i].push(clamp(t)); cut[j].push(clamp(u)); } }
      else for (const [p, q, c] of [[a, b, cut[i]], [b, a, cut[j]]]) for (const [x, z] of [[q.x0, q.z0], [q.x1, q.z1]]) { const [t, d] = on(p, x, z); if (d < .3) c.push(t); }
    }
    this.edges = [];
    L.forEach((l, i) => { const ts = [...new Set(cut[i].map(t => Math.round(t * 1e4) / 1e4))].sort((a, b) => a - b); let prev = null; for (const t of ts) { const x = lerp(l.x0, l.x1, t), z = lerp(l.z0, l.z1, t), n = node(x, z); if (prev !== null && prev !== n) { const a = nodes[prev], b = nodes[n], e = { a: prev, b: n, len: hypot(a.x - b.x, a.z - b.z), l }; if (!a.e.some(q => (q.a === n || q.b === n))) { this.edges.push(e); a.e.push(e); b.e.push(e); } } prev = n; } });
    // stitch nearly touching ends together (corner zebras and lane mouths)
    for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) { const a = nodes[i], b = nodes[j], d = hypot(a.x - b.x, a.z - b.z); if (d < 1.35 && !a.e.some(e => e.a === j || e.b === j)) { const e = { a: i, b: j, len: d, l: { k: 'link', w: .5 } }; this.edges.push(e); a.e.push(e); b.e.push(e); } }
    // keep the largest connected piece
    const comp = new Int32Array(nodes.length).fill(-1); let best = 0, size = 0, c = 0; for (let i = 0; i < nodes.length; i++) if (comp[i] < 0) { const st = [i]; comp[i] = c; let n = 0; while (st.length) { const q = st.pop(); n++; for (const e of nodes[q].e) { const o = e.a === q ? e.b : e.a; if (comp[o] < 0) { comp[o] = c; st.push(o); } } } if (n > size) { size = n; best = c; } c++; } this.main = comp.map(v => v === best ? 1 : 0); this.pieces = c; this.lost = nodes.length - size;
  }
  nearest(x, z, ok) { let b = -1, bd = 1e9; const N = this.nodes; for (let i = 0; i < N.length; i++) { if (!this.main[i] || (ok && !ok(N[i]))) continue; const d = (N[i].x - x) ** 2 + (N[i].z - z) ** 2; if (d < bd) { bd = d; b = i; } } return b; }
  // closest point on the network
  snap(x, z) { let r = null, bd = 1e9; for (const e of this.edges) { if (!this.main[e.a]) continue; const a = this.nodes[e.a], b = this.nodes[e.b], dx = b.x - a.x, dz = b.z - a.z, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (e.len * e.len || 1)), px = a.x + dx * t, pz = a.z + dz * t, d = (px - x) ** 2 + (pz - z) ** 2; if (d < bd) { bd = d; r = { e, t, x: px, z: pz, d: Math.sqrt(d) }; } } return r; }
  path(from, to, zebraCost = 14, ban = null) {
    const N = this.nodes, n = N.length, g = new Float64Array(n).fill(1e9), came = new Int32Array(n).fill(-1), done = new Uint8Array(n), T = N[to], h = i => hypot(N[i].x - T.x, N[i].z - T.z), open = [from], f = new Float64Array(n).fill(1e9); g[from] = 0; f[from] = h(from);
    while (open.length) { let bi = 0; for (let i = 1; i < open.length; i++) if (f[open[i]] < f[open[bi]]) bi = i; const q = open[bi]; open[bi] = open[open.length - 1]; open.pop(); if (q === to) { const r = [to]; let c = to; while (came[c] >= 0) { c = came[c]; r.push(c); } return r.reverse(); } if (done[q]) continue; done[q] = 1; for (const e of N[q].e) { const o = e.a === q ? e.b : e.a; if (done[o] || ban?.(e)) continue; const c = g[q] + e.len + (e.l.k === 'zebra' ? zebraCost : 0); if (c < g[o]) { g[o] = c; came[o] = q; f[o] = c + h(o); open.push(o); } } } return null;
  }
  route(ax, az, bx, bz) { const a = this.snap(ax, az), b = this.snap(bx, bz); if (!a || !b) return null; if (a.e === b.e) return { pts: [[ax, az], [a.x, a.z], [b.x, b.z], [bx, bz]], len: hypot(a.x - b.x, a.z - b.z) + a.d + b.d }; let best = null; for (const i of [a.e.a, a.e.b]) for (const j of [b.e.a, b.e.b]) { const p = this.path(i, j, 4); if (!p) continue; const pts = [[ax, az], [a.x, a.z], ...p.map(k => [this.nodes[k].x, this.nodes[k].z]), [b.x, b.z], [bx, bz]]; let len = 0; for (let k = 1; k < pts.length; k++) len += hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); if (!best || len < best.len) best = { pts, len }; } return best; }
}
export function streetAt(x, z) {
  let best = null, bd = 1e9; const test = (x0, z0, x1, z1, w, n, j) => { const dx = x1 - x0, dz = z1 - z0, t = clamp(((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz)), d = hypot(x0 + dx * t - x, z0 + dz * t - z) - w; if (d < 1.4 && d < bd) { bd = d; best = [n, j]; } };
  for (const [a, b, c, d, w, n, j] of PATHS) test(a, b, c, d, w - .4, n, j); for (const [a, b, c, d, w, n, j] of LANES) test(a, b, c, d, w, n, j); if (!best) for (const [p, q, s] of EDGES) test(...NODES[p], ...NODES[q], RH, ...STREETS[s]); return best;
}
