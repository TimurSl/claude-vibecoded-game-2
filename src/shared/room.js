// Комната: вся логика партии. Работает и в Node, и в браузере хозяина, и в одиночной игре.
import { W, H, MEADOW, WATER, MOUNT, FOREST, TOOLS, BEASTS, HEROES, HERO_NAMES, INK_MAX, INK_REGEN, INK_POT, HP, SPEED, FIRE_LIFE, FIRE_SAFE, FIRE_HEAL, ALTAR_R, CROW_CD, FEAR_TYPE, clamp, dist } from './const.js';
import { makeWorld, findPath, coarse } from './land.js';
import { walkerBrain, cartoBrain } from './bots.js';

const TICK = 1 / 20;
export const MAX_PLAYERS = 5;
const f1 = v => Math.round(v * 10) / 10;

export class Room {
  constructor(code, send) {
    this.code = code; this.send = send;           // send(id, сообщение)
    this.players = new Map(); this.phase = 'lobby'; this.carto = null; this.level = 1; this.nid = 1; this.acc = 0; this.t = 0; this.g = null; this.cartoTurn = 0; this.botRole = null;
  }
  all(m, not) { for (const p of this.players.values()) if (!p.bot && p.id !== not) this.send(p.id, m); }

  // --- люди и лобби ----------------------------------------------------
  join(id, name, hero, bot = false) {
    if (this.players.size >= MAX_PLAYERS) { const b = [...this.players.values()].find(p => p.bot); if (b && !bot && this.phase === 'lobby') this.players.delete(b.id); else return false; }
    const used = new Set([...this.players.values()].map(p => p.hero));
    if (!HEROES.includes(hero) || used.has(hero)) hero = HEROES.find(h => !used.has(h)) || 'fox';
    const p = { id, bot, name: String(name || HERO_NAMES[hero]).replace(/[<>]/g, '').trim().slice(0, 16) || HERO_NAMES[hero], hero, x: 0, z: 0, dir: 1, mv: 0, hp: HP, st: 'ok', carry: -1, sayT: 0, inv: 0, downT: 0, helpT: 0, healT: 0, blotT: 0, km: 0, trail: [], bt: 0 };
    this.players.set(id, p); if (!this.carto) this.carto = id; if (!bot && !this.host) this.host = id;
    if (this.phase === 'play') { this.place(p); this.send(id, this.beginMsg(p)); this.ev('join', { id }); }
    this.lobby(); return true;
  }
  leave(id) {
    const p = this.players.get(id); if (!p) return; this.drop(p); this.players.delete(id);
    const people = [...this.players.values()].filter(q => !q.bot);
    if (this.host === id) this.host = people[0]?.id || null;
    if (this.carto === id) {
      this.carto = people[0]?.id || [...this.players.keys()][0] || null;
      if (this.phase === 'play' && this.carto) { const c = this.players.get(this.carto); this.drop(c); if (!c.bot) this.send(c.id, this.beginMsg(c)); this.ev('newcarto', { id: this.carto }); }
    }
    if (this.phase === 'play' && !this.walkers().length) this.finish(false, 'alone');
    this.lobby();
  }
  get empty() { return ![...this.players.values()].some(p => !p.bot); }
  lobby() { this.all({ k: 'lobby', code: this.code, phase: this.phase, host: this.host, carto: this.carto, level: this.level, players: [...this.players.values()].map(p => ({ id: p.id, name: p.name, hero: p.hero, bot: p.bot })) }); }
  walkers() { return [...this.players.values()].filter(p => p.id !== this.carto); }

