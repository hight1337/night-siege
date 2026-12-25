import type { BaseId, EnemyId, SpellId } from './data';

/** `n` enemies, one every `gap` seconds, starting `at` seconds into the wave. */
export interface Pack { id: EnemyId; n: number; gap: number; at: number; road: number }
const p = (id: EnemyId, n: number, gap: number, at = 0, road = 0): Pack => ({ id, n, gap, at, road });

export interface Level {
  n: number; name: string; /** One line for the card on the map: what is different here. */ about: string;
  /** Number of the ground in maps.json. */ field: number;
  towers: BaseId[]; bell: boolean; spells: SpellId[]; /** Highest level a tower can reach here. */ top: number;
  hp: number; /** How much tougher each next wave is. */ grow: number; gold: number; start: number; lives: number;
  waves: Pack[][];
}
/** What a victory opens for every later level. */
export type Gift = BaseId | SpellId | 'bell' | 'top' | 'niche' | 'niche3';
export const GIFTS: Record<number, Gift[]> = { 1: ['ice', 'bell'], 2: ['bolt'], 3: ['top'], 4: ['rain'], 6: ['wall'], 7: ['niche'], 11: ['niche3'] };
/** Lands of the campaign, one after another. Levels are counted from one in each. */
export interface Place { id: number; name: string; from: number; to: number; /** Said when all of it is won. */ done: string }
export const PLACES: Place[] = [
  { id: 1, name: 'Перевал', from: 1, to: 8, done: 'Король пал, перевал свободен. Дорога ведёт к озеру.' },
  { id: 2, name: 'Стылое озеро', from: 9, to: 15, done: 'Морена растаяла, озеро спит. Другие земли пока закрыты.' },
];
export const placeOf = (n: number) => PLACES.find(p => n >= p.from && n <= p.to)!;

