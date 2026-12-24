// Прогон партий ботами без браузера: npm test. Проверяет остров, правила охоты и то, что Картограф не получает лишнего.
import assert from 'node:assert/strict';
import { Room } from '../src/shared/room.js';
import { makeWorld, resting } from '../src/shared/land.js';
import { W, H, MOUNT, MOUNT_MAX, MOUNT_LIFE, TOOLS, CRYSTALS, CROWD, KINDS, clamp } from '../src/shared/const.js';

for (let s = 1; s <= 60; s++) {
  const a = makeWorld(s), b = makeWorld(s); assert.deepEqual(a.land.type, b.land.type, 'остров должен быть одинаков у всех'); assert.equal(a.crystals.length, CRYSTALS); assert.ok(a.flip[0] || a.flip[1], 'лист Картографа всегда перевёрнут');
  assert.equal(new Set(a.marks.map(m => m.sign)).size, a.marks.length, 'знаки не повторяются'); assert.ok(a.crystals.every(q => q.x > 0 && q.x < W && q.z > 0 && q.z < H && !a.land.solid(q.x, q.z)), 'до кристалла можно дойти');
}

// Человек-Картограф узнаёт только то, что должен: зверей без имён, звон и круги.
{
  const got = []; const r = new Room('ТЕСТ', (id, m) => { if (id === 'host') got.push(m); }); r.join('host', 'Хозяин'); for (let i = 0; i < 4; i++) r.addBot(); r.begin(5); const ids = r.walkers().map(p => p.id);
  assert.equal(r.g.ents.size, KINDS.length * CROWD); for (let k = 0; k < 20 * 400 && r.phase === 'play'; k++) r.step(.05);
  for (const m of got.filter(m => !['lobby', 'end'].includes(m.k))) { const t = JSON.stringify(m); for (const id of ids) assert.ok(!t.includes(`"${id}"`) || m.e === 'free', 'Картографу ушло имя души: ' + t.slice(0, 200)); assert.ok(!('cry' in m) && !('who' in m) && !('w' in m && m.k === 's') && !('c' in m && m.k === 's'), 'Картографу ушли кристаллы или души'); assert.ok(!['in', 'out', 'take', 'drop', 'place', 'ding'].includes(m.e), 'Картографу ушло тайное событие ' + m.e); }
  assert.ok(got.some(m => m.e === 'chime') && got.some(m => m.e === 'ring'), 'звон и круги должны доходить');
}

// Игрок стоит у кристалла, берёт его, относит на алтарь.
{
  const r = new Room('ТЕСТ', () => { }); r.join('a', 'А'); r.join('b', 'Б'); r.begin(9); const p = r.players.get('b'), put = (x, z) => { p.ent.x = x; p.ent.z = z; p.still = 0; }, wait = s => { for (let i = 0; i < s * 20; i++) r.step(.05); }, c = r.g.cry[2];
  put(c.x, c.z); wait(1); assert.equal(p.carry, -1); wait(1.5); assert.equal(p.carry, 2); put(r.g.w.altar.x, r.g.w.altar.z); wait(2.5); assert.equal(p.carry, -1); assert.ok(c.done);
  const e = p.ent; r.draw({ tool: 'strike', p: [e.x, e.z] }); wait(1); assert.equal(p.lives, 2); assert.equal(p.ent, null); wait(3); assert.ok(p.ent && p.ent !== e, 'душа переселилась');
  while (r.phase === 'play') { if (p.ent) { r.g.ink = 100; r.g.cd = r.g.lock = 0; r.draw({ tool: 'strike', p: [p.ent.x, p.ent.z] }); } wait(1); } assert.equal(p.st, 'dead');
}