  msg(id, m) {
    const p = this.players.get(id); if (!p || !m) return;
    switch (m.k) {
      case 'hero': if (this.phase === 'lobby' && HEROES.includes(m.hero) && ![...this.players.values()].some(q => q.hero === m.hero)) { p.hero = m.hero; this.lobby(); } break;
      case 'name': p.name = String(m.name || '').replace(/[<>]/g, '').trim().slice(0, 16) || p.name; this.lobby(); break;
      case 'seat': if (this.phase === 'lobby') { this.carto = this.players.has(m.id) && (this.players.get(m.id).bot || m.id === id) ? m.id : id; this.lobby(); } break;
      case 'bot': if (this.phase === 'lobby' && id === this.host) { if (m.add) this.addBot(); else { const b = [...this.players.values()].filter(q => q.bot).pop(); if (b) { this.players.delete(b.id); if (this.carto === b.id) this.carto = id; } } this.lobby(); } break;
      case 'start': if (id === this.host && this.phase !== 'play') { if (this.players.size < 2) this.addBot(); this.begin(m.seed); } break;
      case 'again': if (id === this.host && this.phase === 'end') { this.rotate(); this.phase = 'lobby'; this.lobby(); } break;
      case 'pos': if (this.g && this.phase === 'play' && p.st !== 'down' && id !== this.carto && isFinite(m.x) && isFinite(m.z)) { const nx = clamp(+m.x, 0, W), nz = clamp(+m.z, 0, H), d = dist(p.x, p.z, nx, nz); if (d < 14) { p.km += d; p.x = nx; p.z = nz; p.dir = m.d < 0 ? -1 : 1; p.mv = m.m ? 1 : 0; } else this.send(id, { k: 'tp', x: p.x, z: p.z }); } break;
      case 'draw': if (id === this.carto && this.phase === 'play') this.draw(id, m); break;
      case 'crow': this.crow(p); break;
      case 'skip': if (id === this.host && this.phase === 'play') this.finish(false, 'quit'); break;
    }
  }
  addBot() { const id = 'bot' + this.nid++, used = new Set([...this.players.values()].map(p => p.hero)), h = HEROES.find(q => !used.has(q)); if (!h) return null; return this.join(id, HERO_NAMES[h], h, true) ? id : null; }
  rotate() { const ids = [...this.players.values()].filter(p => !p.bot).map(p => p.id); if (ids.length > 1) { const i = ids.indexOf(this.carto); this.carto = ids[(i + 1) % ids.length]; } if (this.won) this.level = Math.min(5, this.level + 1); }

  // --- партия -----------------------------------------------------------
  begin(seed) {
    seed = seed || (Math.random() * 1e6 | 0) + 1;
    const w = makeWorld(seed, this.level), n = Math.max(1, this.walkers().length);
    this.g = { w, T: 450 - this.level * 25, p: 0, t: 0, push: 0, ink: INK_MAX, segs: [], fires: [], pots: w.pots.map((q, i) => ({ ...q, id: i, on: true, t: 0 })), shards: w.shards.map(s => ({ i: s.i, x: s.x, z: s.z, by: null, done: false })), beasts: w.beasts.map((b, i) => ({ id: i, kind: b.kind, x: b.x, z: b.z, hx: b.x, hz: b.z, dir: 1, st: 'idle', t: Math.random() * 3, tgt: null, path: null, pi: 0, rp: 0, cd: 0, mv: 0 })), stat: { ink: 0, foiled: 0, hits: 0, notes: 0, revives: 0 }, roads: [], last: 0 };
    if (n === 1 && this.level === 1) this.g.beasts.splice(-1, 1);
    this.phase = 'play'; this.won = false; let i = 0;
    for (const p of this.players.values()) { Object.assign(p, { hp: HP, st: 'ok', carry: -1, sayT: 0, inv: 2, downT: 0, helpT: 0, healT: 0, blotT: 0, km: 0, trail: [], brain: null }); this.place(p, i++); if (!p.bot) this.send(p.id, this.beginMsg(p)); }
    this.lobby();
  }
  place(p, i = Math.random() * 6) { const a = this.g.w.altar, q = i * 1.256 + .4; p.x = a.x + Math.cos(q) * 6; p.z = a.z + 3 + Math.sin(q) * 3.4; }
  beginMsg(p) {
    const g = this.g, c = p.id === this.carto;
    return { k: 'begin', seed: g.w.seed, level: g.w.level, carto: this.carto, role: c ? 'carto' : 'walker', x: f1(p.x), z: f1(p.z), T: g.T, segs: g.segs, fires: g.fires.map(f => ({ id: f.id, x: f.x, z: f.z, t: f.t })), shards: g.shards.map(s => ({ i: s.i, x: f1(s.x), z: f1(s.z), done: s.done, by: s.by })), pots: g.pots.map(q => [q.id, f1(q.x), f1(q.z), q.on ? 1 : 0]), p: g.p, ink: g.ink };
  }
  ev(e, d = {}, to) { const m = { k: 'ev', e, ...d }; if (to) this.send(to, m); else this.all(m); }

