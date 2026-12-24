// Сервер «Картографа»: раздаёт игру и держит комнаты. Запуск: npm start (порт — переменная PORT, по умолчанию 8080).
import http from 'node:http';
import { createReadStream, promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Room } from '../src/shared/room.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), PORT = +process.env.PORT || 8080;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
const OPEN = /^\/(index\.html|src\/[\w\-./]+|assets\/[\w\-./]+|vendor\/[\w\-./]+)$/;      // наружу отдаём только это

const srv = http.createServer(async (req, res) => {
  let p; try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
  if (p === '/api/ping') { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end('{"game":"kartograf"}'); return; }
  if (p === '/') p = '/index.html';
  if (!OPEN.test(p) || p.includes('..')) { res.writeHead(404).end('нет такого листа'); return; }
  try {
    const f = path.join(ROOT, p), st = await fs.stat(f); if (!st.isFile()) throw 0; const tag = `"${st.size}-${st.mtimeMs | 0}"`;
    const h = { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', etag: tag, 'cache-control': 'no-cache' };
    if (req.headers['if-none-match'] === tag) { res.writeHead(304, h).end(); return; }
    res.writeHead(200, { ...h, 'content-length': st.size }); if (req.method === 'HEAD') res.end(); else createReadStream(f).pipe(res);
  } catch { res.writeHead(404).end('нет такого листа'); }
});

const rooms = new Map(), socks = new Map(); let uid = 1;
const ABC = 'АБВГДЕЖЗИКЛМНПРСТУФХЭЮЯ';
const newCode = () => { let c; do c = Array.from({ length: 4 }, () => ABC[Math.random() * ABC.length | 0]).join(''); while (rooms.has(c)); return c; };
const send = (id, m) => { const s = socks.get(id); if (s && s.readyState === 1 && s.bufferedAmount < 1e6) s.send(JSON.stringify(m)); };

const wss = new WebSocketServer({ server: srv, path: '/ws', maxPayload: 16384 });
wss.on('connection', ws => {
  const id = 'p' + (uid++).toString(36) + Math.random().toString(36).slice(2, 6); let room = null, budget = 90, last = Date.now(); ws.alive = true; socks.set(id, ws);
  ws.on('pong', () => { ws.alive = true; });
  ws.on('message', d => {
    const now = Date.now(); budget = Math.min(140, budget + (now - last) * .07); last = now; if (--budget < 0) return;          // от спама
    let m; try { m = JSON.parse(d); } catch { return; } if (!m || typeof m !== 'object') return;
    if (m.k === 'create' && !room && rooms.size < 500) { const c = newCode(); room = new Room(c, send); rooms.set(c, room); send(id, { k: 'hi', id, code: c }); room.join(id, m.name, m.hero); }
    else if (m.k === 'join' && !room) { const c = String(m.code || '').toUpperCase().trim(), r = rooms.get(c); if (!r) { send(id, { k: 'no', why: 'Такой комнаты нет. Проверь код.' }); return; } send(id, { k: 'hi', id, code: c }); if (r.join(id, m.name, m.hero)) room = r; else send(id, { k: 'no', why: 'В экспедиции уже пятеро, мест нет.' }); }
    else if (room) room.msg(id, m);
  });
  ws.on('close', () => { socks.delete(id); if (room) { room.leave(id); if (room.empty) room.goneAt = Date.now(); } });
  ws.on('error', () => { });
});
let t0 = performance.now();
setInterval(() => { const t = performance.now(), dt = (t - t0) / 1000; t0 = t; for (const [c, r] of rooms) { if (r.empty) { if (Date.now() - (r.goneAt || 0) > 20000) rooms.delete(c); continue; } try { r.step(dt); } catch (e) { console.error('комната', c, e); } } }, 25);
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 25000);
srv.listen(PORT, () => console.log(`«Картограф» слушает http://localhost:${PORT}`));
