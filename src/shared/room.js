// Комната: вся логика охоты. Работает и в Node, и в браузере хозяина, и в одиночной игре.
import { W, H, WATER, MOUNT, FOREST, TOOLS, KINDS, NAMES, CROWD, CRYSTALS, INK_MAX, INK_REGEN, INK_SOUL, INK_WRONG, AIM_T, RAISE_T, STRIKE_CD, WRONG_CD, STOMP_CD, HOLD, ALTAR_R, GRAB_R, PORTAL_R, MOUNT_MAX, MOUNT_LIFE, MOUNT_REST, clamp, dist } from './const.js';
import { makeWorld, resting } from './land.js';
import { herd, wander, soulBrain, hunterBrain } from './bots.js';

const TICK = 1 / 20, f1 = v => Math.round(v * 10) / 10, rnd = (a, b) => a + Math.random() * (b - a);
export const MAX_PLAYERS = 5;

export class Room {
  constructor(code, send) { this.code = code; this.send = send; this.players = new Map(); this.phase = 'lobby'; this.carto = null; this.nid = 1; this.acc = 0; this.g = null; }
  all(m, not) { for (const p of this.players.values()) if (!p.bot && p.id !== not) this.send(p.id, m); }
  /** Тайное: слышат только души, Картограф об этом не узнаёт. */
  souls(m) { this.all(m, this.carto); }
  ev(e, d = {}) { return { k: 'ev', e, ...d }; }

  // --- люди и лобби ----------------------------------------------------
  join(id, name, bot = false) {
    if (this.players.size >= MAX_PLAYERS) { const b = [...this.players.values()].find(p => p.bot); if (b && !bot && this.phase === 'lobby') this.players.delete(b.id); else return false; }
    const used = new Set([...this.players.values()].map(p => p.c)), names = new Set([...this.players.values()].map(p => p.name)); let c = 0; while (used.has(c)) c++;
    const p = { id, bot, c, name: String(name || '').replace(/[<>]/g, '').trim().slice(0, 16) || NAMES.filter(n => !names.has(n))[Math.random() * (NAMES.length - names.size) | 0] || 'Гость' };
    this.players.set(id, p); if (!this.carto) this.carto = id; if (!bot && !this.host) this.host = id; if (this.phase === 'play') { this.enter(p); if (!bot) this.send(id, this.beginMsg(p)); } this.lobby(); return true;
  }
  leave(id) {
    const p = this.players.get(id); if (!p) return; if (this.g && p.ent) { this.drop(p); p.ent.soul = null; p.ent = null; } this.players.delete(id); const people = [...this.players.values()].filter(q => !q.bot); if (this.host === id) this.host = people[0]?.id || null;
    if (this.carto === id) { this.carto = null; if (this.phase === 'play' && people.length) { this.carto = this.addBot(); if (!this.carto) this.finish('left'); } else this.carto = people[0]?.id || [...this.players.keys()][0] || null; } if (this.phase === 'play') this.check(); this.lobby();
  }
  get empty() { return ![...this.players.values()].some(p => !p.bot); }
  lobby() { this.all({ k: 'lobby', code: this.code, phase: this.phase, host: this.host, carto: this.carto, players: [...this.players.values()].filter(p => !p.spec).map(p => ({ id: p.id, name: p.name, c: p.c, bot: p.bot })) }); }
  walkers() { return [...this.players.values()].filter(p => p.id !== this.carto && !p.spec); }
  addBot() { const id = 'bot' + this.nid++; return this.join(id, '', true) ? id : null; }

