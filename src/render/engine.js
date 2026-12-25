// Renderer: draws the town as a painting. Colour + line data in one pass, ink lines and paper in the last.
import * as THREE from 'three';
import * as S from './shaders.js';
import { LAYERS } from '../paint/layers.js';
import { fbm2, hash2, clamp, lerp, smooth, hex } from '../core/util.js';

THREE.ColorManagement.enabled = false;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const WORLD = { x0: -310, z0: -225, x1: 250, z1: 350 };

export const U = {
  uTime: { value: 0 }, uNight: { value: 0 }, uHazeK: { value: .0021 }, uWind: { value: 1 }, uCam: { value: v3() },
  uSunDir: { value: v3(.5, .7, .5) }, uSunCol: { value: v3(1, 1, 1) }, uShadeCol: { value: v3(.6, .6, .8) }, uHazeCol: { value: v3(.7, .86, .96) }, uHazeSun: { value: v3(1, 1, .9) },
  uNoise: { value: null }, uLamp: { value: null }, uLampRect: { value: new THREE.Vector4(WORLD.x0, WORLD.z0, WORLD.x1 - WORLD.x0, WORLD.z1 - WORLD.z0) }, uLampCol: { value: v3(1, .80, .50) },
  uHead: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uHeadD: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) },
  uShadS: { value: null }, uShadD: { value: null }, uShadSM: { value: new THREE.Matrix4() }, uShadDM: { value: new THREE.Matrix4() }, uShadOn: { value: 1 },
  uTex: { value: null }, uSkyRef: { value: v3(.6, .8, .95) }, uLitShare: { value: .62 }, uTint: { value: v3(1, 1, 1) }, uSeasonMix: { value: 0 },
  uBones: { value: null }, uMe: { value: -1 }, uFace: { value: null }, uCloud: { value: null }, uCloudAmt: { value: 1 },
  uSkyTop: { value: v3() }, uSkyMid: { value: v3() }, uSkyLow: { value: v3() }, uCloudLit: { value: v3() }, uCloudMid: { value: v3() }, uCloudDark: { value: v3() }, uMoonDir: { value: v3(.42, .62, -.55).normalize() },
  uWatA: { value: v3() }, uWatB: { value: v3() },
  uSeasA: { value: new THREE.Vector4(0, 1, 0, 0) }, uSeasB: { value: new THREE.Vector4(0, 1, 0, 0) }, uSeas: { value: new THREE.Vector4(0, 0, 9999, 18) }, uRing: { value: 0 },
  uTop: { value: null }, uCrown: { value: null }, uTopRect: { value: new THREE.Vector4(WORLD.x0, WORLD.z0, WORLD.x1 - WORLD.x0, WORLD.z1 - WORLD.z0) }, uMeP: { value: new THREE.Vector4(0, -99, 0, .8) }, uGrassR: { value: 46 }, uAir: { value: 1 }, uGust: { value: 1 }, uGroundA: { value: v3(.86, .76, .58) }, uGroundB: { value: v3(.56, .54, .60) }, uDeep: { value: 0 }, uShore: { value: 0 }, uStarSea: { value: 0 },
};

// hour, sun, shade, skyTop, skyMid, skyLow, haze, hazeSun, cloudLit, cloudMid, cloudDark, waterA, waterB, skyRef, night
const N0 = [[.40, .50, .82], [.215, .27, .50], [.030, .065, .215], [.065, .135, .355], [.15, .25, .49], [.12, .19, .39], [.14, .21, .42], [.30, .38, .63], [.20, .27, .50], [.11, .16, .36], [.05, .10, .26], [.10, .19, .40], [.10, .17, .38], 1];
const DAY = [
  [0, ...N0], [4.7, ...N0],
  [5.7, [1.02, .74, .62], [.50, .46, .70], [.24, .36, .70], [.66, .62, .82], [1.0, .80, .66], [.86, .76, .80], [1., .80, .55], [1., .88, .80], [.86, .72, .82], [.60, .56, .76], [.36, .42, .64], [.72, .62, .72], [.80, .72, .82], .22],
  [7.4, [1.07, 1.01, .90], [.575, .625, .87], [.075, .37, .80], [.31, .645, .94], [.78, .92, .97], [.68, .86, .965], [.98, .96, .86], [1., 1., .99], [.83, .89, .975], [.64, .73, .90], [.16, .44, .70], [.34, .66, .84], [.62, .83, .97], 0],
  [12.5, [1.08, 1.05, .97], [.575, .64, .885], [.05, .335, .80], [.26, .60, .94], [.73, .905, .98], [.65, .85, .97], [.95, .97, .93], [1., 1., 1.], [.82, .89, .98], [.62, .72, .90], [.13, .43, .72], [.32, .66, .86], [.60, .82, .98], 0],
  [15.8, [1.10, 1.0, .84], [.57, .59, .83], [.09, .36, .78], [.40, .67, .92], [.92, .91, .85], [.80, .86, .90], [1., .92, .70], [1., .99, .93], [.87, .87, .93], [.66, .70, .86], [.18, .42, .66], [.44, .66, .78], [.72, .82, .92], 0],
  [17.5, [1.20, .80, .50], [.49, .42, .67], [.20, .27, .62], [.84, .50, .52], [1.0, .74, .42], [.92, .66, .56], [1., .74, .36], [1., .82, .58], [.93, .58, .54], [.55, .38, .58], [.34, .28, .50], [.92, .56, .44], [.92, .60, .52], .16],
  [18.4, [.64, .48, .62], [.36, .33, .59], [.10, .14, .42], [.42, .30, .56], [.92, .50, .46], [.50, .37, .56], [.92, .50, .42], [.86, .50, .56], [.50, .34, .54], [.27, .22, .46], [.16, .16, .38], [.50, .32, .48], [.46, .34, .56], .72],
  [19.3, ...N0], [24, ...N0],
];
const KEYS = ['uSunCol', 'uShadeCol', 'uSkyTop', 'uSkyMid', 'uSkyLow', 'uHazeCol', 'uHazeSun', 'uCloudLit', 'uCloudMid', 'uCloudDark', 'uWatA', 'uWatB', 'uSkyRef'];

