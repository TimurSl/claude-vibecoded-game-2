// Состояние охоты у игрока: принимает сообщения комнаты, водит своего зверя или руку Картографа.
import { W, H, WATER, TOOLS, KINDS, WALK, RUN, INK_MAX, INK_REGEN, CRYSTALS, STOMP_CD, STRIKE_CD, MOUNT_REST, clamp, dist } from './shared/const.js';
import { makeWorld, resting } from './shared/land.js';
import * as A from './audio.js';

export class Game {
  constructor(stage, ui) { this.st = stage; this.ui = ui; this.send = () => { }; this.names = new Map(); this.clear(); }
  clear() { Object.assign(this, { ents: new Map(), who: new Map(), tagOf: new Map(), gaze: null, last: null, cry: [], blot: 0, ink: INK_MAX, role: null, on: false, over: false, free: false, mine: 0, star: 0, me: null, pen: null, joy: { x: 0, z: 0 }, keys: {}, run: false, pt: 0, sid: 1, hid: 0, clock: 0, peaks: [], sawSid: -1, n: 0, portal: null, lock: 0, scd: 0, cd: 0, left: [], fear: 0, aims: [], near: 0, vx: 0, vz: 0 }); }
  /** За кем смотрит камера: свой зверь, а после гибели — кто-нибудь из своих. */
  focus() {
    if (this.role === 'carto') return null; const own = this.ents.get(this.mine); if (own && !this.free) return this.last = own;
    let e = this.ents.get(this.star); if (!e) for (const w of this.who.values()) if (w.ent && this.ents.has(w.ent)) { this.star = w.ent; e = this.ents.get(w.ent); break; } return e || this.last || null;
  }
  near2(x, z) { const f = this.focus(); if (!f) return { v: .7, pan: 0 }; const d = dist(f.rx, f.rz, x, z); return { v: clamp(1 - d / 48, 0, 1), pan: clamp((x - f.rx) / 30, -1, 1) }; }

  begin(m, me) {
    this.clear(); this.me = me; this.role = m.role; this.on = true; const w = this.world = makeWorld(m.seed); this.L = w.land; for (const s of m.segs) this.L.play(s);
    this.st.setFlip(this.role === 'carto' ? w.flip : [0, 0]); this.st.world(w); this.blot = m.p; this.st.uni.uBlot.value = m.p; this.st.uni.uDusk.value = clamp(m.p, 0, 1); this.ink = m.ink; this.n = m.n; if (m.portal) this.portal = w.altar;
    if (m.cry) this.cry = m.cry.map(([i, x, z, done, by]) => ({ i, x, z, rx: x, rz: z, done: !!done, by: by || null })); this.crowd(m.a, true); if (m.who) this.crew(m.who); this.mine = m.e || 0; this.st.mode = this.role === 'carto' ? 'map' : 'walk'; const f = this.focus(); if (f) { this.st.look.x = f.x; this.st.look.z = f.z; }
  }
  crowd(a, first) {
    const live = new Set(); for (const [id, k, x, z, dir, mv] of a) { live.add(id); let e = this.ents.get(id); if (!e) this.ents.set(id, e = { id, kind: KINDS[k], x, z, rx: x, rz: z, dir, mv, turn: dir, ph: Math.random() * 9, a: first ? 1 : 0 }); if (id === this.mine && !this.free) continue; e.x = x; e.z = z; e.dir = dir; e.mv = mv; } for (const id of this.ents.keys()) if (!live.has(id)) this.ents.delete(id);
  }
  crew(w) { this.tagOf = new Map(); for (const [id, ent, carry, lives, work, st] of w) { this.who.set(id, { id, ent, carry, lives, work, st, c: this.names.get(id)?.c ?? 0, name: this.names.get(id)?.name || '' }); if (ent) this.tagOf.set(ent, id); } if (this.who.size > w.length) for (const id of [...this.who.keys()]) if (!w.some(q => q[0] === id)) this.who.delete(id); }
  get self() { return this.who.get(this.me); }

