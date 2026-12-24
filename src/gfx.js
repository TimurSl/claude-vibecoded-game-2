// Графика: атласы, пакетный рендер спрайтов, шейдер рисованной земли, живое состояние листа.
import * as T from '../vendor/three.js';
import { W, H, MEADOW, WATER, MOUNT, FOREST, VIEW, hash2, clamp, vnoise } from './shared/const.js';

export const TEX = { nature: 0, places: 1, heroes: 2, beasts: 3, shadow: 4, glow: 5 };
export let META = null; const tex = {}; export const SPR = {};

function loadTex(url, { pm = false, repeat = false, mip = true } = {}) {
  return new Promise((ok, no) => new T.TextureLoader().load(url, t => {
    t.flipY = false; t.premultiplyAlpha = pm; t.colorSpace = T.NoColorSpace; t.generateMipmaps = mip; t.minFilter = mip ? T.LinearMipmapLinearFilter : T.LinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = 4;
    if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; ok(t);
  }, undefined, () => no(new Error('Не загрузилось: ' + url))));
}
export async function loadGfx(tick = () => { }) {
  const step = p => p.then(v => { tick(); return v; });
  META = await step(fetch('assets/img/sprites.json').then(r => r.json()));
  const names = ['nature', 'places', 'heroes', 'beasts'];
  const [a, b, c, d, g1, g2, par] = await Promise.all([...names.map(n => step(loadTex(`assets/img/${n}.webp`, { pm: true }))), step(loadTex('assets/img/ground.webp', { repeat: true })), step(loadTex('assets/img/ground2.webp', { repeat: true })), step(loadTex('assets/img/parchment.webp'))]);
  Object.assign(tex, { nature: a, places: b, heroes: c, beasts: d, g1, g2, par });
  for (const [n, [at, x, y, w, h, ax, ay, u]] of Object.entries(META.s)) { const [AW, AH] = META.a[at]; SPR[n] = { t: TEX[at], u0: x / AW, v0: y / AH, u1: (x + w) / AW, v1: (y + h) / AH, l: -ax * u, top: ay * u, w: w * u, h: h * u }; }
}
export const textures = tex;

// общие юниформы: одна земля, одно время, одна Клякса на всех
export function makeUniforms() {
  return {
    uTime: { value: 0 }, uBlot: { value: 0 }, uDusk: { value: 0 }, uVeil: { value: 1 }, uView: { value: VIEW }, uEye: { value: new T.Vector3(W / 2, 0, H / 2) }, uUp: { value: new T.Vector3(0, 1, 0) }, uMap: { value: 0 }, uFlip: { value: new T.Vector2() }, uLamp: { value: new T.Vector4(0, 0, 1, 0) },
    uFires: { value: Array.from({ length: 8 }, () => new T.Vector4(-999, -999, 0, 0)) },
    tNature: { value: tex.nature }, tPlaces: { value: tex.places }, tHeroes: { value: tex.heroes }, tBeasts: { value: tex.beasts }, tG1: { value: tex.g1 }, tG2: { value: tex.g2 }, tPar: { value: tex.par }, tGrid: { value: null }, tAux: { value: null },
  };
}

