// Сцена: камера, существа, эффекты, исполинское перо. Два взгляда на один лист: «в мире» и «на столе».
import * as T from '../vendor/three.js';
import { W, H, WATER, MOUNT, FOREST, clamp, dist, TOOLS, FIRE_LIFE } from './shared/const.js';
import { makeUniforms, makeGround, makeSheet, Sprites, Sheet, SPR, META, PAR } from './gfx.js';

const PITCH = .80, FOV = 36; const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const HERO_COL = { fox: '#c8842a', badger: '#2f5a80', hare: '#b03a2a', toad: '#8a3a58', hedgehog: '#6f5a34' };

export class Stage {
  constructor(canvas) {
    this.cv = canvas; const R = this.R = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); R.outputColorSpace = T.LinearSRGBColorSpace; R.toneMapping = T.NoToneMapping; R.setClearColor(0, 0);
    this.uni = makeUniforms(); this.cam = new T.PerspectiveCamera(FOV, 1, 4, 260); this.mcam = new T.OrthographicCamera(0, 1, 1, 0, -200, 200); this.scene = new T.Scene(); this.mscene = new T.Scene(); this.ground = makeGround(this.uni); this.scene.add(this.ground); this.paper = makeSheet(this.uni); this.mscene.add(this.paper);
    this.flat = new Sprites(this.uni, 2600); this.sp = new Sprites(this.uni, 5200); this.flat.mesh.renderOrder = 1; this.sp.mesh.renderOrder = 2; this.scene.add(this.flat.mesh, this.sp.mesh); this.mflat = new Sprites(this.uni, 1600); this.msp = new Sprites(this.uni, 8000); this.mflat.mesh.renderOrder = 1; this.msp.mesh.renderOrder = 2; this.msp.mat.depthTest = this.mflat.mat.depthTest = this.flat.mat.depthTest = false; this.mscene.add(this.mflat.mesh, this.msp.mesh);
    this.fx = []; this.look = { x: W / 2, z: H / 2 }; this.dist = 46; this.shake = 0; this.t = 0; this.q = { x: 0, z: 0, on: 0, a: 0, tx: 0, tz: 0, path: [], lift: 1, tool: 'road' }; this.roads = []; this.scale = 1; this.slow = 0; this.mode = 'walk'; this.flip = [0, 0]; this.intro = 0; this.pad = [0, 0, 0, 0]; this.v3 = new T.Vector3(); this.lock = /[?&]q=/.test(location.search); this.resize();
  }
  world(w) { this.sheet?.dispose(); this.w = w; this.sheet = new Sheet(w, this.uni); this.intro = 5; const busy = [w.altar, ...w.shards, ...w.marks].map(q => { const [x, z] = this.turn(q.x, q.z); return { x, z }; }); this.rose = [[21, 21], [219, 21], [21, 139], [219, 139]].map(([x, z]) => [Math.min(...busy.map(b => dist(b.x, b.z, x, z))), x, z]).sort((a, b) => b[0] - a[0])[0]; this.fx.length = 0; this.roads = []; this.q.path = []; this.q.on = 0; this.look.x = w.altar.x; this.look.z = w.altar.z; this.uni.uBlot.value = 0; this.sheet.onGrow = o => { if (this.mode !== 'map' && dist(o.x, o.z, this.look.x, this.look.z) < 40) this.puff(o.x, o.z + .3, o.k.startsWith('mount') ? 1.7 : .7, 1); }; }
  resize() {
    const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, 2) * this.scale; this.R.setPixelRatio(pr); this.R.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.fit(); this.vw = w; this.vh = h;
  }
  /** Вписать карту между панелями: [слева, сверху, справа, снизу] в пикселях. */
  fit(pad = this.pad) {
    this.pad = pad; const w = innerWidth, h = innerHeight, aw = w - pad[0] - pad[2], ah = h - pad[1] - pad[3], s = Math.min(aw / PAR.w, ah / PAR.h), k = s * PAR.u, ox = pad[0] + (aw - PAR.w * s) / 2 + PAR.m * s, oy = pad[1] + (ah - PAR.h * s) / 2 + PAR.m * s; this.map = { k, ox, oy, s, w: PAR.w * s, h: PAR.h * s, x: ox - PAR.m * s, y: oy - PAR.m * s };
    const c = this.mcam; c.left = -ox / k; c.right = (w - ox) / k; c.top = oy / k; c.bottom = -(h - oy) / k; c.near = -300; c.far = 300; c.position.set(0, 0, 0); c.up.set(0, 0, -1); c.lookAt(0, -1, 0); c.updateProjectionMatrix();
  }
  toMap(px, py) { return this.turn((px - this.map.ox) / this.map.k, (py - this.map.oy) / this.map.k); }
  /** Лист картографа перевёрнут: перевод точки туда и обратно одинаков. */
  turn(x, z) { const [a, b] = this.flip; return [a ? W - x : x, b ? H - z : z]; }
  setFlip(f) { this.flip = f; this.uni.uFlip.value.set(f[0], f[1]); }
  /** Экранная точка над существом. */
  screen(x, y, z) { const v = this.v3.set(x, y, z).project(this.cam); return [(v.x * .5 + .5) * this.vw, (-v.y * .5 + .5) * this.vh, v.z < 1]; }

  puff(x, z, s = 1, n = 3, tint) { for (let i = 0; i < n; i++) this.fx.push({ n: 'puff' + (Math.random() * 3 | 0), x: x + (Math.random() - .5) * s, z: z + (Math.random() - .5) * s * .6, y: this.sheet.y(x, z) + .2, vx: (Math.random() - .5) * 2.4 * s, vy: 1.2 + Math.random(), vz: 0, t: 0, L: .55 + Math.random() * .35, s: s * (.4 + Math.random() * .3), g: 0, r: tint?.[0] ?? 1, gg: tint?.[1] ?? 1, b: tint?.[2] ?? 1, a: .8 }); }
  splat(x, z, s = .5, n = 5) { for (let i = 0; i < n; i++) this.fx.push({ n: 'blot' + (Math.random() * 3 | 0), x, z, y: this.sheet.y(x, z) + 1, vx: (Math.random() - .5) * 11, vy: 4 + Math.random() * 6, vz: (Math.random() - .5) * 8, t: 0, L: .5 + Math.random() * .4, s: s * (.12 + Math.random() * .3), g: 22, a: 1, land: 1 }); }
  leaves(x, z, n = 6) { for (let i = 0; i < n; i++) this.fx.push({ n: 'prop' + [2, 13][i % 2], x, z, y: this.sheet.y(x, z) + 2, vx: (Math.random() - .5) * 8, vy: 4 + Math.random() * 4, vz: (Math.random() - .5) * 6, t: 0, L: .8, s: .28, g: 14, a: 1, spin: 6 }); }

  /** Мазок картографа: перо летит вдоль пути, дорога и мосты запоминаются. */
  stroke(tool, pts, own) { const q = this.q; q.tool = tool; q.on = 1.1; if (!own) { for (let i = 0; i < pts.length; i += 2) q.path.push(pts[i], pts[i + 1]); if (q.lift > .9) { q.x = pts[0]; q.z = pts[1]; } } else { q.x = pts[pts.length - 2]; q.z = pts[pts.length - 1]; } if (tool === 'road') { for (let i = 0; i + 3 < pts.length; i += 2) this.addRoad(pts[i], pts[i + 1], pts[i + 2], pts[i + 3]); } }
  addRoad(x0, z0, x1, z1) { const L = dist(x0, z0, x1, z1), n = Math.max(1, Math.round(L / 1.05)), a = Math.atan2(z1 - z0, x1 - x0); for (let i = 0; i < n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; const p = this.roads[this.roads.length - 1]; if (p && dist(p.x, p.z, x, z) < .8) continue; this.roads.push({ x, z, a, k: this.roads.length % 3, r: (Math.random() - .5) * .14 }); } }

  frame(dt, g) {
    if (!this.sheet) return; dt = Math.min(dt, .1); this.t += dt; const U = this.uni; U.uTime.value = this.t % 1000; const S = this.sheet; S.update(dt); U.uBlot.value = damp(U.uBlot.value, g.blot, 2.5, dt); const p = U.uBlot.value; U.uDusk.value = damp(U.uDusk.value, clamp(p * 1.05, 0, 1), 1, dt);
    const F = [...g.fires.values()].slice(-7); for (let i = 0; i < 8; i++) { const f = F[i], v = U.uFires.value[i]; if (f) v.set(f.x, f.z, Math.min(1, f.t / 4) * .85, 0); else v.set(-999, -999, 0, 0); } if (F.length < 8) { const a = this.w.altar; U.uFires.value[7].set(a.x, a.z, .28 + .2 * g.done, 0); }
    if (this.mode === 'map') this.drawMap(dt, g); else this.drawWorld(dt, g);
    // просели кадры — понижаем разрешение, а не красоту
    if (dt > .030) this.slow += dt; else this.slow = Math.max(0, this.slow - dt * .7); if (this.slow > 2.2 && this.scale > (this.mode === 'map' ? .75 : .55) && !this.lock && !document.hidden) { this.scale *= .82; this.slow = 0; this.resize(); }
  }

  drawWorld(dt, g) {
    const U = this.uni, S = this.sheet, L = this.w.land, fl = this.flat, sp = this.sp, me = g.focus(), t = this.t; U.uMap.value = 0; U.uVeil.value = g.free ? 0 : 1;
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
    { const a = this.w.altar, y = S.y(a.x, a.z); shade(a.x, a.z, 6.5, .34, y); sp.add('altar', a.x, a.z, { y, far: 1, a: occ(a.x, a.z, 7, 9) }); sp.add('glow', a.x, a.z, { y: y + 4.6, s: 4.5 + 2 * g.done + Math.sin(t * 1.7) * .4, a: .16 + .12 * g.done, r: 1, g: .74, b: .3, key: .1 }); let i = 0; for (const s of g.shards) if (s.done) { const q = t * .7 + s.i * 2.094, x = a.x + Math.cos(q) * 2.6, z = a.z + Math.sin(q) * .8; sp.add('shard' + s.i, x, z, { y: y + 5.6 + Math.sin(t * 2 + s.i) * .35, rot: Math.sin(t + s.i) * .2, key: 1.5 }); i++; } }
    // дорога: над водой ложатся доски
    for (const r of this.roads) if (r.x > x0 && r.x < x1 && r.z > z0 && r.z < z1 && L.roadAt(r.x, r.z) && S.bil(0, r.x, r.z) > .34 && !blot(r.x, r.z)) fl.add('plank' + r.k, r.x, r.z, { flat: 1, y: .22, rot: -(r.a + Math.PI / 2) + r.r, s: 1, key: 2 });
    for (const o of g.pots.values()) if (o.on) { const y = S.y(o.x, o.z); shade(o.x, o.z, .8, .4, y); sp.add('glow', o.x, o.z, { y: y + .9, s: 1.9, a: .22, r: .45, g: .6, b: 1 }); sp.add('ink', o.x, o.z, { y: y + .12 + Math.abs(Math.sin(t * 2.2 + o.id)) * .22, rot: Math.sin(t * 2.2 + o.id) * .07 }); }
    for (const f of g.fires.values()) { const y = S.y(f.x, f.z), k = Math.min(1, f.t / 5, (FIRE_LIFE - f.t) * 3 + .2); sp.add('glow', f.x, f.z, { y: y + 1.6, s: 7 + Math.sin(t * 11 + f.x) * .4, a: .34 * k, r: 1, g: .5, b: .16, key: -.1 }); sp.add('fire' + (Math.floor(t * 9 + f.x) % 6), f.x, f.z, { y, s: .55 + .55 * k }); if (Math.random() < dt * 5) this.fx.push({ n: 'glow', x: f.x + (Math.random() - .5), z: f.z, y: y + 2, vx: (Math.random() - .5) * 1.5, vy: 3 + Math.random() * 2, vz: 0, t: 0, L: 1.3, s: .16, g: -1, a: 1, r: 1, gg: .6, b: .2 }); }
    for (const s of g.shards) if (!s.done && !s.by) { const y = S.y(s.x, s.z); s.rx = damp(s.rx ?? s.x, s.x, 5, dt); s.rz = damp(s.rz ?? s.z, s.z, 5, dt); shade(s.rx, s.rz, .9, .4, y); sp.add('glow', s.rx, s.rz, { y: y + 1.6, s: 3.4 + Math.sin(t * 3) * .3, a: .42, r: 1, g: .72, b: .26 }); sp.add('shard' + s.i, s.rx, s.rz, { y: y + .7 + Math.sin(t * 2.4) * .25, rot: Math.sin(t * 1.6) * .12 }); }
    for (const e of g.heroes.values()) if (e.x > -20) this.hero(e, dt, g, sp, shade, S);
    for (const b of g.beasts.values()) this.beast(b, dt, g, sp, shade, S);
    // ворон с запиской улетает от путника
    for (let i = g.ravens.length - 1; i >= 0; i--) { const r = g.ravens[i]; r.t += dt; const q = r.t; if (q > 3.4) { g.ravens.splice(i, 1); continue; } const x = r.x + r.d * (q * q * 3.2 + q * 1.5), y = r.y + 3.5 + q * 3.4 + q * q * 1.4; sp.add('raven' + (Math.floor(q * 11) % 4), x, r.z, { y, sx: r.d, s: Math.min(1, q * 4), rot: r.d * .22, key: 30 }); }
    this.quillStep(dt); this.quillDraw(sp, S);
    // сам Картограф нависает по ту сторону листа: его видно в начале и пока он рисует
    this.intro = Math.max(0, this.intro - dt); this.gaze = Math.max(.15 * (1 - this.q.lift), .85 * clamp((this.intro - 1.4) / 1.6, 0, 1)); this.gx = damp(this.gx || 0, clamp((this.q.x - cx) / 40, -1, 1) * (1 - this.q.lift), 2, dt);
    this.fxStep(dt, sp, fl, S); fl.end(); sp.end(); this.R.render(this.scene, this.cam);
  }
  sky(g) { const d = this.uni.uDusk.value, k = d * d; this.R.setClearColor(new T.Color(.957 - .3 * k, .905 - .32 * k, .785 - .22 * k), 1); }

  hero(e, dt, g, sp, shade, S) {
    const own = e.id === g.me; if (!own) { const d = dist(e.rx, e.rz, e.x, e.z); if (d > 12) { e.rx = e.x; e.rz = e.z; } e.rx = damp(e.rx, e.x, 13, dt); e.rz = damp(e.rz, e.z, 13, dt); } else { e.rx = e.x; e.rz = e.z; }
    const an = META.anim[e.hero], w = S.bil(0, e.rx, e.rz), rd = this.w.land.roadAt(e.rx, e.rz), swim = w > .55 && !rd; e.turn = damp(e.turn ?? e.dir, e.dir, 16, dt); let y = rd && w > .34 ? .3 : S.y(e.rx, e.rz); if (e.hop > 0) { e.hop -= dt; const k = 1 - e.hop / .55; y += Math.sin(Math.max(0, k) * Math.PI) * (e.hopH || 5); }
    e.ph = (e.ph || 0) + dt * (e.mv ? (rd ? 13.5 : swim ? 6 : 11) : 5.5); let set = e.down ? an.down : e.cheer > 0 ? an.cheer : e.carry >= 0 ? (e.mv ? an.carry : [an.carry[0]]) : e.mv ? an.walk : an.idle; if (e.cheer > 0) e.cheer -= dt; const n = set[Math.floor(e.ph) % set.length], fr = e.hero + n; if (!swim) shade(e.rx, e.rz, 1.35, .42, rd && w > .34 ? .3 : S.y(e.rx, e.rz));
    const bl = e.inv > 0 && Math.sin(this.t * 26) > .2 ? .55 : 0; e.inv = Math.max(0, (e.inv || 0) - dt); if (swim) y -= 1.35; const s = 1.04;
    sp.add(fr, e.rx, e.rz, { y, s, sx: Math.abs(e.turn) < .12 ? .12 * Math.sign(e.turn || 1) : e.turn, rot: e.down ? 0 : e.mv ? -e.dir * .03 : 0, flash: bl, key: .3 });
    if (!g.free) sp.add(fr, e.rx, e.rz, { y, s, sx: Math.abs(e.turn) < .12 ? .12 * Math.sign(e.turn || 1) : e.turn, rot: e.down ? 0 : e.mv ? -e.dir * .03 : 0, a: own ? .5 : .3, flash: bl, key: 24 });   // просвечивает сквозь лес
    if (e.carry >= 0) { const k = e.turn; sp.add('glow', e.rx + 1.5 * k, e.rz, { y: y + 2, s: 2.4, a: .4, r: 1, g: .72, b: .26, key: .35 }); sp.add('shard' + e.carry, e.rx + 1.55 * k, e.rz, { y: y + .95 + Math.sin(e.ph) * .06, s: .82, rot: -.12 * k, key: .4 }); }
    if (e.down) sp.add(Math.sin(this.t * 7) > -.2 ? 'heart1' : 'heart0', e.rx, e.rz, { y: y + 4.2 + Math.sin(this.t * 3.5) * .25, s: 1.9 + .25 * Math.sin(this.t * 7), key: 26 });
    if (e.mv && !e.down && (e.dust = (e.dust || 0) - dt) < 0) { e.dust = swim ? .22 : .30; if (swim) this.fx.push({ n: 'puff' + (Math.random() * 3 | 0), x: e.rx - e.dir * .6, z: e.rz + .5, y: -.4, vx: -e.dir * 1.2, vy: 1.2, vz: 0, t: 0, L: .45, s: .42, g: 3, a: .8, r: .72, gg: .88, b: .95 }); else this.puff(e.rx - e.dir * .6, e.rz + .2, .42, 1); g.step?.(e, swim, rd && w > .34); }
  }
  beast(b, dt, g, sp, shade, S) {
    const d = dist(b.rx, b.rz, b.x, b.z); if (d > 16) { b.rx = b.x; b.rz = b.z; } b.rx = damp(b.rx, b.x, 11, dt); b.rz = damp(b.rz, b.z, 11, dt); const an = META.anim[b.kind], w = S.bil(0, b.rx, b.rz), rd = this.w.land.roadAt(b.rx, b.rz), deep = w > .55 && !rd; b.turn = damp(b.turn ?? b.dir, b.dir, 9, dt); let y = rd && w > .34 ? .3 : S.y(b.rx, b.rz); if (b.kind === 'heron' && this.w.land.at(b.rx, b.rz) === MOUNT) y += 3.5; b.ph = (b.ph || 0) + dt * (b.st === 1 ? (b.hot ? 11.5 : 6.5) * (b.kind === 'wolf' ? 1.15 : b.kind === 'heron' ? .8 : .85) : 3.4);
    let fr; if (b.st === 2) { b.at = (b.at || 0) + dt; fr = an.attack[b.at < .28 ? 0 : b.at < .45 ? 1 : 2]; } else { b.at = 0; const s = b.st === 1 ? an.walk : an.idle; fr = s[Math.floor(b.ph) % s.length]; } const R = { bear: 3.6, heron: 2.5, wolf: 2.6 }[b.kind]; if (!deep) shade(b.rx, b.rz, R, .42, y); if (deep) y -= b.kind === 'heron' ? .9 : 1.7;
    sp.add(b.kind + fr, b.rx, b.rz, { y, sx: Math.abs(b.turn) < .1 ? .1 * Math.sign(b.turn || 1) : b.turn, key: .2 });
    // над зверем висит его знак: только по нему картограф поймёт, чего тот боится
    b.bang = Math.max(0, (b.bang || 0) - dt); b.tg = damp(b.tg || 0, b.hot || b.bang > 0 ? 1.45 : .9, 7, dt); sp.add('tag' + this.w.bsign[b.kind], b.rx + b.turn * (b.kind === 'heron' ? 1.4 : .6), b.rz, { y: y + { bear: 8.8, heron: 12.4, wolf: 7.2 }[b.kind] + Math.sin(this.t * (b.hot ? 9 : 2) + b.id) * .16, s: b.tg * (1 + .35 * Math.max(0, b.bang - .9)), rot: Math.sin(this.t * (b.hot ? 11 : 1.6) + b.id) * .08, key: 12 });
    if (b.st === 1 && b.hot && (b.dust = (b.dust || 0) - dt) < 0) { b.dust = .2; this.puff(b.rx - b.dir * R * .6, b.rz + .3, .8, 1, deep ? [.72, .88, .95] : null); }
  }
  quillStep(dt) { const q = this.q; q.on = Math.max(0, q.on - dt); if (q.path.length) { q.on = Math.max(q.on, .5); const v = 58 * dt + q.path.length * .02; let m = v; while (m > 0 && q.path.length) { const [x, z] = q.path, d = dist(q.x, q.z, x, z); if (d <= m) { q.x = x; q.z = z; q.path.splice(0, 2); m -= d; } else { q.x += (x - q.x) / d * m; q.z += (z - q.z) / d * m; m = 0; } } if (q.lift < .2 && Math.random() < dt * 26 && this.mode !== 'map') this.splat(q.x, q.z, .55, 1); } q.lift = damp(q.lift, q.on > 0 ? 0 : 1, q.on > 0 ? 9 : 2.4, dt); }
  quillDraw(sp, S) { const q = this.q; if (q.lift > .985) return; const j = q.path.length ? Math.sin(this.t * 31) * .035 : 0, y = Math.max(0, S.y(q.x, q.z)) + q.lift * q.lift * 46; this.flat.add('shadow', q.x + 1.5 + q.lift * 8, q.z, { flat: 1, y: S.y(q.x, q.z) + .07, s: 2.4 + q.lift * 6, sy: 1.1 + q.lift * 2, a: .4 * (1 - q.lift) }); const e = this.uni.uEye.value, hide = clamp(1 - (Math.abs(e.x - q.x - 4) - 3) / 7, 0, 1) * clamp((q.z - e.z + 2) / 4, 0, 1) * clamp((26 - q.z + e.z) / 6, 0, 1); sp.add('hand', q.x, q.z, { y, s: .6, rot: .10 + j + q.lift * .3, a: Math.min(1, (1 - q.lift) * 2.5) * (1 - .62 * hide), key: 3 }); }
  fxStep(dt, sp, fl, S) { const A = this.fx; for (let i = A.length - 1; i >= 0; i--) { const f = A[i]; f.t += dt; if (f.t > f.L) { A[i] = A[A.length - 1]; A.pop(); continue; } f.vy -= (f.g || 0) * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; const k = f.t / f.L; if (f.land && f.y < S.y(f.x, f.z) + .08) { f.vx = f.vy = f.vz = f.g = 0; f.y = S.y(f.x, f.z) + .08; f.fl = 1; } sp.add(f.n, f.x, f.z, { y: f.y, s: f.s * (f.n[0] === 'p' && !f.spin ? .6 + k * .9 : 1), flat: f.fl, a: f.a * (1 - k * k), rot: (f.spin || 0) * f.t, r: f.r ?? 1, g: f.gg ?? 1, b: f.b ?? 1, key: .6 }); } }

  drawMap(dt, g) {
    const U = this.uni, S = this.sheet, L = this.w.land, fl = this.mflat, sp = this.msp, t = this.t; U.uMap.value = 1; U.uVeil.value = 0; U.uUp.value.set(0, 0, -1); this.R.setClearColor(0, 0); fl.begin(); sp.begin(); const p = U.uBlot.value, blot = (x, z) => p - L.fallAt(x, z) > -.004;
    const Q = (x, z) => this.turn(x, z), [fx, fz] = this.flip;
    S.each(S.trees, 0, 0, W, H, (o, k) => { if (!blot(o.x, o.z)) { const [x, z] = Q(o.x, o.z); sp.add(o.k, x, z + 1, { s: o.s * k * .74, sx: o.f }); } });
    S.each(S.mounts, 0, 0, W, H, (o, k) => { if (!blot(o.x, o.z)) { const [x, z] = Q(o.x, o.z); sp.add(o.k, x, z + 2, { s: o.s * k * .74, sx: o.f, key: 1 }); } });
    for (const r of this.roads) if (L.roadAt(r.x, r.z) && !blot(r.x, r.z) && S.bil(0, r.x, r.z) > .34) { const [x, z] = Q(r.x, r.z); fl.add('plank' + r.k, x, z, { flat: 1, rot: -(Math.atan2(Math.sin(r.a) * (fz ? -1 : 1), Math.cos(r.a) * (fx ? -1 : 1)) + Math.PI / 2) + r.r, s: .95 }); }
    for (const m of this.w.marks) if (!blot(m.x, m.z)) { const [x, z] = Q(m.x, m.z); sp.add('sign' + m.sign, x, z, { s: 1.25, key: 40 }); if (g.over) { sp.add(m.kind, x + 7, z + 7, { s: .8, key: 2 }); } }
    { const a = this.w.altar, [x, z] = Q(a.x, a.z); fl.add('shadow', x, z, { flat: 1, s: 6, sy: 2.2, a: .3 }); sp.add('altar', x, z + 2, { s: 1, key: 2 }); for (const s of g.shards) if (s.done) sp.add('shard' + s.i, x + (s.i - 1) * 5, z - 7 + Math.sin(t * 2 + s.i) * .3, { s: 2.1, key: 20 }); }
    for (const s of g.shards) if (!s.done) { const held = s.by && !g.over, [x, z] = Q(held ? s.mx ?? s.x : s.x, held ? s.mz ?? s.z : s.z); sp.add('cross', x, z, { s: held ? .8 : .92 + (g.over ? 0 : Math.sin(t * 2.6 + s.i) * .05), a: held ? .28 : .95, key: 44 }); }
    for (const f of g.fires.values()) { const [x, z] = Q(f.x, f.z); sp.add('glow', x, z - 1, { s: 9, a: .2 * Math.min(1, f.t / 5), r: 1, g: .5, b: .16, key: 3 }); sp.add('fire' + (Math.floor(t * 8 + f.x) % 6), x, z + 1, { s: .95 * Math.min(1, f.t / 6 + .25), key: 4 }); }
    sp.add('rose', this.rose[1], this.rose[2], { s: 27, a: .8, key: -500 }); this.quillStep(dt);
    if (g.pen) { const q = g.pen, [x, z] = Q(q.x, q.z); sp.add('hand', x, z, { s: .74, rot: .06 + (q.down ? Math.sin(t * 30) * .03 : .05), a: q.in ? 1 : 0, key: 900 }); }
    fl.end(); sp.end(); this.R.render(this.mscene, this.mcam);
  }
}