  /** Ворон носит картинки: знак зверя, знак места, просьбу. Нужен только рядом с ботами, люди переговариваются голосом. */
  crow(p, m) {
    const c = this.players.get(this.carto), g = this.g; if (!g || this.phase !== 'play' || p.sayT > 0 || p.id === this.carto || !(c?.bot || p.bot)) return false; p.sayT = CROW_CD;
    if (!m) { const L = g.w.land, b = g.beasts.find(q => q.tgt === p.id && (q.st === 'chase' || q.st === 'attack')), sh = g.shards.find(q => !q.done && !q.by && dist(q.x, q.z, p.x, p.z) < 22); m = { b: b?.kind || null, t: b ? 'help' : L.at(p.x, p.z) === WATER && !L.roadAt(p.x, p.z) ? 'swim' : sh ? 'wall' : 'where' }; }
    let k = -1, d = 24; g.w.marks.forEach((q, i) => { const e = dist(q.x, q.z, p.x, p.z); if (e < d) { d = e; k = i; } }); m.m = k; this.all({ k: 'crow', id: p.id, b: m.b || null, m: k, t: m.t }); g.stat.notes++; if (c?.bot && c.brain) c.brain.hear(p, m); return true;
  }

  /** Кусок мазка: точки [x,z,x,z…]. Чернила считаем здесь же. */
  draw(id, m) {
    const g = this.g, T = TOOLS[m.tool]; if (!T || !Array.isArray(m.p)) return;
    const pts = m.p.map(Number).filter(isFinite).slice(0, 80);
    if (T.stamp) {
      const [x, z] = pts; if (g.ink < T.cost || !(x > 2 && z > 2 && x < W - 2 && z < H - 2) || g.w.land.inBlot(x, z, g.p)) { this.ev('noink', {}, id); return; }
      g.ink -= T.cost; g.stat.ink += T.cost; const f = { id: this.nid++, x: f1(x), z: f1(z), t: FIRE_LIFE }; g.fires.push(f); this.all({ k: 'fire', ...f }); return;
    }
    const out = []; let spent = 0;
    for (let i = 0; i + 3 < pts.length; i += 2) {
      const L = Math.min(60, dist(pts[i], pts[i + 1], pts[i + 2], pts[i + 3])), c = Math.max(.12, L) * T.cost; if (g.ink - c < -4) { this.ev('noink', {}, id); break; }
      if (g.w.land.seg(m.tool, pts[i], pts[i + 1], pts[i + 2], pts[i + 3], g.p)) { g.ink -= c; spent += c; } else { g.ink -= c * .4; spent += c * .4; }
      if (!out.length) out.push(f1(pts[i]), f1(pts[i + 1])); out.push(f1(pts[i + 2]), f1(pts[i + 3]));
      if (m.tool === 'road') g.roads.push([pts[i + 2], pts[i + 3], g.t, m.s | 0]);
    }
    g.stat.ink += spent; if (out.length < 4) return;
    const s = [m.tool, out, m.s | 0]; g.segs.push(s); this.all({ k: 'seg', s }, id); this.toss();
    for (const b of g.beasts) b.rp = Math.min(b.rp, .15);
  }
  /** Если под ногами выросла гора — подбросить на ближайшую ровную землю. */
  toss() { const g = this.g, L = g.w.land; for (const p of this.walkers()) if (L.solid(p.x, p.z) && p.st !== 'down') { const [x, z] = L.free(p.x, p.z, (a, b) => !L.solid(a, b) && !L.solid(a - 1, b) && !L.solid(a + 1, b) && !L.solid(a, b - 1) && !L.solid(a, b + 1)); const d = dist(p.x, p.z, x, z); p.x = x; p.z = z; this.ev('toss', { id: p.id, x: f1(x), z: f1(z), d: f1(d) }); } }

