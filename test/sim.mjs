// Прогон партий ботами без браузера: npm test. Проверяет остров, правила охоты и то, что Картограф не получает лишнего.
import assert from 'node:assert/strict';
import { Room } from '../src/shared/room.js';
import { makeWorld, resting } from '../src/shared/land.js';
import { W, H, MOUNT, MOUNT_MAX, MOUNT_LIFE, TOOLS, CRYSTALS, CROWD, KINDS, RITES, LAWS, HUNTERS, SPARE, DOWN_T, FLY, BALL, DIG, INK, clamp } from '../src/shared/const.js';

for (let s = 1; s <= 60; s++) {
  const a = makeWorld(s), b = makeWorld(s); assert.deepEqual(a.land.type, b.land.type, 'остров должен быть одинаков у всех'); assert.equal(a.crystals.length, CRYSTALS); assert.ok(a.flip[0] || a.flip[1], 'лист Картографа всегда перевёрнут');
  assert.equal(new Set(a.marks.map(m => m.sign)).size, a.marks.length, 'знаки не повторяются'); assert.ok(a.crystals.every(q => q.x > 0 && q.x < W && q.z > 0 && q.z < H && !a.land.solid(q.x, q.z)), 'до кристалла можно дойти');
}

// Человек-Картограф узнаёт только то, что должен: зверей без имён, звон и круги. Проверяем на всех ритуалах и законах.
for (const [i, rite] of RITES.entries()) {
  const got = []; const r = new Room('ТЕСТ', (id, m) => { if (id === 'host') got.push(m); }); r.join('host', 'Хозяин'); for (let k = 0; k < 4; k++) r.addBot(); r.begin(5 + i, { rite, law: LAWS[i], hunts: 'scribe', spy: 'bot1' }); const ids = r.walkers().map(p => p.id);
  assert.equal(r.g.ents.size, KINDS.length * CROWD); for (let k = 0; k < 20 * 400 && r.phase === 'play'; k++) r.step(.05);
  for (const m of got.filter(m => !['lobby', 'end'].includes(m.k))) {
    const t = JSON.stringify(m); for (const id of ids) assert.ok(!t.includes(`"${id}"`) || m.e === 'free', 'Картографу ушло имя души: ' + t.slice(0, 200)); for (const f of ['cry', 'who', 'w', 'o', 'c', 'spy', 'u', 'g']) assert.ok(!(f in m) || m.k !== 's' && m.k !== 'begin', 'Картографу ушло поле ' + f);
    assert.ok(!['in', 'out', 'take', 'drop', 'place', 'ding', 'wake', 'bell', 'herd', 'tongue', 'fake', 'gone', 'wink'].includes(m.e), 'Картографу ушло тайное событие ' + m.e);
  }
  assert.ok(got.some(m => m.e === 'ring') || got.some(m => m.e === 'chime') || rite === 'herd', rite + ': звон должен доходить'); assert.ok(got.some(m => m.e === 'eye'), 'предатель подмигивает');
}

const table = (want, n = 1) => { const log = [], r = new Room('ТЕСТ', (id, m) => { if (m.k === 'ev') log.push([id, m]); }); r.join('a', 'А'); for (let i = 0; i < n; i++) r.join('b' + i, 'Б' + i); r.begin(9, { law: 'rain', spy: false, ...want }); const p = r.players.get('b0'); return { r, p, g: r.g, log, put: (x, z, q = p) => { q.ent.x = x; q.ent.z = z; q.still = 0; }, wait: s => { for (let i = 0; i < s * 20; i++) r.step(.05); }, become: k => { const e = [...r.g.ents.values()].find(q => q.kind === k && !q.soul && !q.st); p.ent.soul = null; r.embody(p, e); p.acd = 0; return e; } }; };

