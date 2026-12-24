// Состояние партии у игрока: принимает сообщения комнаты, двигает своего героя, ведёт перо картографа.
import { W, H, WATER, FOREST, MOUNT, TOOLS, BEASTS, LANDMARKS, SPEED, HP, INK_MAX, INK_REGEN, FIRE_LIFE, clamp, dist, rng } from './shared/const.js';
import { makeWorld } from './shared/land.js';
import * as A from './audio.js';

const near2 = (g, x, z) => { const f = g.focus(); if (!f) return { v: .6, pan: 0 }; const d = dist(f.x, f.z, x, z); return { v: clamp(1 - d / 46, 0, 1), pan: clamp((x - f.x) / 30, -1, 1) }; };

export class Game {
  constructor(stage, ui) { this.st = stage; this.ui = ui; this.send = () => { }; this.clear(); }
  clear() { this.heroes = new Map(); this.beasts = new Map(); this.fires = new Map(); this.pots = new Map(); this.shards = []; this.ravens = []; this.blot = 0; this.ink = INK_MAX; this.role = null; this.on = false; this.over = false; this.done = 0; this.pen = null; this.free = false; this.me = null; this.joy = { x: 0, z: 0 }; this.keys = {}; this.kx = this.kz = 0; this.pt = 0; this.sid = 1; this.sawSid = -1; this.dang = 0; this.names = this.names || new Map(); }
  focus() { return this.free ? this.heroes.get(this.star) : this.role === 'walker' ? this.heroes.get(this.me) : null; }

  begin(m, me) {
    const keep = this.names; this.clear(); this.names = keep; this.me = me; this.role = m.role; this.on = true; this.world = makeWorld(m.seed, m.level); this.L = this.world.land; for (const [t, p] of m.segs) for (let i = 0; i + 3 < p.length; i += 2) this.L.seg(t, p[i], p[i + 1], p[i + 2], p[i + 3]);
    this.st.world(this.world); for (const [t, p] of m.segs) if (t === 'road') for (let i = 0; i + 3 < p.length; i += 2) this.st.addRoad(p[i], p[i + 1], p[i + 2], p[i + 3]);
    this.blot = m.p; this.T = m.T; this.t = 0; this.st.uni.uBlot.value = m.p; this.st.uni.uDusk.value = clamp(m.p, 0, 1); this.ink = m.ink; m.fires.forEach(f => this.fires.set(f.id, { ...f })); this.shards = m.shards.map(s => ({ ...s, mx: s.x, mz: s.z })); this.done = this.shards.filter(s => s.done).length; for (const [id, x, z, on] of m.pots) this.pots.set(id, { id, x, z, on: !!on });
    this.world.beasts.forEach((b, i) => this.beasts.set(i, { id: i, kind: b.kind, x: b.x, z: b.z, rx: b.x, rz: b.z, dir: 1, st: 0 }));
    if (this.role === 'walker') { const p = this.heroAt(me, m.x, m.z); p.x = p.rx = m.x; p.z = p.rz = m.z; p.hp = HP; }
    this.st.mode = this.role === 'carto' ? 'map' : 'walk'; this.st.look.x = m.x; this.st.look.z = m.z;
  }
  heroAt(id, x = 0, z = 0) { let h = this.heroes.get(id); if (!h) { h = { id, hero: this.names.get(id)?.hero || 'fox', x, z, rx: x, rz: z, dir: 1, mv: 0, carry: -1, hp: HP, down: false }; this.heroes.set(id, h); } return h; }
  beastAt(id) { return this.beasts.get(id); }