// Горы: ни тапами, ни мазками не застроить остров, старое осыпается, под ним прежняя земля.
const rocks = L => L.type.reduce((n, t) => n + (t === MOUNT), 0), wall = MOUNT_MAX * 2 * TOOLS.mount.r * 1.25;
for (const len of [.1, 6, 40]) {
  const r = new Room('ТЕСТ', () => { }); r.join('a', 'А'); r.join('b', 'Б'); r.begin(9); const L = r.land(), was = L.type.slice(), n0 = rocks(L); let peak = 0;
  for (let i = 0; i < 20 * 40; i++) { r.g.ink = 100; const x = 10 + Math.random() * 190, z = 10 + Math.random() * 140; r.draw({ tool: 'mount', p: [x, z, x + len, z], s: i + 1, n: i + 1 }); r.step(.05); peak = Math.max(peak, rocks(L) - n0); assert.ok(r.g.hw <= MOUNT_MAX + .001); }
  assert.ok(peak > 100 && peak < wall, `мазок ${len}: гор на листе ${peak}`); for (let i = 0; i < 20 * (MOUNT_LIFE + 1); i++) r.step(.05); assert.deepEqual(L.type, was, 'после осыпания земля прежняя'); assert.equal(L.hills.size, 0);
}

// У Картографа мазок виден сразу, у комнаты и душ с задержкой: земля всё равно должна сойтись, в том числе у опоздавшего.
for (let seed = 1; seed <= 12; seed++) {
  const soul = makeWorld(seed).land, mine = makeWorld(seed).land, up = [], down = [], peaks = []; let refused = 0, drawn = 0, now = 0, id = 0, sid = 0, x = 120, z = 80;
  const r = new Room('ТЕСТ', (who, m) => { if (m.k === 'seg') { if (who === 'b') soul.play(m.s, 0); else down.push([now + 4, m.s]); } else if (who === 'a' && m.e === 'noink' && m.n) { refused++; down.push([now + 4, ['melt', [m.n]]]); } }); r.join('a', 'А'); r.join('b', 'Б'); r.begin(seed);
  for (; now < 20 * 42; now++) {
    r.g.ink = 100; if (now % 25 === 0) { sid++; x = 30 + Math.random() * 180; z = 20 + Math.random() * 120; } if (now < 20 * 40) { const tool = sid % 7 === 5 ? 'erase' : sid % 7 === 6 ? 'river' : 'mount', X = clamp(x + (Math.random() - .5) * 9, 20, 220), Z = clamp(z + (Math.random() - .5) * 9, 15, 145), q = [x, z, X, Z].map(v => Math.round(v * 10) / 10), rest = tool === 'mount' && resting(peaks, now / 20, q), n = tool === 'mount' && !rest ? ++id : 0; if (!rest) { if (mine.seg(tool, ...q, 0, n, sid) && n) { drawn++; peaks.push({ t: now / 20, q }); } up.push([now + 4, { tool, p: q, s: sid, n }]); } x = X; z = Z; }
    while (up[0]?.[0] <= now) r.draw(up.shift()[1]); while (down[0]?.[0] <= now) mine.play(down.shift()[1], 0); r.step(.05);
  }
  assert.ok(drawn > 60 && !refused, `мазков ${drawn}, отказов ${refused}`); const late = makeWorld(seed).land; for (const s of r.beginMsg(r.players.get('b')).segs) late.play(s); assert.deepEqual(soul.type, r.land().type, 'земля у душ'); assert.deepEqual(mine.type, r.land().type, 'земля у Картографа'); assert.deepEqual(late.type, r.land().type, 'земля у опоздавшего');
}