// Кристалл: постоять, взять, отнести. Запас жизней общий, потом душа становится вороном.
{
  const { r, p, g, put, wait } = table({ rite: 'crystals' }), c = g.rite.spots[2]; put(c.x, c.z); wait(1); assert.equal(p.carry, -1); wait(2.2); assert.equal(p.carry, 2); put(g.w.altar.x, g.w.altar.z); wait(3.2); assert.equal(p.carry, -1); assert.ok(c.done);
  assert.equal(g.spare, SPARE[1]); const e = p.ent; r.draw({ tool: 'strike', p: [e.x, e.z] }); wait(1); assert.equal(g.spare, SPARE[1] - 1); assert.equal(p.ent, null); wait(3); assert.ok(p.ent && p.ent !== e, 'душа переселилась');
  while (r.phase === 'play') { if (p.ent) { g.ink = 100; g.cd = g.lock = 0; r.draw({ tool: 'strike', p: [p.ent.x, p.ent.z] }); } wait(1); } assert.equal(p.st, 'dead'); assert.ok(p.rv, 'ворон');
}
// Колокольчики: в одиночку успевает добежать, вдвоём звонят вместе.
{ const { g, put, wait } = table({ rite: 'bells' }), [a, b] = g.rite.pair; put(a.x, a.z); wait(2); assert.ok(a.t > 5); assert.equal(g.rite.done, 0); put(b.x, b.z); wait(2); assert.equal(g.rite.done, 1); }
// Камень: шевельнулся — начинай заново, хватает всех минус один.
{ const { r, p, g, put, wait } = table({ rite: 'circle' }, 3); assert.equal(g.rite.seats(), 2); const s = g.rite.hot, q = r.players.get('b1'); for (const w of r.walkers()) if (w !== p) put(s.x > 120 ? 40 : 200, s.z, w); put(s.x, s.z); wait(8); assert.equal(g.rite.done, 0, 'одного мало'); put(s.x + 3, s.z, q); put(s.x, s.z); wait(7); assert.equal(g.rite.done, 1); void p; }
// Стадо: звери идут за шагом и приходят к алтарю.
{ const { p, g, put, wait } = table({ rite: 'herd' }), a = g.w.altar; put(a.x + 6, a.z + 4); for (const e of [...g.ents.values()].filter(q => !q.soul).slice(0, 3)) { e.x = p.ent.x + 1; e.z = p.ent.z; e.pn = 0; e.led = 0; } p.ent.mv = 1; wait(1); assert.ok(g.rite.n >= 2, 'звери дошли'); }
// Способности.
{
  const t = table({ rite: 'crystals' }), { r, p, g, wait, become, put } = t, act = (x, z) => r.msg('b0', { k: 'act', x, z }), hit = () => { g.ink = 100; g.cd = g.lock = 0; r.draw({ tool: 'strike', p: [p.ent.x, p.ent.z] }); }; let e = become('hedgehog'); hit(); wait(.4); act(1, 0); assert.equal(e.st, BALL); wait(.6); assert.equal(p.ent, e, 'клубок держит удар'); assert.ok(t.log.some(([, m]) => m.e === 'stab' && m.h === 1)); wait(5);
  e = become('badger'); hit(); wait(.4); act(1, 0); assert.equal(e.st, DIG); wait(.6); assert.equal(p.ent, e, 'под землёй не достать'); wait(5); e = become('heron'); act(1, 0); assert.equal(e.st, FLY); wait(4.5); assert.equal(e.st, 0);
  e = become('hare'); const x0 = e.x, z0 = e.z; act(g.w.core.x - e.x, g.w.core.z - e.z); assert.ok(Math.hypot(e.x - x0, e.z - z0) >= 5, 'прыжок'); e = become('fox'); const n = g.ents.size; act(1, 0); assert.equal(g.ents.size, n + 1); wait(9); assert.ok(![...g.ents.values()].some(q => q.fake), 'двойник растаял');
  e = become('bear'); r.land().seg('mount', e.x + 8, e.z - 6, e.x + 8, e.z + 6); act(1, 0); assert.ok(!r.land().solid(e.x + 6, e.z), 'медведь проломил гору'); r.drop(p); e = become('toad'); const c = g.rite.spots.find(q => !q.done && !q.by && !q.off && !(q.lock > 0)); put(c.x + 7, c.z); act(1, 0); assert.equal(p.carry, c.i, 'язык достаёт издалека');
  e = become('wolf'); { const q = [...g.ents.values()].find(o => !o.soul && !o.st); q.x = e.x + 6; q.z = e.z; } act(1, 0); wait(.4); assert.ok([...g.ents.values()].some(q => q.pn > 0), 'вой разгоняет');
}
// Картографы: чужим инструментом не воспользоваться, перо идёт за помеченным, капкан держит, на свет сходятся, кулак разворачивает.
{ const { r, p, g, wait } = table({ rite: 'crystals', hunts: 'scribe' }); r.draw({ tool: 'trap', p: [50, 50] }); r.draw({ tool: 'lure', p: [50, 50] }); assert.ok(!g.traps.length && !g.lure); const e = p.ent; g.inked = [e]; e.ink = true; e.wash = 0; g.ink = 100; r.draw({ tool: 'strike', p: [e.x + 4, e.z] }); e.x += 3; e.z += 3; wait(.7); assert.equal(p.ent, null, 'перо догнало помеченного'); }
{ const { r, p, g, wait } = table({ rite: 'crystals', hunts: 'tracker' }), e = p.ent; r.draw({ tool: 'erase', p: [50, 50, 60, 50] }); assert.equal(g.segs.length, 0); r.draw({ tool: 'trap', p: [e.x, e.z] }); const t = g.traps[0]; assert.ok(t); for (const q of g.ents.values()) if (q !== e && Math.hypot(q.x - t.x, q.z - t.z) < 6) { q.x += q.x > 120 ? -30 : 30; } wait(1.2); assert.ok(e.held > 3, 'попался'); const x = e.x; r.msg('b0', { k: 'pos', x: x + 2, z: e.z, d: 1, m: 1 }); assert.equal(e.x, x, 'не вырваться'); wait(5); const x2 = e.x; r.msg('b0', { k: 'pos', x: x2 + 2, z: e.z, d: 1, m: 1 }); assert.equal(e.x, x2 + 2); for (let i = 0; i < 5; i++) { g.own = 0; g.ink = 100; r.draw({ tool: 'trap', p: [20 + i * 9, 20] }); } assert.equal(g.traps.length, 3); }
{ const { r, g, wait } = table({ rite: 'crystals', hunts: 'lamp' }), a = g.w.altar, near = d => [...g.ents.values()].filter(e => !e.soul && Math.hypot(e.x - a.x, e.z - a.z) < d).length; let k = 0; for (const e of g.ents.values()) if (!e.soul && k++ < 14) { e.x = a.x + Math.cos(k) * 22; e.z = a.z + Math.sin(k) * 18; e.pn = e.fz = 0; if (r.land().solid(e.x, e.z)) { e.x = a.x + 12; e.z = a.z + 3; } } const was = near(12); r.draw({ tool: 'lure', p: [a.x, a.z] }); wait(6); assert.ok(near(12) >= was + 6, 'звери сошлись на свет: ' + was + ' → ' + near(12)); g.ink = 100; r.draw({ tool: 'stomp', p: [a.x, a.z] }); wait(.9); const F = [...g.ents.values()].filter(e => !e.soul && e.fz > 0 && Math.abs(e.x - a.x) > 1); assert.ok(F.length > 4 && F.every(e => e.dir === (a.x < e.x ? -1 : 1)), 'все обернулись к кулаку'); }
// Переселение: старое тело живо и застыло, метка остаётся на нём.
{ const { r, p, g, wait } = table({ rite: 'crystals' }), e = p.ent, q = [...g.ents.values()].find(o => o !== e); q.x = e.x + 3; q.z = e.z; r.draw({ tool: 'mark', p: [e.x - .5, e.z] }); assert.ok(e.ink || q.ink); p.jcd = 0; r.msg('b0', { k: 'jump' }); assert.equal(p.ent, e, 'прыжок не мгновенный'); wait(.8); assert.notEqual(p.ent, e); assert.ok(g.ents.has(e.id) && !e.soul && e.fz > 2); wait(1); assert.equal(e.mv, 0, 'застыл'); assert.ok(p.jcd > 40); }
// Чернильную метку смывает река.
{ const { r, p, g, wait, put } = table({ rite: 'crystals' }), L = r.land(); let sx = 30, sz = 30; while (L.solid(sx, sz) || L.keep[L.idx(sx, sz)] || L.keep[L.idx(sx + 3, sz)] || L.keep[L.idx(sx - 3, sz)]) { sx += 3; if (sx > 200) { sx = 30; sz += 5; } } put(sx, sz); r.draw({ tool: 'mark', p: [p.ent.x, p.ent.z] }); const e = g.inked[0]; assert.ok(e.ink); assert.ok(r.crowd().some(a => a[6] & INK)); r.land().seg('river', p.ent.x, p.ent.z, p.ent.x + 1, p.ent.z); if (e === p.ent) { wait(1.5); assert.ok(!e.ink, 'река смыла'); } }
// Спуск: один за партию, рукой в это время не помашешь, укус забирает душу.
{ const { r, p, g, wait } = table({ rite: 'crystals' }); r.draw({ tool: 'down', p: [p.ent.x + 5, p.ent.z] }); const d = g.down; assert.ok(d && d.e !== p.ent && d.e.soul === 'a'); assert.equal(r.snap(), undefined); r.draw({ tool: 'strike', p: [50, 50] }); assert.equal(g.aims.length, 0); d.e.x = p.ent.x + 2; d.e.z = p.ent.z; for (const q of g.ents.values()) if (q !== d.e && q !== p.ent && Math.hypot(q.x - d.e.x, q.z - d.e.z) < 9) q.x += q.x > 120 ? -30 : 30; const s = g.spare; r.msg('a', { k: 'act' }); assert.equal(g.spare, s - 1); assert.equal(g.down, null); r.draw({ tool: 'down', p: [50, 50] }); assert.equal(g.down, null, 'второй раз нельзя'); const u = table({ rite: 'crystals' }); u.r.draw({ tool: 'down', p: [90, 80] }); u.wait(DOWN_T + 1); assert.equal(u.g.down, null, 'время вышло'); void wait; }
// Предатель: побег не для него, а когда остальных нет, партия кончена.
{ const { r, g, wait } = table({ rite: 'crystals', spy: 'b1' }, 3), spy = r.players.get('b1'); r.portal(); spy.ent.x = g.w.altar.x; spy.ent.z = g.w.altar.z; wait(1); assert.equal(spy.st, 'ok', 'портал его не пускает'); g.spare = 0; for (const id of ['b0', 'b2']) { const q = r.players.get(id); if (q.ent) { const e = q.ent; g.ents.delete(e.id); r.kill(q, e, e); } } r.check(); assert.equal(r.phase, 'end'); assert.ok(r.score.get('b1') >= 4 && r.score.get('a') >= 4); }
// Закон переворота доходит только до Картографа, одинаковые звери — это правда два вида.
{ const t = table({ rite: 'crystals', law: 'turn' }); t.wait(56); assert.deepEqual([...new Set(t.log.filter(([, m]) => m.e === 'flip').map(([id]) => id))], ['a']); const k = table({ rite: 'crystals', law: 'kin' }); assert.equal(new Set([...k.g.ents.values()].map(e => e.kind)).size, 2); }
// Турнир: каждый по разу Картограф, закон выбирает отставший, потом счёт обнуляется.
{
  const r = new Room('ТЕСТ', () => { }); for (const id of ['a', 'b', 'c']) r.join(id, id); const hands = []; for (let i = 0; i < 3; i++) { r.msg('a', { k: 'start' }); hands.push(r.carto); assert.ok(LAWS.includes(r.g.law)); r.finish(i % 2 ? 'all' : 'free'); assert.deepEqual([r.tour.k, r.tour.n], [i + 1, 3]); if (i < 2) { const w = r.pick; r.msg(['a', 'b', 'c'].find(q => q !== w.id), { k: 'law', v: w.o[0] }); assert.equal(r.law, null, 'чужой закон не выбирает'); r.msg(w.id, { k: 'law', v: w.o[0] }); assert.equal(r.law, w.o[0]); r.msg('a', { k: 'again' }); const L = r.law; if (!HUNTERS[r.hunts].no.includes(L)) { r.msg('a', { k: 'start' }); assert.equal(r.g.law, L); r.phase = 'lobby'; r.law = L; } } }
  assert.equal(new Set(hands).size, 3, 'каждый побывал Картографом'); assert.ok(r.score.size); r.msg('a', { k: 'again' }); assert.equal(r.score.size, 0);
}

