/** Which tower suits which enemy, without a browser: node art/out/sim/dev-duel.js <enemy> [runs]. Prints how many times tougher
 *  the enemy may get before half of the battles are lost, for every tower. */
import { ENEMIES, type EnemyId, type TowerId, TOWERS } from './game/data';
import { LEVELS, type Pack } from './game/levels';
import { FIELDS } from './game/path';
import { type Enemy, Sim } from './game/sim';

declare const process: { argv: string[] };
const who = process.argv[2] as EnemyId, runs = Number(process.argv[3] ?? 6);
/** The company each enemy usually keeps. */
const crowd = (id: EnemyId): Pack[] => {
  const p = (id: EnemyId, n: number, gap: number, at = 0): Pack => ({ id, n, gap, at, road: 0 }), d = ENEMIES[id];
  if (id === 'necro' || id === 'singer') return [p(id, 2, 5), p(id === 'necro' ? 'bones' : 'drowned', 10, 0.8, 1)];
  if (d.boss) return [p(id, 1, 1)];
  if (d.lives > 2) return [p(id, 3, 3.5)];
  return [p(id, d.hp < 60 ? 20 : 9, d.hp < 60 ? 0.4 : 0.9)];
};
/** Fields with one road, so every tower sees every enemy. */
const GROUNDS = FIELDS.map((f, i) => ({ f, n: i + 1 })).filter(g => g.f.roads.length === 1 && g.f.spots.length > 7).slice(0, 4).map(g => g.n);
const seen = (n: number) => { const f = FIELDS[n - 1], at = { x: 0, z: 0, yaw: 0 }; return f.spots.map((s, i) => { let c = 0; for (let d = 0; d < f.roads[0].length; d += 0.5) { f.roads[0].at(d, 0, at); if (Math.hypot(at.x - s[0], at.z - s[1]) < 5.8) c++; } return { i, c }; }).sort((a, b) => b.c - a.c).map(x => x.i); };

/** `kit` towers of level two stand on the best spots; the share of the crowd's worth that is stopped comes back. */
function battle(field: number, kit: TowerId[], hard: number, seed: number) {
  const s = new Sim({ ...LEVELS[7], field, hp: hard, grow: 0, spells: [], bell: false, lives: 9999, waves: [crowd(who)] }, new Set(), seed), spots = seen(field);
  s.ice = [];
  // The order of the spots changes from battle to battle, so no tower always has the best one.
  const own = kit.map((id, i) => ({ id, spot: spots[(i + seed) % kit.length] }));
  for (const { id, spot } of own) { s.gold = 9999; const t = s.build(spot, 'arrow')!; t.id = id; t.level = 2; }
  s.callWave();
  let through = 0;
  for (let i = 0; i < 20 * 240 && s.state === 'play'; i++) { s.step(1 / 20); for (const e of s.events) if (e.k === 'leak') through += worth(e.e); s.events.length = 0; }
  return through;
}
/** Only the enemy in question counts; those it raises count a little. */
const worth = (e: Enemy) => (e.id === who ? 1 : 0.15);
const all = crowd(who).filter(p => p.id === who).reduce((a, p) => a + p.n, 0);
const margin = (kit: TowerId[]) => {
  let lo = 0.02, hi = 400;
  for (let i = 0; i < 13; i++) {
    const m = Math.sqrt(lo * hi); let lost = 0;
    for (let k = 0; k < runs; k++) lost += battle(GROUNDS[k % GROUNDS.length], kit, m, k * 31 + 5);
    if (lost / runs / all < 0.3) lo = m; else hi = m;
  }
  return Math.sqrt(lo * hi);
};
const MIX: TowerId[] = ['arrow', 'fire', 'bolt', 'arrow', 'fire', 'bolt'], base = margin(MIX);
const out: Record<string, [number, number]> = {};
for (const id of Object.keys(TOWERS) as TowerId[]) out[id] = [margin([id, id, id]), margin([...MIX, id, id]) / base];
console.log(JSON.stringify({ who, base, out }));