  drop(p) { if (p && p.carry >= 0 && this.g) { const s = this.g.shards[p.carry]; s.by = null; s.x = p.x; s.z = p.z; s.lock = 1.2; p.carry = -1; this.ev('drop', { i: s.i, x: f1(s.x), z: f1(s.z), id: p.id }); } }
  hurt(p, fx, fz, why) {
    if (p.inv > 0 || p.st === 'down' || this.phase !== 'play') return; p.hp--; p.inv = 1.8; this.g.stat.hits++; this.drop(p);
    const a = Math.atan2(p.z - fz, p.x - fx); this.ev('hurt', { id: p.id, hp: p.hp, a: Math.round(a * 100) / 100, why }); if (p.bot) this.g.w.land.walk(p, Math.cos(a) * 60, Math.sin(a) * 60, .08);
    if (p.hp <= 0) { p.st = 'down'; p.downT = this.walkers().filter(q => q.st !== 'down').length ? 22 : 7; p.helpT = 0; this.ev('down', { id: p.id }); }
  }

  step(dt) { this.acc = Math.min(this.acc + dt, .4); while (this.acc >= TICK) { this.acc -= TICK; if (this.phase === 'play') this.tick(TICK); for (const p of this.players.values()) p.sayT = Math.max(0, p.sayT - TICK); } }

