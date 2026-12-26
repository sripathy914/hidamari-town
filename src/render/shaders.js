// All shaders. Everything is shaded like an anime background painting:
// flat sunlight / cool shade split, brushy variation, then ink lines in the final pass.
// Render targets: 0 = colour, 1 = (normal.xy, id, 1/viewDepth) used to draw the lines.
// id: 0..0.45 ordinary parts, 0.5..0.6 foliage (soft lines), >0.75 glowing things.

import { T } from '../paint/layers.js';
export const COMMON = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray; precision highp sampler2DShadow;
uniform float uTime, uNight, uHazeK, uWind;
uniform vec3 uCam, uSunDir, uSunCol, uShadeCol, uHazeCol, uHazeSun;
uniform sampler2D uNoise, uLamp; uniform vec4 uLampRect; uniform vec3 uLampCol;
uniform vec4 uHead[4]; uniform vec4 uHeadD[4];
// The four seasons live side by side: inside the circle uSeas (centre x,z, radius, edge) it is already season B, outside still season A.
uniform vec4 uSeasA, uSeasB, uSeas; uniform float uRing;
uniform vec3 uGroundA, uGroundB; uniform float uDeep, uShore, uStarSea;          // away from town: colour of paths and sand, of rock; how far under water; waves on a shore; a sea that mirrors the stars                       // weights: spring, summer, autumn, winter
uniform sampler2D uTop, uCrown; uniform vec4 uTopRect;                          // seen from above: height, grass, and where the crowns of trees are
float seasD(vec3 p){ return length(p.xz - uSeas.xy) - uSeas.z + (texture(uNoise, p.xz*.012).r - .5)*26. + p.y*.35; }
vec4 seas(vec3 p){ return mix(uSeasB, uSeasA, smoothstep(-uSeas.w, 0., seasD(p))); }
vec3 ringGlow(vec3 p){ if (uRing < .01) return vec3(0.); float d = seasD(p); vec3 c = uSeasB.x*vec3(1.,.62,.80) + uSeasB.y*vec3(1.,.90,.45) + uSeasB.z*vec3(1.,.58,.24) + uSeasB.w*vec3(.66,.86,1.); return c*(exp(-d*d*.018)*1.1 + smoothstep(14.,0.,abs(d + 7.))*.25)*uRing; }
// one colour for the meadow, shared by the ground and every blade that grows on it
vec3 meadow(vec2 p, vec4 S){
  float a = texture(uNoise, p*.0071).r, b = texture(uNoise, p*.031 + .4).g, k = clamp((a - .5)*1.5 + (b - .5)*.8 + .5, 0., 1.);
  vec3 c = S.x*mix(vec3(.45,.70,.30), vec3(.70,.84,.42), k) + S.y*mix(vec3(.26,.58,.22), vec3(.58,.78,.27), k) + S.z*mix(vec3(.72,.55,.25), vec3(.90,.76,.38), k) + S.w*mix(vec3(.80,.86,.93), vec3(.95,.97,1.), k);
  return c;
}
`;
export const LAYER = Object.entries(T).map(([k, i]) => `#define L_${k} ${i}\n`).join('');

export const LIGHT = /* glsl */`
uniform sampler2DShadow uShadS, uShadD; uniform mat4 uShadSM, uShadDM; uniform float uShadOn;
float shadowAt(vec3 wp, vec3 n){
  vec2 w = (texture(uNoise, wp.xz*.17 + wp.y*.13).xy - .5) * .13;
  vec3 p = wp + n*.075; p.xz += w;
  vec4 d = uShadDM * vec4(p, 1.); vec3 c = d.xyz*.5 + .5;
  float m = max(abs(d.x), abs(d.y));
  float near = 1., far = 1.;
  if (m < .98 && c.z < 1.) {
    float e = .55/2048.;
    near = (texture(uShadD, c + vec3(e,e,0.)) + texture(uShadD, c + vec3(-e,e,0.)) + texture(uShadD, c + vec3(e,-e,0.)) + texture(uShadD, c + vec3(-e,-e,0.)))*.25;
  }
  if (m > .86) {
    vec4 q = uShadSM * vec4(p + n*.12, 1.); vec3 k = q.xyz*.5 + .5;
    if (max(abs(q.x), abs(q.y)) < .995 && k.z < 1.) {
      float e = .6/4096.;
      far = (texture(uShadS, k + vec3(e,e,0.)) + texture(uShadS, k + vec3(-e,e,0.)) + texture(uShadS, k + vec3(e,-e,0.)) + texture(uShadS, k + vec3(-e,-e,0.)))*.25;
    }
  }
  float s = mix(near, far, smoothstep(.86, .97, m));
  // slow shadows of the clouds over land and roofs
  float cl = texture(uNoise, wp.xz*.0019 + uTime*vec2(.0021, .0009)).r*.75 + texture(uNoise, wp.xz*.0063 + uTime*vec2(.0030, .0012)).g*.25;
  s *= mix(1., smoothstep(.335, .415, cl), .58*(1. - uNight));
  return mix(1., s, uShadOn);
}
// light that plays over the sea floor
float ripple(vec3 p){ vec2 q = p.xz*.055 + p.y*.03; float a = texture(uNoise, q + uTime*vec2(.011,.006)).r, b = texture(uNoise, q*1.31 + .37 - uTime*vec2(.008,.012)).g; float k = 1. - abs(a - b)*7.; return max(0., k)*max(0., k)*max(0., k); }
// Street lamps are baked into one top-down light map, so hundreds of them cost nothing.
vec3 lampAt(vec3 wp, vec3 n){
  if (uNight < .01) return vec3(0.);
  vec2 uv = (wp.xz - uLampRect.xy) / uLampRect.zw;
  vec4 l = texture(uLamp, uv);
  float h = smoothstep(7.5, 1.0, wp.y - l.a*32.);
  vec3 c = uLampCol * l.r * h * (.72 + .28*n.y) + vec3(1.,.45,.32) * l.g * h + vec3(.45,.8,1.) * l.b * h;
  for (int i = 0; i < 4; i++) {           // nearest car headlights
    if (uHeadD[i].w <= 0.) continue;
    vec3 d = wp - uHead[i].xyz; float r = length(d); vec3 dn = d / max(r, .01);
    float a = smoothstep(.80, .97, dot(dn, uHeadD[i].xyz)) * uHeadD[i].w / (1. + r*r*.012) * smoothstep(34., 6., r);
    c += vec3(1., .93, .74) * a * (.35 + .65*max(0., -dot(dn, n)));
  }
  return c * uNight;
}
vec3 haze(vec3 c, vec3 wp){
  vec3 d = wp - uCam; float r = length(d), hi = max(wp.y, uCam.y);
  float k = uHazeK*mix(1., .42, smoothstep(30., 260., hi)), h = (1. - exp(-max(0., r - 18.)*k))*mix(.94, .80, smoothstep(600., 1800., r)*smoothstep(60., 420., wp.y));
  vec3 hz = mix(uHazeCol, uHazeSun, pow(max(0., dot(d/max(r,.001), uSunDir)*.5 + .5), 5.));
  return mix(c, hz, h) + ringGlow(wp);
}
vec2 octN(vec3 n){ n /= (abs(n.x)+abs(n.y)+abs(n.z)); vec2 o = n.z >= 0. ? n.xy : (1.-abs(n.yx))*vec2(n.x>=0.?1.:-1., n.y>=0.?1.:-1.); return o; }
`;

// ---------------------------------------------------------------- solid world (static chunks and moving things)
export const SOLID_VS = /* glsl */`
in vec3 position; in vec3 normal; in vec2 uv; in vec4 color; in vec4 aInfo; // layer, id, seed, flags
#ifdef INST
in mat4 instanceMatrix; in vec4 iCol; in vec4 iExt;
#endif
uniform mat4 projectionMatrix, viewMatrix, modelMatrix;
out vec3 vW; out vec3 vN; out vec2 vUv; out vec4 vC; flat out vec4 vI; out float vZ;
#ifdef INST
flat out vec4 vE;
#endif
void main(){
  vec4 p = vec4(position, 1.); vec3 n = normal; vC = color; vI = aInfo;
#ifdef INST
  // flag 1 = takes the instance paint colour, flag 2/3 = lights switched by iExt.x / iExt.y
  int f = int(aInfo.w + .5);
  if (f == 1) vC.rgb *= iCol.rgb; else if (f == 7) vC.rgb *= iExt.rgb;
  vI.y = fract(aInfo.y/255. + iCol.a*.37)*90. + 2.;
#ifdef SWIM
  // a wave runs down the body from head to tail: iExt = width, phase, waves, glow
  { float k = .10 + smoothstep(.38, -.5, p.z)*.90, a = sin(iExt.y + p.z*iExt.z), da = cos(iExt.y + p.z*iExt.z)*iExt.z*k*iExt.x; p.x += a*k*iExt.x; n = vec3(n.x + n.z*da*0., n.y, n.z - n.x*da); if (abs(p.x) > .13) p.y += sin(iExt.y*.6)*.25*(abs(p.x) - .1); }
#endif
  p = instanceMatrix * p; n = mat3(instanceMatrix) * n; vE = iExt;
#endif
  p = modelMatrix * p; n = mat3(modelMatrix) * n;
  if (int(aInfo.w + .5) == 9) { float s = sin(uTime*1.7 + p.x*.8 + p.z*.6 + aInfo.z)*.5 + sin(uTime*2.9 + p.x*1.7)*.25; p.xyz += n * s * .11 * uWind * (1. - color.a); } // cloth
  vW = p.xyz; vN = n; vUv = uv;
  vec4 v = viewMatrix * p; vZ = -v.z; gl_Position = projectionMatrix * v; if (int(aInfo.w + .5) == 14) gl_Position.z -= 2.4e-6*gl_Position.w; // thin paint lying on the road
}`;

