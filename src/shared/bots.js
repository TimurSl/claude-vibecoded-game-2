// Боты: путники, которые ходят по дорогам и жалуются в три слова, и картограф, который их слушает.
import { W, H, WATER, MOUNT, FOREST, TOOLS, BEASTS, LANDMARKS, SPEED, clamp, dist } from './const.js';
import { findPath, coarse } from './land.js';

const CRY = { bear: 'МЕДВЕДЬ! НУЖНА РЕКА!', heron: 'ЦАПЛЯ! РИСУЙ ЛЕС!', wolf: 'ВОЛКИ! НУЖЕН КОСТЁР!' };
const pick = a => a[Math.random() * a.length | 0];

export function walkerBrain(room, me) {
  const seen = new Set(), M = { kind: 'walker', goal: null, path: null, pi: 0, rp: 0, idle: 1 + Math.random() * 2, roadT: -1, talk: 3 + Math.random() * 3, cried: {} };
  const g = () => room.g, L = () => room.g.w.land;
  const say = (t, cd = 7) => { if (M.talk > 0 || me.sayT > 0) return false; room.say(me, t); M.talk = cd + Math.random() * 3; return true; };
  const near = () => { let b = null, d = 20; for (const m of g().w.marks) { const q = dist(m.x, m.z, me.x, me.z); if (q < d) { d = q; b = m; } } return b; };
  const cost = coarseCost(room);
  const go = (x, z, why) => { const r = findPath(L(), me.x, me.z, x, z, cost(), 5200); M.goal = { x, z, why }; M.path = r.path; M.pi = 1; M.ok = r.ok; return r; };
  M.step = dt => {
    if (me.st === 'down') { M.path = null; M.goal = null; me.mv = 0; return; }
    M.talk -= dt; M.rp -= dt; const G = g(), land = L(), a = G.w.altar;
    // угроза
    const th = G.beasts.filter(b => (b.st === 'chase' || b.st === 'attack') && b.tgt === me.id).sort((p, q) => dist(p.x, p.z, me.x, me.z) - dist(q.x, q.z, me.x, me.z))[0];
    if (th) {
      if (!(M.cried[th.kind] > G.t)) { M.talk = 0; if (say(CRY[th.kind], 3)) M.cried[th.kind] = G.t + 9; else M.talk = .5; }
      else if (M.talk <= 0) { const n = near(); say(n ? `${BEASTS[th.kind].name} ${LANDMARKS[n.kind].where}!` : pick(['СПАСИ НАС БЫСТРЕЕ!', 'ОН УЖЕ БЛИЗКО!', 'РИСУЙ РИСУЙ РИСУЙ!']), 6); }
      if (M.rp <= 0) {
        M.rp = .7; let best = null, bs = -1e9;
        for (let i = 0; i < 14; i++) { const q = i / 14 * 6.283, r = 13, x = clamp(me.x + Math.cos(q) * r, 5, W - 5), z = clamp(me.z + Math.sin(q) * r, 5, H - 5); if (land.solid(x, z) || land.inBlot(x, z, G.p + .03)) continue; let s = dist(x, z, th.x, th.z) * 1.4 - dist(x, z, a.x, a.z) * (me.carry >= 0 ? .5 : .06); const ty = land.at(x, z); if (ty === FOREST && th.kind !== 'wolf') s += 9; if (ty === WATER) s += th.kind === 'bear' ? 3 : -12; if (G.fires.some(f => dist(f.x, f.z, x, z) < 7)) s += 22; if (s > bs) { bs = s; best = [x, z]; } }
        if (best) go(best[0], best[1], 'flee');
      }
      walk(dt, 1); return;
    }
    if (M.goal?.why === 'flee') { M.goal = null; M.path = null; M.idle = .4; }
    // цели
    const down = room.walkers().find(p => p !== me && p.st === 'down' && dist(p.x, p.z, me.x, me.z) < 60);
    const sh = G.shards.filter(s => !s.done && !s.by && dist(s.x, s.z, me.x, me.z) < 15).sort((p, q) => dist(p.x, p.z, me.x, me.z) - dist(q.x, q.z, me.x, me.z))[0];
    const pot = G.pots.find(o => o.on && dist(o.x, o.z, me.x, me.z) < 15), want = me.carry >= 0 ? 'altar' : down ? 'help' : sh ? 'shard' : pot ? 'pot' : null;
    if (want && (M.goal?.why !== want || M.rp <= 0)) {
      M.rp = 1.6; const t = want === 'altar' ? a : want === 'help' ? down : want === 'shard' ? sh : pot, r = go(t.x, t.z + (want === 'altar' ? 2 : 0), want);
      if (want === 'altar' && !M.told) { M.told = 1; M.talk = 0; say('НЕСУ ОСКОЛОК ДОМОЙ!', 8); }
      if (want === 'shard') { if (!r.ok) say(pick(['ОСКОЛОК! МЕШАЮТ ГОРЫ!', 'НУЖЕН ПРОХОД СКВОЗЬ', 'СОТРИ ЭТИ ГОРЫ!']), 9); else say('ВИЖУ ОСКОЛОК!', 14); }
      if (want === 'pot') say('ЧЕРНИЛА НАШЛИСЬ!', 20);
    } else if (want === null) {
      M.told = 0;
      // свежая дорога — приказ
      if (M.goal?.why !== 'road' || M.rp <= 0) { M.rp = 1.2; const rd = G.roads.filter(q => q[2] > M.roadT && dist(q[0], q[1], me.x, me.z) < 24); if (rd.length) { const last = G.roads.filter(q => q[3] === rd[rd.length - 1][3]).pop(); if (last && dist(last[0], last[1], me.x, me.z) > 4) go(last[0], last[1], 'road'); else if (M.goal?.why === 'road') M.roadT = last ? last[2] : G.t; } }
      if (!M.goal || !M.path) { M.idle -= dt; me.mv = 0; if (M.idle <= 0) { M.idle = 2 + Math.random() * 3; const left = G.w.marks.filter(m => !seen.has(m.kind) && !land.inBlot(m.x, m.z, G.p + .08)).sort((p, q) => dist(p.x, p.z, me.x, me.z) - dist(q.x, q.z, me.x, me.z)); const t = left[Math.min(left.length - 1, Math.random() * 2 | 0)]; if (t) go(t.x, t.z + 5, 'mark'); else { seen.clear(); say(pick(['КУДА ИДТИ ДАЛЬШЕ?', 'НАРИСУЙ НАМ ДОРОГУ!', 'МЫ ЗАБЛУДИЛИСЬ СОВСЕМ']), 9); } } return; }
    }
    if (land.at(me.x, me.z) === WATER && !land.roadAt(me.x, me.z)) say(pick(['МОКРО! НУЖЕН МОСТ!', 'ТОНУ! РИСУЙ МОСТ!']), 14);
    if (walk(dt, 1)) {
      const w = M.goal?.why, n = near();
      if (w === 'mark' && n) { seen.add(n.kind); say(pick([`МЫ ${LANDMARKS[n.kind].where}!`, `Я ${LANDMARKS[n.kind].where}`, `${LANDMARKS[n.kind].name}! КУДА ДАЛЬШЕ?`]), 9); }
      if (w === 'road') { const last = G.roads[G.roads.length - 1]; M.roadT = last ? last[2] : G.t; say(pick(['ДОРОГА КОНЧИЛАСЬ! ДАЛЬШЕ?', 'ДОШЛИ! КУДА ТЕПЕРЬ?']), 9); }
      M.goal = null; M.path = null;
    }
  };
  function walk(dt, k) {
    if (!M.path) { me.mv = 0; return false; } const p = M.path[M.pi]; if (!p) { me.mv = 0; return true; }
    const d = dist(me.x, me.z, p[0], p[1]); if (d < 1.5) { M.pi++; return M.pi >= M.path.length; }
    const v = SPEED * k * (me.carry >= 0 ? .8 : .97), ox = me.x, oz = me.z; L().walk(me, (p[0] - me.x) / d * v, (p[1] - me.z) / d * v, dt); const m = dist(ox, oz, me.x, me.z); me.km += m; me.mv = 1; if (Math.abs(p[0] - me.x) > .5) me.dir = p[0] > me.x ? 1 : -1;
    if (m < dt * 1.2) { M.jam = (M.jam || 0) + dt; if (M.jam > .8) { M.jam = 0; if (M.goal) go(M.goal.x, M.goal.z, M.goal.why); if (!M.ok) M.pi++; } } else M.jam = 0; return false;
  }
  M.hear = () => { };
  return M;
}
const coarseCost = room => () => { const L = room.g.w.land, p = room.g.p + .02; return coarse(L, (t, rd, k) => L.fall[k] < p ? 0 : rd ? .72 : t === MOUNT ? 0 : t === WATER ? 3.4 : t === FOREST ? 1.25 : 1); };

