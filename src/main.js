import { TOOLS, TOOL_IDS, HEROES, HERO_NAMES, HP, INK_MAX, W, H, clamp, dist } from './shared/const.js';
import { loadGfx } from './gfx.js';
import { Stage, HERO_COL } from './stage.js';
import { Game } from './game.js';
import * as A from './audio.js';
import * as N from './net.js';

const $ = (s, r = document) => r.querySelector(s), ui = $('#ui'), over = $('#over'), tags = $('#tags'), cv = $('#cv'), body = document.body;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const mem = (k, v) => { try { if (v === undefined) return localStorage.getItem('kartograf.' + k); localStorage.setItem('kartograf.' + k, v); } catch { return null; } };
const img = (n, c = '', alt = '') => `<img src="assets/img/${n}.webp" class="${c}" alt="${alt}" draggable="false">`;
const touch = matchMedia('(pointer:coarse)').matches;
let stage, game, conn = null, demo = null, lob = null, scr = '', hero = HEROES.includes(mem('hero')) ? mem('hero') : HEROES[Math.random() * 5 | 0], name = mem('name') || '', endMsg = null;

// ---------- то, что игра показывает ----------
const alertBox = (t, sec = 4) => { const e = document.createElement('p'); e.textContent = t; const b = $('#toasts'); b.replaceChildren(e); setTimeout(() => e.classList.add('out'), sec * 1000); setTimeout(() => e.remove(), sec * 1000 + 500); };
const UI = {
  flash() { const h = $('#hurt'); h.classList.remove('on'); void h.offsetWidth; h.classList.add('on'); },
  pulse(k) { const e = $('.' + k + 'box'); if (e) { e.classList.remove('pulse'); void e.offsetWidth; e.classList.add('pulse'); } },
  shards(g) { document.querySelectorAll('.shardbox img').forEach((e, i) => { const s = g.shards[i]; e.className = s?.done ? 'got' : s?.by ? 'held' : ''; }); },
  /** Картинка от бота: кто пишет, знак зверя или просьба, знак места. */
  crow(m) {
    const box = $('#crows'); if (!box) return; const p = game.names.get(m.id) || { hero: 'fox' }, w = game.world, what = m.b ? img('sign' + w.bsign[m.b], 'sg') : m.t === 'swim' ? img('ico_river') : m.t === 'wall' ? img('ico_erase') : m.t === 'carry' ? img('shard0') : img('ico_road'), where = m.m >= 0 ? img('sign' + w.marks[m.m].sign, 'sg') : '';
    const e = document.createElement('article'); e.className = 'note fresh' + (m.b ? ' hot' : ''); e.style.setProperty('--r', (Math.random() * 5 - 2.5).toFixed(1) + 'deg'); e.innerHTML = `<span class="face" style="background-image:url(assets/img/hero_${p.hero}.webp)"></span>${what}${where}`; box.prepend(e); while (box.children.length > 5) box.lastChild.remove();
  },
};
for (const k of Object.keys(UI)) UI[k] = (f => (...a) => demo ? undefined : f(...a))(UI[k]);

// ---------- сеть ----------
function onmsg(m) {
  if (m.k === 'hi') { game.me = m.id; return; }
  if (m.k === 'no') { leave(); alertBox(m.why, 5); return; }
  if (m.k === 'lobby') { lob = m; game.names = new Map(m.players.map(p => [p.id, p])); if (scr === 'lobby' || m.phase === 'lobby' || (scr === 'menu' && m.phase === 'end')) lobby(); else if (scr === 'end') endButtons(); return; }
  if (m.k === 'begin') { begin(m); return; }
  if (m.k === 'end') { finish(m); return; }
  game.msg(m);
}
function lost(why) { leave(); alertBox(why, 6); }
async function go(fn) { stopDemo(); body.classList.add('busy'); try { conn = await fn({ name: name || HERO_NAMES[hero], hero, onmsg, onclose: lost }); game.send = m => conn?.send(m); if (conn.code) history.replaceState(null, '', location.pathname + location.search + '#' + encodeURIComponent(conn.code)); } catch (e) { console.warn(e); leave(); alertBox(e.message || 'Соединение не установлено', 6); } body.classList.remove('busy'); }
function leave() { conn?.close(); conn = null; lob = null; game.clear(); game.on = false; history.replaceState(null, '', location.pathname + location.search); A.hush(); menu(); }

