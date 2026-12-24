// Состояние охоты у игрока: принимает сообщения комнаты, водит своего зверя, ворона или руку Картографа.
import { W, H, WATER, TOOLS, KINDS, WALK, RUN, INK_MAX, INK_REGEN, STOMP_CD, MOUNT_REST, WIND, AIM_T, LOCK_R, JUMP_R, HUNTERS, FLY, BALL, DIG, INK, RAVEN_V, clamp, dist } from './shared/const.js';
import { makeWorld, resting } from './shared/land.js';
import * as A from './audio.js';

export class Game {
  constructor(stage, ui) { this.st = stage; this.ui = ui; this.send = () => { }; this.names = new Map(); this.clear(); }
  clear() {
    Object.assign(this, { ents: new Map(), who: new Map(), tagOf: new Map(), birds: new Map(), gaze: null, last: null, cry: [], blot: 0, ink: INK_MAX, role: null, on: false, over: false, free: false, mine: 0, star: 0, me: null, pen: null, joy: { x: 0, z: 0 }, keys: {}, run: false, pt: 0, sid: 1, hid: 0, clock: 0, peaks: [], sawSid: -1, portal: null, lock: 0, scd: 0, cd: 0, aims: [], near: 0, vx: 0, vz: 0, face: [1, 0] });
    Object.assign(this, { rite: 'crystals', law: null, hunts: 'scribe', need: 5, n: 0, part: 0, seats: null, spare: 0, left: 0, spy: false, acd: 0, jcd: 0, pcd: 0, bird: null, down: null, fell: false, gone: 0, flock: null, traps: [], lure: null, wind: WIND, cast: 0, held: 0, own: 0 });
  }
  /** За кем смотрит камера: свой зверь, свой ворон, а после побега — кто-нибудь из своих. */
  focus() {
    if (this.role === 'carto') return this.down ? this.ents.get(this.down.id) || null : null; const own = this.ents.get(this.mine); if (own && !this.free) return this.last = own; if (this.bird && !this.free) return this.last = this.bird;
    let e = this.ents.get(this.star); if (!e) for (const w of this.who.values()) if (w.ent && this.ents.has(w.ent)) { this.star = w.ent; e = this.ents.get(w.ent); break; } return e || this.last || null;
  }
  near2(x, z) { const f = this.focus(); if (!f) return { v: .7, pan: 0 }; const d = dist(f.rx, f.rz, x, z); return { v: clamp(1 - d / 48, 0, 1), pan: clamp((x - f.rx) / 30, -1, 1) }; }

  begin(m, me) {
    this.clear(); this.me = me; this.role = m.role; this.on = true; const w = this.world = makeWorld(m.seed); this.L = w.land; for (const s of m.segs) this.L.play(s); for (const k of ['rite', 'law', 'hunts', 'need', 'n']) this[k] = m[k]; this.spy = !!m.spy; this.spare = m.l; this.traps = (m.traps || []).map(([i, x, z]) => ({ i, x, z, t: 9 }));
    this.st.setFlip(this.role === 'carto' ? m.flip : [0, 0]); this.st.world(w); this.blot = m.p; this.st.uni.uBlot.value = m.p; this.st.uni.uDusk.value = clamp(m.p, 0, 1); this.ink = m.ink; if (m.portal) this.portal = w.altar;
    if (m.cry) this.cry = m.cry.map(([i, x, z, done, by]) => ({ i, x, z, rx: x, rz: z, done: !!done, by: by || null, s: 0 })); this.crowd(m.a, true); if (m.who) this.crew(m.who); this.mine = m.e || 0; this.st.mode = this.role === 'carto' ? 'map' : 'walk'; const f = this.focus(); if (f) { this.st.look.x = f.x; this.st.look.z = f.z; }
  }
  get body() { return this.role === 'carto' ? this.down?.id || 0 : this.free ? 0 : this.mine; }
  crowd(a, first) {
    const live = new Set(), own = this.body; for (const [id, k, x, z, dir, mv, f] of a) { live.add(id); let e = this.ents.get(id); if (!e) this.ents.set(id, e = { id, kind: KINDS[k], x, z, rx: x, rz: z, dir, mv, turn: dir, ph: Math.random() * 9, a: first ? 1 : 0, h: 0 }); e.f = f || 0; if (id === own) continue; e.x = x; e.z = z; e.dir = dir; e.mv = mv; } for (const id of this.ents.keys()) if (!live.has(id)) this.ents.delete(id);
  }
  crew(w) { this.tagOf = new Map(); for (const [id, ent, carry, work, st] of w) { this.who.set(id, { id, ent, carry, work, st, c: this.names.get(id)?.c ?? 0, name: this.names.get(id)?.name || '' }); if (ent) this.tagOf.set(ent, id); } if (this.who.size > w.length) for (const id of [...this.who.keys()]) if (!w.some(q => q[0] === id)) this.who.delete(id); }
  get self() { return this.who.get(this.me); }
  flight(r) { const live = new Set(); r.forEach(([id, x, z, dir], i) => { const k = id || 'r' + i; live.add(k); if (id === this.me) return; const b = this.birds.get(k); if (b) Object.assign(b, { x, z, dir }); else this.birds.set(k, { id, x, z, rx: x, rz: z, dir, turn: dir, ph: Math.random() * 9, c: this.names.get(id)?.c }); }); for (const k of this.birds.keys()) if (!live.has(k)) this.birds.delete(k); }

