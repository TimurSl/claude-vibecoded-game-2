// Комната: вся логика охоты. Работает и в Node, и в браузере хозяина, и в одиночной игре.
import { W, H, WATER, FOREST, TOOLS, KINDS, NAMES, CROWD, INK_MAX, INK_REGEN, INK_SOUL, INK_WRONG, AIM_T, RAISE_T, WRONG_CD, TRAP_MAX, TRAP_LIFE, TRAP_T, LURE_T, LOCK_R, FLY, STOMP_CD, PORTAL_R, MOUNT_MAX, MOUNT_LIFE, MOUNT_REST, SPARE, RITES, LAWS, HUNTERS, ABIL, JUMP_T, BALL, DIG, INK, MARK_MAX, clamp, dist } from './const.js';
import { makeWorld, resting } from './land.js';
import { herd, wander, soulBrain, hunterBrain } from './bots.js';
import { makeRite } from './rites.js';
import { use, settle, jump, vault, ping, caw, lie, descend, ascend, bite } from './powers.js';

const TICK = 1 / 20, f1 = v => Math.round(v * 10) / 10, rnd = (a, b) => a + Math.random() * (b - a), pick = A => A[Math.random() * A.length | 0], mix = A => [...A].sort(() => Math.random() - .5);
export const MAX_PLAYERS = 5;

export class Room {
  constructor(code, send) { this.code = code; this.send = send; this.players = new Map(); this.phase = 'lobby'; this.carto = null; this.nid = 1; this.acc = 0; this.g = null; this.hunts = 'scribe'; this.spies = true; this.law = null; this.pick = null; this.score = new Map(); this.tour = { k: 0, n: 0 }; }
  all(m, not) { for (const p of this.players.values()) if (!p.bot && p.id !== not) this.send(p.id, m); }
  /** Тайное: слышат только души, Картограф об этом не узнаёт. */
  souls(m) { this.all(m, this.carto); }
  toCarto(m) { const c = this.players.get(this.carto); if (c && !c.bot) this.send(this.carto, m); }
  ev(e, d = {}) { return { k: 'ev', e, ...d }; }
  /** Картограф слышит звон где-то рядом с этим местом. */
  hum(x, z, off, r) { const u = Math.random() * 6.283, v = Math.sqrt(Math.random()) * off, a = f1(x + Math.cos(u) * v), b = f1(z + Math.sin(u) * v); this.toCarto(this.ev('chime', { x: a, z: b, r })); this.hunter('chime', a, b, r); }
  hunter(k, x, z, r) { const c = this.players.get(this.carto); if (c?.bot) c.brain?.hear?.(k, x, z, r); }

  // --- люди и лобби ----------------------------------------------------
  join(id, name, bot = false) {
    if (this.players.size >= MAX_PLAYERS) { const b = [...this.players.values()].find(p => p.bot); if (b && !bot && this.phase === 'lobby') this.players.delete(b.id); else return false; }
    const used = new Set([...this.players.values()].map(p => p.c)), names = new Set([...this.players.values()].map(p => p.name)); let c = 0; while (used.has(c)) c++;
    const p = { id, bot, c, name: String(name || '').replace(/[<>]/g, '').trim().slice(0, 16) || pick(NAMES.filter(n => !names.has(n))) || 'Гость' };
    this.players.set(id, p); if (!this.carto) this.carto = id; if (!bot && !this.host) this.host = id; if (this.phase === 'play') { this.enter(p); if (!bot) this.send(id, this.beginMsg(p)); } this.lobby(); return true;
  }
  leave(id) {
    const p = this.players.get(id); if (!p) return; if (this.g && this.carto === id) ascend(this); if (this.g && p.ent) { this.drop(p); p.ent.soul = null; p.ent = null; } this.players.delete(id); this.score.delete(id); const people = [...this.players.values()].filter(q => !q.bot); if (this.host === id) this.host = people[0]?.id || null;
    if (this.carto === id) { this.carto = null; if (this.phase === 'play' && people.length) { this.carto = this.addBot(); if (!this.carto) this.finish('left'); } else this.carto = people[0]?.id || [...this.players.keys()][0] || null; } if (this.phase === 'play') this.check(); this.lobby();
  }
  get empty() { return ![...this.players.values()].some(p => !p.bot); }
  lobby() { this.all({ k: 'lobby', code: this.code, phase: this.phase, host: this.host, carto: this.carto, hunts: this.hunts, spies: this.spies, law: this.law, pick: this.pick, tour: this.tour, players: [...this.players.values()].filter(p => !p.spec).map(p => ({ id: p.id, name: p.name, c: p.c, bot: p.bot, s: this.score.get(p.id) || 0 })) }); }
  walkers() { return [...this.players.values()].filter(p => p.id !== this.carto && !p.spec); }
  addBot() { const id = 'bot' + this.nid++; return this.join(id, '', true) ? id : null; }

