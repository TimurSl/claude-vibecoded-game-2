import { TOOLS, toolsOf, HEROES, HUNTERS, ABIL, JUMP_CD, PING_CD, CAW_CD, LIE_CD, DOWN_T, INK_MAX, STOMP_CD, WRONG_CD, W, H, clamp, dist } from './shared/const.js';
import { loadGfx } from './gfx.js';
import { Stage, SOUL_COL } from './stage.js';
import { Game } from './game.js';
import * as A from './audio.js';
import * as N from './net.js';

const $ = (s, r = document) => r.querySelector(s), $$ = s => [...document.querySelectorAll(s)], ui = $('#ui'), over = $('#over'), tags = $('#tags'), cv = $('#cv'), body = document.body;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const mem = (k, v) => { try { if (v === undefined) return localStorage.getItem('kartograf.' + k); localStorage.setItem('kartograf.' + k, v); } catch { return null; } };
const img = (n, c = '', alt = '') => `<img src="assets/img/${n}.webp" class="${c}" alt="${alt}" draggable="false">`, upto = n => [...Array(n).keys()];
const stepImg = (rite, i, c = '') => rite === 'crystals' ? img('crystal' + i, c) : img({ bells: 'rbell', circle: 'menhir', herd: 'ico_paw' }[rite], c), hunterImg = h => h === 'scribe' ? 'carto' : 'carto_' + h;
const touch = matchMedia('(pointer:coarse)').matches;
let stage, game, conn = null, demo = null, lob = null, scr = '', name = mem('name') || '', endMsg = null;

// ---------- то, что игра показывает ----------
const alertBox = (t, sec = 4) => { const e = document.createElement('p'); e.textContent = t; $('#toasts').replaceChildren(e); setTimeout(() => e.classList.add('out'), sec * 1000); setTimeout(() => e.remove(), sec * 1000 + 500); };
const UI = {
  flash(c) { const h = $('#hurt'); h.className = ''; void h.offsetWidth; h.className = 'on ' + c; },
  pulse(k) { const e = $('.' + k + 'box'); if (e) { e.classList.remove('pulse'); void e.offsetWidth; e.classList.add('pulse'); } },
  /** Шаги ритуала сверху. Недоделанный наполняется снизу вверх. */
  rite(g, done) { $$('.steps span').forEach((e, i) => { const c = g.rite === 'crystals' && g.role !== 'carto' ? g.cry[i] : null; e.className = (c ? c.done : i < g.n) ? 'got' : c?.by ? 'held' : !c && i === g.n && g.part > 0 ? 'part' : ''; e.style.setProperty('--v', !c && i === g.n ? g.part : 0); }); if (done) { const e = $('.steps'); if (e) { e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); } } },
  /** Своя душа и общий запас жизней. */
  lives(g) { const b = $('.lives'), w = g.self; if (b && w) b.innerHTML = (w.st === 2 ? img('ico_caw', 'own') : img('soul' + w.c, 'own')) + (g.spy ? img('ico_eye', 'spy') : '') + upto(g.spare).map(() => img('soul' + w.c, 'spare')).join(''); },
  /** Кнопки того зверя, в котором сейчас душа. */
  kit(g) {
    const b = $('.kit'); if (!b) return; const e = g.ents.get(g.body), k = g.role === 'carto' ? 'bite' : g.bird ? 'bird' : e?.kind; if (!k || b.dataset.k === k + g.spy) return; b.dataset.k = k + g.spy; const cell = (a, i, key) => `<button data-do="${a}" aria-label="${a}"><i class="cd"></i>${img(i)}<kbd>${key}</kbd></button>`;
    b.innerHTML = k === 'bite' ? cell('act', 'ico_bite', '␣') : cell('act', k === 'bird' ? 'ico_caw' : 'ab_' + k, '␣') + cell('jump', k === 'bird' ? 'ico_lie' : 'ico_jump', 'E') + (g.spy ? cell('ping', 'ico_eye', 'Q') : '');
  },
  /** Картограф сошёл на остров: у душ сверху маска и отсчёт. */
  gone(on) { $('#mask')?.classList.toggle('on', on); },
  /** Он сам: лист уходит, остаётся зверь. */
  fall(on) { body.classList.toggle('down', on); $('#mask')?.classList.toggle('on', on); if (!on) { game.keys = {}; game.joy = { x: 0, z: 0 }; } UI.kit(game); layout(); },
  /** Лист переворачивается прямо в руках. */
  flip(f) { body.classList.add('flipping'); setTimeout(() => stage.setFlip(f), 340); setTimeout(() => body.classList.remove('flipping'), 700); },
  /** Круг на листе Картографа: удар, звон или примерное место. */
  mark(x, z, r, c, sec = 1.4) { if (scr !== 'carto') return; const [a, b] = stage.turn(x, z); over.insertAdjacentHTML('beforeend', `<g class="mark ${c}" style="animation-duration:${sec}s"><circle cx="${a}" cy="${b}" r="${r}"/>${c === 'violet' ? `<circle class="wave" cx="${a}" cy="${b}" r="${r}"/>` : ''}</g>`); const e = over.lastElementChild; setTimeout(() => e.remove(), sec * 1000); },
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
async function go(fn) { stopDemo(); body.classList.add('busy'); try { conn = await fn({ name, onmsg, onclose: lost }); game.send = m => conn?.send(m); if (conn.code) history.replaceState(null, '', location.pathname + location.search + '#' + encodeURIComponent(conn.code)); } catch (e) { console.warn(e); leave(); alertBox(e.message || 'Соединение не установлено', 6); } body.classList.remove('busy'); }
function leave() { conn?.close(); conn = null; lob = null; game.clear(); history.replaceState(null, '', location.pathname + location.search); A.hush(); menu(); }