const COMMON = /* glsl */`
precision highp float;
uniform float uTime, uBlot, uDusk, uVeil, uView, uMap; uniform vec3 uEye; uniform vec4 uLamp; uniform vec4 uFires[8];
uniform sampler2D tG1, tG2, tGrid, tAux;
const vec3 PAPER = vec3(.957,.905,.785), INK = vec3(.17,.12,.10);
float veilAt(vec2 p, float far) {               // 0 — видно, 1 — чистый лист
  if (uVeil < .5) return 0.;
  float n = texture(tG2, p * .011).r * 9. - 4.; float d = length((p - uEye.xz) * vec2(.92, 1.08)); float v = smoothstep(uView * .74, uView * 1.22, d / far + n);
  for (int i = 0; i < 8; i++) if (uFires[i].z > 0.) v = min(v, smoothstep(9., 17., length(p - uFires[i].xy) + n * .6));
  return v;
}
// ночь на листе: темно всюду, кроме круга света (xy — центр, z — радиус, w — сила темноты)
vec3 lampLight(vec3 c, vec2 p) { float d = length(p - uLamp.xy), k = uLamp.w * smoothstep(uLamp.z * .62, uLamp.z, d); vec3 n = vec3(dot(c, vec3(.3, .55, .15))) * vec3(.20, .22, .46) + vec3(.012, .012, .04); return mix(c * mix(vec3(1.), vec3(1.12, 1.02, .80), step(.5, uLamp.z - 1.) * uLamp.w * .8), n, k); }
vec3 fireLight(vec2 p) { float s = 0.; for (int i = 0; i < 8; i++) { float d = length(p - uFires[i].xy); s += uFires[i].z * exp(-d * d * .010) * (.92 + .08 * sin(uTime * 9. + float(i) * 2.)); } return vec3(1., .56, .22) * min(s, 1.4); }
vec3 mood(vec3 c, vec2 p) {                      // день, вечер, чернильные сумерки
  vec3 day = vec3(1.05, 1.02, .97), eve = vec3(1.07, .87, .72), nig = vec3(.58, .57, .80);
  vec3 k = uDusk < .5 ? mix(day, eve, uDusk * 2.) : mix(eve, nig, uDusk * 2. - 1.);
  return c * (k + fireLight(p) * (.25 + uDusk * .75));
}
float blotAt(vec2 p) {                            // >0 внутри Кляксы
  float f = texture(tAux, p / vec2(${W}., ${H}.)).r; vec2 o = max(vec2(0.), max(-p, p - vec2(${W}., ${H}.))); f -= length(o) * .03;
  float n = texture(tG2, p * .019 + vec2(uTime * .0021, 0.)).r - .45 + (texture(tG1, p * .06 - vec2(0., uTime * .004)).r - .5) * .5; return (uBlot - f) + n * .075 * smoothstep(-.02, .06, uBlot);
}
`;

// --- спрайты -----------------------------------------------------------
const SV = COMMON + /* glsl */`
uniform mat4 projectionMatrix, viewMatrix; uniform vec3 uUp;
in vec2 position; in vec4 aP, aR, aS, aM, aC; out vec2 vUv, vL; out vec4 vC; out vec3 vW; flat out vec4 vM; out float vV;
void main() {
  vec2 c = position; vec2 l = vec2(aS.x + c.x * aS.z, aS.y - c.y * aS.w); vL = c * 2. - 1.;
  float cs = cos(aP.w), sn = sin(aP.w); vec3 w;
  if (abs(aM.y - 1.) < .5) { l = mat2(cs, sn, -sn, cs) * l; w = aP.xyz + vec3(l.x, 0., -l.y); }
  else { float k = clamp(l.y / max(1., aS.y), 0., 1.); l.x += sin(uTime * 1.35 + aP.x * .31 + aP.z * .17) * aC.a * k * k; l = mat2(cs, sn, -sn, cs) * l; w = aP.xyz + vec3(l.x, 0., 0.) + uUp * l.y; }
  vUv = mix(aR.xy, aR.zw, c); vC = aC; vM = aM; vW = aP.xyz; vV = veilAt(aP.xz, aM.y > 1.5 ? 2.3 : 1.);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}`;
const SF = COMMON + /* glsl */`
uniform sampler2D tNature, tPlaces, tHeroes, tBeasts; in vec2 vUv, vL; in vec4 vC; in vec3 vW; flat in vec4 vM; in float vV; out vec4 o;
void main() {
  if (vM.x > 4.5) { float d = length(vL); float g = pow(max(0., 1. - d), 2.2) * vM.z * (1. - vV); o = vec4(vC.rgb * g, 0.); return; }
  if (vM.x > 3.5) { float n = texture(tG2, vW.xz * .05 + vL * .06).r; float a = (1. - smoothstep(.35, 1., length(vL) + (n - .5) * .5)) * vM.z * (1. - vV); o = vec4(vec3(.13, .10, .16) * a, a); return; }
  float st = floor(uTime * 7. + vW.x); vec2 b = (texture(tG1, vUv * 5. + st * vec2(.37, .61)).rg - .5) * .0009 * (1. - uMap); vec2 u = vUv + b; vec4 c;
  if (vM.x < .5) c = texture(tNature, u); else if (vM.x < 1.5) c = texture(tPlaces, u); else if (vM.x < 2.5) c = texture(tHeroes, u); else c = texture(tBeasts, u);
  if (c.a < .01) discard;
  vec3 k = c.rgb / c.a;
  if (uMap > .5) { float l = dot(k, vec3(.3, .55, .15)); k = mix(k, vec3(l) * vec3(1.02, .93, .78) + .03, .28); k = lampLight(k * vC.rgb, vW.xz); }
  else { float g = texture(tG1, gl_FragCoord.xy / 700.).b; k = mood(k * vC.rgb, vW.xz) * (.965 + .07 * g); k = mix(k, vec3(1., .97, .9), vM.w); k = mix(k, PAPER * mix(1., .72, uDusk), vV * .85); }
  float a = c.a * vM.z * (1. - vV * vV); o = vec4(k * a, a);
}`;