export const SOLID_FS = /* glsl */`
in vec3 vW; in vec3 vN; in vec2 vUv; in vec4 vC; flat in vec4 vI; in float vZ;
#ifdef INST
flat in vec4 vE;
#endif
uniform sampler2DArray uTex;
uniform vec3 uSkyRef; uniform float uLitShare;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
float h1(float n){ return fract(sin(n*12.9898)*43758.5453); }
vec4 h42(vec2 p){ vec4 q = fract(vec4(p.xyxy)*vec4(.1031,.1030,.0973,.1099)); q += dot(q, q.wzxy + 33.33); return fract((q.xxyz + q.yzzw)*q.zywx); }
// fallen petals and leaves: one per cell, turned any way it likes. Far away only their colour is left.
vec4 litter(vec2 p, float cell, float dens, vec4 S){
  vec2 g = p/cell, i = floor(g), f = fract(g) - .5; vec4 h = h42(i + 17.); float px = fwidth(g.x) + fwidth(g.y), on = step(h.x, dens);
  float an = h.w*6.2832; vec2 q = f - (h.yz - .5)*.42; q = vec2(q.x*cos(an) - q.y*sin(an), q.x*sin(an) + q.y*cos(an));
  float a = 1. - smoothstep(.20, .20 + max(px, .03), length(q*vec2(1., S.z > .5 ? 1.7 : 1.45)) + (S.z > .5 ? .05*abs(sin(atan(q.y, q.x)*2.5)) : 0.));
  a = mix(a*on, dens*.16, smoothstep(.35, 1.1, px)); float t = fract(h.y*7.);
  vec3 c = S.x*mix(vec3(1.,.76,.86), vec3(1.,.90,.94), t) + S.z*(t < .33 ? vec3(.86,.27,.16) : t < .66 ? vec3(.95,.58,.18) : vec3(.93,.76,.26)); return vec4(c, a*(S.x + S.z)); }
void main(){
  int fl = int(vI.w + .5);
  vec4 t = texture(uTex, vec3(vUv, floor(vI.x + .5)));
#ifdef CUT
  float cut = (t.a - .5)/max(fwidth(t.a), .0001) + .5; if (cut < .1) discard;
#endif
  vec3 alb = t.rgb * vC.rgb;
  vec3 N = 
#ifdef FLATN
  normalize(cross(dFdx(vW), dFdy(vW)))
#else
  normalize(vN)
#endif
  ; if (!gl_FrontFacing) N = -N;
  // brush variation, projected on the dominant axis so it sticks to the surface
  vec3 a = abs(N); vec2 q = a.y > .6 ? vW.xz : a.x > a.z ? vW.zy : vW.xy;
#ifdef INST
  q = vUv*.7;
#endif
  vec3 b1 = texture(uNoise, q*.023).rgb, b2 = texture(uNoise, q*.11 + 3.7).rgb;
  float br = (b1.r - .5)*.17 + (b2.g - .5)*.09;
  alb *= 1. + br; alb += vec3(.018,.006,-.02)*(b1.b - .5)*2.;
  float snowy = 0.;
#ifndef INST
  { int ly = int(vI.x + .5); vec4 S = seas(vW); float up = N.y;
    vec2 tq = (vW.xz - uTopRect.xy)/uTopRect.zw; bool in_ = all(greaterThan(tq, vec2(.002))) && all(lessThan(tq, vec2(.998)));
    float roofed = in_ ? smoothstep(.9, 1.8, texture(uTop, tq).r - vW.y) : 0., crown = in_ ? textureLod(uCrown, tq, 2.2).r : 0.;
    if (fl == 16) {                                                        // the great mountains: blue rock, snow lying in the gullies
      float hh = vUv.y, rn = texture(uNoise, vec2(vUv.x*.9, hh*.5)).r, r2 = texture(uNoise, vec2(vUv.x*3.1, hh*1.3)).g, r3 = texture(uNoise, vW.xz*.0042).b, line = mix(.60, .34, S.w) + mix(0., .05, S.x) + (S.z)*.04;
      float sn = smoothstep(line - .012, line + .012, hh + (rn - .5)*.62 + (r2 - .5)*.26); vec3 rock = mix(vC.rgb, vC.rgb*vec3(.78,.80,.92), smoothstep(.45,.55,r2)); rock = mix(mix(vec3(.42,.60,.46), vec3(.62,.46,.40), S.z*.7), rock, smoothstep(.05, .30, hh + (r3 - .5)*.2)); alb = mix(rock, vec3(.97,.98,1.), sn);
    }
    else if (fl == 17) {                                                   // open country: meadow, paths or sand, and rock where it is steep. vC = (path, rock, tone)
      float l = dot(t.rgb, vec3(.33)), n3 = texture(uNoise, vW.xz*.55).b; vec3 mg = meadow(vW.xz, S)*(.70 + .52*l)*(1. + br*.6);
      vec3 ga = uGroundA*(.86 + .20*b1.r + .12*(n3 - .5))*(1. + .10*smoothstep(.62,.70,texture(uNoise, vW.xz*.33 + 7.).g)); ga = mix(ga, ga*vec3(1.,.98,.92), S.w);
      vec2 wv = abs(N.x) > abs(N.z) ? vec2(vW.z, vW.y) : vec2(vW.x, vW.y); float st = texture(uNoise, vec2(wv.x*.018, wv.y*.16 + wv.x*.02)).r, cr = abs(texture(uNoise, wv*.045 + 3.).b - .5); vec3 gb = uGroundB*(.80 + .36*smoothstep(.40,.60,st) + .10*(b2.g - .5)); gb *= 1. - .30*(1. - smoothstep(.004,.018,cr));
      float k = smoothstep(.40, .60, vC.r + (b2.r - .5)*.55 + (n3 - .5)*.16), rk = smoothstep(.42, .58, max(vC.g, smoothstep(.84, .62, up)) + (b2.g - .5)*.45);
      alb = mix(mix(mg, ga, k), gb, rk)*(.55 + .45*vC.b*2.); }
    else if (ly == L_grass) { float l = dot(t.rgb, vec3(.33)); alb = meadow(vW.xz, S)*(.70 + .52*l)*(1. + br*.6); }
    else if (ly == L_hill || ly == L_paddy) { float l = dot(alb, vec3(.3,.55,.15)); vec3 au = l*(ly == L_hill ? mix(vec3(1.75,.95,.42), vec3(1.6,1.25,.45), b1.g) : vec3(1.95,1.55,.62)), sp = alb*vec3(1.06,1.03,.95) + (ly == L_hill ? vec3(.24,.10,.18)*smoothstep(.52,.62,b1.r) : vec3(0.)); alb = S.x*sp + S.y*alb + S.z*mix(alb, au, .85) + S.w*mix(alb, vec3(.86,.91,.97)*(.75 + l*.4), ly == L_hill ? .72 : .85); }
    else if (ly == L_lane || ly == L_asphalt) {
      float m1 = texture(uNoise, vW.xz*.045).r, m2 = texture(uNoise, vW.xz*.21 + .3).g, m3 = texture(uNoise, vW.xz*.9).b, l = dot(alb, vec3(.33));
      vec3 cool = ly == L_lane ? vec3(.70,.69,.70) : vec3(.50,.51,.57), warm = ly == L_lane ? vec3(.86,.80,.71) : vec3(.60,.59,.61);
      vec3 a2 = mix(cool, warm, smoothstep(.36, .66, m1*.7 + m2*.3))*(.55 + .55*l/max(.4, ly == L_lane ? .84 : .6)); a2 *= .975 + .05*m3;
      vec2 cq = vW.xz*.16; vec2 ci = floor(cq), cf = fract(cq); float hc = h42(ci).x; if (hc > .80 && fl != 14) { vec2 e = abs(cf - .5) - vec2(.26 + .12*h42(ci).y, .20 + .1*h42(ci).z); float bx = max(e.x, e.y); a2 *= mix(1., .84, 1. - smoothstep(-.004, .004, bx)); a2 *= 1. - .22*(1. - smoothstep(.004, .012, abs(bx))); }   // mended patches
      float cr = abs(texture(uNoise, vW.xz*.055 + (m3 - .5)*.03 + 5.).g - .5); a2 *= 1. - .30*(1. - smoothstep(.0015, .006, cr))*smoothstep(.48, .62, m1);
      if (vI.w < 13.5) alb = mix(alb, a2, .82);
    }
    if (up > .35 && fl != 4 && fl != 5) {
      bool road = ly == L_lane || ly == L_asphalt || ly == L_pave || ly == L_flag || ly == L_dirt || fl == 14;
      // petals and leaves gather under the trees and along edges
      if (S.x + S.z > .01 && roofed < .5 && up > .8) { float dn = clamp(crown*1.15 + smoothstep(.56,.74,b1.b)*.30 + .035, 0., .85); vec4 lt = litter(vW.xz, S.z > .5 ? .30 : .17, dn, S); alb = mix(alb, lt.rgb, lt.a*.92); }
      if (S.w > .01) { float cover = road && vW.y < 8. ? smoothstep(.36, .60, b1.r*.6 + b2.g*.4 + crown*.05 + (ly == L_pave || ly == L_dirt ? .10 : 0.)) : 1.; snowy = S.w*smoothstep(.38, .62, up + (b2.g - .5)*.35)*cover*(1. - roofed); alb = mix(alb, vec3(.93,.96,1.)*(1. + br*.35), snowy*.97); }
    }
  }
#endif
  float ndl = dot(N, uSunDir);
  float lit = smoothstep(.0, .09, ndl + (b2.r - .5)*.06);
  if (lit > .001) lit *= shadowAt(vW, N);
  float ao = mix(vC.a, 1., snowy*.6);
  if (fl == 9) ao = 1.;
  vec3 shade = uShadeCol * (.90 + .14*N.y + .05*(b1.g - .5)) * mix(.62, 1., ao);
  vec3 sun = uSunCol * mix(.86, 1., ao) * (.95 + .05*ndl); if (uDeep > .01) sun *= .82 + ripple(vW)*1.15*uDeep*smoothstep(-.2, .6, N.y);
  vec3 L = mix(shade, sun, lit) + lampAt(vW, N);
  vec3 col = alb * L;
  float id = vI.y/255.*.45, glow = 0.;
  bool glass = fl == 4 || fl == 5 || fl == 12;
  if (glass && t.a > .4) {                               // painted glass: sky sheen by day, lamp light at night
    vec3 V = normalize(uCam - vW); float fr = pow(1. - abs(dot(N, V)), 3.);
    col = mix(col, uSkyRef*(.75 + .25*lit), .10 + .38*fr);
    float on = fl == 12 ? 1. : step(h1(vI.z + 1.7), uLitShare);
    if (fl == 5) on = 1.;
    vec3 warm = mix(vec3(1.,.80,.42), vec3(1.,.93,.70), h1(vI.z*3.1));
    if (fl == 12) warm = vec3(1.,.96,.84);
    float ln = dot(t.rgb, vec3(.35,.45,.2));
    vec3 inside = abs(vI.x - 26.) < .5 ? t.rgb*warm*1.12 + warm*.10 : warm*(.70 + .55*ln);   // open shops keep their colours
    col = mix(col, inside, on*uNight*min(1., t.a*1.25)*.94); glow = on*uNight*t.a*(abs(vI.x - 26.) < .5 ? .22 : .55);
  }
  if (fl == 15) { vec3 inL = mix(vec3(.97,.945,.91), vec3(1.,.89,.70), uNight); col = max(col, alb*inL); }   // inside a bus or train: soft lamp light
  if (fl == 6) { glow = 1.; col = mix(alb, alb*1.25, uNight); }        // always lit (vending machines, signals)
  if (fl == 8) { glow = uNight; col = mix(col, t.rgb*vC.rgb*1.3, uNight); }   // lit at night (lamps, shop signs)
#ifdef INST
  if (fl == 2) { col = mix(col, alb*1.35, vE.x); glow = vE.x; }        // headlights, "on" lamps
  if (fl == 3) { col = mix(col*.75, vec3(1.,.16,.10)*1.1, vE.y); glow = vE.y*.9; } // brake lights
  if (fl == 10) { col = mix(col*.8, vec3(1.,.62,.08)*1.1, vE.z); glow = vE.z*.9; } // left indicator
  if (fl == 11) { col = mix(col*.8, vec3(1.,.62,.08)*1.1, vE.w); glow = vE.w*.9; } // right indicator
#ifdef SWIM
  col = mix(col, alb*mix(1.04, .92, uNight) + vec3(.03,.02,0.), min(vE.w, 1.)*.8); glow = max(glow, vE.w*.10);
#endif
  if (fl == 1 || fl == 13) {                                              // car paint: one crisp cartoon highlight
    vec3 V = normalize(uCam - vW), R = reflect(-V, N);
    float s = smoothstep(.93, .955, dot(R, uSunDir))*lit; col = mix(col, uSunCol, s*.62);
    col = mix(col, uSkyRef, .16*pow(1. - abs(dot(N, V)), 2.)*(1. - uNight*.7));
  }
#endif
  col = haze(col, vW);
  o0 = vec4(col, 1.);
#ifdef CUT
  o0.a = clamp(cut, 0., 1.);
#endif
  o1 = vec4(octN(N), glow > .05 ? .75 + .25*glow : id, 1./max(vZ, .01));
}`;