  msg(m) {
    switch (m.k) {
      case 's': {
        this.t = m.t; this.blot = m.b; if (this.role !== 'carto' || !this.pen?.down || Math.abs(this.ink - m.i) > 9) this.ink = m.i; this.crowd(m.a); if (m.w) this.crew(m.w); this.spare = m.l; const was = this.part; this.n = m.q[0]; this.part = m.q[1] / 100; if (this.part !== was || this.n !== this.sn) { this.sn = this.n; this.ui.rite(this); } this.flight(m.r || []);
        if (m.o) m.o.forEach((s, i) => { if (this.cry[i]) this.cry[i].s = s; }); if (m.c) for (const [i, x, z] of m.c) { this.cry[i].x = x; this.cry[i].z = z; } if (m.g !== undefined) this.gaze = m.g || null; if (m.u) [this.acd, this.jcd, this.pcd] = m.u;
        if (this.role === 'carto') { this.left = m.n; this.lock = m.k2; if (this.down) { this.down.t = m.d ?? 0; this.cry = (m.v || []).map(([i, x, z, s]) => { const o = this.cry.find(q => q.i === i); return { i, x, z, rx: o?.rx ?? x, rz: o?.rz ?? z, s }; }); } } else this.seats = m.n || null; break;
      }
      case 'seg': this.seg(m.s); break;
      case 'tp': { const e = this.ents.get(this.body); if (e) { e.x = m.x; e.z = m.z; if (m.hop) { e.rx = m.x; e.rz = m.z; this.st.shake = 1.6; } } break; }
      case 'ev': this.ev(m); break;
    }
  }
  seg(s) {
    const [tool, p, sid] = s, box = this.L.play(s, this.blot); if (box) this.st.sheet.refresh(...box);
    if (tool === 'melt' || tool === 'hold' || tool === 'crush') { if (box) { const n = this.role === 'carto' && !this.down ? { v: .3 } : this.near2((box[0] + box[2]) / 2, (box[1] + box[3]) / 2); if (n.v > .05) A.play('mount', { ...n, v: n.v * .5, rate: .78, gap: 1.6 }); } return; }
    this.st.stroke(p); const n = this.near2(p[0], p[1]); if (n.v > .05 && box) { if (sid !== this.sawSid || Math.random() < .12) A.play(tool, { ...n, gap: .9 }); if (tool === 'mount') this.st.shake = Math.max(this.st.shake, n.v * n.v * 1.2); } this.sawSid = sid; this.quillV = .9 * n.v;
  }
  ev(m) {
    const c = this.role === 'carto', S = this.st, U = this.ui, n = m.x !== undefined ? this.near2(m.x, m.z) : { v: 1 }, own = m.id !== undefined && m.id === this.me && !this.free, w = m.id !== undefined ? this.who.get(m.id) : null, e = m.i !== undefined ? this.ents.get(m.i) : null, q = m.i !== undefined ? this.cry[m.i] : null, snd = (k, v = 1) => A.play(k, { ...n, v: n.v * v }), die = L => { for (const id of L) { const o = this.ents.get(id); if (o) { S.splat(o.rx, o.rz, .8, 12); this.ents.delete(id); } } };
    switch (m.e) {
      case 'aim': S.aim(m.x, m.z, e); this.aims.push({ x: m.x, z: m.z, t: AIM_T + .05, e }); A.play('aim', n); break;
      case 'stab': die(m.d); S.stab(m.x, m.z); if (!c) S.shake = Math.max(S.shake, n.v * n.v * 3); A.play('stab', n); if (m.h) A.play('clink', { ...n, v: Math.max(.4, n.v) }); if (c) { U.mark(m.x, m.z, HUNTERS[this.hunts].r, m.s ? 'gold' : m.w ? 'dark' : 'dim'); this.verdict(m); } break;
      case 'bite': die(m.d); snd('bite'); if (!c) S.shake = Math.max(S.shake, n.v * 2); else this.verdict(m); break;
      case 'raise': S.fist(m.x, m.z); A.play('raise', { ...n, v: Math.max(.25, n.v) }); break;
      case 'slam': if (!c) S.shake = Math.max(S.shake, .4 + n.v * 2.6); A.play('slam', { ...n, v: Math.max(.3, n.v) }); if (c) { U.mark(m.x, m.z, TOOLS.stomp.r, 'dark'); } else S.ring(m.x, m.z, TOOLS.stomp.r); break;
      case 'ring': U.mark(m.x, m.z, m.r, 'violet', 9); A.play('place', { v: .8 }); A.duck(1.2); break;
      case 'chime': U.mark(m.x, m.z, m.r, 'violet', 3.2); A.play('chime', { v: .8 }); break;
      case 'trap': this.traps.push({ i: m.i, x: m.x, z: m.z, t: 0 }); A.play('trap', { ...n, v: c ? .7 : n.v * .9 }); break;
      case 'rust': this.traps = this.traps.filter(t => t.i !== m.i); break;
      case 'snap': { const t = this.traps.find(t => t.i === m.i), b = this.ents.get(m.b); if (t) t.shut = m.t; if (b) { b.x = m.x; b.z = m.z; b.hop = .35; } if (m.b === this.body) { this.held = m.t; this.vx = this.vz = 0; S.shake = 2; U.flash('red'); } A.play('snap', { ...n, v: c ? .8 : n.v }); if (c) U.mark(m.x, m.z, 4, 'red', 2.4); break; }
      case 'lure': this.lure = { x: m.x, z: m.z, t: m.t, T: m.t }; A.play('lure', { ...n, v: c ? .7 : Math.max(.15, n.v) }); if (c) U.mark(m.x, m.z, TOOLS.lure.r, 'gold', 1.6); break;
      case 'cast': this.cast = m.t; this.vx = this.vz = 0; A.play('puff', { v: .7 }); break;
      case 'eye': U.mark(m.x, m.z, m.r, 'red', 5); A.play('wink', { v: .9 }); break;
      case 'wink': A.play('wink', { v: .7 }); break;
      case 'ding': A.play('chime', { v: .45 }); { const f = this.focus(); if (f) S.ring(f.rx, f.rz, 6); } break;
      case 'take': if (q) { q.by = m.id; A.play('take', { v: own ? .9 : .3 }); S.spark(q.x, q.z, q.i); U.rite(this); } break;
      case 'drop': if (q) { q.by = null; q.x = q.rx = m.x; q.z = q.rz = m.z; U.rite(this); } break;
      case 'wake': if (q) { q.s = 0; S.spark(m.x, m.z, q.i, 20); A.play('take', { v: .35 }); } break;
      case 'bell': snd('bell', 1); if (n.v < .3) A.play('bell', { v: .3, pan: n.pan }); S.ring(m.x, m.z, 9); if (q) q.sw = 1; break;
      case 'herd': S.spark(m.x, m.z, 4, 8); snd('herd', .8); break;
      case 'place': this.n = m.n; this.part = 0; if (q && this.rite === 'crystals') { q.done = true; q.by = null; } A.play('place', { v: own ? .9 : .5 }); S.spark(m.x, m.z, q?.i ?? 2, 26); U.rite(this, true); break;
      case 'portal': this.portal = { x: m.x, z: m.z }; this.flock = null; A.play('portal'); A.duck(2.4); S.shake = 1.4; U.flash('gold'); if (c) U.mark(m.x, m.z, 9, 'gold', 60); break;
      case 'free': this.ents.delete(m.i); S.spark(m.x, m.z, 2, 30); A.play('escape', { v: own ? 1 : .6 }); if (own) this.mine = 0; break;
      case 'sink': S.splat(m.x, m.z, .7, 9); this.ents.delete(m.i); break;
      case 'out': if (w) w.ent = 0; this.spare = m.l; S.soulOut(m.x, m.z, w?.c || 0); if (own) { this.mine = 0; A.play('soul_out'); U.flash('red'); S.shake = 2; } else A.play('soul_out', { v: .35 }); U.lives(this); break;
      case 'in': {
        if (w) w.ent = m.i; if (m.o) { S.hopSoul(m.ox, m.oz, m.x, m.z, w?.c || 0); A.play('jump', { ...n, v: own ? .9 : n.v * .5 }); } else S.soulIn(m.x, m.z, w?.c || 0);
        if (own) { this.mine = m.i; this.vx = this.vz = this.cast = this.held = 0; if (e) { e.x = e.rx = m.x; e.z = e.rz = m.z; } S.intro2 = 2.5; if (!m.o) A.play('soul_in'); U.kit(this); } break;
      }
      case 'hop': if (e) { e.hop = .7; S.puff(e.rx, e.rz, 1, 3); } break;
      // способности
      case 'leap': if (e) { e.lp = { x: e.rx, z: e.rz, t: 0 }; e.x = m.x; e.z = m.z; if (e.id === this.body) this.vx = this.vz = 0; snd('leap', .8); } break;
      case 'fly': snd('fly', .8); S.puff(m.x, m.z, 1.4, 4); break;
      case 'ball': snd('ball', .7); break;
      case 'dig': snd('dig', .8); S.dirt(m.x, m.z); break;
      case 'roar': snd('roar'); S.shake = Math.max(S.shake, n.v * n.v * 2.4); S.puff(m.x, m.z, 2.4, 9); break;
      case 'howl': A.play('howl', { ...n, v: Math.max(.25, n.v) }); if (c) U.mark(m.x, m.z, 24, 'dim', 1.6); else S.ring(m.x, m.z, 24); break;
      case 'fake': snd('fake', .8); S.puff(m.x, m.z, 1.4, 6); break;
      case 'poof': if (e) S.puff(e.rx, e.rz, 1.6, 7); this.ents.delete(m.i); snd('fake', .6); break;
      case 'tongue': snd('tongue', .9); S.lick(e); break;
      case 'caw': A.play('caw', { ...n, v: Math.max(.2, n.v) }); if (c) { U.mark(m.x, m.z, 13, 'dim', 1.4); S.leavesMap = { x: m.x, z: m.z, t: 1 }; } S.rustle(m.x, m.z, 13); break;
      // метка, спуск, законы
      case 'mark': if (e) e.f |= INK; snd('mark', 1); if (c) A.play('mark', { v: .7 }); S.splat(m.x, m.z, .5, 6); break;
      case 'clean': if (e) e.f &= ~INK; snd('clean', .8); break;
      case 'gone': this.gone = m.t; A.play('down', { v: .9 }); A.duck(1.5); U.gone(true); break;
      case 'down': this.down = { id: m.i, t: m.t }; this.fell = true; this.pen && (this.pen.down = false); this.vx = this.vz = 0; S.mode = 'walk'; S.keepFlip = S.flip; S.setFlip([0, 0]); S.look.x = m.x; S.look.z = m.z; S.fx.length = 0; A.play('down', { v: .9 }); U.fall(true); break;
      case 'up': this.gone = 0; A.play('up', { v: .7 }); if (c) { this.down = null; this.cry = []; S.mode = 'map'; S.setFlip(S.keepFlip || S.flip); U.fall(false); } else U.gone(false); break;
      case 'flip': if (this.down) S.keepFlip = m.f; else U.flip(m.f); A.play('flip'); break;
      case 'flock': this.flock = { x: m.x, z: m.z, t: m.t }; A.play('flock', { v: .6 }); break;
      case 'noink': if (m.n) { this.peaks = this.peaks.filter(p => p.n !== m.n); const b = this.L.melt([m.n]); if (b) S.sheet.refresh(...b); } A.play('deny', { gap: .4 }); if (!this.down) U.pulse('ink'); this.stopPen(); break;
    }
  }
  verdict(m) { if (m.s) { A.play('soul_out', { v: .9 }); this.ui.flash('gold'); } else if (m.w) { A.play('wrong', { v: .8 }); this.lock = m.l; this.ui.pulse('ink'); } }