// Горы: ни тапами, ни мазками не застроить остров, старое осыпается, под ним прежняя земля.
const rocks = L => L.type.reduce((n, t) => n + (t === MOUNT), 0), wall = MOUNT_MAX * 2 * TOOLS.mount.r * 1.25;
for (const len of [.1, 6, 40]) {
  const r = new Room('ТЕСТ', () => { }); r.join('a', 'А'); r.join('b', 'Б'); r.begin(9); const L = r.land(), was = L.type.slice(), n0 = rocks(L); let peak = 0;
  for (let i = 0; i < 20 * 40; i++) { r.g.ink = 100; const x = 10 + Math.random() * 190, z = 10 + Math.random() * 140; r.draw({ tool: 'mount', p: [x, z, x + len, z], s: i + 1, n: i + 1 }); r.step(.05); peak = Math.max(peak, rocks(L) - n0); assert.ok(r.g.hw <= MOUNT_MAX + .001); }
  assert.ok(peak > 100 && peak < wall, `мазок ${len}: гор на листе ${peak}`); for (let i = 0; i < 20 * (MOUNT_LIFE + 1); i++) r.step(.05); assert.deepEqual(L.type, was, 'после осыпания земля прежняя'); assert.equal(L.hills.size, 0);
}

// У Картографа мазок виден сразу, у комнаты и душ с задержкой: земля всё равно должна сойтись, в том числе у опоздавшего.
let clean = 0; for (let seed = 1; seed <= 12; seed++) {
  const soul = makeWorld(seed).land, mine = makeWorld(seed).land, up = [], down = [], peaks = []; let refused = 0, drawn = 0, now = 0, id = 0, sid = 0, x = 120, z = 80;
  const r = new Room('ТЕСТ', (who, m) => { if (m.k === 'seg') { if (who === 'b') soul.play(m.s, 0); else down.push([now + 4, m.s]); } else if (who === 'a' && m.e === 'noink' && m.n) { refused++; down.push([now + 4, ['melt', [m.n]]]); } }); r.join('a', 'А'); r.join('b', 'Б'); r.begin(seed);
  for (; now < 20 * 42; now++) {
    r.g.ink = 100; if (now % 25 === 0) { sid++; x = 30 + Math.random() * 180; z = 20 + Math.random() * 120; } if (now < 20 * 40) { const tool = sid % 7 === 5 ? 'erase' : sid % 7 === 6 ? 'river' : 'mount', X = clamp(x + (Math.random() - .5) * 9, 20, 220), Z = clamp(z + (Math.random() - .5) * 9, 15, 145), q = [x, z, X, Z].map(v => Math.round(v * 10) / 10), rest = tool === 'mount' && resting(peaks, now / 20, q), n = tool === 'mount' && !rest ? ++id : 0; if (!rest) { if (mine.seg(tool, ...q, 0, n, sid) && n) { drawn++; peaks.push({ t: now / 20, q }); } up.push([now + 4, { tool, p: q, s: sid, n }]); } x = X; z = Z; }
    while (up[0]?.[0] <= now) r.draw(up.shift()[1]); while (down[0]?.[0] <= now) mine.play(down.shift()[1], 0); r.step(.05);
  }
  assert.ok(drawn > 60 && refused < 3, `мазков ${drawn}, отказов ${refused}`); if (refused) continue; clean++; const late = makeWorld(seed).land; for (const s of r.beginMsg(r.players.get('b')).segs) late.play(s, 0); assert.deepEqual(soul.type, r.land().type, 'земля у душ'); assert.deepEqual(mine.type, r.land().type, 'земля у Картографа'); assert.deepEqual(late.type, r.land().type, 'земля у опоздавшего');
}
assert.ok(clean > 8, 'отказы должны быть редкостью');

