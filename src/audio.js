// Звук: живые инструменты и фолей. Музыка дороги и погони идёт в одной сетке, погоня подмешивается по опасности.
const LEN = { menu: 32 * 3 * 60 / 104, travel: 80, danger: 80, beyond: 80 };
const ONE = 'ui_click ui_open tool deny mount river erase step0 step1 step2 wade0 wade1 start tick win lose aim stab raise slam soul_out soul_in wrong take place chime portal escape heart bell roar fly ball clink leap dig howl fake tongue jump caw mark clean herd wink down up bite flip flock trap snap lure puff'.split(' ');
const LOOPS = ['quill_loop', 'wild_loop', 'water_loop', 'blot_loop', 'rain_loop'];
let ctx, master, mus, sfx, buf = {}, tracks = {}, loops = {}, cur = null, last = {}; const load = k => fetch(`assets/audio/${k}.mp3`).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)).then(b => { buf[k] = b; }).catch(() => { });
const get = (k, d) => { try { const v = localStorage.getItem('kartograf.' + k); return v === null ? d : +v; } catch { return d; } };
const put = (k, v) => { try { localStorage.setItem('kartograf.' + k, v); } catch { } };
export const vol = { mus: get('mus', .6), sfx: get('sfx', .8) };
export function setVol(k, v) { vol[k] = v; put(k, v); if (ctx) (k === 'mus' ? mus : sfx).gain.setTargetAtTime(v * v, ctx.currentTime, .05); }

export function unlock() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ctx = new C(); master = ctx.createDynamicsCompressor(); master.threshold.value = -14; master.ratio.value = 3; master.connect(ctx.destination); mus = ctx.createGain(); sfx = ctx.createGain(); mus.gain.value = vol.mus ** 2; sfx.gain.value = vol.sfx ** 2; mus.connect(master); sfx.connect(master);
  const want = cur; cur = null; ONE.forEach(load); Promise.all([load('menu'), ...LOOPS.map(load)]).then(() => { if (want) music(want); }); Promise.all(['travel', 'danger', 'beyond'].map(load)).then(() => { if ((cur === 'game' || cur === 'beyond') && !tracks.travel) { const k = cur; cur = null; music(k); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && ctx.state === 'suspended') ctx.resume(); });
}
function start(k, v, at) { const b = buf[k]; if (!b) return null; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = true; if (LEN[k]) { const off = b.duration - LEN[k] > .02 ? 1105 / 44100 : 0; s.loopStart = off; s.loopEnd = off + LEN[k]; } g.gain.value = 0; g.gain.setTargetAtTime(v, at, .5); s.connect(g); g.connect(mus); s.start(at, s.loopStart || 0); return { s, g, v }; }
export function music(k) {
  if (cur === k) return; cur = k; if (!ctx) return; const t = ctx.currentTime; for (const n of Object.keys(tracks)) { const q = tracks[n]; q.g.gain.setTargetAtTime(0, t, .45); q.s.stop(t + 2.6); } tracks = {};
  if (k === 'menu') { const q = start('menu', .95, t + .1); if (q) tracks.menu = q; else if (buf.travel === undefined) cur = k; }
  if (k === 'game' || k === 'beyond') { const a = start(k === 'game' ? 'travel' : 'beyond', .85, t + .15), b = start('danger', 0, t + .15); if (a) tracks.travel = a; if (b) tracks.danger = b; }
}
export function danger(v) { if (!ctx || !tracks.danger) return; const t = ctx.currentTime; tracks.danger.g.gain.setTargetAtTime(v * .95, t, v > tracks.danger.v ? .35 : 1.4); tracks.danger.v = v; tracks.travel?.g.gain.setTargetAtTime(.85 - v * .4, t, .6); }
export function duck(sec = 3) { if (!ctx) return; const t = ctx.currentTime; for (const q of Object.values(tracks)) { q.g.gain.cancelScheduledValues(t); q.g.gain.setTargetAtTime(.12, t, .1); } setTimeout(() => { if (tracks.travel) { tracks.travel.g.gain.setTargetAtTime(.85, ctx.currentTime, .8); } if (tracks.menu) tracks.menu.g.gain.setTargetAtTime(.95, ctx.currentTime, .8); }, sec * 1000); }
/** o: {v — громкость, pan −1…1, rate, gap — не чаще, с} */
export function play(k, o = {}) { if (!ctx || !buf[k] || ctx.state !== 'running') return; const t = ctx.currentTime; if (o.gap && t - (last[k] || -9) < o.gap) return; last[k] = t; if (o.v !== undefined && o.v < .02) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf[k]; s.playbackRate.value = o.rate || 1; g.gain.value = o.v ?? 1; s.connect(g); if (o.pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, o.pan)); g.connect(p); p.connect(sfx); } else g.connect(sfx); s.start(); }
export function loop(k, v) { if (!ctx) return; let q = loops[k]; if (!q) { if (v < .01 || !buf[k + '_loop']) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf[k + '_loop']; s.loop = true; s.loopEnd = s.buffer.duration - .04; s.loopStart = .02; g.gain.value = 0; s.connect(g); g.connect(sfx); s.start(); q = loops[k] = { s, g, v: 0 }; } if (Math.abs(q.v - v) > .01) { q.v = v; q.g.gain.setTargetAtTime(v, ctx.currentTime, v > .2 && k === 'quill' ? .03 : .12); } }
export function hush() { for (const k of Object.keys(loops)) loop(k, 0); }