// ---------- меню ----------
function startDemo() {
  if (demo) return; demo = N.attract(m => { if (m.k === 'lobby') game.names = new Map(m.players.map(p => [p.id, p])); else if (m.k === 'begin') { game.begin(m, 'nobody'); game.free = true; game.mine = 0; } else if (['s', 'seg', 'ev'].includes(m.k)) game.msg(m); });
}
function stopDemo() { demo?.close(); demo = null; game.clear(); }
function show(id, html) { scr = id; body.className = id; ui.innerHTML = html; over.innerHTML = ''; tags.innerHTML = ''; }
const gear = `<button class="gear" data-a="sound" aria-label="Настройки">${img('gear')}</button>`;
function menu() {
  const code = decodeURIComponent(location.hash.slice(1)).toUpperCase(); show('menu', `<section class="side">
    <h1>${img('title', 'title', 'Картограф')}</h1><input id="nm" maxlength="16" placeholder="Имя" value="${esc(name)}" autocomplete="off" aria-label="Имя">
    ${code ? `<button class="btn red big" data-a="join" data-code="${esc(code)}">Войти: ${esc(code)}</button><button class="btn blue" data-a="create">Создать комнату</button>` : `<button class="btn red big" data-a="create">Создать комнату</button><form class="join" id="jf"><input id="cd" maxlength="4" placeholder="Код" autocomplete="off" aria-label="Код комнаты"><button class="btn blue">Войти</button></form>`}
    <div class="row solo"><button class="btn ochre" data-a="solo-carto">${img('carto')}Охотиться на ботов</button><button class="btn ochre" data-a="solo-soul">${img('soul1')}Прятаться с ботами</button></div>
  </section>${gear}`); A.music('menu'); startDemo();
}
function soundBox() { dialog(`<label class="sl">Музыка<input type="range" min="0" max="1" step=".05" value="${A.vol.mus}" data-vol="mus"></label><label class="sl">Звуки<input type="range" min="0" max="1" step=".05" value="${A.vol.sfx}" data-vol="sfx"></label><div class="row">${scr === 'menu' ? '' : '<button class="btn blue" data-a="quit">Выйти</button>'}<button class="btn red" data-a="close">Готово</button></div>`); }
function dialog(html) { $('dialog')?.remove(); const d = document.createElement('dialog'); d.className = 'panel'; d.innerHTML = html; body.append(d); d.showModal(); d.addEventListener('close', () => d.remove()); d.addEventListener('click', e => { if (e.target === d) d.close(); }); A.play('ui_open'); }

