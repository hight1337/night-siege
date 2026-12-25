/** All balance lives here. Distances are in metres of the map, times in seconds. */
export type BaseId = 'arrow' | 'fire' | 'ice' | 'bolt';
export type MergeId = 'ballista' | 'dragon' | 'winter' | 'thunder' | 'pitch' | 'shard' | 'spark' | 'steam' | 'comet' | 'aurora';
export type TowerId = BaseId | MergeId;
export type Kind = 'arrow' | 'pot' | 'pulse' | 'chain' | 'pierce' | 'cone' | 'freeze' | 'strike' | 'burst' | 'comet' | 'beam';
export type Element = 'phys' | 'fire' | 'cold' | 'bolt';

export interface TowerDef {
  name: string; about: string; bell?: string;
  kind: Kind; el: Element;
  range: number; every: number; dmg: number;
  /** Targets or jumps. */ n?: number;
  /** Blast radius. */ r?: number;
  /** Damage per second and how long it burns. */ burn?: [number, number];
  /** Speed left (0..1) and for how long. */ slow?: [number, number];
  /** Seconds of full stop. */ hold?: number;
  /** Metres thrown back along the road. */ push?: number;
  color: number;
}

export const BASE_IDS: BaseId[] = ['arrow', 'fire', 'ice', 'bolt'];
export const COST: Record<BaseId, number> = { arrow: 70, fire: 100, ice: 80, bolt: 110 };

export const TOWERS: Record<TowerId, TowerDef> = {
  arrow: { name: 'Лучники', about: 'Быстро бьют по одному. Латы пробивают плохо.', kind: 'arrow', el: 'phys', range: 6.6, every: 0.62, dmg: 11, color: 0xffd9a0 },
  fire: { name: 'Жаровня', about: 'Бросает горшки с огнём по толпе и поджигает.', kind: 'pot', el: 'fire', range: 5.8, every: 1.7, dmg: 17, r: 1.45, burn: [7, 3], color: 0xff7a2a },
  ice: { name: 'Ледяной камень', about: 'Холодит всех вокруг, враги идут вдвое медленнее.', kind: 'pulse', el: 'cold', range: 4.7, every: 1.25, dmg: 5, slow: [0.55, 1.7], color: 0x7fd4ff },
  bolt: { name: 'Громоотвод', about: 'Молния скачет по трём врагам, латы ей не помеха.', kind: 'chain', el: 'bolt', range: 6, every: 1.5, dmg: 24, n: 3, color: 0xb79bff },

  ballista: { name: 'Баллиста', about: 'Тяжёлый болт прошивает всех на своём пути.', bell: 'болты летят во все стороны', kind: 'pierce', el: 'phys', range: 9, every: 1.45, dmg: 62, color: 0xffe2b0 },
  dragon: { name: 'Драконья пасть', about: 'Поливает дорогу сплошным пламенем.', bell: 'огненное кольцо накрывает всех рядом', kind: 'cone', el: 'fire', range: 5.4, every: 0.16, dmg: 6.2, burn: [16, 3], color: 0xff5a1a },
  winter: { name: 'Сердце зимы', about: 'Каждые несколько секунд замораживает всех вокруг.', bell: 'замерзает всё поле', kind: 'freeze', el: 'cold', range: 5.6, every: 4.2, dmg: 48, slow: [0.45, 3], hold: 1.3, color: 0xa8e8ff },
  thunder: { name: 'Громовержец', about: 'Бьёт с неба по самому сильному врагу.', bell: 'гроза над всем полем', kind: 'strike', el: 'bolt', range: 8, every: 2.5, dmg: 150, r: 1.5, color: 0xc7a8ff },
  pitch: { name: 'Смоляные стрелы', about: 'Три горящие стрелы сразу, каждая вспыхивает огнём.', bell: 'огненный ливень стрел', kind: 'arrow', el: 'fire', range: 7.2, every: 0.85, dmg: 13, n: 3, r: 0.9, burn: [9, 3], color: 0xffa040 },
  shard: { name: 'Ледяные осколки', about: 'Стрелы холодят, а убитые враги разлетаются льдом.', bell: 'ледяной залп по всем рядом', kind: 'arrow', el: 'cold', range: 7, every: 0.5, dmg: 17, n: 2, slow: [0.6, 1.6], color: 0x9fe4ff },
  spark: { name: 'Громовые стрелы', about: 'Каждая стрела бьёт током двух соседей.', bell: 'разряд в каждого врага рядом', kind: 'arrow', el: 'bolt', range: 7.2, every: 0.55, dmg: 24, n: 1, color: 0xd0b8ff },
  steam: { name: 'Паровой котёл', about: 'Взрывы пара обжигают и отбрасывают назад.', bell: 'всех рядом сдувает далеко назад', kind: 'burst', el: 'fire', range: 4.9, every: 2.3, dmg: 58, push: 1.1, slow: [0.7, 1.2], color: 0xffe0d0 },
  comet: { name: 'Падающая звезда', about: 'Роняет звезду на толпу, земля потом горит.', bell: 'пять звёзд разом', kind: 'comet', el: 'fire', range: 7.8, every: 3.6, dmg: 88, r: 2.3, burn: [18, 4], color: 0xff8ad0 },
  aurora: { name: 'Северное сияние', about: 'Луч скачет по всем замёрзшим без счёта.', bell: 'луч проходит через всех врагов', kind: 'beam', el: 'bolt', range: 6.4, every: 1.7, dmg: 36, n: 5, slow: [0.6, 2], color: 0x7dffd0 },
};