export class Sprites {
  constructor(uni, max = 5200) {
    this.max = max; this.n = 0; const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2)); g.setIndex([0, 2, 1, 0, 3, 2]);
    this.A = {}; for (const k of ['aP', 'aR', 'aS', 'aM', 'aC']) { const a = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute(k, a); this.A[k] = a; }
    this.mat = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: SV, fragmentShader: SF, uniforms: uni, transparent: true, depthWrite: false, depthTest: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, side: T.DoubleSide });
    this.mesh = new T.Mesh(g, this.mat); this.mesh.frustumCulled = false; g.boundingSphere = new T.Sphere(new T.Vector3(), 1e4); this.geo = g; this.q = []; this.pool = [];
  }
  begin() { this.pool.push(...this.q); this.q.length = 0; }
  /** Поставить спрайт. o: {s — масштаб, sx — разворот, rot, a, sway, flat, far, y, r,g,b, flash, key — порядок} */
  add(name, x, z, o) {
    const p = typeof name === 'string' ? SPR[name] : name; if (!p) return; const e = this.pool.pop() || {}; const s = o?.s ?? 1;
    e.p = p; e.x = x; e.z = z; e.y = o?.y ?? 0; e.s = s; e.sy = o?.sy ?? s; e.sx = (o?.sx ?? 1) * s; e.rot = o?.rot ?? 0; e.a = o?.a ?? 1; e.sway = o?.sway ?? 0; e.m = o?.flat ? 1 : o?.far ? 2 : 0; e.r = o?.r ?? 1; e.g = o?.g ?? 1; e.b = o?.b ?? 1; e.fl = o?.flash ?? 0; e.key = o?.flat ? -1e4 + (o?.key ?? 0) : z + (o?.key ?? 0); this.q.push(e);
  }
  end() {
    const q = this.q; q.sort((a, b) => a.key - b.key); const n = Math.min(q.length, this.max), P = this.A.aP.array, R = this.A.aR.array, S = this.A.aS.array, M = this.A.aM.array, C = this.A.aC.array;
    for (let i = 0; i < n; i++) { const e = q[i], p = e.p, k = i * 4; P[k] = e.x; P[k + 1] = e.y; P[k + 2] = e.z; P[k + 3] = e.rot; R[k] = p.u0; R[k + 1] = p.v0; R[k + 2] = p.u1; R[k + 3] = p.v1; S[k] = p.l * e.sx; S[k + 1] = p.top * e.sy; S[k + 2] = p.w * e.sx; S[k + 3] = p.h * e.sy; M[k] = p.t; M[k + 1] = e.m; M[k + 2] = e.a; M[k + 3] = e.fl; C[k] = e.r; C[k + 1] = e.g; C[k + 2] = e.b; C[k + 3] = e.sway; }
    this.geo.instanceCount = n; for (const a of Object.values(this.A)) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
  }
}
SPR.shadow = { t: TEX.shadow, u0: 0, v0: 0, u1: 1, v1: 1, l: -1, top: 1, w: 2, h: 2 }; SPR.glow = { t: TEX.glow, u0: 0, v0: 0, u1: 1, v1: 1, l: -1, top: 1, w: 2, h: 2 };