// ---------- лобби ----------
const law = l => `<img src="assets/img/law_${l}.webp" class="law" alt="" draggable="false">`;
function lobby() {
  const me = game.me, L = lob, host = L.host === me, solo = !L.code, link = location.href.split('#')[0] + '#' + encodeURIComponent(L.code), c = L.players.find(p => p.id === L.carto) || L.players[0], ws = L.players.filter(p => p !== c), mine = L.carto === me, choose = mine || (host && c.bot), top = Math.max(1, ...L.players.map(p => p.s)), pts = p => L.tour.n ? `<em>${p.s >= top ? img('ico_crown') : ''}${p.s}</em>` : '';
  if (scr !== 'lobby') { game.clear(); game.names = new Map(L.players.map(p => [p.id, p])); game.me = me; stage.mode = 'none'; A.play('ui_open'); }
  show('lobby', `<section class="lob"><button class="above ${mine ? 'mine' : ''}" data-seat="${me}" ${mine ? 'disabled' : ''} aria-label="Стать картографом">${img(hunterImg(L.hunts))}<b>${c.bot ? 'Бот' : esc(c.name)}${pts(c)}</b></button>
    <div class="faces" role="radiogroup" aria-label="Картограф">${Object.keys(HUNTERS).map(h => `<button role="radio" aria-checked="${h === L.hunts}" data-hunts="${h}" ${choose ? '' : 'disabled'} aria-label="${h}"><span>${img(hunterImg(h))}</span>${img('ico_' + HUNTERS[h].own, 'own')}</button>`).join('')}</div>
    <div class="panel room"><ul class="seats">${ws.map(p => `<li class="${p.id === me ? 'me' : ''}">${img('soul' + p.c, 'pic')}<b>${p.bot ? 'бот' : esc(p.name)}${pts(p)}</b>${p.bot && host ? `<button class="pen" data-seat="${p.id}" aria-label="Передать перо">${img('quill')}</button>` : ''}</li>`).join('')}${Array.from({ length: Math.max(0, 4 - ws.length) }, () => `<li class="empty">${img('soul1', 'pic')}</li>`).join('')}</ul>
      <div class="code">${solo ? '' : `<strong>${esc(L.code)}</strong><button class="btn blue" data-a="copy" data-link="${esc(link)}">Копировать ссылку</button>`}<span class="deal">${L.law ? law(L.law) : ''}<button class="spyon ${L.spies ? 'on' : ''}" data-a="spies" ${host ? '' : 'disabled'} aria-pressed="${L.spies}" aria-label="Предатель">${img('card_spy', 'law')}</button></span></div>
      <div class="row">${host ? `<button class="btn ochre sq" data-a="bot-" ${L.players.some(p => p.bot) ? '' : 'disabled'} aria-label="Убрать бота">− бот</button><button class="btn ochre sq" data-a="bot+" ${L.players.length >= 5 ? 'disabled' : ''} aria-label="Добавить бота">+ бот</button><button class="btn red big" data-a="start">Начать</button>` : '<button class="btn red big" disabled>Ожидание хозяина</button>'}</div></div></section>${gear}`); A.music('menu');
}