  /** Действие зверя: способность, а у спустившегося Картографа — укус. */
  act() { if (this.over || !this.on) return; if (this.role === 'carto') { if (this.down) this.send({ k: 'act' }); return; } if (this.acd > 0) { A.play('deny', { gap: .3 }); return; } const [x, z] = this.face; this.send({ k: 'act', x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 }); }
  jump() { if (this.over || this.role !== 'soul') return; if (this.jcd > 0 || (!this.bird && !this.host)) { A.play('deny', { gap: .3 }); return; } this.send({ k: 'jump' }); }
  ping() { if (this.over || !this.spy) return; if (this.pcd > 0) { A.play('deny', { gap: .3 }); return; } this.send({ k: 'ping' }); }
  /** Помеченный под пером: удар пойдёт за ним сам. */
  get locked() { const p = this.pen; if (!p || this.tool !== 'strike') return null; let b = null, bd = LOCK_R; for (const e of this.ents.values()) if (e.f & INK && !(e.f & DIG)) { const d = dist(e.x, e.z, p.x, p.z); if (d < bd) { bd = d; b = e; } } return b; }
  /** Кого можно занять прыжком: подсвечивается только у себя. */
  get host() { const e = this.ents.get(this.mine); if (!e || this.jcd > 0 || this.free || this.over) return null; let b = null, bd = JUMP_R; for (const o of this.ents.values()) if (o !== e && !this.tagOf.has(o.id) && !(o.f & 7)) { const d = dist(o.x, o.z, e.x, e.z); if (d < bd) { bd = d; b = o; } } return b; }

