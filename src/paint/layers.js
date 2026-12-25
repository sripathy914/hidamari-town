// Every painted surface in town. Each entry becomes one layer of a texture array.
// "Tintable" layers are painted near-white and coloured per house by vertex colour.
import { Brush, leafLayer, clumpCell, combine, JP, JPM } from './brush.js';
import { hex, mixc, mulc, TAU, lerp, clamp, rng } from '../core/util.js';

const W = [1, 1, 1], K = [.16, .15, .22], INK = [.20, .19, .27];
const grey = v => [v, v, v * 1.01];
const c255 = (r, g, b) => [r / 255, g / 255, b / 255];

// -------------------------------------------------------------- walls
function flat(S) { const b = new Brush(S, 11); b.fill(grey(.95)); b.dabs({ n: 260, len: [120, 360], w: [14, 46], ang: .2, angJ: .5, cols: [grey(1), grey(.86), c255(236, 232, 246)], a: [.05, .16] }); return b.speck(500, [grey(.7), W], [1, 3], [.05, .2]); }
function plaster(S) {
  const b = new Brush(S, 12); b.fill(grey(.95));
  b.washes(26, [grey(.80), c255(222, 214, 236), c255(255, 250, 232)], [120, 300], [.10, .24]);
  b.dabs({ n: 420, len: [60, 200], w: [10, 34], ang: 1.4, angJ: .8, cols: [W, grey(.86), c255(228, 222, 240)], a: [.04, .13] });
  b.dabs({ n: 60, len: [70, 260], w: [4, 14], ang: Math.PI / 2, angJ: .05, cols: [c255(178, 170, 190), c255(196, 184, 170)], a: [.03, .10] });
  return b.speck(1500, [grey(.6), W], [1, 3], [.06, .22]);
}
function planksV(S) {
  const b = new Brush(S, 13), n = 14, w = 1024 / n, r = b.r;
  for (let i = 0; i < n; i++) {
    const v = r.range(.80, .97); b.rect(i * w, 0, w + 1, 1024, mixc(grey(v), c255(255, 236, 214), .25));
    b.clip(i * w, 0, w, 1024, () => {
      b.dabs({ n: 26, len: [180, 620], w: [3, 13], ang: Math.PI / 2, angJ: .03, cols: [grey(.64), grey(.74), W, c255(196, 168, 150)], a: [.10, .30], box: [i * w, 0, i * w + w, 1024] });
      if (r.chance(.5)) { const y = r.range(80, 900); b.g.strokeStyle = 'rgba(80,60,60,.30)'; b.g.lineWidth = 2; for (let q = 0; q < 3; q++) { b.g.beginPath(); b.g.ellipse(i * w + w * .5, y, 6 + q * 6, 16 + q * 13, 0, 0, TAU); b.g.stroke(); } }
    });
    b.line(i * w + w * .12, 0, i * w + w * .12, 1024, 5, W, .32, 1);
  }
  for (let i = 0; i < n; i++) { b.line(i * w, 0, i * w, 1024, 6.5, INK, .84, .8); b.line(i * w + 5, 0, i * w + 5, 1024, 3, INK, .25, 1); }
  return b;
}
function planksH(S) {
  const b = new Brush(S, 14), n = 12, h = 1024 / n, r = b.r;
  for (let i = 0; i < n; i++) {
    const v = r.range(.84, .97); b.rect(0, i * h, 1024, h + 1, mixc(grey(v), c255(255, 240, 222), .2));
    b.clip(0, i * h, 1024, h, () => b.dabs({ n: 30, len: [200, 700], w: [3, 10], ang: 0, angJ: .02, cols: [grey(.66), grey(.78), W], a: [.08, .24], box: [0, i * h, 1024, i * h + h] }));
    b.grad(0, i * h, 1024, h * .42, [[0, [.30, .28, .42], .42], [1, [.30, .28, .42], 0]]); b.line(0, i * h + h - 9, 1024, i * h + h - 9, 5, W, .5, 1);
  }
  for (let i = 0; i < n; i++) b.line(0, i * h, 1024, i * h, 6, INK, .86, .8);
  for (let i = 0; i < n; i++) if (r.chance(.6)) { const x = r() * 1024; b.line(x, i * h, x, i * h + h, 3.5, INK, .55, .6); }
  return b;
}
function block(S) {                                        // concrete block walls: 0.4 x 0.2 m blocks, tile = 2.4 m
  const b = new Brush(S, 15), nx = 6, ny = 12, w = 1024 / nx, h = 1024 / ny, r = b.r; b.fill(grey(.86));
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const v = r.range(.80, .97), t = r(); b.rect(i * w, j * h, w, h, t < .2 ? mixc(grey(v), c255(214, 224, 232), .6) : t < .35 ? mixc(grey(v), c255(236, 226, 208), .6) : grey(v));
    b.clip(i * w, j * h, w, h, () => { b.dabs({ n: 7, len: [50, 170], w: [8, 26], ang: r.range(-.3, .3), angJ: .4, cols: [W, grey(.72), c255(188, 194, 212)], a: [.08, .22], box: [i * w, j * h, i * w + w, j * h + h] }); });
    b.line(i * w + 6, j * h + h - 5, i * w + w - 6, j * h + h - 5, 3.5, grey(.58), .35, .5); b.line(i * w + 7, j * h + 7, i * w + w - 7, j * h + 7, 3.2, W, .5, .5);
  }
  for (let j = 0; j < ny; j++) b.line(0, j * h, 1024, j * h, 6, INK, .80, 1);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) b.line(i * w, j * h, i * w, j * h + h, 5, INK, .74, .8);
  b.speck(1400, [grey(.5), W], [2, 4], [.08, .28]);
  b.dabs({ n: 16, len: [120, 420], w: [10, 34], ang: Math.PI / 2, angJ: .06, cols: [c255(150, 158, 150), c255(168, 160, 172)], a: [.05, .13] });
  return b;
}
function brick(S) {
  const b = new Brush(S, 16), nx = 10, ny = 30, w = 1024 / nx, h = 1024 / ny, r = b.r; b.fill(grey(.80));
  for (let j = 0; j < ny; j++) for (let i = -1; i < nx; i++) { const x = i * w + (j % 2 ? w / 2 : 0), v = r.range(.74, 1), col = mixc(grey(v), r.pick([c255(255, 226, 206), c255(226, 226, 246), W]), .3); b.wrap(x, j * h, w, () => { b.rect(x + 2, j * h + 2, w - 4, h - 4, col); b.rect(x + 4, j * h + 3, w - 8, 3, W, .28); b.rect(x + 4, j * h + h - 7, w - 8, 3, INK, .18); }); }
  for (let j = 0; j < ny; j++) b.line(0, j * h, 1024, j * h, 2.6, INK, .45, .6);
  b.washes(14, [grey(.6), W], [80, 220], [.05, .14]); return b;
}
function concrete(S) {
  const b = new Brush(S, 17); b.fill(grey(.90)); b.washes(30, [grey(.72), W, c255(210, 214, 230), c255(236, 228, 212)], [90, 280], [.10, .26]);
  b.dabs({ n: 300, len: [40, 180], w: [6, 26], ang: 0, angJ: 1.6, cols: [W, grey(.76)], a: [.05, .15] });
  b.dabs({ n: 34, len: [120, 520], w: [4, 16], ang: Math.PI / 2, angJ: .05, cols: [c255(140, 140, 150), c255(170, 158, 140)], a: [.05, .15] });
  for (let i = 0; i < 4; i++) { let x = b.r() * 1024, y = b.r() * 1024; for (let q = 0; q < 5; q++) { const nx = x + b.r.range(-46, 46), ny = y + b.r.range(20, 60); b.line(x, y, nx, ny, 2.2, INK, .35, 2); x = nx; y = ny; } }
  return b.speck(2200, [grey(.5), W], [1, 4], [.08, .28]);
}
function stone(S) {                                        // stacked field-stone wall
  const b = new Brush(S, 18), r = b.r; b.fill(c255(96, 98, 112)); const pts = [], n = 8;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) pts.push([(i + .5 + (j % 2) * .5 + r.range(-.2, .2)) * 128, (j + .5 + r.range(-.18, .18)) * 128, r.range(58, 74), r()]);
  for (const [x, y, q, t] of pts) b.wrap(x, y, 100, () => {
    const g = b.g, col = mixc(c255(196, 194, 200), r.pick([c255(214, 202, 182), c255(172, 180, 196), c255(190, 196, 186)]), .5 + t * .4), sd = Math.floor(t * 1e4); const k = rng(sd);
    g.beginPath(); for (let a = 0; a < 7; a++) { const an = a / 7 * TAU + k.range(-.2, .2), l = q * k.range(.86, 1.12); a ? g.lineTo(x + Math.cos(an) * l, y + Math.sin(an) * l * .82) : g.moveTo(x + Math.cos(an) * l, y + Math.sin(an) * l * .82); } g.closePath();
    g.fillStyle = `rgb(${col.map(v => Math.round(v * 255)).join()})`; g.fill(); g.strokeStyle = 'rgba(48,46,66,.85)'; g.lineWidth = 6; g.stroke();
    g.save(); g.clip(); b.blob(x - q * .3, y - q * .35, q * .8, q * .5, W, .42); b.blob(x + q * .3, y + q * .4, q * .8, q * .45, c255(90, 92, 130), .40); g.restore();
  });
  return b;
}
// -------------------------------------------------------------- roofs
function roofMetal(S) {
  const b = new Brush(S, 21), n = 4, w = 256; b.fill(grey(.90));
  b.dabs({ n: 240, len: [120, 420], w: [10, 40], ang: Math.PI / 2, angJ: .06, cols: [W, grey(.78), c255(214, 206, 236)], a: [.06, .18] });
  for (let i = 0; i < n; i++) { b.grad(i * w + 12, 0, 46, 1024, [[0, INK, .26], [1, INK, 0]], false); b.rect(i * w - 9, 0, 20, 1024, grey(.99)); b.rect(i * w + 9, 0, 7, 1024, grey(.52)); b.line(i * w - 10, 0, i * w - 10, 1024, 4, INK, .55, .8); b.line(i * w + 16, 0, i * w + 16, 1024, 3, INK, .42, .8); }
  for (const y of [0, 512]) { b.line(0, y, 1024, y, 4.5, INK, .60, 1); b.line(0, y + 8, 1024, y + 8, 4, W, .45, 1); }
  return b;
}
function roofTile(S) {
  const b = new Brush(S, 22), nx = 7, ny = 8, w = 1024 / nx, h = 1024 / ny, r = b.r; b.fill(grey(.74));
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = i * w, y = j * h, v = r.range(.80, .98), g = b.g;
    b.rect(x, y, w, h, grey(v)); b.grad(x, y, w, h, [[0, W, .30], [.35, W, 0], [.62, INK, .10], [.86, INK, .48], [1, INK, .16]], false);
    b.grad(x, y, w, h * .34, [[0, INK, .50], [1, INK, 0]]);
    g.strokeStyle = 'rgba(44,40,62,.86)'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y + h - 13); g.quadraticCurveTo(x + w * .36, y + h + 9, x + w * .70, y + h - 8); g.quadraticCurveTo(x + w * .86, y + h - 26, x + w, y + h - 13); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.50)'; g.lineWidth = 5; g.beginPath(); g.moveTo(x + w * .10, y + h - 20); g.quadraticCurveTo(x + w * .34, y + h - 3, x + w * .60, y + h - 18); g.stroke();
    b.line(x + w * .78, y, x + w * .80, y + h * .86, 3.6, INK, .55, 1);
  }
  b.washes(12, [grey(.55), W], [90, 240], [.05, .15]); return b;
}
function roofSlate(S) {
  const b = new Brush(S, 23), ny = 9, h = 1024 / ny, r = b.r; b.fill(grey(.86));
  for (let j = 0; j < ny; j++) { let x = 0; const n = 6, w = 1024 / n, o = (j % 2) * w / 2; for (let i = 0; i < n; i++) { x = i * w + o; const v = r.range(.80, .97); b.wrap(x + w / 2, j * h + h / 2, w, () => { b.rect(x, j * h, w, h, grey(v)); b.line(x, j * h, x, j * h + h, 3.4, INK, .55, .6); }); } b.grad(0, j * h, 1024, h * .3, [[0, INK, .34], [1, INK, 0]]); }
  for (let j = 0; j < ny; j++) b.line(0, j * h, 1024, j * h, 5, INK, .74, 1);
  b.dabs({ n: 180, len: [40, 160], w: [6, 22], ang: 0, angJ: .3, cols: [W, grey(.7)], a: [.05, .16] }); return b;
}
function corr(S) {
  const b = new Brush(S, 24), n = 20, w = 1024 / n; b.fill(grey(.9));
  for (let i = 0; i < n; i++) b.grad(i * w, 0, w, 1024, [[0, grey(.62)], [.25, grey(.88)], [.55, W], [.8, grey(.84)], [1, grey(.62)]], false);
  for (let i = 0; i < n; i++) b.line(i * w, 0, i * w, 1024, 3.2, INK, .42, .8);
  b.line(0, 512, 1024, 512, 5, INK, .5, 1.4); for (let i = 0; i < n; i += 4) b.circle(i * w + w * .55, 526, 5, INK, .6);
  b.dabs({ n: 30, len: [60, 300], w: [6, 22], ang: Math.PI / 2, angJ: .05, cols: [c255(176, 122, 92), c255(150, 128, 124)], a: [.05, .18] }); return b;
}
// -------------------------------------------------------------- ground
function lane(S) {
  const b = new Brush(S, 31); b.fill(c255(215, 203, 178));
  b.washes(34, [c255(232, 222, 198), c255(194, 178, 152), c255(206, 200, 192), c255(224, 206, 172)], [90, 300], [.16, .42]);
  b.dabs({ n: 520, len: [50, 240], w: [8, 40], ang: .1, angJ: .55, cols: [c255(238, 230, 208), c255(192, 176, 150), c255(210, 198, 178), c255(184, 172, 160)], a: [.07, .24], dry: 4 });
  b.speck(1500, [c255(150, 138, 124), c255(246, 240, 224)], [2, 5], [.15, .5]);
  for (let i = 0; i < 5; i++) { let x = b.r() * 1024, y = b.r() * 1024; for (let q = 0; q < 6; q++) { const nx = x + b.r.range(-60, 60), ny = y + b.r.range(-50, 70); b.line(x, y, nx, ny, 2.4, c255(120, 104, 98), .38, 3); x = nx; y = ny; } }
  return b;
}
function asphalt(S) {
  const b = new Brush(S, 32); b.fill(c255(148, 150, 160));
  b.washes(26, [c255(166, 168, 176), c255(126, 128, 142), c255(156, 150, 156)], [90, 280], [.14, .36]);
  b.dabs({ n: 460, len: [60, 260], w: [8, 36], ang: 0, angJ: 3, cols: [c255(170, 172, 180), c255(128, 130, 144), c255(150, 146, 152)], a: [.06, .18], dry: 3 });
  b.speck(3200, [c255(104, 106, 120), c255(192, 194, 202)], [1, 4], [.12, .42]);
  for (let i = 0; i < 4; i++) { let x = b.r() * 1024, y = b.r() * 1024; for (let q = 0; q < 6; q++) { const nx = x + b.r.range(-50, 60), ny = y + b.r.range(-60, 60); b.line(x, y, nx, ny, 2.6, c255(84, 84, 100), .45, 3); x = nx; y = ny; } }
  return b;
}
function pave(S) {
  const b = new Brush(S, 33), n = 8, w = 128, r = b.r; b.fill(c255(196, 190, 186));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const t = r(); b.rect(i * w, j * w, w, w, mixc(c255(212, 206, 198), t < .25 ? c255(222, 186, 164) : t < .4 ? c255(186, 194, 206) : c255(228, 222, 210), r.range(.2, .8))); b.clip(i * w, j * w, w, w, () => b.dabs({ n: 3, len: [40, 110], w: [10, 24], ang: 0, angJ: 3, cols: [W, c255(168, 160, 164)], a: [.08, .2], box: [i * w, j * w, i * w + w, j * w + w] })); b.line(i * w + 7, j * w + 7, i * w + w - 7, j * w + 7, 3, W, .4, .5); }
  for (let i = 0; i < n; i++) { b.line(0, i * w, 1024, i * w, 4.2, c255(120, 112, 124), .75, .8); b.line(i * w, 0, i * w, 1024, 4.2, c255(120, 112, 124), .75, .8); } return b;
}
function dirt(S) {
  const b = new Brush(S, 34); b.fill(c255(222, 192, 140));
  b.washes(34, [c255(236, 210, 160), c255(196, 160, 112), c255(212, 182, 138), c255(240, 220, 178)], [90, 300], [.18, .44]);
  b.dabs({ n: 520, len: [50, 260], w: [8, 44], ang: .15, angJ: .7, cols: [c255(244, 224, 182), c255(192, 154, 108), c255(214, 182, 134)], a: [.08, .26], dry: 5 });
  return b.speck(1500, [c255(150, 116, 84), c255(250, 238, 208)], [2, 6], [.15, .5]);
}
function grass(S) {
  const b = new Brush(S, 35); b.fill(c255(124, 178, 70));
  b.washes(36, [c255(152, 202, 82), c255(92, 148, 64), c255(136, 190, 72), c255(172, 206, 88)], [80, 260], [.2, .5]);
  b.dabs({ n: 1900, len: [18, 58], w: [4, 11], ang: -Math.PI / 2, angJ: .8, cols: [c255(162, 212, 86), c255(84, 142, 62), c255(120, 178, 66), c255(196, 220, 104)], a: [.18, .5], bend: .5 }); return b;
}
function ballast(S) {
  const b = new Brush(S, 36), r = b.r; b.fill(c255(112, 104, 104));
  for (let i = 0; i < 1500; i++) { const x = r() * 1024, y = r() * 1024, q = r.range(12, 25), c = mixc(c255(164, 152, 146), r.pick([c255(196, 184, 172), c255(134, 128, 138), c255(176, 154, 138)]), r()); b.wrap(x, y, 40, () => { b.g.save(); b.g.translate(x, y); b.g.rotate(i); b.rect(-q, -q * .7, q * 2, q * 1.4, c255(70, 64, 74), .6); b.rect(-q + 2, -q * .7, q * 2 - 6, q * 1.4 - 6, c); b.rect(-q + 4, -q * .7 + 2, q, q * .5, W, .22); b.g.restore(); }); } return b;
}
function paddy(S) {
  const b = new Brush(S, 37), r = b.r; b.fill(c255(104, 150, 74));
  for (let j = 0; j < 8; j++) { b.rect(0, j * 128 + 84, 1024, 40, c255(86, 122, 118), .85); b.dabs({ n: 150, len: [40, 84], w: [6, 13], ang: -Math.PI / 2, angJ: .5, cols: [c255(150, 200, 80), c255(104, 164, 66), c255(186, 216, 98), c255(80, 136, 62)], a: [.5, .95], box: [0, j * 128 + 20, 1024, j * 128 + 74], bend: .6 }); } return b;
}
function soil(S) {
  const b = new Brush(S, 38); b.fill(c255(142, 106, 78));
  for (let j = 0; j < 6; j++) { const y = j * 1024 / 6; b.grad(0, y, 1024, 1024 / 6, [[0, c255(92, 66, 56)], [.3, c255(152, 114, 82)], [.6, c255(178, 138, 100)], [1, c255(96, 68, 58)]]); }
  b.dabs({ n: 420, len: [30, 120], w: [8, 26], ang: 0, angJ: .5, cols: [c255(196, 154, 112), c255(100, 72, 58), c255(156, 118, 86)], a: [.12, .35] }); return b.speck(700, [c255(76, 54, 50), c255(206, 170, 130)], [3, 7], [.2, .5]);
}
function flagstone(S) {
  const b = new Brush(S, 39), n = 4, r = b.r; b.fill(c255(150, 148, 152));
  for (let j = 0; j < n; j++) { let x = 0; const o = (j % 2) * 100; const ws = [300, 212, 280, 232]; for (const w of ws) { const X = x + o; b.wrap(X + w / 2, j * 256 + 128, 260, () => { b.rect(X + 4, j * 256 + 4, w - 8, 248, mixc(c255(196, 192, 188), r.pick([c255(218, 208, 192), c255(178, 186, 196), c255(204, 202, 206)]), .7)); b.blob(X + w * .35, j * 256 + 80, w * .5, 80, W, .28); b.blob(X + w * .7, j * 256 + 200, w * .4, 60, c255(110, 112, 136), .25); b.frame(X, j * 256, w, 256, 6, INK, .8, 1); }); x += w; } }
  b.speck(1200, [grey(.4), W], [2, 5], [.1, .3]); return b;
}
function wood(S) {
  const b = new Brush(S, 40), n = 8, h = 128, r = b.r;
  for (let j = 0; j < n; j++) { b.rect(0, j * h, 1024, h, mixc(c255(214, 170, 116), c255(180, 132, 84), r())); b.clip(0, j * h, 1024, h, () => b.dabs({ n: 26, len: [240, 900], w: [3, 12], ang: 0, angJ: .02, cols: [c255(146, 100, 62), c255(236, 198, 146)], a: [.1, .32], box: [0, j * h, 1024, j * h + h] })); }
  for (let j = 0; j < n; j++) { b.line(0, j * h, 1024, j * h, 5.5, c255(82, 54, 44), .85, 1); const x = r() * 1024; b.line(x, j * h, x, j * h + h, 4, c255(82, 54, 44), .7, .6); } return b;
}
function hedge(S) {
  const b = new Brush(S, 41), r = b.r; b.fill([.34, .34, .34]);
  const g = b.g; for (let i = 0; i < 2300; i++) { const x = r() * 1024, y = r() * 1024, l = r.range(18, 34), a = r() * TAU, t = clamp(.30 + i / 2300 * .5 + r.range(-.14, .14)); b.wrap(x, y, 40, () => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = `rgb(${t * 255 | 0},${t * 255 | 0},${t * 245 | 0})`; g.beginPath(); g.ellipse(0, 0, l, l * .48, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(20,20,30,.28)'; g.lineWidth = 2; g.stroke(); g.restore(); }); }
  return b;
}
// -------------------------------------------------------------- windows: colour + glass mask in alpha. 4 x 4 cells of 256
export const WIN = { plain: 0, curtain: 1, lace: 2, frost: 3, lattice: 4, tall: 5, tallCurtain: 6, school: 7, shopfront: 8, office: 9, dark: 10, round: 11, shutter: 12, danchi: 13, plant: 14, stained: 15 };
function windows(S) {
  const b = new Brush(S, 51), m = new Brush(S, 51); b.tile = m.tile = false; b.fill(grey(.9)); m.fill([0, 0, 0]); const r = b.r;
  const glass = (x, y, w, h, dark = 0) => {
    b.grad(x, y, w, h, [[0, mixc(c255(34, 92, 190), K, dark)], [.55, mixc(c255(62, 134, 222), K, dark)], [1, mixc(c255(120, 190, 240), K, dark)]]);
    b.clip(x, y, w, h, () => { for (const [o, q, a] of [[-.15, .20, .34], [.16, .08, .30], [.62, .26, .24], [.98, .07, .2]]) { const X = x + w * o, s = h * .62; b.poly([[X + s, y], [X + s + w * q, y], [X + w * q, y + h], [X, y + h]], c255(205, 236, 255), a); } b.grad(x, y, w, h * .16, [[0, c255(14, 38, 100), .55], [1, c255(14, 38, 100), 0]]); });
    m.rect(x, y, w, h, W);
  };
  const curtain = (x, y, w, h, col, a = .95) => { b.rect(x, y, w, h, col, a); for (let i = 0; i < w; i += 11) { b.rect(x + i, y, 4, h, mulc(col, .78), a * .8); b.rect(x + i + 5, y, 3, h, W, a * .35); } };
  const cell = (i, fn) => { const x = (i % 4) * 256, y = Math.floor(i / 4) * 256; b.clip(x, y, 256, 256, () => m.clip(x, y, 256, 256, () => fn(x, y))); };
  const two = (x, y, f) => { b.rect(x, y, 256, 256, grey(.92)); glass(x + 9, y + 9, 114, 238); glass(x + 133, y + 9, 114, 238); f && f(); for (const X of [x, x + 123]) { b.rect(X, y, 10, 256, grey(.96)); b.line(X + 9, y, X + 9, y + 256, 2.5, INK, .6, .3); } b.rect(x + 246, y, 10, 256, grey(.90)); b.rect(x, y, 256, 9, grey(.98)); b.rect(x, y + 247, 256, 9, grey(.86)); b.frame(x + 1, y + 1, 254, 254, 3, INK, .7, .3); };
  cell(0, (x, y) => two(x, y));
  cell(1, (x, y) => two(x, y, () => { curtain(x + 9, y + 9, 46, 238, c255(250, 236, 206)); curtain(x + 201, y + 9, 46, 238, c255(250, 236, 206)); }));
  cell(2, (x, y) => two(x, y, () => { b.rect(x + 9, y + 100, 238, 147, c255(246, 248, 252), .72); for (let i = 0; i < 238; i += 14) b.rect(x + 9 + i, y + 100, 5, 147, c255(196, 210, 232), .6); b.rect(x + 9, y + 94, 238, 7, W); }));
  cell(3, (x, y) => { b.rect(x, y, 256, 256, grey(.92)); b.grad(x + 12, y + 12, 232, 232, [[0, c255(168, 206, 226)], [1, c255(214, 236, 240)]]); m.rect(x + 12, y + 12, 232, 232, W); b.speck(700, [W, c255(140, 180, 206)], [3, 7], [.2, .5], [x + 12, y + 12, x + 240, y + 240]); b.rect(x + 123, y, 10, 256, grey(.94)); b.frame(x + 1, y + 1, 254, 254, 3, INK, .7, .3); });
  cell(4, (x, y) => { b.rect(x, y, 256, 256, c255(120, 84, 58)); b.rect(x + 9, y + 9, 238, 238, c255(248, 240, 220)); m.rect(x + 9, y + 9, 238, 238, W); for (let i = 1; i < 6; i++) b.rect(x + i * 42.6 - 3, y, i === 3 ? 12 : 6, 256, c255(116, 80, 56)); for (let i = 1; i < 5; i++) b.rect(x, y + i * 51 - 3, 256, 6, c255(116, 80, 56)); b.frame(x + 1, y + 1, 254, 254, 4, INK, .8, .3); });
  cell(5, (x, y) => { two(x, y); b.rect(x + 9, y + 170, 238, 8, grey(.95)); });
  cell(6, (x, y) => { two(x, y, () => { curtain(x + 9, y + 9, 60, 238, c255(222, 196, 206)); curtain(x + 186, y + 9, 61, 238, c255(222, 196, 206)); }); });
  cell(7, (x, y) => { b.rect(x, y, 256, 256, grey(.94)); for (const X of [8, 70, 132, 194]) { glass(x + X, y + 8, 54, 60); glass(x + X, y + 76, 54, 172); } b.rect(x, y + 67, 256, 9, grey(.95)); for (const X of [0, 62, 124, 186, 248]) b.rect(x + X, y, 8, 256, grey(X === 124 ? .98 : .9)); b.frame(x + 1, y + 1, 254, 254, 3, INK, .7, .3); });
  cell(8, (x, y) => { b.rect(x, y, 256, 256, c255(84, 66, 66)); glass(x + 8, y + 8, 240, 240, .1); b.grad(x + 8, y + 90, 240, 158, [[0, c255(255, 220, 160), 0], [1, c255(255, 214, 150), .55]]); for (let i = 0; i < 3; i++) { b.rect(x + 22, y + 118 + i * 44, 212, 6, c255(120, 84, 66)); for (let q = 0; q < 9; q++) b.round(x + 26 + q * 23, y + 92 + i * 44 + r() * 8, 17, 26 - r() * 8, 4, r.pick([c255(226, 86, 72), c255(250, 200, 80), c255(92, 168, 120), c255(240, 240, 232), c255(94, 140, 206)]), .9); } b.frame(x + 2, y + 2, 252, 252, 6, c255(70, 54, 58), 1, .3); });
  cell(9, (x, y) => { b.rect(x, y, 256, 256, grey(.90)); glass(x + 6, y + 14, 244, 200, .05); b.rect(x + 124, y + 14, 8, 200, grey(.94)); b.rect(x + 6, y + 14, 118, 60, c255(222, 230, 240), .7); b.rect(x, y + 214, 256, 42, grey(.84)); b.frame(x + 6, y + 14, 244, 200, 3, INK, .7, .3); });
  cell(10, (x, y) => { b.grad(x, y, 256, 256, [[0, c255(38, 34, 54)], [1, c255(74, 62, 76)]]); m.rect(x, y, 256, 256, [.45, .45, .45]); });
  cell(11, (x, y) => { b.rect(x, y, 256, 256, grey(.95)); glass(x + 10, y + 10, 236, 236); b.rect(x + 122, y, 12, 256, grey(.97)); b.rect(x, y + 122, 256, 12, grey(.97)); b.frame(x + 4, y + 4, 248, 248, 6, INK, .6, .3); });
  cell(12, (x, y) => { for (let i = 0; i < 16; i++) { b.rect(x, y + i * 16, 256, 16, grey(i % 2 ? .82 : .90)); b.line(x, y + i * 16, x + 256, y + i * 16, 2.4, INK, .5, .4); } b.frame(x + 1, y + 1, 254, 254, 4, INK, .7, .3); });
  cell(13, (x, y) => { two(x, y, () => { curtain(x + 9, y + 9, 90, 238, r.pick([c255(196, 214, 226), c255(240, 214, 180)])); }); b.rect(x + 9, y + 120, 238, 7, grey(.92)); });
  cell(14, (x, y) => two(x, y, () => { for (let i = 0; i < 26; i++) b.blob(x + 60 + r() * 130, y + 180 + r() * 40, 22, 16, r.pick([c255(66, 148, 74), c255(112, 186, 84), c255(42, 108, 70)]), .95); b.round(x + 74, y + 214, 100, 34, 6, c255(196, 108, 72)); }));
  cell(15, (x, y) => { b.rect(x, y, 256, 256, c255(96, 70, 58)); const cs = [c255(232, 96, 84), c255(250, 200, 88), c255(88, 172, 140), c255(92, 146, 214), c255(244, 236, 214)]; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { b.rect(x + 10 + i * 60, y + 10 + j * 60, 54, 54, r.pick(cs)); m.rect(x + 10 + i * 60, y + 10 + j * 60, 54, 54, W); b.poly([[x + 10 + i * 60, y + 64 + j * 60], [x + 44 + i * 60, y + 10 + j * 60], [x + 58 + i * 60, y + 10 + j * 60], [x + 24 + i * 60, y + 64 + j * 60]], W, .28); } });
  return combine(b.c, m.c, S);
}
// -------------------------------------------------------------- doors and other flat fittings. 4 x 4 cells
export const DOOR = { wood: 0, lattice: 1, metal: 2, blue: 3, shutter: 4, glass: 5, noren: 6, school: 7, shoji: 8, garage: 9, temple: 10, vent: 11, ac: 12, meter: 13, manhole: 14, vend: 15 };
function doors(S) {
  const b = new Brush(S, 52), m = new Brush(S, 52); b.tile = m.tile = false; b.fill(grey(.9)); m.fill([0, 0, 0]); const r = b.r;
  const cell = (i, fn) => { const x = (i % 4) * 256, y = Math.floor(i / 4) * 256; b.clip(x, y, 256, 256, () => m.clip(x, y, 256, 256, () => fn(x, y))); };
  const grain = (x, y, w, h, base, v = true) => { b.rect(x, y, w, h, base); b.dabs({ n: 26, len: [60, 220], w: [2, 9], ang: v ? Math.PI / 2 : 0, angJ: .03, cols: [mulc(base, .72), mixc(base, W, .3)], a: [.15, .4], box: [x, y, x + w, y + h] }); };
  const sky = (x, y, w, h) => { b.grad(x, y, w, h, [[0, c255(40, 98, 192)], [1, c255(124, 190, 238)]]); b.poly([[x + w * .5, y], [x + w * .8, y], [x + w * .3, y + h], [x, y + h]], W, .26); m.rect(x, y, w, h, W); };
  cell(0, (x, y) => { grain(x, y, 256, 256, c255(142, 84, 56)); for (const X of [28, 144]) for (const Y of [22, 138]) { b.frame(x + X, y + Y, 84, 94, 5, c255(74, 40, 34), .9, .4); b.rect(x + X + 8, y + Y + 8, 68, 5, c255(204, 142, 98), .6); } sky(x + 118, y + 26, 22, 200); b.circle(x + 232, y + 136, 9, c255(240, 206, 110)); b.frame(x + 2, y + 2, 252, 252, 7, c255(64, 38, 38), 1, .3); });
  cell(1, (x, y) => { b.rect(x, y, 256, 256, c255(124, 82, 56)); b.rect(x + 10, y + 10, 236, 180, c255(214, 228, 226)); m.rect(x + 10, y + 10, 236, 180, W); for (let i = 0; i < 22; i++) b.rect(x + 10 + i * 11, y + 6, 4.5, 186, c255(112, 72, 50)); for (const Y of [66, 128]) b.rect(x, y + Y, 256, 7, c255(112, 72, 50)); grain(x + 8, y + 194, 240, 54, c255(140, 92, 60)); b.rect(x + 123, y, 10, 256, c255(98, 62, 46)); b.frame(x + 2, y + 2, 252, 252, 6, c255(60, 38, 38), 1, .3); });
  cell(2, (x, y) => { b.rect(x, y, 256, 256, c255(206, 210, 214)); b.dabs({ n: 30, len: [80, 220], w: [8, 20], ang: Math.PI / 2, angJ: .04, cols: [W, c255(170, 176, 190)], a: [.1, .3], box: [x, y, x + 256, y + 256] }); sky(x + 40, y + 34, 60, 78); b.rect(x + 40, y + 190, 176, 12, c255(150, 156, 170)); b.circle(x + 226, y + 134, 10, c255(120, 126, 140)); b.frame(x + 2, y + 2, 252, 252, 6, INK, .9, .3); });
  cell(3, (x, y) => { grain(x, y, 256, 256, c255(54, 110, 178)); for (const X of [26, 142]) { b.frame(x + X, y + 24, 88, 208, 5, c255(24, 58, 112), .9, .4); } b.circle(x + 128, y + 136, 8, c255(244, 214, 120)); b.frame(x + 2, y + 2, 252, 252, 6, c255(24, 44, 84), 1, .3); });
  cell(4, (x, y) => { for (let i = 0; i < 18; i++) { b.rect(x, y + i * 14.3, 256, 15, c255(190 - (i % 2) * 14, 196 - (i % 2) * 14, 204 - (i % 2) * 12)); b.line(x, y + i * 14.3, x + 256, y + i * 14.3, 2.2, INK, .5, .4); } b.rect(x, y + 238, 256, 18, c255(140, 146, 158)); b.frame(x + 1, y + 1, 254, 254, 4, INK, .7, .3); });
  cell(5, (x, y) => { b.rect(x, y, 256, 256, c255(210, 214, 220)); sky(x + 10, y + 10, 112, 236); sky(x + 134, y + 10, 112, 236); b.rect(x + 112, y + 110, 8, 52, c255(230, 200, 110)); b.rect(x + 136, y + 110, 8, 52, c255(230, 200, 110)); b.frame(x + 2, y + 2, 252, 252, 6, INK, .8, .3); });
  cell(6, (x, y) => { b.grad(x, y, 256, 256, [[0, c255(40, 34, 48)], [1, c255(98, 76, 72)]]); m.rect(x, y + 120, 256, 136, [.7, .7, .7]); const col = c255(38, 74, 142); for (let i = 0; i < 4; i++) { b.rect(x + i * 64 + 1, y, 62, 112, col); b.rect(x + i * 64 + 6, y, 6, 112, W, .10); b.line(x + i * 64, y, x + i * 64, y + 112, 3, INK, .7, .8); } b.text('のれん', x + 20, y + 14, 216, 84, W, { font: JPM, weight: 900 }); });
  cell(7, (x, y) => { b.rect(x, y, 256, 256, c255(96, 108, 124)); for (const X of [8, 70, 132, 194]) sky(x + X, y + 10, 54, 180); b.rect(x, y + 196, 256, 60, c255(134, 146, 160)); for (const X of [62, 124, 186]) b.rect(x + X, y, 8, 256, c255(210, 216, 224)); b.frame(x + 2, y + 2, 252, 252, 7, INK, .8, .3); });
  cell(8, (x, y) => { b.rect(x, y, 256, 256, c255(150, 106, 70)); b.rect(x + 8, y + 8, 240, 190, c255(252, 246, 228)); m.rect(x + 8, y + 8, 240, 190, W); for (let i = 1; i < 8; i++) b.rect(x + i * 32 - 2, y + 8, 4, 190, c255(160, 114, 76)); for (let i = 1; i < 5; i++) b.rect(x + 8, y + i * 39, 240, 4, c255(160, 114, 76)); b.rect(x + 122, y, 12, 256, c255(134, 92, 60)); b.frame(x + 2, y + 2, 252, 252, 6, INK, .8, .3); });
  cell(9, (x, y) => { b.rect(x, y, 256, 256, c255(232, 226, 212)); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { b.frame(x + 8 + i * 61, y + 8 + j * 61, 54, 54, 3.4, c255(150, 140, 132), .9, .4); b.rect(x + 12 + i * 61, y + 12 + j * 61, 46, 5, W, .7); } b.frame(x + 2, y + 2, 252, 252, 5, INK, .8, .3); });
  cell(10, (x, y) => { grain(x, y, 256, 256, c255(168, 56, 44)); for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) { b.rect(x + 12 + i * 30, y + 12 + j * 30, 22, 22, c255(66, 34, 40)); } b.rect(x + 123, y, 10, 256, c255(110, 32, 32)); for (const Y of [180, 230]) b.rect(x, y + Y, 256, 8, c255(236, 190, 88)); b.frame(x + 2, y + 2, 252, 252, 6, c255(60, 24, 32), 1, .3); });
  cell(11, (x, y) => { b.rect(x, y, 256, 256, c255(74, 66, 78)); for (let i = 0; i < 5; i++) { b.rect(x + 20 + i * 48, y, 20, 256, c255(204, 200, 204)); b.rect(x, y + 20 + i * 48, 256, 20, c255(218, 214, 216)); } b.frame(x + 2, y + 2, 252, 252, 10, c255(226, 222, 224), 1, .3); });
  cell(12, (x, y) => { b.rect(x, y, 256, 256, c255(236, 234, 226)); b.circle(x + 98, y + 128, 88, c255(76, 80, 96)); for (let q = 14; q < 88; q += 12) { b.g.strokeStyle = 'rgba(220,222,226,.85)'; b.g.lineWidth = 3.4; b.g.beginPath(); b.g.arc(x + 98, y + 128, q, 0, TAU); b.g.stroke(); } for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI; b.line(x + 98 - Math.cos(a) * 88, y + 128 - Math.sin(a) * 88, x + 98 + Math.cos(a) * 88, y + 128 + Math.sin(a) * 88, 3, c255(214, 216, 222), .9, .2); } for (let i = 0; i < 8; i++) b.rect(x + 204, y + 40 + i * 22, 40, 8, c255(160, 158, 160)); b.frame(x + 2, y + 2, 252, 252, 6, INK, .8, .3); });
  cell(13, (x, y) => { b.rect(x, y, 256, 256, c255(206, 208, 210)); b.circle(x + 128, y + 96, 72, c255(236, 240, 244)); b.g.strokeStyle = 'rgba(60,62,84,.9)'; b.g.lineWidth = 7; b.g.beginPath(); b.g.arc(x + 128, y + 96, 72, 0, TAU); b.g.stroke(); b.rect(x + 82, y + 82, 92, 26, c255(44, 46, 62)); b.text('04821', x + 84, y + 82, 88, 26, c255(236, 240, 220)); b.rect(x + 40, y + 200, 176, 28, c255(150, 152, 160)); b.frame(x + 3, y + 3, 250, 250, 7, INK, .9, .3); });
  cell(14, (x, y) => { b.rect(x, y, 256, 256, c255(150, 152, 162)); b.circle(x + 128, y + 128, 122, c255(108, 104, 114)); b.circle(x + 128, y + 128, 110, c255(134, 128, 134)); for (let q = 0; q < 3; q++) for (let i = 0; i < 6 + q * 6; i++) { const a = i / (6 + q * 6) * TAU, R = 28 + q * 32; b.circle(x + 128 + Math.cos(a) * R, y + 128 + Math.sin(a) * R, 9, c255(92, 88, 100)); } b.circle(x + 128, y + 128, 15, c255(236, 172, 72)); });
  cell(15, (x, y) => { b.rect(x, y, 256, 256, c255(214, 52, 46)); b.rect(x + 14, y + 12, 228, 146, c255(236, 246, 252)); m.rect(x + 14, y + 12, 228, 146, W); for (let j = 0; j < 3; j++) for (let i = 0; i < 8; i++) { const col = r.pick([c255(226, 70, 60), c255(56, 128, 204), c255(250, 196, 60), c255(80, 170, 96), c255(240, 240, 240), c255(120, 74, 52)]); b.round(x + 22 + i * 27, y + 18 + j * 46, 19, 36, 5, col); b.rect(x + 24 + i * 27, y + 28 + j * 46, 15, 9, W, .75); b.rect(x + 22 + i * 27, y + 56 + j * 46, 19, 6, c255(70, 160, 230)); } b.text('つめた〜い', x + 14, y + 160, 120, 30, W); b.rect(x + 176, y + 166, 54, 40, c255(40, 40, 52)); b.rect(x + 40, y + 212, 130, 32, c255(32, 30, 40)); b.frame(x + 2, y + 2, 252, 252, 6, c255(90, 16, 24), 1, .3); });
  return combine(b.c, m.c, S);
}
// -------------------------------------------------------------- open shop fronts, 2 x 4 cells of 512 x 256
export const SHOP = { greens: 0, fish: 1, bakery: 2, books: 3, sweets: 4, flowers: 5, cafe: 6, goods: 7 };
function shops(S) {
  const b = new Brush(S, 53), m = new Brush(S, 53); b.tile = m.tile = false; m.fill([.75, .75, .75]); const r = b.r;
  const cell = (i, fn) => { const x = (i % 2) * 512, y = Math.floor(i / 2) * 256; b.clip(x, y, 512, 256, () => fn(x, y)); };
  const room = (x, y, wall, floor) => { b.grad(x, y, 512, 256, [[0, mulc(wall, .55)], [.35, wall], [1, mulc(wall, .82)]]); b.poly([[x, y + 256], [x + 90, y + 196], [x + 422, y + 196], [x + 512, y + 256]], floor); b.rect(x, y, 512, 22, mulc(wall, .35)); for (const X of [110, 256, 402]) { b.blob(x + X, y + 34, 70, 44, c255(255, 236, 180), .8); b.round(x + X - 26, y + 20, 52, 9, 4, c255(255, 250, 226)); } };
  const crates = (x, y, rows, cols) => { rows.forEach((row, j) => { const Y = y + j * 44; row.forEach((c, i) => { const X = x + i * (440 / row.length), w = 440 / row.length - 8; b.rect(X, Y + 14, w, 32, c255(186, 132, 82)); b.line(X, Y + 30, X + w, Y + 30, 2, c255(110, 70, 48), .8, .4); for (let k = 0; k < w / 9; k++) b.circle(X + 6 + k * 9 + r() * 3, Y + 12 - r() * 8, r.range(6, 9), mixc(c, r.pick([W, K]), r() * .18)); b.frame(X, Y + 14, w, 32, 2.4, c255(90, 58, 44), .8, .4); }); }); };
  const R = c255(226, 68, 52), O = c255(246, 150, 44), G = c255(104, 178, 72), Y = c255(250, 210, 74), P = c255(140, 82, 158), L = c255(226, 236, 190);
  cell(0, (x, y) => { room(x, y, c255(236, 216, 170), c255(150, 130, 116)); for (let i = 0; i < 7; i++) { b.rect(x + 60 + i * 60, y + 50, 40, 26, W); b.text(['大根', 'ねぎ', '百円', '特売', 'トマト', '白菜', '林檎'][i], x + 60 + i * 60, y + 50, 40, 26, i % 2 ? R : INK); } crates(x + 36, y + 110, [[R, G, O, L, Y, G], [O, L, R, P, G, Y], [G, Y, L, R, O, G]]); });
  cell(1, (x, y) => { room(x, y, c255(176, 206, 222), c255(120, 136, 150)); for (let j = 0; j < 2; j++) { b.poly([[x + 30, y + 160 + j * 48], [x + 482, y + 160 + j * 48], [x + 500, y + 196 + j * 48], [x + 12, y + 196 + j * 48]], c255(226, 240, 248)); for (let i = 0; i < 11; i++) { const X = x + 50 + i * 40, Yy = y + 176 + j * 48, c = r.pick([c255(108, 142, 178), c255(228, 112, 88), c255(168, 182, 196), c255(196, 90, 82)]); b.g.fillStyle = `rgb(${c.map(v => v * 255 | 0)})`; b.g.beginPath(); b.g.ellipse(X, Yy, 17, 7, 0, 0, TAU); b.g.fill(); b.poly([[X + 13, Yy], [X + 25, Yy - 8], [X + 25, Yy + 8]], c); b.circle(X - 10, Yy - 2, 1.8, INK); } } b.text('鮮魚', x + 190, y + 60, 130, 70, c255(34, 74, 150), { font: JPM, weight: 900 }); for (let i = 0; i < 4; i++) b.round(x + 60 + (i > 1 ? 160 : 0) + i * 56, y + 74, 22, 48, 8, c255(196, 84, 72)); });
  cell(2, (x, y) => { room(x, y, c255(250, 222, 178), c255(170, 120, 84)); for (let j = 0; j < 3; j++) { b.rect(x + 40, y + 98 + j * 48, 432, 9, c255(150, 96, 62)); for (let i = 0; i < 15; i++) { const c = r.pick([c255(222, 158, 82), c255(196, 124, 62), c255(240, 196, 124), c255(170, 96, 58)]); b.g.fillStyle = `rgb(${c.map(v => v * 255 | 0)})`; b.g.beginPath(); b.g.ellipse(x + 58 + i * 28, y + 88 + j * 48, 12, 9 + r() * 3, 0, 0, TAU); b.g.fill(); b.g.beginPath(); b.g.ellipse(x + 55 + i * 28, y + 84 + j * 48, 6, 3, 0, 0, TAU); b.g.fillStyle = 'rgba(255,244,210,.6)'; b.g.fill(); } } });
  cell(3, (x, y) => { room(x, y, c255(214, 192, 160), c255(136, 104, 84)); for (let j = 0; j < 4; j++) { b.rect(x + 24, y + 84 + j * 42, 464, 7, c255(112, 74, 52)); let X = x + 26; while (X < x + 482) { const w = r.range(5, 13), h = r.range(24, 35); b.rect(X, y + 84 + j * 42 - h, w, h, r.pick([c255(200, 74, 66), c255(70, 118, 176), c255(238, 208, 120), c255(92, 150, 108), c255(242, 236, 220), c255(120, 84, 130)])); b.rect(X + w - 1.5, y + 84 + j * 42 - h, 1.5, h, INK, .5); X += w; } } });
  cell(4, (x, y) => { room(x, y, c255(250, 226, 186), c255(158, 122, 96)); for (let j = 0; j < 3; j++) { b.rect(x + 30, y + 100 + j * 50, 452, 8, c255(134, 88, 60)); for (let i = 0; i < 14; i++) { const X = x + 38 + i * 32, c = r.pick([R, O, Y, G, c255(240, 130, 170), c255(96, 170, 220)]); b.round(X, y + 68 + j * 50, 25, 32, 5, c255(226, 240, 246), .9); for (let k = 0; k < 9; k++) b.circle(X + 5 + r() * 15, y + 78 + j * 50 + r() * 18, 3.6, c); b.rect(X + 2, y + 63 + j * 50, 21, 7, r.pick([R, c255(70, 120, 180)])); } } for (let i = 0; i < 9; i++) { b.line(x + 60 + i * 50, y + 22, x + 60 + i * 50, y + 50, 2, INK, .7, .2); b.circle(x + 60 + i * 50, y + 54, 9, r.pick([R, Y, G, O])); } });
  cell(5, (x, y) => { room(x, y, c255(206, 228, 206), c255(140, 134, 124)); for (let j = 0; j < 3; j++) for (let i = 0; i < 9; i++) { const X = x + 40 + i * 54, Yy = y + 130 + j * 50, c = r.pick([R, Y, c255(250, 150, 190), c255(180, 110, 210), W, O]); b.poly([[X - 15, Yy + 6], [X + 15, Yy + 6], [X + 11, Yy + 36], [X - 11, Yy + 36]], c255(120, 150, 176)); for (let k = 0; k < 8; k++) b.circle(X + r.range(-17, 17), Yy - r() * 26, 5, c255(66, 140, 74)); for (let k = 0; k < 11; k++) b.circle(X + r.range(-17, 17), Yy - 6 - r() * 28, 5.6, mixc(c, W, r() * .3)); } });
  cell(6, (x, y) => { room(x, y, c255(150, 100, 74), c255(104, 70, 56)); for (let i = 0; i < 4; i++) { b.round(x + 46 + i * 110, y + 150, 84, 60, 8, c255(158, 40, 44)); b.rect(x + 52 + i * 110, y + 180, 72, 8, c255(236, 206, 160)); b.circle(x + 88 + i * 110, y + 172, 7, W); } b.rect(x + 30, y + 90, 452, 7, c255(84, 54, 44)); for (let i = 0; i < 16; i++) b.round(x + 40 + i * 28, y + 66, 14, 24, 4, r.pick([W, c255(220, 180, 120), c255(120, 150, 120)])); });
  cell(7, (x, y) => { room(x, y, c255(222, 220, 212), c255(150, 148, 150)); for (let j = 0; j < 3; j++) { b.rect(x + 30, y + 100 + j * 50, 452, 8, c255(150, 156, 166)); for (let i = 0; i < 18; i++) b.round(x + 34 + i * 25, y + 66 + j * 50 + r() * 8, 20, 32 - r() * 8, 3, r.pick([R, Y, G, O, W, c255(80, 140, 206), P])); } });
  return combine(b.c, m.c, S);
}
// -------------------------------------------------------------- signs, 4 x 8 cells of 256 x 128 (three boards)
export const SIGNS = [
  // text, background, ink, band colour, small line
  ['八百辰', '#2f8f4e', '#ffffff', '#f7d44a', 'GREENGROCER'], ['魚よし', '#1f5fa8', '#ffffff', '#e8483c', 'FRESH FISH'], ['パンの森', '#fff1d0', '#8a4a22', '#e8923c', 'BAKERY'], ['ほんの木', '#38508c', '#fff6dc', '#f0b429', 'BOOKS'],
  ['だがし屋', '#e8483c', '#fff3c9', '#ffd23f', 'SWEETS'], ['花小路', '#fbe3ec', '#c2417a', '#4d9a5b', 'FLOWERS'], ['喫茶 ひだまり', '#5a3826', '#ffe3ad', '#e8923c', 'COFFEE'], ['とこや', '#ffffff', '#1f4f9c', '#e8483c', 'BARBER'],
  ['中華 一番', '#c92f2a', '#ffe14d', '#ffffff', 'RAMEN'], ['にくの大将', '#ffffff', '#c92f2a', '#c92f2a', 'BUTCHER'], ['くすり', '#ffffff', '#1c8a56', '#1c8a56', 'PHARMACY'], ['おもちゃ', '#ffd23f', '#d1352c', '#2f7fc9', 'TOYS'],
  ['米 山田', '#f3ead2', '#3a2a22', '#c08a3e', 'RICE'], ['時計店', '#20406e', '#ffffff', '#e0b64c', 'WATCHES'], ['クリーニング', '#e9f4fb', '#2273b8', '#2273b8', 'LAUNDRY'], ['豆腐', '#ffffff', '#2c4f8f', '#7fb7dd', 'TOFU'],
  ['ひだまり駅', '#ffffff', '#23324f', '#2f9e6e', 'HIDAMARI STATION'], ['いなほ駅', '#ffffff', '#23324f', '#e0a63c', 'INAHO STATION'], ['うらやま駅', '#ffffff', '#23324f', '#5a8fd0', 'URAYAMA STATION'], ['郵便局', '#ffffff', '#d1352c', '#d1352c', 'POST OFFICE'],
  ['交番', '#ffffff', '#1f3f7a', '#d1352c', 'KOBAN'], ['松の湯', '#23406b', '#ffffff', '#e8483c', 'BATHHOUSE'], ['スーパー サンサン', '#f08a24', '#ffffff', '#ffe14d', 'SUPERMARKET'], ['消防署', '#c92f2a', '#ffffff', '#ffffff', 'FIRE STATION'],
  ['陽だまり小学校', '#fbf7ea', '#2c2a33', '#b08a4a', ''], ['ひかり幼稚園', '#ffe9a8', '#d9582c', '#5ab0e0', 'KINDERGARTEN'], ['小川医院', '#ffffff', '#2f7a68', '#2f7a68', 'CLINIC'], ['ガソリン', '#ffffff', '#d1352c', '#f0b429', 'GASOLINE'],
  ['たばこ', '#ffffff', '#c92f2a', '#2f6fb5', 'KIOSK'], ['陽だまり商店街', '#d9472f', '#fff6dc', '#ffd23f', 'SHOPPING STREET'], ['自転車', '#e9f6ee', '#1f7f4f', '#1f7f4f', 'BICYCLES'], ['電気の星', '#1f63b5', '#ffe14d', '#e8483c', 'ELECTRICS'],
];
function signs(S) {
  const b = new Brush(S, 54); b.tile = false; b.fill(W);
  SIGNS.forEach(([t, bg, ink, band, sub], i) => {
    const x = (i % 4) * 256, y = Math.floor(i / 4) * 128, B = hex(bg), I = hex(ink), N = hex(band);
    b.clip(x, y, 256, 128, () => {
      b.rect(x, y, 256, 128, B); b.dabs({ n: 12, len: [80, 220], w: [8, 26], ang: 0, angJ: .2, cols: [W, K], a: [.03, .09], box: [x, y, x + 256, y + 128] });
      if (sub.endsWith('STATION') && i < 19) { b.text(t, x + 6, y + 8, 244, 66, I); b.rect(x, y + 80, 256, 20, N); b.rect(x + 118, y + 80, 20, 20, hex('#ffffff')); b.text(sub, x + 10, y + 101, 236, 24, I, { weight: 700 }); }
      else { b.rect(x, y + (sub ? 98 : 116), 256, sub ? 30 : 12, N); b.text(t, x + 8, y + 4, 240, sub ? 90 : 104, I, i === 24 ? { font: JPM, weight: 900 } : {}); if (sub) b.text(sub, x + 12, y + 99, 232, 28, (N[0] + N[1] + N[2]) / 3 > .72 ? mulc(I[0] + I[1] + I[2] > 2 ? B : I, .8) : W, { weight: 800 }); }
      b.frame(x + 3, y + 3, 250, 122, 5, mulc(B, .45), .9, .3);
    });
  });
  return b;
}
export const SIGN2 = { stop: 0, bus: 1, plateA: 2, plateB: 3, plateC: 4, plateD: 5, posterA: 6, posterB: 7, posterC: 8, posterD: 9, no: 10, cross: 11, adA: 12, adB: 13, adC: 14, menu: 15, vert: 16, park: 24, board: 25, warn: 26, score: 27, clock: 28, flag: 29, postbox: 30, barber: 31 };
function signs2(S) {
  const b = new Brush(S, 55); b.tile = false; b.fill(W); const r = b.r;
  const cell = (i, fn) => { const x = (i % 4) * 256, y = Math.floor(i / 4) * 128; b.clip(x, y, 256, 128, () => fn(x, y)); };
  const R = c255(214, 48, 42), B = c255(38, 90, 176), G = c255(42, 140, 84), Y = c255(252, 206, 60);
  cell(0, (x, y) => { b.rect(x, y, 256, 128, R); b.text('止まれ', x + 10, y + 14, 236, 100, W); });
  cell(1, (x, y) => { b.rect(x, y, 256, 128, W); b.rect(x, y, 256, 34, G); b.text('バスのりば', x + 8, y + 36, 240, 56, INK); b.text('BUS STOP', x + 30, y + 92, 196, 30, G); b.text('ひだまりバス', x + 20, y + 3, 216, 28, W); });
  ['森川', '藤井', '大野', '橋本'].forEach((n, i) => cell(2 + i, (x, y) => { b.rect(x, y, 256, 128, i % 2 ? c255(246, 240, 226) : c255(196, 142, 92)); b.dabs({ n: 14, len: [80, 240], w: [4, 12], ang: 0, angJ: .05, cols: [W, c255(150, 104, 70)], a: [.08, .22], box: [x, y, x + 256, y + 128] }); b.text(n, x + 12, y + 12, 232, 104, c255(40, 30, 34), { font: JPM, weight: 900 }); b.frame(x + 3, y + 3, 250, 122, 6, INK, .8, .3); }));
  const poster = (i, bg, a, t1, t2) => cell(i, (x, y) => { b.rect(x, y, 256, 128, bg); b.circle(x + 200, y + 50, 54, a, .85); for (let q = 0; q < 14; q++) { const an = q / 14 * TAU; b.poly([[x + 200, y + 50], [x + 200 + Math.cos(an) * 170, y + 50 + Math.sin(an) * 170], [x + 200 + Math.cos(an + .16) * 170, y + 50 + Math.sin(an + .16) * 170]], a, .22); } b.text(t1, x + 6, y + 12, 176, 66, W, { stroke: INK, sw: 7 }); b.rect(x, y + 90, 256, 38, INK, .75); b.text(t2, x + 8, y + 92, 240, 34, Y); });
  poster(6, c255(34, 62, 132), Y, '夏まつり', '花火大会 二十時'); poster(7, G, c255(255, 240, 150), '野球大会', '河川敷 日曜日'); poster(8, R, Y, '大売出し', '商店街 スタンプ市'); poster(9, c255(74, 150, 206), W, '交通安全', '右見て 左見て');
  cell(10, (x, y) => { b.rect(x, y, 256, 128, Y); b.text('飛び出し注意', x + 8, y + 26, 240, 76, INK); });
  cell(11, (x, y) => { b.rect(x, y, 256, 128, Y); for (let i = -1; i < 6; i++) b.poly([[x + i * 56, y + 128], [x + i * 56 + 28, y + 128], [x + i * 56 + 92, y], [x + i * 56 + 64, y]], INK); });
  [['質 大黒屋', c255(250, 208, 70), INK], ['歯科 さくら', c255(246, 250, 252), c255(30, 120, 170)], ['そろばん塾', c255(228, 66, 52), W]].forEach(([t, bg, ink], i) => cell(12 + i, (x, y) => { b.rect(x, y, 256, 128, bg); b.text(t, x + 8, y + 16, 240, 96, ink); b.frame(x + 4, y + 4, 248, 120, 6, ink, .8, .3); }));
  cell(15, (x, y) => { b.rect(x, y, 256, 128, c255(52, 74, 62)); b.text('本日のおすすめ', x + 10, y + 8, 236, 34, Y); for (let i = 0; i < 3; i++) { b.rect(x + 24, y + 52 + i * 24, 130, 6, W, .8); b.rect(x + 186, y + 52 + i * 24, 44, 6, c255(255, 190, 170), .9); } b.frame(x + 3, y + 3, 250, 122, 8, c255(150, 104, 66), 1, .4); });
  // eight tall signs: 64 x 256 each, two rows high (cells 16..23)
  [['ひだまり薬局', G, W], ['らーめん', R, Y], ['喫茶', c255(96, 58, 40), c255(255, 226, 170)], ['写真館', c255(36, 60, 116), W], ['質', Y, R], ['書道教室', W, INK], ['お好み焼', c255(232, 120, 40), W], ['歯科', W, B]].forEach(([t, bg, ink], i) => { const x = i * 128, y = 512; b.clip(x, y, 128, 256, () => { b.rect(x, y, 128, 256, bg); b.text(t, x + 8, y + 8, 112, 240, ink, { vertical: true }); b.frame(x + 4, y + 4, 120, 248, 6, mulc(bg, .45), .9, .3); }); });
  cell(24, (x, y) => { b.rect(x, y, 256, 128, B); b.text('P', x + 8, y + 6, 100, 116, W); b.text('駐車場', x + 100, y + 30, 150, 66, W); });
  cell(25, (x, y) => { b.rect(x, y, 256, 128, c255(238, 232, 214)); b.text('町内案内図', x + 40, y + 4, 176, 26, INK); for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) b.rect(x + 14 + i * 29, y + 36 + j * 21, 24, 16, r.pick([c255(180, 206, 146), c255(206, 200, 182), c255(226, 176, 128), c255(150, 190, 220)])); b.circle(x + 128, y + 80, 7, R); b.frame(x + 3, y + 3, 250, 122, 7, c255(116, 82, 56), 1, .3); });
  cell(26, (x, y) => { b.rect(x, y, 256, 128, W); b.text('工事中', x + 10, y + 8, 236, 74, R); b.text('ご迷惑をおかけします', x + 10, y + 86, 236, 32, INK); b.frame(x + 4, y + 4, 248, 120, 8, R, 1, .3); });
  cell(27, (x, y) => { b.rect(x, y, 256, 128, c255(30, 84, 62)); for (let j = 0; j < 2; j++) for (let i = 0; i < 9; i++) { b.frame(x + 40 + i * 23, y + 36 + j * 38, 20, 32, 2, W, .8, .2); b.text(String(r.int(0, 3)), x + 40 + i * 23, y + 38 + j * 38, 20, 30, W); } b.text('西', x + 6, y + 38, 30, 30, Y); b.text('東', x + 6, y + 76, 30, 30, Y); });
  cell(28, (x, y) => { b.rect(x, y, 256, 128, W); b.circle(x + 64, y + 64, 60, c255(250, 250, 244)); b.g.strokeStyle = 'rgba(40,38,60,1)'; b.g.lineWidth = 7; b.g.beginPath(); b.g.arc(x + 64, y + 64, 58, 0, TAU); b.g.stroke(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; b.line(x + 64 + Math.cos(a) * 44, y + 64 + Math.sin(a) * 44, x + 64 + Math.cos(a) * 51, y + 64 + Math.sin(a) * 51, i % 3 ? 3 : 7, INK, 1, 0); } });
  cell(29, (x, y) => { for (let i = 0; i < 8; i++) b.rect(x + i * 32, y, 32, 128, i % 2 ? W : R); });
  cell(30, (x, y) => { b.rect(x, y, 256, 128, R); b.text('〒', x + 78, y + 6, 100, 82, W); b.rect(x + 40, y + 92, 176, 14, c255(70, 14, 18)); });
  cell(31, (x, y) => { b.rect(x, y, 256, 128, W); for (let i = -2; i < 6; i++) { b.poly([[x + i * 64, y + 128], [x + i * 64 + 20, y + 128], [x + i * 64 + 84, y], [x + i * 64 + 64, y]], R); b.poly([[x + i * 64 + 32, y + 128], [x + i * 64 + 52, y + 128], [x + i * 64 + 116, y], [x + i * 64 + 96, y]], B); } });
  return b;
}
// -------------------------------------------------------------- big facades, vehicles, cloth, fences
function tower(S) {
  const b = new Brush(S, 61), m = new Brush(S, 61), n = 8, w = 128, r = b.r; b.fill(grey(.95)); m.fill([0, 0, 0]);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i * w + 20, y = j * w + 26; b.grad(x, y, 88, 74, [[0, c255(92, 138, 206)], [1, c255(150, 192, 236)]]); if (r.chance(.4)) b.poly([[x + 40, y], [x + 70, y], [x + 30, y + 74], [x, y + 74]], W, .25); if (r.chance(.3)) b.rect(x, y, 88, r.range(14, 40), c255(226, 234, 244), .8); m.rect(x, y, 88, 74, W, r.chance(.6) ? 1 : 0); b.frame(x, y, 88, 74, 4, c255(110, 122, 160), .6, .4); }
  for (let j = 0; j < n; j++) b.rect(0, j * w + 112, 1024, 7, c255(206, 212, 228)); return combine(b.c, m.c, S);
}
function fence(S) {                                          // chain link, alpha
  const b = new Brush(S, 62), m = new Brush(S, 62); b.fill(c255(120, 160, 140)); m.fill([0, 0, 0]); const n = 16, w = 64;
  for (let i = 0; i < n; i++) for (const s of [1, -1]) { m.g.strokeStyle = '#fff'; m.g.lineWidth = 9; for (let k = -1; k < 2; k++) { m.g.beginPath(); m.g.moveTo(i * w + k * 1024, 0); m.g.lineTo(i * w + k * 1024 + s * 1024, 1024); m.g.stroke(); } }
  b.dabs({ n: 200, len: [40, 200], w: [10, 30], cols: [c255(176, 210, 190), c255(84, 120, 108)], a: [.2, .5] }); return combine(b.c, m.c, S);
}
export const VEH = { head: 0, tail: 1, grille: 2, plate: 3, hub: 4, busFront: 5, dest: 6, trainFront: 7, seat: 8, ad: 9, crate: 10, vinyl: 11, panel: 12, floor: 13, logo: 14, tyre: 15 };
function vehicles(S) {
  const b = new Brush(S, 63); b.tile = false; b.fill(grey(.95)); const r = b.r;
  const cell = (i, fn) => { const x = (i % 4) * 256, y = Math.floor(i / 4) * 256; b.clip(x, y, 256, 256, () => fn(x, y)); };
  cell(0, (x, y) => { b.rect(x, y, 256, 256, c255(200, 206, 214)); b.circle(x + 128, y + 128, 112, c255(246, 248, 246)); b.circle(x + 128, y + 128, 86, c255(255, 252, 230)); for (let i = -4; i < 5; i++) b.line(x + 128 + i * 20, y + 48, x + 128 + i * 20, y + 208, 3, c255(190, 198, 206), .7, .3); b.blob(x + 96, y + 92, 50, 40, W, .9); b.g.strokeStyle = 'rgba(70,72,96,.9)'; b.g.lineWidth = 9; b.g.beginPath(); b.g.arc(x + 128, y + 128, 108, 0, TAU); b.g.stroke(); });
  cell(1, (x, y) => { b.rect(x, y, 256, 256, c255(200, 36, 34)); b.rect(x + 8, y + 8, 240, 110, c255(226, 52, 44)); for (let i = 0; i < 9; i++) b.rect(x + 14 + i * 27, y + 14, 5, 98, c255(150, 20, 28), .6); b.rect(x + 14, y + 16, 226, 14, c255(255, 150, 130), .6); b.frame(x + 4, y + 4, 248, 248, 8, c255(96, 20, 30), .9, .3); });
  cell(2, (x, y) => { b.rect(x, y, 256, 256, c255(66, 68, 84)); for (let i = 0; i < 9; i++) b.rect(x + 8, y + 12 + i * 27, 240, 13, c255(188, 194, 204)); b.frame(x + 4, y + 4, 248, 248, 8, c255(210, 214, 222), 1, .3); });
  cell(3, (x, y) => { b.rect(x, y, 256, 256, W); b.rect(x, y, 256, 128, c255(250, 224, 90)); b.text('品川 58', x + 40, y + 6, 176, 36, INK); b.text('12-34', x + 14, y + 40, 228, 84, INK); b.text('品川 33', x + 40, y + 134, 176, 36, G); b.text('56-78', x + 14, y + 168, 228, 84, G); b.frame(x + 3, y + 3, 250, 122, 5, INK, .8, .2); b.frame(x + 3, y + 131, 250, 122, 5, INK, .8, .2); });
  cell(4, (x, y) => { b.rect(x, y, 256, 256, c255(48, 46, 58)); b.circle(x + 128, y + 128, 92, c255(206, 210, 218)); b.circle(x + 128, y + 128, 70, c255(168, 174, 186)); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; b.circle(x + 128 + Math.cos(a) * 54, y + 128 + Math.sin(a) * 54, 11, c255(84, 86, 104)); } b.circle(x + 128, y + 128, 24, c255(232, 236, 240)); b.g.strokeStyle = 'rgba(50,48,66,.9)'; b.g.lineWidth = 5; b.g.beginPath(); b.g.arc(x + 128, y + 128, 92, 0, TAU); b.g.stroke(); });
  cell(5, (x, y) => { b.rect(x, y, 256, 256, c255(236, 248, 255)); });
  cell(6, (x, y) => { b.rect(x, y, 256, 256, c255(26, 26, 36)); b.text('ひだまり循環', x + 6, y + 6, 244, 80, c255(255, 176, 60)); b.text('いなほ方面', x + 6, y + 92, 244, 72, c255(255, 176, 60)); b.text('普通', x + 6, y + 172, 120, 78, W); b.text('回送', x + 130, y + 172, 120, 78, c255(255, 110, 90)); });
  cell(7, (x, y) => { b.rect(x, y, 256, 256, W); });
  cell(8, (x, y) => { b.rect(x, y, 256, 256, c255(52, 96, 128)); b.dabs({ n: 60, len: [30, 90], w: [6, 16], cols: [c255(78, 126, 156), c255(34, 70, 104)], a: [.2, .5], box: [x, y, x + 256, y + 256] }); for (let i = 1; i < 4; i++) b.line(x + i * 64, y, x + i * 64, y + 256, 4, c255(24, 50, 78), .8, .6); });
  cell(9, (x, y) => { b.rect(x, y, 256, 128, c255(250, 210, 70)); b.text('ひだまり牛乳', x + 8, y + 20, 240, 86, c255(206, 50, 44)); b.rect(x, y + 128, 256, 128, c255(76, 160, 214)); b.text('海苔は大森', x + 8, y + 150, 240, 84, W); });
  cell(10, (x, y) => { b.rect(x, y, 256, 256, c255(206, 156, 100)); for (let i = 0; i < 5; i++) { b.line(x, y + i * 51, x + 256, y + i * 51, 6, c255(108, 70, 48), .9, 1); } b.frame(x + 4, y + 4, 248, 248, 12, c255(150, 104, 66), 1, .4); b.text('愛媛みかん', x + 30, y + 92, 196, 60, c255(196, 64, 40)); });
  cell(11, (x, y) => { b.rect(x, y, 256, 256, c255(176, 66, 58)); b.dabs({ n: 40, len: [30, 120], w: [8, 22], cols: [c255(206, 100, 84), c255(130, 40, 44)], a: [.2, .4], box: [x, y, x + 256, y + 256] }); });
  cell(12, (x, y) => { b.rect(x, y, 256, 256, c255(70, 74, 88)); for (let i = 0; i < 4; i++) b.circle(x + 42 + i * 58, y + 80, 22, W); b.rect(x + 20, y + 140, 216, 60, c255(40, 42, 54)); });
  cell(13, (x, y) => { b.rect(x, y, 256, 256, c255(168, 156, 140)); b.speck(500, [c255(130, 118, 108), c255(206, 196, 180)], [2, 5], [.3, .7], [x, y, x + 256, y + 256]); });
  cell(14, (x, y) => { b.rect(x, y, 256, 256, W); b.poly([[x + 24, y + 96], [x + 120, y + 118], [x + 232, y + 44], [x + 168, y + 136], [x + 236, y + 212], [x + 128, y + 160], [x + 84, y + 176], [x + 98, y + 146]], c255(36, 96, 84)); });
  cell(15, (x, y) => { b.rect(x, y, 256, 256, c255(54, 52, 64)); for (let i = 0; i < 10; i++) b.line(x + i * 26, y, x + i * 26 + 12, y + 256, 5, c255(34, 32, 44), .9, .5); });
  const m = new Brush(S, 65); m.tile = false; m.fill(W); m.rect(256, 256, 256, 256, [0, 0, 0]); m.poly([[256 + 66, 512], [256 + 112, 512], [256 + 204, 256], [256 + 158, 256]], W); m.poly([[256 + 128, 512], [256 + 142, 512], [256 + 234, 256], [256 + 220, 256]], W); return combine(b.c, m.c, S);
}
const G = c255(42, 140, 84);
export const CLOTH = { futon: 0, sheet: 1, shirt: 2, towel: 3, banner: 4, awningR: 5, awningG: 6, awningB: 7, carp: 8, check: 9, noren: 10, flags: 11 };
function cloth(S) {                                          // 4 x 4 cells, alpha = shape
  const b = new Brush(S, 64), m = new Brush(S, 64); b.tile = m.tile = false; b.fill(W); m.fill(W); const r = b.r;
  const cell = (i, fn) => { const x = (i % 4) * 256, y = Math.floor(i / 4) * 256; b.clip(x, y, 256, 256, () => m.clip(x, y, 256, 256, () => fn(x, y))); };
  const folds = (x, y) => { for (let i = 0; i < 9; i++) b.blob(x + r() * 256, y + r() * 256, 16, 150, r.chance(.5) ? W : c255(110, 110, 170), .22); };
  cell(0, (x, y) => { b.rect(x, y, 256, 256, c255(246, 222, 214)); for (let i = 0; i < 26; i++) { const X = x + r() * 256, Y = y + r() * 256; for (let q = 0; q < 5; q++) b.circle(X + Math.cos(q * 1.26) * 11, Y + Math.sin(q * 1.26) * 11, 8, c255(232, 128, 140)); b.circle(X, Y, 6, c255(250, 220, 110)); } folds(x, y); });
  cell(1, (x, y) => { b.rect(x, y, 256, 256, c255(252, 252, 250)); folds(x, y); b.frame(x + 4, y + 4, 248, 248, 3, c255(170, 180, 206), .7, .5); });
  cell(2, (x, y) => { m.rect(x, y, 256, 256, [0, 0, 0]); const p = [[60, 26], [100, 12], [156, 12], [196, 26], [250, 92], [212, 124], [188, 96], [188, 244], [68, 244], [68, 96], [44, 124], [6, 92]].map(([a, c]) => [x + a, y + c]); m.poly(p, W); b.rect(x, y, 256, 256, W); folds(x, y); });
  cell(3, (x, y) => { for (let i = 0; i < 8; i++) b.rect(x, y + i * 32, 256, 32, i % 2 ? c255(250, 250, 248) : c255(112, 178, 220)); folds(x, y); });
  cell(4, (x, y) => { b.rect(x, y, 256, 256, c255(214, 50, 44)); b.text('大売出し', x + 60, y + 6, 136, 244, W, { vertical: true }); });
  [c255(222, 58, 50), c255(48, 150, 92), c255(50, 110, 196)].forEach((c, k) => cell(5 + k, (x, y) => { for (let i = 0; i < 8; i++) b.rect(x + i * 32, y, 32, 256, i % 2 ? c255(252, 250, 244) : c); b.grad(x, y, 256, 256, [[0, INK, 0], [1, INK, .2]]); }));
  cell(8, (x, y) => { m.rect(x, y, 256, 256, [0, 0, 0]); m.poly([[x + 4, y + 90], [x + 200, y + 84], [x + 252, y + 56], [x + 236, y + 128], [x + 252, y + 200], [x + 200, y + 172], [x + 4, y + 166]], W); b.rect(x, y, 256, 256, W); for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { b.g.strokeStyle = 'rgba(40,40,70,.7)'; b.g.lineWidth = 5; b.g.beginPath(); b.g.arc(x + 60 + i * 26, y + 90 + j * 24 + (i % 2) * 12, 13, -1.3, 1.3); b.g.stroke(); } b.circle(x + 26, y + 118, 14, W); b.circle(x + 26, y + 118, 7, INK); });
  cell(9, (x, y) => { for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) b.rect(x + i * 32, y + j * 32, 32, 32, (i + j) % 2 ? W : c255(236, 120, 90)); });
  cell(10, (x, y) => { b.rect(x, y, 256, 256, c255(36, 68, 132)); b.text('ゆ', x + 40, y + 20, 176, 200, W, { font: JPM, weight: 900 }); for (let i = 1; i < 4; i++) { b.line(x + i * 64, y + 90, x + i * 64, y + 256, 4, c255(14, 28, 66), .9, .8); m.rect(x + i * 64 - 2, y + 130, 4, 126, [0, 0, 0]); } });
  cell(11, (x, y) => { m.rect(x, y, 256, 256, [0, 0, 0]); [c255(226, 66, 56), c255(250, 206, 70), c255(66, 150, 210), c255(92, 176, 104)].forEach((c, i) => { b.rect(x + i * 64, y, 64, 256, c); m.poly([[x + i * 64 + 2, y], [x + i * 64 + 62, y], [x + i * 64 + 32, y + 236]], W); }); });
  return combine(b.c, m.c, S);
}
function goods(S) {                                           // crates seen from above etc. 4 x 4 cells
  const b = new Brush(S, 65); b.tile = false; b.fill(c255(150, 110, 78)); const r = b.r;
  const cs = [c255(246, 146, 44), c255(216, 52, 48), c255(150, 200, 88), c255(248, 210, 80), c255(110, 60, 140), c255(232, 238, 206), c255(92, 160, 74), c255(222, 158, 84), c255(240, 130, 160), c255(120, 176, 214), c255(252, 246, 230), c255(190, 90, 60), c255(250, 180, 120), c255(180, 210, 220), c255(120, 82, 60), c255(210, 60, 90)];
  cs.forEach((c, i) => { const x = (i % 4) * 256, y = Math.floor(i / 4) * 256; b.clip(x, y, 256, 256, () => { b.rect(x, y, 256, 256, mulc(c, .45)); for (let k = 0; k < 74; k++) { const X = x + r() * 256, Y = y + r() * 256, q = r.range(20, 30); b.circle(X + 3, Y + 4, q, mulc(c, .5)); b.circle(X, Y, q, mixc(c, r.pick([W, K]), r() * .16)); b.circle(X - q * .3, Y - q * .35, q * .32, W, .45); } b.frame(x + 6, y + 6, 244, 244, 18, c255(176, 126, 80), 1, .5); b.frame(x + 14, y + 14, 228, 228, 4, c255(84, 52, 42), .9, .5); }); });
  return b;
}
function hillside(S) {                                        // distant wooded slopes
  const b = new Brush(S, 66), r = b.r; b.fill([.42, .42, .42]);
  for (let i = 0; i < 900; i++) { const y = i / 900 * 1100 - 40, x = r() * 1024, q = r.range(26, 56), t = r.range(.42, .72); b.wrap(x, y, 70, () => { b.circle(x, y + 8, q, [t * .52, t * .52, t * .56]); b.circle(x, y, q * .92, [t * .82, t * .82, t * .80]); b.circle(x - q * .2, y - q * .25, q * .6, [t * 1.18, t * 1.18, t * 1.08]); }); } return b;
}
// -------------------------------------------------------------- leaves
const leafA = S => leafLayer(S, 71, [clumpCell({ n: 210, L: [42, 66], W: .36 }), clumpCell({ n: 320, L: [28, 44], W: .42, kind: 'round' }), clumpCell({ n: 170, L: [56, 84], W: .30 }), clumpCell({ n: 260, L: [32, 52], W: .40, core: .6 })]);
const leafB = S => leafLayer(S, 72, [
  clumpCell({ n: 420, L: [48, 84], W: .07, kind: 'needle', core: .5 }),
  (leaf, cx, cy, r) => { for (let j = 0; j < 9; j++) { const y = cy + 220 - j * 50, w = 200 - j * 20; for (let i = 0; i < 46; i++) { const s = r.sign(), x = cx + s * r() * w * .3; leaf(x, y + r.range(-26, 20), r.range(50, 90) * (1 - j * .05), r.range(9, 15), s > 0 ? r.range(-.1, .9) : Math.PI - r.range(-.1, .9), clamp(.3 + (s < 0 ? .22 : 0) + r.range(-.1, .16) + j * .03), 'leaf'); } } },
  (leaf, cx, cy, r) => { for (let i = 0; i < 210; i++) { const t = r() * TAU, q = Math.sqrt(r()) * 190; leaf(cx + Math.cos(t) * q, cy + Math.sin(t) * q, r.range(60, 96), r.range(7, 11), r.range(.4, 2.7), clamp(.4 + (-Math.sin(t) * q / 190) * .25 + r.range(-.14, .16)), 'leaf'); } },
  clumpCell({ n: 150, L: [70, 104], W: .42, core: .55 }),
]);
const tuft = S => leafLayer(S, 73, [0, 1, 2, 3].map(k => (leaf, cx, cy, r) => {
  const n = [46, 30, 60, 70][k], H = [330, 260, 440, 470][k], sp = [150, 190, 110, 120][k];
  for (let i = 0; i < n; i++) { const x = cx + r.range(-1, 1) * sp * .7, h = H * r.range(.45, 1); leaf(x, cy + 250, h, r.range(8, 15) * (k === 1 ? 1.6 : 1), -Math.PI / 2 + (x - cx) / sp * .55 + r.range(-.16, .16), clamp(.42 + r.range(-.2, .26)), 'leaf'); }
  if (k === 3) for (let i = 0; i < 24; i++) { const x = cx + r.range(-1, 1) * 120, y = cy - r.range(60, 210); for (let q = 0; q < 6; q++) leaf(x + q * 3, y + q * 12, 20, 8, .9, .95, 'round'); }
}));
function flowers(S) {                                         // coloured petals: sunflower, blossom clump, hydrangea, mixed flower bed
  const b = new Brush(S, 74), m = new Brush(S, 74); b.tile = m.tile = false; b.fill(c255(90, 150, 70)); m.fill([0, 0, 0]); const r = b.r;
  const leaf = (x, y, L, w, a, c) => { for (const [q, col] of [[b, c], [m, W]]) { const g = q.g; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = `rgb(${col.map(v => clamp(v) * 255 | 0)})`; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * .4, -w * 1.4, L, 0); g.quadraticCurveTo(L * .4, w * 1.4, 0, 0); g.fill(); g.restore(); } };
  const dot = (x, y, q, c) => { b.circle(x, y, q, c); m.circle(x, y, q, W); };
  // sunflower on a stalk
  { const x = 256, y = 175; for (const q of [b, m]) q.poly([[x - 8, y], [x + 8, y], [x + 10, 510], [x - 10, 510]], q === m ? W : c255(92, 150, 62)); for (const [Y, s] of [[300, 1], [350, -1], [420, 1], [440, -1]]) leaf(x, Y, 130, 34, s > 0 ? -.35 : Math.PI + .35, c255(98, 164, 66)); for (let i = 0; i < 22; i++) leaf(x + Math.cos(i / 22 * TAU) * 40, y + Math.sin(i / 22 * TAU) * 40, 96, 17, i / 22 * TAU, i % 2 ? c255(255, 206, 44) : c255(250, 178, 30)); dot(x, y, 58, c255(112, 66, 40)); dot(x, y, 42, c255(140, 84, 46)); for (let i = 0; i < 40; i++) b.circle(x + r.range(-36, 36), y + r.range(-36, 36), 4, c255(86, 48, 34)); }
  { const cx = 768, cy = 256; dot(cx, cy, 160, c255(236, 156, 186)); for (let i = 0; i < 260; i++) { const t = r() * TAU, q = Math.sqrt(r()) * 210, X = cx + Math.cos(t) * q, Y = cy + Math.sin(t) * q * .92, c = mixc(c255(246, 178, 204), c255(255, 236, 244), clamp(.5 - Math.sin(t) * q / 300 + r.range(-.3, .3))); for (let k = 0; k < 5; k++) dot(X + Math.cos(k * 1.257 + i) * 10, Y + Math.sin(k * 1.257 + i) * 10, 9, c); b.circle(X, Y, 4, c255(226, 108, 140)); } }
  { const cx = 256, cy = 768; for (let i = 0; i < 40; i++) leaf(cx, cy + 40, r.range(150, 230), 44, r() * TAU, mixc(c255(70, 140, 74), c255(120, 184, 84), r())); for (const [dx, dy, c] of [[-80, -60, c255(112, 142, 226)], [70, -90, c255(150, 130, 226)], [10, 40, c255(120, 176, 236)], [110, 50, c255(196, 140, 220)], [-110, 70, c255(130, 156, 232)]]) for (let i = 0; i < 60; i++) { const t = r() * TAU, q = Math.sqrt(r()) * 62; dot(cx + dx + Math.cos(t) * q, cy + dy + Math.sin(t) * q, 11, mixc(c, r.pick([W, K]), r() * .3)); } }
  { const cx = 768; for (let i = 0; i < 26; i++) { const x = cx + r.range(-210, 210), h = r.range(150, 380), y = 1016 - h; for (const q of [b, m]) q.line(x, 1016, x + r.range(-20, 20), y, 7, q === m ? W : c255(92, 156, 66), 1, 2); leaf(x, 1016 - h * .4, 70, 16, r.chance(.5) ? -.6 : Math.PI + .6, c255(110, 172, 70)); const c = r.pick([c255(240, 84, 90), c255(255, 214, 82), c255(250, 160, 200), c255(250, 250, 250), c255(236, 122, 60)]); for (let k = 0; k < 7; k++) dot(x + Math.cos(k * .9) * 15, y + Math.sin(k * .9) * 15, 13, mixc(c, W, r() * .25)); dot(x, y, 9, c255(250, 210, 80)); } }
  return combine(b.c, m.c, S);
}

export const LAYERS = [
  ['flat', flat], ['plaster', plaster], ['planksV', planksV], ['planksH', planksH], ['block', block], ['brick', brick], ['concrete', concrete], ['stone', stone],
  ['roofMetal', roofMetal], ['roofTile', roofTile], ['roofSlate', roofSlate], ['corr', corr],
  ['lane', lane], ['asphalt', asphalt], ['pave', pave], ['dirt', dirt], ['grass', grass], ['ballast', ballast], ['paddy', paddy], ['soil', soil], ['flag', flagstone], ['wood', wood], ['hedge', hedge], ['hill', hillside],
  ['win', windows], ['door', doors], ['shop', shops], ['sign', signs], ['sign2', signs2], ['tower', tower], ['fence', fence], ['veh', vehicles], ['cloth', cloth], ['goods', goods],
  ['leafA', leafA], ['leafB', leafB], ['tuft', tuft], ['flower', flowers],
];
export const T = Object.fromEntries(LAYERS.map(([n], i) => [n, i]));
