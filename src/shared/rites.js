// Ритуалы: что души должны сделать на острове, чтобы открылся портал. Каждый заставляет вести себя не по-звериному.
import { HOLD, ALTAR_R, GRAB_R, CRYSTALS, WALK, HEAVY, dist, clamp } from './const.js';

const f1 = v => Math.round(v * 10) / 10, rnd = (a, b) => a + Math.random() * (b - a);

class Rite {
  constructor(room, need) { this.room = room; this.g = room.g; this.need = need; this.done = 0; this.part = 0; this.spots = []; }
  alive() { return this.room.walkers().filter(p => p.st === 'ok' || p.st === 'ghost'); }
  still(p) { return p.st === 'ok' && p.ent && p.still > .12; }
  /** Что душа делает, стоя на этом месте: { time, fire } или null. */
  at() { return null; }
  tick() { }
  states() { return this.spots.map(s => s.t > 0 ? 2 : s.on ? 1 : 0); }
  /** Шаг ритуала сделан. Картографу достаётся неточный круг, с каждым разом поуже. */
  step(x, z, d, more = {}) {
    const r = this.room; this.done++; this.part = 0; this.g.back += .035; const u = Math.random() * 6.283, v = Math.sqrt(Math.random()) * d, cx = f1(x + Math.cos(u) * v), cz = f1(z + Math.sin(u) * v);
    r.souls(r.ev('place', { x: f1(x), z: f1(z), n: this.done, ...more })); r.toCarto(r.ev('ring', { x: cx, z: cz, r: d + 8, n: this.done })); r.hunter('ring', cx, cz, d + 8); if (this.done >= this.need) r.portal();
  }
  /** Места не остаются в Кляксе: сползают к середине острова. */
  drift(dt) { const g = this.g, o = g.w.core, L = this.room.land(); for (const c of this.spots) if (!c.done && !c.by && L.fallAt(c.x, c.z) < g.p + .05) { const d = dist(c.x, c.z, o.x, o.z); if (d > 6) { c.x += (o.x - c.x) / d * dt * 2; c.z += (o.z - c.z) / d * dt * 2; c.mv = 1; } } }
}

/** Пять кристаллов отнести на алтарь. Большой компании они просыпаются по двое, иначе всё решилось бы за минуту. */
class Crystals extends Rite {
  constructor(room) { super(room, CRYSTALS); this.spots = this.g.w.crystals.map(c => ({ i: c.i, x: c.x, z: c.z, by: null, done: false, off: true })); this.wide = [5, 5, 3, 2, 2][Math.min(4, room.walkers().length)]; for (let i = 0; i < this.wide; i++) this.wake(); }
  wake() { const A = this.spots.filter(q => q.off), q = A[Math.random() * A.length | 0]; if (q) { q.off = false; if (this.room.phase === 'play') this.room.souls(this.room.ev('wake', { i: q.i, x: f1(q.x), z: f1(q.z) })); } }
  at(p, e, far = 0) {
    const a = this.g.w.altar; if (p.carry >= 0) return dist(e.x, e.z, a.x, a.z) < ALTAR_R + far * .5 ? { time: HOLD, fire: () => this.put(p) } : null;
    const c = this.spots.find(q => !q.done && !q.by && !q.off && !(q.lock > 0) && !(q.no === p.id && q.nt > 0) && dist(q.x, q.z, e.x, e.z) < GRAB_R + far); return c ? { time: HOLD, fire: () => { c.by = p.id; p.carry = c.i; p.ct = 0; p.ch = rnd(8, 14); this.room.souls(this.room.ev('take', { i: c.i, id: p.id })); } } : null;
  }
  put(p) { const a = this.g.w.altar, q = this.spots[p.carry]; q.done = true; q.by = null; p.carry = -1; p.did++; this.nap = 9; this.step(a.x, a.z, 21 - this.done * 3, { i: q.i, id: p.id }); }
  drop(p, tired) { if (p.carry < 0) return; const c = this.spots[p.carry], e = p.ent; c.by = null; if (e) { c.x = e.x; c.z = e.z; } c.lock = .8; if (tired) { c.no = p.id; c.nt = 20; } p.carry = -1; this.room.souls(this.room.ev('drop', { i: c.i, x: f1(c.x), z: f1(c.z) })); }
  tick(dt) {
    if (this.nap > 0 && (this.nap -= dt) <= 0) while (this.spots.filter(q => !q.off && !q.done).length < this.wide && this.spots.some(q => q.off)) this.wake();
    for (const c of this.spots) { c.lock = Math.max(0, (c.lock || 0) - dt); c.nt = Math.max(0, (c.nt || 0) - dt); }
    // нести вечно нельзя: предатель не спрячет кристалл у себя
    for (const p of this.alive()) if (p.carry >= 0 && p.ent) { if ((p.ct += dt) > HEAVY) { this.drop(p, true); continue; } if ((p.ch -= dt) <= 0) { p.ch = rnd(13, 18) - this.room.walkers().length * 1.6; this.room.hum(p.ent.x, p.ent.z, 12, 16); this.room.send(p.id, this.room.ev('ding')); } }
    this.drift(dt);
  }
  states() { return this.spots.map(s => s.done ? 2 : s.by ? 1 : s.off ? 3 : 0); }
}

