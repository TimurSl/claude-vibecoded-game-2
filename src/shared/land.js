// Лист карты как сетка 240×160: рисование, проходимость, поиск пути, рождение острова.
import { W, H, MEADOW, WATER, MOUNT, FOREST, TOOLS, LANDMARKS, SIGNS, CRYSTALS, CLEAR_R, MOUNT_BUILD, MOUNT_REST, MOUNT_NEAR, rng, vnoise, clamp, dist } from './const.js';

export class Land {
  constructor() {
    this.type = new Uint8Array(W * H);
    this.road = new Uint8Array(W * H);
    this.keep = new Uint8Array(W * H);        // 1 — священные места: ни гор, ни рек, ни леса; 2 — только без гор
    this.born = new Int32Array(W * H);        // номер мазка, поставившего здесь гору; 0 — гора природная или её нет
    this.under = new Uint8Array(W * H);       // что было под нарисованной горой
    this.hills = new Map();                   // номер мазка → { box, sid }
    this.fall = new Float32Array(W * H);      // когда Клякса дойдёт до клетки (0 — край, 1 — алтарь)
    this.ver = 0;
  }
  idx(x, z) { const i = x | 0, j = z | 0; return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i; }
  at(x, z) { const i = this.idx(x, z); return i < 0 ? MOUNT : this.type[i]; }
  roadAt(x, z) { const i = this.idx(x, z); return i >= 0 && this.road[i] === 1; }
  fallAt(x, z) { const i = this.idx(x, z); return i < 0 ? -1 : this.fall[i]; }
  inBlot(x, z, p) { return this.fallAt(x, z) < p; }

