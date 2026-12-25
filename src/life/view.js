// What the camera can see, so that nothing is animated or drawn for nobody.
export class View {
  constructor() { this.p = new Float64Array(20); this.x = this.y = this.z = 0; }
  update(cam) { const a = cam.projectionMatrix.elements, b = cam.matrixWorldInverse.elements, m = this.m ??= new Float64Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; m[c * 4 + r] = s; }
    const set = (i, s, r) => { let x = m[3] + s * m[r], y = m[7] + s * m[4 + r], z = m[11] + s * m[8 + r], w = m[15] + s * m[12 + r]; const l = Math.hypot(x, y, z); this.p[i * 4] = x / l; this.p[i * 4 + 1] = y / l; this.p[i * 4 + 2] = z / l; this.p[i * 4 + 3] = w / l; }; set(0, 1, 0); set(1, -1, 0); set(2, 1, 1); set(3, -1, 1); const e = cam.matrixWorld.elements; this.x = e[12]; this.y = e[13]; this.z = e[14]; this.fx = -e[8]; this.fz = -e[10]; }
  dist(x, z) { return Math.hypot(x - this.x, z - this.z); }
  sees(x, y, z, r) { const p = this.p; for (let i = 0; i < 16; i += 4) if (p[i] * x + p[i + 1] * y + p[i + 2] * z + p[i + 3] < -r) return false; return true; }
  // worth drawing: in view, or close enough to throw a shadow into view
  need(x, y, z, r, far, near = 16) { const d = this.dist(x, z); return d < near + r || (d < far + r && this.sees(x, y, z, r)); }
}
const M = new Float32Array(16);
// matrix from position, heading, nose-down pitch, roll and scale
export function mtx(x, y, z, yaw, pitch = 0, roll = 0, sx = 1, sy = 1, sz = 1) { const cy = Math.cos(yaw), s = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll); M[0] = (cr * cy + sr * sp * s) * sx; M[1] = sr * cp * sx; M[2] = (-cr * s + sr * sp * cy) * sx; M[3] = 0; M[4] = (-sr * cy + cr * sp * s) * sy; M[5] = cr * cp * sy; M[6] = (sr * s + cr * sp * cy) * sy; M[7] = 0; M[8] = cp * s * sz; M[9] = -sp * sz; M[10] = cp * cy * sz; M[11] = 0; M[12] = x; M[13] = y; M[14] = z; M[15] = 1; return M; }