// Портал открыт, у Картографа море чернил: замуровать алтарь всё равно нельзя.
const reach = (L, a) => { const ok = (x, z) => ![[-.9, -.9], [.9, -.9], [-.9, .9], [.9, .9]].some(([u, v]) => L.solid(x + u, z + v)), seen = new Uint8Array(W * H), q = [[a.x | 0, a.z | 0]]; while (q.length) { const [i, j] = q.pop(); if (Math.hypot(i - a.x, j - a.z) > 45) return true; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (j + v) * W + i + u; if (!seen[k] && ok(i + u + .5, j + v + .5)) { seen[k] = 1; q.push([i + u, j + v]); } } } return false; };
for (let seed = 1; seed <= 25; seed++) for (const R of [6, 12, 20, 23, 28, 32]) {
  const r = new Room('ТЕСТ', () => { }); r.join('a', 'А'); r.join('b', 'Б'); r.begin(seed); const a = r.g.w.altar; let n = 0, u0 = Math.random() * 6.283; const ring = () => { for (let k = 0; k < 60; k++) { r.g.ink = 100; const u = u0 + k / 60 * 6.283, v = u + .11; r.draw({ tool: 'mount', p: [a.x + Math.cos(u) * R, a.z + Math.sin(u) * R, a.x + Math.cos(v) * R, a.z + Math.sin(v) * R], s: 1, n: ++n }); } };
  ring(); r.portal(); assert.ok(reach(r.land(), a), `остров ${seed}: кольцо ${R} до портала`); for (let t = 0; t < 4; t++) { ring(); u0 += 1.7; assert.ok(reach(r.land(), a), `остров ${seed}: кольцо ${R} после портала`); }
}
// Кристалл обводят кольцами без передышки, чернил вдоволь: проход к нему всё равно открывается надолго.
let shut = 0, all = 0, worst = 0; for (let seed = 1; seed <= 6; seed++) {
  const r = new Room('ТЕСТ', () => { }); r.join('a', 'А'); r.join('b', 'Б'); r.begin(seed, { rite: 'crystals' }); const c = r.g.rite.spots.find(q => reach(r.land(), q)); if (!c) continue; let n = 0, run = 0;
  for (let i = 0; i < 20 * 300 && r.phase === 'play' && r.g.p < .12; i++) { if (i % 10 === 0) { const R = [2, 3.5, 5, 7, 9][Math.random() * 5 | 0]; for (let k = 0; k < 24; k++) { r.g.ink = 100; const u = k / 24 * 6.283, v = u + .27; r.draw({ tool: 'mount', p: [c.x + Math.cos(u) * R, c.z + Math.sin(u) * R, c.x + Math.cos(v) * R, c.z + Math.sin(v) * R], s: i, n: ++n }); } } r.step(.05); all++; if (reach(r.land(), c)) run = 0; else { shut++; worst = Math.max(worst, ++run / 20); } }
}
console.log(`кристалл под осадой закрыт ${Math.round(shut / all * 100)}% времени, подряд не дольше ${worst.toFixed(0)} с`); assert.ok(shut > 0 && shut / all < .65 && worst < 45, 'кристалл нельзя замуровать навсегда');
console.log('горы: предел, осыпание, одинаковая земля и открытый алтарь — в порядке');