const PAIRS: Record<string, MergeId> = {
  'arrow+arrow': 'ballista', 'fire+fire': 'dragon', 'ice+ice': 'winter', 'bolt+bolt': 'thunder',
  'arrow+fire': 'pitch', 'arrow+ice': 'shard', 'arrow+bolt': 'spark', 'fire+ice': 'steam', 'bolt+fire': 'comet', 'bolt+ice': 'aurora',
};
export const merged = (a: TowerId, b: TowerId): MergeId | null => PAIRS[[a, b].sort().join('+')] ?? null;
export const isBase = (id: TowerId): id is BaseId => id in COST;

export const MERGE_COST = 90;
/** Damage by level; range grows a little too. */
export const POWER = [1, 1.7, 2.7], REACH = [1, 1.06, 1.12];
export const upgradeCost = (id: TowerId, level: number): number | null => level > 2 ? null : isBase(id) ? Math.round(COST[id] * [0.8, 1.3][level - 1] / 5) * 5 : [170, 280][level - 1];
export const SELL = 0.7;

// ---------------------------------------------------------------- enemies
export type EnemyId = 'bones' | 'hound' | 'knight' | 'brute' | 'ghost' | 'necro' | 'maw' | 'king'
  | 'drowned' | 'warden' | 'diver' | 'singer' | 'golem' | 'jotun' | 'morena';
