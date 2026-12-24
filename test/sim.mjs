// Прогон партий ботами без браузера: npm test. Проверяет, что остров проходим, а правила не ломаются.
import assert from 'node:assert/strict';
import { Room } from '../src/shared/room.js';
import { makeWorld } from '../src/shared/land.js';
import { W, H, FEARS } from '../src/shared/const.js';

for (let s = 1; s <= 60; s++) { const a = makeWorld(s, 1 + s % 5), b = makeWorld(s, 1 + s % 5); assert.deepEqual(a.land.type, b.land.type, 'остров должен быть одинаков у всех'); assert.equal(a.shards.length, 3); assert.ok(a.flip[0] || a.flip[1], 'лист картографа всегда перевёрнут'); assert.equal(new Set([...a.marks.map(m => m.sign), ...Object.values(a.bsign)]).size, a.marks.length + 3, 'знаки не повторяются'); assert.ok(Object.values(a.fear).every(f => FEARS.includes(f)) && new Set(Object.values(a.fear)).size === 3); assert.ok(a.marks.length >= 5); assert.ok(a.shards.every(q => q.x > 0 && q.x < W && q.z > 0 && q.z < H)); }

let wins = 0, secs = 0; const N = 12;
for (let s = 1; s <= N; s++) {
  let end = null; const r = new Room('ТЕСТ', () => { }), all = r.all.bind(r); r.all = (m, n) => { if (m.k === 'end') end = m; all(m, n); };
  r.join('host', 'Хозяин', 'fox'); r.addBot(); r.addBot(); r.addBot(); r.msg('host', { k: 'seat', id: 'bot1' }); r.players.get('host').bot = true; r.level = 1 + s % 3; r.begin(s * 17);
  for (let k = 0; !end && k < 20 * 600; k++) { r.step(.05); for (const p of r.players.values()) assert.ok(isFinite(p.x) && p.x >= 0 && p.x <= W && p.z >= 0 && p.z <= H); assert.ok(r.g.ink <= 100.001); }
  assert.ok(end, 'партия обязана закончиться'); wins += end.win; secs += end.time; console.log(`остров ${s * 17}: ${end.win ? 'победа' : 'поражение'}, ${end.n}/3, ${end.time} с, воронов ${end.stat.notes}, зверей обмануто ${end.stat.foiled}`);
}
console.log(`побед ${wins} из ${N}, в среднем ${Math.round(secs / N)} с`); assert.ok(wins >= N * .7, 'с картографом бот-команда должна обычно побеждать');