// what each season does to the light: factors for the colours of KEYS
const MOOD = [
  { uSunCol: [1.03, .985, .98], uSkyMid: [1.07, .97, 1.02], uSkyLow: [1.05, .95, 1.0], uHazeCol: [1.12, .965, 1.02], uHazeSun: [1.02, .95, .98], uSkyTop: [1.25, 1.02, 1.02] }, {},
  { uSunCol: [1.06, .965, .82], uShadeCol: [1.02, .95, .98], uSkyMid: [1.10, 1.0, .93], uSkyLow: [1.08, .97, .84], uHazeCol: [1.16, .98, .84], uHazeSun: [1.03, .93, .76], uCloudMid: [1.05, .98, .93] },
  { uSunCol: [.95, .985, 1.05], uShadeCol: [1.06, 1.09, 1.08], uSkyTop: [2.6, 1.42, 1.06], uSkyMid: [1.55, 1.16, 1.02], uSkyLow: [1.10, 1.03, 1.02], uHazeCol: [1.20, 1.06, 1.03], uCloudLit: [.98, 1.0, 1.02], uCloudMid: [.96, .98, 1.0] },
];
const CLOUD_FS = /* glsl */`
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uNoise;
float h(float n){ return fract(sin(n*91.3458 + 1.7)*47453.5453); }
vec2 h2(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1,311.7)), dot(p, vec2(269.5,183.3))))*43758.5453); }
float wor(vec2 p){ vec2 i = floor(p), f = fract(p); float m = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x,y); vec2 r = g + h2(i + g) - f; m = min(m, dot(r,r)); } return sqrt(m); }
void main(){
  float az = vUv.x*6.2831853, el = vUv.y*1.30; float cov = 0., lit = .5;
  vec3 nz = texture(uNoise, vec2(vUv.x*9., vUv.y*3.)).rgb - .5, ny = texture(uNoise, vec2(vUv.x*27., vUv.y*9.)).rgb - .5;
  // high thin brush streaks
  float s1 = texture(uNoise, vec2(vUv.x*5. + nz.g*.05, vUv.y*13. + vUv.x*2.)).r, s2 = texture(uNoise, vec2(vUv.x*3., vUv.y*2.)).g, s3 = texture(uNoise, vec2(vUv.x*22., vUv.y*46.)).b;
  float st = smoothstep(.56, .74, s1*.72 + s3*.28)*smoothstep(.50, .66, s2)*smoothstep(.22, .40, el)*smoothstep(1.15, .8, el); cov = st*.86; lit = .84;
  for (int i = 0; i < 30; i++) {
    float s = float(i)*3.17 + 11.; int kind = i < 11 ? 0 : i < 23 ? 1 : 2;
    float cx = (kind == 0 ? (float(i) + h(s)*.8)/11. : kind == 1 ? (float(i - 11) + h(s)*.9)/12. : (float(i - 23) + h(s))/7.)*6.2831853;
    float cy = kind == 0 ? mix(.012, .06, h(s + 1.)) : kind == 1 ? mix(.17, .40, h(s + 1.)) : mix(.50, .86, h(s + 1.));
    float w = kind == 0 ? mix(.22, .42, h(s + 2.)) : kind == 1 ? mix(.10, .27, h(s + 2.)) : mix(.10, .22, h(s + 2.));
    float ht = kind == 0 ? mix(.10, .24, h(s + 3.)) : kind == 1 ? w*mix(.30, .46, h(s + 3.)) : w*.32;
    float dx = az - cx; dx -= 6.2831853*floor(dx/6.2831853 + .5); dx *= cos(cy);
    vec2 p = vec2(dx, el - cy);
    if (abs(p.x) > w*1.35 || p.y > ht*1.6 || p.y < -ht*.5) continue;
    p += nz.rg*ht*.42 + ny.rg*ht*.16; p.x += p.y*(h(s + 9.) - .5)*.7;
    float wl = wor(p/ht*4.2 + s), w2 = wor(p/ht*10. + s*2.);
    float bump = (.42 - wl)*.30 + (.42 - w2)*.12;
    for (int k = 0; k < 15; k++) {
      float f = float(k), a = h(s + f*1.31), b = h(s + f*2.77 + 4.), row = floor(f/5.);
      float px = ((mod(f, 5.) + .5)/5.*2. - 1.)*(row == 0. ? .52 : row == 1. ? .74 : .90) + (a - .5)*.28;
      float env = pow(max(1. - px*px, 0.), .55);
      float r = ht*(row == 0. ? .30 + .26*b : row == 1. ? .28 + .20*b : .20 + .14*b)*(.45 + .62*env);
      vec2 c = vec2(px*w*.92, ht*(row == 0. ? .60 : row == 1. ? .34 : .13)*(.35 + .75*env) + ht*.10*(a - .5));
      vec2 d = (p - c)/r; float in_ = 1. - length(d*vec2(.92, 1.)) + bump;
      float base = smoothstep(-.10, .05, p.y/ht + ny.b*.12);
      float g = clamp(.5 + (in_ - .02)*3.4, 0., 1.)*base;
      if (g > .5) { float v = dot(d, normalize(vec2(-.42, .86))) + bump*1.5; float l = .47 + .40*v + ny.g*.34 + nz.b*.10; l = l*.74 + .30*smoothstep(-.05, .95, p.y/ht); lit = l; }
      cov = max(cov, g);
    }
  }
  o = vec4(clamp(lit, 0., 1.), cov, 0., 1.);
}`;

