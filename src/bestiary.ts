import { type BaseId, type Element, ENEMIES, type EnemyId, type MergeId, PARENTS } from './game/data';
import ADVICE from './game/advice.json';
import { save } from './save';

const known = (x: unknown): x is EnemyId => typeof x === 'string' && Object.hasOwn(ENEMIES, x);
const load = (key: string) => { const l = save.json(key); return new Set<EnemyId>(Array.isArray(l) ? l.filter(known) : []); };

/** Enemies the player has faced, and those whose page they have already read. */
class Bestiary {
  private readonly met = load('siege.met'); private readonly read = load('siege.read');
  has(id: EnemyId) { return this.met.has(id); }
  /** True the first time ever. */
  meet(id: EnemyId) {
    if (this.met.has(id)) return false;
    this.met.add(id); save.set('siege.met', JSON.stringify([...this.met]));
    return true;
  }
  get count() { return this.met.size; }
  fresh(id: EnemyId) { return this.met.has(id) && !this.read.has(id); }
  get news() { return [...this.met].some(id => !this.read.has(id)); }
  open(id: EnemyId) { if (this.fresh(id)) { this.read.add(id); save.set('siege.read', JSON.stringify([...this.read])); } }
}
export const bestiary = new Bestiary();

/** Up to three merged towers that suit best against an enemy, of those the player can build. The order is measured by tools/foes.mjs. */
export const advice = (id: EnemyId, have: BaseId[]) => (ADVICE as Record<EnemyId, string[]>)[id].filter(t => PARENTS[t as MergeId].every(p => have.includes(p))).slice(0, have.length > 2 ? 3 : 2) as MergeId[];

/** Everything that works on it better or worse than usual: the element, the sign over it, how much and in a word what. */
export function traits(id: EnemyId) {
  const d = ENEMIES[id], out: { el: BaseId; sign: 'up' | 'down' | 'no'; big: string; text: string }[] = [];
  const EL: [Element, BaseId, string][] = [['fire', 'fire', 'огонь'], ['bolt', 'bolt', 'молния'], ['cold', 'ice', 'холод'], ['phys', 'arrow', 'стрелы']];
  const firm = d.free || d.cold;
  for (const [e, el, text] of EL) {
    const w = d.weak?.[e], big = w ? `×${String(w).replace('.', ',')}` : '';
    if (e === 'fire' && d.shell) out.push({ el, sign: 'up', big: '×2', text: 'по панцирю' });
    else if (e === 'cold' && firm) out.push({ el, sign: 'no', big: w && w < 1 ? big : '', text: 'не замедлить' });
    else if (w && w !== 1) out.push({ el, sign: w > 1 ? 'up' : 'down', big, text });
  }
  return out;
}
/** One to five, for the pips. */
export const toughness = (id: EnemyId) => 1 + [60, 170, 400, 1000].filter(x => ENEMIES[id].hp > x).length;
export const swiftness = (id: EnemyId) => 1 + [0.7, 1.12, 1.45, 2].filter(x => ENEMIES[id].speed > x).length;