export function cartoBrain(room, me) {
  const M = { kind: 'carto', q: [], wait: 3, know: null, sid: 1, asked: 0, hot: null }, S = () => room.g, L = () => room.g.w.land;
  /** Прогресс по осколкам: сначала дорога к ближайшему. */
  const plan = () => {
    const G = S(), a = G.w.altar, from = M.know || a, s = G.shards.filter(q => !q.done && !q.by).sort((p, q) => dist(p.x, p.z, from.x, from.z) - dist(q.x, q.z, from.x, from.z))[0]; if (!s) return;
    const land = L(), start = M.know && dist(M.know.x, M.know.z, a.x, a.z) > 24 && Math.random() < .7 ? M.know : a;
    const r = findPath(land, start.x, start.z, s.x, s.z, coarse(land, (t, rd, k) => land.fall[k] < G.p ? 0 : rd ? .4 : t === MOUNT ? 2.6 : t === WATER ? 1.7 : t === FOREST ? 1.2 : 1), 9000), P = r.path.filter((_, i) => i % 3 === 0 || i === r.path.length - 1).slice(1);
    if (P.length > 1) M.q.push({ tool: 'road', p: P, sid: ++M.sid });
  };
  M.hear = (p, t) => {
    const G = S(); let at = null; for (const m of G.w.marks) if (t.includes(LANDMARKS[m.kind].where.split(' ')[1].toUpperCase().slice(0, 4)) || t.includes(LANDMARKS[m.kind].name.toUpperCase().slice(0, 4))) at = { x: m.x, z: m.z };
    if (at) M.know = at; const guess = at || { x: p.x + (Math.random() - .5) * 9, z: p.z + (Math.random() - .5) * 9 }; const has = (...w) => w.some(q => t.includes(q)); const add = o => { M.q.unshift(o); M.wait = Math.min(M.wait, .7 + Math.random() * .7); };
    const kind = has('МЕДВ') ? 'bear' : has('ЦАПЛ') ? 'heron' : has('ВОЛК') ? 'wolf' : null;
    const wall = tool => { const b = G.beasts.filter(q => !kind || q.kind === kind).sort((m, n) => dist(m.x, m.z, p.x, p.z) - dist(n.x, n.z, p.x, p.z))[0]; const an = b ? Math.atan2(b.z - guess.z, b.x - guess.x) : Math.random() * 6.28, q = []; for (let i = -4; i <= 4; i++) { const u = an + i * .36, r = 7.5; q.push([guess.x + Math.cos(u) * r, guess.z + Math.sin(u) * r]); } add({ tool, p: q, sid: ++M.sid }); };
    if (kind === 'bear' || has('РЕК', 'РЕЧК')) wall('river'); else if (kind === 'heron' || has('ЛЕС')) add({ tool: 'forest', p: [[guess.x - 6, guess.z], [guess.x + 6, guess.z + 1]], sid: ++M.sid }); else if (kind === 'wolf' || has('КОСТ', 'ОГОН')) add({ tool: 'fire', p: [[guess.x, guess.z]] });
    else if (has('ГОР') && !has('СОТР', 'МЕША')) wall('mount'); else if (has('МОСТ', 'МОКР', 'ТОНУ')) { const a = G.w.altar, d = Math.atan2(a.z - guess.z, a.x - guess.x); add({ tool: 'road', p: [-14, -7, 0, 7, 14].map(k => [guess.x + Math.cos(d) * k, guess.z + Math.sin(d) * k]), sid: ++M.sid }); }
    else if (has('СОТР', 'МЕША', 'ПРОХ', 'УБЕР')) { const s = G.shards.filter(q => !q.done && !q.by).sort((m, n) => dist(m.x, m.z, p.x, p.z) - dist(n.x, n.z, p.x, p.z))[0]; if (s) add({ tool: 'road', p: [[p.x, p.z], [(p.x + s.x) / 2, (p.z + s.z) / 2], [s.x, s.z]], sid: ++M.sid }); }
    else if (has('КУДА', 'ДОРОГ', 'ДАЛЬШ', 'ЗАБЛУД', 'ТЕПЕРЬ')) { M.know = at || { x: p.x, z: p.z }; if (!M.q.length) plan(); }
  };
  M.step = dt => {
    const G = S(); M.wait -= dt; if (M.wait > 0) return;
    if (!M.q.length) { M.wait = 9; if (!G.shards.some(s => s.by) || Math.random() < .3) plan(); return; }
    const c = M.q[0], T = TOOLS[c.tool]; if (G.ink < (T.stamp ? T.cost : 9)) { M.wait = 1; return; }
    if (T.stamp) { room.draw(me.id, { tool: c.tool, p: c.p[0] }); M.q.shift(); M.wait = .8; return; }
    c.i = c.i || 0; const a = c.p[c.i], b = c.p[c.i + 1]; if (!b) { M.q.shift(); M.wait = 1.2 + Math.random(); return; }
    room.draw(me.id, { tool: c.tool, p: [a[0], a[1], b[0], b[1]], s: c.sid }); c.i++; M.wait = dist(a[0], a[1], b[0], b[1]) / 34;
  };
  return M;
}
