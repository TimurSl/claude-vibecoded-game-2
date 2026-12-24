// Общие правила: одинаковы на сервере, у хозяина комнаты и у игроков.
export const W = 240, H = 160;               // размер листа в «шагах»
export const MEADOW = 0, WATER = 1, MOUNT = 2, FOREST = 3;

// Чем Картограф действует. forest нужен только при рождении острова.
export const TOOLS = {
  strike: { r: 3.1, cost: 16, key: 1, stamp: true },        // укол пером: убивает всех, кто под ним, а за помеченным идёт сам
  stomp:  { r: 26,  cost: 12, key: 2, stamp: true },        // удар кулаком: зверьё замирает и оборачивается к кулаку
  mount:  { r: 4.6, cost: 1.0, key: 3, type: MOUNT },
  river:  { r: 3.0, cost: 0.7, key: 4, type: WATER },
  erase:  { r: 5.0, cost: 0.4, key: 5 },
  trap:   { r: 2.0, cost: 12, key: 5, stamp: true, cd: 5 },   // капкан Следопыта: держит первого, кто наступит
  lure:   { r: 30,  cost: 14, key: 5, stamp: true, cd: 13 },  // фонарь Смотрителя: зверей тянет на свет
  mark:   { r: 3.4, cost: 8, key: 6, stamp: true },         // чернильная метка: не убивает, но зверя теперь видно
  down:   { r: 3.0, cost: 0, key: 7, stamp: true },         // раз за партию Картограф сам спускается в зверя
  forest: { r: 5.4, cost: 1, type: FOREST, gen: true },
};
export const TOOL_IDS = ['strike', 'stomp', 'mount', 'river', 'erase', 'mark', 'down'];

export const RITES = ['crystals', 'bells', 'circle', 'herd'];       // что нужно сделать, чтобы открылся портал
export const LAWS = ['night', 'rain', 'flock', 'turn', 'kin'];      // закон острова на эту партию
// Картографы видят одно и то же, но у каждого свой инструмент на пятом месте. no — с какими законами не сочетается
export const HUNTERS = { scribe: { own: 'erase', r: 3.3, cost: 14, cd: .8, regen: 1.1, no: [] }, tracker: { own: 'trap', r: 3.1, cost: 16, cd: 1, regen: 1, no: ['rain'] }, lamp: { own: 'lure', r: 3.1, cost: 16, cd: 1, regen: 1, no: [] } };
export const toolsOf = h => TOOL_IDS.map(t => t === 'erase' ? HUNTERS[h].own : t);
export const ABIL = { bear: [22, 0], heron: [30, 3], hedgehog: [24, 1.7], wolf: [34, 0], hare: [18, .5], toad: [22, 0], badger: [30, 2.4], fox: [30, 0] };   // откат и длительность
export const FLY = 1, BALL = 2, DIG = 4, INK = 8;                   // приметы зверя: летит, клубок, под землёй, в чернилах
export const JUMP_CD = 45, JUMP_R = 9, JUMP_T = .65, PING_CD = 40, CAW_CD = 12, LIE_CD = 18, DOWN_T = 20, BITE_R = 3.8, MARK_MAX = 3, RAVEN_V = 17, HEAVY = 45;

export const INK_MAX = 100, INK_REGEN = 2.4, INK_SOUL = 30, INK_WRONG = 10;
export const TRAP_MAX = 3, TRAP_LIFE = 100, TRAP_T = 4.5, LURE_T = 6.5, LOCK_R = 7;
export const AIM_T = .5, RAISE_T = .4, WRONG_CD = 4.5, STOMP_CD = 6;
export const MOUNT_MAX = 60, MOUNT_LIFE = 30;  // нарисованных гор на листе не больше стольких «шагов» длины, и стоят они столько секунд
export const MOUNT_BUILD = 10, MOUNT_REST = 70, MOUNT_NEAR = 20;  // первые 10 с стену можно достраивать, потом до 70-й секунды рядом с ней новых гор не поставить
export const CLEAR_R = 26;                   // после открытия портала вокруг алтаря горы не растут
export const WIND = 2.4;                     // на сколько секунд бега хватает дыхания
export const WALK = 6.3, RUN = 10.2;          // зверь никогда не бегает просто так
export const VIEW = 27;                      // дальше зверь видит только чистый лист
export const SPARE = [0, 2, 1, 1, 1];           // запасные жизни, общие на всю компанию
export const HOLD = 2.6;                     // сколько стоять у кристалла и у алтаря
export const ALTAR_R = 6.5, GRAB_R = 3.2, PORTAL_R = 4.6;
export const CRYSTALS = 5, CROWD = 6;        // зверей каждого вида

export const HEROES = ['fox', 'badger', 'hare', 'toad', 'hedgehog'];
export const KINDS = [...HEROES, 'bear', 'heron', 'wolf'];
export const NAMES = ['Фёкла', 'Пахом', 'Тимоха', 'Клава', 'Емельян', 'Глаша', 'Кузьма', 'Марфа'];
export const LANDMARKS = ['whale', 'mill', 'head', 'ship', 'oak', 'teapot', 'bell', 'shrooms'];
export const SIGNS = 16;                       // четыре семейства по четыре похожих знака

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
