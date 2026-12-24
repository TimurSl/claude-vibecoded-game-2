import { TOOLS, TOOL_IDS, HEROES, HERO_NAMES, LANDMARKS, BEASTS, HP, INK_MAX, W, H, clamp, dist, threeWords } from './shared/const.js';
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
let stage, game, conn = null, demo = null, lob = null, scr = '', hero = HEROES.includes(mem('hero')) ? mem('hero') : HEROES[Math.random() * 5 | 0], name = mem('name') || '', endMsg = null, hints = new Set(), bubbles = new Map();

// ---------- то, что игра просит показать ----------
const UI = {
  toast(t, sec = 4) { const e = document.createElement('p'); e.textContent = t; const b = $('#toasts'); b.append(e); while (b.children.length > 2) b.firstChild.remove(); setTimeout(() => e.classList.add('out'), sec * 1000); setTimeout(() => e.remove(), sec * 1000 + 500); },
  flash() { const h = $('#hurt'); h.classList.remove('on'); void h.offsetWidth; h.classList.add('on'); },
  pulse(k) { const e = $('.' + k + 'box'); if (e) { e.classList.remove('pulse'); void e.offsetWidth; e.classList.add('pulse'); } },
  hint(k) { if (hints.has(k)) return; hints.add(k); const t = { beast_bear: 'Медведь не лезет в воду и в горы. Проси реку!', beast_heron: 'Цапля путается в деревьях. Проси лес!', beast_wolf: 'Волки боятся огня. Проси костёр!' }[k]; if (t) UI.toast(t, 5); },
  shards(g) { document.querySelectorAll('.shardbox img').forEach((e, i) => { const s = g.shards[i]; e.className = s?.done ? 'got' : s?.by ? 'held' : ''; }); },
  note(m) {
    const p = game.names.get(m.id) || { name: '?', hero: 'fox' }; bubbles.set(m.id, { t: m.t, until: performance.now() + 5200 }); const box = $('#notes'); if (!box) return;
    const e = document.createElement('article'); e.className = 'note'; e.style.setProperty('--r', (Math.random() * 5 - 2.5).toFixed(1) + 'deg'); e.style.backgroundImage = `url(assets/img/note${Math.random() * 3 | 0}.webp)`; e.innerHTML = `<span class="face" style="background-image:url(assets/img/hero_${p.hero}.webp)"></span><div><b>${esc(p.name)}</b><q>${esc(m.t)}</q></div>`;
    for (const o of box.querySelectorAll('.fresh')) o.classList.remove('fresh'); e.classList.add('fresh'); box.prepend(e); while (box.children.length > 7) box.lastChild.remove();
  },
};

// ---------- сеть ----------
function onmsg(m) {
  if (m.k === 'hi') { game.me = m.id; return; }
  if (m.k === 'no') { leave(); UI.toast(m.why, 5); return; }
  if (m.k === 'lobby') {
    const was = lob; lob = m; game.names = new Map(m.players.map(p => [p.id, p])); if (scr === 'lobby' || m.phase === 'lobby' || (scr === 'menu' && m.phase === 'end')) lobby(); if (was && m.phase !== 'lobby' && scr === 'end') endButtons(); return;
  }
  if (m.k === 'begin') { begin(m); return; }
  if (m.k === 'end') { finish(m); return; }
  game.msg(m);
}
function lost(why) { leave(); UI.toast(why, 6); }
async function go(fn) { stopDemo(); body.classList.add('busy'); try { conn = await fn({ name: name || HERO_NAMES[hero], hero, onmsg, onclose: lost }); game.send = m => conn?.send(m); if (conn.code) history.replaceState(null, '', location.pathname + location.search + '#' + encodeURIComponent(conn.code)); } catch (e) { console.warn(e); leave(); UI.toast(e.message || 'Не получилось соединиться.', 6); } body.classList.remove('busy'); }
function leave() { conn?.close(); conn = null; lob = null; game.clear(); game.on = false; history.replaceState(null, '', location.pathname + location.search); A.hush(); menu(); }