  /** Клетки под мазком, которые он изменит. Возвращает прямоугольник мазка. */
  cells(tool, x0, z0, x1, z1, blot, fn) {
    const T = TOOLS[tool], r = T.r, i0 = clamp(Math.floor(Math.min(x0, x1) - r - 1), 0, W - 1), i1 = clamp(Math.ceil(Math.max(x0, x1) + r + 1), 0, W - 1), j0 = clamp(Math.floor(Math.min(z0, z1) - r - 1), 0, H - 1), j1 = clamp(Math.ceil(Math.max(z0, z1) + r + 1), 0, H - 1);
    const dx = x1 - x0, dz = z1 - z0, L = dx * dx + dz * dz;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = i + .5, pz = j + .5, t = L ? clamp(((px - x0) * dx + (pz - z0) * dz) / L, 0, 1) : 0, d = Math.hypot(px - x0 - dx * t, pz - z0 - dz * t);
      if (d > r * (.86 + .28 * vnoise(px * .35, pz * .35, 9))) continue;
      const k = j * W + i, ty = this.type[k], rd = this.road[k]; if (this.fall[k] < blot) continue;
      if (tool === 'erase') { if (ty || rd) fn(k, ty); continue; }
      if (this.keep[k] === 1 || (this.keep[k] && T.type === MOUNT)) continue;
      if (tool === 'forest' && (ty === WATER || ty === MOUNT || rd)) continue;
      if (ty !== T.type || rd || this.born[k]) fn(k, ty);
    }
    return [i0, j0, i1, j1];
  }
  /** Мазок-отрезок. Возвращает затронутый прямоугольник или null. Гора с номером id потом осыплется, без номера стоит вечно. */
  seg(tool, x0, z0, x1, z1, blot = -1, id = 0, sid = 0) {
    const T = TOOLS[tool]; if (!T || T.stamp) return null; const hill = T.type === MOUNT; let hit = false;
    const box = this.cells(tool, x0, z0, x1, z1, blot, (k, ty) => { if (hill && id && ty !== MOUNT) this.under[k] = ty; this.type[k] = T.type || MEADOW; this.road[k] = 0; this.born[k] = hill ? id : 0; hit = true; });
    if (!hit) return null; if (hill && id) this.hills.set(id, { box, sid }); this.ver++; return box;
  }
  /** Величина мазка в «шагах»: длина, но не меньше закрашенной площади. Иначе гора в один тап выходит даром. */
  size(tool, x0, z0, x1, z1, blot = -1, sid = 0) {
    let n = 0, hit = false; this.cells(tool, x0, z0, x1, z1, blot, k => { hit = true; if (!this.born[k] || this.hills.get(this.born[k])?.sid !== sid) n++; });
    const len = Math.max(.12, dist(x0, z0, x1, z1)); return hit ? Math.max(len, n / (2 * TOOLS[tool].r)) : len * .4;
  }
  back(k) { this.type[k] = this.under[k]; this.born[k] = 0; }
  /** Нарисованные горы осыпаются: под ними снова то, что было. */
  melt(ids) {
    let box = null; for (const id of ids) { const h = this.hills.get(id); if (!h) continue; this.hills.delete(id); const [i0, j0, i1, j1] = h.box; let hit = false; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * W + i; if (this.born[k] === id) { this.back(k); hit = true; } } if (hit) box = box ? [Math.min(box[0], i0), Math.min(box[1], j0), Math.max(box[2], i1), Math.max(box[3], j1)] : h.box; }
    if (box) this.ver++; return box;
  }
  /** Портал открыт: вокруг алтаря нарисованные горы рушатся и больше не растут, замуровать выход нельзя. */
  hold(x, z) {
    const R = CLEAR_R, i0 = Math.max(0, x - R | 0), i1 = Math.min(W - 1, x + R | 0), j0 = Math.max(0, z - R | 0), j1 = Math.min(H - 1, z + R | 0);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (dist(i + .5, j + .5, x, z) < R) { const k = j * W + i; if (!this.keep[k]) this.keep[k] = 2; if (this.born[k]) this.back(k); } this.ver++; return [i0, j0, i1, j1];
  }
  /** Медведь проламывает горы. */
  crush(x, z, R) {
    const i0 = Math.max(0, x - R | 0), i1 = Math.min(W - 1, x + R | 0), j0 = Math.max(0, z - R | 0), j1 = Math.min(H - 1, z + R | 0); let hit = false;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * W + i; if (this.type[k] !== MOUNT || dist(i + .5, j + .5, x, z) > R) continue; if (this.born[k]) this.back(k); else this.type[k] = MEADOW; hit = true; } if (hit) this.ver++; return hit ? [i0, j0, i1, j1] : null;
  }
  /** Запись из журнала комнаты: мазок, осыпание, пролом или расчистка у алтаря. */
  play([op, p, sid, id], blot = -1) {
    if (op === 'crush') return this.crush(p[0], p[1], p[2]);
    if (op === 'melt') return this.melt(p); if (op === 'hold') return this.hold(p[0], p[1]);
    let box = null; for (let i = 0; i + 3 < p.length; i += 2) { const b = this.seg(op, p[i], p[i + 1], p[i + 2], p[i + 3], blot, id, sid); if (b) box = box ? [Math.min(box[0], b[0]), Math.min(box[1], b[1]), Math.max(box[2], b[2]), Math.max(box[3], b[3])] : b; } return box;
  }
  /** Ближайшая точка, где стоять можно. */
  free(x, z, ok) {
    if (ok(x, z)) return [x, z];
    for (let r = 1; r < 40; r += 1) for (let a = 0; a < 16; a++) { const px = x + Math.cos(a / 16 * 6.283) * r, pz = z + Math.sin(a / 16 * 6.283) * r; if (px > 2 && pz > 2 && px < W - 2 && pz < H - 2 && ok(px, pz)) return [px, pz]; }
    return [x, z];
  }
  solid(x, z) { const i = this.idx(x, z); return i < 0 || (this.type[i] === MOUNT && !this.road[i]); }

  /** Шаг путника со скольжением вдоль гор. */
  walk(p, vx, vz, dt) {
    const i = this.idx(p.x, p.z); let k = 1;
    if (i >= 0) { const t = this.type[i], rd = this.road[i]; k = rd ? 1.38 : t === WATER ? .44 : t === FOREST ? .82 : 1; }
    const nx = clamp(p.x + vx * k * dt, 1.5, W - 1.5), nz = clamp(p.z + vz * k * dt, 1.5, H - 1.5), R = .9;
    const bad = (x, z) => this.solid(x - R, z - R) || this.solid(x + R, z - R) || this.solid(x - R, z + R) || this.solid(x + R, z + R);
    if (bad(p.x, p.z)) { p.x = nx; p.z = nz; }        // уже внутри скалы: разберёмся подбросом
    else if (!bad(nx, nz)) { p.x = nx; p.z = nz; } else if (!bad(nx, p.z)) p.x = nx; else if (!bad(p.x, nz)) p.z = nz;
    return k;
  }
}

