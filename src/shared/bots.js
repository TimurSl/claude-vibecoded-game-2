// Звери и боты. Зверь ходит так, будто им тоже управляют с клавиатуры: восемь направлений, остановки, виляния.
import { W, H, WATER, MOUNT, FOREST, WALK, RUN, TOOLS, HUNTERS, RAISE_T, FLY, BALL, DIG, BITE_R, RAVEN_V, clamp, dist } from './const.js';
import { findPath, coarse } from './land.js';
import { use, jump, ping, caw, lie, bite } from './powers.js';

const rnd = (a, b) => a + Math.random() * (b - a), Q = Math.PI / 4;
export function herd(e) { return Object.assign(e, { t: rnd(0, 5), path: null, pi: 0, th: 0, ang: 0, vx: 0, vz: 0, fz: 0, fd: 0, pn: 0, pd: 0, jam: 0 }); }
const cost = room => { const L = room.land(), p = room.g.p + .03; return coarse(L, (t, rd, k) => L.fall[k] < p ? 6 : t === MOUNT ? 0 : t === WATER ? 3.2 : t === FOREST ? .95 : 1); };
export function goTo(room, e, x, z) { const r = findPath(room.land(), e.x, e.z, clamp(x, 3, W - 3), clamp(z, 3, H - 3), cost(room), 9600); e.path = r.path; e.pi = Math.min(1, r.path.length - 1); e.th = 0; return r.ok; }

/** Шаг по пути рывками по 45°. Возвращает true, когда пришёл. */
export function gait(room, e, dt, v = WALK, sloppy = .16) {
  const P = e.path; if (!P || !P.length) { stop(room, e, dt); return true; } const was = e.pi; while (e.pi < P.length && dist(e.x, e.z, ...P[e.pi]) < 2) e.pi++; e.dull = e.pi === was && e.dp === P ? (e.dull || 0) + dt : 0; e.dp = P; if (e.dull > 6) { e.path = null; e.dull = 0; stop(room, e, dt); return true; } if (e.pi >= P.length) { e.path = null; stop(room, e, dt); return true; }
  if ((e.th -= dt) <= 0) { const lost = e.dull > 1.1, [x, z] = P[Math.min(P.length - 1, e.pi + (lost ? 0 : 2))]; e.ang = Math.atan2(z - e.z, x - e.x); if (!lost) e.ang = Math.round(e.ang / Q) * Q; if (!lost && Math.random() < sloppy) e.ang += Math.random() < .5 ? Q : -Q; e.th = lost ? .12 : rnd(.16, .55); }
  push(room, e, Math.cos(e.ang) * v, Math.sin(e.ang) * v, dt); e.mv = v > WALK + .5 ? 2 : 1; return false;
}
function push(room, e, tx, tz, dt) { e.vx += (tx - e.vx) * Math.min(1, dt * 14); e.vz += (tz - e.vz) * Math.min(1, dt * 14); const x = e.x, z = e.z; room.land().walk(e, e.vx, e.vz, dt); if (Math.abs(e.vx) > 1.2) e.dir = e.vx > 0 ? 1 : -1; if (dist(x, z, e.x, e.z) < dt * .9 && Math.hypot(tx, tz) > 1) { e.jam += dt; if (e.jam > .5) { e.jam = 0; e.ang += rnd(-2, 2); e.th = .4; e.pi++; } } else e.jam = 0; }
function stop(room, e, dt) { e.mv = 0; if (Math.abs(e.vx) + Math.abs(e.vz) > .2) push(room, e, 0, 0, dt); }