// ---------- меню ----------
function startDemo() {
  if (demo) return; demo = N.attract(m => { if (m.k === 'lobby') game.names = new Map(m.players.map(p => [p.id, p])); else if (m.k === 'begin') { game.begin(m, 'nobody'); game.free = true; game.star = null; } else if (m.k !== 'hi' && m.k !== 'end') { if (m.k === 's' || m.k === 'seg' || m.k === 'fire' || m.k === 'say' || m.k === 'ev') { if (m.k === 's' && m.p) m.p = m.p.filter(q => q[0] !== 'me'); if (m.k === 's') { const c = m.p?.filter(q => q[0] !== 'me'); if (c?.length && !c.some(q => q[0] === game.star)) game.star = c[0][0]; } if (m.k !== 'ev' || !['noink', 'join'].includes(m.e)) game.msg(m); } } });
}
function stopDemo() { demo?.close(); demo = null; game.free = false; game.clear(); }
const quiet = f => (...a) => { if (!demo) f(...a); };
for (const k of ['toast', 'hint', 'flash', 'pulse', 'note', 'shards']) UI[k] = (f => (...a) => (demo && k !== 'toast') || (demo && k === 'toast' && scr === 'menu' && game.free && !a[1]) ? undefined : f(...a))(UI[k]); void quiet;

function show(id, html) { scr = id; body.className = id; ui.innerHTML = html; over.innerHTML = ''; tags.innerHTML = ''; bubbles.clear(); }
const sound = () => `<button class="ghost snd" data-a="sound" aria-label="Звук">Звук</button>`;
function menu() {
  const code = decodeURIComponent(location.hash.slice(1)).toUpperCase(); show('menu', `
  <section class="side">
    <h1>${img('title', 'title', 'Картограф')}</h1>
    <p class="lead">Один рисует карту, и она становится миром. Остальные идут по нему и кричат картографу в три слова.</p>
    <div class="panel who"><div class="pick" role="radiogroup" aria-label="Кто ты">${HEROES.map(h => `<button role="radio" aria-checked="${h === hero}" data-hero="${h}" style="background-image:url(assets/img/hero_${h}.webp)" title="${HERO_NAMES[h]}" aria-label="${HERO_NAMES[h]}"></button>`).join('')}</div>
      <label>Имя <input id="nm" maxlength="16" placeholder="${HERO_NAMES[hero]}" value="${esc(name)}" autocomplete="off"></label></div>
    ${code ? `<button class="btn red big" data-a="join" data-code="${esc(code)}">Войти в комнату ${esc(code)}</button><button class="btn blue" data-a="create">Создать свою</button>` : `<button class="btn red big" data-a="create">Играть с друзьями</button><form class="join" id="jf"><input id="cd" maxlength="4" placeholder="Код комнаты" autocomplete="off" aria-label="Код комнаты"><button class="btn blue">Войти</button></form>`}
    <div class="row"><button class="btn ochre" data-a="solo-carto">Один, рисую</button><button class="btn ochre" data-a="solo-walk">Один, иду</button></div>
    <div class="row links"><button class="ghost" data-a="help">Как играть</button>${sound()}</div>
  </section>`); A.music('menu'); startDemo(); stage.pad = [0, 0, 0, 0];
}
const tile = (b, stop, txt) => `<figure>${img('beast_' + b, 'bst')}<span>${stop.map(s => img('ico_' + s)).join('')}</span><figcaption>${txt}</figcaption></figure>`;
const RULES = `<div class="beasts">${tile('bear', ['river', 'mount'], '<b>Медведь</b> не идёт в воду и горы')}${tile('heron', ['forest'], '<b>Цапля</b> путается в лесу')}${tile('wolf', ['fire', 'mount'], '<b>Волки</b> боятся огня и гор')}</div>`;
function help() {
  dialog(`<h2>Как играть</h2><p>Старую карту доедает Клякса. Верните на алтарь <b>три осколка</b> розы ветров, пока она не сомкнулась.</p>
  <div class="two"><div><h3>${img('quill', 'mini')} Картограф</h3><p>Видит весь остров и крестики, где лежат осколки. Не видит ни друзей, ни зверей. Говорить не может, только рисовать: дорогой показывай путь, рекой и лесом спасай.</p></div>
  <div><h3>${img('raven', 'mini')} Путники</h3><p>Видят зверей и всё вокруг себя, но дальше двадцати шагов лист пуст. Отправляют картографу ворона с запиской: не больше <b>трёх слов</b>. Называйте ориентиры, иначе он не поймёт, где вы.</p></div></div>
  ${RULES}<p class="keys">${touch ? 'Путник: тяни палец по левой половине экрана. Картограф: выбирай инструмент и рисуй пальцем.' : 'Путник: WASD или стрелки, Enter — записка, 1–5 — быстрые крики. Картограф: мышь и клавиши 1–6.'}</p><button class="btn red" data-a="close">Понятно</button>`);
}
function soundBox() { dialog(`<h2>Звук</h2><label class="sl">Музыка <input type="range" min="0" max="1" step=".05" value="${A.vol.mus}" data-vol="mus"></label><label class="sl">Звуки <input type="range" min="0" max="1" step=".05" value="${A.vol.sfx}" data-vol="sfx"></label>${scr === 'walk' || scr === 'carto' ? '<button class="btn blue" data-a="quit">Выйти в меню</button>' : ''}<button class="btn red" data-a="close">Готово</button>`); }
function dialog(html) { $('dialog')?.remove(); const d = document.createElement('dialog'); d.className = 'panel'; d.innerHTML = html; document.body.append(d); d.showModal(); d.addEventListener('close', () => d.remove()); d.addEventListener('click', e => { if (e.target === d) d.close(); }); A.play('ui_open'); }

