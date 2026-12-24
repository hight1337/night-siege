import { BASE_IDS, type BaseId, type BranchId, type RelicId, RELICS, TREE } from './game/data';
import { type Gift, GIFTS, LEVELS, type Place, PLACES, placeOf } from './game/levels';
import { save } from './save';

const COSTS = new Map(TREE.flatMap(b => b.perks.map(p => [p.id, p.cost] as const)));
/** After which level a branch of improvements opens: there is nothing to improve before. */
const OPENS: Partial<Record<BranchId, number>> = { ice: 1, bell: 1, bolt: 2, magic: 4 };

/** What the player has won and what they spent it on. */
export class Campaign {
  private stars: Record<number, number> = {};
  readonly perks = new Set<string>();
  /** Relics taken into battle, in the order of their niches. */
  readonly worn: RelicId[] = [];

  constructor() {
    const s = save.json('siege.stars'), t = save.json('siege.tree');
    if (s && typeof s === 'object') for (const l of LEVELS) { const n = Math.floor(Number(s[l.n])); if (n >= 1 && n <= 3 && this.open(l.n)) this.stars[l.n] = n; }
    // A damaged or outdated save must never give more than was earned.
    if (Array.isArray(t)) for (const b of TREE) for (const p of b.perks) if (t.includes(p.id) && this.can(p.id)) this.perks.add(p.id);
    const r = save.json('siege.relics');
    if (Array.isArray(r)) for (const id of r) if (this.has(id) && !this.worn.includes(id) && this.worn.length < this.niches) this.worn.push(id);
  }
  best(n: number) { return this.stars[n] ?? 0; }
  open(n: number) { return n === 1 || this.best(n - 1) > 0; }
  /** The level to play next. */
  get current() { return LEVELS.find(l => !this.best(l.n))?.n ?? LEVELS.length; }
  get done() { return LEVELS.every(l => this.best(l.n)); }
  /** The land where the next level lies, and what is known of any land. */
  get place(): Place { return placeOf(this.current); }
  reached(p: Place) { return this.open(p.from); }
  get lands() { return PLACES.filter(p => this.reached(p)); }
  starsIn(p: Place) { let n = 0; for (let i = p.from; i <= p.to; i++) n += this.best(i); return n; }
  cleared(p: Place) { return this.best(p.to) > 0; }
  get total() { return Object.values(this.stars).reduce((a, b) => a + b, 0); }
  get free() { let n = this.total; for (const p of this.perks) n -= COSTS.get(p)!; return n; }
  /** Every tower opened so far. */
  get towers(): BaseId[] { const g = Object.entries(GIFTS).filter(([n]) => this.best(Number(n))).flatMap(([, l]) => l); return BASE_IDS.filter(b => b === 'arrow' || b === 'fire' || g.includes(b)); }

  // ---------------------------------------------------------------- relics
  has(id: RelicId) { const r = RELICS.find(r => r.id === id); return !!r && this.best(r.from) >= r.stars; }
  get relics() { return RELICS.filter(r => this.has(r.id)); }
  /** How many may be worn at once. */
  get niches() { return 1 + +!!this.best(7) + +!!this.best(11); }
  /** Puts a relic on or takes it off; the oldest one leaves when there is no room. */
  wear(id: RelicId) {
    const i = this.worn.indexOf(id);
    if (!this.has(id)) return false;
    if (i >= 0) this.worn.splice(i, 1); else { if (this.worn.length >= this.niches) this.worn.shift(); this.worn.push(id); }
    save.set('siege.relics', JSON.stringify(this.worn)); return true;
  }
  /** A free niche while something could fill it. */
  get idle() { return this.worn.length < Math.min(this.niches, this.relics.length); }
  /** Everything that changes the rules of a battle. */
  get powers(): ReadonlySet<string> { return new Set<string>([...this.perks, ...this.worn]); }

  /** Writes the result down; tells how many stars are new and what the first victory opened. */
  win(n: number, stars: number): { more: number; gifts: Gift[]; relic: RelicId | null } {
    const was = this.best(n), more = Math.max(0, stars - was), found = RELICS.find(r => r.from === n && was < r.stars && stars >= r.stars);
    if (more) { this.stars[n] = stars; save.set('siege.stars', JSON.stringify(this.stars)); }
    // The first relic goes straight into its niche: an empty one helps nobody.
    if (found && this.worn.length < this.niches) this.wear(found.id);
    return { more, gifts: was ? [] : GIFTS[n] ?? [], relic: found?.id ?? null };
  }

  /** The level whose victory opens this branch. */
  opensAfter(b: BranchId) { return OPENS[b] ?? 1; }
  branchOpen(b: BranchId) { return !OPENS[b] || this.best(OPENS[b]!) > 0; }
  /** Next in its branch, open and affordable. */
  can(id: string) {
    const b = TREE.find(b => b.perks.some(p => p.id === id))!, i = b.perks.findIndex(p => p.id === id);
    return !this.perks.has(id) && this.branchOpen(b.id) && (i === 0 || this.perks.has(b.perks[i - 1].id)) && this.free >= COSTS.get(id)!;
  }
  get anything() { return [...COSTS.keys()].some(id => this.can(id)); }
  buy(id: string) { if (!this.can(id)) return false; this.perks.add(id); this.keep(); return true; }
  reset() { this.perks.clear(); this.keep(); }
  private keep() { save.set('siege.tree', JSON.stringify([...this.perks])); }
}