/** Обычный зверь: от места к месту, постоял, пошёл дальше. */
export function wander(room, e, dt) {
  const g = room.g, L = room.land(); if (e.led > 0) e.led -= dt; if (e.held > 0) { stop(room, e, dt); return; }
  if (e.st) { if (e.st === BALL) { e.mv = 0; return; } const v = e.st === FLY ? RUN * .95 : 5; e.x = clamp(e.x + Math.cos(e.fa) * v * dt, 6, W - 6); e.z = clamp(e.z + Math.sin(e.fa) * v * dt, 6, H - 6); e.mv = 1; if (Math.abs(Math.cos(e.fa)) > .2) e.dir = Math.cos(e.fa) > 0 ? 1 : -1; e.path = null; return; }
  // и у обычных зверей случаются причуды: полёт или клубок сами по себе никого не выдают
  if (!e.fake && !(e.pn > 0) && !(e.fz > 0) && (e.kind === 'heron' || e.kind === 'hare' || e.kind === 'badger' || e.kind === 'hedgehog') && Math.random() < dt / 80) { const to = e.path?.[e.path.length - 1]; use(room, e, null, to ? to[0] - e.x : rnd(-1, 1), to ? to[1] - e.z : rnd(-1, 1)); return; }
  if (e.fd > 0 && (e.fd -= dt) <= 0) { e.fz = rnd(1.6, 2.8); e.dir = e.face || e.dir; e.vx = e.vz = 0; }
  // на свет идут все, кто его увидел: подойти, встать кружком и смотреть
  if (g.lure && e.lit > 0 && !(e.pn > 0) && !(e.fz > 0) && !(e.fd > 0)) { if (e.lit > .001) { e.lit = Math.max(.001, e.lit - dt); if (e.lit > .001) { stop(room, e, dt); return; } e.path = null; e.lead = 0; const u = Math.atan2(e.z - g.lure.z, e.x - g.lure.x) + rnd(-.5, .5), k = rnd(3.5, 8); goTo(room, e, g.lure.x + Math.cos(u) * k, g.lure.z + Math.sin(u) * k); } if (e.path && !gait(room, e, dt, WALK, .04)) return; stop(room, e, dt); e.dir = g.lure.x < e.x ? -1 : 1; e.t = rnd(.4, 3); return; }
  if (e.pn > 0) { if (e.pd > 0) { e.pd -= dt; stop(room, e, dt); return; } e.pn -= dt; if ((e.th -= dt) <= 0) { e.ang = Math.round((Math.atan2(e.z - e.pz, e.x - e.px) + rnd(-.6, .6)) / Q) * Q; e.th = rnd(.2, .5); } push(room, e, Math.cos(e.ang) * RUN * .94, Math.sin(e.ang) * RUN * .94, dt); e.mv = 2; e.path = null; e.t = rnd(.4, 2.5); return; }
  if (e.fz > 0) { e.fz -= dt; stop(room, e, dt); return; }
  if (e.lead) { const l = g.ents.get(e.lead), d = l ? dist(l.x, l.z, e.x, e.z) : 99; if ((e.leadT -= dt) <= 0 || d > 24) { e.lead = 0; e.led = 6; e.t = rnd(.5, 3); } else { const gap = 2.4 + e.leadN * 2; if (d > gap) { if ((e.th -= dt) <= 0) { e.ang = Math.round(Math.atan2(l.z - e.z, l.x - e.x) / Q) * Q; e.th = rnd(.15, .35); } push(room, e, Math.cos(e.ang) * WALK * 1.12, Math.sin(e.ang) * WALK * 1.12, dt); e.mv = 1; } else stop(room, e, dt); return; } }
  if (L.inBlot(e.x, e.z, g.p + .04)) { if (!e.flee) { e.flee = true; goTo(room, e, g.w.core.x + rnd(-14, 14), g.w.core.z + rnd(-12, 12)); } if (gait(room, e, dt)) e.flee = false; return; } e.flee = false;
  if (e.path) { if (Math.random() < dt * .07) { e.rest = rnd(.4, 1.6); } if (e.rest > 0) { e.rest -= dt; stop(room, e, dt); return; } if (gait(room, e, dt)) e.t = rnd(1.2, 7); return; }
  stop(room, e, dt); if ((e.t -= dt) > 0) return;
  if (g.flock) { if (dist(e.x, e.z, g.flock.x, g.flock.z) > 11) { goTo(room, e, g.flock.x + rnd(-10, 10), g.flock.z + rnd(-8, 8)); e.t = 1; } else e.t = rnd(1, 3); return; }
  let q = null; for (let i = 0; i < 12; i++) { const c = g.w.places[Math.random() * g.w.places.length | 0], d = dist(c.x, c.z, e.x, e.z); if (d > 8 && d < 85 && !L.inBlot(c.x, c.z, g.p + .08)) { q = c; break; } } if (!q) q = { x: g.w.core.x, z: g.w.core.z };
  if (Math.random() < .3) q = { x: e.x + rnd(-15, 15), z: e.z + rnd(-13, 13) }; goTo(room, e, q.x + rnd(-6, 6), q.z + rnd(-5, 5)); e.t = 1;
}