export class Engine {
  constructor(canvas, quality = 'high') {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.autoClear = false; r.setPixelRatio(1); r.info.autoReset = false;
    this.gl = r.getContext(); this.canvas = canvas;
    this.scene = new THREE.Scene(); this.fxScene = new THREE.Scene(); this.shadowStatic = new THREE.Scene(); this.shadowDyn = new THREE.Scene(); this.shadowFine = new THREE.Scene(); this.fine = []; this.fineR = 125;
    for (const s of [this.scene, this.fxScene, this.shadowStatic, this.shadowDyn, this.shadowFine]) s.matrixWorldAutoUpdate = false;
    this.camera = new THREE.PerspectiveCamera(58, 16 / 9, .14, 3200);
    this.sunS = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 1); this.sunD = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 1);
    this.quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))); this.quad.frustumCulled = false;
    this.quadScene = new THREE.Scene(); this.quadScene.add(this.quad); this.quadCam = new THREE.Camera();
    this.hour = 9; this.season = 1; this.staticDirty = true; this.sunKey = ''; this.fade = 0; this.inkAmt = 1; this.scale = 1; this.nearR = 36;
    this.world = 'town'; this.worlds = { town: { still: [] } }; this.quality = quality; this.makeMaterials(); this.makeShadows();
  }
  mat(vs, fs, o = {}) {
    const { defines = {}, uniforms = {}, light = true, vlight, ...rest } = o; void vlight;
    return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: S.LAYER + S.COMMON + (o.vlight ? S.LIGHT : '') + vs, fragmentShader: S.LAYER + S.COMMON + (light ? S.LIGHT : '') + fs, uniforms: { ...U, ...uniforms }, defines, ...rest });
  }
  makeMaterials() {
    const D = THREE.DoubleSide, dep = { light: false, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.6, polygonOffsetUnits: 3, side: D };
    this.m = {
      solid: this.mat(S.SOLID_VS, S.SOLID_FS), cut: this.mat(S.SOLID_VS, S.SOLID_FS, { defines: { CUT: 1 }, side: D, alphaToCoverage: true }),
      inst: this.mat(S.SOLID_VS, S.SOLID_FS, { defines: { INST: 1 } }), instCut: this.mat(S.SOLID_VS, S.SOLID_FS, { defines: { INST: 1, CUT: 1 }, side: D, alphaToCoverage: true }), inst2: this.mat(S.SOLID_VS, S.SOLID_FS, { defines: { INST: 1 }, side: D }),
      leaf: this.mat(S.LEAF_VS, S.LEAF_FS, { side: D, alphaToCoverage: true }), people: this.mat(S.PEOPLE_VS, S.PEOPLE_FS, { side: D }),
      glass: this.mat(S.SOLID_VS, S.GLASS_FS, { defines: { INST: 1 }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }),
      water: this.mat(S.WATER_VS, S.WATER_FS), sky: this.mat(S.SKY_VS, S.SKY_FS, { light: false, side: THREE.BackSide, depthWrite: false }),
      fx: this.mat(S.FX_VS, S.FX_FS, { light: false, transparent: true, depthWrite: false, side: D, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }),
      grass: this.mat(S.GRASS_VS, S.GRASS_FS, { side: D, vlight: true }), air: this.mat(S.AIR_VS, S.AIR_FS, { light: false, transparent: true, depthWrite: false, side: D, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }),
      top: this.mat(S.TOP_VS, S.TOP_FS, { light: false, side: D }), crown: this.mat(S.LEAF_VS, S.CROWN_FS, { light: false, side: D, defines: { SHADOWPASS: 1 }, depthTest: false }),
      dSolid: this.mat(S.SOLID_VS, S.SOLID_DEPTH_FS, dep), dCut: this.mat(S.SOLID_VS, S.SOLID_DEPTH_FS, { ...dep, defines: { CUT: 1 } }), dInst: this.mat(S.SOLID_VS, S.SOLID_DEPTH_FS, { ...dep, defines: { INST: 1 } }), dSwim: this.mat(S.SOLID_VS, S.SOLID_DEPTH_FS, { ...dep, defines: { INST: 1, SWIM: 1 } }), swim: this.mat(S.SOLID_VS, S.SOLID_FS, { defines: { INST: 1, SWIM: 1 }, side: D }),
      dLeaf: this.mat(S.LEAF_VS, S.LEAF_DEPTH_FS, { ...dep, defines: { SHADOWPASS: 1 } }), dPeople: this.mat(S.PEOPLE_VS, S.EMPTY_FS, dep),
    };
    const P = (fs, uniforms) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'precision highp float;' + S.POST_VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false });
    this.p = {
      post: P(S.POST_FS, { tCol: { value: null }, tGeo: { value: null }, tBloom: { value: null }, uNoise: U.uNoise, uRes: { value: new THREE.Vector2() }, uLine: { value: 1.2 }, uInk: { value: 1 }, uNight: U.uNight, uBloom: { value: 1 }, uSat: { value: 1.08 }, uCon: { value: 1.04 }, uVig: { value: .22 }, uGrain: { value: 1 }, uFade: { value: 0 }, uInkCol: { value: v3(.2, .15, .35) }, uFadeCol: { value: v3(.98, .95, .88) }, tAO: { value: null }, tRay: { value: null }, tWide: { value: null }, uProj: { value: new THREE.Vector4() }, uViewR: { value: new THREE.Matrix3() }, uShaft: { value: v3() }, uAO: { value: .85 }, uDof: { value: 0 }, uFocus: { value: 6 }, uMagic: { value: 0 } }),
      bright: P(S.BRIGHT_FS, { tCol: { value: null }, tGeo: { value: null } }), blur: P(S.BLUR_FS, { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } }), cloud: P(CLOUD_FS, { uNoise: U.uNoise }),
      ao: P(S.AO_FS, { tGeo: { value: null }, uProj: { value: null }, uViewR: { value: null }, uRes: { value: new THREE.Vector2() } }), aob: P(S.AOB_FS, { tSrc: { value: null }, tGeo: { value: null }, uPx: { value: new THREE.Vector2() } }), raym: P(S.RAYM_FS, { tGeo: { value: null }, uSunP: { value: v3() }, uAsp: { value: 1.7 } }), ray: P(S.RAY_FS, { tSrc: { value: null }, uSunP: { value: v3() }, uLen: { value: 1 } }),
    };
  }
  makeShadows() {
    const mk = n => { const d = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; const t = new THREE.WebGLRenderTarget(n, n, { depthTexture: d, depthBuffer: true, format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); return t; };
    this.shadS?.dispose(); this.shadD?.dispose(); this.shadB?.dispose(); this.job = null; const q = this.quality; this.shadS = mk(q === 'low' ? 2048 : 4096); this.shadB = mk(q === 'low' ? 2048 : 4096); this.whole = true; this.shadD = mk(q === 'low' ? 1024 : 2048); this.nearR = q === 'low' ? 26 : 38;
    U.uShadS.value = this.shadS.depthTexture; U.uShadD.value = this.shadD.depthTexture; this.staticDirty = true;
  }
  // ------------------------------------------------------------ start-up painting
  async paint(size, progress) {
    const gl = this.gl, r = this.renderer, n = LAYERS.length, tick = () => new Promise(f => setTimeout(f, 0));
    // noise
    const N = 256, a = new Uint8Array(N * N * 4), ch = [0, 1, 2].map(k => { const f = new Float32Array(N * N); let lo = 9, hi = -9; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = fbm2(x / 32, y / 32, 4, 8, 11 + k * 31); f[y * N + x] = v; lo = Math.min(lo, v); hi = Math.max(hi, v); } return f.map(v => (v - lo) / (hi - lo)); });
    for (let i = 0; i < N * N; i++) { for (let k = 0; k < 3; k++) a[i * 4 + k] = ch[k][i] * 255; const x = i % N, y = i / N | 0; a[i * 4 + 3] = clamp(hash2(x, y + 991) * .55 + hash2(x >> 1, (y >> 1) + 77) * .3 + ch[0][i] * .15) * 255; }
    const nt = new THREE.DataTexture(a, N, N); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.magFilter = THREE.LinearFilter; nt.minFilter = THREE.LinearMipmapLinearFilter; nt.generateMipmaps = true; nt.needsUpdate = true; U.uNoise.value = nt;
    // clouds
    const crt = new THREE.WebGLRenderTarget(4096, 1024, { depthBuffer: false, wrapS: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.pass(this.p.cloud, crt); U.uCloud.value = crt.texture; this.cloudRT = crt;
    // one texture array for every surface
    const tex = gl.createTexture(), lv = Math.log2(size) + 1; r.state.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, lv, gl.RGBA8, size, size, n);
    const flip = document.createElement('canvas'); flip.width = flip.height = size; const fg = flip.getContext('2d'); this.paintTimes = {};
    for (let i = 0; i < n; i++) {
      const t0 = performance.now(), res = LAYERS[i][1](size); let src;
      if (res.data) { const d = res.data, w = size * 4, tmp = new Uint8ClampedArray(w); for (let y = 0; y < size / 2; y++) { const p = y * w, q = (size - 1 - y) * w; tmp.set(d.subarray(p, p + w)); d.copyWithin(p, q, q + w); d.set(tmp, q); } src = res; }
      else { fg.setTransform(1, 0, 0, -1, 0, size); fg.drawImage(res.c, 0, 0); src = flip; }
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      r.state.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, size, size, 1, gl.RGBA, gl.UNSIGNED_BYTE, src);
      this.paintTimes[LAYERS[i][0]] = Math.round(performance.now() - t0); progress?.((i + 1) / n); await tick();
    }
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
    const ani = gl.getExtension('EXT_texture_filter_anisotropic'); if (ani) gl.texParameterf(gl.TEXTURE_2D_ARRAY, ani.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(this.quality === 'low' ? 2 : 8, gl.getParameter(ani.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    r.resetState(); const t3 = new THREE.DataArrayTexture(null, size, size, n), pr = r.properties.get(t3); pr.__webglTexture = tex; pr.__webglInit = true; U.uTex.value = t3;
    // sky dome
    const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), this.m.sky); sky.frustumCulled = false; sky.renderOrder = 50; this.scene.add(sky);
  }
  // ------------------------------------------------------------ worlds: the town, and the places the club travels to. Only one of them is in the scenes at a time
  keep(m, scene) { this.worlds[this.world].still.push([m, scene]); }
  // leave the present world and open an empty one
  leaveFor(name) {
    const W = this.worlds[this.world]; Object.assign(W, { fine: this.fine, top: this.topRT, crown: this.crownRT, H: this.topH, G: this.topG, tw: this.topW, tn: this.topN, meadows: this.meadows, lamp: U.uLamp.value, haze: U.uHazeK.value, air: U.uAir.value, over: this.over, season: this.season, hour: this.hour }); for (const [m, s] of W.still) s.remove(m); for (const m of W.moving ?? []) m[1].remove(m[0]);
    this.world = name; this.worlds[name] ??= { still: [] }; this.fine = []; this.meadows = []; this.over = null; this.whole = true; this.job = null; this.staticDirty = true;
  }
  // throw the present world away and go back to one that was left
  backTo(name) {
    const X = this.worlds[this.world], W = this.worlds[name]; for (const [m, s] of X.still) { s.remove(m); m.geometry.dispose(); } if (this.topRT !== W.top) { this.topRT?.dispose(); this.crownRT?.dispose(); U.uLamp.value?.dispose(); } delete this.worlds[this.world];
    this.world = name; for (const [m, s] of W.still) s.add(m); for (const m of W.moving ?? []) m[1].add(m[0]); this.fine = W.fine; this.topRT = W.top; this.crownRT = W.crown; this.topH = W.H; this.topG = W.G; this.topW = W.tw; this.topN = W.tn; this.meadows = W.meadows; U.uTop.value = W.top.texture; U.uCrown.value = W.crown.texture; U.uLamp.value = W.lamp; U.uHazeK.value = W.haze; U.uAir.value = W.air; this.over = W.over; this.whole = true; this.job = null; this.staticDirty = true; this.settle(W.season); this.setHour(W.hour);
  }
  setLamps(data, n) { const t = new THREE.DataTexture(data, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; U.uLamp.value = t; }
  // ------------------------------------------------------------ geometry helpers
  addStatic(geo, kind = 'solid', shadow = true, fine = false) {
    const m = new THREE.Mesh(geo, this.m[kind]); m.matrixAutoUpdate = false; geo.computeBoundingSphere(); if (kind === 'leaf') geo.boundingSphere.radius += 3; this.scene.add(m); if (kind === 'leaf' || kind === 'cut') m.renderOrder = 5;
    if (shadow) { const d = new THREE.Mesh(geo, { solid: this.m.dSolid, cut: this.m.dCut, leaf: this.m.dLeaf }[kind]); d.matrixAutoUpdate = false; (fine ? this.shadowFine : this.shadowStatic).add(d); m.userData.sh = d; this.keep(d, fine ? this.shadowFine : this.shadowStatic); } this.keep(m, this.scene); m.userData.fine = fine; if (fine) { const c = geo.boundingSphere; this.fine.push([m, c.center.x, c.center.z, Math.min(c.radius, 44)]); } return m;
  }
  // moving things: same model many times; write matrices with set(), then done(count)
  addInst(geo, max, { kind = 'inst', shadow = true, mat = null, dmat = null } = {}) {
    const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
    const M = new Float32Array(max * 16), C = new Float32Array(max * 4).fill(1), E = new Float32Array(max * 4), mk = (a, n) => { const b = new THREE.InstancedBufferAttribute(a, n); b.setUsage(THREE.DynamicDrawUsage); return b; };
    const im = mk(M, 16), ic = mk(C, 4), ie = mk(E, 4); g.setAttribute('instanceMatrix', im); g.setAttribute('iCol', ic); g.setAttribute('iExt', ie); g.instanceCount = 0;
    const mesh = new THREE.Mesh(g, mat ?? this.m[kind]), away = this.world !== 'town'; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; (kind === 'glass' ? this.fxScene : this.scene).add(mesh); if (away) this.keep(mesh, kind === 'glass' ? this.fxScene : this.scene); if (kind === 'instCut') mesh.renderOrder = 6; if (kind === 'glass') { mesh.renderOrder = -5; shadow = false; }
    if (shadow) { const d = new THREE.Mesh(g, dmat ?? (kind === 'swim' ? this.m.dSwim : this.m.dInst)); d.frustumCulled = false; d.matrixAutoUpdate = false; this.shadowDyn.add(d); if (away) this.keep(d, this.shadowDyn); }
    return { mesh, M, C, E, max, n: 0, begin() { this.n = 0; },
      put(m, col, ext) { if (this.n >= max) return -1; const i = this.n++; M.set(m, i * 16); if (col) { C[i * 4] = col[0]; C[i * 4 + 1] = col[1]; C[i * 4 + 2] = col[2]; C[i * 4 + 3] = col[3] ?? (i * .618 % 1); } if (ext) { E[i * 4] = ext[0]; E[i * 4 + 1] = ext[1]; E[i * 4 + 2] = ext[2]; E[i * 4 + 3] = ext[3]; } else E.fill(0, i * 4, i * 4 + 4); return i; },
      done() { g.instanceCount = this.n; mesh.visible = this.n > 0; im.needsUpdate = ic.needsUpdate = ie.needsUpdate = true; } };
  }
  // an animal from its table (tools/animals.mjs wrote it)
  addBeast(a, max) {
    const v = new DataView(a.buffer, a.byteOffset), L = v.getUint32(0, true), h = JSON.parse(new TextDecoder().decode(a.subarray(4, 4 + L))); let o = 4 + L; const take = (T, n) => { const b = a.slice(o, o + n * T.BYTES_PER_ELEMENT); o += n * T.BYTES_PER_ELEMENT; return new T(b.buffer); }, idx = take(Uint16Array, h.i); if (h.i % 2) o += 2; const pos = take(Uint16Array, h.n * h.f * 3), col = take(Uint8Array, h.n * 3), W = 1024, H = Math.ceil(h.n * h.f / W), D = new Float32Array(W * H * 4);
    for (let i = 0; i < h.n * h.f; i++) for (let k = 0; k < 3; k++) D[i * 4 + k] = h.lo[k] + pos[i * 3 + k] / 65535 * (h.hi[k] - h.lo[k]); const t = new THREE.DataTexture(D, W, H, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; const g = new THREE.BufferGeometry(); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.setAttribute('aV', new THREE.BufferAttribute(new Float32Array(h.n).map((_, i) => i), 1)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 3, true));
    const u = { uniforms: { uFrames: { value: t }, uN: { value: h.n } } }, D2 = THREE.DoubleSide, I = this.addInst(g, max, { mat: this.mat(S.BEAST_VS, S.SOLID_FS, { ...u, defines: { INST: 1, FLATN: 1 }, side: D2 }), dmat: this.mat(S.BEAST_VS, S.SOLID_DEPTH_FS, { ...u, light: false, side: D2 }) }); I.data = h; return I;
  }
  // ------------------------------------------------------------ seasons: 0 spring, 1 summer, 2 autumn, 3 winter
  setSeason(k) { this.season = k; this.mood = [0, 1, 2, 3].map(i => +(i === k)); for (const u of [U.uSeasA, U.uSeasB]) u.value.set(...this.mood); U.uSeas.value.set(0, 0, 9999, 18); U.uRing.value = 0; this.setHour(this.hour); }
  // a new season runs out from (x,z) in a growing ring; r = how far it has come
  turn(k, x, z, r, ring = 1) { const a = this.turnFrom ??= this.season ?? 1, w = i => [0, 1, 2, 3].map(j => +(j === i)); U.uSeasA.value.set(...w(a)); U.uSeasB.value.set(...w(k)); U.uSeas.value.set(x, z, r, 18); U.uRing.value = ring; const c = this.camera.position, d = Math.hypot(c.x - x, c.z - z), t = smooth(d - 60, d + 160, r); this.mood = w(a).map((v, i) => lerp(v, w(k)[i], t)); this.setHour(this.hour); }
  settle(k) { this.turnFrom = undefined; this.setSeason(k); }
  // ------------------------------------------------------------ the town from above: where the meadows are, how high everything is, where trees throw their leaves
  makeTop() {
    const r = this.renderer, w = 1120, h = Math.round(w * (WORLD.z1 - WORLD.z0) / (WORLD.x1 - WORLD.x0)), cam = new THREE.OrthographicCamera((WORLD.x0 - WORLD.x1) / 2, (WORLD.x1 - WORLD.x0) / 2, (WORLD.z0 - WORLD.z1) / 2, (WORLD.z1 - WORLD.z0) / 2, 1, 400);   // flipped on purpose: row 0 is north
    cam.up.set(0, 0, -1); cam.position.set((WORLD.x0 + WORLD.x1) / 2, 200, (WORLD.z0 + WORLD.z1) / 2); cam.lookAt(cam.position.x, 0, cam.position.z); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    const rt = this.topRT = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true }), ct = this.crownRT = new THREE.WebGLRenderTarget(w >> 1, h >> 1, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false });
    const K = this.scene.children, was = K.map(m => [m, m.visible, m.material, m.frustumCulled]), go = (kind, mat, t) => { for (const m of K) { const on = m.material === this.m[kind] && !m.geometry.isInstancedBufferGeometry && !m.userData.fine; m.visible = on; if (on) m.userData.tm = 1; } for (const m of K) if (m.visible) { m.material = mat; m.frustumCulled = false; } r.setRenderTarget(t); r.setClearColor(0x000000, 0); r.clear(true, true, false); r.render(this.scene, cam); for (const [m, v, q, f] of was) { m.visible = v; m.material = q; m.frustumCulled = f; } };
    go('solid', this.m.top, rt); go('leaf', this.m.crown, ct); const px = new Uint16Array(w * h * 4); r.readRenderTargetPixels(rt, 0, 0, w, h, px); const H = this.topH = new Float32Array(w * h), G = this.topG = new Uint8Array(w * h), F = THREE.DataUtils.fromHalfFloat; for (let i = 0; i < w * h; i++) { H[i] = F(px[i * 4]); G[i] = F(px[i * 4 + 1]) > .5 ? 1 : 0; } this.topW = w; this.topN = h; r.setRenderTarget(null);
    U.uTop.value = rt.texture; U.uCrown.value = ct.texture; this.makeGrass(); if (!this.air) this.makeAir();
  }
  above(x, z) { const i = Math.floor((x - WORLD.x0) / (WORLD.x1 - WORLD.x0) * this.topW), j = Math.floor((z - WORLD.z0) / (WORLD.z1 - WORLD.z0) * this.topN); return i < 0 || j < 0 || i >= this.topW || j >= this.topN ? 0 : this.topH[j * this.topW + i]; }
  makeGrass() {
    const T8 = 8; if (!this.lawn) { const seedy = (() => { let s = 77; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(), n = 1500, O = new Float32Array(n * 4); for (let i = 0; i < n; i++) { O[i * 4] = seedy() * T8; O[i * 4 + 1] = seedy() * T8; O[i * 4 + 2] = seedy(); O[i * 4 + 3] = seedy(); }
    const V = [], I = []; for (let b = 0; b < 4; b++) { const k = V.length / 3; V.push(-1, 0, b, 1, 0, b, -.78, .5, b, .78, .5, b, 0, 1, b); I.push(k, k + 1, k + 3, k, k + 3, k + 2, k + 2, k + 3, k + 4); }
    const pos = new THREE.BufferAttribute(new Float32Array(V), 3), off = new THREE.InstancedBufferAttribute(O, 4); this.lawn = [n, 640, 230].map(c => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', pos); g.setAttribute('iOff', off); g.setIndex(I); g.instanceCount = c; g.boundingSphere = new THREE.Sphere(v3(T8 / 2, 1, T8 / 2), 7); return g; }); }
    this.meadows = []; const sx = this.topW / (WORLD.x1 - WORLD.x0), sz = this.topN / (WORLD.z1 - WORLD.z0); for (let z = WORLD.z0; z < WORLD.z1 - T8; z += T8) for (let x = WORLD.x0; x < WORLD.x1 - T8; x += T8) { let k = 0, y = 0; for (let j = Math.floor((z - WORLD.z0) * sz); j < (z + T8 - WORLD.z0) * sz; j += 2) for (let i = Math.floor((x - WORLD.x0) * sx); i < (x + T8 - WORLD.x0) * sx; i += 2) if (this.topG[j * this.topW + i]) { k++; y += this.topH[j * this.topW + i]; } if (k > 3) this.meadows.push([x, z, y / k]); }
    this.tiles ??= Array.from({ length: 150 }, () => { const m = new THREE.Mesh(this.lawn[0], this.m.grass); m.visible = false; m.renderOrder = 4; m.matrixAutoUpdate = false; m.userData.lawn = 1; this.scene.add(m); return m; });
  }
  lawnAt() {                                                              // put the tufts on the tiles around the eye
    const c = this.camera.position, R = U.uGrassR.value = { low: 22, medium: 34, high: 46, ultra: 56 }[this.quality] + clamp(c.y - 8, 0, 14), T = this.tiles; let n = 0; if (c.y - Math.max(0, this.above(c.x, c.z)) < 40) for (const [x, z, y] of this.meadows) { const d = Math.hypot(x + 4 - c.x, z + 4 - c.z); if (d > R + 5 || n >= T.length) continue; const m = T[n++]; m.geometry = this.lawn[d < 15 ? 0 : d < 29 ? 1 : 2]; m.matrixWorld.makeTranslation(x, y, z); m.visible = true; } for (; n < T.length; n++) T[n].visible = false;
  }
  makeAir() { const n = 3400, R = new Float32Array(n * 4); let s = 99; const f = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < n * 4; i++) R[i] = f(); const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iRnd', new THREE.InstancedBufferAttribute(R, 4)); g.instanceCount = n; const m = this.air = new THREE.Mesh(g, this.m.air); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = 8; this.fxScene.add(m); }
  // ------------------------------------------------------------ time of day
  setHour(h) {
    h = ((h % 24) + 24) % 24; this.hour = h; let i = 0; while (DAY[i + 1][0] < h) i++; const a = DAY[i], b = DAY[i + 1], t = smooth(0, 1, (h - a[0]) / (b[0] - a[0]));
    KEYS.forEach((k, j) => { const p = a[j + 1], q = b[j + 1]; U[k].value.set(lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)); });
    U.uNight.value = lerp(a[14], b[14], t); const W = this.mood; if (W) for (let i = 0; i < 4; i++) if (W[i] > 0) for (const k in MOOD[i]) { const v = U[k].value, m = MOOD[i][k], q = W[i] * (1 - U.uNight.value * .75); v.x *= 1 + (m[0] - 1) * q; v.y *= 1 + (m[1] - 1) * q; v.z *= 1 + (m[2] - 1) * q; }
    const up = h > 5.2 && h < 18.75, k = clamp((h - 5.3) / 13.1), an = k * Math.PI, el = Math.max(.085, 1.02 * Math.sin(an)); const d = U.uSunDir.value;
    if (up) d.set(Math.cos(an) * Math.cos(el) * .95, Math.sin(el), (.30 + .70 * Math.sin(an)) * Math.cos(el)).normalize(); else d.set(.42, .80, -.42).normalize();
    // direct light melts into the shade colour while sun and moon swap over
    const w = up ? Math.min(smooth(5.35, 6.3, h), 1 - smooth(18.0, 18.7, h)) : h > 12 ? smooth(18.75, 19.6, h) : 1 - smooth(4.4, 5.15, h); U.uSunCol.value.lerp(U.uShadeCol.value, 1 - w); U.uShadOn.value = 1;
    U.uLitShare.value = h > 12 ? lerp(.72, .30, smooth(21.5, 24, h)) : lerp(.18, .5, smooth(4, 6, h));
    { const O = this.over; if (O) for (const k in O) { const v = O[k]; if (typeof v === 'number') U[k].value = v; else U[k].value.set(v[0], v[1], v[2]); } } const o = this.sunWas ??= v3(9, 9, 9); if (o.distanceTo(d) > .006) { o.copy(d); this.staticDirty = true; }
  }
  lightCam(cam, cx, cy, cz, R, D, texels, mat, d = this.shadowDir) {
    const up = Math.abs(d.y) > .97 ? v3(0, 0, 1) : v3(0, 1, 0); cam.left = -R; cam.right = R; cam.top = R; cam.bottom = -R; cam.near = 1; cam.far = D * 2; cam.up.copy(up);
    cam.position.set(cx + d.x * D, cy + d.y * D, cz + d.z * D); cam.lookAt(cx, cy, cz); cam.updateMatrixWorld();
    if (texels) { const e = cam.matrixWorld.elements, s = 2 * R / texels, p = cam.position, a = p.x * e[0] + p.y * e[1] + p.z * e[2], b = p.x * e[4] + p.y * e[5] + p.z * e[6], da = Math.round(a / s) * s - a, db = Math.round(b / s) * s - b; p.x += e[0] * da + e[4] * db; p.y += e[1] * da + e[5] * db; p.z += e[2] * da + e[6] * db; cam.updateMatrixWorld(); }
    cam.updateProjectionMatrix(); mat.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  }
  shadows() {
    const r = this.renderer;
    if (this.staticDirty && !this.job) { this.staticDirty = false; this.job = { i: 0, d: U.uSunDir.value.clone(), m: new THREE.Matrix4() }; this.lightCam(this.sunS, (WORLD.x0 + WORLD.x1) / 2, 0, (WORLD.z0 + WORLD.z1) / 2, 405, 700, 0, this.job.m, this.job.d); r.setRenderTarget(this.shadB); r.clear(true, true, false); }
    if (this.job) { const J = this.job, K = this.shadowStatic.children; let left = this.whole ? 1e9 : 150000; r.setRenderTarget(this.shadB); for (const k of K) k.visible = false; const a = J.i; while (J.i < K.length && left > 0) { const g = K[J.i++].geometry; K[J.i - 1].visible = true; left -= (g.index ? g.index.count : g.attributes.position.count) / 3; } r.render(this.shadowStatic, this.sunS); void a; for (const k of K) k.visible = true; if (J.i >= K.length) { [this.shadS, this.shadB] = [this.shadB, this.shadS]; U.uShadS.value = this.shadS.depthTexture; U.uShadSM.value.copy(J.m); (this.shadowDir ??= v3()).copy(J.d); this.job = null; this.whole = false; } }
    const c = this.camera.position, f = this.focus ?? c, e = this.camera.matrixWorld.elements, R = this.nearR, k = R * .62; const fx = -e[8], fz = -e[10], l = Math.hypot(fx, fz) || 1;
    this.lightCam(this.sunD, f.x + fx / l * k, f.y * .7, f.z + fz / l * k, R, 160, this.shadD.width, U.uShadDM.value); r.setRenderTarget(this.shadD); r.clear(true, true, false); r.render(this.shadowStatic, this.sunD); r.render(this.shadowFine, this.sunD); r.render(this.shadowDyn, this.sunD);
  }
  // ------------------------------------------------------------ frame
  resize(w, h, dpr = 1, exact = false) {
    this.vw = w; this.vh = h; this.dpr = dpr; const q = this.quality, cap = exact ? 1e9 : { low: 1.0, medium: 1.6, high: 2.3, ultra: 3.8 }[q] * 1e6; let k = Math.min(dpr, q === 'ultra' ? 2 : q === 'high' ? 1.5 : 1); if (w * h * k * k > cap) k = Math.sqrt(cap / (w * h)); if (!exact) k *= this.scale;
    const W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k)); this.renderer.setSize(Math.round(w * Math.min(dpr, 2)), Math.round(h * Math.min(dpr, 2)), false); if (this.W === W && this.H === H && this.rtQ === q) return; this.W = W; this.H = H; this.rtQ = q;
    this.rt?.dispose(); const rt = this.rt = new THREE.WebGLRenderTarget(W, H, { count: 2, samples: { low: 0, medium: 2, high: 4, ultra: 4 }[q], depthBuffer: true, stencilBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }); rt.textures[0].type = THREE.UnsignedByteType; rt.textures[1].type = THREE.HalfFloatType; rt.textures[1].minFilter = rt.textures[1].magFilter = THREE.NearestFilter;
    this.b1?.dispose(); this.b2?.dispose(); const bo = { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }; this.b1 = new THREE.WebGLRenderTarget(W >> 2, H >> 2, bo); this.b2 = new THREE.WebGLRenderTarget(W >> 2, H >> 2, bo); for (const k of ['w1', 'w2', 'a1', 'a2', 'r1', 'r2']) this[k]?.dispose(); this.w1 = new THREE.WebGLRenderTarget(W >> 4, H >> 4, bo); this.w2 = new THREE.WebGLRenderTarget(W >> 4, H >> 4, bo); const one = { ...bo, format: THREE.RedFormat }; this.a1 = new THREE.WebGLRenderTarget(W >> 1, H >> 1, one); this.a2 = new THREE.WebGLRenderTarget(W >> 1, H >> 1, one); this.r1 = new THREE.WebGLRenderTarget(W >> 2, H >> 2, one); this.r2 = new THREE.WebGLRenderTarget(W >> 2, H >> 2, one);
    const u = this.p.post.uniforms; u.uRes.value.set(W, H); u.uLine.value = clamp(H / 1080 * 1.12, .75, 2.4); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }
  setQuality(q) { if (q === this.quality) return; this.quality = q; this.makeShadows(); this.resize(this.vw, this.vh, this.dpr ?? 1); }
  // the town seen from straight above, painted once for the map: returns a canvas of n x n pixels showing WORLD (square, centred)
  aerial(n, ax = (WORLD.x0 + WORLD.x1) / 2, az = (WORLD.z0 + WORLD.z1) / 2, R = 300) {
    const cam = this.camera, s = [this.vw, this.vh, this.dpr], c = cam.clone(), hz = U.uHazeK.value, cx = ax, cz = az, H = 2600; this.resize(n, n, 1, true); U.uHazeK.value = 0; cam.position.set(cx, H, cz); cam.up.set(0, 0, -1); cam.lookAt(cx, 0, cz); cam.fov = Math.atan(R / H) * 360 / Math.PI; cam.near = 1500; cam.far = 3100; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const line = this.p.post.uniforms, l = line.uLine.value, v = line.uVig.value; line.uLine.value = .9; line.uVig.value = 0; this.fade = 0; this.whole = true; this.render(); const o = document.createElement('canvas'); o.width = o.height = n; o.getContext('2d').drawImage(this.canvas, 0, 0, n, n); o.world = [cx - R, cz - R, 2 * R];
    line.uLine.value = l; line.uVig.value = v; U.uHazeK.value = hz; cam.up.set(0, 1, 0); cam.near = c.near; cam.far = c.far; cam.fov = c.fov; cam.position.copy(c.position); cam.quaternion.copy(c.quaternion); this.resize(...s); return o;
  }
  // Draw everything there is once, seen or not, behind the loading screen. Otherwise the graphics card gets each kind of
  // thing ready the first time somebody walks up to it, and the picture stands still for a moment.
  warm() {
    const was = []; for (const s of [this.scene, this.fxScene, this.shadowStatic, this.shadowFine, this.shadowDyn]) s.traverse(o => { const g = o.geometry; was.push([o, o.visible, o.frustumCulled, g, g?.instanceCount]); o.visible = true; o.frustumCulled = false; if (g?.isInstancedBufferGeometry && g.instanceCount < 1) g.instanceCount = 1; });
    const R = this.fineR; this.fineR = 1e5; this.whole = true; this.render(); this.gl.readPixels(0, 0, 1, 1, this.gl.RGBA, this.gl.UNSIGNED_BYTE, new Uint8Array(4)); this.fineR = R; this.whole = true; this.staticDirty = true;
    for (const [o, v, f, g, n] of was.reverse()) { o.visible = v; o.frustumCulled = f; if (g?.isInstancedBufferGeometry) g.instanceCount = n; }
  }
  // how long the graphics card worked on recent frames, in ms (0 = unknown)
  clock(begin) {
    const gl = this.gl; if (this.tq === undefined) { this.tq = gl.getExtension('EXT_disjoint_timer_query_webgl2') || null; this.qs = []; this.gpu = 0; } const X = this.tq; if (!X) return;
    if (begin) { this.qOn = this.qs.length < 4; if (this.qOn) { const q = gl.createQuery(); gl.beginQuery(X.TIME_ELAPSED_EXT, q); this.qs.push(q); } return; } if (this.qOn) gl.endQuery(X.TIME_ELAPSED_EXT);
    const q = this.qs[0]; if (q && gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) { const bad = gl.getParameter(X.GPU_DISJOINT_EXT), ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); this.qs.shift(); if (!bad && ms < 200) this.gpu = this.gpu ? lerp(this.gpu, ms, .08) : ms; }
  }
  pass(mat, target) { this.quad.material = mat; this.renderer.setRenderTarget(target); this.renderer.render(this.quadScene, this.quadCam); }
  render() {
    const r = this.renderer, cam = this.camera; r.info.reset(); cam.updateMatrixWorld(); U.uCam.value.setFromMatrixPosition(cam.matrixWorld);
    { const c = cam.position, R = this.fineR + Math.max(0, c.y - 20) * .5; for (const f of this.fine) f[0].visible = Math.hypot(f[1] - c.x, f[2] - c.z) < R + f[3]; }
    const fl = this.flash; if (fl) { this.lum ??= v3(); this.lum.copy(U.uShadeCol.value); U.uShadeCol.value.x += fl[0]; U.uShadeCol.value.y += fl[1]; U.uShadeCol.value.z += fl[2]; }
    if (this.tiles) this.lawnAt(); this.shadows();
    r.setRenderTarget(this.rt); r.setClearColor(0x000000, 0); r.clear(true, true, false); r.render(this.scene, cam); this.tris = r.info.render.triangles; this.calls = r.info.render.calls; r.render(this.fxScene, cam);
    const u = this.p.post.uniforms, G = this.rt.textures[1], pe = cam.projectionMatrix.elements; u.uProj.value.set(1 / pe[0], 1 / pe[5], pe[8], pe[9]); u.uViewR.value.setFromMatrix4(cam.matrixWorldInverse);
    if (this.quality !== 'low') { const A = this.p.ao.uniforms; A.tGeo.value = G; A.uProj.value = u.uProj.value; A.uViewR.value = u.uViewR.value; this.pass(this.p.ao, this.a1); const B2 = this.p.aob.uniforms; B2.tGeo.value = G; B2.tSrc.value = this.a1.texture; B2.uPx.value.set(1 / this.a1.width, 1 / this.a1.height); this.pass(this.p.aob, this.a2); u.tAO.value = this.a2.texture; u.uAO.value = .9; } else u.uAO.value = 0;
    { const sd = U.uSunDir.value, e = cam.matrixWorld.elements, f = -(e[8] * sd.x + e[9] * sd.y + e[10] * sd.z), day = 1 - U.uNight.value; const x = (e[0] * sd.x + e[1] * sd.y + e[2] * sd.z) / Math.max(f, .05) * pe[0] - pe[8], y = (e[4] * sd.x + e[5] * sd.y + e[6] * sd.z) / Math.max(f, .05) * pe[5] - pe[9], k = f > .05 ? smooth(.12, .5, f) * (1 - smooth(1.2, 2.4, Math.max(Math.abs(x), Math.abs(y)))) * day : 0; const sp = this.p.raym.uniforms.uSunP.value.set(x * .5 + .5, y * .5 + .5, k), low = 1 - smooth(.15, .7, sd.y);
      if (k > .01) { this.p.raym.uniforms.tGeo.value = G; this.p.raym.uniforms.uAsp.value = cam.aspect; this.pass(this.p.raym, this.r1); const Y = this.p.ray.uniforms; Y.uSunP.value = sp; let A = this.r1, B = this.r2; for (const l of [.10, .34, .95]) { Y.tSrc.value = A.texture; Y.uLen.value = l; this.pass(this.p.ray, B); [A, B] = [B, A]; } u.tRay.value = A.texture; u.uShaft.value.copy(U.uSunCol.value).multiplyScalar(k * lerp(.20, .36, low)); } else { u.tRay.value = this.r1.texture; u.uShaft.value.set(0, 0, 0); } }
    u.tCol.value = this.rt.textures[0]; u.tGeo.value = this.rt.textures[1]; u.uFade.value = this.fade; u.uInk.value = this.inkAmt;
    this.p.bright.uniforms.tCol.value = this.rt.textures[0]; this.p.bright.uniforms.tGeo.value = this.rt.textures[1]; this.pass(this.p.bright, this.b1);
    const B = this.p.blur.uniforms, w = this.b1.width, h = this.b1.height; for (const k of [1, 2.2]) { B.tSrc.value = this.b1.texture; B.uDir.value.set(k / w, 0); this.pass(this.p.blur, this.b2); B.tSrc.value = this.b2.texture; B.uDir.value.set(0, k / h); this.pass(this.p.blur, this.b1); }
    B.tSrc.value = this.b1.texture; B.uDir.value.set(2 / w, 0); this.pass(this.p.blur, this.w1); for (const k of [1, 2]) { B.tSrc.value = this.w1.texture; B.uDir.value.set(k / this.w1.width, 0); this.pass(this.p.blur, this.w2); B.tSrc.value = this.w2.texture; B.uDir.value.set(0, k / this.w1.height); this.pass(this.p.blur, this.w1); } u.tWide.value = this.w1.texture;
    u.tBloom.value = this.b1.texture; u.uBloom.value = lerp(.35, .85, U.uNight.value); this.pass(this.p.post, null); if (fl) U.uShadeCol.value.copy(this.lum);
  }
}