  msg(m) {
    switch (m.k) {
      case 's': this.snap(m); break;
      case 'seg': this.seg(m.s); break;
      case 'fire': this.fires.set(m.id, { id: m.id, x: m.x, z: m.z, t: m.t }); if (this.role !== 'carto') { this.st.stroke('fire', [m.x, m.z, m.x, m.z]); this.st.splat(m.x, m.z, .6, 7); A.play('fire', near2(this, m.x, m.z)); } break;
      case 'say': this.say(m); break;
      case 'tp': { const h = this.heroes.get(this.me); if (h) { h.x = m.x; h.z = m.z; } break; }
      case 'ev': this.ev(m); break;
    }
  }
  snap(m) {
    this.t = m.t; this.blot = m.b; if (this.role !== 'carto' || Math.abs(this.ink - m.i) > 9 || !this.pen?.down) this.ink = m.i; if (m.sh) for (const [i, x, z] of m.sh) { this.shards[i].x = x; this.shards[i].z = z; this.shards[i].mx = x; this.shards[i].mz = z; }
    if (m.p) { const live = new Set(); for (const [id, x, z, dir, mv, down, carry, hp, help] of m.p) { live.add(id); const h = this.heroAt(id, x, z); h.down = !!down; h.carry = carry; h.hp = hp; h.help = help; if (id !== this.me) { h.x = x; h.z = z; h.dir = dir; h.mv = mv; } } for (const id of this.heroes.keys()) if (!live.has(id)) this.heroes.delete(id); }
    if (m.m) for (const [id, x, z, dir, st, hot] of m.m) { const b = this.beastAt(id); if (b) { b.x = x; b.z = z; b.dir = dir; b.st = st; b.hot = hot; } }
  }
  seg([tool, p, sid]) {
    let box = null; for (let i = 0; i + 3 < p.length; i += 2) { const b = this.L.seg(tool, p[i], p[i + 1], p[i + 2], p[i + 3], this.blot); if (b) box = box ? [Math.min(box[0], b[0]), Math.min(box[1], b[1]), Math.max(box[2], b[2]), Math.max(box[3], b[3])] : b; }
    if (box) this.st.sheet.refresh(...box); this.st.stroke(tool, p); const n = near2(this, p[0], p[1]); if (n.v > .05 && box) { if (sid !== this.sawSid || Math.random() < .12) A.play(tool, { ...n, gap: .9 }); if (tool === 'mount') this.st.shake = Math.max(this.st.shake, n.v * n.v * 1.3); } this.sawSid = sid; this.quillV = .9 * n.v;
  }
  say(m) {
    const h = this.heroes.get(m.id), own = m.id === this.me; if (h) this.ravens.push({ x: h.rx, z: h.rz, y: this.st.sheet.y(h.rx, h.rz), d: this.world.altar.x > h.rx ? 1 : -1, t: 0 });
    this.ui.note(m); A.play(this.role === 'carto' ? 'note_in' : 'note_send', { v: own || this.role === 'carto' ? .9 : .35 }); if (this.role === 'carto' && /МЕДВ|ЦАПЛ|ВОЛК|СПАС|АЙ|ТОНУ/.test(m.t)) this.dang = Math.max(this.dang, .75);
  }
  name(id) { return this.names.get(id)?.name || 'Кто-то'; }
  ev(m) {
    const h = m.id !== undefined ? this.heroes.get(m.id) : null, own = m.id === this.me, sh = m.i !== undefined ? this.shards[m.i] : null, U = this.ui;
    switch (m.e) {
      case 'alert': { const b = this.beastAt(m.b); if (b) { b.bang = 1.3; A.play(m.kind, { ...near2(this, b.x, b.z), gap: .5 }); if (own) U.hint('beast_' + m.kind); } break; }
      case 'swing': { const b = this.beastAt(m.b); if (b) b.at = 0; break; }
      case 'foil': { const b = this.beastAt(m.b); if (b) this.st.puff(b.rx, b.rz, 1, 3); break; }
      case 'hurt': if (h) { h.inv = 1.8; h.hp = m.hp; const a = m.a; if (own) { this.kx = Math.cos(a) * 26; this.kz = Math.sin(a) * 26; this.st.shake = 2.2; U.flash(); } h.hop = .35; h.hopH = 1.4; A.play('hurt', near2(this, h.x, h.z)); this.st.splat(h.rx, h.rz, .5, 6); } break;
      case 'down': if (h) { h.down = true; A.play('down', near2(this, h.x, h.z)); } if (own) U.toast('Ты упал. Держись, друзья поднимут!'); else if (this.role === 'walker') U.toast(`${this.name(m.id)} в беде. Встань рядом, чтобы поднять.`); break;
      case 'up': if (h) { h.down = false; h.hp = m.hp; h.inv = 2.4; if (own) { h.x = h.rx = m.x; h.z = h.rz = m.z; this.st.look.x = m.x; this.st.look.z = m.z; } A.play('revive', near2(this, m.x, m.z)); h.cheer = .9; } if (own && m.far) U.toast('Очнулся у алтаря.'); break;
      case 'heal': if (h) { h.hp = m.hp; if (own) A.play('revive', { v: .4, rate: 1.2 }); } break;
      case 'toss': if (h) { h.hop = .75; h.hopH = 3 + m.d * .7; if (own) { h.x = m.x; h.z = m.z; this.st.shake = 1.6; U.toast('Под ногами выросла гора!'); } else { h.x = m.x; h.z = m.z; } this.st.puff(m.x, m.z, 1.6, 6); } break;
      case 'take': if (sh) { sh.by = m.id; if (h) h.carry = m.i; A.play('pick_shard', this.role === 'carto' ? { v: .8 } : near2(this, sh.x, sh.z)); U.shards(this); U.toast(this.role === 'carto' ? 'Осколок подобрали! Веди их к алтарю.' : own ? 'Осколок у тебя. Неси к алтарю!' : `${this.name(m.id)} несёт осколок.`); } break;
      case 'drop': if (sh) { sh.by = null; sh.x = sh.rx = sh.mx = m.x; sh.z = sh.rz = sh.mz = m.z; if (h) h.carry = -1; U.shards(this); if (this.role === 'carto') U.toast('Осколок уронили! Крестик теперь в другом месте.'); } break;
      case 'place': if (sh) { sh.done = true; sh.by = null; this.done = m.n; if (h) { h.carry = -1; h.cheer = 1.6; } for (const q of this.heroes.values()) q.cheer = Math.max(q.cheer || 0, 1.2); A.play('place_shard'); A.duck(1.6); U.shards(this); this.st.shake = 1; const a = this.world.altar; for (let i = 0; i < 26; i++) this.st.fx.push({ n: 'glow', x: a.x, z: a.z + .5, y: 5, vx: (Math.random() - .5) * 16, vy: 6 + Math.random() * 9, vz: (Math.random() - .5) * 9, t: 0, L: 1.6, s: .3 + Math.random() * .3, g: 7, a: 1, r: 1, gg: .7, b: .3 }); if (m.n < 3) U.toast(`Осколок на месте: ${m.n} из 3. Клякса отступила!`); } break;
      case 'ink': { const o = this.pots.get(m.id); if (o) { o.on = false; if (this.role !== 'carto') this.st.splat(o.x, o.z, .5, 6); } this.ink = m.ink; A.play('pick_ink', { v: this.role === 'carto' || m.by === this.me ? .9 : .4 }); if (this.role === 'carto') U.toast(`${this.name(m.by)} нашёл чернила для тебя!`); U.pulse('ink'); break; }
      case 'pot': this.pots.set(m.id, { id: m.id, x: m.x, z: m.z, on: true }); break;
      case 'fireout': { const f = this.fires.get(m.id); if (f) { if (this.role !== 'carto') this.st.puff(f.x, f.z, .9, 4); this.fires.delete(m.id); } break; }
      case 'noink': A.play('deny', { gap: .4 }); U.pulse('ink'); this.stopPen(); break;
      case 'newcarto': U.toast(`Перо берёт ${this.name(m.id)}.`); break;
      case 'join': U.toast(`${this.name(m.id)} догоняет экспедицию.`); break;
    }
  }