// Портал открыт, у Картографа море чернил: замуровать алтарь всё равно нельзя.
const reach = (L, a) => { const ok = (x, z) => ![[-.9, -.9], [.9, -.9], [-.9, .9], [.9, .9]].some(([u, v]) => L.solid(x + u, z + v)), seen = new Uint8Array(W * H), q = [[a.x | 0, a.z | 0]]; while (q.length) { const [i, j] = q.pop(); if (Math.hypot(i - a.x, j - a.z) > 45) return true; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (j + v) * W + i + u; if (!seen[k] && ok(i + u + .5, j + v + .5)) { seen[k] = 1; q.push([i + u, j + v]); } } } return false; };
for (let seed = 1; seed <= 25; seed++) for (const R of [6, 12, 20, 23, 28, 32]) {
  const r = new Room('ТЕСТ', () => { }); r.join('a', 'А'); r.join('b', 'Б'); r.begin(seed); const a = r.g.w.altar; let n = 0, u0 = Math.random() * 6.283; const ring = () => { for (let k = 0; k < 60; k++) { r.g.ink = 100; const u = u0 + k / 60 * 6.283, v = u + .11; r.draw({ tool: 'mount', p: [a.x + Math.cos(u) * R, a.z + Math.sin(u) * R, a.x + Math.cos(v) * R, a.z + Math.sin(v) * R], s: 1, n: ++n }); } };
  ring(); r.portal(); assert.ok(reach(r.land(), a), `остров ${seed}: кольцо ${R} до портала`); for (let t = 0; t < 4; t++) { ring(); u0 += 1.7; assert.ok(reach(r.land(), a), `остров ${seed}: кольцо ${R} после портала`); }
}
// Кристалл обводят кольцами без передышки, чернил вдоволь: проход к нему всё равно открывается надолго.
let shut = 0, all = 0, worst = 0; for (let seed = 1; seed <= 6; seed++) {
  const r = new Room('ТЕСТ', () => { }); r.join('a', 'А'); r.join('b', 'Б'); r.begin(seed); const c = r.g.cry.find(q => reach(r.land(), q)); if (!c) continue; let n = 0, run = 0;
  for (let i = 0; i < 20 * 300 && r.phase === 'play' && r.g.p < .12; i++) { if (i % 10 === 0) { const R = [2, 3.5, 5, 7, 9][Math.random() * 5 | 0]; for (let k = 0; k < 24; k++) { r.g.ink = 100; const u = k / 24 * 6.283, v = u + .27; r.draw({ tool: 'mount', p: [c.x + Math.cos(u) * R, c.z + Math.sin(u) * R, c.x + Math.cos(v) * R, c.z + Math.sin(v) * R], s: i, n: ++n }); } } r.step(.05); all++; if (reach(r.land(), c)) run = 0; else { shut++; worst = Math.max(worst, ++run / 20); } }
}
console.log(`кристалл под осадой закрыт ${Math.round(shut / all * 100)}% времени, подряд не дольше ${worst.toFixed(0)} с`); assert.ok(shut > 0 && shut / all < .65 && worst < 45, 'кристалл нельзя замуровать навсегда');
console.log('горы: предел, осыпание, одинаковая земля и открытый алтарь — в порядке');

let hunter = 0, secs = 0; const N = 12;
for (let s = 1; s <= N; s++) {
  let end = null; const r = new Room('ТЕСТ', () => { }), all = r.all.bind(r); r.all = (m, n) => { if (m.k === 'end') end = m; all(m, n); };
  r.join('host', 'Хозяин'); for (let i = 0; i < 1 + s % 4; i++) r.addBot(); r.players.get('host').bot = true; r.begin(s * 17);
  for (let k = 0; !end && k < 20 * 900; k++) { r.step(.05); for (const e of r.g.ents.values()) assert.ok(e.x >= 0 && e.x <= W && e.z >= 0 && e.z <= H); assert.ok(r.g.ink <= 100.001); }
  assert.ok(end, 'партия обязана закончиться'); const free = end.who.filter(p => p.free).length; hunter += free ? 0 : 1; secs += end.time; console.log(`остров ${s * 17}, душ ${end.who.length}: ${free ? `сбежало ${free}` : 'победил Картограф'}, кристаллов ${end.n}/${CRYSTALS}, ${end.time} с, ударов ${end.stat.strikes}`);
}
console.log(`Картограф победил в ${hunter} из ${N}, в среднем ${Math.round(secs / N)} с`); assert.ok(hunter > 0 && hunter < N, 'у обеих сторон должен быть шанс');