// ---------- партия ----------
const JOY = touch ? '<div id="joy"><i></i></div><button class="run" aria-label="Бежать">»</button>' : '';
function begin(m) {
  endMsg = null; clearTimeout(finish.t); game.begin(m, game.me); const c = m.role === 'carto', top = `<header class="top"><div class="steps ${m.rite}">${upto(m.need).map(i => `<span>${stepImg(m.rite, i)}${stepImg(m.rite, i, 'fill')}</span>`).join('')}</div><div class="blot"><b></b></div>${law(m.law)}</header>`;
  if (c) {
    show('carto', `<div id="fear"></div>${top}<nav class="tools" role="radiogroup" aria-label="Инструменты">${toolsOf(m.hunts).map(t => `<button role="radio" data-tool="${t}" aria-label="${t}"><i class="cd"></i>${img('ico_' + t)}<kbd>${TOOLS[t].key}</kbd></button>`).join('')}</nav><div class="inkbox"><div class="pot">${img('inkpot')}<i></i></div></div><aside class="left"></aside><div class="zoom"><button data-a="z+" aria-label="Приблизить">+</button><button data-a="z-" aria-label="Отдалить">−</button></div><div class="kit"></div><div id="mask">${img(hunterImg(m.hunts))}<i></i></div>${gear}${JOY}`);
    game.pen = { x: 120, z: 80, in: false }; setTool('strike'); hud.k = ''; layout(); over.innerHTML = '<circle id="brush" r="4" cx="-99" cy="-99"/>'; if (game.portal) UI.mark(game.portal.x, game.portal.z, 9, 'gold', 60);
  } else { show('walk', `<div id="giant">${img(hunterImg(m.hunts))}</div><div id="fear"></div>${top}<div class="lives"></div><ul class="mates"></ul><div class="home"><div>${img('rose')}<u></u>${game.cry.map(q => `<span class="dir">${stepImg(m.rite, q.i)}</span>`).join('')}<span class="dir flock">${img('ico_paw')}</span></div></div><div id="hold"><i></i></div><div class="kit"></div><div id="mask">${img(hunterImg(m.hunts))}<i></i></div>${gear}${JOY}`); hud.m = ''; }
  // карты партии: ритуал, закон и, если выпало, предательство
  ui.insertAdjacentHTML('beforeend', `<div id="deal">${[`rite_${m.rite}`, `law_${m.law}`, ...(m.spy ? ['card_spy'] : [])].map((n, i) => img(n, '" style="--i:' + i)).join('')}</div>`); const d = $('#deal'); setTimeout(() => d.classList.add('out'), 4600); setTimeout(() => d.remove(), 5400);
  UI.rite(game); UI.lives(game); UI.kit(game); A.music(c ? 'beyond' : 'game'); A.play('start');
}
function setTool(t) { game.tool = t; $$('[data-tool]').forEach(b => b.setAttribute('aria-checked', b.dataset.tool === t)); A.play('tool', { rate: 1 + TOOLS[t].key * .06 }); }
function layout() {
  const w = innerWidth, h = innerHeight, low = h < 500 && w > h, narrow = w < 900 && !low; const pad = scr === 'carto' ? (low ? [70, 34, 62, 4] : narrow ? [6, 92, 6, 96] : [112, 66, 96, 18]) : scr === 'end' ? (low ? [6, 6, w * .42, 6] : narrow ? [6, 10, 6, Math.min(h * .64, 480)] : [24, 24, Math.min(430, w * .35), 24]) : [0, 0, 0, 0];
  stage.fit(pad); const m = stage.map, b = $('#mapback'); Object.assign(b.style, { left: m.x + 'px', top: m.y + 'px', width: m.w + 'px', height: m.h + 'px' }); Object.assign(over.style, { left: m.ox + 'px', top: m.oy + 'px', width: W * m.k + 'px', height: H * m.k + 'px' });
}