/** Бот-душа: притворяется, делает ритуал, а под пером спасается тем, что умеет его зверь. */
export function soulBrain(room, me) {
  const M = { kind: 'soul', wait: rnd(1, 4), fr: 0, frd: 0, run: 0, goal: null, re: 0 };
  // хладнокровие: насколько вовремя бот замечает кольцо пера и замирает под кулаком. room.calm задаёт его в проверках
  M.calm = room.calm ?? rnd(.45, .9);
  M.sense = (tool, x, z) => {
    const e = me.ent; if (!e) return; const d = dist(e.x, e.z, x, z), ok = Math.random() < M.calm;
    if (tool === 'stomp' && d < TOOLS.stomp.r) { M.frd = RAISE_T + (ok ? rnd(.05, .3) : rnd(.35, .9)); M.face = Math.random() < M.calm * .85 ? x < e.x ? -1 : 1 : 0; }
    if (tool === 'strike' && d < HUNTERS[room.g.hunts].r + 1.6 && ok) { M.rd = rnd(.22, .36); M.rx = x; M.rz = z; }
    if (tool === 'lure' && d < TOOLS.lure.r && ok) { const u = Math.atan2(e.z - z, e.x - x) + rnd(-.4, .4), k = rnd(4, 8); M.lure = { t: 6.2 - rnd(.3, 1), key: 'lure', x: x + Math.cos(u) * k, z: z + Math.sin(u) * k, near: 1.5, haste: false }; e.path = null; M.wait = 0; }
  };
  /** Куда сейчас: { key, x, z, near — где остановиться, any — ждать рядом, не стоя вплотную }. */
  M.plan = e => {
    const g = room.g, R = g.rite, a = g.w.altar, all = room.walkers().filter(p => p.st === 'ok' && p.ent), mates = all.filter(p => p !== me), dry = s => !room.land().inBlot(s.x, s.z, g.p + .03), near = (A, f = q => q) => [...A].sort((p, q) => dist(f(p).x, f(p).z, e.x, e.z) - dist(f(q).x, f(q).z, e.x, e.z))[0];
    if (me.spy && mates.length) { const m = near(mates, p => p.ent); if (dist(m.ent.x, m.ent.z, e.x, e.z) < 9) ping(room, me); return { key: 'tail' + m.id, x: m.ent.x, z: m.ent.z, near: 5, live: true }; }
    if (me.carry >= 0) return { key: 'home', x: a.x + M.ox, z: a.z + 2, near: 4 };
    if (R.put) { const c = near(R.spots.filter(q => !q.done && !q.by && !q.off && dry(q) && !(q.no === me.id && q.nt > 0) && !mates.some(p => p.brain?.goal?.key === 'c' + q.i))); if (c) return { key: 'c' + c.i, x: c.x, z: c.z, near: 2.2, use: true }; }
    if (R.pair) { const [u, v] = R.pair, tl = mates.filter(p => !p.bot || p.brain?.goal?.bell !== undefined), owner = b => mates.find(p => p.bot ? p.brain?.goal?.bell === b.i : dist(p.ent.x, p.ent.z, b.x, b.z) < 14); let b = near([u, v].filter(q => !owner(q) && q.t < 1.5)) || null; if (!b) b = near([u, v].filter(q => q.t < 1.5)); if (!b) return { key: 'roam' }; const o = b === u ? v : u, mate = owner(o), here0 = dist(e.x, e.z, b.x, b.z), here = here0 < 9, ready = o.t > 0 || !tl.length || (mate && dist(mate.ent.x, mate.ent.z, o.x, o.z) < 9) || (M.idle > 22); if (here && !ready) M.idle = (M.idle || 0) + .3; else if (ready && !here) M.idle = 0; return { key: 'b' + b.i + (ready ? '!' : ''), bell: b.i, x: b.x, z: b.z, near: ready ? 2.4 : 6.5, use: ready, haste: o.t > 0 && o.t < here0 / WALK + 2 && !tl.length }; }
    if (R.hot) { const u = (all.indexOf(me) + .5) * 2.1; return { key: 's' + R.hot.i, x: R.hot.x + Math.cos(u) * 4, z: R.hot.z + Math.sin(u) * 3, near: 2, use: true }; }
    if (R.tail) { const n = R.tail(e.id).length; if (n >= 3 || (n && M.goal?.key === 'home')) return { key: 'home', x: a.x + M.ox, z: a.z + 3, near: 4 }; const q = near([...g.ents.values()].filter(q => !q.soul && !q.fake && !q.lead && !(q.led > 0) && !q.st && dry(q) && dist(q.x, q.z, a.x, a.z) > 12)); if (q) return { key: 'h' + q.id, x: q.x, z: q.z, near: 1.5, live: true }; }
    return { key: 'roam' };
  };
  M.ox = rnd(-2, 2);
  /** Спастись по-звериному. Не вышло — прыгнуть в соседа, а то и просто побежать. */
  M.save = e => { const a = Math.atan2(e.z - M.rz, e.x - M.rx), k = e.kind; if (k !== 'bear' && k !== 'toad' && me.acd <= 0 && Math.random() < .8 && room.act(me, Math.cos(a), Math.sin(a))) { me.still = 0; if (k !== 'wolf' && k !== 'fox') { e.path = null; M.goal = null; return true; } } return Math.random() < .5 && jump(room, me); };
  M.step = dt => {
    if (me.rv) return M.fly(dt); const e = me.ent, g = room.g; if (!e || me.st !== 'ok') { M.goal = null; return; } const a = g.w.altar; e.vx ??= 0;
    if (e.st) { wanderState(room, e, dt); me.still = 0; return; } if (e.held > 0 || me.vt > 0) { stop(room, e, dt); if (e.held > 2 && Math.random() < dt * M.calm * 2) jump(room, me); return; }
    for (const t of g.traps) if (!t.skip.has(e.id) && dist(t.x, t.z, e.x, e.z) < 6 && Math.random() < M.calm) t.skip.add(e.id);
    if (e.ink && me.jcd <= 0 && Math.random() < dt * M.calm) { jump(room, me); return; }
    if (M.rd > 0 && (M.rd -= dt) <= 0) { if (M.save(e)) return; M.run = .42; e.ang = Math.atan2(e.z - M.rz, e.x - M.rx); } if (M.run > 0) { M.run -= dt; push(room, e, Math.cos(e.ang) * RUN, Math.sin(e.ang) * RUN, dt); e.mv = 2; me.still = 0; e.path = null; M.goal = null; return; }
    if (M.frd > 0 && (M.frd -= dt) <= 0) { M.fr = rnd(1.4, 2.6); if (M.face) e.dir = M.face; } if (M.fr > 0) { M.fr -= dt; stop(room, e, dt); return; }
    if (!g.portal && room.land().inBlot(e.x, e.z, g.p + .05) && M.goal?.key !== 'dry') { M.goal = { key: 'dry', x: g.w.core.x + rnd(-10, 10), z: g.w.core.z + rnd(-9, 9) }; goTo(room, e, M.goal.x, M.goal.z); } if (M.goal?.key === 'dry') { if (!gait(room, e, dt) && room.land().inBlot(e.x, e.z, g.p + .09)) { me.still = 0; return; } M.goal = null; }
    if (g.portal && !me.spy) { const d = dist(e.x, e.z, a.x, a.z); if (!e.path) goTo(room, e, a.x, a.z); if (e.kind === 'heron' && me.acd <= 0 && d < 40) room.act(me, a.x - e.x, a.z - e.z); gait(room, e, dt, g.t % 7 < 5 || d < 26 ? RUN : WALK, .05); if (e.mv) me.still = 0; return; }
    if ((M.re -= dt) <= 0) {
      M.re = .3; if (M.lure && ((M.lure.t -= .3) <= 0 || !g.lure)) M.lure = null; let q = M.lure || M.plan(e); if (q.key === 'roam') { if (M.goal?.key === 'roam') q = M.goal; else { const s = g.w.places[Math.random() * g.w.places.length | 0]; q = { key: 'roam', x: s.x, z: s.z, near: 3 }; } }
      // стадо переселяется — идти с ним, иначе видно
      if (g.flock && !q.haste && !M.lure && dist(e.x, e.z, g.flock.x, g.flock.z) > 14 && g.flock.t > 5) q = { key: 'flock', x: g.flock.x + M.ox * 3, z: g.flock.z + 3, near: 6 };
      if (M.goal?.key !== q.key) { e.path = null; if (!q.live && q.key !== 'lure' && !q.haste && !/!$/.test(q.key)) M.wait = rnd(1, 6) * (Math.random() < .35 ? 2.2 : 1); } else if (q.live && dist(q.x, q.z, M.goal.x, M.goal.z) > 3) e.path = null; M.goal = q;
      if (e.kind === 'toad' && q.use && me.acd <= 0 && dist(e.x, e.z, q.x, q.z) < 11) room.act(me, 0, 0);
    }
    // рука прямо над головой — замереть и не лезть к ритуалу, пока не отведёт взгляд
    if (!g.down && dist(e.x, e.z, ...g.gaze) < 13 && !(M.nerve > 0) && Math.random() < dt * .8) { M.wait = rnd(1.5, 4); M.nerve = 9; } M.nerve -= dt;
    const q = M.goal; if (!q) return; if (M.wait > 0) { M.wait -= dt; stop(room, e, dt); return; } const d = dist(e.x, e.z, q.x, q.z); if (d < q.near) { stop(room, e, dt); if (q.key === 'roam') { M.goal = null; M.wait = rnd(.5, 3); } return; }
    if (!e.path) goTo(room, e, q.x, q.z); if (!q.haste && Math.random() < dt * .09) M.wait = rnd(.6, 3.4); if (gait(room, e, dt, q.haste ? RUN : WALK)) { if (d > q.near) goTo(room, e, q.x, q.z); } if (e.mv) me.still = 0;
  };
  /** Ворон кружит подальше от своих и сбивает Картографа с толку. */
  M.fly = dt => { const v = me.rv; if (!M.to || dist(v.x, v.z, ...M.to) < 4) M.to = [rnd(20, W - 20), rnd(15, H - 15)]; const d = dist(v.x, v.z, ...M.to), k = RAVEN_V * .7 * dt / Math.max(d, .1); v.dir = M.to[0] > v.x ? 1 : -1; v.x += (M.to[0] - v.x) * k; v.z += (M.to[1] - v.z) * k; const far = !room.walkers().some(p => p.ent && dist(p.ent.x, p.ent.z, v.x, v.z) < 30); if (far && Math.random() < dt * .12) lie(room, me); if (far && Math.random() < dt * .1) caw(room, me); };
  return M;
}
function wanderState(room, e, dt) { if (e.st === BALL) { e.mv = 0; return; } const v = e.st === FLY ? RUN * 1.1 : 5.5; e.x = clamp(e.x + Math.cos(e.fa) * v * dt, 4, W - 4); e.z = clamp(e.z + Math.sin(e.fa) * v * dt, 4, H - 4); e.mv = 1; e.path = null; }