// --- земля путников -------------------------------------------------------
const GV = COMMON + /* glsl */`
uniform mat4 projectionMatrix, viewMatrix; in vec3 position; out vec3 vP, vN;
float hgt(vec2 p) { vec4 g = texture(tGrid, clamp(p / vec2(${W}., ${H}.), .002, .998)); return g.g * 4.6 - g.r * .75 + sin(p.x * .11 + 1.3) * cos(p.y * .13) * .45 * (1. - g.r); }
void main() { vec2 p = position.xz; float h = hgt(p), e = 1.1; vN = normalize(vec3(hgt(p - vec2(e, 0.)) - hgt(p + vec2(e, 0.)), 2. * e, hgt(p - vec2(0., e)) - hgt(p + vec2(0., e)))); vP = vec3(p.x, h, p.y); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`;
const GF = COMMON + /* glsl */`
in vec3 vP, vN; out vec4 o;
float line(float v, float c, float w) { return 1. - smoothstep(0., max(w, fwidth(v) * 1.5), abs(v - c)); }
void main() {
  vec2 p = vP.xz; vec3 a = texture(tG1, p / 46.).rgb, b = texture(tG2, p / 61.).rgb, f = texture(tG1, p / 15.).rgb; float grain = texture(tG1, p / 9.).b;
  vec2 wp = p + (vec2(b.g, a.r) - .5) * 3.4 + (vec2(f.r, texture(tG1, p.yx / 15.).r) - .5) * 1.3; vec4 g = texture(tGrid, clamp(wp / vec2(${W}., ${H}.), .001, .999));
  // луг: три слоя акварели с кромками
  vec3 c = mix(vec3(.80, .77, .50), vec3(.66, .71, .40), smoothstep(.3, .62, a.r)); c = mix(c, vec3(.87, .78, .52), smoothstep(.55, .8, b.g) * .7); c *= 1. - (b.r - .42) * .34; c = mix(c, c * vec3(.78, .86, .7), smoothstep(.6, .9, f.r) * .35);
  float tick = texture(tG1, p / 21.).g; 
  // лесная подстилка
  float fo = smoothstep(.22, .62, g.b); c = mix(c, vec3(.42, .50, .29) * (1.08 - b.r * .3), fo * .82);
  // камень
  float mo = smoothstep(.18, .6, g.g); c = mix(c, mix(vec3(.70, .62, .52), vec3(.52, .47, .46), a.r) * (1.1 - b.r * .35), mo * .9);
  float hat = (1. - smoothstep(.2, .55, abs(fract((p.x * .8 + p.y * .55) * .9 + a.r * 2.) - .5) * 2.)) * smoothstep(.35, .9, 1. - vN.y + (g.g - .3) * .3); c = mix(c, INK, hat * mo * .32);
  c = mix(c, INK * 1.5, tick * .55 * (1. - mo * .6));
  // дорога
  float rd = smoothstep(.30, .42, g.a); vec3 rc = mix(vec3(.93, .82, .60), vec3(.80, .66, .46), smoothstep(.3, .7, f.r)) * (1.1 - b.r * .34); rc = mix(rc, rc * vec3(.82, .76, .70), (1. - smoothstep(.40, .62, g.a)) * .8); rc = mix(rc, INK * 1.6, smoothstep(.55, .8, texture(tG1, p / 7. + .3).g) * .6); c = mix(c, rc, rd * (1. - smoothstep(.4, .5, g.r))); c = mix(c, INK * 1.3, line(g.a, .34, .05) * .55 * (1. - smoothstep(.4, .5, g.r)));
  float sh = clamp(dot(normalize(vN), normalize(vec3(-.5, .8, .35))), 0., 1.); c *= .62 + .48 * sh;
  // вода: заливка, береговые линии пером, бегущая рябь
  float wv = g.r + (f.r - .5) * .1, aw = max(.02, fwidth(wv)), wa = smoothstep(.45 - aw, .45 + aw, wv);
  if (wa > 0.) {
    vec3 w = mix(vec3(.47, .68, .70), vec3(.16, .36, .47), smoothstep(.45, .98, wv)); w *= 1.08 - b.r * .32; float t = uTime * .06;
    float r1 = texture(tG2, vec2(p.x * .034 + t * .22, p.y * .046)).b * (.5 + .5 * sin(t * 9. + a.r * 14.)) + texture(tG2, vec2(p.x * .029 - t * .17 + .5, p.y * .04 + .3)).b * (.5 + .5 * sin(t * 7. + b.g * 14.)); w = mix(w, vec3(.95, .94, .86), clamp(r1, 0., 1.) * .8);
    w = mix(w, vec3(.95, .93, .83), line(wv, .56 + .025 * sin(uTime * 1.2 + p.x * .2 + p.y * .15), .018) * .75 + line(wv, .68 + .03 * sin(uTime * 1. + p.y * .24), .014) * .45); c = mix(c, w, wa);
  }
  c = mix(c, INK, line(wv, .45, .022) * .85);
  // свежая тушь ещё блестит
  float wet = texture(tAux, p / vec2(${W}., ${H}.)).g; c = mix(c, c * vec3(.55, .56, .74), wet * .75); c += wet * smoothstep(.62, .75, f.r) * .12;
  c *= .93 + .12 * grain; c = mood(c, p);
  // чистый лист за границей видимости
  float v = veilAt(p, 1.); vec3 pap = PAPER * (.95 + .08 * grain) * (1. - (b.r - .4) * .12); vec2 gq = abs(fract(p / 12.) - .5) * 12.; float pen = (1. - smoothstep(.03, .10, min(6. - gq.x, 6. - gq.y))) * .22 * smoothstep(.3, .6, a.r); pap = mix(pap, vec3(.55, .42, .32), pen); pap *= mix(vec3(1.), vec3(.66, .62, .74), uDusk * uDusk); c = mix(c, pap, v); c = mix(c, vec3(.60, .47, .34), line(v, .5, .10) * .25);
  // Клякса
  float bl = blotAt(p); if (uBlot > .001 || p.x < 0. || p.y < 0. || p.x > ${W}. || p.y > ${H}.) { c = mix(c, c * vec3(.62, .55, .62), smoothstep(-.075, 0., bl) * .8); float q = smoothstep(-.004, .008, bl); vec3 k = vec3(.075, .06, .10); float gl2 = smoothstep(.60, .72, texture(tG1, p / 34. + uTime * .006).r) * .10 + line(bl, .035 + .012 * sin(uTime + p.x * .1), .01) * .16; k += gl2 * vec3(.55, .5, .85); c = mix(c, k, q); c = mix(c, vec3(.30, .16, .34), line(bl, .002, .008) * .6); }
  o = vec4(c, 1.);
}`;
export function makeGround(uni) {
  const M = 80, st = 1.25, nx = Math.round((W + M * 2) / st), nz = Math.round((H + M * 2) / st), g = new T.PlaneGeometry(W + M * 2, H + M * 2, nx, nz); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setXYZ(i, x + W / 2, 0, -y + H / 2); }
  g.deleteAttribute('normal'); g.deleteAttribute('uv'); const m = new T.Mesh(g, new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: GV, fragmentShader: GF, uniforms: uni, side: T.DoubleSide })); g.boundingSphere = new T.Sphere(new T.Vector3(), 1e4); m.frustumCulled = false; return m;
}