  msg(id, m) {
    const p = this.players.get(id); if (!p || !m) return; const live = this.phase === 'play', c = id === this.carto;
    switch (m.k) {
      case 'name': p.name = String(m.name || '').replace(/[<>]/g, '').trim().slice(0, 16) || p.name; this.lobby(); break;
      case 'seat': if (!live) { const q = this.players.get(m.id); if (q && (q.bot || m.id === id)) { this.carto = m.id; this.lobby(); } } break;
      case 'bot': if (!live && id === this.host) { if (m.add) this.addBot(); else { const b = [...this.players.values()].filter(q => q.bot).pop(); if (b) { this.players.delete(b.id); if (this.carto === b.id) this.carto = id; } } this.lobby(); } break;
      case 'start': if (id === this.host && !live) { while (this.walkers().length < 1) if (!this.addBot()) return; this.begin(m.seed); } break;
      case 'again': if (id === this.host && this.phase === 'end') { const ids = [...this.players.values()].filter(q => !q.bot).map(q => q.id); if (ids.length > 1) this.carto = ids[(ids.indexOf(this.carto) + 1) % ids.length]; this.phase = 'lobby'; this.lobby(); } break;
      case 'pos': if (live && !c && p.ent && p.st === 'ok' && isFinite(m.x) && isFinite(m.z)) { const e = p.ent, nx = clamp(+m.x, 0, W), nz = clamp(+m.z, 0, H), d = dist(e.x, e.z, nx, nz); if (d < 9) { p.km += d; e.x = nx; e.z = nz; e.dir = m.d < 0 ? -1 : 1; e.mv = m.m === 2 ? 2 : m.m ? 1 : 0; if (e.mv) p.still = 0; } else this.send(id, { k: 'tp', x: f1(e.x), z: f1(e.z) }); } break;
      case 'gaze': if (live && c && isFinite(m.x) && isFinite(m.z)) this.g.gaze = [clamp(+m.x, -20, W + 20), clamp(+m.z, -20, H + 20)]; break;
      case 'draw': if (live && c) this.draw(m); break;
      case 'skip': if (id === this.host && live) this.finish('quit'); break;
    }
  }

  // --- начало партии -----------------------------------------------------
  begin(seed) {
    seed = seed || (Math.random() * 1e6 | 0) + 1; const w = makeWorld(seed), ks = []; for (const k of KINDS) for (let i = 0; i < CROWD; i++) ks.push(k); ks.sort(() => Math.random() - .5);
    const n = Math.max(1, this.walkers().length), g = this.g = { w, T: [0, 640, 540, 480, 440][Math.min(4, n)], p: 0, t: 0, back: 0, ink: INK_MAX, segs: [], hills: [], peaks: [], hid: 0, hw: 0, ents: new Map(), eid: 1, gaze: [W / 2, H / 2], cry: w.crystals.map(c => ({ i: c.i, x: c.x, z: c.z, by: null, done: false })), aims: [], slams: [], born: [], scares: [], cd: 0, lock: 0, scd: 0, last: 0, portal: false, stat: { strikes: 0, wrong: 0, souls: 0 } };
    for (const k of ks) this.spawn(k, true); this.phase = 'play'; for (const p of this.players.values()) { p.brain = null; p.ent = null; if (p.id !== this.carto && !p.spec) this.enter(p); }
    for (const p of this.players.values()) if (!p.bot) this.send(p.id, this.beginMsg(p)); this.lobby();
  }
  land() { return this.g.w.land; }
  open(x, z) { const L = this.land(); return x > 3 && z > 3 && x < W - 3 && z < H - 3 && !L.solid(x, z) && L.at(x, z) !== WATER && L.fallAt(x, z) > this.g.p + .06; }
  spawn(kind, first = false) {
    const g = this.g, w = g.w; let x = 0, z = 0; for (let t = 0; t < 60; t++) { const q = w.places[Math.random() * w.places.length | 0]; x = q.x + rnd(-13, 13); z = q.z + rnd(-11, 11); if (this.open(x, z) && (first || (dist(x, z, ...g.gaze) > 45 && this.land().at(x, z) === FOREST) || t > 40)) break; }
    const e = herd({ id: g.eid++, kind, x, z, dir: Math.random() < .5 ? -1 : 1, mv: 0, soul: null }); g.ents.set(e.id, e); return e;
  }
  /** Душа входит в игру: в случайного зверя, про которого не знает никто, кроме своих. */
  enter(p) { Object.assign(p, { st: 'ok', lives: this.walkers().length === 1 ? 3 : 2, carry: -1, work: 0, still: 0, bt: 0, bl: 0, km: 0, trail: [], kinds: [], ch: 9, ent: null }); this.embody(p, this.vessel()); }
  vessel(x, z) { const g = this.g, L = this.land(), A = [...g.ents.values()].filter(e => !e.soul && L.fallAt(e.x, e.z) > g.p + .1 && (x === undefined || dist(e.x, e.z, x, z) > 46)); const B = A.filter(e => dist(e.x, e.z, ...g.gaze) > 26 && dist(e.x, e.z, g.w.altar.x, g.w.altar.z) > 24); const C = B.length ? B : A.length ? A : [...g.ents.values()].filter(e => !e.soul); return C[Math.random() * C.length | 0] || this.spawn(KINDS[Math.random() * KINDS.length | 0]); }
  embody(p, e) { p.ent = e; e.soul = p.id; e.mv = 0; e.fz = e.pn = 0; p.st = 'ok'; p.still = 0; p.bl = 0; p.kinds.push(e.kind); this.souls(this.ev('in', { id: p.id, i: e.id, x: f1(e.x), z: f1(e.z) })); }
  beginMsg(p) {
    const g = this.g, c = p.id === this.carto, m = { k: 'begin', seed: g.w.seed, role: c ? 'carto' : 'soul', segs: g.segs, p: g.p, ink: g.ink, n: g.cry.filter(q => q.done).length, portal: g.portal, a: this.crowd() };
    if (!c) { m.cry = g.cry.map(q => [q.i, f1(q.x), f1(q.z), q.done ? 1 : 0, q.by || 0]); m.who = this.who(); m.e = p.ent?.id || 0; } return m;
  }
  crowd() { return [...this.g.ents.values()].map(e => [e.id, KINDS.indexOf(e.kind), f1(e.x), f1(e.z), e.dir, e.mv]); }
  who() { return this.walkers().map(p => [p.id, p.ent?.id || 0, p.carry, p.lives, Math.round(p.work / HOLD * 100), p.st === 'ok' ? 0 : p.st === 'ghost' ? 1 : p.st === 'dead' ? 2 : 3]); }