  msg(m) {
    switch (m.k) {
      case 's': this.t = m.t; this.blot = m.b; if (this.role !== 'carto' || !this.pen?.down || Math.abs(this.ink - m.i) > 9) this.ink = m.i; this.crowd(m.a); if (m.w) this.crew(m.w); if (m.c) for (const [i, x, z] of m.c) { this.cry[i].x = x; this.cry[i].z = z; } if (m.g) this.gaze = m.g; if (m.n) { this.left = m.n; this.lock = m.l; } break;
      case 'seg': this.seg(m.s); break;
      case 'tp': { const e = this.ents.get(this.mine); if (e) { e.x = m.x; e.z = m.z; if (m.hop) { e.rx = m.x; e.rz = m.z; this.st.shake = 1.6; } } break; }
      case 'ev': this.ev(m); break;
    }
  }
  seg(s) {
    const [tool, p, sid] = s, box = this.L.play(s, this.blot); if (box) this.st.sheet.refresh(...box);
    if (tool === 'melt' || tool === 'hold') { if (box) { const n = this.role === 'carto' ? { v: .3 } : this.near2((box[0] + box[2]) / 2, (box[1] + box[3]) / 2); if (n.v > .05) A.play('mount', { ...n, v: n.v * .5, rate: .78, gap: 1.6 }); } return; }
    this.st.stroke(p); const n = this.near2(p[0], p[1]); if (n.v > .05 && box) { if (sid !== this.sawSid || Math.random() < .12) A.play(tool, { ...n, gap: .9 }); if (tool === 'mount') this.st.shake = Math.max(this.st.shake, n.v * n.v * 1.2); } this.sawSid = sid; this.quillV = .9 * n.v;
  }
  ev(m) {
    const c = this.role === 'carto', S = this.st, U = this.ui, n = m.x !== undefined ? this.near2(m.x, m.z) : { v: 1 }, own = m.id !== undefined && m.id === this.me && !this.free, q = m.i !== undefined ? this.cry[m.i] : null, w = m.id !== undefined ? this.who.get(m.id) : null;
    switch (m.e) {
      case 'aim': S.aim(m.x, m.z); this.aims.push({ x: m.x, z: m.z, t: .8 }); A.play('aim', n); break;
      case 'stab': for (const id of m.d) { const e = this.ents.get(id); if (e) { S.splat(e.rx, e.rz, .8, 12); this.ents.delete(id); } } S.stab(m.x, m.z); if (!c) S.shake = Math.max(S.shake, n.v * n.v * 3); A.play('stab', n); if (c) { U.mark(m.x, m.z, 3, m.s ? 'gold' : m.w ? 'dark' : 'dim'); if (m.s) { A.play('soul_out', { v: .9 }); U.flash('gold'); } else if (m.w) { A.play('wrong', { v: .8 }); this.lock = m.l; U.pulse('ink'); } } break;
      case 'raise': S.fist(m.x, m.z); A.play('raise', { ...n, v: Math.max(.25, n.v) }); break;
      case 'slam': if (!c) S.shake = Math.max(S.shake, .4 + n.v * 2.6); A.play('slam', { ...n, v: Math.max(.3, n.v) }); if (c) U.mark(m.x, m.z, TOOLS.stomp.r, 'dark'); else S.ring(m.x, m.z, TOOLS.stomp.r); break;
      case 'ring': this.n = m.n; U.mark(m.x, m.z, m.r, 'violet', 9); A.play('place', { v: .8 }); A.duck(1.2); U.crystals(this); break;
      case 'chime': U.mark(m.x, m.z, m.r, 'violet', 3.2); A.play('chime', { v: .8 }); break;
      case 'ding': A.play('chime', { v: .45 }); { const e = this.ents.get(this.mine); if (e) S.ring(e.rx, e.rz, 6); } break;
      case 'take': if (q) { q.by = m.id; A.play('take', own ? { v: .9 } : n.v ? { v: .3 } : { v: .3 }); S.spark(q.x, q.z, q.i); U.crystals(this); } break;
      case 'drop': if (q) { q.by = null; q.x = q.rx = m.x; q.z = q.rz = m.z; U.crystals(this); } break;
      case 'place': if (q) { q.done = true; q.by = null; this.n = m.n; A.play('place', { v: own ? .9 : .5 }); const a = this.world.altar; S.spark(a.x, a.z, q.i, 26); U.crystals(this); } break;
      case 'portal': this.portal = { x: m.x, z: m.z }; A.play('portal'); A.duck(2.4); S.shake = 1.4; U.flash('gold'); if (c) U.mark(m.x, m.z, 9, 'gold', 60); break;
      case 'free': { this.ents.delete(m.i); if (!c || this.portal) S.spark(m.x, m.z, 2, 30); A.play('escape', { v: own ? 1 : .6 }); if (own) this.mine = 0; break; }
      case 'sink': S.splat(m.x, m.z, .7, 9); this.ents.delete(m.i); break;
      case 'out': if (w) { w.lives = m.l; w.ent = 0; } S.soulOut(m.x, m.z, w?.c || 0); if (own) { this.mine = 0; A.play('soul_out'); U.flash('red'); S.shake = 2; } else A.play('soul_out', { v: .35 }); U.lives(this); break;
      case 'in': if (w) w.ent = m.i; S.soulIn(m.x, m.z, w?.c || 0); if (own) { this.mine = m.i; this.vx = this.vz = 0; const e = this.ents.get(m.i); if (e) { e.x = e.rx = m.x; e.z = e.rz = m.z; } S.intro2 = 2.5; A.play('soul_in'); } break;
      case 'hop': { const e = this.ents.get(m.i); if (e) { e.hop = .7; S.puff(e.rx, e.rz, 1, 3); } break; }
      case 'noink': if (m.n) { this.peaks = this.peaks.filter(p => p.n !== m.n); const b = this.L.melt([m.n]); if (b) S.sheet.refresh(...b); } A.play('deny', { gap: .4 }); U.pulse('ink'); this.stopPen(); break;
    }
  }

