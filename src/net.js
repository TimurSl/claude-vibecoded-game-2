// Три способа играть одним и тем же кодом комнаты:
//  • server — есть наш Node-сервер (npm start);
//  • p2p    — статический хостинг (GitHub Pages): комнату держит вкладка хозяина, связь через WebRTC;
//  • local  — в одиночку с ботами, без сети.
import { Room } from './shared/room.js';

const ABC = 'АБВГДЕЖЗИКЛМНПРСТУФХЭЮЯ', LAT = 'abvgdejziklmnprstufhqwy';
const peerId = c => 'kartograf-v1-' + [...c].map(q => LAT[ABC.indexOf(q)] || 'x').join('');
const q = new URLSearchParams(location.search);
let served = null;
export async function hasServer() { if (served === null) { if (q.has('p2p')) served = false; else try { const r = await fetch('api/ping', { cache: 'no-store' }); served = r.ok && (await r.json()).game === 'kartograf'; } catch { served = false; } } return served; }

/** Таймер в воркере: вкладка хозяина не засыпает, когда он переключился на чат. */
function ticker(fn) {
  let w, t = performance.now(), iv; const go = () => { const n = performance.now(); fn(Math.min(1, (n - t) / 1000)); t = n; };
  try { w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),40)'], { type: 'text/javascript' }))); w.onmessage = go; } catch { iv = setInterval(go, 40); }
  return () => { w?.terminate(); clearInterval(iv); };
}
function hostRoom(code, onmsg) { const out = new Map(); const room = new Room(code, (id, m) => id === 'me' ? queueMicrotask(() => onmsg(m)) : out.get(id)?.(m)); return { room, out, stop: ticker(dt => room.step(dt)) }; }

export function local({ name, hero, role, onmsg }) {
  const h = hostRoom('', onmsg); onmsg({ k: 'hi', id: 'me', code: '' }); h.room.join('me', name, hero);
  if (role === 'carto') { h.room.addBot(); h.room.addBot(); h.room.addBot(); } else { const b = h.room.addBot(); h.room.addBot(); h.room.msg('me', { k: 'seat', id: b }); }
  h.room.msg('me', { k: 'start' });
  return { kind: 'local', code: '', id: 'me', send: m => h.room.msg('me', m), close: h.stop };
}
/** Живой фон меню: партия, которую играют боты. */
export function attract(onmsg) {
  const h = hostRoom('', onmsg); h.room.join('me', 'зритель', 'fox'); const b = h.room.addBot(); h.room.addBot(); h.room.addBot(); h.room.addBot(); h.room.msg('me', { k: 'seat', id: b }); const me = h.room.players.get('me'); me.bot = false;
  h.room.begin([17, 34, 119, 153, 204][Math.random() * 5 | 0]); me.st = 'down'; me.downT = 1e9; me.x = me.z = -50; const f = h.room.finish.bind(h.room); h.room.finish = () => { h.room.begin((Math.random() * 9999 | 0) + 1); me.st = 'down'; me.downT = 1e9; me.x = me.z = -50; }; void f;
  return { room: h.room, close: h.stop };
}