  update(dt) {
    if (!this.on) return; for (const f of this.fires.values()) f.t = Math.max(0, f.t - dt); const h = this.role === 'walker' && !this.free ? this.heroes.get(this.me) : null;
    if (h && !this.over) {
      let x = (this.keys.r ? 1 : 0) - (this.keys.l ? 1 : 0) + this.joy.x, z = (this.keys.d ? 1 : 0) - (this.keys.u ? 1 : 0) + this.joy.z; const m = Math.hypot(x, z); if (m > 1) { x /= m; z /= m; } if (h.down) x = z = 0; const v = SPEED * (h.carry >= 0 ? .8 : 1); this.vx = (this.vx || 0) + (x * v - (this.vx || 0)) * Math.min(1, dt * 14); this.vz = (this.vz || 0) + (z * v - (this.vz || 0)) * Math.min(1, dt * 14);
      if (this.L.solid(h.x, h.z)) { const [fx, fz] = this.L.free(h.x, h.z, (a, b) => !this.L.solid(a, b)); this.kx += (fx - h.x) * 3; this.kz += (fz - h.z) * 3; }
      this.L.walk(h, this.vx + this.kx, this.vz + this.kz, dt); this.kx *= Math.exp(-dt * 8); this.kz *= Math.exp(-dt * 8); h.mv = m > .12 && !h.down ? 1 : 0; if (Math.abs(x) > .15) h.dir = x > 0 ? 1 : -1;
      this.pt -= dt; if (this.pt <= 0) { this.pt = .066; const k = `${h.x.toFixed(2)},${h.z.toFixed(2)},${h.dir},${h.mv}`; if (k !== this.lk) { this.lk = k; if (!h.down) this.send({ k: 'pos', x: Math.round(h.x * 100) / 100, z: Math.round(h.z * 100) / 100, d: h.dir, m: h.mv }); } }
    }
    if (this.pen?.down && !this.over) { const T = TOOLS[this.tool]; if (!T.stamp) this.flushPen(); } else this.ink = Math.min(INK_MAX, this.ink + (this.role === 'carto' ? INK_REGEN * dt * .5 : 0));
    // звуковая погода
    const f = this.focus(); let dg = Math.max(0, this.dang -= dt * .09); if (f) { dg = 0; for (const b of this.beasts.values()) if (b.hot) dg = Math.max(dg, clamp(1.25 - dist(b.x, b.z, f.x, f.z) / 34, 0, 1)); const bd = this.L.fallAt(f.x, f.z) - this.blot; dg = Math.max(dg, clamp(.8 - bd * 5, 0, .8) * (this.blot > .02 ? 1 : 0)); A.loop('blot', clamp(.7 - bd * 5, 0, .7) * (this.blot > .02 ? 1 : 0)); let w = 0; for (let a = 0; a < 8; a++) if (this.L.at(f.x + Math.cos(a * .785) * 7, f.z + Math.sin(a * .785) * 7) === WATER) w += .1; A.loop('water', Math.min(.6, w)); let fr = 0; for (const q of this.fires.values()) fr = Math.max(fr, 1 - dist(q.x, q.z, f.x, f.z) / 16); A.loop('fire', Math.max(0, fr)); A.loop('wild', .5 * (1 - this.blot * .8)); }
    else { A.loop('blot', this.blot > .6 ? (this.blot - .6) : 0); A.loop('wild', 0); A.loop('water', 0); A.loop('fire', 0); }
    if (this.blot > .82) dg = Math.max(dg, .8); if (this.over) dg = 0; this.dl = (this.dl || 0) - dt; if (this.dl <= 0 && !this.free) { this.dl = .3; A.danger(dg); }
    this.quillV = Math.max(0, (this.quillV || 0) - dt * 1.6); A.loop('quill', this.over ? 0 : this.pen?.down && this.pen.moving > 0 ? .85 : this.quillV * .7); if (this.pen) this.pen.moving = Math.max(0, (this.pen.moving || 0) - dt * 6);
  }
  step(e, swim, wood) { const n = near2(this, e.rx, e.rz), v = n.v * (e.id === this.me ? .55 : .25); if (this.free) return; if (swim) A.play('wade' + (Math.random() * 2 | 0), { ...n, v: v * 1.2 }); else if (wood) A.play('wood' + (Math.random() * 2 | 0), { ...n, v }); else A.play('step' + (Math.random() * 3 | 0), { ...n, v, rate: .9 + Math.random() * .25 }); }

