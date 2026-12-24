// Звери и боты. Зверь ходит так, будто им тоже управляют с клавиатуры: восемь направлений, остановки, виляния.
import { W, H, WATER, MOUNT, FOREST, WALK, RUN, TOOLS, HOLD, clamp, dist } from './const.js';
import { findPath, coarse } from './land.js';

const rnd = (a, b) => a + Math.random() * (b - a), Q = Math.PI / 4;
export function herd(e) { return Object.assign(e, { t: rnd(0, 5), path: null, pi: 0, th: 0, ang: 0, vx: 0, vz: 0, fz: 0, fd: 0, pn: 0, pd: 0, jam: 0 }); }
const cost = room => { const L = room.land(), p = room.g.p + .03; return coarse(L, (t, rd, k) => L.fall[k] < p ? 6 : t === MOUNT ? 0 : t === WATER ? 3.2 : t === FOREST ? .95 : 1); };
export function goTo(room, e, x, z) { const r = findPath(room.land(), e.x, e.z, clamp(x, 3, W - 3), clamp(z, 3, H - 3), cost(room), 4200); e.path = r.path; e.pi = Math.min(1, r.path.length - 1); e.th = 0; return r.ok; }

/** Шаг по пути рывками по 45°. Возвращает true, когда пришёл. */
export function gait(room, e, dt, v = WALK, sloppy = .16) {
  const P = e.path; if (!P || !P.length) { stop(room, e, dt); return true; } while (e.pi < P.length && dist(e.x, e.z, ...P[e.pi]) < 2) e.pi++; if (e.pi >= P.length) { e.path = null; stop(room, e, dt); return true; }
  if ((e.th -= dt) <= 0) { const [x, z] = P[Math.min(P.length - 1, e.pi + 2)]; e.ang = Math.round(Math.atan2(z - e.z, x - e.x) / Q) * Q; if (Math.random() < sloppy) e.ang += Math.random() < .5 ? Q : -Q; e.th = rnd(.16, .55); }
  push(room, e, Math.cos(e.ang) * v, Math.sin(e.ang) * v, dt); e.mv = v > WALK + .5 ? 2 : 1; return false;
}
function push(room, e, tx, tz, dt) { e.vx += (tx - e.vx) * Math.min(1, dt * 14); e.vz += (tz - e.vz) * Math.min(1, dt * 14); const x = e.x, z = e.z; room.land().walk(e, e.vx, e.vz, dt); if (Math.abs(e.vx) > 1.2) e.dir = e.vx > 0 ? 1 : -1; if (dist(x, z, e.x, e.z) < dt * .9 && Math.hypot(tx, tz) > 1) { e.jam += dt; if (e.jam > .5) { e.jam = 0; e.ang += rnd(-2, 2); e.th = .4; e.pi++; } } else e.jam = 0; }
function stop(room, e, dt) { e.mv = 0; if (Math.abs(e.vx) + Math.abs(e.vz) > .2) push(room, e, 0, 0, dt); }

/** Обычный зверь: от места к месту, постоял, пошёл дальше. */
export function wander(room, e, dt) {
  const g = room.g, L = room.land();
  if (e.fd > 0 && (e.fd -= dt) <= 0) e.fz = rnd(1.5, 2.5);
  if (e.pn > 0) { if (e.pd > 0) { e.pd -= dt; stop(room, e, dt); return; } e.pn -= dt; if ((e.th -= dt) <= 0) { e.ang = Math.round((Math.atan2(e.z - e.pz, e.x - e.px) + rnd(-.6, .6)) / Q) * Q; e.th = rnd(.2, .5); } push(room, e, Math.cos(e.ang) * RUN * .94, Math.sin(e.ang) * RUN * .94, dt); e.mv = 2; e.path = null; e.t = rnd(.4, 2.5); return; }
  if (e.fz > 0) { e.fz -= dt; stop(room, e, dt); return; }
  if (L.inBlot(e.x, e.z, g.p + .04)) { if (!e.flee) { e.flee = true; goTo(room, e, g.w.core.x + rnd(-14, 14), g.w.core.z + rnd(-12, 12)); } if (gait(room, e, dt)) e.flee = false; return; } e.flee = false;
  if (e.path) { if (Math.random() < dt * .07) { e.rest = rnd(.4, 1.6); } if (e.rest > 0) { e.rest -= dt; stop(room, e, dt); return; } if (gait(room, e, dt)) e.t = rnd(1.2, 7); return; }
  stop(room, e, dt); if ((e.t -= dt) > 0) return;
  let q = null; for (let i = 0; i < 12; i++) { const c = g.w.places[Math.random() * g.w.places.length | 0], d = dist(c.x, c.z, e.x, e.z); if (d > 8 && d < 85 && !L.inBlot(c.x, c.z, g.p + .08)) { q = c; break; } } if (!q) q = { x: g.w.core.x, z: g.w.core.z };
  if (Math.random() < .3) q = { x: e.x + rnd(-15, 15), z: e.z + rnd(-13, 13) }; goTo(room, e, q.x + rnd(-6, 6), q.z + rnd(-5, 5)); e.t = 1;
}

