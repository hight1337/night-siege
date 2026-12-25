/** Balance study without a browser: node art/out/sim/dev-sim.js <level> [runs] [json with changes to the level] */
import { BASE_IDS, type BaseId, COST, ENEMIES, isBase, type MergeId, merged, TREE } from './game/data';
import { LEVELS } from './game/levels';
import { FIELDS } from './game/path';
import { Sim } from './game/sim';
import { starsFor } from './game/data';

declare const process: { argv: string[] };
type Pilot = { goals: MergeId[] | 'random' | 'base'; bell: 'smart' | 'late' | 'never'; delay: number; /** How many of the best spots it chooses among. */ sloppy: number; perks: boolean; /** Stars earned per level so far. */ rate?: number; /** How well it throws spells: how many enemies it waits for, 0 never. */ magic?: number; /** Relics it puts on, best first. */ relics?: string[] };
const PARTS = {} as Record<MergeId, [BaseId, BaseId]>;
for (const a of BASE_IDS) for (const b of BASE_IDS) PARTS[merged(a, b)!] = [a, b];

/** Spots of a field from the one that sees most road to the least. */
const best = (field: number) => {
  const F = FIELDS[field - 1], at = { x: 0, z: 0, yaw: 0 };
  return F.spots.map((s, i) => { let c = 0; for (const r of F.roads) for (let d = 0; d < r.length; d += 0.5) { r.at(d, 0, at); if (Math.hypot(at.x - s[0], at.z - s[1]) < 5.8) c++; } return { i, c }; }).sort((a, b) => b.c - a.c).map(o => o.i);
};
const view = (field: number) => { const F = FIELDS[field - 1], at = { x: 0, z: 0, yaw: 0 }; return F.spots.map(s => F.roads.map(r => { let c = 0; for (let d = 0; d < r.length; d += 0.5) { r.at(d, 0, at); if (Math.hypot(at.x - s[0], at.z - s[1]) < 5.8) c++; } return c; })); };
/** What a sensible player owns by a level with that many stars. */
const WISH = ['arrow1', 'fire1', 'fort1', 'bell1', 'fire2', 'arrow2', 'fort2', 'ice1', 'bell2', 'bolt1', 'fire3', 'arrow3', 'fort3', 'magic1', 'bolt2', 'fire4', 'ice2', 'bell3', 'arrow4', 'fort4', 'bolt3', 'magic2', 'ice3', 'bell4', 'bolt4', 'magic3', 'ice4', 'magic4'];
const PRICE = Object.fromEntries(TREE.flatMap(b => b.perks.map(p => [p.id, p.cost])));
/** From which level on a relic can be owned: the one after the level that hides it. */
const FOUND: Record<string, number> = { glass: 4, lamp: 5, heart: 6, ring: 7, shard: 8, crown: 9, horn: 11, scale: 13, pearl: 14, mirror: 16 };
const wornBy = (p: Pilot, n: number) => (p.relics ?? ['heart', 'ring', 'lamp', 'glass']).filter(r => FOUND[r] <= n).slice(0, n > 11 ? 3 : n > 7 ? 2 : 1);
function perksFor(stars: number) { const s = new Set<string>(); for (const w of WISH) { if (PRICE[w] > stars) break; stars -= PRICE[w]; s.add(w); } return s; }

