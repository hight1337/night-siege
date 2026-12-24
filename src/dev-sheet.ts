/** Dev only: lines up one creature in seven phases of a walk, a blow or a death, or a row of towers. */
export async function sheet(G: any, id: string, kind: 'walk' | 'act' | 'die', only = 7) {
  const { sim, view } = G, S = view.crowds[id], L: any[] = [], n = 7, w = Math.max(1.5, S.head * 0.75);
  G.hold = true; view.corpses = []; sim.shots = []; sim.pools = [];
  for (const k in view.crowds) view.crowds[k].mesh.position.y = 4;
  for (let i = 0; i < n; i++) {
    sim.spawn(id, 0, 2, false);
    const e = sim.enemies.pop();
    Object.assign(e, { x: -2 + (i - 3) * w, z: 2, yaw: 1.15, t: 5, step: kind === 'walk' ? (i * Math.PI * 2) / n / S.perMetre : 0.3 });
    if (i < only || (only < 7 && i % 3 === 0)) L.push(e);
  }
  sim.events.length = 0;
  const lasts: any = { bones: 1.35, hound: 1.2, knight: 1.9, ghost: 1.25, brute: 1.9, necro: 1.7, king: 3.6, drowned: 1.6, warden: 1.9, diver: 1.3, singer: 1.5, golem: 1.9, jotun: 1.9, morena: 3.4 };
  if (kind === 'die') { sim.enemies = []; G.speed = 0; L.forEach((e, i) => { view.bury(e, false); const c = view.corpses[i]; c.seed = 1.3; c.amp = 1; c.t = ((i + 0.6) / L.length) * lasts[id]; }); }
  else {
    sim.enemies = L; G.speed = 1;
    L.forEach((e, i) => { const v = view.look(e); v.amp = 1; v.yaw = 1.15; if (kind === 'act') { v.blow = -1; Object.defineProperty(v, 'act', { get: () => [0.3, 0.6, 1, 1.15, 1.3, 1.6, 1.9][i], set() {} }); v.amp = 0; e.stun = 1; } });
  }
  G.look(-2, 4 + S.head * 0.5, 2, w * n * 1.5, 0, 0.16);
  await new Promise(r => setTimeout(r, 450));
}
export async function row(G: any, ids: string[], wait = 900, level = 1) {
  const { sim, view } = G;
  G.hold = false; G.speed = 1; view.reset(); sim.enemies = []; sim.towers = []; sim.shots = []; sim.pools = []; sim.rest = 999; sim.lives = 999;
  for (const k in view.crowds) view.crowds[k].mesh.position.y = 0;
  const L = ids.map((id, i) => { const t: any = { uid: 9000 + i + Math.random(), id, spot: 50 + i, x: 1.5 + i * 3.6, z: 4 - 0 * i, level, cd: 0.3, yaw: 0, spent: 1, chained: 0, hot: 0, kills: 0 }; sim.towers.push(t); view.raise(t, true); return t; });
  G.look(1.5 + (ids.length - 1) * 1.8, 1.8, 4, 4 + ids.length * 3.4, 0.1, 0.3);
  await new Promise(r => setTimeout(r, wait));
  return L.length;
}
/** Plays the real game on its own until a condition holds: covers the busiest road, merges, upgrades, rings. */
export async function pilot(G: any, until: (s: any) => boolean, limit = 50000) {
  const s = G.sim, F = s.field, at = { x: 0, z: 0, yaw: 0 }, COST: any = { arrow: 70, fire: 100, ice: 80, bolt: 110 }, t0 = performance.now();
  const seen = F.spots.map((q: number[]) => F.roads.map((r: any) => { let c = 0; for (let d = 0; d < r.length; d += 0.5) { r.at(d, 0, at); if (Math.hypot(at.x - q[0], at.z - q[1]) < 5.8) c++; } return c; }));
  const spot = () => { const g = F.roads.map((_: any, k: number) => s.towers.reduce((a: number, t: any) => a + seen[t.spot][k] * (COST[t.id] ? 1 : 2.4) * t.level, 0)); const v = (i: number) => seen[i].reduce((a: number, c: number, k: number) => a + c / (30 + g[k]), 0); return F.spots.map((_: any, i: number) => i).filter((i: number) => !s.at(i)).sort((a: number, b: number) => v(b) - v(a))[0]; };
  const want = ['fire', 'arrow', 'bolt', 'ice', 'fire', 'fire', 'ice', 'ice', 'arrow', 'bolt', 'arrow', 'arrow', 'fire', 'ice', 'bolt', 'bolt'].filter(b => s.level.towers.includes(b));
  let i = 0, up = 0;
  while (s.state === 'play' && !until(s) && performance.now() - t0 < limit) {
    if (s.wave === 0 && s.gold <= 110) s.callWave();
    const base = s.towers.filter((t: any) => COST[t.id]), done = s.towers.filter((t: any) => !COST[t.id] && s.upgradePrice(t) !== null).sort((a: any, b: any) => a.level - b.level);
    if (base.length > 1) { if (s.gold >= s.mergeCost) { G.view.mergeFrom(base[1], base[0]); s.merge(base[1], base[0]); up++; } }
    else if (up >= 2 && done.length) { if (s.upgrade(done[0])) up = 0; }
    else { const f = spot(); if (f !== undefined) { if (s.build(f, want[i % want.length])) i++; } else up = 9; }
    if (s.level.bell && s.soul >= s.need && (s.enemies.length > 9 || s.towers.some((t: any) => t.chained > 0))) s.ring();
    for (const m of s.magic) if (m.n) {
      if (m.id === 'rain') { let top = 0, at: any = null; for (const e of s.enemies) { const c = s.enemies.reduce((a: number, o: any) => a + +(Math.hypot(o.x - e.x, o.z - e.z) < 2.2), 0); if (c > top) { top = c; at = e; } } if (top >= 7) s.cast('rain', at.x, at.z); }
      else { const e = s.enemies.filter((e: any) => !e.under && e.id !== 'ghost' && !e.wall && e.d > F.roads[e.road].length * 0.62).sort((a: any, b: any) => b.d - a.d); if (e.length > 3) { F.roads[e[0].road].at(Math.min(F.roads[e[0].road].length - 1, e[0].d + 2), 0, at); s.cast('wall', at.x, at.z); } }
    }
    await G.run(0.5);
  }
  return `этап ${s.level.n} волна ${s.wave} ворота ${s.lives}/${s.full} золото ${Math.floor(s.gold)} башен ${s.towers.length} слияний ${s.merges} время ${Math.round(s.time)} ${s.state} за ${Math.round((performance.now() - t0) / 1000)}с`;
}