  tick(dt) {
    const g = this.g, L = g.w.land; g.t += dt;
    const q = Math.max(0, (g.t - 40) / (g.T - 40)); g.push = Math.max(0, g.push - dt * .0009); g.p = clamp(Math.pow(q, 1.12) - g.push, 0, 1.02);
    g.ink = Math.min(INK_MAX, g.ink + INK_REGEN * dt);
    for (const f of g.fires) f.t -= dt; for (const f of g.fires) if (f.t <= 0) this.ev('fireout', { id: f.id }); g.fires = g.fires.filter(f => f.t > 0);
    for (const o of g.pots) if (!o.on && (o.t -= dt) <= 0) { const s = g.w.spots[Math.random() * g.w.spots.length | 0]; if (L.fallAt(s.x, s.z) > g.p + .06 && !L.solid(s.x, s.z) && !g.pots.some(u => u.on && dist(u.x, u.z, s.x, s.z) < 8)) { o.x = s.x; o.z = s.z; o.on = true; this.ev('pot', { id: o.id, x: f1(o.x), z: f1(o.z) }); } else o.t = 5; }

    for (const p of this.players.values()) if (p.bot) { if (!p.brain) p.brain = p.id === this.carto ? cartoBrain(this, p) : walkerBrain(this, p); if ((p.brain.kind === 'carto') !== (p.id === this.carto)) p.brain = null; else p.brain.step(dt); }
    const ws = this.walkers();
    for (const p of ws) {
      p.inv = Math.max(0, p.inv - dt); p.bt += dt; if (p.bt > 1.2) { p.bt = 0; const n = p.trail.length; if (!n || dist(p.x, p.z, p.trail[n - 2], p.trail[n - 1]) > 1.5) p.trail.push(f1(p.x), f1(p.z)); }
      if (p.st === 'down') {
        const h = ws.find(o => o !== p && o.st !== 'down' && dist(o.x, o.z, p.x, p.z) < 4); p.helpT = h ? p.helpT + dt : Math.max(0, p.helpT - dt); p.downT -= dt;
        if (p.helpT > 2.2) { p.st = 'ok'; p.hp = 2; p.inv = 2.5; g.stat.revives++; this.ev('up', { id: p.id, by: h?.id, x: f1(p.x), z: f1(p.z), hp: 2 }); }
        else if (p.downT <= 0) { this.place(p); p.st = 'ok'; p.hp = 2; p.inv = 3; this.ev('up', { id: p.id, x: f1(p.x), z: f1(p.z), hp: 2, far: 1 }); }
        continue;
      }
      if (L.inBlot(p.x, p.z, g.p)) { p.blotT += dt; if (p.blotT > 1.4) { p.blotT = 0; const a = g.w.altar; this.hurt(p, p.x * 2 - a.x, p.z * 2 - a.z, 'blot'); } } else p.blotT = Math.max(0, p.blotT - dt * .5);
      if (p.hp < HP && g.fires.some(f => dist(f.x, f.z, p.x, p.z) < FIRE_HEAL)) { p.healT += dt; if (p.healT > 4) { p.healT = 0; p.hp++; this.ev('heal', { id: p.id, hp: p.hp }); } }
      for (const o of g.pots) if (o.on && dist(o.x, o.z, p.x, p.z) < 2.6) { o.on = false; o.t = 26; g.ink = Math.min(INK_MAX, g.ink + INK_POT); this.ev('ink', { id: o.id, by: p.id, ink: Math.round(g.ink) }); }
      for (const s of g.shards) if (!s.done && !s.by && !(s.lock > 0) && p.carry < 0 && dist(s.x, s.z, p.x, p.z) < 2.8) { s.by = p.id; p.carry = s.i; this.ev('take', { i: s.i, id: p.id }); }
      if (p.carry >= 0) { const s = g.shards[p.carry]; s.x = p.x; s.z = p.z; if (dist(p.x, p.z, g.w.altar.x, g.w.altar.z) < ALTAR_R + 1.5) { s.done = true; s.by = null; p.carry = -1; g.push += .13; const n = g.shards.filter(q => q.done).length; this.ev('place', { i: s.i, id: p.id, n }); for (const o of ws) if (o.hp < HP && o.st !== 'down') { o.hp = HP; this.ev('heal', { id: o.id, hp: HP }); } if (n === 3) return this.finish(true); } }
    }
    for (const s of g.shards) { s.lock = Math.max(0, (s.lock || 0) - dt); if (!s.done && !s.by && L.fallAt(s.x, s.z) < g.p + .05) { const a = g.w.altar, d = dist(s.x, s.z, a.x, a.z); if (d > 9) { s.x += (a.x - s.x) / d * dt * 2.2; s.z += (a.z - s.z) / d * dt * 2.2; s.mv = 1; } } }
    for (const b of g.beasts) this.beast(b, dt);
    if (g.p >= .97) return this.finish(false, 'blot');
    if ((g.last += dt) >= .083) { g.last = 0; this.snap(); }
  }

  snap() {
    const g = this.g, base = { k: 's', t: f1(g.t), b: Math.round(g.p * 1e4) / 1e4, i: Math.round(g.ink) }, sh = g.shards.filter(s => !s.done && !s.by && s.mv).map(s => [s.i, f1(s.x), f1(s.z)]); if (sh.length) base.sh = sh;
    // картографу не отправляем ни путников, ни зверей: он и правда слепой
    const full = { ...base, p: this.walkers().map(p => [p.id, f1(p.x), f1(p.z), p.dir, p.mv, p.st === 'down' ? 1 : 0, p.carry, p.hp, p.helpT > 0 ? Math.round(p.helpT / 2.2 * 100) : 0]), m: g.beasts.map(b => [b.id, f1(b.x), f1(b.z), b.dir, b.st === 'attack' ? 2 : b.mv ? 1 : 0, b.st === 'chase' || b.st === 'attack' ? 1 : 0]) };
    for (const p of this.players.values()) if (!p.bot) this.send(p.id, p.id === this.carto ? base : full);
  }