function play(n: number, p: Pilot, seed: number, hard = 1, change: object = {}) {
  const L = { ...LEVELS[n - 1], ...change }; L.hp *= hard;
  const s = new Sim(L, (change as any).perks ? new Set((change as any).perks as string[]) : new Set([...(p.perks ? perksFor(Math.floor((n - 1) * (p.rate ?? 2.3))) : []), ...wornBy(p, n)]), seed), BEST = best(L.field);
  if ((change as any).noIce) s.ice = [];
  let r = seed * 7 + 1; const R = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  // Looks at which roads the next waves use and covers the one that is guarded worst.
  const seen = view(L.field), free = () => {
    const use = [0, 0]; L.waves.slice(Math.max(0, s.wave - 1), s.wave + 2).forEach((w, k) => { for (const q of w) use[q.road] += ENEMIES[q.id].hp * q.n * (k ? 1 : 4); });
    const guard = [0, 0]; for (const t of s.towers) for (const k of [0, 1]) guard[k] += (seen[t.spot][k] ?? 0) * (isBase(t.id) ? 1 : 2.4) * t.level;
    const val = (i: number) => [0, 1].reduce((v, k) => v + (seen[i][k] ?? 0) * (use[k] ? use[k] / (use[0] + use[1]) : 0) / (30 + guard[k]), 0);
    return BEST.filter(i => !s.at(i)).sort((x, y) => val(y) - val(x));
  };
  const order = () => { const f = free(); return f[Math.min(f.length - 1, (R() * p.sloppy) | 0)]; };
  const all: MergeId[] = p.goals === 'random' || p.goals === 'base' ? [] : p.goals.filter(g => PARTS[g].every(b => L.towers.includes(b)));
  const want: BaseId[] = []; let think = 0, gi = 0, up = 0, quiet = 0, wait = 0, cast = 0; const F = FIELDS[L.field - 1], spot = { x: 0, z: 0, yaw: 0 };
  const lost: number[] = []; let sunk = 0;
  while (s.state === 'play' && s.time < 1800) {
    if (s.wave === 0 && s.time > 6) s.callWave();
    s.step(1 / 20);
    for (const e of s.events) if (e.k === 'leak') lost.push(s.wave); else if (e.k === 'sink') sunk++;
    s.events.length = 0;
    if (s.wave && !s.enemies.length) quiet += 1 / 20;
    if (p.bell !== 'never' && s.soul >= s.need && (s.enemies.length > (p.bell === 'late' ? 14 : 9) || s.towers.some(t => t.chained > 0))) { if ((wait += 1 / 20) > (p.bell === 'late' ? 2.5 : 0.5)) { s.ring(); wait = 0; } }
    // Magic: rain on the thickest crowd, a wall in front of whoever is close to the gate.
    const need = p.magic ?? 7;
    if (need && s.magic.some(m => m.n) && (cast -= 1 / 20) <= 0) {
      cast = 0.7;
      for (const m of s.magic) if (m.n) {
        if (m.id === 'rain') { let top = 0, at: any = null; for (const e of s.enemies) { const c = s.enemies.reduce((a, o) => a + +(Math.hypot(o.x - e.x, o.z - e.z) < 2.2) * (ENEMIES[o.id].boss ? 5 : 1), 0); if (c > top) { top = c; at = e; } } if (top >= need) s.cast('rain', at.x, at.z); }
        else { const late = s.enemies.filter(e => !ENEMIES[e.id].free && !e.wall && e.d > L.field * 0 + F.roads[e.road].length * 0.62).sort((a, b) => b.d - a.d); if (late.length >= Math.max(3, need - 3)) { const e = late[0]; F.roads[e.road].at(Math.min(F.roads[e.road].length - 3, e.d + 1.5), 0, spot); s.cast('wall', spot.x, spot.z); } }
      }
    }
    // Everyone gets bored: a clear road means the next wave is called.
    if (s.resting && s.wave && !s.enemies.length && s.gold < 90) s.callWave();
    if ((think -= 1 / 20) > 0) continue;
    think = p.delay;
    if (p.goals === 'random') {
      const q = R();
      if (q < 0.45 && free().length) s.build(order(), L.towers[(R() * L.towers.length) | 0]);
      else if (q < 0.75 && s.towers.length) s.upgrade(s.towers[(R() * s.towers.length) | 0]);
      else { const b = s.towers.filter(t => isBase(t.id)); if (b.length > 3) s.merge(b[0], b[1 + ((R() * (b.length - 1)) | 0)]); }
      continue;
    }
    if (p.goals === 'base') {
      const plan = (['arrow', 'fire', 'ice', 'arrow', 'bolt', 'fire', 'bolt', 'arrow', 'ice', 'bolt', 'fire', 'arrow'] as BaseId[]).map(b => L.towers.includes(b) ? b : 'arrow');
      const k = s.towers.length;
      if (free().length && (k < 5 || s.towers.every(t => t.level > 1))) s.build(order(), plan[k]);
      else { const t = [...s.towers].sort((a, b) => a.level - b.level)[0]; if (t) s.upgrade(t); }
      continue;
    }
    const goal = all[gi % all.length], spare = s.towers.filter(t => isBase(t.id));
    if (!want.length && !spare.length) want.push(...PARTS[goal]);
    if (up >= 2) { const t = s.towers.filter(t => !isBase(t.id) && s.upgradePrice(t) !== null).sort((a, b) => a.level - b.level || BEST.indexOf(a.spot) - BEST.indexOf(b.spot))[0]; if (t) { if (s.upgrade(t)) up = 0; continue; } }
    if (want.length) { if (free().length && s.gold >= COST[want[0]]) s.build(order(), want.shift()!); else if (!free().length) up = 9; continue; }
    if (spare.length > 1 && s.gold >= s.mergeCost) { const [a, b] = [...spare].sort((x, y) => BEST.indexOf(y.spot) - BEST.indexOf(x.spot)); if (s.merge(a, b)) { gi++; up++; } }
  }
  return { won: s.state === 'won', endless: s.state === 'play', stars: s.state === 'won' ? starsFor(s.lives, s.full) : 0, lives: s.lives / s.full, time: s.time, quiet, wave: s.wave, lost, rings: s.rings, casts: s.casts, merges: s.merges, gold: s.gold, sunk, kills: s.kills };
}