  msg(id, m) {
    const p = this.players.get(id); if (!p || !m) return; const live = this.phase === 'play', c = id === this.carto, host = id === this.host, g = this.g, xz = isFinite(m.x) && isFinite(m.z);
    switch (m.k) {
      case 'name': p.name = String(m.name || '').replace(/[<>]/g, '').trim().slice(0, 16) || p.name; this.lobby(); break;
      case 'seat': if (!live) { const q = this.players.get(m.id); if (q && (q.bot || m.id === id)) { this.carto = m.id; this.lobby(); } } break;
      case 'hunts': if (!live && Object.hasOwn(HUNTERS, m.v) && (c || (host && this.players.get(this.carto)?.bot))) { this.hunts = m.v; this.lobby(); } break;
      case 'spies': if (!live && host) { this.spies = !!m.on; this.lobby(); } break;
      case 'law': if (!live && this.pick?.id === id && this.pick.o.includes(m.v)) { this.law = m.v; this.lobby(); } break;
      case 'bot': if (!live && host) { if (m.add) this.addBot(); else { const b = [...this.players.values()].filter(q => q.bot).pop(); if (b) { this.players.delete(b.id); this.score.delete(b.id); if (this.carto === b.id) this.carto = id; } } this.lobby(); } break;
      case 'start': if (host && !live) { while (this.walkers().length < 1) if (!this.addBot()) return; this.begin(); } break;
      case 'again': if (host && this.phase === 'end') { if (this.tour.k >= this.tour.n) this.series(); const ids = [...this.players.values()].filter(q => !q.bot).map(q => q.id); if (ids.length > 1) this.carto = ids[(ids.indexOf(this.carto) + 1) % ids.length]; this.phase = 'lobby'; this.lobby(); } break;
      case 'pos': if (live && xz) this.move(p, c, +m.x, +m.z, m); break;
      case 'gaze': if (live && c && !g.down && xz) g.gaze = [clamp(+m.x, -20, W + 20), clamp(+m.z, -20, H + 20)]; break;
      case 'draw': if (live && c) this.draw(m); break;
      case 'act': if (!live) break; if (c) bite(this); else if (p.rv) caw(this, p); else if (p.ent && p.st === 'ok') this.act(p, +m.x || 0, +m.z || 0); break;
      case 'jump': if (live && !c) p.rv ? lie(this, p) : jump(this, p); break;
      case 'ping': if (live && !c) ping(this, p); break;
      case 'skip': if (host && live) this.finish('quit'); break;
    }
  }
  /** Клиент сам водит своего зверя, ворона или зверя, в которого спустился Картограф. */
  move(p, c, x, z, m) {
    x = clamp(x, 0, W); z = clamp(z, 0, H); if (!c && p.rv) { const v = p.rv, d = dist(v.x, v.z, x, z), k = d > 9 ? 9 / d : 1; v.dir = m.d < 0 ? -1 : 1; v.x += (x - v.x) * k; v.z += (z - v.z) * k; return; }
    const e = c ? this.g.down?.e : p.st === 'ok' ? p.ent : null; if (!e || e.st === BALL || e.held > 0) return; const d = dist(e.x, e.z, x, z); if (d >= 9) { this.send(p.id, { k: 'tp', x: f1(e.x), z: f1(e.z) }); return; }
    if (!c) p.km += d; e.x = x; e.z = z; e.dir = m.d < 0 ? -1 : 1; e.mv = m.m === 2 ? 2 : m.m ? 1 : 0; if (e.mv && !c) p.still = 0;
  }
  act(p, x, z) { if (p.acd > 0 || !use(this, p.ent, p, x, z)) return false; p.acd = ABIL[p.ent.kind][0]; return true; }