// ---------- финал: кто в ком сидел и где ходил ----------
const face = k => img((HEROES.includes(k) ? 'hero_' : 'beast_') + k, 'kind');
function finish(m) {
  endMsg = m; game.over = true; game.stopPen(); A.hush(); A.music(null); const free = m.who.filter(p => p.free).length, c = game.role === 'carto' || game.spy, good = c ? !free : !!free; A.play(good ? 'win' : 'lose'); setTimeout(() => { if (endMsg === m) A.music('menu'); }, 8300);
  finish.t = setTimeout(() => {
    if (endMsg !== m) return; const [ax, az] = m.altar; game.world.altar.x = ax; game.world.altar.z = az; const T = m.tour, last = T.n && T.k >= T.n, best = Math.max(...m.who.map(p => p.s), m.carto?.s ?? 0), crown = p => T.n && best > 0 && p.s === best ? img('ico_crown', 'crown') : '', sum = p => T.n ? `<em>${p.got ? '+' + p.got : ''}</em><strong>${p.s}</strong>` : '', champ = last ? [m.carto, ...m.who].filter(p => p && p.s === best && !p.bot) : [];
    show('end', `<section class="panel res"><h2>${champ.length === 1 ? 'Турнир: ' + esc(champ[0].name) : free ? 'Побег удался' : 'Картограф победил'}</h2><ul class="fates">${m.carto ? `<li class="${free ? 'lost' : 'free'}">${img(hunterImg(m.carto.hunts))}<b>${m.carto.bot ? 'Бот' : esc(m.carto.name)}</b>${crown(m.carto)}${sum(m.carto)}</li>` : ''}${m.who.map(p => `<li class="${p.free ? 'free' : 'dead'} ${p.spy ? 'spy' : ''}">${img('soul' + p.c)}${p.spy ? img('ico_eye', 'mole') : ''}<b>${esc(p.name)}</b>${crown(p)}<span>${p.kinds.slice(-3).map(face).join('')}</span>${sum(p)}</li>`).join('')}</ul><div class="steps ${m.rite}">${upto(m.need).map(i => `<span class="${i < m.n ? 'got' : ''}">${stepImg(m.rite, i)}</span>`).join('')}${law(m.law)}</div><div id="pick"></div><div id="eb"></div></section>${gear}`);
    stage.zoom = 1; stage.pan = [0, 0]; stage.setFlip([0, 0]); stage.mode = 'map'; stage.aims = []; stage.fists = []; game.role = 'end'; game.down = null; game.bird = null; game.pen = null; game.blot = 0; layout();
    m.who.forEach((p, i) => { const t = p.t; if (t.length < 4) return; let d = `M${t[0]} ${t[1]}`; for (let k = 2; k + 3 < t.length; k += 2) d += dist(t[k], t[k + 1], t[k + 2], t[k + 3]) > 25 ? `M${t[k + 2]} ${t[k + 3]}` : `Q${t[k]} ${t[k + 1]} ${(t[k] + t[k + 2]) / 2} ${(t[k + 1] + t[k + 3]) / 2}`; over.insertAdjacentHTML('beforeend', `<path class="halo" d="${d}"/><path class="trail" d="${d}" stroke="${SOUL_COL[p.c]}" style="animation-delay:${i * .25}s" pathLength="1000"/>`); });
    endButtons();
  }, 2600);
}
/** Закон следующей партии выбирает отставший: у него лежат три карты. */
function endButtons() {
  const b = $('#eb'); if (!b) return; const host = lob?.host === game.me, P = lob?.pick, w = P && lob.players.find(p => p.id === P.id); b.innerHTML = (host ? `<button class="btn red big" data-a="again">Ещё раз</button>` : '<button class="btn red big" disabled>Ожидание хозяина</button>') + '<button class="btn ochre" data-a="leave">В меню</button>';
  $('#pick').innerHTML = P && w ? `${lob.players.filter(p => !p.bot).length > 1 ? `<b>${esc(w.name)}</b>` : ''}${P.o.map(l => `<button data-law="${l}" class="${lob.law === l ? 'on' : ''}" ${P.id === game.me ? '' : 'disabled'} aria-label="${l}">${law(l)}</button>`).join('')}` : '';
}

