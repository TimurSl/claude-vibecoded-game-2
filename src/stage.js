// Сцена: камера, существа, эффекты, исполинское перо. Два взгляда на один лист: «в мире» и «на столе».
import * as T from '../vendor/three.js';
import { W, H, VIEW, HEROES, AIM_T, RAISE_T, WIND, FLY, BALL, DIG, INK, clamp, dist, hash2 } from './shared/const.js';
import { makeUniforms, makeGround, makeSheet, Sprites, Sheet, SPR, META, PAR } from './gfx.js';

const PITCH = .80, FOV = 36; const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const SOUL_COL = ['#d98a1c', '#2b8aa8', '#c23a58', '#5f9a36', '#8656c8'], rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
const RAD = { bear: 3.6, heron: 2.5, wolf: 2.6 }, TOP = { bear: 7.2, heron: 10.8, wolf: 5.6 };

export class Stage {
  constructor(canvas) {
    this.cv = canvas; const R = this.R = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); R.outputColorSpace = T.LinearSRGBColorSpace; R.toneMapping = T.NoToneMapping; R.setClearColor(0, 0);
    this.uni = makeUniforms(); this.cam = new T.PerspectiveCamera(FOV, 1, 4, 260); this.mcam = new T.OrthographicCamera(0, 1, 1, 0, -200, 200); this.scene = new T.Scene(); this.mscene = new T.Scene(); this.ground = makeGround(this.uni); this.scene.add(this.ground); this.paper = makeSheet(this.uni); this.mscene.add(this.paper);
    this.flat = new Sprites(this.uni, 2600); this.sp = new Sprites(this.uni, 5200); this.flat.mesh.renderOrder = 1; this.sp.mesh.renderOrder = 2; this.scene.add(this.flat.mesh, this.sp.mesh); this.mflat = new Sprites(this.uni, 1600); this.msp = new Sprites(this.uni, 8000); this.mflat.mesh.renderOrder = 1; this.msp.mesh.renderOrder = 2; this.msp.mat.depthTest = this.mflat.mat.depthTest = this.flat.mat.depthTest = false; this.mscene.add(this.mflat.mesh, this.msp.mesh);
    this.fx = []; this.look = { x: W / 2, z: H / 2 }; this.dist = 46; this.shake = 0; this.t = 0; this.h = { x: W / 2, z: H / 2, lift: 1, path: [], on: 0 }; this.aims = []; this.fists = []; this.fly = []; this.zoom = 1; this.pan = [0, 0]; this.scale = 1; this.slow = 0; this.mode = 'walk'; this.flip = [0, 0]; this.intro = 0; this.pad = [0, 0, 0, 0]; this.v3 = new T.Vector3(); this.lock = /[?&]q=/.test(location.search); this.resize();
  }
  world(w) {
    this.sheet?.dispose(); this.w = w; this.sheet = new Sheet(w, this.uni); this.intro = 5; this.intro2 = 0; this.fx.length = this.aims.length = this.fists.length = this.fly.length = 0; this.tracks = []; this.licks = []; this.h.path = []; this.h.on = 0; this.h.lift = 1; this.zoom = 1; this.pan = [0, 0]; this.look.x = w.altar.x; this.look.z = w.altar.z; this.uni.uBlot.value = 0;
    const busy = w.marks.map(q => this.turn(q.x, q.z)); this.rose = [[21, 21], [219, 21], [21, 139], [219, 139]].map(([x, z]) => [Math.min(...busy.map(b => dist(b[0], b[1], x, z))), x, z]).sort((a, b) => b[0] - a[0])[0];
    this.sheet.onFall = o => { if (this.mode !== 'map' && dist(o.x, o.z, this.look.x, this.look.z) < 40) this.puff(o.x, o.z + .3, 1.5, 3); };
    this.sheet.onGrow = o => { if (this.mode !== 'map' && dist(o.x, o.z, this.look.x, this.look.z) < 40) this.puff(o.x, o.z + .3, o.k.startsWith('mount') ? 1.7 : .7, 1); };
  }
  resize() {
    const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, 2) * this.scale; this.R.setPixelRatio(pr); this.R.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.fit(); this.vw = w; this.vh = h;
  }
  /** Вписать карту между панелями: [слева, сверху, справа, снизу] в пикселях, с учётом приближения. */
  fit(pad = this.pad) {
    this.pad = pad; const w = innerWidth, h = innerHeight, aw = w - pad[0] - pad[2], ah = h - pad[1] - pad[3], s = Math.min(aw / PAR.w, ah / PAR.h) * this.zoom, k = s * PAR.u, mx = Math.max(0, (PAR.w * s - aw) / 2 + 40) * (this.zoom > 1 ? 1 : 0), my = Math.max(0, (PAR.h * s - ah) / 2 + 40) * (this.zoom > 1 ? 1 : 0); this.pan = [clamp(this.pan[0], -mx, mx), clamp(this.pan[1], -my, my)];
    const ox = pad[0] + (aw - PAR.w * s) / 2 + PAR.m * s + this.pan[0], oy = pad[1] + (ah - PAR.h * s) / 2 + PAR.m * s + this.pan[1]; this.map = { k, ox, oy, s, w: PAR.w * s, h: PAR.h * s, x: ox - PAR.m * s, y: oy - PAR.m * s };
    const c = this.mcam; c.left = -ox / k; c.right = (w - ox) / k; c.top = oy / k; c.bottom = -(h - oy) / k; c.near = -300; c.far = 300; c.position.set(0, 0, 0); c.up.set(0, 0, -1); c.lookAt(0, -1, 0); c.updateProjectionMatrix();
  }
  /** Приблизить так, чтобы точка под курсором осталась на месте. */
  zoomAt(px, py, f) { const z = clamp(this.zoom * f, 1, 5); if (z === this.zoom) return; const x = (px - this.map.ox) / this.map.k, y = (py - this.map.oy) / this.map.k; this.zoom = z; this.fit(); this.pan[0] += px - (this.map.ox + x * this.map.k); this.pan[1] += py - (this.map.oy + y * this.map.k); this.fit(); }
  toMap(px, py) { return this.turn((px - this.map.ox) / this.map.k, (py - this.map.oy) / this.map.k); }
  /** Лист картографа перевёрнут: перевод точки туда и обратно одинаков. */
  turn(x, z) { const [a, b] = this.flip; return [a ? W - x : x, b ? H - z : z]; }
  setFlip(f) { this.flip = f; this.uni.uFlip.value.set(f[0], f[1]); }
  /** Экранная точка над существом. */
  screen(x, y, z) { const v = this.v3.set(x, y, z).project(this.cam); return [(v.x * .5 + .5) * this.vw, (-v.y * .5 + .5) * this.vh, v.z < 1]; }

  puff(x, z, s = 1, n = 3, tint) { for (let i = 0; i < n; i++) this.fx.push({ n: 'puff' + (Math.random() * 3 | 0), x: x + (Math.random() - .5) * s, z: z + (Math.random() - .5) * s * .6, y: this.sheet.y(x, z) + .2, vx: (Math.random() - .5) * 2.4 * s, vy: 1.2 + Math.random(), vz: 0, t: 0, L: .55 + Math.random() * .35, s: s * (.4 + Math.random() * .3), g: 0, r: tint?.[0] ?? 1, gg: tint?.[1] ?? 1, b: tint?.[2] ?? 1, a: .8 }); }
  splat(x, z, s = .5, n = 5) { for (let i = 0; i < n; i++) this.fx.push({ n: 'blot' + (Math.random() * 3 | 0), x, z, y: this.sheet.y(x, z) + 1, vx: (Math.random() - .5) * 11, vy: 4 + Math.random() * 6, vz: (Math.random() - .5) * 8, t: 0, L: .5 + Math.random() * .4, s: s * (.12 + Math.random() * .3), g: 22, a: 1, land: 1 }); }
  leaves(x, z, n = 6) { for (let i = 0; i < n; i++) this.fx.push({ n: 'prop' + [2, 13][i % 2], x, z, y: this.sheet.y(x, z) + 2, vx: (Math.random() - .5) * 8, vy: 4 + Math.random() * 4, vz: (Math.random() - .5) * 6, t: 0, L: .8, s: .28, g: 14, a: 1, spin: 6 }); }

  /** Мазок Картографа: рука опускается и ведёт перо вдоль пути. */
  stroke(pts) { const h = this.h; h.on = .8; for (let i = 0; i < pts.length; i += 2) h.path.push(pts[i], pts[i + 1]); }
  aim(x, z, e) { this.aims.push({ x, z, e, t: 0 }); }
  stab(x, z) { this.aims = this.aims.filter(a => dist(a.x, a.z, x, z) > 1); this.h.x = x; this.h.z = z; this.h.lift = 0; this.h.stay = .45; if (this.mode !== 'map') this.splat(x, z, .6, 8); }
  fist(x, z) { this.fists.push({ x, z, t: 0 }); }
  ring(x, z, r) { this.fx.push({ n: 'ripple', x, z, y: .3, vx: 0, vy: 0, vz: 0, t: 0, L: 1.1, s: r, grow: 1, fl: 1, a: .8, g: 0 }); }
  spark(x, z, i, n = 14) { const c = [[.66, .45, 1], [.3, .9, .85], [1, .65, .25], [1, .4, .6], [.5, 1, .4]][i % 5]; for (let k = 0; k < n; k++) this.fx.push({ n: 'glow', x, z: z + .3, y: 2, vx: (Math.random() - .5) * 13, vy: 5 + Math.random() * 9, vz: (Math.random() - .5) * 8, t: 0, L: 1.4, s: .25 + Math.random() * .35, g: 8, a: 1, r: c[0], gg: c[1], b: c[2] }); }
  /** Душа перелетает из зверя в зверя по дуге. */
  hopSoul(x, z, u, v, c) { this.fly.push({ x, z, u, v, c, t: 0, L: .55 }); this.spark(x, z, 1, 5); }
  dirt(x, z) { this.puff(x, z, 1.7, 8, [.72, .56, .42]); }
  lick(e) { if (e) this.licks.push({ e, t: 0 }); }
  /** Деревья вокруг вздрагивают. */
  rustle(x, z, r) { for (const o of this.sheet.trees) if (o.g >= 1 && o.to && dist(o.x, o.z, x, z) < r) { o.g = .55 + Math.random() * .3; o.d = Math.random() * .2; this.sheet.grow.add(o); } if (this.mode !== 'map') this.leaves(x, z, 10); }
  soulOut(x, z, c) { this.fly.push({ x, z, c, t: 0, L: 2.4, up: 1 }); this.puff(x, z, 1.1, 5); }
  soulIn(x, z, c) { this.fly.push({ x, z, c, t: 0, L: .8, up: 0 }); this.spark(x, z, 1, 6); }

  frame(dt, g) {
    if (!this.sheet) return; dt = Math.min(dt, .1); this.t += dt; const U = this.uni; U.uTime.value = this.t % 1000; const S = this.sheet; S.update(dt); U.uBlot.value = damp(U.uBlot.value, g.blot, 2.5, dt); const p = U.uBlot.value; U.uDusk.value = damp(U.uDusk.value, g.law === 'night' && !g.over ? 1 : clamp(p * 1.05, 0, 1), 1, dt); this.trackStep(dt, g);
    { const v = this.uni.uFires.value[7], q = this.w.altar; v.set(q.x, q.z, g.portal ? 1 : .18 + .4 * g.n / g.need, 0); this.handStep(dt, g); }
    if (this.mode === 'map') this.drawMap(dt, g); else this.drawWorld(dt, g);
    // просели кадры — понижаем разрешение, а не красоту
    if (dt > .030) this.slow += dt; else this.slow = Math.max(0, this.slow - dt * .7); if (this.slow > 2.2 && this.scale > (this.mode === 'map' ? .75 : .55) && !this.lock && !document.hidden) { this.scale *= .82; this.slow = 0; this.resize(); }
  }

  drawWorld(dt, g) {
    const U = this.uni, S = this.sheet, L = this.w.land, fl = this.flat, sp = this.sp, me = g.focus(), t = this.t; U.uMap.value = 0; U.uLamp.value.w = 0; U.uVeil.value = g.free ? 0 : 1; U.uView.value = damp(U.uView.value, g.law === 'night' ? 19 : g.bird ? 34 : VIEW, 2, dt);
    if (me) { this.look.x = damp(this.look.x, me.rx, g.free ? 1.1 : 6, dt); this.look.z = damp(this.look.z, me.rz, g.free ? 1.1 : 6, dt); U.uEye.value.set(me.rx, 0, me.rz); }
    const asp = this.vw / this.vh, D = (g.free ? 62 : 47) * (asp < 1 ? 1.28 : 1), cx = this.look.x + (g.free ? (asp > 1.2 ? -13 : 0) : 0) + (Math.random() - .5) * this.shake, cz = this.look.z + (g.free ? 4 : 1.5) + (Math.random() - .5) * this.shake; this.shake = Math.max(0, this.shake - dt * 4);
    this.cam.position.set(cx, Math.sin(PITCH) * D, cz + Math.cos(PITCH) * D); this.cam.lookAt(cx, 1.2, cz); this.cam.updateMatrixWorld(); const tl = PITCH * .52; U.uUp.value.set(0, Math.cos(tl), -Math.sin(tl)); this.sky(g);
    const hw = D * Math.tan(FOV * Math.PI / 360) * asp * 1.32 + 8, x0 = cx - hw, x1 = cx + hw, z0 = cz - D * .92, z1 = cz + D * .62; fl.begin(); sp.begin();
    const shade = (x, z, r, a = .34, y = S.y(x, z)) => fl.add('shadow', x + r * .18, z, { flat: 1, y: y + .06, s: r, sy: r * .42, a });
    const occ = (x, z, w, h, k = .58) => { if (!me || g.free) return 1; const dx = Math.abs(x - me.rx), dz = z - me.rz; if (dz < .2 || dz > h || dx > w) return 1; return 1 - k * clamp((w - dx) / (w * .4), 0, 1) * clamp((h - dz) / 2, 0, 1); };
    const blot = (x, z) => p_ - L.fallAt(x, z) > -.005, p_ = U.uBlot.value;
    S.each(S.props, x0, z0, x1, z1, (o, k) => { if (blot(o.x, o.z)) return; sp.add(o.k, o.x, o.z, { y: S.y(o.x, o.z), s: o.s * k * (o.k === 'prop6' || o.k === 'prop7' ? 1.1 : 1.25), sx: o.f, sway: o.k === 'prop6' || o.k === 'prop7' ? 0 : .10 }); });
    S.each(S.trees, x0, z0, x1, z1 + 8, (o, k) => { const y = S.y(o.x, o.z), b = blot(o.x, o.z) ? .16 : 1; shade(o.x, o.z, 2.1 * o.s * k, .32, y); sp.add(o.k, o.x, o.z, { y, s: o.s * Math.min(1, k), sy: o.s * k, sx: o.f, sway: .22, a: occ(o.x, o.z, 3.6, 11.5 * o.s), r: b, g: b, b: Math.min(1, b * 1.4) }); });
    S.each(S.mounts, x0 - 8, z0, x1 + 8, z1 + 14, (o, k) => { const y = S.y(o.x, o.z) * .55, b = blot(o.x, o.z) ? .16 : 1; shade(o.x, o.z, 7.5 * o.s * k, .3, y); sp.add(o.k, o.x, o.z + 1.7, { y: y - .5 + (k - 1) * 3, s: o.s * k * 1.06, sx: o.f, a: occ(o.x, o.z, 8 * o.s, 16 * o.s, .5), r: b, g: b, b: Math.min(1, b * 1.4), key: 1.2 }); });
    for (const m of this.w.marks) if (m.x > x0 - 10 && m.x < x1 + 10 && m.z > z0 - 6 && m.z < z1 + 18) { const y = S.y(m.x, m.z), b = blot(m.x, m.z) ? .14 : 1; shade(m.x, m.z, 6.4, .36, y); sp.add(m.kind, m.x, m.z, { y, far: 1, a: occ(m.x, m.z, 9, 19), r: b, g: b, b, sway: m.kind === 'oak' ? .12 : 0 }); const sx = m.x - 6.5, sz = m.z + 3.2; shade(sx, sz, 1.9, .4); sp.add('stele' + m.sign, sx, sz, { y: S.y(sx, sz), far: 1, a: occ(sx, sz, 3, 8), r: b, g: b, b }); }
    { const a = this.w.altar, y = S.y(a.x, a.z), P = g.portal; shade(a.x, a.z, 6.5, .34, y); sp.add('altar', a.x, a.z, { y, far: 1, a: occ(a.x, a.z, 7, 9) }); sp.add('glow', a.x, a.z, { y: y + 4.6, s: 4 + g.n * 5 / g.need + Math.sin(t * 1.7) * .4, a: .14 + .3 * g.n / g.need, r: 1, g: .74, b: .3, key: .1 });
      let i = 0; for (const c of g.cry) if (c.done) { const q = t * (P ? 2.6 : .5) + i++ * 1.257, r = P ? 4.6 : 3.4, x = a.x + Math.cos(q) * r, z = a.z + Math.sin(q) * r * .34; sp.add('crystal' + c.i, x, z, { y: y + (P ? 5.4 : 4.7) + Math.sin(t * 2 + c.i) * .3, s: .42, key: Math.sin(q) > 0 ? 1.5 : -.5, far: 1 }); }
      if (P) { for (let k = 0; k < 9; k++) sp.add('glow', a.x, a.z, { y: y + 3 + k * 3.4, s: 4.6 - k * .22 + Math.sin(t * 5 + k) * .4, a: .34 - k * .02, r: .75, g: .62, b: 1, key: 1.6, far: 1 }); fl.add('ripple', a.x, a.z, { flat: 1, y: y + .2, s: 4 + (t * 3 % 3), a: .9 - (t * 3 % 3) * .28 }); if (Math.random() < dt * 22) this.fx.push({ n: 'glow', x: a.x + (Math.random() - .5) * 7, z: a.z + (Math.random() - .5) * 4, y, vx: 0, vy: 9 + Math.random() * 8, vz: 0, t: 0, L: 1.8, s: .25, g: 0, a: 1, r: .8, gg: .7, b: 1 }); } }
    if (g.rite === 'bells' || g.rite === 'circle') for (const c of g.cry) this.spot(c, dt, g, sp, fl, shade, S, occ, blot);
    if (g.rite === 'crystals') for (const c of g.cry) if (!c.done && !c.by && c.s !== 3 && !blot(c.x, c.z)) { c.rx = damp(c.rx, c.x, 5, dt); c.rz = damp(c.rz, c.z, 5, dt); const y = S.y(c.rx, c.rz), q = [[.66, .45, 1], [.3, .9, .85], [1, .65, .25], [1, .4, .6], [.5, 1, .4]][c.i]; shade(c.rx, c.rz, 1.7, .4, y); sp.add('glow', c.rx, c.rz, { y: y + 2, s: 4.6 + Math.sin(t * 2.4 + c.i) * .4, a: .34, r: q[0], g: q[1], b: q[2], far: 1 }); sp.add('crystal' + c.i, c.rx, c.rz, { y, far: 1, key: .1 }); if (Math.random() < dt * 2.4) this.fx.push({ n: 'glow', x: c.rx + (Math.random() - .5) * 3, z: c.rz + .4, y: y + 1, vx: 0, vy: 2 + Math.random() * 2, vz: 0, t: 0, L: 1.3, s: .16, g: 0, a: 1, r: q[0], gg: q[1], b: q[2] }); }
    for (const e of g.ents.values()) this.animal(e, dt, g, sp, fl, shade, S, x0, x1, z0, z1);
    this.extras(dt, g, sp, fl, shade, S, cx, cz, hw);
    // души перелетают: погибла — вверх, вселилась — вниз
    for (let i = this.fly.length - 1; i >= 0; i--) { const f = this.fly[i]; f.t += dt; const k = f.t / f.L; if (k >= 1) { this.fly.splice(i, 1); continue; } if (f.u !== undefined) { const x = f.x + (f.u - f.x) * k, z = f.z + (f.v - f.z) * k, y = S.y(x, z) + 3 + Math.sin(k * Math.PI) * 6, c = rgb(SOUL_COL[f.c]); sp.add('glow', x, z, { y: y + 1.4, s: 3.4, a: .7, r: c[0], g: c[1], b: c[2], key: 28, far: 1 }); sp.add('soul' + f.c, x, z, { y, s: .8, rot: (f.u > f.x ? -1 : 1) * .5, key: 29, far: 1 }); continue; } const h = f.up ? k * k * 22 + 2 : (1 - k) * (1 - k) * 18 + 1, y = S.y(f.x, f.z) + h, c = rgb(SOUL_COL[f.c]); sp.add('glow', f.x, f.z, { y: y + 1.6, s: 4, a: .6 * (f.up ? 1 - k * k : 1), r: c[0], g: c[1], b: c[2], key: 20, far: 1 }); sp.add('soul' + f.c, f.x + Math.sin(f.t * 5) * .7, f.z, { y, s: 1.25 * (f.up ? 1 : 1 - k * .6), rot: Math.sin(f.t * 6) * .2, a: f.up ? 1 - k * k : 1, key: 21, far: 1 }); }
    // тень пера растёт там, куда оно ударит
    for (const a of this.aims) { a.t += dt; if (a.e && g.ents.has(a.e.id) && a.t < AIM_T && !(a.e.f & DIG)) { a.x = a.e.rx; a.z = a.e.rz; } const k = clamp(a.t / AIM_T, 0, 1), y = S.y(a.x, a.z); for (let q = 0; q < 2; q++) fl.add('shadow', a.x, a.z, { flat: 1, y: y + .1, s: 1.2 + 2.4 * k, sy: 1 + 1.6 * k, a: .3 + .6 * k }); fl.add('ripple', a.x, a.z, { flat: 1, y: y + .14, s: 7.5 - 4.6 * k, a: .35 + .65 * k, r: 1.5, g: .3, b: .22, key: 4 }); sp.add('glow', a.x, a.z, { y: y + .8, s: 3 + 2 * k, a: .5 * k, r: 1, g: .12, b: .1, key: -.5 }); }
    this.aims = this.aims.filter(a => a.t < AIM_T + .5);
    for (let i = this.fists.length - 1; i >= 0; i--) { const f = this.fists[i]; f.t += dt; if (f.t > RAISE_T + 1.3) { this.fists.splice(i, 1); continue; } const q = f.t < RAISE_T ? 1 - Math.pow(f.t / RAISE_T, 3) : clamp((f.t - RAISE_T - .45) / .85, 0, 1) ** 2, y = S.y(f.x, f.z); fl.add('shadow', f.x, f.z, { flat: 1, y: y + .1, s: 9 - q * 5, sy: 4 - q * 2, a: .65 - q * .4 }); sp.add('fist', f.x, f.z, { y: y + q * 52, key: 4, far: 1 }); if (f.t >= RAISE_T && !f.hit) { f.hit = 1; for (let k = 0; k < 10; k++) { const u = k / 10 * 6.283; this.puff(f.x + Math.cos(u) * 5, f.z + Math.sin(u) * 3.5, 1.7, 1); } } }
    this.handDraw(sp, fl, S, g);
    this.intro = Math.max(0, this.intro - dt); this.intro2 = Math.max(0, this.intro2 - dt); this.gaze = Math.max(.13 * g.near, .85 * clamp((this.intro - 1.4) / 1.6, 0, 1)); this.gx = damp(this.gx || 0, clamp((this.h.x - cx) / 40, -1, 1), 2, dt);
    this.fxStep(dt, sp, fl, S); fl.end(); sp.end(); this.R.render(this.scene, this.cam);
  }
  sky(g) { const d = this.uni.uDusk.value, k = d * d; this.R.setClearColor(new T.Color(.957 - .3 * k, .905 - .32 * k, .785 - .22 * k), 1); }

  /** Любой зверь, живой или с душой внутри: рисуются одинаково. Метку видят только свои. */
  pose(e, dt) { const an = META.anim[e.kind], run = e.mv === 2, f = e.f & 7; e.ph += dt * (f === FLY ? 9 : e.mv ? (HEROES.includes(e.kind) ? 11 : e.kind === 'wolf' ? 9.5 : e.kind === 'heron' ? 6.6 : 7.4) * (run ? 1.55 : 1) : HEROES.includes(e.kind) ? 5.5 : 3.4); if (f === FLY) return 'fly' + [0, 1, 2, 1][Math.floor(e.ph) % 4]; if (f === BALL) return 'ball' + (Math.floor(e.ph * .6) % 2); const set = e.mv ? an.walk : an.idle; return e.kind + set[Math.floor(e.ph) % set.length]; }
  ease(e, dt, own) {
    e.arc = 0; if (e.lp) { const l = e.lp; l.t += dt; const k = Math.min(1, l.t / .42); e.rx = l.x + (e.x - l.x) * k; e.rz = l.z + (e.z - l.z) * k; e.arc = Math.sin(k * Math.PI) * 6.5; if (k >= 1) e.lp = null; }
    else if (own) { e.rx = e.x; e.rz = e.z; } else { if (dist(e.rx, e.rz, e.x, e.z) > 14) { e.rx = e.x; e.rz = e.z; } e.rx = damp(e.rx, e.x, 11, dt); e.rz = damp(e.rz, e.z, 11, dt); }
    e.turn = damp(e.turn, e.dir, 13, dt); e.a = Math.min(1, e.a + dt * .8); const f = e.f & 7; e.h = damp(e.h || 0, f === FLY ? 1 : 0, 4, dt); e.sunk = damp(e.sunk || 0, f === DIG ? 1 : 0, 9, dt);
  }
  animal(e, dt, g, sp, fl, shade, S, x0, x1, z0, z1) {
    const own = e.id === g.body, pid = g.tagOf?.get(e.id), mate = pid && !g.free ? g.who.get(pid) : null; this.ease(e, dt, own); if (e.rx < x0 - 6 || e.rx > x1 + 6 || e.rz < z0 - 6 || e.rz > z1 + 14) return; const st = e.f & 7, fr = this.pose(e, dt), big = RAD[e.kind], w = S.bil(0, e.rx, e.rz), air = e.h > .1 || e.arc > .1, swim = w > .55 && !air && st !== DIG; let y = S.y(e.rx, e.rz); const y0 = y;
    if (e.hop > 0) { e.hop -= dt; y += Math.sin(clamp(1 - e.hop / .7, 0, 1) * Math.PI) * 5; } y += e.arc + e.h * 9; if (e.mv === 2 && !swim && !air) y += Math.abs(Math.sin(e.ph * .8)) * .5; if (!swim) shade(e.rx, e.rz, (big || 1.35) * (1 - e.h * .3), .42 * e.a * (1 - e.sunk), y0); else y -= e.kind === 'heron' ? .9 : big ? 1.7 : 1.35;
    if (e.sunk > .3) { sp.add('mound', e.rx, e.rz, { y: y0 - .2, s: .95 + Math.sin(this.t * 22) * .04, a: e.sunk, key: .5 }); if (e.mv && Math.random() < dt * 14) this.puff(e.rx, e.rz + .3, .7, 1, [.72, .56, .42]); }
    const o = { y: y - e.sunk * 4, s: st === BALL || st === FLY ? 1 : big ? 1 : 1.04, sx: Math.abs(e.turn) < .12 ? .12 * Math.sign(e.turn || 1) : e.turn, a: e.a * (1 - e.sunk), rot: e.mv === 2 && !st ? -e.dir * .07 : 0, key: .3 }; sp.add(fr, e.rx, e.rz, o); if (e.f & INK && e.sunk < .5) this.inkOn(e, y, sp, .35);
    if (own && !mate) { fl.add('glow', e.rx, e.rz, { flat: 1, y: y0 + .12, s: 3.6 + Math.sin(this.t * 5) * .3, sy: 2, a: 1, r: .9, g: .1, b: .12, key: 3 }); sp.add(fr, e.rx, e.rz, { ...o, a: .45, key: 24 }); }
    if (mate) { const c = rgb(SOUL_COL[mate.c]), h = st === BALL ? 4.4 : st === FLY ? 5 : e.sunk > .5 ? 3 : TOP[e.kind] || 5.6; if (e.sunk < .6) sp.add(fr, e.rx, e.rz, { ...o, a: own ? .5 : .3, key: 24 }); if (own) { fl.add('glow', e.rx, e.rz, { flat: 1, y: y0 + .12, s: (3 + (big ? 1.8 : 0) + Math.sin(this.t * 3) * .2) * (.35 + .65 * g.wind / WIND), sy: (1.7 + (big ? .5 : 0)) * (.35 + .65 * g.wind / WIND), a: .95, r: c[0], g: c[1], b: c[2], key: 3 }); } const big2 = own ? clamp(Math.max(this.intro, this.intro2), 0, 1) : 0; sp.add('soul' + mate.c, e.rx, e.rz, { y: y + h + Math.sin(this.t * 3 + e.id) * .2, s: own ? .42 + .4 * big2 : .5, a: own ? .8 + .2 * big2 : .9, key: 25 }); if (mate.carry >= 0) sp.add('crystal' + mate.carry, e.rx + 1.4, e.rz, { y: y + h + .2 + Math.sin(this.t * 3 + e.id) * .2, s: .34, key: 26 }); }
    if (e.mv && !air && e.sunk < .3 && (e.dust = (e.dust || 0) - dt) < 0) { e.dust = swim ? .22 : e.mv === 2 ? .15 : .30; if (swim) this.fx.push({ n: 'puff' + (Math.random() * 3 | 0), x: e.rx - e.dir * .6, z: e.rz + .5, y: -.4, vx: -e.dir * 1.2, vy: 1.2, vz: 0, t: 0, L: .45, s: .42, g: 3, a: .8, r: .72, gg: .88, b: .95 }); else this.puff(e.rx - e.dir * (big ? big * .5 : .6), e.rz + .2, (big ? .6 : .42) * (e.mv === 2 ? 1.5 : 1), 1); g.step?.(e, swim); }
  }
  /** Чернильное пятно на боку и капли: видно и в мире, и на листе. */
  inkOn(e, y, sp, key, k = 1, x = e.rx, z = e.rz) { const h = { bear: 3.4, heron: 5.2, wolf: 2.7 }[e.kind] || 2.1; sp.add('mark', x, z, { y: y + h * k, s: .8 * k, rot: e.id, key }); if (k === 1 && Math.random() < .05) this.fx.push({ n: 'blot' + (Math.random() * 3 | 0), x, z, y: y + h, vx: 0, vy: 0, vz: 0, t: 0, L: .8, s: .13, g: 14, a: 1, land: 1 }); }

  /** Колокольчик или камень. Горит тот, что нужен сейчас. */
  spot(c, dt, g, sp, fl, shade, S, occ, blot) {
    c.rx = damp(c.rx, c.x, 5, dt); c.rz = damp(c.rz, c.z, 5, dt); if (blot(c.rx, c.rz)) return; const y = S.y(c.rx, c.rz), t = this.t, bell = g.rite === 'bells', on = c.s > 0; c.sw = damp(c.sw || 0, c.s === 2 ? 1 : 0, 3, dt); shade(c.rx, c.rz, bell ? 1.8 : 3, .4, y);
    if (on) { sp.add('glow', c.rx, c.rz, { y: y + (bell ? 3.6 : 4.2), s: (bell ? 5.4 : 7) + Math.sin(t * 2.4 + c.i) * .5, a: c.s === 2 ? .75 : .42, r: bell ? 1 : .62, g: bell ? .72 : .4, b: bell ? .28 : 1, far: 1 }); if (Math.random() < dt * 4) this.fx.push({ n: 'glow', x: c.rx + (Math.random() - .5) * 5, z: c.rz + .4, y: y + 1, vx: 0, vy: 2 + Math.random() * 3, vz: 0, t: 0, L: 1.3, s: .17, g: 0, a: 1, r: bell ? 1 : .7, gg: bell ? .8 : .5, b: bell ? .4 : 1 }); }
    sp.add(bell ? 'rbell' : 'menhir', c.rx, c.rz, { y, far: 1, a: on || g.role === 'carto' ? occ(c.rx, c.rz, 4, 9) : .55 * occ(c.rx, c.rz, 4, 9), rot: bell ? Math.sin(t * 13) * .11 * c.sw : 0, key: .1 }); if (bell && c.sw > .3 && (c.wv = (c.wv || 0) - dt) < 0) { c.wv = .7; this.ring(c.rx, c.rz, 7); }
    // места вокруг камня: сколько нужно и сколько уже стоит
    if (!bell && on) { const [n, N] = g.seats || [0, 1]; for (let i = 0; i < N; i++) { const u = i / N * 6.283 + 1.57, f = i < n; fl.add('ripple', c.rx + Math.cos(u) * 4.6, c.rz + Math.sin(u) * 3.4, { flat: 1, y: y + .14, s: 1.5 + (f ? 0 : Math.sin(t * 4 + i) * .14), a: f ? 1 : .55, r: f ? 1.5 : 1, g: f ? 1.6 : 1, b: f ? .5 : 1 }); } if (g.part > 0) fl.add('ripple', c.rx, c.rz, { flat: 1, y: y + .16, s: 8.5 - 4 * g.part, a: .3 + .7 * g.part }); }
  }

  /** Вороны, языки, следы, дождь и свет фонаря. */
  extras(dt, g, sp, fl, shade, S, cx, cz, hw) {
    const t = this.t; for (const b of [...g.birds.values(), ...(g.bird && !g.free ? [g.bird] : [])]) { this.raven(b, dt); const y = S.y(b.rx, b.rz) + 9 + Math.sin(t * 2 + b.rx * .1) * .6; shade(b.rx, b.rz, 1.5, .3); sp.add('raven' + [0, 1, 2, 3][Math.floor(b.ph) % 4], b.rx, b.rz, { y, sx: b.turn || 1, key: 6, far: 1 }); if (b.c !== undefined) sp.add('soul' + b.c, b.rx, b.rz, { y: y + 4.4, s: .36, a: .8, key: 7, far: 1 }); }
    for (let i = this.licks.length - 1; i >= 0; i--) { const l = this.licks[i], e = l.e; l.t += dt; if (l.t > .45) { this.licks.splice(i, 1); continue; } const L = Math.sin(l.t / .45 * Math.PI) * 11, y = S.y(e.rx, e.rz) + 2.7; for (let k = 0; k <= L; k += .55) sp.add('glow', e.rx + e.dir * (1 + k), e.rz + .1, { y: y + Math.sin(k * .3) * .5, s: k + .55 > L ? 1.1 : .6, a: 1, r: 1, g: .25, b: .42, key: 2 }); }
    for (const k of g.traps) if (Math.abs(k.x - cx) < hw + 4 && Math.abs(k.z - cz) < 44) { const y = S.y(k.x, k.z); shade(k.x, k.z, 2, .4, y); sp.add(k.shut ? 'trap1' : 'trap0', k.x, k.z, { y: y + (k.shut ? 0 : -.3), key: k.shut ? .6 : -.4, s: Math.min(1, .3 + k.t * 2) * (k.shut ? 1 + Math.sin(t * 30) * .03 : 1) }); }
    // фонарь спускается с неба, и всё зверьё идёт на свет
    if (g.lure) { const q = g.lure, k = Math.min(1, (q.T - q.t) * 2, q.t * 1.6), y = S.y(q.x, q.z); fl.add('glow', q.x, q.z, { flat: 1, y: y + .1, s: 26 * k, sy: 20 * k, a: .8 * k, r: 1, g: .72, b: .3, key: 2 }); shade(q.x, q.z, 2.6, .35 * k, y); sp.add('lantern', q.x, q.z, { y: y + 2 + (1 - k) * 24 + Math.sin(t * 2) * .3, rot: Math.sin(t * 1.6) * .06, key: 1.4, far: 1 }); sp.add('glow', q.x, q.z, { y: y + 6 + (1 - k) * 24, s: 7 + Math.sin(t * 9) * .5, a: .6 * k, r: 1, g: .75, b: .35, key: 1.5, far: 1 }); }
    const life = g.law === 'rain' ? 16 : 14; for (const q of this.tracks) if (Math.abs(q.x - cx) < hw && Math.abs(q.z - cz) < 40) fl.add('track' + q.k, q.x, q.z, { flat: 1, y: S.y(q.x, q.z) + .07, s: q.s, rot: q.rot, a: .75 * Math.min(1, (life - q.t) / 4), key: 1 });
    if (g.law === 'rain') { for (let i = 0; i < 260; i++) { const x = cx - hw + hash2(i, 1) * hw * 2, z = cz - 38 + hash2(i, 2) * 62, k = (t * (1.5 + hash2(i, 3) * .5) + hash2(i, 4)) % 1; sp.add('shadow', x - k * 1.5, z, { y: 26 * (1 - k), s: .13, sy: 1.5, a: .85, rot: -.06, key: 0, far: 1 }); } if (Math.random() < dt * 30) { const x = cx + (Math.random() - .5) * hw * 1.6, z = cz + (Math.random() - .5) * 40; this.fx.push({ n: 'ripple', x, z, y: S.y(x, z) + .1, vx: 0, vy: 0, vz: 0, t: 0, L: .5, s: .7, grow: 1, fl: 1, a: .5, g: 0 }); } }
    const q = g.host; if (q && !g.over) { const c = rgb(SOUL_COL[g.self?.c || 0]); fl.add('glow', q.rx, q.rz, { flat: 1, y: S.y(q.rx, q.rz) + .11, s: (RAD[q.kind] || 1.6) * 1.25, sy: 1.2, a: .42 + Math.sin(t * 4) * .1, r: c[0], g: c[1], b: c[2], key: 2.5 }); }
  }
  raven(b, dt) { b.ph += dt * 9; if (!b.own) { b.rx = damp(b.rx, b.x, 9, dt); b.rz = damp(b.rz, b.z, 9, dt); } b.turn = damp(b.turn || 1, b.dir, 8, dt); }
  /** Следы оставляют все. Видны они под дождём и Следопыту. */
  trackStep(dt, g) {
    const life = g.law === 'rain' ? 16 : 14, T = this.tracks; if (g.over || (g.law !== 'rain' && !(g.role === 'carto' && g.hunts === 'tracker'))) { T.length = 0; return; } for (const q of T) q.t += dt; let n = 0; while (n < T.length && T[n].t > life) n++; if (n) T.splice(0, n);
    for (const e of g.ents.values()) { if (e.f & (FLY | DIG)) { e.tx = undefined; continue; } if (e.tx === undefined) { e.tx = e.rx; e.tz = e.rz; continue; } const d = dist(e.tx, e.tz, e.rx, e.rz), st = e.mv === 2 ? 3 : RAD[e.kind] ? 2.7 : 1.9; if (d > 12) { e.tx = e.rx; e.tz = e.rz; continue; } if (d < st) continue; const dx = (e.rx - e.tx) / d, dz = (e.rz - e.tz) / d, s = e.side = -(e.side || 1); T.push({ x: e.rx - dz * .45 * s, z: e.rz + dx * .45 * s, dx, dz, rot: Math.atan2(-dx, -dz), k: e.kind === 'heron' ? 1 : e.kind === 'toad' ? 2 : 0, s: { bear: 1.9, wolf: 1.35, heron: 1.5 }[e.kind] || 1, run: e.mv === 2, t: 0 }); e.tx = e.rx; e.tz = e.rz; }
  }
  /** Рука висит над тем местом, куда смотрит Картограф, и опускается, когда бьёт или рисует. */
  handStep(dt, g) {
    const h = this.h; h.on = Math.max(0, h.on - dt); h.stay = Math.max(0, (h.stay || 0) - dt); const a = this.aims[0]; if (this.mode === 'map') { if (h.path.length > 400) h.path = []; for (const q of this.aims) q.t += dt; this.aims = this.aims.filter(q => q.t < AIM_T + .5); for (const f of this.fists) f.t += dt; this.fists = this.fists.filter(f => f.t < RAISE_T + 1.3); return; }
    if (h.path.length) { h.on = Math.max(h.on, .35); let m = 58 * dt + h.path.length * .03; while (m > 0 && h.path.length) { const [x, z] = h.path, d = dist(h.x, h.z, x, z); if (d <= m) { h.x = x; h.z = z; h.path.splice(0, 2); m -= d; } else { h.x += (x - h.x) / d * m; h.z += (z - h.z) / d * m; m = 0; } } if (h.lift < .2 && Math.random() < dt * 26) this.splat(h.x, h.z, .55, 1); h.lift = damp(h.lift, 0, 9, dt); return; }
    if (h.stay > 0 || h.on > 0) return; if (a) { h.x = damp(h.x, a.x, 9, dt); h.z = damp(h.z, a.z, 9, dt); h.lift = a.t < AIM_T * .72 ? damp(h.lift, .62, 6, dt) : damp(h.lift, 0, 26, dt); return; }
    const t = g.gaze || [h.x, h.z]; h.x = damp(h.x, t[0], 1.7, dt); h.z = damp(h.z, t[1], 1.7, dt); h.lift = damp(h.lift, this.fists.length || !g.gaze ? 1 : .44, 3.4, dt);
  }
  handDraw(sp, fl, S, g) { const h = this.h; if (h.lift > .985) return; const y0 = Math.max(0, S.y(h.x, h.z)), y = y0 + h.lift * h.lift * 46, j = h.path.length ? Math.sin(this.t * 31) * .035 : Math.sin(this.t * 1.7) * .02; fl.add('shadow', h.x + 1 + h.lift * 3, h.z + .5, { flat: 1, y: S.y(h.x, h.z) + .07, s: 2.4 + h.lift * 9, sy: 1.1 + h.lift * 4, a: .5 * (1 - h.lift * .7) }); const e = this.uni.uEye.value, near = clamp(1 - dist(e.x, e.z, h.x + 3, h.z) / 13, 0, 1); sp.add('hand', h.x, h.z, { y, s: .6, rot: .10 + j + h.lift * .12, a: Math.min(1, (1 - h.lift) * 3) * (1 - .45 * near * h.lift * 2), key: 3, far: 1 }); }
  fxStep(dt, sp, fl, S) { const A = this.fx; for (let i = A.length - 1; i >= 0; i--) { const f = A[i]; f.t += dt; if (f.t > f.L) { A[i] = A[A.length - 1]; A.pop(); continue; } f.vy -= (f.g || 0) * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; const k = f.t / f.L; if (!f.grow && f.land && f.y < S.y(f.x, f.z) + .08) { f.vx = f.vy = f.vz = f.g = 0; f.y = S.y(f.x, f.z) + .08; f.fl = 1; } sp.add(f.n, f.x, f.z, { y: f.y, s: f.s * (f.grow ? .1 + .9 * Math.sqrt(k) : f.n[0] === 'p' && !f.spin ? .6 + k * .9 : 1), flat: f.fl, a: f.a * (1 - k * k), rot: (f.spin || 0) * f.t, r: f.r ?? 1, g: f.gg ?? 1, b: f.b ?? 1, key: .6 }); } }

  drawMap(dt, g) {
    const U = this.uni, S = this.sheet, L = this.w.land, fl = this.mflat, sp = this.msp, t = this.t; U.uMap.value = 1; U.uVeil.value = 0; U.uUp.value.set(0, 0, -1); this.R.setClearColor(0, 0); fl.begin(); sp.begin(); const p = U.uBlot.value, blot = (x, z) => p - L.fallAt(x, z) > -.004;
    const Q = (x, z) => this.turn(x, z), [fx, fz] = this.flip;
    S.each(S.trees, 0, 0, W, H, (o, k) => { if (!blot(o.x, o.z)) { const [x, z] = Q(o.x, o.z); sp.add(o.k, x, z + 1, { s: o.s * k * .74, sx: o.f }); } });
    S.each(S.mounts, 0, 0, W, H, (o, k) => { if (!blot(o.x, o.z)) { const [x, z] = Q(o.x, o.z); sp.add(o.k, x, z + 2, { s: o.s * k * .74, sx: o.f, key: 1 }); } });
    for (const m of this.w.marks) if (!blot(m.x, m.z)) { const [x, z] = Q(m.x, m.z); sp.add('sign' + m.sign, x, z, { s: 1.15, key: g.over ? 40 : -300, a: g.over ? 1 : .9 }); if (g.over) sp.add(m.kind, x + 7, z + 7, { s: .8, key: 2 }); }
    if (g.over && g.rite !== 'crystals' && g.rite !== 'herd') for (const c of this.w.crystals) { const [x, z] = Q(c.x, c.z); sp.add(g.rite === 'bells' ? 'rbell' : 'menhir', x, z + 2, { s: 1, key: 2 }); }
    if (g.portal || g.over) { const a = this.w.altar, [x, z] = Q(a.x, a.z); fl.add('shadow', x, z, { flat: 1, s: 6, sy: 2.2, a: .3 }); sp.add('altar', x, z + 2, { s: 1.1, key: 2 }); if (g.portal && !g.over) for (let k = 0; k < 4; k++) sp.add('glow', x, z - k * 3, { s: 8 - k + Math.sin(t * 5 + k), a: .4, r: .75, g: .6, b: 1, key: 60 }); }
    // звери: просто звери. Кто из них с душой, лист не знает
    const zs = 1.55 / Math.pow(this.zoom, .42), night = g.law === 'night' && !g.over, scent = g.hunts === 'tracker' && !g.over, pen = g.pen ? Q(g.pen.x, g.pen.z) : [W / 2, H / 2], LR = 30, target = g.over ? null : g.locked; { const q = U.uLamp.value; q.set(damp(q.x, pen[0], 14, dt), damp(q.y, pen[1], 14, dt), LR, damp(q.w, night ? .86 : 0, 3, dt)); }
    for (const k of g.traps) { const [x, z] = Q(k.x, k.z); sp.add(k.shut ? 'trap1' : 'trap0', x, z + .8, { s: zs * .75, key: k.shut ? 8 : -100 }); }
    if (g.lure) { const [x, z] = Q(g.lure.x, g.lure.z), k = Math.min(1, (g.lure.T - g.lure.t) * 2, g.lure.t * 1.6); fl.add('glow', x, z, { flat: 1, s: 30, a: .5 * k, r: 1, g: .7, b: .25 }); sp.add('lantern', x, z + 1 - (1 - k) * 12, { s: .95 * zs, rot: Math.sin(t * 2) * .06, a: k, key: 201 }); sp.add('glow', x, z - 5, { s: 11 + Math.sin(t * 9), a: .35 * k, r: 1, g: .7, b: .3, key: 200 }); }
    if (target) { const [x, z] = Q(target.rx, target.rz); sp.add('ripple', x, z - 1, { s: 3.4 + Math.sin(t * 9) * .3, r: 1.5, g: .3, b: .22, key: 95 }); }
    const life = g.law === 'rain' ? 16 : 14; if (this.tracks.length) for (const q of this.tracks) { const [x, z] = Q(q.x, q.z), dx = fx ? -q.dx : q.dx, dz = fz ? -q.dz : q.dz; sp.add('track' + q.k, x, z, { s: q.s * zs * (scent ? 1.3 : 1.2) * (q.run ? 1.25 : 1), rot: Math.atan2(-dx, -dz), a: (q.run ? 1 : .8) * Math.min(1, (life - q.t) / 3.5), key: -200 }); }
    for (const b of g.birds.values()) { this.raven(b, dt); const [x, z] = Q(b.rx, b.rz); fl.add('shadow', x, z + 2, { flat: 1, s: 1.6 * zs, sy: .6 * zs, a: .3 }); sp.add('raven' + Math.floor(b.ph) % 4, x, z - 2, { s: zs * .9, sx: (b.turn || 1) * (fx ? -1 : 1), key: 300 }); }
    if (this.leavesMap) { const l = this.leavesMap; l.t -= dt; if (l.t <= 0) this.leavesMap = null; }
    for (const e of g.ents.values()) { this.ease(e, dt, false); const [x, z] = Q(e.rx, e.rz), fr = this.pose(e, dt), big = RAD[e.kind], ink = e.f & INK, vis = e.a * (1 - e.sunk), dark = night && dist(x, z, ...pen) > LR * .8, up = (e.arc + e.h * 7) * .5; if (vis < .02) continue; if (ink) this.inkOn(e, 0, sp, 6, zs * .62, x, z + .5 - up);
      if (dark) { for (const s of [-1, 1]) { sp.add('glow', x + s * .62 * zs, z - (big ? 2.6 : 2) * zs - up, { s: 1.25 * zs, a: .8 * vis, r: 1, g: .72, b: .2, key: 90 }); sp.add('glow', x + s * .62 * zs, z - (big ? 2.6 : 2) * zs - up, { s: .5 * zs, a: vis, r: 1, g: 1, b: .7, key: 91 }); } if (!ink) continue; }
      if (up > .3) { fl.add('shadow', x, z, { flat: 1, s: 1.6 * zs, sy: .6 * zs, a: .3 }); sp.add(fr, x, z + .5 - up, { s: zs * .8, sx: (Math.abs(e.turn) < .15 ? .15 : e.turn) * (fx ? -1 : 1), a: vis, key: 9 }); continue; } fl.add('shadow', x, z, { flat: 1, s: (big ? 2.7 : 1.7) * zs, sy: .75 * zs, a: .4 * vis }); sp.add(fr, x, z + .5, { s: zs * (big ? .82 : 1), sx: (Math.abs(e.turn) < .15 ? .15 : e.turn) * (fx ? -1 : 1), a: vis, key: 3 }); }
    sp.add('rose', this.rose[1], this.rose[2], { s: 27, a: .8, key: -500 });
    for (const q of this.aims) { if (q.e && g.ents.has(q.e.id) && q.t < AIM_T) { q.x = q.e.rx; q.z = q.e.rz; } const [x, z] = Q(q.x, q.z), k = clamp(q.t / AIM_T, 0, 1), y = Math.pow(1 - k, 2) * 14; sp.add('glow', x, z, { s: 6, a: .5 * k, r: 1, g: .1, b: .1, key: 500 }); sp.add('hand', x, z - y, { s: .6 / Math.pow(this.zoom, .3), rot: .08, key: 901 }); }
    for (const f of this.fists) { const [x, z] = Q(f.x, f.z), k = f.t < RAISE_T ? 1 - Math.pow(f.t / RAISE_T, 3) : clamp((f.t - RAISE_T - .45) / .85, 0, 1) ** 2; sp.add('fist', x, z - k * 40, { s: .62, a: 1 - k * .5, key: 902 }); }
    if (g.pen && !this.aims.length && !g.over) { const q = g.pen, [x, z] = Q(q.x, q.z), zz = Math.pow(this.zoom, .45); if (g.tool === 'stomp') sp.add('fist', x, z - 7 / zz, { s: .42 / zz, a: q.in ? .95 : 0, key: 900 }); else if (g.tool === 'trap') sp.add('trap0', x, z + 1, { s: 1.5 / zz, a: q.in ? .9 : 0, key: 900 }); else if (g.tool === 'lure') sp.add('lantern', x, z + 2, { s: 1 / zz, a: q.in ? .95 : 0, rot: Math.sin(t * 2) * .08, key: 900 }); else if (g.tool === 'mark') sp.add('mark', x, z, { s: 1.5 / zz, a: q.in ? .85 : 0, rot: t * .4, key: 900 }); else sp.add('hand', x, z - (g.tool === 'strike' ? 3 / zz : 0), { s: .62 / zz, rot: .06 + (q.down ? Math.sin(t * 30) * .03 : .05), a: q.in ? .95 : 0, key: 900 }); }
    fl.end(); sp.end(); this.R.render(this.mscene, this.mcam);
  }
}