// see-through window glass: a faint sky sheen, stronger at a slant, with two soft painted streaks
export const GLASS_FS = /* glsl */`
in vec3 vW; in vec3 vN; in vec2 vUv; in vec4 vC; flat in vec4 vI; in float vZ; flat in vec4 vE;
uniform sampler2DArray uTex; uniform vec3 uSkyRef;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){
  float t = texture(uTex, vec3(vUv, floor(vI.x + .5))).a; vec3 N = normalize(vN), V = normalize(uCam - vW); float fr = pow(1. - abs(dot(N, V)), 3.);
  float a = .10 + .50*fr + t*mix(.30, .10, uNight); vec3 c = mix(uSkyRef, uSunCol, t*.7); c = haze(c, vW); o0 = vec4(c*a, a); o1 = vec4(0.);
}`;
export const SOLID_DEPTH_FS = /* glsl */`
#ifdef CUT
in vec2 vUv; flat in vec4 vI; uniform sampler2DArray uTex;
void main(){ if (texture(uTex, vec3(vUv, floor(vI.x + .5))).a < .5) discard; }
#else
void main(){}
#endif`;

// ---------------------------------------------------------------- foliage: leaf-clump cards that always face you, lit as round crowns
export const LEAF_VS = /* glsl */`
in vec3 position; in vec4 aCard; in vec3 aNor; in vec4 color; in vec4 aInfo; // card: corner.xy, size, rotation   info: layer, sway, tone, mode
uniform mat4 projectionMatrix, viewMatrix;
uniform vec3 uTint; uniform float uSeasonMix;
out vec3 vW; out vec3 vN; out vec2 vUv; out vec4 vC; flat out vec4 vI; flat out vec4 vS; flat out float vT; out float vZ;
void main(){
  float tn = mod(aInfo.z, 8.); vT = floor(aInfo.z/8.); vS = seas(position);
  int md = int(aInfo.w + .5); bool up = md == 1 || md == 3;
  vec3 c = position; float sway = aInfo.y/255.;
  float g = sin(uTime*1.1 + c.x*.21 + c.z*.17)*.6 + sin(uTime*2.3 + c.x*.9 + c.z*1.1)*.25;
  c += vec3(g, .18*g, g*.6) * sway * .16 * uWind;
  vec3 r, u;
#ifdef SHADOWPASS
  r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
#else
  vec3 f = uCam - c; float fl = length(f); f /= max(fl, .001);
  if (up) f = normalize(vec3(f.x, 0.001, f.z));                              // upright cards: grass, flowers
  r = normalize(vec3(f.z, 0., -f.x) + vec3(1e-4,0.,0.)); u = cross(f, r);
#endif
  float a = aCard.w + (up ? g*.10*uWind : g*.06*uWind), ca = cos(a), sa = sin(a);
  vec2 k = vec2(aCard.x*ca - aCard.y*sa, aCard.x*sa + aCard.y*ca) * aCard.z;
  if (up) k.y += aCard.z*.92;
  vec3 p = c + r*k.x + u*k.y;
  vW = p; vN = aNor; vC = color; vI = vec4(aInfo.x, aInfo.y, tn, aInfo.w);
  vec2 cell = vec2(mod(tn, 2.), 1. - floor(mod(tn, 4.)*.5));
  vUv = (aCard.xy*.5 + .5)*.5*.98 + .005 + cell*.5;
  vec4 v = viewMatrix * vec4(p, 1.); vZ = -v.z; gl_Position = projectionMatrix * v;
#ifndef SHADOWPASS
  // nudge the depth towards the eye so a card is never sliced by the hedge or wall it grows on
  vec4 w = projectionMatrix * vec4(v.xyz*(1. - min(.4, (tn > 3.5 ? .30 : .05)/max(length(v.xyz), .1))), 1.); gl_Position.z = w.z/w.w*gl_Position.w;
#endif
}`;

