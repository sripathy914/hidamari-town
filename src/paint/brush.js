// A little paint box on top of Canvas2D: dabs, wobbly lines, washes and leaves, all tileable.
import { rng, css, noise2, TAU, lerp, clamp } from '../core/util.js';

export const JP = '"Yu Gothic UI","Yu Gothic","Meiryo","Hiragino Kaku Gothic ProN","Noto Sans JP","Noto Sans CJK JP","MS PGothic",sans-serif';
export const JPM = '"Yu Mincho","Hiragino Mincho ProN","Noto Serif JP","MS PMincho",serif';

export class Brush {
  // every texture is designed on a 1024 x 1024 board, whatever its real size
  constructor(S, seed = 1) {
    this.S = S; this.c = document.createElement('canvas'); this.c.width = this.c.height = S;
    this.g = this.c.getContext('2d'); this.g.scale(S / 1024, S / 1024); this.r = rng(seed); this.tile = true; this.seed = seed;
  }
  fill(col, a = 1) { this.g.fillStyle = css(col, a); this.g.fillRect(0, 0, 1024, 1024); return this; }
  rect(x, y, w, h, col, a = 1) { this.g.fillStyle = css(col, a); this.g.fillRect(x, y, w, h); return this; }
  wrap(x, y, rad, fn) {
    const g = this.g;
    if (!this.tile) return fn();
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      if (x + i * 1024 + rad < 0 || x + i * 1024 - rad > 1024 || y + j * 1024 + rad < 0 || y + j * 1024 - rad > 1024) continue;
      if (!i && !j) fn(); else { g.save(); g.translate(i * 1024, j * 1024); fn(); g.restore(); }
    }
  }
  // soft round wash
  blob(x, y, rx, ry, col, a) {
    const g = this.g, R = Math.max(rx, ry);
    this.wrap(x, y, R, () => {
      g.save(); g.translate(x, y); g.scale(rx / R, ry / R);
      const q = g.createRadialGradient(0, 0, 0, 0, 0, R); q.addColorStop(0, css(col, a)); q.addColorStop(.55, css(col, a * .55)); q.addColorStop(1, css(col, 0));
      g.fillStyle = q; g.fillRect(-R, -R, 2 * R, 2 * R); g.restore();
    });
  }
  washes(n, cols, rad, a, box = [0, 0, 1024, 1024]) {
    const r = this.r;
    for (let i = 0; i < n; i++) this.blob(r.range(box[0], box[2]), r.range(box[1], box[3]), r.range(rad[0], rad[1]), r.range(rad[0], rad[1]) * r.range(.5, 1), r.pick(cols), r.range(a[0], a[1]));
    return this;
  }
  // brush dabs: short curved strokes, optionally split into bristles
  dabs({ n, len = [30, 90], w = [6, 20], ang = 0, angJ = Math.PI, cols, a = [.05, .2], dry = 0, box = [0, 0, 1024, 1024], bend = .25 }) {
    const g = this.g, r = this.r; g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const x = r.range(box[0], box[2]), y = r.range(box[1], box[3]), L = r.range(len[0], len[1]) / 2, W = r.range(w[0], w[1]), t = ang + (r() - .5) * 2 * angJ, c = r.pick(cols), al = r.range(a[0], a[1]);
      const dx = Math.cos(t) * L, dy = Math.sin(t) * L, b = (r() - .5) * 2 * bend * L, k = dry ? dry : 1, off = [];
      for (let q = 0; q < k; q++) off.push([(k > 1 ? (q / (k - 1) - .5) : 0) * W, r.range(.5, 1.1), r.range(.6, 1), r.range(-.12, .12) * L]);
      this.wrap(x, y, L + W, () => {
        for (const [o, m, s, e] of off) {
          g.strokeStyle = css(c, al * m); g.lineWidth = k > 1 ? W / k * 1.3 : W; g.beginPath();
          const ox = -dy / L * o, oy = dx / L * o;
          g.moveTo(x - dx * s + ox + e, y - dy * s + oy); g.quadraticCurveTo(x - dy / L * b + ox, y + dx / L * b + oy, x + dx * s + ox + e, y + dy * s + oy); g.stroke();
        }
      });
    }
    return this;
  }
  // hand-drawn line: wanders a little and changes weight, but still meets itself at tile borders
  line(x0, y0, x1, y1, w, col, a = 1, wob = 1.5) {
    const g = this.g, L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(L / 30)), s = this.r() * 100, nx = -(y1 - y0) / L, ny = (x1 - x0) / L;
    g.lineCap = 'round'; let px = x0, py = y0;
    for (let i = 1; i <= n; i++) {
      const t = i / n, o = i === n ? 0 : (noise2(t * n * .45, s) - .5) * 2 * wob, x = lerp(x0, x1, t) + nx * o, y = lerp(y0, y1, t) + ny * o;
      g.strokeStyle = css(col, a * (.72 + .28 * noise2(t * n * .6, s + 9))); g.lineWidth = w * (.70 + .6 * noise2(t * n * .5, s + 5)); g.beginPath(); g.moveTo(px, py); g.lineTo(x, y); g.stroke(); px = x; py = y;
    }
    return this;
  }
  frame(x, y, w, h, lw, col, a = 1, wob = 1) { this.line(x, y, x + w, y, lw, col, a, wob); this.line(x + w, y, x + w, y + h, lw, col, a, wob); this.line(x + w, y + h, x, y + h, lw, col, a, wob); this.line(x, y + h, x, y, lw, col, a, wob); return this; }
  speck(n, cols, s = [1, 3], a = [.1, .4], box = [0, 0, 1024, 1024]) {
    const g = this.g, r = this.r;
    for (let i = 0; i < n; i++) { g.fillStyle = css(r.pick(cols), r.range(a[0], a[1])); const q = r.range(s[0], s[1]); g.fillRect(r.range(box[0], box[2]), r.range(box[1], box[3]), q, q * r.range(.6, 1.2)); }
    return this;
  }
  grad(x, y, w, h, stops, vertical = true) { const g = this.g, q = vertical ? g.createLinearGradient(0, y, 0, y + h) : g.createLinearGradient(x, 0, x + w, 0); for (const [t, c, a = 1] of stops) q.addColorStop(t, css(c, a)); g.fillStyle = q; g.fillRect(x, y, w, h); return this; }
  poly(pts, col, a = 1) { const g = this.g; g.fillStyle = css(col, a); g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); return this; }
  round(x, y, w, h, rad, col, a = 1) { const g = this.g; g.fillStyle = css(col, a); g.beginPath(); g.roundRect(x, y, w, h, rad); g.fill(); return this; }
  circle(x, y, r, col, a = 1) { const g = this.g; g.fillStyle = css(col, a); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); return this; }
  clip(x, y, w, h, fn) { const g = this.g; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); fn(); g.restore(); return this; }
  // text squeezed to fit a box; vertical = Japanese top-to-bottom sign
  text(s, x, y, w, h, col, { font = JP, weight = 800, vertical = false, stroke = null, sw = 6, pad = .08 } = {}) {
    const g = this.g; g.save(); g.fillStyle = css(col); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    if (vertical) {
      const ch = [...s], fs = Math.min(w * (1 - pad * 2), h * (1 - pad) / ch.length); g.font = `${weight} ${fs}px ${font}`; const st = Math.min(h * (1 - pad) / ch.length, fs * 1.18), y0 = y + h / 2 - st * (ch.length - 1) / 2;
      ch.forEach((c, i) => { const yy = y0 + i * st + fs * .04; g.save(); g.translate(x + w / 2, yy); if ('ー－-〜'.includes(c)) g.rotate(Math.PI / 2); if (stroke) { g.strokeStyle = css(stroke); g.lineWidth = sw; g.strokeText(c, 0, 0); } g.fillText(c, 0, 0); g.restore(); });
    } else {
      let fs = h * (1 - pad * 2); g.font = `${weight} ${fs}px ${font}`; const m = g.measureText(s).width, mw = w * (1 - pad * 2), k = Math.min(1, mw / m);
      g.translate(x + w / 2, y + h / 2 + fs * .05); g.scale(k > .62 ? k : k * 1.0, k > .62 ? 1 : k / .62 > 1 ? 1 : k / .62);
      if (stroke) { g.strokeStyle = css(stroke); g.lineWidth = sw; g.strokeText(s, 0, 0); } g.fillText(s, 0, 0);
    }
    g.restore(); return this;
  }
}