/** Does anything of the battle interface lie on a tower spot, on something else, or outside the window? All levels, at the present size of the window. */
export async function cover(G: any) {
  const out: string[] = [], n0 = 15;
  const cross = (a: number[], b: number[]) => [Math.min(a[2], b[2]) - Math.max(a[0], b[0]), Math.min(a[3], b[3]) - Math.max(a[1], b[1])];
  for (let n = 1; n <= n0; n++) {
    G.play(n); await G.run(0.1);
    const V = G.stage, rem = parseFloat(getComputedStyle(document.documentElement).fontSize), L: [string, number[]][] = [];
    for (const s of ['.purse', '.tools', '.powers', '.spawn > button', '.spawn .price']) for (const e of document.querySelectorAll(s)) { const r = e.getBoundingClientRect(); if (r.width > 1) L.push([s, [r.left, r.top, r.right, r.bottom]]); }
    for (const s of ['.meet', '.hint']) { const e = document.querySelector<HTMLElement>(s)!, l = parseFloat(e.style.left), t = parseFloat(e.style.top); L.push([s, [l, t, l + (parseFloat(e.style.width) || 18 * rem), t + (parseFloat(e.style.height) || 6.4 * rem)]]); }
    for (const [s, b] of L) {
      if (b[0] < -1 || b[1] < -1 || b[2] > innerWidth + 1 || b[3] > innerHeight + 1) out.push(`${n}${s} off ${b.map(Math.round)}`);
      G.sim.field.spots.forEach(([x, z]: number[], i: number) => { const c = V.whole(x, 0.1, z), q = V.whole(x + 1.55, 0.1, z).x - c.x, [w, h] = cross(b, [c.x - q, c.y - q * 0.7, c.x + q, c.y + q * 0.7]); if (w > 3 && h > 3) out.push(`${n}${s}×spot${i} ${Math.round(w)}x${Math.round(h)}`); });
    }
    L.forEach(([s, a], i) => L.slice(i + 1).forEach(([t, b]) => { const [w, h] = cross(a, b); if (w > 3 && h > 3 && !(s.startsWith('.spawn') && t.startsWith('.spawn'))) out.push(`${n}${s}×${t} ${Math.round(w)}x${Math.round(h)}`); }));
  }
  return `${innerWidth}x${innerHeight}: ${out.join('; ') || 'clean'}`;
}