// ---------- события ----------
const zoom = (x, y, f) => { stage.zoomAt(x, y, f); layout(); };
document.addEventListener('click', e => {
  A.unlock(); const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset, act = d.a; if (act || d.seat) A.play('ui_click'); if (d.seat) conn?.send({ k: 'seat', id: d.seat }); if (d.tool) setTool(d.tool); if (d.hunts) { A.play('ui_click'); conn?.send({ k: 'hunts', v: d.hunts }); } if (d.law) { A.play('flip'); conn?.send({ k: 'law', v: d.law }); }
  switch (act) {
    case 'create': go(o => N.online(o)); break; case 'join': go(o => N.online({ ...o, code: d.code })); break;
    case 'solo-carto': case 'solo-soul': go(async o => N.local({ ...o, role: act.slice(5) })); break; case 'spies': conn.send({ k: 'spies', on: !lob.spies }); break;
    case 'sound': soundBox(); break; case 'close': $('dialog')?.close(); break; case 'quit': $('dialog')?.close(); leave(); break; case 'leave': leave(); break; case 'z+': zoom(innerWidth / 2, innerHeight / 2, 1.5); break; case 'z-': zoom(innerWidth / 2, innerHeight / 2, 1 / 1.5); break;
    case 'bot+': conn.send({ k: 'bot', add: 1 }); break; case 'bot-': conn.send({ k: 'bot', add: 0 }); break; case 'start': conn.send({ k: 'start' }); break; case 'again': conn.send({ k: 'again' }); break;
    case 'copy': navigator.clipboard?.writeText(d.link).then(() => { b.textContent = 'Скопировано'; }, () => { prompt('', d.link); }); break;
  }
});
document.addEventListener('input', e => { if (e.target.id === 'nm') { name = e.target.value.trim(); mem('name', name); } if (e.target.dataset.vol) A.setVol(e.target.dataset.vol, +e.target.value); if (e.target.id === 'cd') e.target.value = e.target.value.toUpperCase(); });
document.addEventListener('submit', e => { e.preventDefault(); A.unlock(); const c = $('#cd').value.trim().toUpperCase(); if (c.length === 4) go(o => N.online({ ...o, code: c })); else $('#cd').focus(); });
const roam = () => scr === 'walk' || (scr === 'carto' && !!game.down), DO = { Space: 'act', KeyE: 'jump', KeyQ: 'ping' }, KEY = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', ShiftLeft: 'run', ShiftRight: 'run' };
addEventListener('keydown', e => {
  A.unlock(); if (e.target.tagName === 'INPUT' || e.ctrlKey || e.metaKey || $('dialog')) return;
  if (roam() && KEY[e.code]) { game.keys[KEY[e.code]] = true; e.preventDefault(); } if (roam() && !e.repeat && DO[e.code]) { game[DO[e.code]](); e.preventDefault(); } if (scr === 'carto' && !game.down && /^[1-7]$/.test(e.key)) setTool(toolsOf(game.hunts)[e.key - 1]); if (e.key === 'Escape' && (scr === 'walk' || scr === 'carto')) { e.preventDefault(); setTimeout(soundBox); }
});
addEventListener('keyup', e => { if (KEY[e.code]) game.keys[KEY[e.code]] = false; }); addEventListener('blur', () => { if (game) { game.keys = {}; game.stopPen?.(); } });
const pos = e => stage.toMap(e.clientX, e.clientY); let joyId = null, jx = 0, jy = 0, drag = null; const fingers = new Map();
cv.addEventListener('pointerdown', e => {
  A.unlock(); e.preventDefault(); cv.setPointerCapture(e.pointerId);
  if (scr === 'carto' && !game.down) { fingers.set(e.pointerId, [e.clientX, e.clientY]); if (e.button === 2 || e.button === 1) { drag = [e.clientX, e.clientY]; return; } if (fingers.size === 2) { game.stopPen(); clearTimeout(cv.tap); return; } if (e.pointerType === 'mouse') game.penDown(...pos(e)); else { const p = pos(e); game.penMove(...p, true); cv.tap = setTimeout(() => { if (fingers.size < 2) game.penDown(...p); }, 70); } }
  else if (roam() && e.pointerType !== 'mouse') { joyId = e.pointerId; jx = e.clientX; jy = e.clientY; const j = $('#joy'); if (j) { j.style.left = jx + 'px'; j.style.top = jy + 'px'; j.classList.add('on'); } }
});
addEventListener('pointermove', e => {
  if (scr === 'carto' && game.pen && !game.down) {
    if (drag) { stage.pan[0] += e.clientX - drag[0]; stage.pan[1] += e.clientY - drag[1]; drag = [e.clientX, e.clientY]; layout(); return; }
    if (fingers.has(e.pointerId) && fingers.size === 2) { const o = [...fingers.values()], d0 = dist(...o[0], ...o[1]), cx = (o[0][0] + o[1][0]) / 2, cy = (o[0][1] + o[1][1]) / 2; fingers.set(e.pointerId, [e.clientX, e.clientY]); const q = [...fingers.values()], d1 = dist(...q[0], ...q[1]), nx = (q[0][0] + q[1][0]) / 2, ny = (q[0][1] + q[1][1]) / 2; stage.pan[0] += nx - cx; stage.pan[1] += ny - cy; stage.zoomAt(nx, ny, d1 / Math.max(20, d0)); layout(); return; }
    const [x, z] = pos(e); game.penMove(x, z, e.target === cv && x > -9 && z > -9 && x < W + 9 && z < H + 9);
  }
  if (e.pointerId === joyId) { const dx = (e.clientX - jx) / 52, dy = (e.clientY - jy) / 52, m = Math.max(1, Math.hypot(dx, dy)); game.joy = { x: dx / m, z: dy / m }; const k = $('#joy i'); if (k) k.style.transform = `translate(${dx / m * 40}px,${dy / m * 40}px)`; }
});
const up = e => { fingers.delete(e.pointerId); drag = null; game?.stopPen?.(); if (e.pointerId === joyId) { joyId = null; game.joy = { x: 0, z: 0 }; $('#joy')?.classList.remove('on'); } }; addEventListener('pointerup', up); addEventListener('pointercancel', up); cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('wheel', e => { if (scr !== 'carto' || game.down) return; e.preventDefault(); zoom(e.clientX, e.clientY, Math.exp(-e.deltaY * .0016)); }, { passive: false });
document.addEventListener('pointerdown', e => { if (e.target.closest?.('.run')) game.run = true; const b = e.target.closest?.('[data-do]'); if (b) { e.preventDefault(); A.unlock(); game[b.dataset.do](); } }); addEventListener('pointerup', e => { if (e.target.closest?.('.run') || e.pointerId !== joyId) game && (game.run = false); });
addEventListener('resize', () => { if (stage) { stage.resize(); layout(); } }); addEventListener('beforeunload', () => conn?.close());