export interface EnemyDef {
  name: string; about: string; hp: number; speed: number; gold: number; lives: number; size: number;
  /** Damage taken per element, 1 when missing. */ weak?: Partial<Record<Element, number>>;
  free?: boolean; /** Cold neither slows nor stops it. */ cold?: boolean; /** Broken ice does not hold it up. */ wet?: boolean; /** Ice shell it is born with, as a share of its health. */ shell?: number; /** Gets the bar at the top; its health does not grow with the waves. */ boss?: boolean; /** Bell charge for the kill. */ soul: number;
}
export const ENEMIES: Record<EnemyId, EnemyDef> = {
  bones: { name: 'Скелет', about: 'Слабый, но приходит толпой.', hp: 42, speed: 1.5, gold: 5, lives: 1, size: 1, soul: 1 },
  hound: { name: 'Костяной пёс', about: 'Быстрый. Холод его придержит.', hp: 34, speed: 2.9, gold: 5, lives: 1, size: 1, soul: 1 },
  knight: { name: 'Мёртвый латник', about: 'Латы держат стрелы. Бей молнией и огнём.', hp: 150, speed: 1.15, gold: 13, lives: 2, size: 1.2, weak: { phys: 0.45, bolt: 1.25 }, soul: 2.5 },
  ghost: { name: 'Призрак', about: 'Холод его не замедляет, стрелы вредят вполсилы.', hp: 85, speed: 1.75, gold: 9, lives: 1, size: 1.1, weak: { phys: 0.6, fire: 1.3 }, free: true, soul: 1.8 },
  brute: { name: 'Утроба', about: 'Огромный. Из убитого вылезают три скелета.', hp: 520, speed: 0.85, gold: 28, lives: 4, size: 1.7, weak: { fire: 1.25 }, soul: 6 },
  necro: { name: 'Некромант', about: 'Поднимает скелетов. Убивай первым.', hp: 260, speed: 1.05, gold: 24, lives: 2, size: 1.25, soul: 5 },
  maw: { name: 'Праматерь утроб', about: 'Рвётся по швам и выпускает скелетов. Огонь ей страшнее всего.', hp: 2600, speed: 0.6, gold: 120, lives: 20, size: 2.4, weak: { fire: 1.25 }, soul: 20, boss: true },
  // ---- the frozen lake
  drowned: { name: 'Утопленник', about: 'Мокрый: огонь берёт его плохо, зато молния бьёт сильнее. В проруби не тонет.', hp: 50, speed: 1.4, gold: 6, lives: 1, size: 1.05, weak: { fire: 0.65, bolt: 1.5 }, wet: true, soul: 1.1 },
  warden: { name: 'Ледяной страж', about: 'Огонь плавит его панцирь вдвое быстрее, а удар колокола раскалывает сразу.', hp: 125, speed: 1.15, gold: 13, lives: 2, size: 1.25, shell: 0.9, soul: 2.5 },
  diver: { name: 'Ныряльщик', about: 'Уходит под лёд, и там его не достать. Встречай на берегу или проломи лёд над ним.', hp: 72, speed: 2.1, gold: 8, lives: 1, size: 1.1, soul: 1.5 },
  singer: { name: 'Плакальщица', about: 'Песней лечит всех рядом, но не других плакальщиц. Убивай первой.', hp: 250, speed: 1.1, gold: 24, lives: 2, size: 1.25, wet: true, soul: 5 },
  golem: { name: 'Ледяной великан', about: 'Холод ему нипочём, огонь страшен. Такой тяжёлый, что лёд под ним трещит сам.', hp: 620, speed: 0.8, gold: 32, lives: 4, size: 1.8, weak: { fire: 1.4, cold: 0.5 }, cold: true, soul: 6 },
  jotun: { name: 'Ледолом', about: 'Топает так, что вскрывается весь лёд, и обрастает новым панцирем.', hp: 3000, speed: 0.6, gold: 140, lives: 20, size: 2.5, weak: { fire: 1.4, cold: 0.5 }, cold: true, shell: 0.12, soul: 20, boss: true },
  morena: { name: 'Морена', about: 'Одевает в лёд всех мёртвых сразу. Удар колокола разбивает этот лёд.', hp: 6000, speed: 0.6, gold: 240, lives: 20, size: 2.6, weak: { fire: 1.15, cold: 0.5 }, cold: true, wet: true, soul: 30, boss: true },
  king: { name: 'Король курганов', about: 'Сковывает башни цепями. Удар колокола рвёт их сразу.', hp: 4950, speed: 0.62, gold: 200, lives: 20, size: 2.6, weak: { phys: 0.85 }, soul: 30, boss: true },
};
export const CHAINS = { at: [0.75, 0.45, 0.2], towers: 3, hold: 8, summon: 7 };

/** Thin ice on the road. It takes blows meant for those who stand on it; `grow` makes each next breaking harder. */
export const ICE = { hp: 260, fire: 1.6, step: 14, open: 4.5, grow: 1.35, big: 0.25, boss: 0.03 };
export const SONG = { every: 4, r: 3.6, heal: 0.14 }, STOMP = { at: [0.7, 0.4], shell: 0.14, wake: 5 }, WINTER = { at: [0.8, 0.52, 0.25], shell: 0.5, own: 0.07, wake: 6 };
/** Ice shells melt under fire. */
export const MELT = 2;