// ---------- меню ----------
function startDemo() {
  if (demo) return; demo = N.attract(m => {
    if (m.k === 'lobby') game.names = new Map(m.players.map(p => [p.id, p])); else if (m.k === 'begin') { game.begin(m, 'nobody'); game.free = true; game.star = null; }
    else if (['s', 'seg', 'fire', 'crow', 'ev'].includes(m.k)) { if (m.k === 's' && m.p) { m.p = m.p.filter(q => q[0] !== 'me'); if (m.p.length && !m.p.some(q => q[0] === game.star)) game.star = m.p[0][0]; } if (m.k !== 'ev' || !['noink', 'join'].includes(m.e)) game.msg(m); }
  });
}
function stopDemo() { demo?.close(); demo = null; game.free = false; game.clear(); }
function show(id, html) { scr = id; body.className = id; ui.innerHTML = html; over.innerHTML = ''; tags.innerHTML = ''; }
const gear = `<button class="gear" data-a="sound" aria-label="Настройки">${img('gear')}</button>`;
function menu() {
  const code = decodeURIComponent(location.hash.slice(1)).toUpperCase(); show('menu', `<section class="side">
    <h1>${img('title', 'title', 'Картограф')}</h1>
    <div class="panel who"><div class="pick" role="radiogroup" aria-label="Путник">${HEROES.map(h => `<button role="radio" aria-checked="${h === hero}" data-hero="${h}" style="background-image:url(assets/img/hero_${h}.webp)" aria-label="${HERO_NAMES[h]}"></button>`).join('')}</div><input id="nm" maxlength="16" placeholder="${HERO_NAMES[hero]}" value="${esc(name)}" autocomplete="off" aria-label="Имя"></div>
    ${code ? `<button class="btn red big" data-a="join" data-code="${esc(code)}">Войти: ${esc(code)}</button><button class="btn blue" data-a="create">Создать комнату</button>` : `<button class="btn red big" data-a="create">Создать комнату</button><form class="join" id="jf"><input id="cd" maxlength="4" placeholder="Код" autocomplete="off" aria-label="Код комнаты"><button class="btn blue">Войти</button></form>`}
    <div class="row solo"><button class="btn ochre" data-a="solo-carto">${img('carto')}Картограф и боты</button><button class="btn ochre" data-a="solo-walk"><i style="background-image:url(assets/img/hero_${hero}.webp)"></i>Путник и боты</button></div>
  </section>${gear}`); A.music('menu'); startDemo();
}
function soundBox() { dialog(`<label class="sl">Музыка<input type="range" min="0" max="1" step=".05" value="${A.vol.mus}" data-vol="mus"></label><label class="sl">Звуки<input type="range" min="0" max="1" step=".05" value="${A.vol.sfx}" data-vol="sfx"></label><div class="row">${scr === 'menu' ? '' : '<button class="btn blue" data-a="quit">Выйти</button>'}<button class="btn red" data-a="close">Готово</button></div>`); }
function dialog(html) { $('dialog')?.remove(); const d = document.createElement('dialog'); d.className = 'panel'; d.innerHTML = html; document.body.append(d); d.showModal(); d.addEventListener('close', () => d.remove()); d.addEventListener('click', e => { if (e.target === d) d.close(); }); A.play('ui_open'); }