  // --- начало партии -----------------------------------------------------
  series() { const n = [...this.players.values()].filter(p => !p.bot && !p.spec).length; this.score.clear(); this.tour = { k: 0, n: n > 1 ? n : 0 }; }
  /** want: { rite, law, hunts, spy } — для проверок; обычно всё выбирает случай. */
  begin(seed, want = {}) {
    seed = seed || (Math.random() * 1e6 | 0) + 1; const other = (A, not) => pick(A.filter(v => v !== not)), hunts = want.hunts || this.hunts, fit = LAWS.filter(l => !HUNTERS[hunts].no.includes(l)), law = want.law || (fit.includes(this.law) ? this.law : other(fit, this.lastLaw)), rite = want.rite || other(RITES, this.lastRite);
    this.law = this.pick = null; this.lastLaw = law; this.lastRite = rite; if (this.tour.k >= this.tour.n) this.series();
    const w = makeWorld(seed), kinds = law === 'kin' ? mix(KINDS).slice(0, 2) : KINDS, ks = mix(Array.from({ length: KINDS.length * CROWD }, (_, i) => kinds[i % kinds.length])), n = Math.max(1, this.walkers().length);
    const g = this.g = { w, law, hunts, kinds, T: [0, 640, 540, 480, 440][Math.min(4, n)], p: 0, t: 0, back: 0, ink: INK_MAX, segs: [], hills: [], peaks: [], hid: 0, hw: 0, ents: new Map(), eid: 1, gaze: [W / 2, H / 2], aims: [], slams: [], born: [], scares: [], inked: [], traps: [], tid: 1, lure: null, own: 0, cd: 0, lock: 0, scd: 0, last: 0, portal: false, flip: w.flip, turnT: 55, flock: null, flockT: 30, down: null, fell: false, spare: SPARE[Math.min(4, n)], stat: { strikes: 0, wrong: 0, souls: 0 } };
    for (const k of ks) this.spawn(k, true); g.rite = makeRite(this, rite); this.phase = 'play'; for (const p of this.players.values()) { p.brain = null; p.ent = p.rv = null; p.spy = false; if (p.id !== this.carto && !p.spec) this.enter(p); }
    const ws = this.walkers(); if (want.spy ?? (this.spies && ws.length >= 3 && Math.random() < .7)) { (this.players.get(want.spy) || pick(ws)).spy = true; g.spare += 2; }
    for (const p of this.players.values()) if (!p.bot) this.send(p.id, this.beginMsg(p)); this.lobby();
  }
  land() { return this.g.w.land; }
  open(x, z) { const L = this.land(); return x > 3 && z > 3 && x < W - 3 && z < H - 3 && !L.solid(x, z) && L.at(x, z) !== WATER && L.fallAt(x, z) > this.g.p + .06; }
  spawn(kind, first = false) {
    const g = this.g, w = g.w; let x = 0, z = 0; for (let t = 0; t < 60; t++) { const q = pick(w.places); x = q.x + rnd(-13, 13); z = q.z + rnd(-11, 11); if (this.open(x, z) && (first || (dist(x, z, ...g.gaze) > 45 && this.land().at(x, z) === FOREST) || t > 40)) break; }
    const e = herd({ id: g.eid++, kind, x, z, dir: Math.random() < .5 ? -1 : 1, mv: 0, soul: null, st: 0, stt: 0, lead: 0, led: 0 }); g.ents.set(e.id, e); return e;
  }
  /** Душа входит в игру: в случайного зверя, про которого не знает никто, кроме своих. */
  enter(p) { Object.assign(p, { st: 'ok', carry: -1, work: 0, need: 1, show: 0, still: 0, bt: 0, bl: 0, km: 0, trail: [], kinds: [], ch: 9, ct: 0, ent: null, rv: null, acd: 8, jcd: 16, vt: 0, pcd: 12, reach: 0, did: 0 }); this.embody(p, this.vessel()); }
  vessel(x, z) { const g = this.g, L = this.land(), N = [...g.ents.values()].filter(e => !e.soul && !e.fake && !e.st), A = N.filter(e => L.fallAt(e.x, e.z) > g.p + .1 && (x === undefined || dist(e.x, e.z, x, z) > 46)), B = A.filter(e => dist(e.x, e.z, ...g.gaze) > 26 && dist(e.x, e.z, g.w.altar.x, g.w.altar.z) > 24); return pick(B.length ? B : A.length ? A : N) || this.spawn(pick(g.kinds)); }
  /** from — старое тело, если душа перепрыгнула сама. */
  embody(p, e, from) {
    p.ent = e; e.soul = p.id; e.mv = 0; e.fz = e.pn = 0; e.lead = 0; e.path = null; p.st = 'ok'; p.still = 0; p.bl = 0; p.reach = 0; p.vt = 0; p.acd = Math.max(from ? p.acd : 0, 5); if (p.kinds[p.kinds.length - 1] !== e.kind) p.kinds.push(e.kind);
    this.souls(this.ev('in', { id: p.id, i: e.id, x: f1(e.x), z: f1(e.z), ...(from ? { o: from.id, ox: f1(from.x), oz: f1(from.z) } : {}) }));
  }
  beginMsg(p) {
    const g = this.g, c = p.id === this.carto, R = g.rite, m = { k: 'begin', seed: g.w.seed, role: c ? 'carto' : 'soul', segs: g.segs, traps: g.traps.map(t => [t.id, f1(t.x), f1(t.z)]), p: g.p, ink: g.ink, l: g.spare, rite: this.lastRite, law: g.law, hunts: g.hunts, need: R.need, n: R.done, flip: g.flip, portal: g.portal, a: this.crowd() };
    if (!c) { m.cry = R.spots.map(q => [q.i, f1(q.x), f1(q.z), q.done ? 1 : 0, q.by || 0]); m.who = this.who(); m.e = p.ent?.id || 0; if (p.spy) m.spy = 1; } return m;
  }
  crowd() { return [...this.g.ents.values()].map(e => { const f = e.st | (e.ink ? INK : 0), a = [e.id, KINDS.indexOf(e.kind), f1(e.x), f1(e.z), e.dir, e.mv]; if (f) a.push(f); return a; }); }
  who() { return this.walkers().map(p => [p.id, p.ent?.id || 0, p.carry, Math.round(Math.max(p.work / p.need, p.show, p.vt > 0 ? 1 - p.vt / JUMP_T : 0) * 100), p.st === 'ok' ? 0 : p.st === 'ghost' ? 1 : p.st === 'dead' ? 2 : 3]); }