  // --- звери --------------------------------------------------------------
  pass(kind) { const g = this.g, bl = FEAR_TYPE[g.w.fear[kind]], L = g.w.land; return coarse(L, (t, rd, k) => (t === bl && !rd) || L.fall[k] < g.p ? 0 : 1); }
  okAt(b, x, z) { const L = this.g.w.land, i = L.idx(x, z); if (i < 0 || L.fall[i] < this.g.p) return false; return L.road[i] === 1 || L.type[i] !== FEAR_TYPE[this.g.w.fear[b.kind]]; }
  scared(b, x, z) { return this.g.w.fear[b.kind] === 'fire' && this.g.fires.some(f => dist(f.x, f.z, x, z) < FIRE_SAFE); }
  move(b, tx, tz, v, dt) {
    const d = dist(b.x, b.z, tx, tz); if (d < .3) return true; const s = Math.min(d, v * dt), nx = b.x + (tx - b.x) / d * s, nz = b.z + (tz - b.z) / d * s;
    const inside = !this.okAt(b, b.x, b.z);
    if (inside || this.okAt(b, nx, nz)) { b.x = nx; b.z = nz; } else if (this.okAt(b, nx, b.z)) b.x = nx; else if (this.okAt(b, b.x, nz)) b.z = nz; else { b.mv = 0; return false; }
    if (Math.abs(tx - b.x) > .4) b.dir = tx > b.x ? 1 : -1; b.mv = 1; return d < 1;
  }
  follow(b, v, dt) { if (!b.path || b.pi >= b.path.length) { b.mv = 0; return true; } const [x, z] = b.path[b.pi]; if (this.move(b, x, z, v, dt) || dist(b.x, b.z, x, z) < 1.4) b.pi++; return b.pi >= b.path.length; }
  sees(b, p) { const L = this.g.w.land, d = dist(b.x, b.z, p.x, p.z); return p.st !== 'down' && d < BEASTS[b.kind].sight && !L.inBlot(p.x, p.z, this.g.p) && !(this.scared(b, p.x, p.z)); }