let hunter = 0, secs = 0; const N = 32;
for (let s = 0; s < N; s++) {
  let end = null; const r = new Room('ТЕСТ', () => { }), all = r.all.bind(r); r.all = (m, n) => { if (m.k === 'end') end = m; all(m, n); };
  r.join('host', 'Хозяин'); for (let i = 0; i < 1 + (s >> 2) % 4; i++) r.addBot(); r.players.get('host').bot = true; const law = LAWS[s % 5], hunts = Object.keys(HUNTERS).filter(h => !HUNTERS[h].no.includes(law))[s % 2] || 'scribe'; r.begin(s * 17 + 1, { rite: RITES[s % 4], law, hunts });
  for (let k = 0; !end && k < 20 * 900; k++) { r.step(.05); for (const e of r.g.ents.values()) assert.ok(e.x >= 0 && e.x <= W && e.z >= 0 && e.z <= H); assert.ok(r.g.ink <= 100.001); }
  assert.ok(end, 'партия обязана закончиться'); const free = end.who.filter(p => p.free).length; hunter += free ? 0 : 1; secs += end.time; console.log(`${end.rite.padEnd(8)} ${end.law.padEnd(5)} ${end.carto.hunts.padEnd(7)} душ ${end.who.length}${end.who.some(p => p.spy) ? ' и предатель' : ''}: ${free ? `сбежало ${free}` : 'победил Картограф'}, ${end.n}/${end.need}, ${end.time} с`);
}
console.log(`Картограф победил в ${hunter} из ${N}, в среднем ${Math.round(secs / N)} с`); assert.ok(hunter > 3 && hunter < N - 3, 'у обеих сторон должен быть шанс');