  // --- перо, кулак, метка, горы и реки ----------------------------------------
  draw(m) {
    const g = this.g, T = TOOLS[m.tool]; if (!T || T.gen || !Array.isArray(m.p) || g.down || (T.key === 5 && HUNTERS[g.hunts].own !== m.tool)) return; const pts = m.p.map(Number).filter(isFinite).slice(0, 80), hill = m.tool === 'mount', id = hill ? Math.max(g.hid + 1, m.n | 0) : 0, sid = m.s | 0, no = () => this.send(this.carto, this.ev('noink', hill ? { n: id } : {}));
    if (T.stamp) { const [x, z] = pts; if (!(x >= 0 && z >= 0 && x <= W && z <= H) || !this.stamp(m.tool, x, z)) no(); return; }
    if (hill && resting(g.peaks, g.t, [...pts.slice(0, 2), ...pts.slice(-2)], .6)) return no(); const out = []; let size = 0;
    for (let i = 0; i + 3 < pts.length; i += 2) { const q = [m.tool, pts[i], pts[i + 1], pts[i + 2], pts[i + 3], g.p], n = this.land().size(...q, sid), c = n * T.cost; if (g.ink - c < -4) { no(); break; } this.land().seg(...q, id, sid); g.ink -= c; size += n; if (!out.length) out.push(f1(pts[i]), f1(pts[i + 1])); out.push(f1(pts[i + 2]), f1(pts[i + 3])); }
    if (out.length < 4) return; const s = hill ? [m.tool, out, sid, id] : [m.tool, out, sid]; g.segs.push(s); this.all({ k: 'seg', s }, this.carto); if (hill) { g.hid = id; g.hw += size; g.hills.push({ id, t: g.t, w: size }); g.peaks.push({ t: g.t, q: [...out.slice(0, 2), ...out.slice(-2)] }); this.crumble(); }
    const L = this.land(); for (const e of g.ents.values()) if (!e.st && L.solid(e.x, e.z)) { const [x, z] = L.free(e.x, e.z, (a, b) => !L.solid(a, b) && !L.solid(a - 1, b) && !L.solid(a + 1, b) && !L.solid(a, b - 1) && !L.solid(a, b + 1)); e.x = x; e.z = z; e.path = null; if (e.soul) this.send(e.soul, { k: 'tp', x: f1(x), z: f1(z), hop: 1 }); this.all(this.ev('hop', { i: e.id })); }
  }
  /** Инструменты в один удар. */
  stamp(tool, x, z) {
    const g = this.g, T = TOOLS[tool], cost = tool === 'strike' ? HUNTERS[g.hunts].cost : T.cost; if (g.ink < cost) return false; if (tool === 'down') return descend(this, x, z);
    if (tool === 'mark') { const e = [...g.ents.values()].filter(q => q.st !== DIG && dist(q.x, q.z, x, z) < T.r).sort((a, b) => dist(a.x, a.z, x, z) - dist(b.x, b.z, x, z))[0]; if (!e) return false; g.ink -= cost; e.ink = true; e.wash = 0; g.inked = g.inked.filter(q => q !== e && q.ink); g.inked.push(e); if (g.inked.length > MARK_MAX) g.inked.shift().ink = false; this.all(this.ev('mark', { i: e.id, x: f1(e.x), z: f1(e.z) })); return true; }
    if (tool === 'trap') { if (g.own > 0) return false; g.own = T.cd; g.ink -= cost; const t = { id: g.tid++, x: f1(x), z: f1(z), t: 0, skip: new Set() }; g.traps.push(t); this.all(this.ev('trap', { i: t.id, x: t.x, z: t.z })); if (g.traps.length > TRAP_MAX) this.all(this.ev('rust', { i: g.traps.shift().id })); return true; }
    if (tool === 'lure') { if (g.own > 0) return false; g.own = T.cd; g.ink -= cost; g.lure = { x, z, t: LURE_T }; for (const e of g.ents.values()) e.lit = !e.soul && !e.fake && dist(e.x, e.z, x, z) < T.r && Math.random() > .08 ? rnd(.05, .7) : 0; this.all(this.ev('lure', { x: f1(x), z: f1(z), t: LURE_T })); for (const p of this.players.values()) if (p.bot && p.ent) p.brain?.sense?.(tool, x, z); return true; }
    if (tool === 'strike') { if (g.cd > 0 || g.lock > 0) return false; g.cd = HUNTERS[g.hunts].cd; g.stat.strikes++; const q = g.inked.filter(e => e.ink && g.ents.has(e.id) && e.st !== DIG && dist(e.x, e.z, x, z) < LOCK_R).sort((a, b) => dist(a.x, a.z, x, z) - dist(b.x, b.z, x, z))[0]; g.aims.push({ x, z, t: AIM_T, e: q }); this.all(this.ev('aim', { x: f1(x), z: f1(z), ...(q ? { i: q.id } : {}) })); } else { if (g.scd > 0) return false; g.scd = STOMP_CD; g.slams.push({ x, z, t: RAISE_T }); this.all(this.ev('raise', { x: f1(x), z: f1(z) })); }
    g.ink -= cost; for (const p of this.players.values()) if (p.bot && p.ent) p.brain?.sense?.(tool, x, z); return true;
  }
  /** Горы не вечны: осыпаются по возрасту, а сверх общего предела — начиная с самых старых. */
  crumble() {
    const g = this.g, H = g.hills, ids = []; while (g.peaks.length && g.t - g.peaks[0].t > MOUNT_REST) g.peaks.shift(); while (H.length && (g.t - H[0].t > MOUNT_LIFE || g.hw > MOUNT_MAX)) { const h = H.shift(); g.hw = H.length ? g.hw - h.w : 0; ids.push(h.id); }
    if (ids.length) { this.land().melt(ids); g.segs.push(['melt', ids]); this.all({ k: 'seg', s: ['melt', ids] }); }
  }
  stab(a) {
    const g = this.g, near = [...g.ents.values()].filter(e => e.st !== DIG && dist(e.x, e.z, a.x, a.z) < HUNTERS[g.hunts].r && e !== g.down?.e), hit = near.filter(e => e.st !== BALL), held = near.length - hit.length; let souls = 0, wrong = held; for (const e of near) if (e.st === BALL) e.stt = 0;
    for (const e of hit) { g.ents.delete(e.id); if (e.soul) { souls++; this.kill(this.players.get(e.soul), e, a); } else { wrong++; if (!e.fake) g.born.push({ kind: e.kind, t: rnd(6, 13) }); } }
    g.stat.souls += souls; g.stat.wrong += wrong; g.ink = clamp(g.ink + souls * INK_SOUL - wrong * INK_WRONG, 0, INK_MAX); if (wrong && !souls) g.lock = WRONG_CD; this.scare(a.x, a.z, 17);
    this.all(this.ev('stab', { x: f1(a.x), z: f1(a.z), d: hit.map(e => e.id), s: souls, w: wrong, h: held, l: g.lock > 0 ? WRONG_CD : 0 })); this.check();
  }
  scare(x, z, r, by) { const g = this.g; g.scares.push({ x, z, t: 3.4 }); for (const e of g.ents.values()) if (!e.soul && !e.fake && !e.st && e !== by && dist(e.x, e.z, x, z) < r) { e.lead = 0; e.pn = rnd(1.5, 3); e.px = x; e.pz = z; e.pd = rnd(0, .25); e.fz = e.fd = 0; e.path = null; } }
  /** Кулак: звери вокруг тут же замирают и оборачиваются на грохот. Кто смотрит не туда, тот не зверь. */
  slam(a) { const g = this.g; for (const e of g.ents.values()) if (!e.soul && !(e.pn > 0) && dist(e.x, e.z, a.x, a.z) < TOOLS.stomp.r) { e.fd = rnd(.02, .16); e.face = a.x < e.x ? -1 : 1; } this.all(this.ev('slam', { x: f1(a.x), z: f1(a.z) })); g.lastSlam = { x: a.x, z: a.z, at: g.t }; }

