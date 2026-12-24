// Общие правила: одинаковы на сервере, у хозяина комнаты и у игроков.
export const W = 240, H = 160;               // размер листа в «шагах»
export const MEADOW = 0, WATER = 1, MOUNT = 2, FOREST = 3;

export const TOOLS = {
  mount:  { r: 4.6, cost: 1.1,  name: 'Горы',   key: 1, type: MOUNT },
  river:  { r: 3.0, cost: 0.7,  name: 'Река',   key: 2, type: WATER },
  forest: { r: 5.4, cost: 0.72, name: 'Лес',    key: 3, type: FOREST },
  road:   { r: 1.9, cost: 0.36, name: 'Дорога', key: 4 },
  fire:   { r: 1.0, cost: 15,   name: 'Костёр', key: 5, stamp: true },
  erase:  { r: 5.0, cost: 0.42, name: 'Мякиш',  key: 6 },
};
export const TOOL_IDS = Object.keys(TOOLS);

export const INK_MAX = 100, INK_REGEN = 2.7, INK_POT = 32;
export const HP = 3;
export const SPEED = 7.5;
export const VIEW = 25;                       // дальше путник видит только чистый лист
export const FIRE_LIFE = 55, FIRE_SAFE = 11, FIRE_HEAL = 6;
export const ALTAR_R = 6;
export const SAY_CD = 2.2;

export const HEROES = ['fox', 'badger', 'hare', 'toad', 'hedgehog'];
export const HERO_NAMES = { fox: 'Лиса Фёкла', badger: 'Барсук Пахом', hare: 'Заяц Тимоха', toad: 'Жаба Клава', hedgehog: 'Ёж Емельян' };

// Кто чего боится. Это и есть язык, на котором путники просят помощи.
export const BEASTS = {
  bear:  { sight: 20, speed: 6.5, charge: 9.2, reach: 3.6, wind: .5,  blocked: [WATER, MOUNT], name: 'Медведь' },
  heron: { sight: 23, speed: 7.0, charge: 8.6,  reach: 5.0, wind: .55, blocked: [FOREST],       name: 'Цапля' },
  wolf:  { sight: 21, speed: 8.1, charge: 9.0, reach: 3.0, wind: .35, blocked: [MOUNT],        name: 'Волк' },
};

export const LANDMARKS = {
  whale:   { name: 'Кит',      where: 'у кита' },
  mill:    { name: 'Мельница', where: 'у мельницы' },
  head:    { name: 'Голова',   where: 'у головы' },
  ship:    { name: 'Корабль',  where: 'у корабля' },
  oak:     { name: 'Дуб',      where: 'у дуба' },
  teapot:  { name: 'Чайник',   where: 'у чайника' },
  bell:    { name: 'Колокол',  where: 'у колокола' },
  shrooms: { name: 'Грибы',    where: 'у грибов' },
};

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

export function rng(seed) {
  let a = seed >>> 0;
  const f = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.int = n => Math.floor(f() * n);
  f.pick = a => a[Math.floor(f() * a.length)];
  f.range = (a, b) => a + f() * (b - a);
  f.shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  return f;
}
export function hash2(x, y, s = 0) { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
export function vnoise(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Записка: не больше трёх слов, каждое не длиннее 14 букв. */
export function threeWords(s) {
  return String(s || '').replace(/[^\p{L}\p{N}!?.,\- ]/gu, '').trim().split(/\s+/).filter(Boolean).slice(0, 3).map(w => w.slice(0, 14)).join(' ').toUpperCase();
}