  beast(b, dt) {
    const g = this.g, L = g.w.land, B = BEASTS[b.kind]; b.t -= dt; b.cd = Math.max(0, b.cd - dt); b.rp -= dt;
    if (!this.okAt(b, b.x, b.z)) {             // нарисовали прямо на звере: выбирается наружу
      if (!b.esc || !this.okAt(b, ...b.esc)) b.esc = L.free(b.x, b.z, (x, z) => this.okAt(b, x, z)); b.st = 'escape'; const a = g.w.altar; const [x, z] = L.inBlot(b.x, b.z, g.p) ? [a.x, a.z] : b.esc; const o = { x: b.x, z: b.z }; const d = dist(o.x, o.z, x, z) || 1; b.x += (x - o.x) / d * dt * 3.6; b.z += (z - o.z) / d * dt * 3.6; b.mv = 1; b.dir = x > o.x ? 1 : -1; b.tgt = null; return;
    }
    if (b.st === 'escape') { b.st = 'idle'; b.t = .8; b.cd = 2; b.esc = null; }
    if (this.scared(b, b.x, b.z)) { const f = g.fires.reduce((m, q) => dist(q.x, q.z, b.x, b.z) < dist(m.x, m.z, b.x, b.z) ? q : m); const d = dist(f.x, f.z, b.x, b.z) || 1; if (b.st === 'chase') this.foil(b); b.st = 'idle'; b.cd = 3; this.move(b, clamp(b.x + (b.x - f.x) / d * 6, 4, W - 4), clamp(b.z + (b.z - f.z) / d * 6, 4, H - 4), 9, dt); return; }
    const ws = this.walkers(); let tg = b.tgt && ws.find(p => p.id === b.tgt);
    if (b.st === 'attack') { b.mv = 0; if (b.t <= 0) { if (tg && tg.st !== 'down' && dist(b.x, b.z, tg.x, tg.z) < B.reach * 1.3 && !this.scared(b, tg.x, tg.z)) this.hurt(tg, b.x, b.z, b.kind); b.st = 'chase'; b.cd = 1.5; b.slow = 1.3; } return; }
    if (b.st !== 'chase') {
      if (b.st !== 'alert' && b.cd <= 0) { let best = null, bd = 1e9; for (const p of ws) { const d = dist(b.x, b.z, p.x, p.z); if (this.sees(b, p) && d < bd) { best = p; bd = d; } } if (best) { b.tgt = best.id; b.st = 'alert'; b.t = .65; b.dir = best.x > b.x ? 1 : -1; b.mv = 0; this.ev('alert', { b: b.id, kind: b.kind, id: best.id }); b.cd = .7; return; } }
      if (b.st === 'alert') { b.mv = 0; if (b.t <= 0) { b.st = 'chase'; b.boost = 1.8; b.rp = 0; b.lost = 0; b.stuck = 0; b.slow = 0; } return; }
      if (b.st === 'idle') { b.mv = 0; if (b.t <= 0) { const a = Math.random() * 6.283, d = 6 + Math.random() * 14, r = findPath(L, b.x, b.z, clamp(b.hx + Math.cos(a) * d, 6, W - 6), clamp(b.hz + Math.sin(a) * d, 6, H - 6), this.pass(b.kind), 500); b.path = r.path; b.pi = 1; b.st = 'roam'; b.t = 9; } }
      else if (this.follow(b, B.speed * .42, dt) || b.t <= 0) { b.st = 'idle'; b.t = 1.5 + Math.random() * 4; }
      return;
    }
    // погоня
    b.boost = Math.max(0, (b.boost || 0) - dt); b.slow = Math.max(0, (b.slow || 0) - dt); if (!tg || tg.st === 'down') { b.st = 'idle'; b.t = 1.5; b.cd = 2; b.tgt = null; return; }
    const d = dist(b.x, b.z, tg.x, tg.z), vis = this.sees(b, tg) || (d < B.sight * 1.5 && !this.scared(b, tg.x, tg.z)); b.lost = vis ? 0 : b.lost + dt;
    if (b.lost > 1.8) { this.foil(b); return; }
    if (b.rp <= 0) { b.rp = .45 + Math.random() * .15; const r = findPath(L, b.x, b.z, tg.x, tg.z, this.pass(b.kind), 1500); b.path = r.path; b.pi = Math.min(1, r.path.length - 1); b.noway = !r.ok || r.len > 40 + d * 2.6; }
    b.stuck = b.noway ? b.stuck + dt : Math.max(0, b.stuck - dt * 2); if (b.stuck > 3.2) { this.foil(b); return; }
    if (d < B.reach && b.cd <= 0) { b.st = 'attack'; b.t = B.wind; b.dir = tg.x > b.x ? 1 : -1; this.ev('swing', { b: b.id }); return; }
    const v = b.slow > 0 ? B.speed * .35 : b.boost > 0 ? B.charge : B.speed;
    if (d < 6 && !b.noway) { if (d > B.reach * .8) this.move(b, tg.x, tg.z, v, dt); else b.mv = 0; } else if (this.follow(b, v, dt) && b.noway) b.mv = 0;
  }
  foil(b) { b.st = 'idle'; b.t = 2.5; b.cd = 6; b.tgt = null; b.stuck = 0; b.mv = 0; this.g.stat.foiled++; this.ev('foil', { b: b.id, kind: b.kind }); }

  finish(win, why = '') {
    if (this.phase !== 'play') return; this.phase = 'end'; this.won = win; const g = this.g;
    this.all({ k: 'end', win, why, n: g.shards.filter(s => s.done).length, time: Math.round(g.t), stat: { ...g.stat, ink: Math.round(g.stat.ink) }, level: this.level, trails: this.walkers().map(p => ({ id: p.id, name: p.name, hero: p.hero, km: Math.round(p.km), t: p.trail })), b: g.p, shards: g.shards.map(s => ({ i: s.i, x: f1(s.x), z: f1(s.z), done: s.done })) });
    this.lobby();
  }
}