// ---------- лобби ----------
function lobby() {
  const me = game.me, L = lob, host = L.host === me, link = location.href.split('#')[0] + '#' + encodeURIComponent(L.code), n = L.players.length; const seat = p => `<li class="${p.id === L.carto ? 'car' : ''}"><span class="pic" style="background-image:url(assets/img/hero_${p.hero}.webp)"></span><b>${esc(p.name)}${p.id === me ? ' <i>(ты)</i>' : ''}</b><em>${p.id === L.carto ? 'держит перо' : p.bot ? 'бот' : 'путник'}</em>${p.id !== L.carto && (p.id === me || (p.bot && host)) ? `<button class="ghost" data-seat="${p.id}">${p.id === me ? 'Взять перо' : 'Отдать перо'}</button>` : ''}</li>`;
  const first = scr !== 'lobby'; if (first) { game.clear(); game.names = new Map(L.players.map(p => [p.id, p])); game.me = me; }
  show('lobby', `<section class="panel room"><h2>Экспедиция ${L.level > 1 ? `№ ${L.level}` : 'собирается'}</h2>
    ${L.code ? `<div class="code"><span>Код комнаты</span><strong>${esc(L.code)}</strong><button class="btn blue" data-a="copy" data-link="${esc(link)}">Скопировать ссылку</button></div>` : ''}
    <ul class="seats">${L.players.map(seat).join('')}${Array.from({ length: Math.max(0, 5 - n) }, () => '<li class="empty"><span class="pic"></span><b>свободно</b></li>').join('')}</ul>
    <div class="pick small" role="radiogroup" aria-label="Кто ты">${HEROES.map(h => { const by = L.players.find(p => p.hero === h); return `<button role="radio" aria-checked="${by?.id === me}" ${by && by.id !== me ? 'disabled' : ''} data-lhero="${h}" style="background-image:url(assets/img/hero_${h}.webp)" aria-label="${HERO_NAMES[h]}"></button>`; }).join('')}</div>
    ${host ? `<div class="row"><button class="btn ochre" data-a="bot+" ${n >= 5 ? 'disabled' : ''}>Добавить бота</button><button class="btn ochre" data-a="bot-" ${L.players.some(p => p.bot) ? '' : 'disabled'}>Убрать бота</button></div><button class="btn red big" data-a="start">${n < 2 ? 'Начать с ботом' : 'В путь!'}</button>` : '<p class="wait">Ждём, когда хозяин комнаты скомандует «В путь!»</p>'}
    <div class="row links"><button class="ghost" data-a="help">Как играть</button>${sound()}<button class="ghost" data-a="leave">Выйти</button></div></section>`); A.music('menu');
  if (first && !demo) { /* тихий остров за спиной */ stage.mode = 'none'; }
}