  drop(p) { this.g.rite.drop?.(p); }
  /** Запас общий: пока он есть, душа вселяется заново, потом становится вороном. */
  kill(p, e, a) {
    if (!p) return; this.drop(p); p.ent = null; p.work = 0; const g = this.g, back = g.spare > 0; if (back) g.spare--; this.souls(this.ev('out', { id: p.id, x: f1(e.x), z: f1(e.z), l: g.spare }));
    if (back) { p.st = 'ghost'; p.gt = 2.4; p.at = { x: a.x, z: a.z }; } else { p.st = 'dead'; p.rv = { x: e.x, z: e.z, dir: 1 }; p.acd = 3; p.jcd = 6; }
  }
  /** Предатель не в счёт: исход решает судьба остальных. */
  check() { if (this.phase !== 'play') return; const A = this.walkers(), ws = A.some(p => !p.spy) ? A.filter(p => !p.spy) : A; if (!ws.some(p => p.st === 'ok' || p.st === 'ghost')) this.finish(ws.some(p => p.st === 'free') ? 'free' : 'all'); }

  step(dt) { this.acc = Math.min(this.acc + dt, .4); while (this.acc >= TICK) { this.acc -= TICK; if (this.phase === 'play') this.tick(TICK); } }
  tick(dt) {
    const g = this.g, L = this.land(), a = g.w.altar, over = () => this.phase !== 'play'; g.t += dt; g.cd -= dt; g.lock -= dt; g.scd -= dt; g.own -= dt; g.ink = Math.min(INK_MAX, g.ink + INK_REGEN * HUNTERS[g.hunts].regen * (.65 + .35 * this.walkers().length) * dt);
    if (g.portal) g.p = Math.min(1, g.p + g.rush * dt); else { const q = Math.max(0, (g.t - 45) / (g.T - 45)); g.p = clamp(Math.pow(q, 1.12) - g.back, 0, 1); }
    this.crumble(); for (const s of g.scares) s.t -= dt; g.scares = g.scares.filter(s => s.t > 0); for (const q of g.aims) if (q.e && g.ents.has(q.e.id) && q.e.st !== DIG && q.e.ink) { q.x = q.e.x; q.z = q.e.z; } this.snares(dt); if (g.lure && (g.lure.t -= dt) <= 0) g.lure = null; for (const q of g.aims) if ((q.t -= dt) <= 0) { this.stab(q); if (over()) return; } g.aims = g.aims.filter(q => q.t > 0); for (const q of g.slams) if ((q.t -= dt) <= 0) this.slam(q); g.slams = g.slams.filter(q => q.t > 0); for (const b of g.born) if ((b.t -= dt) <= 0) this.spawn(b.kind); g.born = g.born.filter(b => b.t > 0);
    for (const p of this.players.values()) if (p.bot) { const c = p.id === this.carto; if (!p.brain || (p.brain.kind === 'carto') !== c) p.brain = c ? hunterBrain(this, p) : soulBrain(this, p); p.brain.step(dt); if (over()) return; }
    for (const e of g.ents.values()) { settle(this, e, dt); if (!e.soul) wander(this, e, dt); if (e.ink) this.wash(e, dt); }
    if (g.down && ((g.down.t -= dt) <= 0 || g.portal || !g.ents.has(g.down.e.id))) ascend(this); this.laws(dt); if (!g.portal) g.rite.tick(dt);

    for (const p of this.walkers()) {
      p.acd = Math.max(0, p.acd - dt); p.jcd = Math.max(0, p.jcd - dt); p.pcd = Math.max(0, p.pcd - dt); p.reach = Math.max(0, p.reach - dt); if (p.vt > 0 && (p.vt -= dt) <= 0) vault(this, p);
      if (p.st === 'ghost' && (p.gt -= dt) <= 0) { this.embody(p, this.vessel(p.at.x, p.at.z)); continue; } const e = p.ent; if (p.st !== 'ok' || !e) continue;
      p.still += dt; p.bt += dt; if (p.bt > 1) { p.bt = 0; const n = p.trail.length; if (!n || dist(e.x, e.z, p.trail[n - 2], p.trail[n - 1]) > 1.2) p.trail.push(f1(e.x), f1(e.z)); }
      if (L.inBlot(e.x, e.z, g.p) && !e.st) { p.bl += dt; if (p.bl > 2.4) { g.ents.delete(e.id); this.all(this.ev('sink', { i: e.id, x: f1(e.x), z: f1(e.z) })); this.kill(p, e, e); this.check(); if (over()) return; continue; } } else p.bl = Math.max(0, p.bl - dt);
      if (g.portal) { if (!p.spy && dist(e.x, e.z, a.x, a.z) < PORTAL_R) { p.st = 'free'; p.ent = null; g.ents.delete(e.id); this.all(this.ev('free', { i: e.id, id: p.id, x: f1(e.x), z: f1(e.z) })); this.check(); if (over()) return; } p.show = 0; continue; }
      // взять, положить, позвонить можно, только постояв спокойно
      const w = !e.st && !(p.vt > 0) && g.rite.at(p, e); if (w) p.need = w.time; p.work = w && p.still > .12 ? p.work + dt : Math.max(0, p.work - dt * 3); if (w && p.work >= p.need) { p.work = 0; w.fire(); }
    }
    if (g.p >= .985) { for (const p of this.walkers()) if (p.st === 'ok' || p.st === 'ghost') p.st = 'dead'; this.check(); return; }
    if ((g.last += dt) >= .1) { g.last = 0; this.snap(); }
  }
  /** Капканы: взводятся за секунду и держат первого, кто наступит. */
  snares(dt) {
    const g = this.g; for (const e of g.ents.values()) if (e.held > 0) e.held -= dt; for (const t of g.traps) { t.t += dt; if (t.t < 1) continue; for (const e of g.ents.values()) if (!(e.st & (FLY | DIG | BALL)) && !(e.held > 0) && !e.fake && e !== g.down?.e && !t.skip.has(e.id) && dist(e.x, e.z, t.x, t.z) < TOOLS.trap.r) { e.held = TRAP_T; e.mv = 0; e.x = t.x; e.z = t.z; e.path = null; e.lead = 0; t.done = true; this.all(this.ev('snap', { i: t.id, b: e.id, x: t.x, z: t.z, t: TRAP_T })); break; } }
    for (const t of g.traps) if (!t.done && t.t > TRAP_LIFE) { t.done = true; this.all(this.ev('rust', { i: t.id })); } g.traps = g.traps.filter(t => !t.done);
  }
  /** Чернильную метку смывает река, а дождь — понемногу. */
  wash(e, dt) { e.wash = this.land().at(e.x, e.z) === WATER ? e.wash + dt : this.g.law === 'rain' ? e.wash + dt * .04 : 0; if (e.wash > 1) { e.ink = false; this.all(this.ev('clean', { i: e.id, x: f1(e.x), z: f1(e.z) })); } }
  /** Закон острова: переворот листа и переселение стада ведёт комната, ночь и дождь рисует сам клиент. */
  laws(dt) {
    const g = this.g; if (g.portal) return;
    if (g.law === 'turn' && (g.turnT -= dt) <= 0) { g.turnT = 50; g.flip = pick([[1, 0], [0, 1], [1, 1], [0, 0]].filter(f => f[0] !== g.flip[0] || f[1] !== g.flip[1])); this.toCarto(this.ev('flip', { f: g.flip })); }
    if (g.law === 'flock') { if (g.flock && (g.flock.t -= dt) <= 0) g.flock = null; if (!g.flock && (g.flockT -= dt) <= 0) { g.flockT = 26; const q = pick(g.w.places.filter(q => this.open(q.x, q.z))); if (q) { g.flock = { x: q.x, z: q.z, t: 20 }; for (const e of g.ents.values()) if (!e.soul) { e.path = null; e.t = rnd(0, 1.6); } this.all(this.ev('flock', { x: f1(q.x), z: f1(q.z), t: 20 })); } } }
  }
  /** Ритуал исполнен: алтарь виден всем, Клякса рвётся к нему. Теперь можно и паниковать. */
  portal() { const g = this.g; g.portal = true; g.rush = Math.max(.012, (.97 - g.p) / 48); const s = ['hold', [f1(g.w.altar.x), f1(g.w.altar.z)]]; this.land().hold(...s[1]); g.segs.push(s); this.all({ k: 'seg', s }); this.all(this.ev('portal', { x: s[1][0], z: s[1][1] })); this.hunter('portal', g.w.altar.x, g.w.altar.z, 5); }