  // --- перо картографа ---------------------------------------------------
  penMove(x, z, inside) { const p = this.pen = this.pen || { x, z }; if (Math.hypot(p.x - x, p.z - z) > .15) p.moving = 1; p.x = x; p.z = z; p.in = inside; }
  penDown(x, z) {
    if (this.over || this.role !== 'carto') return; this.penMove(x, z, true); const T = TOOLS[this.tool]; if (x < 0 || z < 0 || x > W || z > H) return;
    if (T.stamp) { if (this.ink < T.cost) { A.play('deny', { gap: .3 }); this.ui.pulse('ink'); return; } this.ink -= T.cost; this.send({ k: 'draw', tool: this.tool, p: [x, z] }); A.play('fire', { v: .8 }); return; }
    this.pen.down = true; this.pen.lx = this.pen.sx = x; this.pen.lz = this.pen.sz = z; this.sid++; this.fresh = true; this.dab(x, z, x + .1, z);
  }
  flushPen() { const p = this.pen; const k = .55; p.sx += (p.x - p.sx) * k; p.sz += (p.z - p.sz) * k; const d = dist(p.sx, p.sz, p.lx, p.lz); if (d < 1.1) return; const n = Math.ceil(d / 6); let ax = p.lx, az = p.lz; for (let i = 1; i <= n && p.down; i++) { const bx = p.lx + (p.sx - p.lx) * i / n, bz = p.lz + (p.sz - p.lz) * i / n; this.dab(ax, az, bx, bz); ax = bx; az = bz; } p.lx = p.sx; p.lz = p.sz; }
  dab(x0, z0, x1, z1) {
    const r = v => Math.round(v * 10) / 10; x0 = r(x0); z0 = r(z0); x1 = r(x1); z1 = r(z1);      // округляем сразу: у всех должна выйти одна и та же земля
    const T = TOOLS[this.tool], L = Math.max(.12, dist(x0, z0, x1, z1)), c = L * T.cost; if (this.ink - c < 0) { A.play('deny', { gap: .5 }); this.ui.pulse('ink'); this.stopPen(); return; }
    const b = this.L.seg(this.tool, x0, z0, x1, z1, this.blot); this.ink -= b ? c : c * .4; if (b) { this.st.sheet.refresh(...b); if (this.fresh) { this.fresh = false; A.play(this.tool, { v: .5, gap: .5 }); } } this.st.stroke(this.tool, [x0, z0, x1, z1], true); this.send({ k: 'draw', tool: this.tool, p: [x0, z0, x1, z1], s: this.sid });
  }
  stopPen() { if (this.pen) this.pen.down = false; }
}