// ---------- кадр ----------
let last = performance.now(), hudT = 0;
function hud(dt) {
  hudT -= dt; const f = game.focus(), me = game.self;
  if (scr === 'carto') {
    const p = game.pen, b = $('#brush'); if (p && b) { const [x, z] = stage.turn(p.x, p.z); b.setAttribute('cx', x); b.setAttribute('cy', z); b.setAttribute('r', game.tool === 'strike' ? HUNTERS[game.hunts].r : TOOLS[game.tool].r); b.style.opacity = p.in ? 1 : 0; b.classList.toggle('no', game.tool === 'mount' && game.tired(p.x, p.z, p.x, p.z)); } cv.style.cursor = p?.in && !game.down ? 'none' : ''; $('#fear').style.opacity = game.down ? .5 : 0;
    if (hudT <= 0) { $('.pot i').style.setProperty('--v', clamp(game.ink / INK_MAX, 0, 1)); $('.inkbox').classList.toggle('low', game.ink < HUNTERS[game.hunts].cost); $('[data-tool=strike] .cd').style.setProperty('--v', clamp(game.lock / WRONG_CD, 0, 1)); $('[data-tool=stomp] .cd').style.setProperty('--v', clamp(game.scd / STOMP_CD, 0, 1)); { const own = HUNTERS[game.hunts].own, T = TOOLS[own]; if (T.cd) $(`[data-tool=${own}] .cd`).style.setProperty('--v', clamp(game.own / T.cd, 0, 1)); } $('[data-tool=down]').disabled = game.fell || !!game.portal; const k = game.left + '.' + game.spare; if (k !== hud.k) { hud.k = k; $('.left').innerHTML = upto(game.left).map(() => `<div>${img('soul4')}</div>`).join('') + upto(game.spare).map(() => `<div class="spare">${img('soul4')}</div>`).join(''); } }
  } else cv.style.cursor = '';
  if (roam()) kitStep();
  if ((scr === 'walk' || scr === 'carto') && hudT <= 0) { hudT = .1; const pr = clamp(game.blot / .97, 0, 1), bl = $('.blot'); bl.style.setProperty('--v', pr); bl.classList.toggle('hot', pr > .7 || !!game.portal); }
  if (scr === 'walk') {
    const gi = $('#giant'); gi.style.opacity = stage.gaze.toFixed(3); gi.style.transform = `translate(${(-50 + stage.gx * 16).toFixed(2)}%, ${(-22 * (1 - Math.min(1, stage.gaze * 1.3))).toFixed(2)}%) rotate(${(stage.gx * 4).toFixed(2)}deg)`; $('#fear').style.opacity = (game.near * .9).toFixed(3); body.classList.toggle('night', stage.uni.uDusk.value > .66);
    const hold = $('#hold'), wk = me && !me.st ? me.work : 0; hold.classList.toggle('on', wk > 3); if (f && wk > 3) { const [x, y] = stage.screen(f.rx, stage.sheet.y(f.rx, f.rz) + 1, f.rz); hold.style.transform = `translate(${x | 0}px,${y | 0}px)`; hold.style.setProperty('--v', wk / 100); }
    if (f && me) {   // компас: свободные кристаллы — откуда, алтарь — куда
      const a = game.world.altar, busy = me.carry >= 0, u = $('.home u'), r = $('.home').offsetWidth * .62, aim = (e, x, z, on) => { e.classList.toggle('on', !!on); if (on) { const d = Math.atan2(z - f.rz, x - f.rx); e.style.transform = `translate(${(Math.cos(d) * r).toFixed(1)}px,${(Math.sin(d) * r).toFixed(1)}px) scale(${clamp(1.25 - dist(x, z, f.rx, f.rz) / 190, .55, 1.2).toFixed(2)})`; } };
      u.style.transform = `rotate(${Math.atan2(a.z - f.rz, a.x - f.rx)}rad)`; u.classList.toggle('on', busy || !!game.portal || game.rite === 'herd'); $$('.home .dir:not(.flock)').forEach((e, i) => { const c = game.cry[i], lit = game.rite === 'crystals' ? !c.done && !c.by && c.s !== 3 && !busy : c.s > 0; aim(e, c.x, c.z, lit && !game.portal); e.classList.toggle('ring', c.s === 2 && game.rite === 'bells'); }); const fk = game.flock; aim($('.home .flock'), fk?.x || 0, fk?.z || 0, fk && dist(fk.x, fk.z, f.rx, f.rz) > 14);
      const ms = [...game.who.values()].filter(w => w.id !== game.me), k = ms.map(w => `${w.id}${w.st}${w.carry}`).join() + game.spare + me.st; if (k !== hud.m) { hud.m = k; $('.mates').innerHTML = ms.map(w => `<li class="${w.st > 1 ? w.st === 3 ? 'free' : 'dead' : ''}">${img(w.st === 2 ? 'ico_caw' : 'soul' + w.c)}<b>${esc(w.name)}</b>${w.carry >= 0 ? img('crystal' + w.carry, 'cr') : ''}</li>`).join(''); UI.lives(game); }
    }
    UI.kit(game);
    const seen = new Set(); for (const [eid, pid] of game.tagOf || []) { if (eid === game.mine) continue; const e = game.ents.get(eid), w = game.who.get(pid); if (!e || !w) continue; seen.add(pid); let t = tags.querySelector(`[data-id="${pid}"]`); if (!t) { t = document.createElement('div'); t.dataset.id = pid; t.className = 'tag'; t.innerHTML = '<b></b>'; $('b', t).textContent = w.name; tags.append(t); } const h = { bear: 9.4, heron: 13, wolf: 7.6 }[e.kind] || 7.4, [sx, sy, ok] = stage.screen(e.rx, stage.sheet.y(e.rx, e.rz) + h, e.rz - 2.4); t.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px)`; t.classList.toggle('off', !ok || (f && dist(f.rx, f.rz, e.rx, e.rz) > 29)); } for (const t of [...tags.children]) if (!seen.has(t.dataset.id)) t.remove();
  }
}
/** Откаты на кнопках зверя и отсчёт, пока Картограф на острове. */
function kitStep() {
  const e = game.ents.get(game.body), max = { act: game.bird ? CAW_CD : e ? ABIL[e.kind][0] : 1, jump: game.bird ? LIE_CD : JUMP_CD, ping: PING_CD }, now = { act: game.down ? 0 : game.acd, jump: game.jcd, ping: game.pcd }; $$('[data-do]').forEach(b => { const v = clamp(now[b.dataset.do] / max[b.dataset.do], 0, 1); b.firstElementChild.style.setProperty('--v', v); b.classList.toggle('ready', v <= 0); });
  const m = $('#mask'); if (m) { m.style.setProperty('--v', clamp((game.down ? game.down.t : game.gone) / DOWN_T, 0, 1)); if (game.down) m.classList.add('on'); else if (!game.gone) m.classList.remove('on'); }
}
function frame(dt) { if (!game.on) return; game.update(dt); if (stage.mode !== 'none' && scr !== 'lobby') stage.frame(dt, game); hud(dt); }
function loop(now) { const dt = Math.min(.1, (now - last) / 1000); last = now; frame(dt); if (!window.__hold) requestAnimationFrame(loop); }

(async () => {
  try { let n = 0; const bar = $('#boot b'); await Promise.all([loadGfx(() => { bar.style.width = ++n / 8 * 100 + '%'; }), document.fonts?.load('20px Kurale', 'Кa')]); stage = new Stage(cv); game = new Game(stage, UI); window.__k = { stage, game, frame, get conn() { return conn; }, get lob() { return lob; }, get demo() { return demo; }, UI, A }; menu(); $('#boot').remove(); requestAnimationFrame(t => { last = t; loop(t); }); }
  catch (e) { console.error(e); $('#boot').insertAdjacentHTML('beforeend', `<p>${/WebGL/i.test(e.message) ? 'Нужен WebGL: аппаратное ускорение в браузере выключено' : esc(e.message)}</p>`); }
})();