export const LEAF_FS = /* glsl */`
in vec3 vW; in vec3 vN; in vec2 vUv; in vec4 vC; flat in vec4 vI; flat in vec4 vS; flat in float vT; in float vZ;
uniform sampler2DArray uTex;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){
  vec4 t = texture(uTex, vec3(vUv, floor(vI.x + .5)));
  float w = max(fwidth(t.a), .0001), cut = (t.a - .42)/w + .5; if (cut < .15) discard;
  vec3 N = normalize(vN); int mode = int(vI.w + .5);
  float sh = shadowAt(vW + N*.35, vec3(0.));
  vec3 col;
  if (mode >= 2) {                                      // coloured petals: keep the painted colour
    float lit = smoothstep(-.1, .25, dot(N, uSunDir))*sh; vec3 p = t.rgb*vC.rgb; float lm = dot(p, vec3(.35,.5,.15)), yel = smoothstep(.12, .40, p.r - p.b)*smoothstep(.25,.45,p.r);
    vec3 pk = mix(vec3(.96,.50,.70), vec3(1.,.90,.95), smoothstep(.35,.85,lm)), og = mix(vec3(.80,.30,.16), vec3(1.,.72,.30), smoothstep(.35,.85,lm));
    p = vS.x*mix(p, pk, yel*.9) + vS.y*p + vS.z*mix(p*vec3(1.05,.86,.62), og, yel*.85) + vS.w*mix(p*vec3(.8,.85,.95), vec3(.93,.96,1.), .55 + .35*smoothstep(.2,.8,vN.y));
    col = p*mix(uShadeCol*1.05, uSunCol, lit);
  } else {
    float tone = dot(N, uSunDir)*.46 + .40 + (t.r - .5)*.62 + (vC.a - .75)*.55;
    tone = mix(min(tone*.62, .40), tone, sh);
    // what kind of tree is it? 0-15 any broad tree, 16-19 maple, 20-23 gingko, 24-31 cherry; cedars, pines and hedges stay green
    vec3 c = vC.rgb; bool ever = vI.x > float(L_leafB) - .5 && vI.x < float(L_leafB) + .5 || vI.z > 3.5; float g0 = 1., hv = fract(vT*.618 + .13);
    if (mode == 1) { c = vS.x*c*vec3(1.05,1.05,.95) + vS.y*c + vS.z*mix(vec3(.86,.68,.32), vec3(.93,.80,.50), hv) + vS.w*vec3(.84,.88,.93); g0 = 1. - vS.w - vS.z*.6; }
    else if (!ever) {
      bool cherry = vT > 23.5; vec3 pk = mix(vec3(1.,.70,.82), vec3(1.,.84,.90), fract(vT*.37 + c.g*3.)), au = vT > 23.5 ? vec3(.93,.44,.24) : vT > 19.5 ? vec3(.98,.80,.22) : vT > 15.5 ? vec3(.88,.20,.15) : hv < .30 ? vec3(.92,.38,.17) : hv < .58 ? vec3(.97,.62,.18) : hv < .80 ? vec3(.98,.79,.28) : vec3(.78,.24,.16);
      float pinky = cherry || hv < .22 ? 1. : 0.; vec3 sp = mix(c*vec3(1.16,1.10,.86), pk, pinky); vec3 var = vec3(c.g*1.5 + .12);
      c = vS.x*sp + vS.y*c + vS.z*au*mix(vec3(1.), var, .35) + vS.w*vec3(.80,.86,.95); g0 = vS.y + vS.x*(1. - pinky);
    }
    vec3 dk = c*mix(vec3(.58,.44,.52), vec3(.33,.47,.56), g0), md = c*mix(vec3(.84,.74,.76), vec3(.66,.78,.66), g0), lt = c*mix(vec3(1.02), vec3(1.02,1.03,.80), g0), hi = c*mix(vec3(1.08,1.12,1.08), vec3(1.30,1.23,.80), g0) + vec3(.05,.04,0.);
    if (vS.w > .01 && mode != 1) { float sn = smoothstep(.40, .62, tone + (N.y - .35)*.5); vec3 ws = vec3(.95,.98,1.03); md = mix(md, ever ? md : ws*vec3(.72,.80,.92), vS.w); lt = mix(lt, ws*.96, vS.w*mix(.75, 1., sn)); hi = mix(hi, ws*1.04, vS.w); }
    float e = .035;
    vec3 k = mix(dk, md, smoothstep(.27 - e, .27 + e, tone));
    k = mix(k, lt, smoothstep(.50 - e, .50 + e, tone));
    k = mix(k, hi, smoothstep(.76 - e, .76 + e, tone));
    vec3 day = mix(uShadeCol*1.32, uSunCol, clamp(tone*1.5, 0., 1.)*mix(.55, 1., sh));
    col = k*day;
  }
  col += t.rgb*mix(vC.rgb, vec3(.9,.8,.82), vS.x*.7 + vS.w*.7)*lampAt(vW, vec3(0.,1.,0.))*.8;
  col = haze(col, vW);
  o0 = vec4(col, clamp(cut, 0., 1.));
  o1 = vec4(0., 0., mode == 1 ? .50 : .55, 1./max(vZ, .01));
}`;
export const LEAF_DEPTH_FS = /* glsl */`
in vec2 vUv; flat in vec4 vI; uniform sampler2DArray uTex;
void main(){ if (texture(uTex, vec3(vUv, floor(vI.x + .5))).a < .45) discard; }`;

// ---------------------------------------------------------------- people: instanced, bones come from a data texture
// animals: every point's place in every picture of its movement lies in one texture; two pictures are mixed
export const BEAST_VS = /* glsl */`
in float aV; in vec3 aCol; in mat4 instanceMatrix; in vec4 iCol; in vec4 iExt; uniform mat4 projectionMatrix, viewMatrix; uniform highp sampler2D uFrames; uniform float uN;
out vec3 vW; out vec3 vN; out vec2 vUv; out vec4 vC; flat out vec4 vI; out float vZ; flat out vec4 vE;
vec3 fr(float f){ int i = int(f*uN + aV + .5); return texelFetch(uFrames, ivec2(i & 1023, i >> 10), 0).xyz; }
void main(){ vec3 q = mix(fr(iExt.x), fr(iExt.y), iExt.z); vec4 p = instanceMatrix*vec4(q, 1.); vW = p.xyz; vN = vec3(0.,1.,0.); vUv = q.xy; vC = vec4(aCol*iCol.rgb, 1.); vI = vec4(0., fract(iCol.a*.37)*90. + 2., 0., 0.); vE = vec4(0.); vec4 v = viewMatrix*p; vZ = -v.z; gl_Position = projectionMatrix*v; }`;
export const PEOPLE_VS = /* glsl */`
in vec3 position; in vec3 normal; in vec2 uv; in vec4 aBone; // boneA, boneB, weightB, slot
in vec2 iRow;                                                // row in bone texture, id
uniform mat4 projectionMatrix, viewMatrix; uniform sampler2D uBones; uniform float uMe; out float vHide;   // uMe: whose head to leave out, because the camera sits in it
out vec3 vW; out vec3 vN; out vec2 vUv; out vec3 vC; flat out vec4 vI; flat out float vL; out float vZ;
mat4 bone(int b, int r){ vec4 a = texelFetch(uBones, ivec2(b*3,r),0), c = texelFetch(uBones, ivec2(b*3+1,r),0), d = texelFetch(uBones, ivec2(b*3+2,r),0);
  return transpose(mat4(a, c, d, vec4(0.,0.,0.,1.))); }
void main(){
  int r = int(iRow.x + .5);
  mat4 m = bone(int(aBone.x + .5), r); if (aBone.z > .001) m = m*(1. - aBone.z) + bone(int(aBone.y + .5), r)*aBone.z;
  vec4 p = m*vec4(position, 1.); vN = mat3(m)*normal; vW = p.xyz; vUv = uv;
  int slot = int(aBone.w + .5); vHide = abs(iRow.x - uMe) < .5 ? (abs(aBone.x - 2.) < .5 ? 1. - aBone.z : 0.) + (abs(aBone.y - 2.) < .5 ? aBone.z : 0.) : 0.;
  int ps = slot == 8 ? 0 : slot == 9 ? 2 : min(slot, 7); vec4 pal = texelFetch(uBones, ivec2(48 + ps, r), 0);
  vC = pal.rgb; vec4 m56 = texelFetch(uBones, ivec2(56, r), 0); vI = vec4(float(slot), iRow.y, m56.xy); vL = m56.z;
  vec4 v = viewMatrix*p; vZ = -v.z; gl_Position = projectionMatrix*v;
}`;
export const PEOPLE_FS = /* glsl */`
in vec3 vW; in vec3 vN; in vec2 vUv; in vec3 vC; flat in vec4 vI; flat in float vL; in float vZ; in float vHide;
uniform sampler2D uFace;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){
  if (vHide > .25) discard;
  vec3 alb = vC; int slot = int(vI.x + .5); vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  if (slot == 8) {                                   // face: skin plus a drawn expression
    float f = floor(vI.z + .5); vec2 c = vec2(mod(f, 8.), floor(f/8.));
    vec2 u = (clamp(vUv, .01, .99) + c)/8.; vec4 t = texture(uFace, vec2(u.x, u.y)); alb = mix(vC, t.rgb, t.a);
  } else if (slot == 9) {                            // patterned cloth
    float p = floor(vI.w + .5); vec3 w = vec3(.96);
    if (p == 1.) alb = mix(vC, w, step(.5, fract(vUv.y*5.)));
    else if (p == 2.) alb = mix(vC, vC*.62, max(step(.72, fract(vUv.y*6.)), step(.72, fract(vUv.x*8.)))*.8);
    else if (p == 3.) { vec2 g = fract(vUv*vec2(9.,6.)) - .5; alb = mix(vC, w, step(length(g), .24)); }
  }
  float ndl = dot(N, uSunDir), lit = smoothstep(-.02, .06, ndl);
  if (lit > .001) lit *= shadowAt(vW, N);
  bool cloth = slot != 0 && slot != 8 && slot != 1;
  if (cloth) { float f1 = texture(uNoise, vUv*vec2(1.7,.55) + vI.y*.13).r, f2 = texture(uNoise, vUv*vec2(4.1,1.3) + vI.y*.37).g; float fold = smoothstep(.50,.62,f1*.65 + f2*.35); alb *= mix(vec3(.90,.89,.95), vec3(1.03), fold); }
  vec3 sh = uShadeCol*(1.02 + .10*N.y);
  if (slot == 0 || slot == 8) { sh = mix(sh, sh*vec3(1.22,.98,.94), .75); }   // warm skin shade
  vec3 col = alb*(mix(sh, uSunCol, lit) + lampAt(vW, N));
  if (vL > .01) col = mix(col, alb*mix(vec3(.90,.88,.93), vec3(1.,.88,.70), uNight), vL*(.45 + .45*uNight));   // sitting inside a lit bus or train
  { vec3 V = normalize(uCam - vW); float rim = pow(1. - max(dot(N, V), 0.), 3.5)*smoothstep(-.35, .5, dot(normalize(uSunDir + vec3(0.,.4,0.)), N)); col += uSunCol*alb*rim*.55*(1. - vL); }
  if (slot == 1) { float s = smoothstep(.965, .985, dot(normalize(N + vec3(0.,.25,0.)), normalize(uSunDir + normalize(uCam - vW))))*lit; col = mix(col, col*1.5 + .08, s*.8); } // hair shine
  col = haze(col, vW);
  o0 = vec4(col, 1.); o1 = vec4(octN(N), .703 + .0031*mod(vI.y*4. + float(slot == 8 ? 0 : slot == 9 ? 2 : slot), 14.), 1./max(vZ, .01));   // own id range: inner lines fade with distance
}`;
export const EMPTY_FS = `void main(){}`;