  update(dt) {
    if (!this.on) return; this.clock += dt; while (this.peaks.length && this.clock - this.peaks[0].t > MOUNT_REST) this.peaks.shift(); for (const a of this.aims) a.t -= dt; this.aims = this.aims.filter(a => a.t > 0); this.lock = Math.max(0, this.lock - dt); this.scd = Math.max(0, this.scd - dt); this.cd = Math.max(0, this.cd - dt); const e = this.role === 'soul' && !this.free ? this.ents.get(this.mine) : null;
    if (e && !this.over) {
      let x = (this.keys.r ? 1 : 0) - (this.keys.l ? 1 : 0) + this.joy.x, z = (this.keys.d ? 1 : 0) - (this.keys.u ? 1 : 0) + this.joy.z; const m = Math.hypot(x, z), go = m > .15; if (go) { x /= m; z /= m; } else x = z = 0; const run = go && (this.run || this.keys.run), v = run ? RUN : WALK;
      // те же разгон и поворот, что у обычного зверя: со стороны не отличить
      this.vx += (x * v - this.vx) * Math.min(1, dt * 14); this.vz += (z * v - this.vz) * Math.min(1, dt * 14); if (this.L.solid(e.x, e.z)) { const [fx, fz] = this.L.free(e.x, e.z, (a, b) => !this.L.solid(a, b)); e.x += (fx - e.x) * Math.min(1, dt * 6); e.z += (fz - e.z) * Math.min(1, dt * 6); } this.L.walk(e, this.vx, this.vz, dt); e.mv = go ? run ? 2 : 1 : 0; if (Math.abs(this.vx) > 1.2) e.dir = this.vx > 0 ? 1 : -1;
      this.pt -= dt; if (this.pt <= 0) { this.pt = .066; const k = `${e.x.toFixed(2)},${e.z.toFixed(2)},${e.dir},${e.mv}`; if (k !== this.lk) { this.lk = k; this.send({ k: 'pos', x: Math.round(e.x * 100) / 100, z: Math.round(e.z * 100) / 100, d: e.dir, m: e.mv }); } }
    }
    const T = TOOLS[this.tool]; if (this.pen?.down && !this.over && T && !T.stamp) this.flushPen(); else if (this.role === 'carto') this.ink = Math.min(INK_MAX, this.ink + INK_REGEN * dt * .5);
    if (this.role === 'carto' && this.pen && !this.over && (this.gt = (this.gt || 0) - dt) <= 0) { this.gt = .1; const k = `${this.pen.x | 0},${this.pen.z | 0}`; if (k !== this.gk) { this.gk = k; this.send({ k: 'gaze', x: Math.round(this.pen.x * 10) / 10, z: Math.round(this.pen.z * 10) / 10 }); } }
    // страх: чем ближе рука, тем чаще сердце
    const f = this.focus(); let dg = 0, near = 0; if (f && this.gaze && !this.free) { const d = dist(f.rx, f.rz, ...this.gaze); near = clamp(1.15 - d / 24, 0, 1); for (const a of this.aims) near = Math.max(near, clamp(1.4 - dist(f.rx, f.rz, a.x, a.z) / 14, 0, 1)); if (this.mine && !this.over && near > .12) A.play('heart', { v: .35 + near * .65, gap: 1.15 - near * .62 }); } this.near += (near - this.near) * Math.min(1, dt * 5); dg = this.near * .9;
    if (f) { const bd = this.L.fallAt(f.x, f.z) - this.blot; dg = Math.max(dg, clamp(.8 - bd * 6, 0, .8) * (this.blot > .02 ? 1 : 0)); A.loop('blot', clamp(.7 - bd * 5, 0, .7) * (this.blot > .02 ? 1 : 0)); let w = 0; for (let a = 0; a < 8; a++) if (this.L.at(f.x + Math.cos(a * .785) * 7, f.z + Math.sin(a * .785) * 7) === WATER) w += .1; A.loop('water', Math.min(.6, w)); A.loop('wild', .5 * (1 - this.near * .8)); } else { A.loop('blot', this.blot > .6 ? this.blot - .6 : 0); A.loop('wild', 0); A.loop('water', 0); }
    if (this.portal) dg = 1; if (this.over) dg = 0; this.dl = (this.dl || 0) - dt; if (this.dl <= 0 && !this.free) { this.dl = .25; A.danger(dg); } this.quillV = Math.max(0, (this.quillV || 0) - dt * 1.6); A.loop('quill', this.over || this.free ? 0 : this.pen?.down && this.pen.moving > 0 ? .85 : this.quillV * .7); if (this.pen) this.pen.moving = Math.max(0, (this.pen.moving || 0) - dt * 6);
  }
  step(e, swim) { if (this.free || this.role === 'carto') return; const n = this.near2(e.rx, e.rz), v = n.v * n.v * (e.id === this.mine ? .5 : .22); if (v < .03) return; if (swim) A.play('wade' + (Math.random() * 2 | 0), { ...n, v: v * 1.2 }); else A.play('step' + (Math.random() * 3 | 0), { ...n, v, rate: .9 + Math.random() * .25 }); }