  snap() {
    const g = this.g, R = g.rite, S = R.spots, ws = this.walkers(), birds = ws.filter(p => p.rv), base = { k: 's', t: f1(g.t), b: Math.round(g.p * 1e4) / 1e4, i: Math.round(g.ink), l: g.spare, a: this.crowd(), q: [R.done, Math.round(R.part * 100)] };
    const full = { ...base, w: this.who(), g: g.down ? 0 : [f1(g.gaze[0]), f1(g.gaze[1])], o: R.states(), r: birds.map(p => [p.id, f1(p.rv.x), f1(p.rv.z), p.rv.dir]) }, mv = S.filter(c => !c.done && !c.by && c.mv).map(c => [c.i, f1(c.x), f1(c.z)]); if (mv.length) full.c = mv; if (R.seats) full.n = [R.hot.n || 0, R.seats()];
    const c = { ...base, k2: Math.max(0, f1(g.lock)), n: ws.filter(p => p.st === 'ok' || p.st === 'ghost').length, r: birds.map(p => ['', f1(p.rv.x), f1(p.rv.z), p.rv.dir]) };
    if (g.down) { const e = g.down.e; c.d = f1(g.down.t); c.v = S.filter(q => !q.done && !q.by && dist(q.x, q.z, e.x, e.z) < 32).map(q => [q.i, f1(q.x), f1(q.z), q.t > 0 ? 2 : q.on ? 1 : 0]); }
    for (const p of this.players.values()) if (!p.bot) this.send(p.id, p.id === this.carto ? c : { ...full, u: [f1(p.acd || 0), f1(p.jcd || 0), f1(p.pcd || 0)] });
  }
  finish(why) {
    if (this.phase !== 'play') return; ascend(this); this.phase = 'end'; const g = this.g, ws = this.walkers(), free = ws.filter(p => p.st === 'free').length, C = this.players.get(this.carto), got = new Map(), add = (p, n) => { got.set(p.id, n); this.score.set(p.id, (this.score.get(p.id) || 0) + n); };
    // очки серии: за побег, за вклад в ритуал, за каждую пойманную душу; предателю — за победу Картографа
    if (why !== 'quit' && why !== 'left') { for (const p of ws) add(p, p.spy ? free ? 0 : 4 : (p.st === 'free' ? 3 : free ? 1 : 0) + Math.min(2, Math.floor(p.did))); if (C) add(C, ws.filter(p => !p.spy && p.st !== 'free').length + (free ? 0 : 2)); if (this.tour.n) this.tour = { ...this.tour, k: this.tour.k + 1 }; }
    // закон следующей партии выбирает отставший
    const men = [...this.players.values()].filter(p => !p.bot && !p.spec).sort((a, b) => (this.score.get(a.id) || 0) - (this.score.get(b.id) || 0)); this.pick = men.length ? { id: men[0].id, o: mix(LAWS.filter(l => l !== g.law)).slice(0, 3) } : null; const tot = p => ({ got: got.get(p.id) || 0, s: this.score.get(p.id) || 0 });
    this.all({ k: 'end', why, time: Math.round(g.t), n: g.rite.done, need: g.rite.need, rite: this.lastRite, law: g.law, stat: g.stat, b: g.p, altar: [f1(g.w.altar.x), f1(g.w.altar.z)], carto: C ? { id: C.id, name: C.name, bot: C.bot, hunts: g.hunts, ...tot(C) } : null, tour: this.tour, who: ws.map(p => ({ id: p.id, name: p.name, c: p.c, bot: p.bot, spy: !!p.spy, kinds: p.kinds, free: p.st === 'free', ...tot(p), t: p.trail })) }); this.lobby();
  }
}