/** Бот-душа: притворяется, но иногда срывается. */
export function soulBrain(room, me) {
  const M = { kind: 'soul', wait: rnd(1, 4), fr: 0, frd: 0, run: 0, goal: null };
  M.sense = (tool, x, z) => { const e = me.ent; if (!e) return; const d = dist(e.x, e.z, x, z); if (tool === 'stomp' && d < TOOLS.stomp.r) { if (Math.random() < .86) M.frd = .7 + rnd(.08, .5); } if (tool === 'strike' && d < 5 && Math.random() < .5) { M.rd = rnd(.2, .5); M.rx = x; M.rz = z; } };
  M.step = dt => {
    const e = me.ent, g = room.g; if (!e || me.st !== 'ok') { M.goal = null; return; } const a = g.w.altar; e.vx ??= 0;
    if (M.rd > 0 && (M.rd -= dt) <= 0) { M.run = .9; e.ang = Math.atan2(e.z - M.rz, e.x - M.rx); } if (M.run > 0) { M.run -= dt; push(room, e, Math.cos(e.ang) * RUN, Math.sin(e.ang) * RUN, dt); e.mv = 2; me.still = 0; e.path = null; M.goal = null; return; }
    if (M.frd > 0 && (M.frd -= dt) <= 0) M.fr = rnd(1.2, 2.4); if (M.fr > 0) { M.fr -= dt; stop(room, e, dt); return; }
    if (!g.portal && room.land().inBlot(e.x, e.z, g.p + .05) && M.goal?.key !== 'dry') { M.goal = { key: 'dry', x: g.w.core.x + rnd(-10, 10), z: g.w.core.z + rnd(-9, 9) }; goTo(room, e, M.goal.x, M.goal.z); } if (M.goal?.key === 'dry') { if (!gait(room, e, dt) && room.land().inBlot(e.x, e.z, g.p + .09)) { me.still = 0; return; } M.goal = null; }
    const c = me.carry < 0 && !g.portal ? (M.goal?.c && !M.goal.c.done && !M.goal.c.by ? M.goal.c : g.cry.filter(q => !q.done && !q.by && !room.land().inBlot(q.x, q.z, g.p + .03) && !room.walkers().some(p => p !== me && p.brain?.goal?.c === q)).sort((p, q) => dist(p.x, p.z, e.x, e.z) - dist(q.x, q.z, e.x, e.z))[0]) : null, key = g.portal ? 'portal' : me.carry >= 0 ? 'home' : c ? 'c' + c.i : 'roam';
    if (M.goal?.key !== key) { const q = key === 'roam' ? g.w.places[Math.random() * g.w.places.length | 0] : c || { x: a.x + rnd(-2, 2), z: a.z + rnd(1, 3) }; M.goal = { key, c, x: q.x, z: q.z }; e.path = null; if (!g.portal) M.wait = rnd(.3, 2.6); }
    if (M.wait > 0) { M.wait -= dt; stop(room, e, dt); return; } const d = dist(e.x, e.z, M.goal.x, M.goal.z);
    if (g.portal) { if (!e.path) goTo(room, e, a.x, a.z); gait(room, e, dt, g.t % 7 < 5 || d < 26 ? RUN : WALK, .05); if (e.mv) me.still = 0; return; }
    if (d < 2.2 || (key === 'home' && d < 4)) { stop(room, e, dt); if (key === 'roam') M.goal = null; return; } if (!e.path) goTo(room, e, M.goal.x, M.goal.z); if (Math.random() < dt * .05) M.wait = rnd(.5, 2.2); if (gait(room, e, dt)) { if (d > 4) goTo(room, e, M.goal.x, M.goal.z); } if (e.mv) me.still = 0;
  };
  return M;
}