  // --- рука Картографа ---------------------------------------------------
  penMove(x, z, inside) { const p = this.pen = this.pen || { x, z }; if (Math.hypot(p.x - x, p.z - z) > .15) p.moving = 1; p.x = x; p.z = z; p.in = inside; }
  penDown(x, z) {
    if (this.over || this.role !== 'carto') return; this.penMove(x, z, true); const T = TOOLS[this.tool]; if (x < 0 || z < 0 || x > W || z > H) return;
    if (T.stamp) { if (this.ink < T.cost || (this.tool === 'strike' ? this.lock > 0 || this.cd > 0 : this.scd > 0)) { A.play('deny', { gap: .3 }); this.ui.pulse('ink'); return; } this.ink -= T.cost; if (this.tool === 'stomp') this.scd = STOMP_CD; else this.cd = STRIKE_CD; this.send({ k: 'draw', tool: this.tool, p: [Math.round(x * 10) / 10, Math.round(z * 10) / 10] }); return; }
    this.pen.down = true; this.pen.lx = this.pen.sx = x; this.pen.lz = this.pen.sz = z; this.sid++; this.fresh = true; this.dab(x, z, x + .1, z);
  }
  flushPen() { const p = this.pen, k = .55; p.sx += (p.x - p.sx) * k; p.sz += (p.z - p.sz) * k; const d = dist(p.sx, p.sz, p.lx, p.lz); if (d < 1.1) return; const n = Math.ceil(d / 6); let ax = p.lx, az = p.lz; for (let i = 1; i <= n && p.down; i++) { const bx = p.lx + (p.sx - p.lx) * i / n, bz = p.lz + (p.sz - p.lz) * i / n; this.dab(ax, az, bx, bz); ax = bx; az = bz; } p.lx = p.sx; p.lz = p.sz; }
  dab(x0, z0, x1, z1) {
    const r = v => Math.round(v * 10) / 10; x0 = r(x0); z0 = r(z0); x1 = r(x1); z1 = r(z1);      // округляем сразу: у всех должна выйти одна и та же земля
    if (this.tool === 'mount' && this.tired(x0, z0, x1, z1)) { A.play('deny', { gap: .5 }); return; }
    const c = this.L.size(this.tool, x0, z0, x1, z1, this.blot, this.sid) * TOOLS[this.tool].cost, id = this.tool === 'mount' ? ++this.hid : 0; if (this.ink - c < 0) { A.play('deny', { gap: .5 }); this.ui.pulse('ink'); this.stopPen(); return; }
    const b = this.L.seg(this.tool, x0, z0, x1, z1, this.blot, id, this.sid); this.ink -= c; if (id && b) this.peaks.push({ n: id, t: this.clock, q: [x0, z0, x1, z1] }); if (b) { this.st.sheet.refresh(...b); if (this.fresh) { this.fresh = false; A.play(this.tool, { v: .5, gap: .5 }); } } this.send({ k: 'draw', tool: this.tool, p: [x0, z0, x1, z1], s: this.sid, n: id });
  }
  /** Земля рядом с недавней стеной отдыхает: новая гора здесь пока не встанет. */
  tired(...q) { return resting(this.peaks, this.clock, q); }
  stopPen() { if (this.pen) this.pen.down = false; }
}
