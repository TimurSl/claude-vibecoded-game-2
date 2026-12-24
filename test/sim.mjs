// Прогон партий ботами без браузера: npm test. Проверяет остров, правила охоты и то, что Картограф не получает лишнего.
import assert from 'node:assert/strict';
import { Room } from '../src/shared/room.js';
import { makeWorld } from '../src/shared/land.js';
import { W, H, CRYSTALS, CROWD, KINDS } from '../src/shared/const.js';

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

let hunter = 0, secs = 0; const N = 12;
for (let s = 1; s <= N; s++) {
  let end = null; const r = new Room('ТЕСТ', () => { }), all = r.all.bind(r); r.all = (m, n) => { if (m.k === 'end') end = m; all(m, n); };
  r.join('host', 'Хозяин'); for (let i = 0; i < 1 + s % 4; i++) r.addBot(); r.players.get('host').bot = true; r.begin(s * 17);
  for (let k = 0; !end && k < 20 * 900; k++) { r.step(.05); for (const e of r.g.ents.values()) assert.ok(e.x >= 0 && e.x <= W && e.z >= 0 && e.z <= H); assert.ok(r.g.ink <= 100.001); }
  assert.ok(end, 'партия обязана закончиться'); const free = end.who.filter(p => p.free).length; hunter += free ? 0 : 1; secs += end.time; console.log(`остров ${s * 17}, душ ${end.who.length}: ${free ? `сбежало ${free}` : 'победил Картограф'}, кристаллов ${end.n}/${CRYSTALS}, ${end.time} с, ударов ${end.stat.strikes}`);
}
console.log(`Картограф победил в ${hunter} из ${N}, в среднем ${Math.round(secs / N)} с`); assert.ok(hunter > 0 && hunter < N, 'у обеих сторон должен быть шанс');