/** Отдыхает ли земля под мазком. peaks — недавние горы [{ t, q: [x0, z0, x1, z1] }]. Так одно место нельзя держать под горами вечно. */
export function resting(peaks, now, [x0, z0, x1, z1], slack = 0) {
  const far = (x, z, [a, b, c, d]) => { const u = c - a, v = d - b, L = u * u + v * v, t = L ? clamp(((x - a) * u + (z - b) * v) / L, 0, 1) : 0; return dist(x, z, a + u * t, b + v * t); };
  return peaks.some(p => { const age = now - p.t; return age > MOUNT_BUILD + slack && age < MOUNT_REST - slack && Math.min(far(x0, z0, p.q), far(x1, z1, p.q)) < MOUNT_NEAR; });
}

const CS = 2, CW = W / CS, CH = H / CS, CN = CW * CH;
const G = new Float32Array(CN), CAME = new Int32Array(CN), MARK = new Uint32Array(CN), HEAPK = new Float32Array(CN * 8), HEAPV = new Int32Array(CN * 8); let mark = 1;
/** A* по клеткам 2×2. cost(cell) → множитель или 0, если нельзя. Возвращает {path, ok}. */
export function findPath(land, x0, z0, x1, z1, cost, limit = 3200) {
  const c = (x, z) => clamp(z / CS | 0, 0, CH - 1) * CW + clamp(x / CS | 0, 0, CW - 1), s = c(x0, z0), e = c(x1, z1), ex = e % CW, ez = e / CW | 0; mark++;
  let n = 0; const push = (k, v) => { let i = n++; while (i > 0) { const p = (i - 1) >> 1; if (HEAPK[p] <= k) break; HEAPK[i] = HEAPK[p]; HEAPV[i] = HEAPV[p]; i = p; } HEAPK[i] = k; HEAPV[i] = v; };
  const pop = () => { const v = HEAPV[0], k = HEAPK[--n], w = HEAPV[n]; let i = 0; for (; ;) { let q = i * 2 + 1; if (q >= n) break; if (q + 1 < n && HEAPK[q + 1] < HEAPK[q]) q++; if (HEAPK[q] >= k) break; HEAPK[i] = HEAPK[q]; HEAPV[i] = HEAPV[q]; i = q; } HEAPK[i] = k; HEAPV[i] = w; return v; };
  const h = v => { const dx = Math.abs(v % CW - ex), dz = Math.abs((v / CW | 0) - ez); return Math.max(dx, dz) + .41 * Math.min(dx, dz); };
  G[s] = 0; MARK[s] = mark; CAME[s] = -1; push(h(s), s); let best = s, bh = h(s), it = 0, found = false;
  while (n && it++ < limit) {
    const v = pop(); if (v === e) { best = v; found = true; break; }
    const hv = h(v); if (hv < bh) { bh = hv; best = v; }
    const vx = v % CW, vz = v / CW | 0;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue; const a = vx + dx, b = vz + dz; if (a < 0 || b < 0 || a >= CW || b >= CH) continue;
      const u = b * CW + a, k = cost(u); if (!k) continue; if (dx && dz && (!cost(vz * CW + a) || !cost(b * CW + vx))) continue;
      const g = G[v] + k * (dx && dz ? 1.41 : 1); if (MARK[u] !== mark || g < G[u] - 1e-4) { MARK[u] = mark; G[u] = g; CAME[u] = v; push(g + h(u), u); }
    }
  }
  const path = []; for (let v = best; v >= 0; v = CAME[v]) path.push([(v % CW + .5) * CS, ((v / CW | 0) + .5) * CS]); path.reverse();
  return { path, ok: found, len: G[best] * CS };
}
/** Тип клетки 2×2 для поиска пути: берём самое непроходимое из четырёх. */
export function coarse(land, fn) { return u => { const i = (u % CW) * CS, j = (u / CW | 0) * CS; let m = 0, bad = 0; for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { const k = (j + b) * W + i + a, c = fn(land.type[k], land.road[k], k); if (!c) bad++; else m += c; } return bad > 1 ? 0 : m / (4 - bad); }; }