async function viaServer({ code, name, hero, onmsg, onclose }) {
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${location.pathname.replace(/[^/]*$/, '')}ws`);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('Сервер не отвечает.')); });
  const c = { kind: 'server', send: m => ws.readyState === 1 && ws.send(JSON.stringify(m)), close: () => { ws.onclose = null; ws.close(); } };
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.k === 'hi') { c.id = m.id; c.code = m.code; } onmsg(m); }; ws.onclose = () => onclose('Связь с сервером оборвалась.');
  c.send(code ? { k: 'join', code, name, hero } : { k: 'create', name, hero }); return c;
}

async function viaPeers({ code, name, hero, onmsg, onclose }) {
  const { Peer } = await import('../vendor/peer.js');
  const opt = { debug: 0 }; if (q.get('peerhost')) Object.assign(opt, { host: q.get('peerhost'), port: +q.get('peerport') || 9000, path: '/', secure: false });
  const open = (id) => new Promise((ok, no) => { const p = id ? new Peer(id, opt) : new Peer(opt); const t = setTimeout(() => no(new Error('Не вышло найти связь. Проверь интернет.')), 12000); p.on('open', () => { clearTimeout(t); ok(p); }); p.on('error', e => { clearTimeout(t); no(e); }); });
  if (!code) {
    let peer; for (let i = 0; i < 4 && !peer; i++) { code = Array.from({ length: 4 }, () => ABC[Math.random() * ABC.length | 0]).join(''); try { peer = await open(peerId(code)); } catch (e) { if (e.type !== 'unavailable-id') throw e; } }
    const h = hostRoom(code, onmsg); let n = 1; const beat = ticker(dt => { hb += dt; if (hb > 2) { hb = 0; for (const f of h.out.values()) f({ k: 'hb' }); } }); let hb = 0;
    peer.on('connection', c => {
      const id = 'g' + n++; let in_ = false, heard = Date.now(); h.out.set(id, m => c.open && c.send(m));
      c.on('data', m => { heard = Date.now(); if (!m || typeof m !== 'object' || m.k === 'hb') return; if (m.k === 'join') { if (in_) return; c.send({ k: 'hi', id, code }); if (h.room.join(id, m.name, m.hero)) in_ = true; else c.send({ k: 'no', why: 'В экспедиции уже пятеро, мест нет.' }); } else if (in_) h.room.msg(id, m); });
      const bye = () => { if (in_) { in_ = false; h.room.leave(id); } h.out.delete(id); clearInterval(iv); }, iv = setInterval(() => { if (Date.now() - heard > 14000) { bye(); c.close(); } }, 3000); c.on('close', bye); c.on('error', bye); c.on('iceStateChanged', s => { if (s === 'disconnected' || s === 'failed') setTimeout(() => { if (['disconnected', 'failed', 'closed'].includes(c.peerConnection?.iceConnectionState)) bye(); }, 6000); });
    });
    peer.on('disconnected', () => { try { peer.reconnect(); } catch { } });
    onmsg({ k: 'hi', id: 'me', code }); h.room.join('me', name, hero);
    return { kind: 'p2p', host: true, code, id: 'me', send: m => h.room.msg('me', m), close: () => { h.stop(); beat(); peer.destroy(); } };
  }
  const peer = await open(), c = peer.connect(peerId(code), { reliable: true, serialization: 'json' }), r = { kind: 'p2p', code, send: m => c.open && c.send(m), close: () => { dead = true; peer.destroy(); } }; let dead = false;
  await new Promise((ok, no) => { const t = setTimeout(() => no(new Error('Комната не отвечает. Проверь код или попроси хозяина обновить страницу.')), 14000); c.on('open', () => { clearTimeout(t); ok(); }); peer.on('error', e => { clearTimeout(t); no(new Error(e.type === 'peer-unavailable' ? 'Такой комнаты нет. Проверь код.' : 'Не вышло соединиться.')); }); });
  let heard = Date.now(); const iv = setInterval(() => { if (dead) { clearInterval(iv); return; } r.send({ k: 'hb' }); if (Date.now() - heard > 9000) lost(); }, 2000); c.on('data', m => { heard = Date.now(); if (m.k === 'hb') return; if (m.k === 'hi') r.id = m.id; onmsg(m); }); const lost = () => { if (!dead) { dead = true; clearInterval(iv); peer.destroy(); onclose('Хозяин комнаты ушёл, экспедиция распалась.'); } }; c.on('close', lost); c.on('iceStateChanged', s => { if (s === 'failed') lost(); });
  r.send({ k: 'join', name, hero }); return r;
}
export async function online(o) { return (await hasServer()) ? viaServer(o) : viaPeers(o); }