  // --- перо, кулак, горы и реки --------------------------------------------
  draw(m) {
    const g = this.g, T = TOOLS[m.tool]; if (!T || T.gen || !Array.isArray(m.p)) return; const pts = m.p.map(Number).filter(isFinite).slice(0, 80), hill = m.tool === 'mount', id = hill ? Math.max(g.hid + 1, m.n | 0) : 0, sid = m.s | 0, no = () => this.send(this.carto, this.ev('noink', hill ? { n: id } : {}));
    if (T.stamp) {
      const [x, z] = pts; if (!(x >= 0 && z >= 0 && x <= W && z <= H) || g.ink < T.cost || (m.tool === 'strike' ? g.cd > 0 || g.lock > 0 : g.scd > 0)) return no(); g.ink -= T.cost;
      if (m.tool === 'strike') { g.cd = STRIKE_CD; g.stat.strikes++; g.aims.push({ x, z, t: AIM_T }); this.all(this.ev('aim', { x: f1(x), z: f1(z) })); } else { g.scd = STOMP_CD; g.slams.push({ x, z, t: RAISE_T }); this.all(this.ev('raise', { x: f1(x), z: f1(z) })); }
      for (const p of this.players.values()) if (p.bot && p.ent) p.brain?.sense?.(m.tool, x, z); return;
    }
    if (hill && resting(g.peaks, g.t, [...pts.slice(0, 2), ...pts.slice(-2)], .6)) return no(); const out = []; let size = 0; for (let i = 0; i + 3 < pts.length; i += 2) { const q = [m.tool, pts[i], pts[i + 1], pts[i + 2], pts[i + 3], g.p], n = this.land().size(...q, sid), c = n * T.cost; if (g.ink - c < -4) { no(); break; } this.land().seg(...q, id, sid); g.ink -= c; size += n; if (!out.length) out.push(f1(pts[i]), f1(pts[i + 1])); out.push(f1(pts[i + 2]), f1(pts[i + 3])); }
    if (out.length < 4) return; const s = hill ? [m.tool, out, sid, id] : [m.tool, out, sid]; g.segs.push(s); this.all({ k: 'seg', s }, this.carto); if (hill) { g.hid = id; g.hw += size; g.hills.push({ id, t: g.t, w: size }); g.peaks.push({ t: g.t, q: [...out.slice(0, 2), ...out.slice(-2)] }); this.crumble(); }
    const L = this.land(); for (const e of g.ents.values()) if (L.solid(e.x, e.z)) { const [x, z] = L.free(e.x, e.z, (a, b) => !L.solid(a, b) && !L.solid(a - 1, b) && !L.solid(a + 1, b) && !L.solid(a, b - 1) && !L.solid(a, b + 1)); e.x = x; e.z = z; e.path = null; if (e.soul) this.send(e.soul, { k: 'tp', x: f1(x), z: f1(z), hop: 1 }); this.all(this.ev('hop', { i: e.id })); }
  }
  /** Горы не вечны: осыпаются по возрасту, а сверх общего предела — начиная с самых старых. */
  crumble() {
    const g = this.g, H = g.hills, ids = []; while (g.peaks.length && g.t - g.peaks[0].t > MOUNT_REST) g.peaks.shift(); while (H.length && (g.t - H[0].t > MOUNT_LIFE || g.hw > MOUNT_MAX)) { const h = H.shift(); g.hw = H.length ? g.hw - h.w : 0; ids.push(h.id); }
    if (ids.length) { this.land().melt(ids); g.segs.push(['melt', ids]); this.all({ k: 'seg', s: ['melt', ids] }); }
  }
  stab(a) {
    const g = this.g, hit = [...g.ents.values()].filter(e => dist(e.x, e.z, a.x, a.z) < TOOLS.strike.r); let souls = 0, wrong = 0;
    for (const e of hit) { g.ents.delete(e.id); if (e.soul) { souls++; this.kill(this.players.get(e.soul), e, a); } else { wrong++; g.born.push({ kind: e.kind, t: rnd(6, 13) }); } }
    g.stat.souls += souls; g.stat.wrong += wrong; g.ink = clamp(g.ink + souls * INK_SOUL - wrong * INK_WRONG, 0, INK_MAX); if (wrong && !souls) g.lock = WRONG_CD; this.scare(a.x, a.z, 17);
    this.all(this.ev('stab', { x: f1(a.x), z: f1(a.z), d: hit.map(e => e.id), s: souls, w: wrong, l: g.lock > 0 ? WRONG_CD : 0 })); this.check();
  }
  scare(x, z, r) { const g = this.g; g.scares.push({ x, z, t: 3.4 }); for (const e of g.ents.values()) if (!e.soul && dist(e.x, e.z, x, z) < r) { e.pn = rnd(1.5, 3); e.px = x; e.pz = z; e.pd = rnd(0, .25); e.fz = e.fd = 0; e.path = null; } }
  slam(a) { const g = this.g; for (const e of g.ents.values()) if (!e.soul && !(e.pn > 0) && dist(e.x, e.z, a.x, a.z) < TOOLS.stomp.r) e.fd = rnd(.02, .3); this.all(this.ev('slam', { x: f1(a.x), z: f1(a.z) })); g.lastSlam = { x: a.x, z: a.z, at: g.t }; }