// Leaves are painted twice: tone (for the four-step colour ramp) and coverage.
export function leafLayer(S, seed, cells) {
  const T = new Brush(S, seed), A = new Brush(S, seed); T.tile = A.tile = false; T.fill([.45, .45, .45]); A.fill([0, 0, 0]);
  const r = rng(seed * 7 + 3);
  const leaf = (x, y, L, W, ang, tone, kind) => {
    for (const [b, c, a] of [[T, [tone, tone, tone], 1], [A, [1, 1, 1], 1]]) {
      const g = b.g; g.save(); g.translate(x, y); g.rotate(ang); g.fillStyle = css(c, a); g.beginPath();
      if (kind === 'needle') { g.moveTo(0, -W); g.lineTo(L, 0); g.lineTo(0, W); }
      else if (kind === 'round') g.ellipse(L * .5, 0, L * .55, W, 0, 0, TAU);
      else { g.moveTo(0, 0); g.quadraticCurveTo(L * .42, -W * 1.5, L, 0); g.quadraticCurveTo(L * .42, W * 1.5, 0, 0); }
      g.closePath(); g.fill();
      if (b === T && kind !== 'needle') { g.strokeStyle = css([tone - .16, tone - .16, tone - .16], .55); g.lineWidth = 2.2; g.stroke(); }
      g.restore();
    }
  };
  cells.forEach((k, i) => {
    const cx = (i % 2) * 512 + 256, cy = Math.floor(i / 2) * 512 + 256; k(leaf, cx, cy, r, T, A);
  });
  return combine(T.c, A.c, S);
}
// colour from one canvas, alpha from the red channel of the other (keeps colour under transparent pixels)
export function combine(rgb, alpha, S) {
  const a = rgb.getContext('2d').getImageData(0, 0, S, S), b = alpha.getContext('2d').getImageData(0, 0, S, S).data; for (let i = 0; i < b.length; i += 4) a.data[i + 3] = b[i]; return a;
}
export const clumpCell = ({ n = 190, R = 215, L = [40, 62], W = .34, kind = 'leaf', core = .72, sun = [-.45, -.75] }) => (leaf, cx, cy, r, T, A) => {
  T.circle(cx, cy, R * core, [.30, .30, .30]); A.circle(cx, cy, R * core, [1, 1, 1]);
  const pts = [];
  for (let i = 0; i < n; i++) { const t = r() * TAU, q = Math.sqrt(r()) * R * .86; pts.push([Math.cos(t) * q, Math.sin(t) * q * .92, q / R]); }
  for (let i = 0; i < 40; i++) { const t = i / 40 * TAU + r() * .1, q = R * r.range(.72, .90); pts.push([Math.cos(t) * q, Math.sin(t) * q * .92, .95]); }
  // back leaves first (dark), then lighter ones towards the light
  const key = p => (p[0] * sun[0] + p[1] * sun[1]) / R; pts.sort((a, b) => key(a) - key(b) + (r() - .5) * .7);
  pts.forEach((p, i) => {
    const l = r.range(L[0], L[1]), out = Math.atan2(p[1], p[0]) + (r() - .5) * 1.6, tone = clamp(.40 + key(p) * .26 + (i / pts.length - .5) * .34 + (r() - .5) * .16, .12, .95);
    leaf(cx + p[0] - Math.cos(out) * l * .4, cy + p[1] - Math.sin(out) * l * .4, l, l * W, out, tone, kind);
  });
};