// ---------- лобби: Картограф по ту сторону, путники на листе ----------
function lobby() {
  const me = game.me, L = lob, host = L.host === me, link = location.href.split('#')[0] + '#' + encodeURIComponent(L.code), c = L.players.find(p => p.id === L.carto), ws = L.players.filter(p => p.id !== L.carto), mine = L.carto === me;
  if (scr !== 'lobby') { game.clear(); game.names = new Map(L.players.map(p => [p.id, p])); game.me = me; stage.mode = 'none'; A.play('ui_open'); }
  const guy = p => `<li class="${p.id === me ? 'me' : ''}"><span class="pic" style="background-image:url(assets/img/hero_${p.hero}.webp)"></span><b>${esc(p.name)}</b>${p.bot && host ? `<button class="pen" data-seat="${p.id}" aria-label="Передать перо">${img('quill')}</button>` : ''}</li>`;
  show('lobby', `<section class="lob"><button class="above ${mine ? 'mine' : ''}" data-seat="${me}" ${mine ? 'disabled' : ''} aria-label="Стать картографом">${img('carto')}<b>${c.bot ? 'Картограф' : esc(c.name)}</b></button>
    <div class="panel room"><ul class="seats">${ws.map(guy).join('')}${Array.from({ length: Math.max(0, 4 - ws.length) }, () => '<li class="empty"><span class="pic"></span></li>').join('')}</ul>
      ${mine ? '' : `<div class="pick small" role="radiogroup" aria-label="Путник">${HEROES.map(h => { const by = L.players.find(p => p.hero === h && p.id !== L.carto); return `<button role="radio" aria-checked="${by?.id === me}" ${by && by.id !== me ? 'disabled' : ''} data-lhero="${h}" style="background-image:url(assets/img/hero_${h}.webp)" aria-label="${HERO_NAMES[h]}"></button>`; }).join('')}</div>`}
      <div class="code"><strong>${esc(L.code)}</strong><button class="btn blue" data-a="copy" data-link="${esc(link)}">Копировать ссылку</button></div>
      <div class="row">${host ? `<button class="btn ochre sq" data-a="bot-" ${L.players.some(p => p.bot) ? '' : 'disabled'} aria-label="Убрать бота">− бот</button><button class="btn ochre sq" data-a="bot+" ${L.players.length >= 5 ? 'disabled' : ''} aria-label="Добавить бота">+ бот</button><button class="btn red big" data-a="start">Начать</button>` : '<button class="btn red big" disabled>Ожидание хозяина</button>'}</div></div></section>${gear}`); A.music('menu');
}

