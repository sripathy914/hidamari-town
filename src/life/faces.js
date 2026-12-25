// Drawn faces: ten kinds of people, four expressions each (eyes open, blink, talking, happy). 8 x 8 cells of 256.
import * as THREE from 'three';
export const FACE = { boy: 0, girl: 1, man: 2, woman: 3, suit: 4, mother: 5, grandpa: 6, grandma: 7, worker: 8, kayal: 9 };
export const OPEN = 0, BLINK = 1, TALK = 2, HAPPY = 3;
export const faceIndex = (kind, frame) => kind * 4 + frame;
const INK = '#33242c';
export function paintFaces(aniso = 8) {
  const S = 2048, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.lineCap = g.lineJoin = 'round';
  const spec = [
    // eye spacing, eye y, width, height, iris, brow (y, thickness, tilt), mouth y, lashes, extras
    { sp: 45, ey: 128, w: 20, h: 29, iris: '#5b3a2a', by: 84, bt: 7, bk: 3, my: 192, lash: 5, blush: .55 }, { sp: 46, ey: 128, w: 22, h: 31, iris: '#6a4030', by: 82, bt: 5, bk: 0, my: 192, lash: 7, blush: .6, wing: 1 },
    { sp: 45, ey: 124, w: 18, h: 21, iris: '#4a3530', by: 88, bt: 9, bk: 4, my: 194, lash: 6 }, { sp: 46, ey: 126, w: 21, h: 27, iris: '#5e3b30', by: 86, bt: 5, bk: 1, my: 193, lash: 8, wing: 1, blush: .4, lip: 1 },
    { sp: 45, ey: 126, w: 16, h: 16, iris: '#3e302e', by: 88, bt: 8, bk: 3, my: 195, lash: 6, glass: 1 }, { sp: 45, ey: 127, w: 20, h: 23, iris: '#543629', by: 88, bt: 5, bk: 0, my: 193, lash: 7, wing: 1, blush: .4, lip: 1 },
    { sp: 44, ey: 128, w: 14, h: 8, iris: '#3e302e', by: 92, bt: 11, bk: -4, my: 202, lash: 5, old: 1, grey: '#e9e6e2', stache: 1 }, { sp: 44, ey: 129, w: 14, h: 9, iris: '#3e302e', by: 94, bt: 6, bk: -3, my: 197, lash: 5, old: 1, grey: '#d8d4d2', glass: 2, blush: .35 },
    { sp: 45, ey: 124, w: 15, h: 14, iris: '#3e302e', by: 92, bt: 12, bk: 6, my: 196, lash: 6, stubble: 1 }, { sp: 46, ey: 126, w: 22, h: 28, iris: '#3a2620', by: 86, bt: 6, bk: 1, my: 192, lash: 9, wing: 1, blush: .35, lip: 1, bindi: 1 },
  ];
  spec.forEach((s, k) => { for (let f = 0; f < 4; f++) {
    const i = k * 4 + f, X = (i % 8) * 256, Y = (7 - Math.floor(i / 8)) * 256; g.save(); g.beginPath(); g.rect(X, Y, 256, 256); g.clip(); g.translate(X, Y);
    const line = (pts, w, col = INK, a = 1) => { g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(...pts[0]); pts.length === 2 ? g.lineTo(...pts[1]) : g.quadraticCurveTo(...pts[1], ...pts[2]); g.stroke(); g.globalAlpha = 1; };
    const el = (x, y, rx, ry, col, a = 1) => { g.globalAlpha = a; g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); g.globalAlpha = 1; };
    if (s.blush) for (const d of [-1, 1]) { const q = g.createRadialGradient(128 + d * 74, 166, 2, 128 + d * 74, 166, 26); q.addColorStop(0, `rgba(240,110,100,${s.blush})`); q.addColorStop(1, 'rgba(240,110,100,0)'); g.fillStyle = q; g.fillRect(0, 100, 256, 120); }
    for (const d of [-1, 1]) {
      const x = 128 + d * s.sp, y = s.ey;
      line([[x - d * 19, s.by + s.bk * .4 + (f === 3 ? -5 : 0)], [x + d * 2, s.by - 7 + (f === 3 ? -5 : 0)], [x + d * 22, s.by + 4 - s.bk + (f === 3 ? -3 : 0)]], s.bt, s.grey ?? (k === 1 || k === 3 ? '#5a3a34' : INK));   // brow
      if (f === 1) { line([[x - s.w - 3, y + 6], [x, y + 13], [x + s.w + 3, y + 6]], s.lash); if (s.wing) line([[x + d * (s.w + 2), y + 6], [x + d * (s.w + 9), y + 3]], 4); }
      else if (f === 3) { line([[x - s.w - 3, y + 8], [x, y - 12], [x + s.w + 3, y + 8]], s.lash + 1); }
      else if (s.h < 11) { line([[x - s.w, y + 2], [x, y - 4], [x + s.w, y + 3]], s.lash); el(x, y + 3, 6, 6, INK); }
      else {
        el(x, y, s.w + 2, s.h, '#fffdfa'); g.save(); g.beginPath(); g.ellipse(x, y, s.w + 2, s.h, 0, 0, 7); g.clip();
        const ix = x - d * 1.5; el(ix, y + 2, s.w * .80, s.h * .86, s.iris); el(ix, y + s.h * .42, s.w * .58, s.h * .38, '#a8745a', .75); el(ix, y, s.w * .42, s.h * .46, '#1f1519'); el(ix - 5, y - s.h * .36, s.w * .30, s.h * .24, '#ffffff'); el(ix + 6, y + s.h * .42, s.w * .16, s.h * .12, '#ffffff', .85); g.fillStyle = 'rgba(70,50,80,.28)'; g.fillRect(x - 40, y - s.h - 2, 80, s.h * .5); g.restore();
        line([[x - s.w - 3, y - s.h * .40], [x, y - s.h * 1.28], [x + s.w + 3, y - s.h * .40]], s.lash); if (s.wing) { line([[x + d * (s.w + 1), y - s.h * .42], [x + d * (s.w + 9), y - s.h * .66]], 5); line([[x + d * (s.w - 1), y - s.h * .2], [x + d * (s.w + 7), y - s.h * .30]], 3.5); } line([[x - s.w * .6, y + s.h + 1], [x, y + s.h + 3], [x + s.w * .6, y + s.h + 1]], 2.2, INK, .55);
      }
    }
    line([[127, 158], [131, 164], [126, 168]], 3, '#a8604e', .75);                                     // nose
    const my = s.my, lip = s.lip ? '#c4534e' : '#8a3a38';
    if (s.stache) { g.fillStyle = s.grey; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(128, 178); g.quadraticCurveTo(128 + d * 30, 172, 128 + d * 44, 194); g.quadraticCurveTo(128 + d * 20, 192, 128, 188); g.fill(); } }
    if (f === 2) { g.fillStyle = '#7c2c30'; g.beginPath(); g.ellipse(128, my + 3, 15, 12, 0, 0, 7); g.fill(); g.save(); g.clip(); el(128, my + 13, 11, 7, '#e8786c'); g.restore(); line([[115, my - 4], [128, my - 9], [141, my - 4]], 3, INK, .9); }
    else if (f === 3) { g.fillStyle = '#7c2c30'; g.beginPath(); g.moveTo(106, my - 7); g.quadraticCurveTo(128, my - 2, 150, my - 7); g.quadraticCurveTo(146, my + 17, 128, my + 18); g.quadraticCurveTo(110, my + 17, 106, my - 7); g.fill(); g.save(); g.clip(); el(128, my + 18, 14, 8, '#e8786c'); g.fillStyle = '#fffaf4'; g.fillRect(108, my - 8, 40, 7); g.restore(); line([[104, my - 8], [128, my - 1], [152, my - 8]], 3.4, INK); }
    else if (s.lip) { line([[113, my], [128, my + 8], [143, my]], 4.6, lip); } else line([[112, my], [128, my + (s.stubble ? 3 : 9)], [144, my]], 4.4, INK);
    if (s.old) for (const d of [-1, 1]) { line([[128 + d * 30, 172], [128 + d * 38, 188], [128 + d * 34, 204]], 2.6, '#b07a66', .7); line([[128 + d * 70, 122], [128 + d * 80, 118]], 2.4, '#b07a66', .7); line([[128 + d * 70, 130], [128 + d * 80, 131]], 2.4, '#b07a66', .7); }
    if (s.stubble) { g.fillStyle = 'rgba(70,60,80,.16)'; g.beginPath(); g.ellipse(128, 214, 60, 34, 0, 0, 7); g.fill(); } if (s.bindi) el(128, 96, 5, 5, '#c22a3a');
    if (s.glass) for (const d of [-1, 1]) { g.strokeStyle = s.glass === 2 ? '#9a6a3a' : '#2f2f3c'; g.lineWidth = 5; g.beginPath(); s.glass === 2 ? g.ellipse(128 + d * 45, s.ey + 2, 29, 25, 0, 0, 7) : g.roundRect(128 + d * 45 - 30, s.ey - 20, 60, 42, 12); g.stroke(); g.fillStyle = 'rgba(200,230,255,.16)'; g.fill(); line([[128 + d * 15, s.ey], [128 + d * 8, s.ey - 4], [128, s.ey - 5]], 4, s.glass === 2 ? '#9a6a3a' : '#2f2f3c'); line([[128 + d * 75, s.ey - 4], [128 + d * 100, s.ey - 8]], 5, s.glass === 2 ? '#9a6a3a' : '#2f2f3c'); }
    g.restore();
  } });
  const t = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = aniso; t.premultiplyAlpha = false; t.colorSpace = THREE.NoColorSpace; return t;
}