/** Бот-Картограф: копит подозрения. Знает ровно то же, что видел бы человек на его месте. */
export function hunterBrain(room, me) {
  const M = { kind: 'carto', sus: new Map(), x: W / 2, z: H / 2, tx: W / 2, tz: H / 2, look: 0, think: 0, stomp: rnd(9, 15), seen: null, rings: [] };
  const add = (id, v) => M.sus.set(id, (M.sus.get(id) || 0) + v);
  M.hear = (k, x, z, r) => { const g = room.g; if (k === 'portal') { M.gate = { x, z }; return; } for (const e of g.ents.values()) { const d = dist(e.x, e.z, x, z); if (d < r) add(e.id, k === 'chime' ? 1.5 : k === 'eye' ? 1.2 : 1.3 * (1 - d / r / 2)); } M.tx = x; M.tz = z; M.look = rnd(2.5, 5); if (k === 'ring' && !room.g.rite.pair && !room.g.rite.hot) { M.rings.push([x, z]); const n = M.rings.length; M.spot = [M.rings.reduce((s, q, i) => s + q[0] * (i + 1), 0) * 2 / n / (n + 1), M.rings.reduce((s, q, i) => s + q[1] * (i + 1), 0) * 2 / n / (n + 1)]; } };
  M.step = dt => {
    const g = room.g, L = room.land(); const d0 = dist(M.x, M.z, M.tx, M.tz), v = Math.min(d0, 46 * dt); if (d0 > .1) { M.x += (M.tx - M.x) / d0 * v; M.z += (M.tz - M.z) / d0 * v; } if (g.down) return M.prowl(dt); g.gaze = [M.x, M.z]; M.look -= dt; M.stomp -= dt; if ((M.think -= dt) > 0) return; M.think = .25; const C = HUNTERS[g.hunts].cost;
    for (const [id, s] of M.sus) { if (!g.ents.has(id)) M.sus.delete(id); else M.sus.set(id, s * .9965); }
    const s = g.lastSlam; if (s && M.seen !== s && g.t - s.at > .5) { M.seen = s; for (const e of g.ents.values()) if (dist(e.x, e.z, s.x, s.z) < 24 && !(e.held > 0) && !e.st && L.at(e.x, e.z) !== FOREST && Math.random() < .8) { if (e.mv) add(e.id, 3); else if (Math.abs(s.x - e.x) > 1 && e.dir !== (s.x < e.x ? -1 : 1)) add(e.id, 2.2); } }
    // фонарь: кто мог подойти на свет и не подошёл
    if (g.lure && g.lure.t < 1.2 && M.lit !== g.lure) { M.lit = g.lure; for (const e of g.ents.values()) { const d = dist(e.x, e.z, g.lure.x, g.lure.z); if (d > 14 && d < 28 && e.mv !== 2 && !(e.held > 0) && Math.random() < .8) add(e.id, 1.9); } }
    // попался в капкан и был на примете — добить
    for (const e of g.ents.values()) if (e.held > .8 && (M.sus.get(e.id) || 0) > 2 && g.ink > C && g.cd <= 0 && g.lock <= 0) { hit(e, 0); M.sus.set(e.id, 0); return; }
    for (const e of g.ents.values()) if (e.mv === 2 && dist(e.x, e.z, M.x, M.z) < 34 && !g.scares.some(q => dist(q.x, q.z, e.x, e.z) < 34)) add(e.id, 1.1);
    if (M.gate) { M.tx = M.gate.x; M.tz = M.gate.z; if (g.ink >= C && g.cd <= 0 && g.lock <= 0) { const q = [...g.ents.values()].filter(e => e.mv === 2 && dist(e.x, e.z, M.gate.x, M.gate.z) < 32).sort((a, b) => dist(a.x, a.z, M.gate.x, M.gate.z) - dist(b.x, b.z, M.gate.x, M.gate.z))[0]; if (q && Math.random() < .5) hit(q, .55); } return; }
    let top = null, ts = 0; for (const [id, u] of M.sus) if (u > ts) { ts = u; top = g.ents.get(id); } if (top && ts > 2.2) { M.tx = top.x; M.tz = top.z; } else if (M.look <= 0) { M.look = rnd(2.5, 6); const e = [...g.ents.values()][Math.random() * g.ents.size | 0]; if (e) { M.tx = e.x; M.tz = e.z; } }
    // где алтарь, уже примерно ясно: кто зачастил туда и стоит, тот и подозрителен
    if (M.spot) { for (const e of g.ents.values()) { const d = dist(e.x, e.z, ...M.spot); if (d < 13) { if (!e.mv && !e.seenAt) { e.seenAt = 1; e.trips = (e.trips || 0) + 1; add(e.id, e.trips > 1 ? 2.1 : .9); } } else if (d > 26) e.seenAt = 0; } if (M.look <= 0 && Math.random() < .55) { M.look = rnd(3, 7); M.tx = M.spot[0]; M.tz = M.spot[1]; } }
    // причуды и вереницы тоже улики, но слабые
    for (const e of g.ents.values()) if (e.st && e.st !== DIG && dist(e.x, e.z, M.x, M.z) < 34) add(e.id, .12); if (g.rite.tail) { const n = new Map(); for (const e of g.ents.values()) if (e.lead) n.set(e.lead, (n.get(e.lead) || 0) + 1); for (const [id, k] of n) { const e = g.ents.get(id); if (k > 1 && e && dist(e.x, e.z, M.x, M.z) < 40) add(id, .022 * k); } }
    if (top && ts > 3.1 && !top.ink && g.ink > 34 && dist(M.x, M.z, top.x, top.z) < 5) room.draw({ tool: 'mark', p: [clamp(top.x, 0, W), clamp(top.z, 0, H)] });
    if (!g.fell && g.t > 80 && top && ts > 2.6 && Math.random() < .02) { const q = [...g.ents.values()].filter(e => !e.soul && e !== top && dist(e.x, e.z, top.x, top.z) < 18)[0]; if (q) { M.prey = top.id; room.draw({ tool: 'down', p: [clamp(q.x, 0, W), clamp(q.z, 0, H)] }); return; } }
    { const own = HUNTERS[g.hunts].own; if (g.own <= 0 && g.ink > 48 && g.t > 12) { if (own === 'lure' && Math.random() < .05) { room.draw({ tool: 'lure', p: [clamp(M.x + rnd(-8, 8), 8, W - 8), clamp(M.z + rnd(-6, 6), 8, H - 8)] }); return; } if (own === 'trap' && Math.random() < .05) { const q = top && ts > 1.5 && top.path?.length ? top.path[Math.min(top.path.length - 1, (top.pi || 0) + 3)] : M.spot ? [M.spot[0] + rnd(-9, 9), M.spot[1] + rnd(-8, 8)] : null; if (q) { room.draw({ tool: 'trap', p: [clamp(q[0], 3, W - 3), clamp(q[1], 3, H - 3)] }); return; } } } }
    if (M.stomp <= 0 && g.ink > 42 && g.scd <= 0) { M.stomp = rnd(8, 15); room.draw({ tool: 'stomp', p: [M.x, M.z] }); return; } if (top && ts > 4.1 && g.ink > 24 && g.cd <= 0 && g.lock <= 0 && dist(M.x, M.z, top.x, top.z) < 6) { hit(top, .7); M.sus.set(top.id, ts * .55); }
  };
  /** В шкуре зверя: подкрасться к подозрительному и укусить, если он уже выдал себя. */
  M.prowl = dt => { const g = room.g, e = g.down.e; let q = g.ents.get(M.prey); if (!q || q === e) { let ts = 0; for (const [id, u] of M.sus) if (u > ts && id !== e.id && g.ents.has(id)) { ts = u; M.prey = id; } q = g.ents.get(M.prey); if (!q) return; } for (const o of g.ents.values()) if (o.mv === 2 && o !== e && dist(o.x, o.z, e.x, e.z) < 24 && !g.scares.length) { add(o.id, dt * 2); } const d = dist(q.x, q.z, e.x, e.z); if (d < BITE_R - .6) { stop(room, e, dt); if ((M.sus.get(q.id) || 0) > 3 || g.down.t < 3) bite(room); return; } if (!e.path || (M.think -= dt) <= 0) { M.think = .7; goTo(room, e, q.x, q.z); } gait(room, e, dt, d > 16 ? RUN * .8 : WALK, .05); };
  function hit(e, k) { const vx = e.mv ? e.vx || 0 : 0, vz = e.mv ? e.vz || 0 : 0; room.draw({ tool: 'strike', p: [clamp(e.x + vx * k + rnd(-1, 1), 0, W), clamp(e.z + vz * k + rnd(-1, 1), 0, H)] }); }
  return M;
}