// ---------- партия ----------
function begin(m) {
  endMsg = null; game.free = false; game.begin(m, game.me); const c = m.role === 'carto', w = game.world, bots = lob?.players.some(p => p.bot && p.id !== lob.carto), cb = lob?.players.find(p => p.id === lob.carto)?.bot;
  const top = `<header class="top"><div class="shardbox">${[0, 1, 2].map(i => img('shard' + i)).join('')}</div><div class="blot"><b></b></div></header>`, ink = `<div class="inkbox"><div class="pot">${img('inkpot')}<i></i></div></div>`;
  if (c) {
    show('carto', `${top}<nav class="tools" role="radiogroup" aria-label="Инструменты">${TOOL_IDS.map(t => `<button role="radio" data-tool="${t}" aria-label="${t}">${img('ico_' + t)}<kbd>${TOOLS[t].key}</kbd></button>`).join('')}</nav>${ink}
      <aside><ul class="codex">${['bear', 'heron', 'wolf'].sort((a, b) => w.bsign[a] - w.bsign[b]).map(b => `<li>${img('sign' + w.bsign[b])}<i></i>${img('ico_' + w.fear[b])}</li>`).join('')}</ul>${bots ? '<div id="crows"></div>' : ''}</aside>${gear}`); setTool('road'); layout(); over.innerHTML = '<circle id="brush" r="4" cx="-99" cy="-99"/>'; game.pen = { x: 120, z: 80, in: false };
  } else show('walk', `<div id="giant">${img('carto')}</div>${top}<div class="hearts">${Array.from({ length: HP }, () => img('heart1')).join('')}</div>${ink}<div class="home"><div>${img('rose')}<u></u></div></div>${cb ? `<button class="crowbtn" data-a="crow" aria-label="Ворон">${img('raven')}</button>` : ''}${gear}${touch ? '<div id="joy"><i></i></div>' : ''}`);
  UI.shards(game); A.music(c ? 'beyond' : 'game'); A.play('start');
}
function setTool(t) { game.tool = t; document.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-checked', b.dataset.tool === t)); A.play('tool', { rate: 1 + TOOLS[t].key * .06 }); }
function layout() {
  const w = innerWidth, h = innerHeight, low = h < 500 && w > h, narrow = w < 900 && !low; const pad = scr === 'carto' ? (low ? [70, 34, 120, 4] : narrow ? [6, 92, 6, 170] : [112, 66, 196, 18]) : scr === 'end' ? (low ? [6, 6, w * .36, 6] : narrow ? [6, 10, 6, Math.min(h * .5, 300)] : [24, 24, Math.min(390, w * .32), 24]) : [0, 0, 0, 0];
  stage.fit(pad); const m = stage.map, b = $('#mapback'); Object.assign(b.style, { left: m.x + 'px', top: m.y + 'px', width: m.w + 'px', height: m.h + 'px' }); Object.assign(over.style, { left: m.ox + 'px', top: m.oy + 'px', width: W * m.k + 'px', height: H * m.k + 'px' });
}

// ---------- финал: лист переворачивается как надо, и видно, кто где ходил ----------
function finish(m) {
  endMsg = m; game.over = true; game.stopPen(); A.hush(); A.music(null); A.play(m.win ? 'win' : 'lose'); if (m.win) game.blot = 0; setTimeout(() => { if (endMsg === m) A.music('menu'); }, 8300);
  setTimeout(() => {
    if (endMsg !== m) return; m.shards.forEach(s => Object.assign(game.shards[s.i], s));
    show('end', `<section class="panel res"><h2>${m.win ? 'Карта спасена' : 'Карта потеряна'}</h2><div class="shardbox">${m.shards.map(s => img('shard' + s.i, s.done ? 'got' : '')).join('')}</div><p class="time">${m.time / 60 | 0}:${String(m.time % 60).padStart(2, '0')}</p><ul class="trails">${m.trails.map(t => `<li><i style="background:${HERO_COL[t.hero]}"></i>${esc(t.name)}</li>`).join('')}</ul><div id="eb"></div></section>`);
    stage.setFlip([0, 0]); stage.mode = 'map'; game.role = 'end'; game.pen = null; layout();
    m.trails.forEach((t, i) => { if (t.t.length < 4) return; let d = `M${t.t[0]} ${t.t[1]}`; for (let k = 2; k + 3 < t.t.length; k += 2) d += `Q${t.t[k]} ${t.t[k + 1]} ${(t.t[k] + t.t[k + 2]) / 2} ${(t.t[k + 1] + t.t[k + 3]) / 2}`; over.insertAdjacentHTML('beforeend', `<path class="halo" d="${d}"/><path class="trail" d="${d}" stroke="${HERO_COL[t.hero]}" style="animation-delay:${i * .25}s" pathLength="1000"/>`); });
    endButtons();
  }, m.win ? 2600 : 1600);
}
function endButtons() { const b = $('#eb'); if (!b) return; const solo = conn?.kind === 'local', host = lob?.host === game.me; b.innerHTML = (solo ? `<button class="btn red big" data-a="resolo">Ещё раз</button><button class="btn blue" data-a="swap">Сменить роль</button>` : host ? `<button class="btn red big" data-a="again">Ещё раз</button>` : '<button class="btn red big" disabled>Ожидание хозяина</button>') + '<button class="btn ochre" data-a="leave">В меню</button>'; }

// ---------- события ----------
let soloRole = 'carto'; const crow = () => { if (!$('.crowbtn') || performance.now() < (crow.cd || 0)) return; crow.cd = performance.now() + 2500; game.send({ k: 'crow' }); const b = $('.crowbtn'); b.classList.remove('gone'); void b.offsetWidth; b.classList.add('gone'); };
document.addEventListener('click', e => {
  A.unlock(); const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset, act = d.a; if (act || d.hero || d.lhero || d.seat) A.play('ui_click');
  if (d.hero) { hero = d.hero; mem('hero', hero); document.querySelectorAll('[data-hero]').forEach(x => x.setAttribute('aria-checked', x === b)); $('#nm').placeholder = HERO_NAMES[hero]; $('.solo i').style.backgroundImage = `url(assets/img/hero_${hero}.webp)`; }
  if (d.lhero) { hero = d.lhero; mem('hero', hero); conn?.send({ k: 'hero', hero }); } if (d.seat) conn?.send({ k: 'seat', id: d.seat }); if (d.tool) setTool(d.tool);
  switch (act) {
    case 'create': go(o => N.online(o)); break; case 'join': go(o => N.online({ ...o, code: d.code })); break;
    case 'solo-carto': soloRole = 'carto'; go(async o => N.local({ ...o, role: 'carto' })); break; case 'solo-walk': soloRole = 'walker'; go(async o => N.local({ ...o, role: 'walker' })); break;
    case 'resolo': case 'swap': if (act === 'swap') soloRole = soloRole === 'carto' ? 'walker' : 'carto'; conn?.close(); go(async o => N.local({ ...o, role: soloRole })); break;
    case 'sound': soundBox(); break; case 'close': $('dialog')?.close(); break; case 'quit': $('dialog')?.close(); leave(); break; case 'leave': leave(); break; case 'crow': crow(); break;
    case 'bot+': conn.send({ k: 'bot', add: 1 }); break; case 'bot-': conn.send({ k: 'bot', add: 0 }); break; case 'start': conn.send({ k: 'start' }); break; case 'again': conn.send({ k: 'again' }); break;
    case 'copy': navigator.clipboard?.writeText(d.link).then(() => { b.textContent = 'Скопировано'; }, () => { prompt('', d.link); }); break;
  }
});
document.addEventListener('input', e => { if (e.target.id === 'nm') { name = e.target.value.trim(); mem('name', name); } if (e.target.dataset.vol) A.setVol(e.target.dataset.vol, +e.target.value); if (e.target.id === 'cd') e.target.value = e.target.value.toUpperCase(); });
document.addEventListener('submit', e => { e.preventDefault(); A.unlock(); const c = $('#cd').value.trim().toUpperCase(); if (c.length === 4) go(o => N.online({ ...o, code: c })); else $('#cd').focus(); });
const KEY = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' };
addEventListener('keydown', e => {
  A.unlock(); if (e.target.tagName === 'INPUT' || e.ctrlKey || e.metaKey || $('dialog')) return;
  if (scr === 'walk') { if (KEY[e.code]) { game.keys[KEY[e.code]] = true; e.preventDefault(); } if (e.code === 'Space') { crow(); e.preventDefault(); } } if (scr === 'carto' && /^[1-6]$/.test(e.key)) setTool(TOOL_IDS[e.key - 1]); if (e.key === 'Escape' && (scr === 'walk' || scr === 'carto')) soundBox();
});
addEventListener('keyup', e => { if (KEY[e.code]) game.keys[KEY[e.code]] = false; }); addEventListener('blur', () => { if (game) { game.keys = {}; game.stopPen?.(); } });
const pos = e => stage.toMap(e.clientX, e.clientY); let joyId = null, jx = 0, jy = 0;
cv.addEventListener('pointerdown', e => { A.unlock(); if (scr === 'carto') { cv.setPointerCapture(e.pointerId); game.penDown(...pos(e)); } else if (scr === 'walk' && e.pointerType !== 'mouse') { joyId = e.pointerId; jx = e.clientX; jy = e.clientY; const j = $('#joy'); if (j) { j.style.left = jx + 'px'; j.style.top = jy + 'px'; j.classList.add('on'); } cv.setPointerCapture(e.pointerId); } e.preventDefault(); });
addEventListener('pointermove', e => { if (scr === 'carto' && game.pen) { const [x, z] = pos(e); game.penMove(x, z, e.target === cv && x > -9 && z > -9 && x < W + 9 && z < H + 9); } if (e.pointerId === joyId) { const dx = (e.clientX - jx) / 52, dy = (e.clientY - jy) / 52, m = Math.max(1, Math.hypot(dx, dy)); game.joy = { x: dx / m, z: dy / m }; const k = $('#joy i'); if (k) k.style.transform = `translate(${dx / m * 40}px,${dy / m * 40}px)`; } });
const up = e => { game?.stopPen?.(); if (e.pointerId === joyId) { joyId = null; game.joy = { x: 0, z: 0 }; $('#joy')?.classList.remove('on'); } }; addEventListener('pointerup', up); addEventListener('pointercancel', up); cv.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('resize', () => { if (stage) { stage.resize(); layout(); } }); addEventListener('beforeunload', () => conn?.close());

// ---------- кадр ----------
let last = performance.now(), hudT = 0;
function hud(dt) {
  hudT -= dt; const h = game.focus();
  if (scr === 'carto') { const p = game.pen, b = $('#brush'); if (p && b) { const [x, z] = stage.turn(p.x, p.z); b.setAttribute('cx', x); b.setAttribute('cy', z); b.setAttribute('r', TOOLS[game.tool].stamp ? 3 : TOOLS[game.tool].r); b.style.opacity = p.in ? 1 : 0; } cv.style.cursor = p?.in ? 'none' : ''; } else cv.style.cursor = '';
  if ((scr === 'walk' || scr === 'carto') && hudT <= 0) {
    hudT = .1; $('.pot i').style.setProperty('--v', clamp(game.ink / INK_MAX, 0, 1)); $('.inkbox').classList.toggle('low', game.ink < 18); const pr = clamp(game.blot / .97, 0, 1), bl = $('.blot'); bl.style.setProperty('--v', pr); bl.classList.toggle('hot', pr > .7);
    if (h) { document.querySelectorAll('.hearts img').forEach((e, k) => { const s = `assets/img/heart${k < h.hp ? 1 : 0}.webp`; if (e.getAttribute('src') !== s) e.setAttribute('src', s); }); const a = game.world.altar; $('.home u').style.transform = `rotate(${Math.atan2(a.z - h.z, a.x - h.x)}rad)`; $('.home').classList.toggle('near', dist(a.x, a.z, h.x, h.z) < 14); }
  }
  if (scr === 'walk') {   // имена над головами
    const gi = $('#giant'); gi.style.opacity = stage.gaze.toFixed(3); gi.style.transform = `translate(${(-50 + stage.gx * 16).toFixed(2)}%, ${(-22 * (1 - Math.min(1, stage.gaze * 1.3))).toFixed(2)}%) rotate(${(stage.gx * 4).toFixed(2)}deg)`;
    const seen = new Set(); body.classList.toggle('night', stage.uni.uDusk.value > .66); for (const e of game.heroes.values()) { if (e.id === game.me && !e.down) continue; seen.add(e.id); let t = tags.querySelector(`[data-id="${e.id}"]`); if (!t) { t = document.createElement('div'); t.dataset.id = e.id; t.className = 'tag'; t.innerHTML = '<b></b><i></i>'; $('b', t).textContent = game.name(e.id); tags.append(t); } const [sx, sy, ok] = stage.screen(e.rx, stage.sheet.y(e.rx, e.rz) + 5.4, e.rz - 2.4); t.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px)`; t.classList.toggle('off', !ok || (h && dist(h.rx, h.rz, e.rx, e.rz) > 27)); t.classList.toggle('down', e.down); $('i', t).style.setProperty('--v', (e.help || 0) / 100); } for (const t of [...tags.children]) if (!seen.has(t.dataset.id)) t.remove();
  }
}
function loop(now) { const dt = Math.min(.1, (now - last) / 1000); last = now; if (game.on) { game.update(dt); if (stage.mode !== 'none' && scr !== 'lobby') stage.frame(dt, game); hud(dt); } if (!window.__hold) requestAnimationFrame(loop); }

(async () => {
  try { let n = 0; const bar = $('#boot b'); await Promise.all([loadGfx(() => { bar.style.width = ++n / 8 * 100 + '%'; }), document.fonts?.load('20px Kurale', 'Кa')]); stage = new Stage(cv); game = new Game(stage, UI); window.__k = { stage, game, get conn() { return conn; }, get lob() { return lob; }, UI, A }; menu(); $('#boot').remove(); requestAnimationFrame(t => { last = t; loop(t); }); }
  catch (e) { console.error(e); $('#boot').insertAdjacentHTML('beforeend', `<p>${/WebGL/i.test(e.message) ? 'Нужен WebGL: аппаратное ускорение в браузере выключено' : esc(e.message)}</p>`); }
})();