  update(dt) {
    if (!this.on) return; this.clock += dt; while (this.peaks.length && this.clock - this.peaks[0].t > MOUNT_REST) this.peaks.shift(); for (const a of this.aims) a.t -= dt; this.aims = this.aims.filter(a => a.t > 0); for (const t of this.traps) { t.t += dt; if (t.shut) t.shut -= dt; } this.traps = this.traps.filter(t => !(t.shut <= 0)); if (this.lure && (this.lure.t -= dt) <= 0) this.lure = null; for (const a of this.aims) if (a.e && this.ents.has(a.e.id) && !(a.e.f & DIG)) { a.x = a.e.rx; a.z = a.e.rz; } for (const k of ['lock', 'scd', 'cd', 'acd', 'jcd', 'pcd', 'gone', 'own', 'cast', 'held']) this[k] = Math.max(0, this[k] - dt); if (this.flock && (this.flock.t -= dt) <= 0) this.flock = null; if (this.down) this.down.t -= dt;
    const e = this.ents.get(this.body), dead = this.role === 'soul' && !this.free && !this.mine && this.self?.st === 2; if (dead && !this.bird && this.last) { this.bird = { x: this.last.x, z: this.last.z, rx: this.last.x, rz: this.last.z, dir: 1, turn: 1, ph: 0, own: true, c: this.self.c }; this.ui.kit(this); }
    let x = (this.keys.r ? 1 : 0) - (this.keys.l ? 1 : 0) + this.joy.x, z = (this.keys.d ? 1 : 0) - (this.keys.u ? 1 : 0) + this.joy.z; const m = Math.hypot(x, z), go = m > .15 && !this.over && !(this.cast > 0) && !(this.held > 0); if (go) { x /= m; z /= m; this.face = [x, z]; } else x = z = 0; let run = go && (this.run || this.keys.run) && !this.tired2;
    // бегать подолгу зверь не может: выдохся — отдышись. Когда портал открыт, терять уже нечего
    if (run && e && !this.portal && !(e.f & 7)) { if ((this.wind -= dt) <= 0) { this.tired2 = true; run = false; A.play('puff', { v: .5, gap: 1 }); } } else { this.wind = Math.min(WIND, this.wind + dt * .3); if (this.wind > WIND * .45) this.tired2 = false; }
    if (e && !this.over && !e.lp) {
      const f = e.f & 7, v = f === FLY ? RUN * 1.12 : f === DIG ? 5.5 : f === BALL ? 0 : run ? RUN : WALK;
      // те же разгон и поворот, что у обычного зверя: со стороны не отличить
      this.vx += (x * v - this.vx) * Math.min(1, dt * 14); this.vz += (z * v - this.vz) * Math.min(1, dt * 14);
      if (f === FLY || f === DIG) { e.x = clamp(e.x + this.vx * dt, 2, W - 2); e.z = clamp(e.z + this.vz * dt, 2, H - 2); } else { if (this.L.solid(e.x, e.z)) { const [fx, fz] = this.L.free(e.x, e.z, (a, b) => !this.L.solid(a, b)); e.x += (fx - e.x) * Math.min(1, dt * 6); e.z += (fz - e.z) * Math.min(1, dt * 6); } this.L.walk(e, this.vx, this.vz, dt); }
      e.mv = go && f !== BALL ? run && !f ? 2 : 1 : 0; if (Math.abs(this.vx) > 1.2) e.dir = this.vx > 0 ? 1 : -1; this.tell(e, dt);
    } else if (this.bird && !this.over && !this.free) { const b = this.bird; this.vx += (x * RAVEN_V - this.vx) * Math.min(1, dt * 5); this.vz += (z * RAVEN_V - this.vz) * Math.min(1, dt * 5); b.x = b.rx = clamp(b.x + this.vx * dt, 0, W); b.z = b.rz = clamp(b.z + this.vz * dt, 0, H); if (Math.abs(this.vx) > 1) b.dir = this.vx > 0 ? 1 : -1; this.tell(b, dt); }
    const T = TOOLS[this.tool]; if (this.pen?.down && !this.over && T && !T.stamp) this.flushPen(); else if (this.role === 'carto') this.ink = Math.min(INK_MAX, this.ink + INK_REGEN * dt * .5);
    if (this.role === 'carto' && this.pen && !this.down && !this.over && (this.gt = (this.gt || 0) - dt) <= 0) { this.gt = .1; const k = `${this.pen.x | 0},${this.pen.z | 0}`; if (k !== this.gk) { this.gk = k; this.send({ k: 'gaze', x: Math.round(this.pen.x * 10) / 10, z: Math.round(this.pen.z * 10) / 10 }); } }
    this.moodStep(dt);
  }
  tell(e, dt) { this.pt -= dt; if (this.pt > 0) return; this.pt = .066; const k = `${e.x.toFixed(2)},${e.z.toFixed(2)},${e.dir},${e.mv}`; if (k !== this.lk) { this.lk = k; this.send({ k: 'pos', x: Math.round(e.x * 100) / 100, z: Math.round(e.z * 100) / 100, d: e.dir, m: e.mv }); } }
  /** Страх: чем ближе рука, тем чаще сердце. Когда Картограф на острове, сердце не успокаивается вовсе. */
  moodStep(dt) {
    const f = this.focus(), c = this.role === 'carto'; let dg = 0, near = 0; if (f && this.gaze && !this.free && !c && !this.bird) { const h = this.st.h, d = dist(f.rx, f.rz, h.x, h.z); near = clamp(1.15 - d / 24, 0, 1); for (const a of this.aims) near = Math.max(near, clamp(1.4 - dist(f.rx, f.rz, a.x, a.z) / 14, 0, 1)); } if (this.gone > 0 && this.mine) near = .55; if (this.mine && !this.over && near > .12) A.play('heart', { v: .35 + near * .65, gap: 1.15 - near * .62 });
    this.near += (near - this.near) * Math.min(1, dt * 5); dg = Math.max(this.near * .9, this.down ? .8 : 0);
    if (f) { const bd = this.L.fallAt(f.x, f.z) - this.blot; dg = Math.max(dg, clamp(.8 - bd * 6, 0, .8) * (this.blot > .02 ? 1 : 0)); A.loop('blot', clamp(.7 - bd * 5, 0, .7) * (this.blot > .02 ? 1 : 0)); let w = 0; for (let a = 0; a < 8; a++) if (this.L.at(f.x + Math.cos(a * .785) * 7, f.z + Math.sin(a * .785) * 7) === WATER) w += .1; A.loop('water', Math.min(.6, w)); A.loop('wild', this.law === 'night' || this.law === 'rain' ? .12 : .5 * (1 - this.near * .8)); } else { A.loop('blot', this.blot > .6 ? this.blot - .6 : 0); A.loop('wild', 0); A.loop('water', 0); }
    A.loop('rain', this.law === 'rain' && !this.over && !this.free ? f ? .6 : .25 : 0); if (this.portal) dg = 1; if (this.over) dg = 0; this.dl = (this.dl || 0) - dt; if (this.dl <= 0 && !this.free) { this.dl = .25; A.danger(dg); } this.quillV = Math.max(0, (this.quillV || 0) - dt * 1.6); A.loop('quill', this.over || this.free ? 0 : this.pen?.down && this.pen.moving > 0 ? .85 : this.quillV * .7); if (this.pen) this.pen.moving = Math.max(0, (this.pen.moving || 0) - dt * 6);
  }
  step(e, swim) { if (this.free || (this.role === 'carto' && !this.down)) return; const n = this.near2(e.rx, e.rz), v = n.v * n.v * (e.id === this.body ? .5 : .22); if (v < .03) return; if (swim) A.play('wade' + (Math.random() * 2 | 0), { ...n, v: v * 1.2 }); else A.play('step' + (Math.random() * 3 | 0), { ...n, v, rate: .9 + Math.random() * .25 }); }