/** Два колокольчика на разных концах должны звенеть одновременно. */
class Bells extends Rite {
  constructor(room) { super(room, [3, 2, 4, 5, 5][Math.min(4, room.walkers().length)]); this.spots = this.g.w.crystals.map(c => ({ i: c.i, x: c.x, z: c.z, on: false, t: 0 })); this.light(); }
  light() {
    const L = this.room.land(), S = this.spots, ok = S.filter(s => L.fallAt(s.x, s.z) > this.g.p + .1), A = ok.length > 1 ? ok : S, pairs = []; for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) pairs.push([A[i], A[j], dist(A[i].x, A[i].z, A[j].x, A[j].z)]);
    const old = S.filter(s => s.on), fresh = pairs.filter(q => !(old.includes(q[0]) && old.includes(q[1]))), one = this.room.walkers().length === 1 ? -1 : 1, P = (fresh.length ? fresh : pairs).sort((a, b) => (b[2] - a[2]) * one), q = P[Math.random() * Math.ceil(P.length / 2) | 0]; for (const s of S) { s.on = s === q[0] || s === q[1]; s.t = 0; } this.pair = q;
  }
  /** Сколько колокольчик качается: вдвоём надо успеть вместе, одному хватает времени добежать. */
  swing() { const n = this.alive().length, d = dist(this.pair[0].x, this.pair[0].z, this.pair[1].x, this.pair[1].z); return n >= 3 || (n === 2 && this.room.walkers().length === 2) ? 5 : d / WALK * 1.25 + 4; }
  at(p, e, far = 0) { const b = this.spots.find(q => q.on && q.t < 1 && dist(q.x, q.z, e.x, e.z) < GRAB_R + .8 + far); return b ? { time: 1.2, fire: () => { b.t = this.swing(); p.did++; this.room.souls(this.room.ev('bell', { i: b.i, x: f1(b.x), z: f1(b.z) })); { const solo = this.room.walkers().length === 1 ? 14 : 0; this.room.hum(b.x, b.z, 15 + solo, 20 + solo); } if (this.pair.every?.(q => typeof q === 'number' || q.t > 0)) { const [u, v] = this.pair; this.step((u.x + v.x) / 2, (u.z + v.z) / 2, 40); if (this.done < this.need) this.light(); } } } : null; }
  tick(dt) { for (const s of this.spots) s.t = Math.max(0, s.t - dt); this.part = this.spots.some(s => s.t > 0) ? .5 : 0; this.drift(dt); if (this.pair.some?.(q => q.on && this.room.land().fallAt(q.x, q.z) < this.g.p - .03)) this.light(); }
}