/** When the mother of maws bursts, and what falls out. */
export const BURST = { at: [0.7, 0.4], bones: 6, brutes: 2 };

// ---------------------------------------------------------------- rules
export const BREAK = 14, EARLY_GOLD = 2.5;
export const waveBonus = (w: number) => 28 + w * 7;
export const BELL = { need: 62, hold: 8, haste: 2.1 };

// ---------------------------------------------------------------- improvements bought with stars
export type BranchId = 'arrow' | 'fire' | 'ice' | 'bolt' | 'fort' | 'bell' | 'magic';
export interface Perk { id: string; name: string; about: string; cost: number }
const branch = (id: BranchId, ...l: [string, string][]): Perk[] => l.map(([name, about], i) => ({ id: id + (i + 1), name, about, cost: [1, 2, 2, 3][i] }));
/** Each branch is bought from the first to the last. Merged towers gain from the branches of both their halves. */
export const TREE: { id: BranchId; name: string; perks: Perk[] }[] = [
  { id: 'arrow', name: 'Стрелы', perks: branch('arrow', ['Тугая тетива', 'Башни со стрелами бьют на 20% сильнее.'], ['Высокие мостки', 'Башни со стрелами достают на 10% дальше.'], ['Гранёные жала', 'Латы и призраки гасят вдвое меньше урона стрел.'], ['Меткий выстрел', 'Каждый четвёртый залп бьёт вдвое сильнее.']) },
  { id: 'fire', name: 'Огонь', perks: branch('fire', ['Сухие дрова', 'Поджог жжёт на 25% сильнее.'], ['Широкое пламя', 'Огненные взрывы на 20% шире.'], ['Смола', 'Горящие враги получают на 10% больше урона от всех башен.'], ['Пожар', 'Кто сгорел, поджигает соседей.']) },
  { id: 'ice', name: 'Холод', perks: branch('ice', ['Дыхание севера', 'Ледяные башни бьют на 10% сильнее и достают на 5% дальше.'], ['Глубокий холод', 'Враги замерзают сильнее и дольше.'], ['Хрупкость', 'Замёрзшие враги получают на 10% больше урона от всех башен.'], ['Ледяные оковы', 'Каждый пятый удар холодом останавливает врагов.']) },
  { id: 'bolt', name: 'Гроза', perks: branch('bolt', ['Медные жилы', 'Молнии бьют на 20% сильнее.'], ['Дальний разряд', 'Молния достаёт ещё одного врага.'], ['Оцепенение', 'Молния иногда останавливает врага на полсекунды.'], ['Грозовая туча', 'Пока стоит грозовая башня, раз в 12 секунд молния сама бьёт в сильнейшего врага.']) },
  { id: 'fort', name: 'Крепость', perks: branch('fort', ['Полная казна', 'В начале боя на 40 золота больше.'], ['Толстые ворота', 'Ворота выдержат на 8 ударов больше.'], ['Свои каменщики', 'Слияние стоит 70 золота вместо 90.'], ['Военный сбор', 'За врагов и волны дают на 10% больше золота.']) },
  { id: 'bell', name: 'Колокол', perks: branch('bell', ['Чуткая бронза', 'Колокол заряжается на треть быстрее.'], ['Долгий звон', 'Ярость башен длится на 3 секунды дольше.'], ['Гул земли', 'Удар колокола глушит всех врагов на 3 секунды и ранит их.'], ['Полный голос', 'Бой начинается с полным колоколом, и он копит силу, даже пока звенит.']) },
  { id: 'magic', name: 'Магия', perks: branch('magic', ['Быстрые руки', 'Заклинания готовы на 20% раньше.'], ['Каменный ливень', 'Огненный дождь роняет восемь камней вместо пяти.'], ['Крепкая кладка', 'Заслон стоит на 3 секунды дольше.'], ['Двойной запас', 'Каждое заклинание можно сотворить дважды подряд.']) },
];
export const PARENTS: Record<TowerId, BaseId[]> = { arrow: ['arrow'], fire: ['fire'], ice: ['ice'], bolt: ['bolt'] } as any;
for (const k in PAIRS) PARENTS[PAIRS[k]] = [...new Set(k.split('+'))] as BaseId[];