  // --- рука Картографа ---------------------------------------------------
  penMove(x, z, inside) { const p = this.pen = this.pen || { x, z }; if (Math.hypot(p.x - x, p.z - z) > .15) p.moving = 1; p.x = x; p.z = z; p.in = inside; }
  penDown(x, z) {
    if (this.over || this.role !== 'carto' || this.down) return; this.penMove(x, z, true); const T = TOOLS[this.tool]; if (x < 0 || z < 0 || x > W || z > H) return;
    const cost = this.tool === 'strike' ? HUNTERS[this.hunts].cost : T.cost;
    if (T.stamp) { if (this.ink < cost || (this.tool === 'down' && (this.fell || this.portal)) || (this.tool === 'strike' ? this.lock > 0 || this.cd > 0 : this.tool === 'stomp' ? this.scd > 0 : !!T.cd && this.own > 0)) { A.play('deny', { gap: .3 }); this.ui.pulse('ink'); return; } this.ink -= cost; if (this.tool === 'stomp') this.scd = STOMP_CD; else if (this.tool === 'strike') this.cd = HUNTERS[this.hunts].cd; else if (T.cd) this.own = T.cd; this.send({ k: 'draw', tool: this.tool, p: [Math.round(x * 10) / 10, Math.round(z * 10) / 10] }); return; }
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
