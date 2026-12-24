// Что умеют звери и души: способности видов, переселение, вороны, спуск Картографа.
import { W, H, ABIL, FLY, BALL, DIG, JUMP_CD, JUMP_R, JUMP_T, CAW_CD, LIE_CD, PING_CD, DOWN_T, BITE_R, INK_SOUL, INK_WRONG, INK_MAX, WRONG_CD, clamp, dist } from './const.js';

const f1 = v => Math.round(v * 10) / 10, rnd = (a, b) => a + Math.random() * (b - a);

/** Способность вида. Обычные звери тоже изредка летают, скачут, роют и сворачиваются. */
export function use(room, e, p, dx = 0, dz = 0) {
  if (e.st || e.held > 0 || p?.vt > 0) return false; const g = room.g, L = room.land(), a = Math.hypot(dx, dz) > .1 ? Math.atan2(dz, dx) : e.dir > 0 ? 0 : Math.PI, say = (n, d = {}) => room.all(room.ev(n, { i: e.id, x: f1(e.x), z: f1(e.z), ...d })), T = ABIL[e.kind][1];
  switch (e.kind) {
    case 'heron': case 'badger': e.st = e.kind === 'heron' ? FLY : DIG; e.stt = T; e.fa = a; say(e.kind === 'heron' ? 'fly' : 'dig'); break;
    case 'hedgehog': e.st = BALL; e.stt = T; e.mv = 0; say('ball'); break;
    case 'hare': { let x = e.x, z = e.z; for (let k = 11; k >= 4; k--) { const u = e.x + Math.cos(a) * k, v = e.z + Math.sin(a) * k; if (u > 3 && v > 3 && u < W - 3 && v < H - 3 && ![[-1, -1], [1, -1], [-1, 1], [1, 1]].some(([q, w]) => L.solid(u + q, v + w))) { x = u; z = v; break; } } e.x = x; e.z = z; e.path = null; if (p) p.still = 0; say('leap'); break; }
    case 'bear': { const s = ['crush', [f1(e.x + Math.cos(a) * 5), f1(e.z + Math.sin(a) * 5), 7]]; L.crush(...s[1]); g.segs.push(s); room.all({ k: 'seg', s }); say('roar'); break; }
    case 'wolf': room.scare(e.x, e.z, 18, e); say('howl'); break;
    case 'fox': { const q = room.spawn('fox'), s = Math.random() < .5 ? 1 : -1; q.x = e.x + s * 1.6; q.z = e.z + .6; q.fake = 8; q.pn = 8; q.px = e.x - s * 9; q.pz = e.z + rnd(-7, 7); q.pd = 0; q.th = 0; q.path = null; room.souls(room.ev('fake', { x: f1(e.x), z: f1(e.z) })); break; }
    case 'toad': { const t = g.rite.at(p, e, 7); if (t) t.fire(); else { p.reach = 5; for (const q of g.rite.tail ? g.ents.values() : []) if (!q.soul && !q.lead && !(q.led > 0) && dist(q.x, q.z, e.x, e.z) < 9 && g.rite.tail(e.id).length < 4) { q.lead = e.id; q.leadT = 26; q.leadN = g.rite.tail(e.id).length; q.path = null; } } room.souls(room.ev('tongue', { i: e.id, x: f1(e.x), z: f1(e.z) })); break; }
  }
  return true;
}
/** Время состояния вышло: приземлиться, вылезти, развернуться. */
export function settle(room, e, dt) {
  if (e.fake && (e.fake -= dt) <= 0) { room.g.ents.delete(e.id); room.all(room.ev('poof', { i: e.id, x: f1(e.x), z: f1(e.z) })); return; } if (!e.st || (e.stt -= dt) > 0) return; const was = e.st; e.st = 0; if (was === BALL) return; const L = room.land();
  if (L.solid(e.x, e.z)) { const [x, z] = L.free(e.x, e.z, (a, b) => !L.solid(a - 1, b - 1) && !L.solid(a + 1, b - 1) && !L.solid(a - 1, b + 1) && !L.solid(a + 1, b + 1)); e.x = x; e.z = z; if (e.soul) room.send(e.soul, { k: 'tp', x: f1(x), z: f1(z) }); }
}