// ---------------------------------------------------------------- magic
export type SpellId = 'rain' | 'wall';
export const SPELL_IDS: SpellId[] = ['rain', 'wall'];
export const SPELLS: Record<SpellId, { name: string; about: string; key: string; /** Seconds until it is ready again. */ wait: number; /** Reach on the ground. */ r: number; color: number }> = {
  rain: { name: 'Огненный дождь', about: 'Горящие камни падают туда, куда укажешь.', key: 'E', wait: 50, r: 3, color: 0xff7a2a },
  wall: { name: 'Каменный заслон', about: 'Стена поперёк дороги держит врагов. Призраки пройдут насквозь.', key: 'R', wait: 45, r: 1.7, color: 0x9fd8c8 },
};
export const RAIN = { stones: 5, dmg: 46, r: 1.5, fall: 0.7 }, WALL = { life: 7, boss: 1.5 };

// ---------------------------------------------------------------- relics
export type RelicId = 'glass' | 'lamp' | 'heart' | 'ring' | 'shard' | 'crown' | 'horn' | 'scale' | 'pearl' | 'mirror';
/** `from` is the level that hides it, `stars` how well it must be won. */
export const RELICS: { id: RelicId; name: string; about: string; from: number; stars: number }[] = [
  { id: 'glass', name: 'Песочные часы', about: 'За досрочный вызов волны золота дают втрое больше, а колокол заряжается на десятую часть.', from: 3, stars: 3 },
  { id: 'lamp', name: 'Фонарь проводника', about: 'Каждый двенадцатый убитый встаёт светлым духом и идёт по дороге навстречу своим.', from: 4, stars: 3 },
  { id: 'heart', name: 'Сердце праматери', about: 'В каждой волне первый враг, дошедший до ворот, сгорает и не наносит удара. На боссов не действует.', from: 5, stars: 1 },
  { id: 'ring', name: 'Кольцо кузнеца', about: 'Первое слияние в бою бесплатно, а за проданную башню возвращают всё золото.', from: 6, stars: 3 },
  { id: 'shard', name: 'Осколок колокола', about: 'Пока колокол звенит, каждый убитый враг продлевает его звон.', from: 7, stars: 3 },
  { id: 'crown', name: 'Корона курганов', about: 'Раз в 12 секунд цепи хватают самого сильного врага и держат четыре секунды.', from: 8, stars: 1 },
  { id: 'horn', name: 'Рыбацкий рог', about: 'Каждый убитый враг приближает готовность заклинаний на полсекунды.', from: 10, stars: 3 },
  { id: 'scale', name: 'Чешуя Ледолома', about: 'Когда враг бьёт по воротам, всех вокруг сковывает льдом на три секунды. Не чаще раза в 12 секунд.', from: 12, stars: 1 },
  { id: 'pearl', name: 'Слеза плакальщицы', about: 'Пока ворота не тронуты, все башни бьют на 15% сильнее.', from: 13, stars: 3 },
  { id: 'mirror', name: 'Зеркало Морены', about: 'Раз в 25 секунд вьюга накрывает поле, и все враги четыре секунды идут медленнее.', from: 15, stars: 1 },
];
export const PEAL = 60;
export const LAMP = { every: 12, dmg: 34, walk: 14, speed: 3.6 }, CROWN = { every: 12, hold: 4, boss: 1.3 }, TOLL = 0.9, HEART = { r: 2.6, dmg: 60 };
export const HORN = 0.5, SCALE = { every: 12, r: 5, hold: 3 }, PEARL = 1.15, MIRROR = { every: 25, slow: 0.55, for: 4 };

export const starsFor = (lives: number, full: number) => (lives >= full * 0.9 ? 3 : lives >= full * 0.5 ? 2 : 1);