// --- стол картографа: тот же лист, но нарисованный как старинная карта -------
export const PAR = { w: 1680, h: 1160, m: 84, u: 6.3 };   // лист в пикселях и пикселей на шаг
const MV = /* glsl */`precision highp float; uniform mat4 projectionMatrix, viewMatrix; in vec3 position; out vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
const MF = COMMON + /* glsl */`
uniform sampler2D tPar; uniform vec2 uFlip; in vec2 vP; out vec4 o; float line(float v, float c, float w) { return 1. - smoothstep(0., max(w, fwidth(v) * 1.5), abs(v - c)); }
void main() {
  vec2 p = vP, p0 = vP; vec2 uv = (p * ${PAR.u.toFixed(2)} + ${PAR.m}.) / vec2(${PAR.w}., ${PAR.h}.); vec3 c = texture(tPar, uv).rgb;
  if (p.x > 0. && p.y > 0. && p.x < ${W}. && p.y < ${H}.) {
    p = mix(p, vec2(${W}., ${H}.) - p, uFlip);          // по ту сторону листа всё наоборот
    vec3 a = texture(tG1, p / 70.).rgb, b = texture(tG2, p / 80.).rgb, f = texture(tG1, p / 19.).rgb; vec2 wp = p + (vec2(b.g, a.r) - .5) * 3.4 + (vec2(f.r, texture(tG1, p.yx / 19.).r) - .5) * 1.5; vec4 g = texture(tGrid, clamp(wp / vec2(${W}., ${H}.), .001, .999)); vec3 par = c;
    c *= mix(vec3(1.), vec3(.93, .95, .78), .55 * smoothstep(.35, .7, a.r)); c *= 1. - (b.r - .42) * .16;
    c = mix(c, c * vec3(.72, .80, .58), smoothstep(.2, .6, g.b) * .75); c = mix(c, c * vec3(.80, .74, .70), smoothstep(.2, .6, g.g) * .8);
    float rd = smoothstep(.28, .40, g.a); c = mix(c, vec3(.88, .72, .47), rd * .7); c = mix(c, INK * 1.4, line(g.a, .33, .06) * .6);
    float wv = g.r + (f.r - .5) * .1, aw = max(.02, fwidth(wv)), wa = smoothstep(.45 - aw, .45 + aw, wv); vec3 w = par * mix(vec3(.62, .82, .83), vec3(.40, .62, .70), smoothstep(.45, 1., wv)) * (1.1 - b.r * .3); w = mix(w, INK * 2., (line(wv, .60, .02) + line(wv, .74, .016) * .7 + line(wv, .88, .012) * .5) * .4); w = mix(w, INK * 2.2, texture(tG2, p / 60.).b * .5); c = mix(c, w, wa * (1. - rd * .85)); c = mix(c, INK, line(wv, .45, .026) * .9 * (1. - rd * .8));
    float wet = texture(tAux, p / vec2(${W}., ${H}.)).g; c = mix(c, c * vec3(.62, .62, .80), wet * .6);
    float bl = blotAt(p); if (uBlot > .001) { c *= mix(vec3(1.), vec3(.66, .56, .58), smoothstep(-.06, 0., bl)); vec3 k = vec3(.075, .06, .10) + smoothstep(.60, .72, texture(tG1, p / 40. + uTime * .005).r) * .06 * vec3(.6, .5, .9); c = mix(c, k, smoothstep(-.004, .006, bl)); }
  }
  o = vec4(lampLight(c, p0), 1.);
}`;
export function makeSheet(uni) {
  const x0 = -PAR.m / PAR.u, z0 = -PAR.m / PAR.u, x1 = (PAR.w - PAR.m) / PAR.u, z1 = (PAR.h - PAR.m) / PAR.u, g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([x0, 0, z0, x1, 0, z0, x1, 0, z1, x0, 0, z1]), 3)); g.setIndex([0, 2, 1, 0, 3, 2]);
  const m = new T.Mesh(g, new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: MV, fragmentShader: MF, uniforms: uni, side: T.DoubleSide, depthWrite: false })); g.boundingSphere = new T.Sphere(new T.Vector3(), 1e4); m.frustumCulled = false; m.renderOrder = -1; return m;
}

// --- живой лист: сглаженная сетка, деревья, горы, трава -----------------------
const TS = 2.7, MS = 4.3, PS = 3.0; const ease = t => { const c = 1.9; return t <= 0 ? 0 : t >= 1 ? 1 : 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
export class Sheet {
  constructor(world, uni) {
    this.w = world; this.L = world.land; const N = W * H; this.tg = [0, 1, 2, 3].map(() => new Float32Array(N)); this.vs = [0, 1, 2, 3].map(() => new Float32Array(N)); this.wet = new Float32Array(N); this.act = new Uint8Array(N); this.live = [];
    this.gd = new Uint8Array(N * 4); this.ad = new Uint8Array(N * 4);
    const tx = d => { const t = new T.DataTexture(d, W, H, T.RGBAFormat, T.UnsignedByteType); t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = T.ClampToEdgeWrapping; t.colorSpace = T.NoColorSpace; return t; };
    this.gt = tx(this.gd); this.at = tx(this.ad); this.uni = uni; uni.tGrid.value = this.gt; uni.tAux.value = this.at;
    for (let i = 0; i < N; i++) { this.ad[i * 4] = clamp(this.L.fall[i], 0, 1) * 255; this.ad[i * 4 + 3] = 255; }
    const seed = world.seed;
    const lattice = (st, fn) => { const nx = Math.ceil(W / st), nz = Math.ceil(H / st), a = new Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = (i + .5 + (hash2(i, j, seed) - .5) * .86) * st, z = (j + .5 + (hash2(i, j, seed + 1) - .5) * .86) * st; a[j * nx + i] = { x, z, g: 0, to: 0, d: 0, ...fn(i, j, x, z) }; } a.nx = nx; a.nz = nz; a.st = st; return a; };
    this.trees = lattice(TS, (i, j, x, z) => { const zone = vnoise(x * .022, z * .022, seed + 3), r = hash2(i, j, seed + 2); const fir = zone > .52 ? r < .82 : r < .14; const k = fir ? 5 + (hash2(i, j, 7) * 3 | 0) : hash2(i, j, 8) < .1 ? 4 : hash2(i, j, 9) < .2 ? 2 : hash2(i, j, 10) < .35 ? 1 : hash2(i, j, 11) < .3 ? 3 : 0; return { k: 'tree' + k, s: .74 + hash2(i, j, 12) * .42, f: hash2(i, j, 13) < .5 ? -1 : 1 }; });
    this.mounts = lattice(MS, (i, j) => ({ f: hash2(i, j, 14) < .5 ? -1 : 1, r: hash2(i, j, 15), s: 1 }));
    this.props = lattice(PS, (i, j) => ({ r: hash2(i, j, 16), q: hash2(i, j, 17), f: hash2(i, j, 18) < .5 ? -1 : 1, s: .7 + hash2(i, j, 19) * .5, k: null }));
    this.grow = new Set(); this.onGrow = null; this.refresh(0, 0, W - 1, H - 1, true);
  }
  /** Пересчитать цель после мазка. */
  refresh(i0, j0, i1, j1, now = false) {
    const L = this.L, a0 = Math.max(0, i0 - 2), b0 = Math.max(0, j0 - 2), a1 = Math.min(W - 1, i1 + 2), b1 = Math.min(H - 1, j1 + 2);
    for (let j = b0; j <= b1; j++) for (let i = a0; i <= a1; i++) {
      let w = 0, m = 0, f = 0, r = 0, n = 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const x = i + di, z = j + dj; if (x < 0 || z < 0 || x >= W || z >= H) continue; const k = z * W + x, q = di && dj ? 1 : di || dj ? 2 : 4, t = L.type[k]; n += q; if (t === WATER) w += q; else if (t === MOUNT) m += q; else if (t === FOREST) f += q; if (L.road[k]) r += q; }
      const k = j * W + i, v = [w / n, m / n, f / n, r / n]; let ch = false; for (let c = 0; c < 4; c++) { if (this.tg[c][k] !== v[c]) { this.tg[c][k] = v[c]; ch = true; } if (now) this.vs[c][k] = v[c]; }
      if (ch && !now) { this.wet[k] = 1; if (!this.act[k]) { this.act[k] = 1; this.live.push(k); } }
      if (now) for (let c = 0; c < 4; c++) this.gd[k * 4 + c] = v[c] * 255;
    }
    if (now) this.gt.needsUpdate = this.at.needsUpdate = true;
    const near = (A, fn, pad) => { const x0 = Math.max(0, ((a0 - pad) / A.st | 0) - 1), z0 = Math.max(0, ((b0 - pad) / A.st | 0) - 1), x1 = Math.min(A.nx - 1, ((a1 + pad) / A.st | 0) + 1), z1 = Math.min(A.nz - 1, ((b1 + pad) / A.st | 0) + 1); for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const o = A[z * A.nx + x]; if (o.x < W && o.z < H) fn(o); } };
    const L2 = (x, z) => L.type[clamp(z | 0, 0, H - 1) * W + clamp(x | 0, 0, W - 1)];
    const set = (o, to) => { if (o.to !== to) { o.to = to; if (now) o.g = to; else { o.d = Math.random() * .25; this.grow.add(o); } } };
    near(this.trees, o => { const k = clamp(o.z | 0, 0, H - 1) * W + clamp(o.x | 0, 0, W - 1); set(o, L.type[k] === FOREST && !L.road[k] && !(L.road[k + 1] || L.road[k - 1]) ? 1 : 0); }, 1);
    near(this.mounts, o => { let n = 0; for (let a = 0; a < 8; a++) if (L2(o.x + Math.cos(a * .785) * 2.7, o.z + Math.sin(a * .785) * 2.7) === MOUNT) n++; const on = L2(o.x, o.z) === MOUNT && n >= 2; if (on) { let m = 0; for (let a = 0; a < 8; a++) if (L2(o.x + Math.cos(a * .785) * 5.4, o.z + Math.sin(a * .785) * 5.4) === MOUNT) m++; o.s = .42 + n * .025 + m * .062 + o.r * .1; o.k = 'mount' + (m >= 5 ? [0, 1, 2, 4][o.r * 4 | 0] : m >= 2 ? [3, 0, 5, 1][o.r * 4 | 0] : [5, 3][o.r * 2 | 0]); } set(o, on ? 1 : 0); }, 6);
    near(this.props, o => { const t = L2(o.x, o.z), rd = L.roadAt(o.x, o.z); let k = null; if (!rd) { if (t === MEADOW) { let w = 0; for (let a = 0; a < 6; a++) if (L2(o.x + Math.cos(a) * 2.6, o.z + Math.sin(a) * 2.6) === WATER) w++; k = w > 0 && o.r < .8 ? 'prop' + (8 + (o.q * 2 | 0)) : o.r < .5 ? 'prop' + [0, 1, 2, 0, 3, 4, 5, 2][o.q * 8 | 0] : o.r < .55 ? 'prop' + (6 + (o.q * 2 | 0)) : null; } else if (t === FOREST) k = o.r < .3 ? 'prop' + (12 + (o.q * 2 | 0)) : o.r < .44 ? 'prop' + (10 + (o.q * 2 | 0)) : null; } if (k) { if (o.k !== k && o.g > 0 && !now) o.g = .01; o.k = k; } set(o, k ? 1 : 0); }, 3);
  }
  update(dt) {
    if (this.live.length) {
      const nl = []; for (const k of this.live) { let busy = false; for (let c = 0; c < 4; c++) { const d = this.tg[c][k] - this.vs[c][k]; if (Math.abs(d) > .004) { this.vs[c][k] += d * Math.min(1, dt * 5); busy = true; } else this.vs[c][k] = this.tg[c][k]; this.gd[k * 4 + c] = this.vs[c][k] * 255; } this.wet[k] = Math.max(0, this.wet[k] - dt * .42); this.ad[k * 4 + 1] = this.wet[k] * 255; if (busy || this.wet[k] > 0) nl.push(k); else this.act[k] = 0; }
      this.live = nl; this.gt.needsUpdate = this.at.needsUpdate = true;
    }
    for (const o of this.grow) { if (o.d > 0) { o.d -= dt; continue; } if (o.to) { if (o.g === 0 && this.onGrow) this.onGrow(o); o.g = Math.min(1, o.g + dt * 2.4); if (o.g >= 1) this.grow.delete(o); } else { const rock = o.k?.startsWith('mount'); if (rock && o.g === 1) this.onFall?.(o); o.g = Math.max(0, o.g - dt * (rock ? 1.5 : 4)); if (o.g <= 0) this.grow.delete(o); } }
  }
  bil(c, x, z) { const A = this.vs[c]; x = clamp(x - .5, 0, W - 1.01); z = clamp(z - .5, 0, H - 1.01); const i = x | 0, j = z | 0, u = x - i, v = z - j, k = j * W + i; return (A[k] * (1 - u) + A[k + 1] * u) * (1 - v) + (A[k + W] * (1 - u) + A[k + W + 1] * u) * v; }
  y(x, z) { const w = this.bil(0, x, z); return this.bil(1, x, z) * 4.6 - w * .75 + Math.sin(x * .11 + 1.3) * Math.cos(z * .13) * .45 * (1 - w); }
  each(A, x0, z0, x1, z1, fn) { const a = Math.max(0, x0 / A.st | 0), b = Math.max(0, z0 / A.st | 0), c = Math.min(A.nx - 1, x1 / A.st | 0), d = Math.min(A.nz - 1, z1 / A.st | 0); for (let j = b; j <= d; j++) for (let i = a; i <= c; i++) { const o = A[j * A.nx + i]; if (o.g > 0 && o.x < W && o.z < H) fn(o, ease(o.g)); } }
  dispose() { this.gt.dispose(); this.at.dispose(); }
}