// ---------------------------------------------------------------- water
export const WATER_VS = /* glsl */`
in vec3 position; uniform mat4 projectionMatrix, viewMatrix; out vec3 vW; out float vZ;
void main(){ vW = position; vec4 v = viewMatrix*vec4(position,1.); vZ = -v.z; gl_Position = projectionMatrix*v; }`;
export const WATER_FS = /* glsl */`
in vec3 vW; in float vZ; uniform sampler2D uCloud; uniform vec3 uWatA, uWatB, uSkyRef, uSkyTop, uSkyMid, uSkyLow, uCloudLit, uCloudMid, uCloudDark;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){
  vec3 V = normalize(uCam - vW); float t = uTime; vec2 p = vW.xz;
  float n1 = texture(uNoise, vec2(p.x*.020 - t*.012, p.y*.055)).r, n2 = texture(uNoise, vec2(p.x*.045 - t*.026, p.y*.11 + t*.004) + .3).g, n3 = texture(uNoise, vec2(p.x*.10 - t*.05, p.y*.30)).b;
  float n = n1*.5 + n2*.35 + n3*.15, far = smoothstep(20., 160., vZ);
  vec3 N = normalize(vec3((n2 - .5)*.30*(1. - far*.7), 1., (n3 - .5)*.38*(1. - far*.7))); float fr = .04 + .96*pow(1. - max(dot(V, N), 0.), 4.);
  // the sky stands upside down in the river, clouds and all
  vec3 R = reflect(-V, N); R.y = abs(R.y); vec3 sk = mix(uSkyLow, uSkyMid, smoothstep(-.02, .26, R.y)); sk = mix(sk, uSkyTop, smoothstep(.18, .80, R.y));
  vec4 k = textureLod(uCloud, vec2(atan(R.z, R.x)/6.2831853 + .5 + uTime*.00022, clamp(asin(R.y)/1.30, 0., 1.)), 1.5 + far*1.5); vec3 cc = mix(uCloudDark, uCloudMid, smoothstep(.22,.36,k.r)); cc = mix(cc, uCloudLit, smoothstep(.54,.66,k.r)); sk = mix(sk, cc, smoothstep(.40,.60,k.g)*.9);
  sk = mix(sk, uHazeSun, pow(max(dot(R, uSunDir)*.5 + .5, 0.), 9.)*.6*(1. - uNight*.8));
  vec4 S = seas(vW); vec3 deep = mix(uWatA, uWatB, smoothstep(.38, .62, n)); deep = mix(deep, deep*vec3(.95,.90,.80), S.z*.5); deep = mix(deep, vec3(.62,.76,.88)*(1. - uNight*.7), S.w*.45);
  float sh = shadowAt(vW, vec3(0.,1.,0.)); vec3 c = mix(deep*mix(vec3(.62,.70,.86), vec3(1.), sh), sk, clamp(fr*1.05 + .12, 0., .92));
  if (uStarSea > .01) {                                                    // a sea as still as glass, full of stars
    vec3 Q = reflect(-V, normalize(vec3((n2 - .5)*.05, 1., (n3 - .5)*.05))); float qy = max(Q.y, .001); vec2 a = vec2(atan(Q.z, Q.x)*38., asin(qy)*44.), i = floor(a), f = fract(a) - .5; float h = fract(sin(dot(i, vec2(127.1,311.7)))*43758.5453); vec2 oo = vec2(fract(h*57.3), fract(h*91.7)) - .5; float r = length((f - oo*.7)*vec2(sqrt(1. - min(qy*qy, .98)) + .15, 1.));
    float band = dot(Q, normalize(vec3(.55,.30,.78))), mw = exp(-band*band*22.); vec3 q = texture(uNoise, vec2(atan(Q.z, Q.x)*.8, qy*1.7)).rgb; vec3 sc = mix(uSkyLow, uSkyMid, smoothstep(0., .26, qy)); sc = mix(sc, uSkyTop, smoothstep(.18,.80,qy)); sc += vec3(.95,.97,1.)*smoothstep(.10, .02, r)*step(.62, h)*(.7 + .3*sin(uTime*(1.5 + h*3.) + h*40.)) + mix(vec3(.30,.34,.62), vec3(.72,.52,.66), q.g)*mw*smoothstep(.30,.75,q.r*.7 + q.b*.3)*.5; c = mix(c, sc, uStarSea*.94); }
  if (uShore > .01) {                                                      // shallow water shows the sand, and the last wave draws a white line
    vec2 tq = (p - uTopRect.xy)/uTopRect.zw; float in_ = step(abs(tq.x - .5), .498)*step(abs(tq.y - .5), .498), dp; vec4 tt = texture(uTop, tq); dp = mix(9., vW.y - tt.r, in_*step(.99, tt.a)); float w = sin(t*.7 + n1*9.)*.16; vec3 shal = mix(uGroundA*vec3(.80,.98,.92), vec3(.26,.78,.76), smoothstep(0., 1.3, dp))*mix(uShadeCol, uSunCol, sh); c = mix(c, shal, (1. - smoothstep(.2, 4.2, dp))*.72*uShore);
    float fo = smoothstep(.30 + w, .16 + w, dp + (n3 - .5)*.22) + smoothstep(.05, .0, abs(dp - .72 - w*1.6 + (n2 - .5)*.5) - .02)*.55*smoothstep(.40,.55,n3); c = mix(c, mix(uShadeCol*1.25, uSunCol, sh), clamp(fo, 0., 1.)*.85*uShore*(1. - far*.5)); }
  float line = smoothstep(.015, .0, abs(n - .565) - .003 - .004*n3)*smoothstep(.45,.6,n3); c = mix(c, uSunCol*vec3(.97,1.,1.), line*.55*mix(.35, 1., sh)*(1. - far*.6)*(1. - uStarSea));
  // glitter
  vec2 gq = floor(p*vec2(5.,9.) + vec2(t*.6, 0.)); float gl = fract(sin(dot(gq, vec2(12.98,78.23)))*43758.5); float g = smoothstep(.90, .985, dot(R, uSunDir)); c += uSunCol*(g*1.1*sh + step(.985, gl)*step(.55, n2)*pow(max(dot(R, uSunDir), 0.), 6.)*1.4*sh*(1. - uNight));
  // petals and leaves drifting with the stream
  { vec2 q = p*vec2(1.4,2.2) - vec2(t*.35, 0.); vec2 i = floor(q), f = fract(q) - .5; float h = fract(sin(dot(i, vec2(41.3,289.1)))*45758.5); float a = step(h, .30)*(1. - smoothstep(.10, .13, length((f - vec2(fract(h*37.) - .5, fract(h*91.) - .5)*.5)*vec2(1.,1.6))))*(1. - far); c = mix(c, (S.x*vec3(1.,.80,.88) + S.z*mix(vec3(.90,.36,.16), vec3(.96,.72,.22), fract(h*7.)))*mix(uShadeCol, uSunCol, sh), a*(S.x + S.z)); }
  c += lampAt(vW + vec3(0.,1.5,0.), vec3(0.,1.,0.))*.55*smoothstep(.45,.6,n);
  c = haze(c, vW); o0 = vec4(c, 1.); o1 = vec4(octN(N), .6, 1./max(vZ,.01));
}`;