/** Бот-Картограф: копит подозрения. Знает ровно то же, что видел бы человек на его месте. */
export function hunterBrain(room, me) {
  const M = { kind: 'carto', sus: new Map(), x: W / 2, z: H / 2, tx: W / 2, tz: H / 2, look: 0, think: 0, stomp: rnd(9, 15), seen: null, rings: [] };
  const add = (id, v) => M.sus.set(id, (M.sus.get(id) || 0) + v);
  M.hear = (k, x, z, r) => { const g = room.g; if (k === 'portal') { M.gate = { x, z }; return; } for (const e of g.ents.values()) { const d = dist(e.x, e.z, x, z); if (d < r) add(e.id, k === 'chime' ? 1.5 : 1.3 * (1 - d / r / 2)); } M.tx = x; M.tz = z; M.look = rnd(2.5, 5); if (k === 'ring') M.rings.push([x, z]); };
  M.step = dt => {
    const g = room.g, L = room.land(); const d0 = dist(M.x, M.z, M.tx, M.tz), v = Math.min(d0, 46 * dt); if (d0 > .1) { M.x += (M.tx - M.x) / d0 * v; M.z += (M.tz - M.z) / d0 * v; } g.gaze = [M.x, M.z]; M.look -= dt; M.stomp -= dt; if ((M.think -= dt) > 0) return; M.think = .25;
    for (const [id, s] of M.sus) { if (!g.ents.has(id)) M.sus.delete(id); else M.sus.set(id, s * .9965); }
    const s = g.lastSlam; if (s && M.seen !== s && g.t - s.at > .62) { M.seen = s; for (const e of g.ents.values()) if (dist(e.x, e.z, s.x, s.z) < 23 && e.mv && L.at(e.x, e.z) !== FOREST && Math.random() < .8) add(e.id, 3); }
    for (const e of g.ents.values()) if (e.mv === 2 && dist(e.x, e.z, M.x, M.z) < 34 && !g.scares.some(q => dist(q.x, q.z, e.x, e.z) < 34)) add(e.id, 1.1);
    if (M.gate) { M.tx = M.gate.x; M.tz = M.gate.z; if (g.ink >= TOOLS.strike.cost && g.cd <= 0 && g.lock <= 0) { const q = [...g.ents.values()].filter(e => e.mv === 2 && dist(e.x, e.z, M.gate.x, M.gate.z) < 32).sort((a, b) => dist(a.x, a.z, M.gate.x, M.gate.z) - dist(b.x, b.z, M.gate.x, M.gate.z))[0]; if (q && Math.random() < .5) hit(q, .55); } return; }
    let top = null, ts = 0; for (const [id, u] of M.sus) if (u > ts) { ts = u; top = g.ents.get(id); } if (top && ts > 2.2) { M.tx = top.x; M.tz = top.z; } else if (M.look <= 0) { M.look = rnd(2.5, 6); const e = [...g.ents.values()][Math.random() * g.ents.size | 0]; if (e) { M.tx = e.x; M.tz = e.z; } }
    if (M.stomp <= 0 && g.ink > 42 && g.scd <= 0) { M.stomp = rnd(8, 15); room.draw({ tool: 'stomp', p: [M.x, M.z] }); return; } if (top && ts > 4.1 && g.ink > 24 && g.cd <= 0 && g.lock <= 0 && dist(M.x, M.z, top.x, top.z) < 6) { hit(top, .7); M.sus.set(top.id, ts * .55); }
  };
  function hit(e, k) { const vx = e.mv ? e.vx || 0 : 0, vz = e.mv ? e.vz || 0 : 0; room.draw({ tool: 'strike', p: [clamp(e.x + vx * k + rnd(-1, 1), 0, W), clamp(e.z + vz * k + rnd(-1, 1), 0, H)] }); }
  return M;
}
