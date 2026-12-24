// Лист карты как сетка 240×160: рисование, проходимость, поиск пути, рождение острова.
import { W, H, MEADOW, WATER, MOUNT, FOREST, TOOLS, LANDMARKS, FEARS, SIGNS, rng, vnoise, clamp, dist } from './const.js';

export class Land {
  constructor() {
    this.type = new Uint8Array(W * H);
    this.road = new Uint8Array(W * H);
    this.keep = new Uint8Array(W * H);        // священные места: ни гор, ни рек, ни леса
    this.fall = new Float32Array(W * H);      // когда Клякса дойдёт до клетки (0 — край, 1 — алтарь)
    this.ver = 0;
  }
  idx(x, z) { const i = x | 0, j = z | 0; return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i; }
  at(x, z) { const i = this.idx(x, z); return i < 0 ? MOUNT : this.type[i]; }
  roadAt(x, z) { const i = this.idx(x, z); return i >= 0 && this.road[i] === 1; }
  fallAt(x, z) { const i = this.idx(x, z); return i < 0 ? -1 : this.fall[i]; }
  inBlot(x, z, p) { return this.fallAt(x, z) < p; }

  /** Мазок-отрезок. Возвращает затронутый прямоугольник или null. */
  seg(tool, x0, z0, x1, z1, blot = -1) {
    const T = TOOLS[tool]; if (!T || T.stamp) return null;
    const r = T.r, i0 = clamp(Math.floor(Math.min(x0, x1) - r - 1), 0, W - 1), i1 = clamp(Math.ceil(Math.max(x0, x1) + r + 1), 0, W - 1), j0 = clamp(Math.floor(Math.min(z0, z1) - r - 1), 0, H - 1), j1 = clamp(Math.ceil(Math.max(z0, z1) + r + 1), 0, H - 1);
    const dx = x1 - x0, dz = z1 - z0, L = dx * dx + dz * dz; let hit = false;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = i + .5, pz = j + .5, t = L ? clamp(((px - x0) * dx + (pz - z0) * dz) / L, 0, 1) : 0, d = Math.hypot(px - x0 - dx * t, pz - z0 - dz * t);
      if (d > r * (.86 + .28 * vnoise(px * .35, pz * .35, 9))) continue;
      const k = j * W + i; if (this.fall[k] < blot) continue;
      const ty = this.type[k];
      if (tool === 'road') { if (!this.road[k]) { this.road[k] = 1; if (ty === MOUNT || ty === FOREST) this.type[k] = MEADOW; hit = true; } continue; }
      if (tool === 'erase') { if (ty || this.road[k]) { this.type[k] = MEADOW; this.road[k] = 0; hit = true; } continue; }
      if (this.keep[k]) continue;
      if (tool === 'forest' && (ty === WATER || ty === MOUNT || this.road[k])) continue;
      if (ty !== T.type || this.road[k]) { this.type[k] = T.type; this.road[k] = 0; hit = true; }
    }
    if (hit) this.ver++;
    return hit ? [i0, j0, i1, j1] : null;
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
export function makeWorld(seed, level = 1) {
  const r = rng(seed * 7919 + 13), L = new Land();
  const altar = { x: r.range(98, 142), z: r.range(66, 96) };
  // граница Кляксы: расстояние от алтаря до края в этом направлении + шум
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = i + .5, z = j + .5, dx = x - altar.x, dz = z - altar.z; let t = 1e9;
    if (dx > 0) t = Math.min(t, (W - altar.x) / dx); if (dx < 0) t = Math.min(t, -altar.x / dx); if (dz > 0) t = Math.min(t, (H - altar.z) / dz); if (dz < 0) t = Math.min(t, -altar.z / dz);
    const f = t > 1e8 ? 1 : 1 - 1 / t, n = vnoise(x * .045, z * .045, seed) * .6 + vnoise(x * .11, z * .11, seed + 5) * .28 + vnoise(x * .3, z * .3, seed + 9) * .12;
    L.fall[j * W + i] = clamp(f * .86 + (n - .5) * .3 * Math.min(1, (1 - f) * 3) + .1 * f, -.02, 1);
  }
  // осколки: далеко друг от друга и от алтаря, но не у самого края
  const shards = []; let guard = 0;
  while (shards.length < 3 && guard++ < 4000) {
    const x = r.range(22, W - 22), z = r.range(20, H - 20), f = L.fallAt(x, z), k = Math.max(0, 1 - guard / 3000);
    if (f < .2 || f > .56 || dist(x, z, altar.x, altar.z) < 52 * k || shards.some(s => dist(x, z, s.x, s.z) < 74 * k)) continue;
    shards.push({ x, z, i: shards.length });
  }
  while (shards.length < 3) shards.push({ x: 30 + shards.length * 80, z: 30 + shards.length * 40, i: shards.length });
  const marks = []; guard = 0;
  for (const kind of r.shuffle(LANDMARKS).slice(0, 7)) {
    for (let t = 0; t < 400; t++) {
      const x = r.range(20, W - 20), z = r.range(24, H - 14), k = 1 - t / 400;
      if (dist(x, z, altar.x, altar.z) < 26 || shards.some(s => dist(x, z, s.x, s.z) < 19) || marks.some(m => dist(x, z, m.x, m.z) < 46 * (.4 + .6 * k))) continue;
      marks.push({ kind, x, z }); break;
    }
  }
  const disk = (cx, cz, q) => { for (let j = Math.max(0, cz - q | 0); j <= Math.min(H - 1, cz + q); j++) for (let i = Math.max(0, cx - q | 0); i <= Math.min(W - 1, cx + q); i++) if (dist(i + .5, j + .5, cx, cz) < q) L.keep[j * W + i] = 1; };
  disk(altar.x, altar.z, 10); marks.forEach(m => disk(m.x, m.z, 6)); shards.forEach(s => disk(s.x, s.z, 4));
  const worm = (tool, x, z, a, len, bend, step = 4) => { let q = a; for (let d = 0; d < len; d += step) { q += (r() - .5) * bend; const nx = x + Math.cos(q) * step, nz = z + Math.sin(q) * step; L.seg(tool, x, z, nx, nz); x = nx; z = nz; if (x < -6 || z < -6 || x > W + 6 || z > H + 6) break; } };
  for (let i = 0; i < 6; i++) worm('forest', r.range(20, W - 20), r.range(16, H - 16), r() * 6.28, r.range(14, 40), 1.4);
  for (let i = 0; i < 4; i++) worm('mount', r.range(20, W - 20), r.range(20, H - 20), r() * 6.28, r.range(18, 46), .7);
  const a0 = r() * 6.28; for (let i = 0; i < 2; i++) { const a = a0 + i * (2.2 + r()), x = W / 2 + Math.cos(a) * 150, z = H / 2 + Math.sin(a) * 100; worm('river', clamp(x, 0, W), clamp(z, 0, H), Math.atan2(altar.z + r.range(-46, 46) - clamp(z, 0, H), altar.x + r.range(-60, 60) - clamp(x, 0, W)), r.range(70, 130), .5); }
  // у каждого осколка своя беда: кольцо гор, озеро, волчья чаща
  const kinds = r.shuffle(['ring', 'lake', 'wood']);
  shards.forEach((s, k) => {
    s.kind = kinds[k]; const ring = (tool, q, n, g = 0) => { for (let a = 0; a < n; a++) { if (g && a < g) continue; const b = a / n * 6.283 + k, c = (a + 1) / n * 6.283 + k; L.seg(tool, s.x + Math.cos(b) * q, s.z + Math.sin(b) * q * .92, s.x + Math.cos(c) * q, s.z + Math.sin(c) * q * .92); } };
    if (s.kind === 'ring') { ring('erase', 5, 14); ring('mount', 11.5, 16); }
    if (s.kind === 'lake') { ring('river', 14, 20); ring('river', 9.5, 16); }
    if (s.kind === 'wood') { ring('forest', 13, 18); ring('forest', 7, 12); }
  });
  L.road.fill(0);
  // звери
  const beasts = []; const add = (kind, x, z, n = 1) => { for (let i = 0; i < n; i++) beasts.push({ kind, x: clamp(x + (i ? r.range(-5, 5) : 0), 8, W - 8), z: clamp(z + (i ? r.range(-5, 5) : 0), 8, H - 8) }); };
  shards.forEach(s => { const a = r() * 6.28, d = 24, x = clamp(s.x + Math.cos(a) * d, 12, W - 12), z = clamp(s.z + Math.sin(a) * d, 12, H - 12); if (s.kind === 'wood') add('wolf', x, z, 2); else if (s.kind === 'lake') add('heron', x, z); else add('bear', x, z); });
  const more = ['bear', 'heron', 'bear', 'wolf', 'heron', 'wolf', 'bear'];
  for (let i = 0; i < 1 + level && i < more.length; i++) { let x, z, t = 0; do { x = r.range(16, W - 16); z = r.range(16, H - 16); } while (dist(x, z, altar.x, altar.z) < 44 && t++ < 60); add(more[i], x, z); }
  const spots = []; for (let t = 0; spots.length < 16 && t < 900; t++) { const x = r.range(14, W - 14), z = r.range(14, H - 14); if (L.at(x, z) === MOUNT || L.at(x, z) === WATER || L.fallAt(x, z) < .16 || dist(x, z, altar.x, altar.z) < 16 || spots.some(s => dist(x, z, s.x, s.z) < 24)) continue; spots.push({ x, z }); }
  // Картограф сидит по ту сторону листа: у него всё перевёрнуто, а вместо предметов и зверей — знаки
  const g = r.shuffle(Array.from({ length: SIGNS }, (_, i) => i)); marks.forEach((m, i) => { m.sign = g[i]; }); const bs = { bear: g[7], heron: g[8], wolf: g[9] }, fs = r.shuffle(FEARS), fear = { bear: fs[0], heron: fs[1], wolf: fs[2] }, flip = r.pick([[1, 0], [0, 1], [1, 1]]);
  return { seed, level, flip, bsign: bs, fear, land: L, altar, shards, marks, beasts, pots: spots.slice(0, 8), spots };
}