const MIX: MergeId[] = ['pitch', 'dragon', 'ballista', 'winter', 'spark', 'steam', 'comet'], SMART: MergeId[] = ['dragon', 'aurora', 'winter', 'comet', 'thunder', 'dragon'];
export const PILOTS: Record<string, Pilot> = {
  chaos: { goals: 'random', bell: 'late', delay: 4, sloppy: 5, perks: true },
  usual: { goals: MIX, bell: 'late', delay: 3, sloppy: 3, perks: true },
  beginner: { goals: MIX, bell: 'late', delay: 7, sloppy: 6, perks: true, magic: 11 },
  skilled: { goals: SMART, bell: 'smart', delay: 1, sloppy: 1, perks: true, magic: 5 },
  archer: { goals: ['ballista', 'pitch', 'spark', 'shard'], bell: 'late', delay: 2, sloppy: 2, perks: true },
  fiery: { goals: ['dragon', 'pitch', 'steam', 'comet'], bell: 'late', delay: 2, sloppy: 2, perks: true },
  icy: { goals: ['winter', 'aurora', 'steam', 'shard'], bell: 'late', delay: 2, sloppy: 2, perks: true },
  stormy: { goals: ['thunder', 'aurora', 'comet', 'spark'], bell: 'late', delay: 2, sloppy: 2, perks: true },
  oneStar: { goals: MIX, bell: 'late', delay: 5, sloppy: 4, perks: true, rate: 1 },
  noPerks: { goals: MIX, bell: 'late', delay: 3, sloppy: 3, perks: false },
  noMerge: { goals: 'base', bell: 'late', delay: 3, sloppy: 2, perks: true },
  noMagic: { goals: MIX, bell: 'late', delay: 3, sloppy: 3, perks: true, magic: 0 },
  noRelic: { goals: MIX, bell: 'late', delay: 3, sloppy: 3, perks: true, relics: [] },
  noBell: { goals: MIX, bell: 'never', delay: 3, sloppy: 3, perks: true },
};
const n = Number(process.argv[2]), runs = Number(process.argv[3] ?? 10), change = JSON.parse(process.argv[4] ?? '{}'), names = process.argv[5]?.split(',') ?? Object.keys(PILOTS);
/** How many times tougher enemies may get before this pilot wins only every second battle. */
const margin = (p: Pilot) => { let lo = 0.25, hi = 12; for (let i = 0; i < 8; i++) { const m = Math.sqrt(lo * hi); let w = 0; for (let k = 0; k < runs; k++) w += +play(n, p, k * 7919 + 13, m, change).won; if (w * 2 >= runs) lo = m; else hi = m; } return Math.sqrt(lo * hi); };
const out: Record<string, any> = {};
for (const name of names) {
  const p = PILOTS[name], r = Array.from({ length: runs }, (_, k) => play(n, p, k * 104729 + 7, 1, change)), avg = (f: (x: (typeof r)[0]) => number) => r.reduce((a, x) => a + f(x), 0) / runs;
  const waves = (change as any).waves ?? LEVELS[n - 1].waves;
  const m = margin(p), hard = Array.from({ length: runs }, (_, k) => play(n, p, k * 611953 + 3, m * 1.12, change));
  out[name] = { edge: waves.map((_: unknown, w: number) => hard.reduce((a, x) => a + x.lost.filter(l => l === w + 1).length, 0) / runs), win: avg(x => +x.won), stars: avg(x => x.stars), margin: m, min: avg(x => x.time) / 60, quiet: avg(x => x.quiet), endless: avg(x => +x.endless), rings: avg(x => x.rings), casts: avg(x => x.casts), merges: avg(x => x.merges), gold: avg(x => x.gold), sunk: avg(x => x.sunk / x.kills), leaks: waves.map((_: unknown, w: number) => avg(x => x.lost.filter(l => l === w + 1).length)) };
}
console.log(JSON.stringify({ n, out }));