// ---------------------------------------------------------------- sky
export const SKY_VS = /* glsl */`
in vec3 position; uniform mat4 projectionMatrix, viewMatrix; out vec3 vD;
void main(){ vD = position; vec4 p = projectionMatrix*vec4(mat3(viewMatrix)*position, 1.); gl_Position = p.xyww; }`;
export const SKY_FS = /* glsl */`
in vec3 vD; uniform sampler2D uCloud;
uniform vec3 uSkyTop, uSkyMid, uSkyLow, uCloudLit, uCloudMid, uCloudDark, uMoonDir; uniform float uCloudAmt;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
void main(){
  vec3 d = normalize(vD); float y = d.y;
  vec3 b = texture(uNoise, d.xz/(abs(y) + .35)*.09).rgb;
  float yy = y + (b.r - .5)*.05;
  vec3 c = mix(uSkyLow, uSkyMid, smoothstep(-.02, .26, yy)); c = mix(c, uSkyTop, smoothstep(.18, .80, yy));
  float sd = dot(d, uSunDir);
  c = mix(c, uHazeSun, pow(max(sd*.5 + .5, 0.), 7.)*.75*smoothstep(.55, -.05, y)*(1. - uNight*.8));
  // sun disc
  float sun = smoothstep(.99935, .99955, sd)*(1. - uNight); c = mix(c, vec3(1.,.97,.86), sun);
  c += uSunCol*vec3(1.,.8,.5)*.35*pow(max(sd,0.), 220.)*(1. - uNight);
  // stars and moon
  if (uNight > .3 && y > 0. && uCloudAmt < 1.8) {                          // no stars through heavy rain clouds
    vec2 a = vec2(atan(d.z, d.x)*38., asin(y)*44.); vec2 i = floor(a), f = fract(a) - .5; float h = h2(i);
    vec2 o = vec2(h2(i + 7.), h2(i + 13.)) - .5; float r = length((f - o*.7)*vec2(cos(asin(y))*1.0 + .15, 1.));
    float tw = .7 + .3*sin(uTime*(1.5 + h*3.) + h*40.); float st = smoothstep(.055 + .05*h2(i + 3.), .02, r)*step(.70, h)*tw;
    c = mix(c, vec3(.95,.97,1.), st*smoothstep(.35,.9,uNight)*smoothstep(.02,.2,y));
    { float band = dot(d, normalize(vec3(.55,.30,.78))); float mw = exp(-band*band*22.); vec3 q = texture(uNoise, vec2(atan(d.z, d.x)*.8, y*1.7)).rgb; c += mix(vec3(.30,.34,.62), vec3(.72,.52,.66), q.g)*mw*smoothstep(.30,.75,q.r*.7 + q.b*.3)*.34*smoothstep(.4,.95,uNight)*smoothstep(.02,.3,y); vec2 b2 = vec2(atan(d.z, d.x)*150., asin(y)*150.); float hh = h2(floor(b2)); c += vec3(.9,.93,1.)*step(.985, hh)*smoothstep(.4,.1,length(fract(b2) - .5))*(.25 + mw)*.75*smoothstep(.5,.95,uNight)*smoothstep(.02,.2,y); }
    { float tt = uTime/9., i0 = floor(tt), f0 = fract(tt); float a0 = h2(vec2(i0, 3.))*6.28, e0 = .45 + .5*h2(vec2(i0, 9.)); vec3 s0 = vec3(cos(a0)*cos(e0), sin(e0), sin(a0)*cos(e0)), dr = normalize(cross(s0, vec3(0.,1.,0.)) + vec3(0.,-.45,0.)); float u = clamp(f0*9./.8, 0., 1.); vec3 hd = normalize(s0 + dr*u*.38); vec3 dl = d - hd; float al = -dot(dl, dr), ac = length(dl + dr*al); c += vec3(1.,.97,.88)*smoothstep(.0028, .0, ac)*smoothstep(.16, 0., al)*step(0., al)*sin(u*3.1416)*uNight*step(.35, h2(vec2(i0, 21.))); }
    if (uSeasB.w > .5) { float az = atan(d.z, d.x); float q = texture(uNoise, vec2(az*.55 + uTime*.004, uTime*.006)).r, q2 = texture(uNoise, vec2(az*2.6 - uTime*.010, .3 + uTime*.004)).g; float base = .22 + (q - .5)*.55; float cu = smoothstep(base - .02, base + .05, y)*exp(-(y - base)*mix(3.2, 7., q2)); c += mix(vec3(.10,.95,.62), vec3(.48,.36,1.), smoothstep(base, base + .42, y))*cu*(.35 + .9*q2*q2)*smoothstep(.45,.95,uNight)*.62; }
    float md = dot(d, uMoonDir); float m = smoothstep(.99885, .99900, md);
    float bite = smoothstep(.99885, .99900, dot(d, normalize(uMoonDir + vec3(.018,.016,-.01))));
    c += vec3(.35,.45,.7)*pow(max(md,0.), 160.)*.45*uNight; c = mix(c, vec3(1.,.97,.84), m*(1. - bite*.94)*uNight);
  }
  // painted clouds: R = lit amount, G = coverage, B = brush
  if (y > -.02) {
    float az = atan(d.z, d.x)/6.2831853 + .5; float a1 = fract(az), a2 = fract(az + .5) - .5; az = (fwidth(a1) < fwidth(a2) + .0005 ? a1 : a2) + uTime*.00022; float el = clamp(asin(y)/1.30, 0., 1.);
    vec4 k = texture(uCloud, vec2(az, el));
    float cov = smoothstep(.40, .60, k.g)*uCloudAmt;
    vec3 cc = mix(uCloudDark, uCloudMid, smoothstep(.22, .36, k.r)); cc = mix(cc, uCloudLit, smoothstep(.54, .66, k.r));
    cc = mix(cc, uHazeCol, smoothstep(.16, .0, y)*.45);
    c = mix(c, cc, cov*smoothstep(-.02, .03, y));
  }
  c += ringGlow(uCam + d*max(uSeas.z, 60.))*.0;
  o0 = vec4(c, 1.); o1 = vec4(0.);
}`;