// ---------- партия ----------
const TIP = { mount: 'стена от медведя и волков', river: 'медведь не переплывёт', forest: 'прячет путников, цапля не пройдёт', road: 'путь, мост и тропа сквозь горы', fire: 'пугает волков, лечит, светит', erase: 'стирает всё лишнее' };
function begin(m) {
  endMsg = null; game.free = false; game.begin(m, game.me); const c = m.role === 'carto', isl = game.world.name; const top = `<header class="top"><div class="shardbox">${[0, 1, 2].map(i => img('shard' + i)).join('')}</div><div class="blot" title="Сколько листа съела Клякса"><b></b><span>Клякса</span></div></header>`;
  if (c) {
    show('carto', `${top}<h2 class="isl">${esc(isl)}</h2><nav class="tools" role="radiogroup" aria-label="Инструменты">${TOOL_IDS.map(t => `<button role="radio" data-tool="${t}" title="${TIP[t]}">${img('ico_' + t)}<b>${TOOLS[t].name}</b><kbd>${TOOLS[t].key}</kbd></button>`).join('')}</nav>
      <div class="inkbox"><div class="pot">${img('inkpot')}<i></i></div><b class="inkn"></b></div><aside><h3>Вороны приносят</h3><div id="notes"></div><div class="memo">${['bear:river', 'heron:forest', 'wolf:fire'].map(q => { const [b, s] = q.split(':'); return `<span>${img('beast_' + b)}<i>→</i>${img('ico_' + s)}</span>`; }).join('')}</div></aside><button class="ghost cog" data-a="sound">Звук и выход</button>`); setTool('road'); layout();
    game.pen = { x: 120, z: 80, in: false }; labels();
  } else {
    show('walk', `${top}<div class="hearts">${Array.from({ length: HP }, () => img('heart1')).join('')}</div><div class="inkbox"><div class="pot">${img('inkpot')}<i></i></div><small>чернила<br>картографа</small></div><div class="home"><div>${img('rose')}<u></u></div><small>к алтарю</small></div><div id="notes"></div>
      <div class="say"><div class="fast">${[['bear', 'river'], ['heron', 'forest'], ['wolf', 'fire']].map(([b, t], i) => `<button data-fast="${i}" title="${FAST[i]()}" aria-label="${FAST[i]()}"><kbd>${i + 1}</kbd>${img('beast_' + b)}<i>→</i>${img('ico_' + t)}</button>`).join('')}${[3, 4].map(i => `<button data-fast="${i}"><kbd>${i + 1}</kbd><span></span></button>`).join('')}</div><form id="sf"><input id="tx" maxlength="44" autocomplete="off" placeholder="${touch ? 'Записка: три слова' : 'Enter, записка в три слова'}" aria-label="Записка картографу, до трёх слов"><button class="btn red">Ворон!</button></form><div class="chips" id="chips"></div></div><button class="ghost cog" data-a="sound">Звук и выход</button>${touch ? '<div id="joy"><i></i></div>' : ''}`); chips(); stage.pad = [0, 0, 0, 0];
  }
  UI.shards(game); A.music('game'); A.play('start'); card(c, isl); setTimeout(() => { for (const s of m.said || []) UI.note(s); }, 50);
}
function card(c, isl) { const d = document.createElement('div'); d.id = 'card'; const cr = game.names.get(lob?.carto); d.innerHTML = c ? `<div class="panel"><h2>Ты картограф</h2><p>${esc(isl)}. Осколки лежат под красными крестиками, но друзья этого не знают. Нарисуй им <b>дорогу</b>.</p><p>Ты не увидишь ни их, ни зверей. Читай записки и рисуй быстро.</p>${RULES}<button class="btn red" data-a="card">Беру перо</button></div>` : `<div class="panel"><h2>Ты путник</h2><p>${esc(isl)}. Найдите <b>три осколка</b> и отнесите на алтарь. Где они, знает только ${cr ? esc(cr.name) : 'картограф'}, и сказать он может лишь рисунком. Ищите дороги.</p><p>Попали в беду — пишите: <b>кто</b>, <b>где</b>, <b>что рисовать</b>.</p>${RULES}<button class="btn red" data-a="card">Пошли!</button></div>`; $('#card')?.remove(); ui.append(d); }