/** Рождение острова из зерна. Одинаково у всех. */
export function makeWorld(seed) {
  const r = rng(seed * 7919 + 13), L = new Land(), altar = { x: r.range(62, W - 62), z: r.range(48, H - 46) };
  // Клякса сходится не точно к алтарю, а рядом: по ней его не вычислить
  const q0 = r() * 6.283, core = { x: altar.x + Math.cos(q0) * 11, z: altar.z + Math.sin(q0) * 9 };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = i + .5, z = j + .5, dx = x - core.x, dz = z - core.z; let t = 1e9;
    if (dx > 0) t = Math.min(t, (W - core.x) / dx); if (dx < 0) t = Math.min(t, -core.x / dx); if (dz > 0) t = Math.min(t, (H - core.z) / dz); if (dz < 0) t = Math.min(t, -core.z / dz);
    const f = t > 1e8 ? 1 : 1 - 1 / t, n = vnoise(x * .045, z * .045, seed) * .6 + vnoise(x * .11, z * .11, seed + 5) * .28 + vnoise(x * .3, z * .3, seed + 9) * .12;
    L.fall[j * W + i] = clamp(f * .86 + (n - .5) * .3 * Math.min(1, (1 - f) * 3) + .1 * f, -.02, 1);
  }
  const crystals = []; for (let g = 0; crystals.length < CRYSTALS && g < 6000; g++) { const x = r.range(18, W - 18), z = r.range(18, H - 16), f = L.fallAt(x, z), k = Math.max(0, 1 - g / 5000); if (f < .17 || f > .74 || dist(x, z, altar.x, altar.z) < 44 * k || crystals.some(s => dist(x, z, s.x, s.z) < 52 * k)) continue; crystals.push({ x, z, i: crystals.length }); }
  const marks = []; for (const kind of r.shuffle(LANDMARKS)) for (let t = 0; t < 400; t++) {
    const x = r.range(20, W - 20), z = r.range(24, H - 14), k = 1 - t / 400; if (dist(x, z, altar.x, altar.z) < 24 || crystals.some(s => dist(x, z, s.x, s.z) < 15) || marks.some(m => dist(x, z, m.x, m.z) < 46 * (.4 + .6 * k))) continue; marks.push({ kind, x, z }); break;
  }
  const disk = (cx, cz, q) => { for (let j = Math.max(0, cz - q | 0); j <= Math.min(H - 1, cz + q); j++) for (let i = Math.max(0, cx - q | 0); i <= Math.min(W - 1, cx + q); i++) if (dist(i + .5, j + .5, cx, cz) < q) L.keep[j * W + i] = 1; };
  disk(altar.x, altar.z, 9); marks.forEach(m => disk(m.x, m.z, 6)); crystals.forEach(s => disk(s.x, s.z, 4.5));
  const worm = (tool, x, z, a, len, bend, step = 4) => { let q = a; for (let d = 0; d < len; d += step) { q += (r() - .5) * bend; const nx = x + Math.cos(q) * step, nz = z + Math.sin(q) * step; L.seg(tool, x, z, nx, nz); x = nx; z = nz; if (x < -6 || z < -6 || x > W + 6 || z > H + 6) break; } };
  for (let i = 0; i < 8; i++) worm('forest', r.range(16, W - 16), r.range(16, H - 16), r() * 6.28, r.range(14, 44), 1.4);
  crystals.forEach(s => { if (r() < .6) { const a = r() * 6.28; worm('forest', s.x + Math.cos(a) * 11, s.z + Math.sin(a) * 11, a + 1.57, r.range(8, 18), 1); } });
  for (let i = 0; i < 4; i++) worm('mount', r.range(20, W - 20), r.range(20, H - 20), r() * 6.28, r.range(14, 36), .7);
  const a0 = r() * 6.28; for (let i = 0; i < 2; i++) { const a = a0 + i * (2.2 + r()), x = clamp(W / 2 + Math.cos(a) * 150, 0, W), z = clamp(H / 2 + Math.sin(a) * 100, 0, H); worm('river', x, z, Math.atan2(H / 2 + r.range(-46, 46) - z, W / 2 + r.range(-60, 60) - x), r.range(60, 120), .5); }
  // куда ходят звери: к ориентирам, к кристаллам, к алтарю и просто на поляны. Поэтому кристалл рядом ещё ничего не значит
  const ok = (x, z) => L.at(x, z) !== MOUNT && L.at(x, z) !== WATER, spots = []; for (let t = 0; spots.length < 14 && t < 900; t++) { const x = r.range(14, W - 14), z = r.range(14, H - 14); if (!ok(x, z) || spots.some(s => dist(x, z, s.x, s.z) < 26)) continue; spots.push({ x, z }); }
  const places = [...marks.map(m => ({ x: m.x, z: m.z + 5 })), ...crystals.map(c => ({ x: c.x, z: c.z })), { x: altar.x, z: altar.z + 3 }, { x: altar.x, z: altar.z + 3 }, ...spots];
  const g = r.shuffle(Array.from({ length: SIGNS }, (_, i) => i)); marks.forEach((m, i) => { m.sign = g[i]; });
  return { seed, flip: r.pick([[1, 0], [0, 1], [1, 1]]), land: L, altar, core, crystals, marks, places };
}