type Draft = Pick<Level, 'name' | 'about' | 'hp' | 'grow' | 'gold' | 'waves'> & Partial<Level>;
/** One new thing per level. Numbers are set by tools/curve.sh so that the difficulty falls on one even line. */
const DRAFTS: Draft[] = [
  { name: 'Старая застава', about: 'Скелеты идут одной дорогой. Поставь первые башни и слей две в одну.', hp: 0.98, grow: 0.4, gold: 0.85, waves: [
    [p('bones', 7, 1.5)],
    [p('bones', 12, 1)],
    [p('bones', 9, 0.8), p('bones', 7, 0.6, 12)],
    [p('bones', 22, 0.6)],
    [p('bones', 16, 0.4), p('bones', 32, 0.26, 11)],
  ] },
  { name: 'Псиная лощина', about: 'Костяные псы пробегают мимо башен. Их держит только холод.', hp: 1.04, grow: 0.46, gold: 0.85, waves: [
    [p('bones', 10, 1)],
    [p('hound', 7, 1)],
    [p('bones', 14, 0.6), p('hound', 6, 0.6, 9)],
    [p('hound', 9, 0.65), p('bones', 14, 0.5, 8)],
    [p('bones', 24, 0.4), p('hound', 12, 0.35, 10)],
    [p('hound', 15, 0.32), p('bones', 26, 0.32, 5), p('hound', 26, 0.22, 15)],
  ] },
  { name: 'Развилка', about: 'Две дороги сходятся в одну. По ним идут латники, стрелы их почти не берут.', hp: 1.08, grow: 0.5, gold: 0.8, waves: [
    [p('bones', 12, 0.8)],
    [p('knight', 2, 3), p('bones', 10, 0.7, 5)],
    [p('bones', 11, 0.7, 0, 1), p('hound', 6, 0.6, 8)],
    [p('knight', 5, 1.8, 0, 1), p('bones', 14, 0.5, 4)],
    [p('hound', 16, 0.3, 0, 1), p('knight', 4, 1.8, 5), p('bones', 14, 0.45, 9)],
    [p('knight', 6, 1.4), p('bones', 22, 0.35, 5, 1), p('hound', 12, 0.3, 13)],
    [p('knight', 10, 1, 0, 1), p('bones', 28, 0.32, 3), p('hound', 22, 0.24, 13), p('knight', 7, 0.9, 17)],
  ] },
  { name: 'Туманный погост', about: 'Дорога делает петлю. Призракам холод не помеха, им страшен огонь.', hp: 1.77, grow: 0.5, gold: 0.5, waves: [
    [p('bones', 20, 0.49)],
    [p('ghost', 9, 0.98), p('bones', 10, 0.49, 8)],
    [p('bones', 23, 0.37), p('ghost', 9, 0.74, 8)],
    [p('hound', 17, 0.41), p('ghost', 12, 0.66, 7)],
    [p('knight', 10, 1.07), p('ghost', 13, 0.57, 9)],
    [p('ghost', 20, 0.45), p('bones', 36, 0.29, 8)],
    [p('knight', 14, 0.82), p('hound', 33, 0.22, 10), p('ghost', 15, 0.49, 16)],
    [p('ghost', 26, 0.34), p('bones', 44, 0.23, 6), p('knight', 17, 0.66, 14), p('ghost', 28, 0.29, 23)],
  ] },
  { name: 'Живодёрня', about: 'Тяжёлые утробы лопаются и выпускают скелетов. Последней выйдет их праматерь.', hp: 1.25, grow: 0.45, gold: 0.78, waves: [
    [p('bones', 14, 0.6), p('hound', 6, 0.5, 8, 1)],
    [p('brute', 1, 1), p('bones', 10, 0.6, 5)],
    [p('hound', 7, 0.7, 0, 1), p('knight', 4, 1.8, 7)],
    [p('brute', 2, 6, 0, 1), p('ghost', 8, 0.8, 5)],
    [p('knight', 8, 1.1), p('bones', 22, 0.35, 6, 1), p('hound', 14, 0.3, 14)],
    [p('brute', 3, 4), p('ghost', 10, 0.6, 5, 1), p('bones', 16, 0.35, 13)],
    [p('knight', 9, 1, 0, 1), p('ghost', 10, 0.6, 7), p('hound', 22, 0.25, 13), p('brute', 2, 3, 17)],
    [p('maw', 1, 1, 3), p('bones', 26, 0.45), p('hound', 18, 0.32, 16, 1), p('knight', 9, 1.1, 24, 1), p('ghost', 12, 0.6, 34)],
  ] },
  { name: 'Ведьмин яр', about: 'Некроманты поднимают мёртвых прямо на дороге. Дорога длинная, но её не прикрыть всю.', hp: 1.62, grow: 0.5, gold: 0.76, waves: [
    [p('bones', 16, 0.5), p('hound', 8, 0.4, 8)],
    [p('necro', 1, 1, 2), p('bones', 12, 0.6)],
    [p('knight', 5, 1.4), p('ghost', 7, 0.8, 7)],
    [p('necro', 2, 8, 2), p('hound', 7, 0.7, 6)],
    [p('brute', 2, 4), p('bones', 24, 0.35, 4), p('necro', 1, 1, 13)],
    [p('ghost', 11, 0.7), p('knight', 6, 1.4, 9)],
    [p('necro', 3, 3.5), p('hound', 24, 0.25, 6), p('brute', 2, 4, 12)],
    [p('knight', 12, 0.8), p('ghost', 12, 0.5, 8), p('necro', 2, 4, 14)],
    [p('necro', 3, 4, 2), p('bones', 36, 0.26), p('brute', 4, 2.6, 10), p('hound', 32, 0.2, 19), p('necro', 3, 3, 22)],
  ] },
  { name: 'Два крыла', about: 'Мёртвые идут с двух сторон и встречаются только у ворот. Дели силы.', lives: 30, hp: 1.34, grow: 0.52, gold: 0.9, start: 340, waves: [
    [p('bones', 14, 0.9)],
    [p('bones', 14, 0.8, 0, 1)],
    [p('ghost', 6, 1), p('hound', 7, 0.7, 8, 1)],
    [p('knight', 5, 1.5, 0, 1), p('bones', 18, 0.45, 5)],
    [p('brute', 1, 5), p('brute', 1, 1, 7, 1), p('bones', 18, 0.45, 10, 1), p('bones', 10, 0.6, 12)],
    [p('ghost', 3, 1.4, 0, 1), p('knight', 4, 1.9, 3), p('ghost', 3, 1.4, 9), p('bones', 14, 0.5, 13, 1)],
    [p('necro', 2, 4), p('necro', 1, 1, 6, 1), p('bones', 24, 0.3, 2, 1), p('knight', 5, 1.2, 13)],
    [p('brute', 1, 4, 0, 1), p('brute', 1, 1, 3), p('ghost', 7, 0.8, 7), p('hound', 12, 0.42, 14, 1)],
    [p('knight', 11, 0.8), p('knight', 7, 1, 3, 1), p('bones', 28, 0.26, 10), p('necro', 3, 3, 14, 1)],
    [p('brute', 4, 2.6), p('ghost', 18, 0.4, 3, 1), p('hound', 32, 0.18, 11), p('knight', 12, 0.7, 15, 1), p('necro', 3, 3, 18), p('bones', 32, 0.22, 22, 1)],
  ] },
  { name: 'Королевский курган', about: 'Король курганов сковывает башни цепями. Прибереги для него колокол.', hp: 2, grow: 0.42, gold: 0.76, start: 260, waves: [
    [p('bones', 14, 0.6), p('hound', 8, 0.5, 7)],
    [p('knight', 5, 1.4), p('bones', 14, 0.5, 5, 1)],
    [p('ghost', 7, 0.9, 0, 1), p('hound', 11, 0.5, 6)],
    [p('brute', 2, 4), p('bones', 20, 0.38, 5, 1), p('necro', 1, 1, 9)],
    [p('knight', 4, 2), p('ghost', 4, 1.2, 9, 1), p('bones', 12, 0.45, 12)],
    [p('necro', 2, 4), p('hound', 24, 0.25, 5, 1), p('knight', 6, 1, 12)],
    [p('brute', 3, 3.5, 0, 1), p('bones', 28, 0.3, 4), p('ghost', 9, 0.5, 14)],
    [p('knight', 11, 0.85), p('necro', 3, 3.5, 4, 1), p('hound', 22, 0.24, 13)],
    [p('ghost', 16, 0.42), p('brute', 3, 3, 5, 1), p('knight', 9, 0.9, 12), p('bones', 22, 0.28, 18, 1)],
    [p('king', 1, 1, 5), p('bones', 24, 0.5), p('knight', 8, 1.6, 16, 1), p('ghost', 10, 0.9, 30, 1), p('necro', 2, 6, 28), p('hound', 20, 0.35, 44), p('brute', 2, 5, 50, 1)],
  ] },
  // ---------------------------------------------------------------- the frozen lake
  { name: 'Кромка льда', about: 'Дорога идёт по тонкому льду. Он трескается от ударов башен, и мёртвые проваливаются. Утопленники выплывут.', hp: 4, grow: 0.5, gold: 0.56, start: 300, waves: [
    [p('drowned', 20, 0.48)],
    [p('bones', 28, 0.34), p('drowned', 11, 0.48, 8)],
    [p('hound', 11, 0.55), p('drowned', 17, 0.42, 7)],
    [p('knight', 7, 1.12), p('drowned', 22, 0.34, 6)],
    [p('drowned', 36, 0.26), p('hound', 22, 0.26, 9)],
    [p('knight', 11, 0.8), p('bones', 42, 0.22, 5), p('drowned', 20, 0.32, 14)],
    [p('brute', 2, 4), p('drowned', 39, 0.22, 5), p('hound', 28, 0.21, 14)],
    [p('drowned', 56, 0.19), p('knight', 13, 0.72, 6), p('brute', 2, 4, 13), p('hound', 31, 0.19, 20)],
  ] },
  { name: 'Рыбацкий посад', about: 'Ледяные стражи закованы в панцирь. Огонь его плавит, колокол раскалывает.', hp: 4.2, grow: 0.5, gold: 0.56, start: 300, waves: [
    [p('drowned', 22, 0.4)],
    [p('warden', 6, 1.44), p('drowned', 14, 0.4, 6)],
    [p('hound', 13, 0.5), p('drowned', 20, 0.36, 6)],
    [p('warden', 10, 1.04), p('bones', 25, 0.3, 6)],
    [p('ghost', 13, 0.48), p('drowned', 28, 0.29, 5)],
    [p('warden', 13, 0.8), p('hound', 25, 0.22, 7), p('drowned', 20, 0.32, 13)],
    [p('brute', 2, 4), p('warden', 11, 0.8, 6), p('ghost', 14, 0.4, 13)],
    [p('warden', 20, 0.6), p('drowned', 48, 0.2, 5), p('brute', 2, 4, 12), p('hound', 34, 0.18, 18)],
  ] },
  { name: 'Полынья', about: 'Ныряльщики проплывают подо льдом, где их не достать. Две дороги сходятся у самых ворот.', hp: 2.15, grow: 0.5, gold: 0.59, start: 320, waves: [
    [p('drowned', 20, 0.48), p('drowned', 8, 0.56, 8, 1)],
    [p('diver', 10, 0.72), p('bones', 20, 0.36, 5, 1)],
    [p('warden', 7, 1.12, 0, 1), p('drowned', 20, 0.36, 5)],
    [p('diver', 17, 0.48), p('hound', 17, 0.32, 7, 1)],
    [p('drowned', 28, 0.29, 0, 1), p('warden', 8, 0.96, 4), p('diver', 11, 0.48, 12)],
    [p('knight', 10, 0.88), p('diver', 17, 0.4, 6, 1), p('ghost', 11, 0.48, 13)],
    [p('brute', 2, 4, 0, 1), p('diver', 22, 0.34, 5), p('drowned', 25, 0.28, 12)],
    [p('warden', 13, 0.72), p('diver', 20, 0.34, 5, 1), p('drowned', 39, 0.22, 11), p('hound', 28, 0.19, 18, 1)],
  ] },
  { name: 'Белый лес', about: 'Ледяные великаны не боятся холода, зато лёд под ними трещит сам. Последним придёт Ледолом.', hp: 5.2, grow: 0.5, gold: 0.56, start: 300, waves: [
    [p('drowned', 30, 0.32)],
    [p('golem', 1, 1, 2), p('drowned', 20, 0.36, 5)],
    [p('diver', 20, 0.39), p('warden', 8, 0.86, 7)],
    [p('golem', 2, 5), p('hound', 24, 0.26, 5)],
    [p('knight', 12, 0.79), p('drowned', 41, 0.23, 5), p('diver', 13, 0.36, 14)],
    [p('golem', 2, 4), p('warden', 13, 0.71, 6), p('ghost', 17, 0.36, 13)],
    [p('drowned', 54, 0.19), p('diver', 24, 0.29, 7), p('golem', 2, 4, 12)],
    [p('jotun', 1, 1, 3), p('drowned', 43, 0.3), p('warden', 12, 0.86, 14), p('hound', 34, 0.21, 24), p('diver', 20, 0.36, 32)],
  ] },
  { name: 'Поющие камни', about: 'Плакальщицы лечат всех вокруг своей песней. Пока они живы, толпа не редеет.', hp: 3.15, grow: 0.5, gold: 0.58, start: 320, waves: [
    [p('drowned', 22, 0.4), p('hound', 11, 0.36, 8, 1)],
    [p('singer', 1, 1, 3), p('drowned', 22, 0.36)],
    [p('warden', 8, 0.96, 0, 1), p('diver', 14, 0.44, 5)],
    [p('singer', 2, 6, 2), p('knight', 8, 0.96), p('bones', 22, 0.32, 7, 1)],
    [p('golem', 2, 4, 0, 1), p('drowned', 31, 0.27, 5)],
    [p('singer', 2, 5, 3, 1), p('warden', 11, 0.8, 0, 1), p('hound', 22, 0.24, 9)],
    [p('ghost', 20, 0.34), p('diver', 20, 0.32, 6, 1), p('golem', 1, 1, 12)],
    [p('singer', 3, 4, 2), p('drowned', 45, 0.21), p('golem', 2, 4, 9, 1), p('warden', 11, 0.72, 16)],
  ] },
  { name: 'Две протоки', about: 'Мёртвые обходят крепость с двух сторон. Льда здесь много, пусть он поработает за тебя.', lives: 30, hp: 3.25, grow: 0.5, gold: 0.67, start: 460, waves: [
    [p('drowned', 12, 0.8), p('drowned', 12, 0.7, 10, 1)],
    [p('warden', 6, 1.28), p('bones', 22, 0.36, 3, 1)],
    [p('diver', 14, 0.48, 0, 1), p('hound', 17, 0.36, 6)],
    [p('golem', 1, 1), p('golem', 1, 1, 5, 1), p('drowned', 20, 0.36, 9)],
    [p('singer', 1, 1, 2), p('drowned', 25, 0.29), p('knight', 8, 0.96, 8, 1)],
    [p('warden', 6, 1.3, 0, 1), p('drowned', 20, 0.4, 4), p('diver', 9, 0.7, 13), p('ghost', 6, 0.8, 16, 1)],
    [p('singer', 1, 1, 3, 1), p('warden', 8, 0.88, 0, 1), p('drowned', 34, 0.26, 7), p('hound', 20, 0.27, 15, 1)],
    [p('golem', 2, 4), p('drowned', 36, 0.24, 3, 1), p('diver', 20, 0.34, 11), p('singer', 1, 1, 12, 1)],
    [p('warden', 14, 0.64), p('golem', 2, 4, 4, 1), p('singer', 2, 5, 8), p('drowned', 42, 0.21, 13, 1), p('hound', 34, 0.19, 20)],
  ] },
  { name: 'Сердце озера', about: 'Морена одевает в лёд всех мёртвых разом. Прибереги для неё колокол.', hp: 2.45, grow: 0.46, gold: 0.56, start: 320, waves: [
    [p('drowned', 25, 0.36), p('hound', 11, 0.36, 9, 1)],
    [p('warden', 8, 0.96), p('drowned', 17, 0.36, 5, 1)],
    [p('diver', 17, 0.4, 0, 1), p('knight', 7, 1.04, 5)],
    [p('golem', 2, 4), p('singer', 1, 1, 3), p('drowned', 22, 0.32, 7, 1)],
    [p('ghost', 17, 0.4), p('warden', 10, 0.8, 6, 1), p('hound', 20, 0.26, 13)],
    [p('singer', 2, 5, 2), p('drowned', 39, 0.24), p('diver', 17, 0.36, 9, 1)],
    [p('golem', 3, 3.4, 0, 1), p('warden', 11, 0.72, 6), p('necro', 2, 4, 13)],
    [p('knight', 14, 0.68), p('diver', 22, 0.29, 5, 1), p('singer', 2, 4, 10), p('drowned', 36, 0.22, 13)],
    [p('warden', 17, 0.6, 0, 1), p('golem', 3, 3, 5), p('hound', 36, 0.18, 13), p('ghost', 20, 0.32, 18, 1)],
    [p('morena', 1, 1, 5), p('drowned', 39, 0.36), p('warden', 11, 1.12, 14, 1), p('diver', 20, 0.4, 26), p('singer', 2, 6, 24), p('hound', 28, 0.26, 40, 1), p('golem', 2, 5, 46)],
  ] },
];
export const LEVELS: Level[] = DRAFTS.map((d, i) => {
  const got = Object.entries(GIFTS).filter(([n]) => Number(n) <= i).flatMap(([, g]) => g);
  return { n: i + 1, field: i + 1, start: 230, lives: 20, towers: ['arrow', 'fire', ...got.filter(g => g === 'ice' || g === 'bolt')] as BaseId[], bell: got.includes('bell'), spells: got.filter(g => g === 'rain' || g === 'wall') as SpellId[], top: got.includes('top') ? 3 : 2, ...d };
});