const nearest = () => { const h = game.focus(); if (!h || !game.world) return null; return game.world.marks.map(m => [dist(m.x, m.z, h.x, h.z), m]).sort((a, b) => a[0] - b[0])[0]; };
const FAST = [() => 'МЕДВЕДЬ! НУЖНА РЕКА!', () => 'ЦАПЛЯ! РИСУЙ ЛЕС!', () => 'ВОЛКИ! НУЖЕН КОСТЁР!', () => { const n = nearest(); return n && n[0] < 26 ? `МЫ ${LANDMARKS[n[1].kind].where}`.toUpperCase() : 'НЕ ЗНАЮ ГДЕ'; }, () => { const h = game.focus(); return h?.carry >= 0 ? 'НЕСУ! НУЖНА ДОРОГА!' : 'ГДЕ ОСКОЛОК?'; }];
function chips() { const w = ['МЫ', 'Я', 'НУЖЕН', 'НУЖНА', 'СОТРИ', 'МОСТ', 'ДОРОГА', 'РЕКА', 'ЛЕС', 'ГОРЫ', 'КОСТЁР', 'СПАСИ', 'БЫСТРЕЕ', 'НЕ ТУДА', 'СПАСИБО', ...game.world.marks.map(m => LANDMARKS[m.kind].where.toUpperCase())]; $('#chips').innerHTML = w.map(t => `<button type="button" data-chip="${t}">${t}</button>`).join(''); }
function say(t) { t = threeWords(t); if (!t) return; if (performance.now() < (say.cd || 0)) { UI.toast('Ворон ещё не вернулся.', 1.5); return; } say.cd = performance.now() + 2250; game.send({ k: 'say', t }); full = false; const i = $('#tx'); if (i) { i.value = ''; i.blur(); } $('.say')?.classList.remove('open'); }
function setTool(t) { game.tool = t; document.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-checked', b.dataset.tool === t)); A.play('tool', { rate: 1 + TOOLS[t].key * .06 }); }

function layout() {
  const w = innerWidth, h = innerHeight, low = h < 500 && w > h, narrow = w < 900 && !low; const pad = low && scr !== 'walk' ? (scr === 'carto' ? [82, 40, 196, 4] : scr === 'end' ? [6, 6, w * .42, 6] : [0, 0, 0, 0]) : scr === 'carto' ? (narrow ? [6, 92, 6, 178] : [118, 66, Math.min(330, w * .235), 18]) : scr === 'end' ? (narrow ? [6, 10, 6, h * .5] : [24, 24, Math.min(430, w * .34), 24]) : [0, 0, 0, 0]; stage.fit(pad); const m = stage.map, b = $('#mapback'); Object.assign(b.style, { left: m.x + 'px', top: m.y + 'px', width: m.w + 'px', height: m.h + 'px' }); Object.assign(over.style, { left: m.ox + 'px', top: m.oy + 'px', width: W * m.k + 'px', height: H * m.k + 'px' });
}
function labels() { over.innerHTML = game.world.marks.map(m => `<text x="${m.x}" y="${m.z + 6.4}">${LANDMARKS[m.kind].name}</text>`).join('') + `<text x="${game.world.altar.x}" y="${game.world.altar.z + 7.6}">Алтарь</text><circle id="brush" r="4" cx="-99" cy="-99"/>`; }

// ---------- финал: показать всем, что вышло ----------
function finish(m) {
  endMsg = m; game.over = true; game.stopPen(); A.hush(); A.music(null); A.play(m.win ? 'win' : 'lose'); if (m.win) game.blot = 0; setTimeout(() => { if (endMsg === m) A.music('menu'); }, m.win ? 8500 : 8000);
  setTimeout(() => {
    if (endMsg !== m) return; m.shards.forEach(s => Object.assign(game.shards[s.i], s)); const why = { blot: 'Клякса сомкнулась над алтарём.', alone: 'Путников не осталось.', quit: 'Экспедицию свернули.' }[m.why] || ''; const mm = s => `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`, st = m.stat;
    show('end', `<section class="panel res"><h2>${m.win ? 'Карта спасена!' : 'Лист пропал'}</h2><p>${m.win ? `${esc(m.name)} снова на месте. Вот как вы его прошли.` : `${why} Осколков донесли: ${m.n} из 3.`}</p>
      <dl><div><dt>Время</dt><dd>${mm(m.time)}</dd></div><div><dt>Чернил пролито</dt><dd>${st.ink}</dd></div><div><dt>Воронов послано</dt><dd>${st.notes}</dd></div><div><dt>Зверей обмануто</dt><dd>${st.foiled}</dd></div><div><dt>Получили по шапке</dt><dd>${st.hits}</dd></div></dl>
      <ul class="trails">${m.trails.map(t => `<li><i style="background:${HERO_COL[t.hero]}"></i>${esc(t.name)}: ${t.km} шагов</li>`).join('')}</ul><div id="eb"></div></section>`);
    stage.mode = 'map'; game.role = 'end'; layout(); labels();
    m.trails.forEach((t, i) => { if (t.t.length < 4) return; let d = `M${t.t[0]} ${t.t[1]}`; for (let k = 2; k + 3 < t.t.length; k += 2) d += `Q${t.t[k]} ${t.t[k + 1]} ${(t.t[k] + t.t[k + 2]) / 2} ${(t.t[k + 1] + t.t[k + 3]) / 2}`; over.insertAdjacentHTML('beforeend', `<path class="halo" d="${d}"/><path class="trail" d="${d}" stroke="${HERO_COL[t.hero]}" style="animation-delay:${i * .25}s" pathLength="1000"/>`); });
    const used = []; for (const s of m.said.slice().reverse()) { if (used.length > 9 || used.some(u => dist(u[0], u[1], s.x, s.z) < 21)) continue; used.push([s.x, s.z]); const e = document.createElement('q'); e.textContent = s.t; e.style.left = stage.map.ox + s.x * stage.map.k + 'px'; e.style.top = stage.map.oy + s.z * stage.map.k + 'px'; e.style.animationDelay = 1 + used.length * .16 + 's'; tags.append(e); }
    endButtons();
  }, m.win ? 2600 : 1600);
}
function endButtons() { const b = $('#eb'); if (!b) return; const solo = conn?.kind === 'local', host = lob?.host === game.me; b.innerHTML = (solo ? `<button class="btn red big" data-a="resolo">Ещё раз</button><button class="btn blue" data-a="swap">Сменить роль</button>` : host ? `<button class="btn red big" data-a="again">Ещё раз, перо другому</button>` : '<p class="wait">Хозяин комнаты решает, идём ли снова.</p>') + '<button class="ghost" data-a="leave">В меню</button>'; }

// ---------- события ----------
let soloRole = 'carto';
document.addEventListener('click', e => {
  A.unlock(); const b = e.target.closest('button'); if (!b) return; const d = b.dataset, act = d.a; if (act || d.hero || d.lhero || d.seat) A.play('ui_click');
  if (d.hero) { hero = d.hero; mem('hero', hero); document.querySelectorAll('[data-hero]').forEach(x => x.setAttribute('aria-checked', x === b)); $('#nm').placeholder = HERO_NAMES[hero]; }
  if (d.lhero) { hero = d.lhero; mem('hero', hero); conn?.send({ k: 'hero', hero }); }
  if (d.seat) conn?.send({ k: 'seat', id: d.seat }); if (d.tool) setTool(d.tool); if (d.chip) { const i = $('#tx'), v = (i.value.trim() + ' ' + d.chip).trim(); if (v.split(/\s+/).length <= 3) { i.value = v; if (v.split(/\s+/).length === 3 && touch) say(v); } else UI.toast('Только три слова!', 1.4); if (!touch) i.focus(); } if (d.fast) say(FAST[+d.fast]());
  switch (act) {
    case 'create': go(o => N.online(o)); break; case 'join': go(o => N.online({ ...o, code: d.code })); break;
    case 'solo-carto': soloRole = 'carto'; go(async o => N.local({ ...o, role: 'carto' })); break; case 'solo-walk': soloRole = 'walker'; go(async o => N.local({ ...o, role: 'walker' })); break;
    case 'resolo': case 'swap': if (act === 'swap') soloRole = soloRole === 'carto' ? 'walker' : 'carto'; conn?.close(); go(async o => N.local({ ...o, role: soloRole })); break;
    case 'help': help(); break; case 'sound': soundBox(); break; case 'close': $('dialog')?.close(); break; case 'card': $('#card')?.remove(); cv.focus?.(); break; case 'quit': $('dialog')?.close(); leave(); break; case 'leave': leave(); break;
    case 'bot+': conn.send({ k: 'bot', add: 1 }); break; case 'bot-': conn.send({ k: 'bot', add: 0 }); break; case 'start': conn.send({ k: 'start' }); break; case 'again': conn.send({ k: 'again' }); break;
    case 'copy': navigator.clipboard?.writeText(d.link).then(() => { b.textContent = 'Скопировано!'; }, () => { prompt('Ссылка на комнату:', d.link); }); break;
  }
});
document.addEventListener('input', e => { if (e.target.id === 'nm') { name = e.target.value.trim(); mem('name', name); } if (e.target.dataset.vol) A.setVol(e.target.dataset.vol, +e.target.value); if (e.target.id === 'tx') { const w = e.target.value.trimStart().split(/\s+/); if (w.length > 3) { e.target.value = w.slice(0, 3).join(' '); full = true; } } if (e.target.id === 'cd') e.target.value = e.target.value.toUpperCase(); });
let full = false;       // четвёртое слово просто не печатается
document.addEventListener('beforeinput', e => { if (e.target.id !== 'tx') return; if (!e.data) { full = false; return; } if (e.inputType !== 'insertText') return; const v = e.target.value.trim(), three = v && v.split(/\s+/).length >= 3; if (full && three && e.target.selectionStart === e.target.selectionEnd) { e.preventDefault(); return; } full = false; if (three && /^\s$/.test(e.data)) { e.preventDefault(); full = true; UI.toast('Только три слова!', 1.4); } });
document.addEventListener('submit', e => { e.preventDefault(); A.unlock(); if (e.target.id === 'jf') { const c = $('#cd').value.trim().toUpperCase(); if (c.length === 4) go(o => N.online({ ...o, code: c })); else UI.toast('Код из четырёх букв.', 2); } if (e.target.id === 'sf') say($('#tx').value); });
document.addEventListener('focusin', e => { if (e.target.id === 'tx') { $('.say').classList.add('open'); game.keys = {}; } });
document.addEventListener('focusout', e => { if (e.target.id === 'tx') setTimeout(() => { if (document.activeElement?.id !== 'tx' && !document.activeElement?.dataset?.chip) $('.say')?.classList.remove('open'); }, 180); });
const KEY = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' };
addEventListener('keydown', e => {
  A.unlock(); const typing = e.target.tagName === 'INPUT'; if (e.key === 'Escape' && typing) { e.target.blur(); return; } if ($('#card') && (e.key === 'Enter' || e.key === ' ')) { $('#card').remove(); e.preventDefault(); return; } if (typing || e.ctrlKey || e.metaKey || $('dialog')) return;
  if (scr === 'walk') { if (KEY[e.code]) { game.keys[KEY[e.code]] = true; e.preventDefault(); if ($('#card')) $('#card').remove(); } if (e.key === 'Enter') { $('#tx').focus(); e.preventDefault(); } if (/^[1-5]$/.test(e.key)) say(FAST[e.key - 1]()); }
  if (scr === 'carto' && /^[1-6]$/.test(e.key)) setTool(TOOL_IDS[e.key - 1]);
});
addEventListener('keyup', e => { if (KEY[e.code]) game.keys[KEY[e.code]] = false; }); addEventListener('blur', () => { if (game) { game.keys = {}; game.stopPen?.(); } });
const pos = e => stage.toMap(e.clientX, e.clientY); let joyId = null, jx = 0, jy = 0;
cv.addEventListener('pointerdown', e => { A.unlock(); if (document.activeElement?.id === 'tx') document.activeElement.blur(); if (scr === 'carto') { cv.setPointerCapture(e.pointerId); game.penDown(...pos(e)); } else if (scr === 'walk' && e.pointerType !== 'mouse') { joyId = e.pointerId; jx = e.clientX; jy = e.clientY; const j = $('#joy'); if (j) { j.style.left = jx + 'px'; j.style.top = jy + 'px'; j.classList.add('on'); } cv.setPointerCapture(e.pointerId); } e.preventDefault(); });
addEventListener('pointermove', e => { if (scr === 'carto' && game.pen) { const [x, z] = pos(e); game.penMove(x, z, e.target === cv && x > -9 && z > -9 && x < W + 9 && z < H + 9); } if (e.pointerId === joyId) { const dx = (e.clientX - jx) / 52, dy = (e.clientY - jy) / 52, m = Math.max(1, Math.hypot(dx, dy)); game.joy = { x: dx / m, z: dy / m }; const k = $('#joy i'); if (k) k.style.transform = `translate(${dx / m * 40}px,${dy / m * 40}px)`; } });
const up = e => { game?.stopPen?.(); if (e.pointerId === joyId) { joyId = null; game.joy = { x: 0, z: 0 }; $('#joy')?.classList.remove('on'); } }; addEventListener('pointerup', up); addEventListener('pointercancel', up); cv.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('resize', () => { if (!stage) return; stage.resize(); layout(); if (scr === 'end') tags.innerHTML = ''; });
addEventListener('beforeunload', () => conn?.close());

// ---------- кадр ----------
let last = performance.now(), hudT = 0;
function hud(dt) {
  hudT -= dt; const h = game.focus();
  if (scr === 'carto') { const p = game.pen, b = $('#brush'); if (p && b) { b.setAttribute('cx', p.x); b.setAttribute('cy', p.z); b.setAttribute('r', TOOLS[game.tool].stamp ? 3 : TOOLS[game.tool].r); b.style.opacity = p.in ? 1 : 0; } cv.style.cursor = p?.in ? 'none' : ''; } else cv.style.cursor = '';
  if ((scr === 'walk' || scr === 'carto') && hudT <= 0) {
    hudT = .1; const i = $('.pot i'); if (i) i.style.setProperty('--v', clamp(game.ink / INK_MAX, 0, 1)); const n = $('.inkn'); if (n) n.textContent = Math.max(0, Math.round(game.ink)); $('.inkbox')?.classList.toggle('low', game.ink < 18); const pr = clamp(game.blot / .97, 0, 1), bl = $('.blot'); bl.style.setProperty('--v', pr); bl.classList.toggle('hot', pr > .7); body.classList.toggle('night', stage.uni.uDusk.value > .66);
    if (h) { document.querySelectorAll('.hearts img').forEach((e, k) => { const s = `assets/img/heart${k < h.hp ? 1 : 0}.webp`; if (e.getAttribute('src') !== s) e.setAttribute('src', s); }); const a = game.world.altar; $('.home u').style.transform = `rotate(${Math.atan2(a.z - h.z, a.x - h.x)}rad)`; $('.home').classList.toggle('near', dist(a.x, a.z, h.x, h.z) < 14); document.querySelectorAll('[data-fast] span').forEach((e, k) => { const t = FAST[k + 3](); if (e.textContent !== t) e.textContent = t; }); }
  }
  if (scr === 'walk' || (scr === 'menu' && game.free)) {   // имена и реплики над головами
    const now = performance.now(), seen = new Set(); for (const e of game.heroes.values()) { if (e.x < -20) continue; seen.add(e.id); let t = tags.querySelector(`[data-id="${e.id}"]`); if (!t) { t = document.createElement('div'); t.dataset.id = e.id; t.className = 'tag'; t.innerHTML = '<q></q><b></b><i></i>'; $('b', t).textContent = game.name(e.id); tags.append(t); } const y = stage.sheet.y(e.rx, e.rz), [sx, sy, ok] = stage.screen(e.rx, y + 5.4, e.rz - 2.4), bb = bubbles.get(e.id), on = bb && bb.until > now, far = h && !game.free && dist(h.rx, h.rz, e.rx, e.rz) > 27; t.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px)`; t.classList.toggle('me', e.id === game.me); t.classList.toggle('off', !ok || (far && !on)); const q = $('q', t); if (on && q.textContent !== bb.t) q.textContent = bb.t; t.classList.toggle('talk', !!on); t.classList.toggle('down', e.down); $('i', t).style.setProperty('--v', (e.help || 0) / 100); } for (const t of [...tags.children]) if (!seen.has(t.dataset.id)) t.remove();
  }
}
function loop(now) { const dt = Math.min(.1, (now - last) / 1000); last = now; if (game.on) { game.update(dt); if (stage.mode !== 'none' && scr !== 'lobby') stage.frame(dt, game); hud(dt); } if (!window.__hold) requestAnimationFrame(loop); }

(async () => {
  try { let n = 0; const bar = $('#boot b'); await Promise.all([loadGfx(() => { bar.style.width = ++n / 8 * 100 + '%'; }), document.fonts?.load('20px Kurale', 'Кa'), document.fonts?.load('700 20px Caveat', 'Кa')]); stage = new Stage(cv); game = new Game(stage, UI); window.__k = { stage, game, get conn() { return conn; }, get lob() { return lob; }, UI, A }; menu(); $('#boot').remove(); requestAnimationFrame(t => { last = t; loop(t); }); }
  catch (e) { console.error(e); $('#boot p').textContent = /WebGL/i.test(e.message) ? 'Браузеру не хватает WebGL. Включи аппаратное ускорение или попробуй другой браузер.' : 'Не получилось открыть карту: ' + e.message; }
})();