/** Прыжок в соседа не мгновенный: сначала замереть, потом перелететь. Из-под уже занесённого пера так не уйти. */
const seat = (room, e) => [...room.g.ents.values()].filter(o => !o.soul && !o.fake && !o.st && !(o.held > 0) && dist(o.x, o.z, e.x, e.z) < JUMP_R).sort((a, b) => dist(a.x, a.z, e.x, e.z) - dist(b.x, b.z, e.x, e.z))[0];
export function jump(room, p) { const e = p.ent; if (!e || p.st !== 'ok' || p.jcd > 0 || p.vt > 0 || e.st || !seat(room, e)) return false; p.vt = JUMP_T; e.mv = 0; room.send(p.id, room.ev('cast', { t: JUMP_T })); return true; }
export function vault(room, p) { p.vt = 0; const e = p.ent, q = e && p.st === 'ok' && !e.st && seat(room, e); if (!q) return; room.drop(p); e.soul = null; e.path = null; e.mv = 0; e.fz = 3.4; e.fd = e.pn = 0; e.t = 0; p.jcd = JUMP_CD; room.embody(p, q, e); q.fz = 0; }
/** Предатель показывает Картографу, где он сам. */
export function ping(room, p) { if (!p.spy || p.pcd > 0) return false; const e = p.ent || p.rv; if (!e) return false; p.pcd = PING_CD; room.toCarto(room.ev('eye', { x: f1(e.x), z: f1(e.z), r: 7 })); room.hunter('eye', e.x, e.z, 8); room.send(p.id, room.ev('wink')); return true; }
/** Мёртвые летают воронами: пугают зверей и звенят, где захотят. */
export function caw(room, p) { if (!p.rv || p.acd > 0) return false; p.acd = CAW_CD; room.scare(p.rv.x, p.rv.z, 13); room.all(room.ev('caw', { x: f1(p.rv.x), z: f1(p.rv.z) })); return true; }
export function lie(room, p) { if (!p.rv || p.jcd > 0) return false; p.jcd = LIE_CD; room.hum(p.rv.x, p.rv.z, 9, 17); room.send(p.id, room.ev('ding')); return true; }

/** Картограф спускается в ближайшего зверя. Души узнают только то, что рука пропала с неба. */
export function descend(room, x, z) {
  const g = room.g; if (g.down || g.fell || g.portal) return false; const e = [...g.ents.values()].filter(q => !q.soul && !q.fake && !q.st).sort((a, b) => dist(a.x, a.z, x, z) - dist(b.x, b.z, x, z))[0]; if (!e) return false;
  g.fell = true; g.down = { e, t: DOWN_T }; e.soul = room.carto; e.path = null; e.mv = 0; e.fz = e.pn = 0; e.lead = 0; room.toCarto(room.ev('down', { i: e.id, x: f1(e.x), z: f1(e.z), t: DOWN_T })); room.souls(room.ev('gone', { t: DOWN_T })); return true;
}
export function ascend(room) { const g = room.g, d = g.down; if (!d) return; g.down = null; if (d.e.soul === room.carto) { d.e.soul = null; d.e.fz = 1; d.e.mv = 0; } room.all(room.ev('up')); }
/** Один укус за спуск. Ошибка стоит столько же, сколько промах пером. */
export function bite(room) {
  const g = room.g, d = g.down; if (!d) return; const e = [...g.ents.values()].filter(q => q !== d.e && q.st !== DIG && dist(q.x, q.z, d.e.x, d.e.z) < BITE_R + (q.kind === 'bear' ? 1.2 : 0)).sort((a, b) => dist(a.x, a.z, d.e.x, d.e.z) - dist(b.x, b.z, d.e.x, d.e.z))[0]; if (!e) { room.toCarto(room.ev('noink')); return; }
  const saved = e.st === BALL, soul = !!e.soul && !saved; if (!saved) { g.ents.delete(e.id); if (soul) room.kill(room.players.get(e.soul), e, e); else if (!e.fake) g.born.push({ kind: e.kind, t: rnd(6, 13) }); } g.ink = clamp(g.ink + (soul ? INK_SOUL : -INK_WRONG), 0, INK_MAX); if (soul) g.stat.souls++; else { g.stat.wrong++; g.lock = WRONG_CD; }
  room.all(room.ev('bite', { x: f1(e.x), z: f1(e.z), d: saved ? [] : [e.id], s: soul ? 1 : 0, w: soul ? 0 : 1, l: soul ? 0 : WRONG_CD })); room.scare(e.x, e.z, 15); ascend(room); room.check();
}