// ---------------------------------------------------------------- final pass: ink lines, bloom, paper, grade
export const POST_VS = /* glsl */`in vec3 position; out vec2 vUv; void main(){ vUv = position.xy*.5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;
export const POST_FS = /* glsl */`
precision highp float; precision highp sampler2D;
in vec2 vUv; out vec4 o;
uniform sampler2D tCol, tGeo, tBloom, uNoise; uniform vec2 uRes; uniform float uLine, uInk, uNight, uBloom, uSat, uCon, uVig, uGrain, uFade; uniform vec3 uInkCol, uFadeCol, uShaft; uniform sampler2D tAO, tRay, tWide; uniform vec4 uProj; uniform mat3 uViewR; uniform float uAO, uDof, uFocus, uMagic;
vec3 dec(vec2 e){ vec3 n = vec3(e, 1. - abs(e.x) - abs(e.y)); float t = clamp(-n.z, 0., 1.); n.x += n.x >= 0. ? -t : t; n.y += n.y >= 0. ? -t : t; return normalize(n); }
float edge(vec2 uv, vec2 px, vec4 g){
  vec4 a = texture(tGeo, uv + vec2(px.x,0.)), b = texture(tGeo, uv - vec2(px.x,0.)), c = texture(tGeo, uv + vec2(0.,px.y)), d = texture(tGeo, uv - vec2(0.,px.y));
  float bl4 = step(abs(g.b - .565), .004) + step(abs(a.b - .565), .004) + step(abs(b.b - .565), .004) + step(abs(c.b - .565), .004) + step(abs(d.b - .565), .004); if (bl4 > .5) return 0.;   // blades of grass carry no ink
  float z = max(g.a, 1e-5);
  float leaf = step(.48, g.b)*step(g.b, .7);
  float zmx = max(max(max(a.a,b.a),max(c.a,d.a)), g.a);
  // 1/depth is straight across any flat surface, so its bend only shows at real edges
  float dz = max(abs(a.a + b.a - 2.*g.a), abs(c.a + d.a - 2.*g.a))/max(zmx, 1e-5);
  float eD = smoothstep(mix(.018,.22,leaf), mix(.05,.40,leaf), dz);
  vec3 n = dec(g.rg); float dn = 0.;
  if (leaf < .5 && g.a > 0.) {
    dn = max(max(1. - dot(n, dec(a.rg)), 1. - dot(n, dec(b.rg))), max(1. - dot(n, dec(c.rg)), 1. - dot(n, dec(d.rg))));
    float lf = max(max(step(.48,a.b)*step(a.b,.7), step(.48,b.b)*step(b.b,.7)), max(step(.48,c.b)*step(c.b,.7), step(.48,d.b)*step(d.b,.7)));
    dn *= 1. - lf;
  }
  float eN = smoothstep(.16, .42, dn)*.78;
  float di = max(max(abs(a.b-g.b), abs(b.b-g.b)), max(abs(c.b-g.b), abs(d.b-g.b)));
  float eI = smoothstep(.0012, .0030, di)*(1.-leaf)*.62;
  float far = 1./max(zmx, 1e-5); float ppl = step(.7015, g.b)*step(g.b, .7490)*smoothstep(4., 13., far); eN *= 1. - ppl*.85; eI *= 1. - ppl*.35;
  float e = max(eD, max(eN, eI));
  float tf = max(max(step(.48,a.b)*step(a.b,.525), step(.48,b.b)*step(b.b,.525)), max(max(step(.48,c.b)*step(c.b,.525), step(.48,d.b)*step(d.b,.525)), step(.48,g.b)*step(g.b,.525)));   // grass tufts: lines only up close
  return e*(1. - smoothstep(35., 260., far)*.80)*(1. - tf*smoothstep(7., 34., far)*.92);
}
vec3 vpos(vec2 uv, float iz){ return vec3((uv*2. - 1. + uProj.zw)*uProj.xy, -1.)/max(iz, 1e-5); }
// what stands on the bank is mirrored in the water: follow the reflected ray over the picture
vec3 mirror(vec3 c, vec4 g, vec2 uv){
  vec3 P = vpos(uv, g.a), n = dec(g.rg); n = normalize(mix(vec3(0.,1.,0.), n, .55)); vec3 N = normalize(uViewR*n), V = normalize(P), R = reflect(V, N); float st = max(-P.z*.045, .35), hit = 0.; vec3 q = P; vec2 h = uv;
  for (int i = 0; i < 20; i++) { q += R*st; st *= 1.17; if (q.z > -.1) break; vec2 s = ((q.xy/-q.z)/uProj.xy - uProj.zw)*.5 + .5; if (s.x < 0. || s.x > 1. || s.y < 0. || s.y > 1.) break; vec4 k = texture(tGeo, s); if (k.a < 1e-5) continue; float z = 1./k.a, d = -q.z - z; if (d > 0. && d < max(st*1.9, 1.2) && abs(k.b - .6) > .004) { h = s; hit = 1. - smoothstep(12., 20., float(i))*.5; break; } }
  if (hit < .01) return c; vec2 e = abs(h*2. - 1.); hit *= (1. - smoothstep(.82, 1., e.x))*(1. - smoothstep(.86, 1., e.y)); float fr = .30 + .55*pow(1. - max(dot(-V, N), 0.), 2.); return mix(c, texture(tCol, h).rgb*vec3(.86,.93,.98), hit*fr);
}
void main(){
  vec2 px = uLine/uRes; vec4 g = texture(tGeo, vUv); vec3 c = texture(tCol, vUv).rgb;
  if (abs(g.b - .6) < .004 && g.a > 1e-5) c = mirror(c, g, vUv);
  if (g.a > 1e-5 && uAO > 0. && g.b < .75) { float ao = texture(tAO, vUv).r; ao = mix(1., ao, uAO*(1. - smoothstep(60., 220., 1./g.a))); c *= mix(vec3(.46,.44,.62), vec3(1.), ao); }
  float w = texture(uNoise, vUv*uRes/900.).r;
  float e = edge(vUv, px*(.80 + .5*w), g)*(.74 + .42*w);
  vec3 ink = c*mix(vec3(.30,.27,.34), vec3(.42,.42,.55), uNight) + uInkCol*.05;
  c = mix(c, ink, clamp(e, 0., 1.)*uInk);
  if (uDof > .001) { float z = g.a > 1e-5 ? 1./g.a : 900.; float bl = clamp(abs(z - uFocus)/max(uFocus, 1.)*1.4 - .25, 0., 1.)*uDof; if (bl > .02) { vec3 a = c; float w0 = 1.; for (int i = 0; i < 14; i++) { float r = sqrt(float(i) + .6)/3.8, t = float(i)*2.4; vec2 o = vec2(cos(t), sin(t))*r*bl*11./uRes*uRes.y/1080.; vec4 k = texture(tGeo, vUv + o); float zz = k.a > 1e-5 ? 1./k.a : 900.; float ww = zz > uFocus*1.25 || z < uFocus ? 1. : .12; a += texture(tCol, vUv + o).rgb*ww; w0 += ww; } c = mix(c, a/w0, smoothstep(.02, .3, bl)); } }
  c += texture(tBloom, vUv).rgb*uBloom + texture(tWide, vUv).rgb*uBloom*(.35 + uMagic*.5);
  c += texture(tRay, vUv).r*uShaft;
  // watercolour paper
  float p1 = texture(uNoise, vUv*uRes/256.).a, p2 = texture(uNoise, vUv*uRes/97. + .37).a;
  c *= 1. + ((p1 - .5)*.07 + (p2 - .5)*.045)*uGrain;
  float l = dot(c, vec3(.30,.55,.15)); c = mix(vec3(l), c, uSat); c = mix(vec3(.5), c, uCon);
  // warm lights, violet shadows
  { float y = dot(c, vec3(.3,.55,.15)); c += mix(vec3(.012,.0,.040), vec3(.030,.014,-.028), smoothstep(.15,.85,y))*(1. - uNight*.6); vec3 k = clamp(c, 0., 1.); c += (k*k*(3. - 2.*k) - k)*.16; }                 // only inside 0..1: beyond it the curve falls, and bright orange turned green
  vec2 q = vUv - .5; c *= 1. - dot(q,q)*uVig;
  c = mix(c, uFadeCol, uFade);
  o = vec4(clamp(c, 0., 1.), 1.);
}`;
export const BRIGHT_FS = /* glsl */`
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tCol, tGeo;
void main(){ vec4 g = texture(tGeo, vUv); vec3 c = texture(tCol, vUv).rgb; float k = smoothstep(.74, 1., g.b); float s = step(g.a, 1e-6)*smoothstep(.93, 1., min(c.r, c.g))*.25; o = vec4(c*(k + s), 1.); }`;
export const BLUR_FS = /* glsl */`
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tSrc; uniform vec2 uDir;
void main(){ vec3 c = texture(tSrc, vUv).rgb*.227; c += (texture(tSrc, vUv + uDir*1.385).rgb + texture(tSrc, vUv - uDir*1.385).rgb)*.316; c += (texture(tSrc, vUv + uDir*3.231).rgb + texture(tSrc, vUv - uDir*3.231).rgb)*.0703; o = vec4(c, 1.); }`;

// ---------------------------------------------------------------- transparent cards: headlight pools, smoke, petals, fireworks
export const FX_VS = /* glsl */`
in vec3 position; in vec2 uv; in vec4 iPos; in vec4 iCol; in vec4 iPar; // pos+size, colour+alpha, (shape, rot, flat, stretch)
uniform mat4 projectionMatrix, viewMatrix; out vec2 vUv; out vec4 vC; out float vS; out vec3 vW;
void main(){
  vUv = uv; vC = iCol; vS = iPar.x; vec2 k = position.xy; float ca = cos(iPar.y), sa = sin(iPar.y); k = vec2(k.x*ca - k.y*sa, k.x*sa + k.y*ca); k *= iPos.w;
  vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  if (iPar.z > .5) { r = vec3(1.,0.,0.); u = vec3(0.,0.,1.); }
  vec3 p = iPos.xyz + r*k.x + u*k.y*iPar.w; vW = p; if (iPar.w > 3.) vC.a *= smoothstep(1.5, 7., -(viewMatrix*vec4(iPos.xyz, 1.)).z); // tall light beams fade before the camera walks into them
  gl_Position = projectionMatrix*viewMatrix*vec4(p,1.);
}`;
export const FX_FS = /* glsl */`
in vec2 vUv; in vec4 vC; in float vS; in vec3 vW; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){
  vec2 p = vUv*2. - 1.; float r = length(p), a; vec3 c = vC.rgb; int s = int(vS + .5);
  if (s == 0) a = smoothstep(1., .0, r);
  else if (s == 1) { float n = texture(uNoise, vUv*.35 + vW.xz*.02).r; a = smoothstep(.95, .82, r + (n - .5)*.7); c *= mix(.86, 1.08, smoothstep(-.3,.5,p.y + p.x*.4)); }  // cartoon puff
  else if (s == 2) { a = smoothstep(1., .9, length(p*vec2(1.,1.7) + vec2(0., p.x*p.x*.5))); }        // petal
  else if (s == 3) { float d = max(abs(p.x), abs(p.y)); a = smoothstep(1.,.6,r)*.5 + smoothstep(.35,.1,r); }   // spark
  else { a = smoothstep(1.,.93,r)*smoothstep(.72,.80,r); }                                   // ring
  a *= vC.a; if (a < .004) discard; o0 = vec4(c*a, a*(s == 0 || s == 3 ? 0. : 1.)); o1 = vec4(0.);
}`;

// ---------------------------------------------------------------- soft contact shadows, from the depth and direction picture
export const AO_FS = /* glsl */`
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tGeo; uniform vec4 uProj; uniform mat3 uViewR; uniform vec2 uRes;
vec3 dec(vec2 e){ vec3 n = vec3(e, 1. - abs(e.x) - abs(e.y)); float t = clamp(-n.z, 0., 1.); n.x += n.x >= 0. ? -t : t; n.y += n.y >= 0. ? -t : t; return normalize(n); }
void main(){
  vec4 g = texture(tGeo, vUv); if (g.a < 1e-5) { o = vec4(1.); return; } bool leaf = g.b > .48 && g.b < .7;
  vec3 P = vec3((vUv*2. - 1. + uProj.zw)*uProj.xy, -1.)/g.a, N = normalize(uViewR*dec(g.rg)); if (leaf) N = vec3(0.,0.,1.); float z = -P.z, R = mix(.55, 2.2, smoothstep(5., 60., z)), rad = min(R/z/uProj.y*.5, .16);
  vec2 q = floor(gl_FragCoord.xy); float rot = mod(q.x*3. + q.y*5., 16.)/16.*6.2832, s = 0.; float asp = uProj.y/uProj.x;
  for (int i = 0; i < 9; i++) { float f = (float(i) + .5)/9., a = rot + float(i)*2.3999; vec2 u = vUv + vec2(cos(a)*asp, sin(a))*rad*sqrt(f); vec4 k = texture(tGeo, u); if (k.a < 1e-5) continue; vec3 Q = vec3((u*2. - 1. + uProj.zw)*uProj.xy, -1.)/k.a, d = Q - P; float l = length(d); s += max(0., dot(d/max(l,.001), N) - .10)*smoothstep(R*1.6, R*.25, l); }
  o = vec4(clamp(1. - s/9.*(leaf ? 1.1 : 2.3), 0., 1.));
}`;
export const AOB_FS = /* glsl */`
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tSrc, tGeo; uniform vec2 uPx;
void main(){ float z = texture(tGeo, vUv).a, s = 0., w = 0.; for (int y = -1; y <= 2; y++) for (int x = -1; x <= 2; x++) { vec2 u = vUv + (vec2(x, y) - .5)*uPx; float k = texture(tGeo, u).a, q = exp(-abs(k - z)/max(z, 1e-5)*14.); s += texture(tSrc, u).r*q; w += q; } o = vec4(w > .001 ? s/w : 1.); }`;
// ---------------------------------------------------------------- sun shafts: bright sky smeared away from the sun
export const RAYM_FS = /* glsl */`
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tGeo; uniform vec3 uSunP; uniform float uAsp;
void main(){ float sky = step(texture(tGeo, vUv).a, 1e-5); vec2 d = (vUv - uSunP.xy)*vec2(uAsp, 1.); o = vec4(sky*exp(-dot(d, d)*5.5)*uSunP.z); }`;
export const RAY_FS = /* glsl */`
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tSrc; uniform vec3 uSunP; uniform float uLen;
void main(){ vec2 d = (uSunP.xy - vUv)*uLen/8.; float s = 0., w = 1., t = 0.; vec2 u = vUv; for (int i = 0; i < 8; i++) { s += texture(tSrc, u).r*w; t += w; w *= .93; u += d; } o = vec4(s/t); }`;
// ---------------------------------------------------------------- the town from straight above: r = height, g = is it meadow
export const TOP_VS = /* glsl */`
in vec3 position; in vec3 normal; in vec4 color; in vec4 aInfo; uniform mat4 projectionMatrix, viewMatrix; out float vH; out float vG;
void main(){ vH = position.y; int l = int(aInfo.x + .5); vG = l == L_grass ? 1. : 0.; if (int(aInfo.w + .5) == 17) vG = 1. - max(smoothstep(.22, .5, max(color.r, color.g)), smoothstep(.88, .72, normal.y)); gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); }`;
export const TOP_FS = /* glsl */`
in float vH; in float vG; layout(location=0) out vec4 o0; void main(){ o0 = vec4(vH, vG, 0., 1.); }`;
export const CROWN_FS = /* glsl */`
in vec2 vUv; flat in vec4 vI; uniform sampler2DArray uTex; layout(location=0) out vec4 o0; void main(){ if (vI.w > .5 || vI.z > 3.5 || texture(uTex, vec3(vUv, floor(vI.x + .5))).a < .4) discard; o0 = vec4(1.); }`;
// ---------------------------------------------------------------- real grass around you: tufts of four blades, each finding its own ground
export const GRASS_VS = /* glsl */`
in vec3 position; in vec4 iOff;                                                 // position: side, height 0..1, blade; iOff: x, z in the tile, two dice
uniform mat4 projectionMatrix, viewMatrix, modelMatrix; uniform vec4 uMeP; uniform float uGrassR;
out vec3 vW; out vec4 vG; out vec2 vK; out float vZ; flat out vec4 vS;
void main(){
  vec3 o = vec3(modelMatrix[3][0] + iOff.x, 0., modelMatrix[3][2] + iOff.y); vec2 tq = (o.xz - uTopRect.xy)/uTopRect.zw; vec4 t = texture(uTop, tq);
  float d = distance(o.xz, uCam.xz), big = texture(uNoise, o.xz*.013).g, sm = texture(uNoise, o.xz*.06 + .5).r, wild = smoothstep(.35, .75, big*.6 + sm*.4);
  vS = seas(vec3(o.x, t.r, o.z)); vec2 pq = vec2(.62, .38)/uTopRect.zw, pr = vec2(-.38, .62)/uTopRect.zw; float edge = max(max(abs(texture(uTop, tq + pq).r - t.r), abs(texture(uTop, tq - pq).r - t.r)), max(abs(texture(uTop, tq + pr).r - t.r), abs(texture(uTop, tq - pr).r - t.r))); float f = step(edge, 1.1)*smoothstep(.72, .97, t.g)*(1. - smoothstep(uGrassR*.62, uGrassR, d + iOff.w*6.));
  float h = mix(.10, .40, wild)*(.65 + .7*iOff.z)*f*(1. - .55*vS.w)*(1. + .35*vS.z); if (h < .025) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float bl = position.z, a = iOff.w*6.2832 + bl*1.7, y = position.y; vec2 dir = vec2(cos(a), sin(a)); float fl = step(.945, fract(iOff.z*7.31))*step(bl, .5)*step(.25, wild)*(1. - vS.w);
  h *= 1. + fl*.55*(1. + vS.z); float wd = (.011 + .0055*bl)*(1. + d*.055)*(fl > .5 ? .7 : 1.);
  vec3 p = vec3(o.x + dir.x*.055*(bl - 1.), t.r - .02, o.z + dir.y*.055*(bl - 1.));
  float gu = texture(uNoise, o.xz*.018 - uTime*vec2(.035, .018)).r; float w = ((gu - .42)*1.5 + sin(uTime*2.1 + o.x*1.3 + o.z*.9 + bl)*.10)*uWind;
  vec2 lean = dir*(.22 + .25*fract(iOff.z*13.)) + vec2(.9, .45)*w; vec3 me = p - uMeP.xyz; float md = length(me.xz); lean += (md > .001 ? me.xz/md : vec2(0.))*1.6*(1. - smoothstep(.1, uMeP.w, md))*step(abs(me.y), 1.2);
  p.xz += lean*h*y*y; p.y += h*y*(1. - .35*min(1., dot(lean, lean))*y);
  vec3 f3 = normalize(vec3(uCam.x - p.x, 0., uCam.z - p.z)); vec3 sd = normalize(mix(vec3(dir.y, 0., -dir.x), vec3(f3.z, 0., -f3.x), .65)); float side = position.x; if (fl > .5) { side = y > .45 ? position.x*mix(2.6, 1., step(.95, y)) : position.x*.5; if (y > .95) p.y += .012; } p += sd*side*wd;
  vK = vec2(y, fl); vG = vec4(meadow(o.xz, vS), shadowAt(vec3(o.x, t.r + .25, o.z), vec3(0.))); vG.rgb *= .92 + .22*fract(iOff.w*17. + bl*.3); vW = p; vec4 v = viewMatrix*vec4(p, 1.); vZ = -v.z; gl_Position = projectionMatrix*v;
}`;
export const GRASS_FS = /* glsl */`
in vec3 vW; in vec4 vG; in vec2 vK; in float vZ; flat in vec4 vS; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){
  vec3 a = vG.rgb*mix(.74, 1.36, vK.x); a = mix(a, a*vec3(1.12,1.08,.78), vK.x*(1. - vS.w)); if (vK.y > .5 && vK.x > .42) { float k = fract(vW.x*.13 + vW.z*.17); a = vS.x*mix(vec3(1.,.72,.84), vec3(1.,.97,.99), step(.5, k)) + vS.y*(k < .5 ? vec3(1.,.98,.95) : k < .8 ? vec3(1.,.86,.28) : vec3(.72,.62,.96)) + vS.z*(k < .6 ? vec3(.90,.22,.18) : vec3(.97,.80,.92)); }
  vec3 c = a*mix(uShadeCol*1.02, uSunCol, vG.a*(.72 + .28*vK.x)); c += a*lampAt(vW, vec3(0.,1.,0.))*.7; c = haze(c, vW); o0 = vec4(c, 1.); o1 = vec4(0., 0., .565, 1./max(vZ, .01));
}`;
// ---------------------------------------------------------------- the air: petals, leaves, snow, seeds in the sun, fireflies at night
export const AIR_VS = /* glsl */`
in vec3 position; in vec4 iRnd; uniform mat4 projectionMatrix, viewMatrix; uniform float uAir, uGust; out vec2 vUv; out vec4 vC; flat out float vKd;
void main(){
  vec3 B = vec3(46., 24., 46.); vec4 r = iRnd; float t = uTime; vec3 p = vec3(r.x, r.y, r.z)*B;
  vec4 S = seas(uCam); float pick = r.w; int kd = pick < S.x ? 0 : pick < S.x + S.z ? 1 : pick < S.x + S.z + S.w ? 2 : 3; if (kd == 3 && uNight > .5) kd = 4;
  float fall = kd == 0 ? .75 : kd == 1 ? 1.0 : kd == 2 ? 1.15 : kd == 3 ? .10 : .0; fall *= .7 + .6*fract(r.w*31.);
  p.y -= t*fall; p.x += t*(kd == 2 ? .5 : kd > 2 ? .15 : .95)*uGust; p.z += t*.35*uGust; if (kd < 2) p.xz += vec2(sin(t*1.3 + r.x*40.), cos(t*1.1 + r.z*40.))*.7; else if (kd == 4) p += vec3(sin(t*.5 + r.x*50.), .35*sin(t*.8 + r.y*50.), cos(t*.45 + r.z*50.))*1.6; else p.xz += vec2(sin(t*.7 + r.x*30.), cos(t*.6 + r.z*30.))*.4;
  p = uCam + mod(p - uCam, B) - B*.5; if (kd == 4) { vec2 q = (p.xz - uTopRect.xy)/uTopRect.zw; p.y = texture(uTop, q).r + .4 + 1.9*fract(r.y*7.) + .3*sin(t*.8 + r.y*50.); if (texture(uTop, q).g < .5) p.y = -50.; }
  vec2 q = (p.xz - uTopRect.xy)/uTopRect.zw; float top = all(greaterThan(q, vec2(0.))) && all(lessThan(q, vec2(1.))) ? texture(uTop, q).r : -9.; float amt = kd == 0 ? .75 : kd == 1 ? .42 : kd == 2 ? 1. : kd == 3 ? .16 : .13;
  if (p.y < top + .02 || fract(r.w*97.3) > amt*uAir) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float sz = kd == 0 ? .040 : kd == 1 ? .070 : kd == 2 ? .022 + .02*fract(r.w*53.) : kd == 3 ? .020 : .075; float a = t*(1.2 + 2.*r.x) + r.y*30.; vec2 k = position.xy*2.; if (kd < 2) { k.y *= .25 + .75*abs(sin(a*1.3)); } float ca = cos(a*.7), sa = sin(a*.7); if (kd < 2) k = vec2(k.x*ca - k.y*sa, k.x*sa + k.y*ca);
  vec3 rx = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vec3 w = p + (rx*k.x + u*k.y)*sz; float ds = distance(p, uCam);
  float tn = fract(r.w*11.); vec3 col = kd == 0 ? mix(vec3(1.,.70,.82), vec3(1.,.90,.94), tn) : kd == 1 ? (tn < .35 ? vec3(.88,.26,.15) : tn < .7 ? vec3(.96,.56,.17) : vec3(.95,.78,.25)) : kd == 4 ? vec3(.80,1.,.42) : vec3(1.); vec3 li = kd == 4 ? vec3(1.6) : mix(uShadeCol, uSunCol, .72);
  float al = smoothstep(.3, 1.2, ds)*(1. - smoothstep(17., 23., ds))*(kd == 3 ? .7 : 1.); if (kd == 4) al *= pow(.5 + .5*sin(t*1.1 + r.x*60.), 3.); vC = vec4(col*li, al); vKd = float(kd); vUv = position.xy + .5; gl_Position = projectionMatrix*viewMatrix*vec4(w, 1.);
}`;
export const AIR_FS = /* glsl */`
in vec2 vUv; in vec4 vC; flat in float vKd; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){ vec2 p = vUv*2. - 1.; float r = length(p), a = vKd < .5 ? 1. - smoothstep(.8, 1., length(p*vec2(1.,1.35) + vec2(0., .25*p.x*p.x))) : vKd < 1.5 ? 1. - smoothstep(.75, .95, length(p*vec2(1.,1.5)) + .12*abs(sin(atan(p.y, p.x)*2.5))) : vKd < 3.5 ? 1. - smoothstep(.35, 1., r) : exp(-r*r*5.) + (1. - smoothstep(.10, .22, r)); a *= vC.a; if (a < .01) discard; o0 = vec4(vC.rgb*a, vKd > 3.5 ? 0. : a); o1 = vec4(0.); }`;