  drop(p) { if (p.carry < 0) return; const c = this.g.cry[p.carry]; c.by = null; c.x = p.ent.x; c.z = p.ent.z; c.lock = .8; p.carry = -1; this.souls(this.ev('drop', { i: c.i, x: f1(c.x), z: f1(c.z) })); }
  kill(p, e, a) { if (!p) return; this.drop(p); p.ent = null; p.lives--; p.work = 0; this.souls(this.ev('out', { id: p.id, x: f1(e.x), z: f1(e.z), l: p.lives })); if (p.lives > 0) { p.st = 'ghost'; p.gt = 2.4; p.at = a; } else p.st = 'dead'; }
  check() { if (this.phase !== 'play') return; const ws = this.walkers(); if (!ws.some(p => p.st === 'ok' || p.st === 'ghost')) this.finish(ws.some(p => p.st === 'free') ? 'free' : 'all'); }

  step(dt) { this.acc = Math.min(this.acc + dt, .4); while (this.acc >= TICK) { this.acc -= TICK; if (this.phase === 'play') this.tick(TICK); } }
  tick(dt) {
    const g = this.g, L = this.land(), a = g.w.altar; g.t += dt; g.cd -= dt; g.lock -= dt; g.scd -= dt; g.ink = Math.min(INK_MAX, g.ink + INK_REGEN * (.65 + .35 * this.walkers().length) * dt);
    if (g.portal) g.p = Math.min(1, g.p + g.rush * dt); else { const q = Math.max(0, (g.t - 45) / (g.T - 45)); g.p = clamp(Math.pow(q, 1.12) - g.back, 0, 1); }
    this.crumble(); for (const s of g.scares) s.t -= dt; g.scares = g.scares.filter(s => s.t > 0); for (const q of g.aims) if ((q.t -= dt) <= 0) { this.stab(q); if (this.phase !== 'play') return; } g.aims = g.aims.filter(q => q.t > 0); for (const q of g.slams) if ((q.t -= dt) <= 0) this.slam(q); g.slams = g.slams.filter(q => q.t > 0); for (const b of g.born) if ((b.t -= dt) <= 0) this.spawn(b.kind); g.born = g.born.filter(b => b.t > 0);
    for (const p of this.players.values()) if (p.bot) { const c = p.id === this.carto; if (!p.brain || (p.brain.kind === 'carto') !== c) p.brain = c ? hunterBrain(this, p) : soulBrain(this, p); p.brain.step(dt); if (this.phase !== 'play') return; }
    for (const e of g.ents.values()) if (!e.soul) wander(this, e, dt);

    for (const p of this.walkers()) {
      if (p.st === 'ghost' && (p.gt -= dt) <= 0) { this.embody(p, this.vessel(p.at.x, p.at.z)); continue; } const e = p.ent; if (p.st !== 'ok' || !e) continue;
      p.still += dt; p.bt += dt; if (p.bt > 1) { p.bt = 0; const n = p.trail.length; if (!n || dist(e.x, e.z, p.trail[n - 2], p.trail[n - 1]) > 1.2) p.trail.push(f1(e.x), f1(e.z)); }
      if (L.inBlot(e.x, e.z, g.p)) { p.bl += dt; if (p.bl > 2.4) { g.ents.delete(e.id); this.all(this.ev('sink', { i: e.id, x: f1(e.x), z: f1(e.z) })); this.kill(p, e, { x: e.x, z: e.z }); this.check(); if (this.phase !== 'play') return; continue; } } else p.bl = Math.max(0, p.bl - dt);
      if (g.portal) { if (dist(e.x, e.z, a.x, a.z) < PORTAL_R) { p.st = 'free'; p.ent = null; g.ents.delete(e.id); this.all(this.ev('free', { i: e.id, id: p.id, x: f1(e.x), z: f1(e.z) })); this.check(); if (this.phase !== 'play') return; } continue; }
      // взять и положить можно, только постояв спокойно
      const c = p.carry < 0 ? g.cry.find(q => !q.done && !q.by && !(q.lock > 0) && dist(q.x, q.z, e.x, e.z) < GRAB_R) : null, home = p.carry >= 0 && dist(e.x, e.z, a.x, a.z) < ALTAR_R; p.work = (c || home) && p.still > .12 ? p.work + dt : Math.max(0, p.work - dt * 3);
      if (p.work >= HOLD) { p.work = 0; if (c) { c.by = p.id; p.carry = c.i; p.ch = rnd(8, 14); this.souls(this.ev('take', { i: c.i, id: p.id })); } else { const q = g.cry[p.carry]; q.done = true; q.by = null; p.carry = -1; g.back += .035; const n = g.cry.filter(u => u.done).length, d = 24 - n * 3, u = Math.random() * 6.283, v = Math.sqrt(Math.random()) * d; this.souls(this.ev('place', { i: q.i, id: p.id, n })); this.send(this.carto, this.ev('ring', { x: f1(a.x + Math.cos(u) * v), z: f1(a.z + Math.sin(u) * v), r: d + 8, n })); this.hunter('ring', a.x + Math.cos(u) * v, a.z + Math.sin(u) * v, d + 8); if (n >= CRYSTALS) this.portal(); } }
      if (p.carry >= 0 && (p.ch -= dt) <= 0) { p.ch = rnd(13, 18); const u = Math.random() * 6.283, v = Math.sqrt(Math.random()) * 13, x = e.x + Math.cos(u) * v, z = e.z + Math.sin(u) * v; this.send(this.carto, this.ev('chime', { x: f1(x), z: f1(z), r: 17 })); this.send(p.id, this.ev('ding')); this.hunter('chime', x, z, 17); }
    }
    for (const c of g.cry) { c.lock = Math.max(0, (c.lock || 0) - dt); if (!c.done && !c.by && L.fallAt(c.x, c.z) < g.p + .05) { const o = g.w.core, d = dist(c.x, c.z, o.x, o.z); if (d > 6) { c.x += (o.x - c.x) / d * dt * 2; c.z += (o.z - c.z) / d * dt * 2; c.mv = 1; } } }
    if (g.p >= .985) { for (const p of this.walkers()) if (p.st === 'ok' || p.st === 'ghost') p.st = 'dead'; this.check(); return; }
    if ((g.last += dt) >= .1) { g.last = 0; this.snap(); }
  }
  hunter(k, x, z, r) { const c = this.players.get(this.carto); if (c?.bot) c.brain?.hear?.(k, x, z, r); }
  /** Все пять на месте: алтарь виден всем, Клякса рвётся к нему. Теперь можно и паниковать. */
  portal() { const g = this.g; g.portal = true; g.rush = Math.max(.012, (.97 - g.p) / 48); const s = ['hold', [f1(g.w.altar.x), f1(g.w.altar.z)]]; this.land().hold(...s[1]); g.segs.push(s); this.all({ k: 'seg', s }); this.all(this.ev('portal', { x: s[1][0], z: s[1][1] })); this.hunter('portal', g.w.altar.x, g.w.altar.z, 5); }

  snap() {
    const g = this.g, base = { k: 's', t: f1(g.t), b: Math.round(g.p * 1e4) / 1e4, i: Math.round(g.ink), a: this.crowd() }, full = { ...base, w: this.who(), g: [f1(g.gaze[0]), f1(g.gaze[1])] }, mv = g.cry.filter(c => !c.done && !c.by && c.mv).map(c => [c.i, f1(c.x), f1(c.z)]); if (mv.length) full.c = mv;
    const c = { ...base, l: Math.max(0, f1(g.lock)), n: this.walkers().map(p => p.st === 'dead' || p.st === 'free' ? 0 : p.lives) }; for (const p of this.players.values()) if (!p.bot) this.send(p.id, p.id === this.carto ? c : full);
  }
  finish(why) {
    if (this.phase !== 'play') return; this.phase = 'end'; const g = this.g, ws = this.walkers();
    this.all({ k: 'end', why, time: Math.round(g.t), n: g.cry.filter(c => c.done).length, stat: g.stat, b: g.p, altar: [f1(g.w.altar.x), f1(g.w.altar.z)], who: ws.map(p => ({ id: p.id, name: p.name, c: p.c, kinds: p.kinds, free: p.st === 'free', t: p.trail })) }); this.lobby();
  }
}