/** Встать вместе вокруг камня и не шевелиться. */
class Circle extends Rite {
  constructor(room) { super(room, [4, 5, 5, 5, 5][Math.min(4, room.walkers().length)]); this.spots = this.g.w.crystals.map(c => ({ i: c.i, x: c.x, z: c.z, on: false, t: 0 })); this.hold = 0; this.light(); }
  light() { const L = this.room.land(), old = this.spots.find(s => s.on), A = this.spots.filter(s => s !== old && L.fallAt(s.x, s.z) > this.g.p + .1), B = A.length ? A : this.spots.filter(s => s !== old); for (const s of this.spots) s.on = false; this.hot = B[Math.random() * B.length | 0]; this.hot.on = true; this.hold = 0; }
  /** Сколько душ нужно: без одного, если вас трое и больше, иначе предатель сорвал бы всё, просто не придя. */
  seats() { const n = this.alive().length; return clamp(n >= 3 ? n - 1 : n, 1, 3); }
  tick(dt) {
    const s = this.hot, S = this.seats(), T = S === 1 ? 8 : 6, here = this.alive().filter(p => (this.still(p) && dist(p.ent.x, p.ent.z, s.x, s.z) < 6.5) || p.reach > 0); if (here.length >= S && (this.sing = (this.sing || 0) - dt) <= 0) { this.sing = 9; this.room.hum(s.x, s.z, 20, 25); } this.hold = here.length >= S ? this.hold + dt : Math.max(0, this.hold - dt * 1.5); this.part = Math.min(1, this.hold / T); s.n = here.length;
    for (const p of this.alive()) p.show = here.includes(p) ? here.length >= S ? this.part : .06 : 0; if (this.hold >= T) { for (const p of here) p.did++; this.step(s.x, s.z, 17); if (this.done < this.need) this.light(); } this.drift(dt); if (this.room.land().fallAt(s.x, s.z) < this.g.p - .03) this.light();
  }
}

/** Привести зверей к алтарю: они идут за тем, кто шёл рядом шагом. */
class Herd extends Rite {
  constructor(room) { super(room, 4); this.n = 0; this.per = [2, 2, 2, 3, 4][Math.min(4, room.walkers().length)]; this.fake = 2; }
  tail(id) { return [...this.g.ents.values()].filter(e => e.lead === id); }
  tick(dt) {
    const g = this.g, a = g.w.altar; for (const p of this.alive()) { const e = p.ent; if (!e || p.st !== 'ok') continue; const T = this.tail(e.id); if (e.mv === 1 && T.length < 4) for (const q of g.ents.values()) if (!q.soul && !q.fake && !q.lead && !(q.led > 0) && !(q.pn > 0) && !q.st && dist(q.x, q.z, e.x, e.z) < 4.2) { q.lead = e.id; q.leadT = 26; q.leadN = T.length + 1; q.path = null; q.fz = 0; break; }
      if (dist(e.x, e.z, a.x, a.z) < 13) for (const q of T) if (dist(q.x, q.z, a.x, a.z) < 9.5) { q.lead = 0; q.led = 32; q.t = 2; p.did += .34; this.n++; this.part = this.n % this.per / this.per; this.room.souls(this.room.ev('herd', { i: q.id, x: f1(q.x), z: f1(q.z) })); if (!(this.n % this.per)) { this.step(a.x, a.z, 21 - this.done * 3); if (this.done >= this.need) return; } } }
    // пара ложных верениц: не всякий хвост ведёт душа
    if ((this.fake -= dt) <= 0) { this.fake = rnd(4, 8); const N = [...g.ents.values()].filter(e => !e.soul && !e.fake && !e.lead && !(e.pn > 0)), l = N[Math.random() * N.length | 0]; if (l) { let k = 0; for (const q of N) if (q !== l && k < 4 && dist(q.x, q.z, l.x, l.z) < 14) { q.lead = l.id; q.leadT = rnd(12, 24); q.leadN = ++k; q.path = null; } } }
  }
}

export const makeRite = (room, kind) => new ({ crystals: Crystals, bells: Bells, circle: Circle, herd: Herd }[kind])(room);
