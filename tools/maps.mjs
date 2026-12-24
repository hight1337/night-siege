// Lays out the roads of every level and finds the building spots that see the most road.
// node tools/maps.mjs  ->  src/game/maps.json, and a drawing of all maps in art/out/maps.ppm
import { readFileSync, writeFileSync } from 'fs';
const R = { at: [20.5, -1.5], yaw: -0.62 }, L = { at: [-20.5, -1.5], yaw: 0.62 };
const inR = [[14.5, 7.5], [17.2, 3.6]], inL = [[-14.5, 7.5], [-17.2, 3.6]];
const fork = [[-1, -0.5], [4.5, -1.5], [7.5, 2.5], [9.5, 7.5], ...inR];
const MAPS = [
  { n: 8, fort: R, paths: [[[-25.5, -6], [-21.5, -6], [-15, -5.5], [-11, -0.5], [-7, 4.8], [-0.5, 5], [3, -0.5], [7.5, -3.8], [10.3, 1], [11, 6.8], ...inR]] },
  { n: 8, fort: L, paths: [[[10, -17], [9.8, -13.5], [13, -9], [18, -4], [16.5, 3], [10, 6.5], [3.8, 3.6], [0, -2.4], [-5, -5.2], [-9.4, -1.6], [-10, 5], ...inL]] },
  { n: 9, fort: R, paths: [[[-25.5, 3], [-21, 3], [-15, 5.2], [-9, 8], [-3.2, 5.4], [0, 0], [4.8, -4.6], [9.8, -3.2], [10.2, 3], [11, 7], ...inR], [[-9, -17], [-9, -13.5], [-11.5, -8.5], [-7, -3.8], [0, 0], [4.8, -4.6], [9.8, -3.2], [10.2, 3], [11, 7], ...inR]] },
  { n: 7, fort: R, paths: [[[-16, -17], [-16, -13], [-15, -7], [-10, -1], [-3, 3.6], [3.6, 3], [5, -3], [0.4, -6.6], [-4.8, -3.4], [-6, 3], [-2, 8.6], [5, 9.4], [10.5, 8.4], ...inR]] },
  { n: 10, fort: L, paths: [[[25.5, -6], [21, -6], [16, -4], [14, 1.8], [9, 6], [3, 4.4], [0, -1], [-5, -3.8], [-9.4, -0.8], [-10.4, 5], ...inL], [[2, -17], [2, -13.5], [6, -9.8], [4.6, -5], [0, -1], [-5, -3.8], [-9.4, -0.8], [-10.4, 5], ...inL]] },
  { n: 10, fort: R, paths: [[[-25.5, 7], [-21, 7], [-15.6, 8], [-12, 3.5], [-15, -2.5], [-11.6, -8], [-5.6, -7.2], [-4.6, -1], [-5, 5.6], [0.5, 9.2], [5.4, 5.6], [4.4, -1], [6.8, -6.6], [10.6, -3.6], [10.4, 3.2], [11.4, 7.4], ...inR]] },
  { n: 12, fort: { at: [0, -2.5], yaw: 0 }, paths: [[[-25.5, -8], [-21, -8], [-14.5, -8], [-10.8, -2.8], [-15.4, 2.6], [-12.4, 8.4], [-5.4, 9.2], [0, 8.4], [0, 3.8]], [[25.5, -4], [21, -4], [15.4, -7.8], [10.8, -4], [12, 1.8], [17, 5.4], [12.6, 10], [5.4, 9.2], [0, 8.4], [0, 3.8]]] },
  { fort: R, paths: [[[-25.5, -8.6], [-22, -8.4], [-17, -7.5], [-13.5, -3], [-16, 2.5], [-13, 7.5], [-7, 8], [-3.5, 4], ...fork], [[1.6, -17], [1.4, -14], [-1.5, -10.5], [-4.5, -6], ...fork]],
    spots: [[-17.2, -4.8], [-10.8, -4.6], [-12.6, 1.4], [-9.6, 5.4], [-7.0, -4.4], [-4.2, 9.4], [1.5, -4.1], [2.4, 1.6], [5.2, 6.2], [11.4, 4.6], [8.0, -1.0], [12, 10.6]] },
  // the frozen lake; `thin` is [road, share of its length, radius] of every patch of thin ice
  { n: 9, fort: R, thin: [[0, .3, 2.9], [0, .62, 2.9]], paths: [[[-25.5, -7], [-21, -7], [-14, -7.5], [-9, -3], [-10, 3.5], [-4, 7.5], [2.5, 4.5], [3.5, -2.5], [8.5, -5.5], [11, 0], [11, 6.8], ...inR]] },
  { n: 9, fort: L, thin: [[0, .24, 2.9], [0, .58, 3]], paths: [[[25.5, 4], [21, 4], [15, 7], [9.5, 3], [12, -4], [6.5, -8.5], [0, -6], [-1, 1], [-5, -3.5], [-9.5, -1], [-10, 5.5], ...inL]] },
  { n: 10, fort: R, thin: [[0, .36, 3], [0, .62, 2.9], [1, .3, 2.8]], paths: [[[-25.5, 6], [-21, 6], [-15, 8], [-9.5, 4], [-5, -1], [1, .5], [5, 5.5], [9.5, 7.4], ...inR], [[3, -17], [3, -13.5], [-1.5, -9.5], [3.5, -6], [8, -2.5], [9, 3], [9.5, 7.4], ...inR]] },
  { n: 10, fort: R, thin: [[0, .22, 2.8], [0, .47, 2.9], [0, .72, 2.9]], paths: [[[-12, -17], [-12, -13.5], [-17, -9], [-16, -2], [-10, 1], [-4, -3], [-5, -9], [1.5, -9.5], [4.5, -4], [.5, 2], [-4, 7], [2, 9.8], [8.5, 7.4], ...inR]] },
  { n: 10, fort: L, thin: [[0, .25, 2.9], [0, .7, 3], [1, .22, 2.8]], paths: [[[25.5, -3], [21, -3], [15.5, -6], [11, -1], [13, 5.5], [6.5, 8.5], [2, 3.5], [-2, -2], [-7, -4.5], [-10.5, 0], [-10.4, 5.4], ...inL], [[-3, -17], [-3, -14], [1.5, -10], [-1.5, -6], [-2, -2], [-7, -4.5], [-10.5, 0], [-10.4, 5.4], ...inL]] },
  { n: 12, fort: { at: [0, -2.5], yaw: 0 }, thin: [[0, .3, 2.8], [0, .6, 2.9], [1, .3, 2.8], [1, .6, 2.9]], paths: [[[-25.5, -2], [-21, -2], [-17, -7], [-11.5, -6], [-11, .5], [-16.5, 4.5], [-12.4, 9.4], [-5.4, 9.2], [0, 8.4], [0, 3.8]], [[25.5, -7], [21, -7], [15, -8], [11, -3.5], [15.5, 1], [18, 6.5], [12.4, 9.6], [5.4, 9.2], [0, 8.4], [0, 3.8]]] },
  { n: 12, fort: R, thin: [[0, .3, 2.9], [0, .66, 3.1], [1, .26, 2.8]], paths: [[[-25.5, 0], [-22, 0], [-17, -4.5], [-11.5, -2], [-12.5, 4.5], [-7, 8.6], [-1.5, 5.5], [0, -.5], [5, -3.5], [9.3, .5], [10.2, 6.8], ...inR], [[-6, -17], [-6, -14], [-1, -10.5], [-4.5, -5.5], [0, -.5], [5, -3.5], [9.3, .5], [10.2, 6.8], ...inR]] },
];
const cr = P => { const o = []; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; for (let k = 0; k < 40; k++) { const t = k / 40; o.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3))); } } o.push(P.at(-1)); return o; };
const hyp = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const W = 480, H = 300, img = Buffer.alloc(W * 4 * H * 4 * 3, 30);
const out = MAPS.map((m, idx) => {
  const roads = m.paths.map(cr), all = roads.flat(), c = Math.cos(m.fort.yaw), s = Math.sin(m.fort.yaw);
  const fd = (x, z) => { const dx = x - m.fort.at[0], dz = z - m.fort.at[1]; return Math.max(Math.abs(dx * c - dz * s) - 6.4, Math.abs(dx * s + dz * c) - 6.2); };
  // even samples of road, shared stretches counted once
  const pts = []; for (const r of roads) for (let i = 1; i < r.length; i++) { const l = hyp(r[i], r[i - 1]); if (!pts.some(p => p.r !== r && hyp(p.p, r[i]) < 0.35) && Math.abs(r[i][0]) < 24) pts.push({ p: r[i], l, r }); }
  const cover = (q, rad) => pts.reduce((a, p) => a + (hyp(p.p, q) < rad ? p.l : 0), 0);
  const ice = (m.thin ?? []).map(([k, f, r]) => { const P = roads[k], len = P.slice(1).reduce((a, p, i) => a + hyp(p, P[i]), 0); let l = 0, i = 1; for (; i < P.length - 1 && (l += hyp(P[i], P[i - 1])) < len * f; i++); return [+P[i][0].toFixed(1), +P[i][1].toFixed(1), r]; });
  let spots = m.spots;
  if (!spots) {
    spots = []; const cand = [];
    for (let x = -20.5; x <= 20.5; x += .4) for (let z = -10; z <= 11.2; z += .4) {
      const d = Math.min(...all.map(p => hyp(p, [x, z])));
      // clear of the road, the court and the corners taken by the interface
      const thin = Math.min(9, ...ice.map(c => hyp(c, [x, z]) - c[2]));
      if (d < 2.75 || d > (thin < 2.4 ? 4.4 : 3.3) || thin < 1.5 || fd(x, z) < 1.7 || (x < -12 && z > 10) || (Math.abs(x) < 4 && z > 10.6)) continue;
      cand.push([+x.toFixed(1), +z.toFixed(1)]);
    }
    const seen = new Map(pts.map(p => [p, 0]));
    while (spots.length < m.n) {
      let best = null, top = -1;
      for (const q of cand) {
        if (spots.some(o => hyp(o, q) < 4.3)) continue;
        // road nobody watches yet is worth more, so spots spread along the whole way
        const v = pts.reduce((a, p) => a + (hyp(p.p, q) < 5.6 ? p.l / (1 + seen.get(p) * .9) : 0), 0);
        if (v > top) { top = v; best = q; }
      }
      if (!best) { console.log('map', idx + 1, 'fits only', spots.length); break; }
      spots.push(best); for (const p of pts) if (hyp(p.p, best) < 5.6) seen.set(p, seen.get(p) + 1);
    }
  }
  spots = [...spots].map(q => [q, cover(q, 5.8)]).sort((a, b) => b[1] - a[1]);
  console.log(idx + 1, 'roads', roads.map(r => r.slice(1).reduce((a, p, i) => a + hyp(p, r[i]), 0).toFixed(0)).join('/'), 'spots', spots.length, 'cover', spots.map(q => q[1].toFixed(0)).join(' '));
  const ox = (idx % 4) * W, oy = (idx >> 2) * H;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const wx = (x / W - .5) * 52, wz = (y / H - .5) * 32.5, i = ((oy + y) * W * 4 + ox + x) * 3;
    const d = Math.min(...all.map(p => hyp(p, [wx, wz]))), k = spots.findIndex(q => hyp(q[0], [wx, wz]) < 1.5);
    const col = k >= 0 ? [255, 210 - k * 12, 80] : fd(wx, wz) < 0 ? [90, 90, 170] : ice.some(c => hyp(c, [wx, wz]) < c[2]) ? [120, 200, 255] : d < 1.5 ? [150, 140, 130] : [40, 60 + (x === 0 || y === 0 ? 90 : 0), 45];
    img.set(col, i);
  }
  return { size: [72, 50], fort: m.fort, paths: m.paths, spots: idx === 7 ? m.spots : spots.map(q => q[0]), ...(ice.length && { ice }) };
});
// The ground of the first land is already baked, so its maps stay exactly as they are.
const kept = JSON.parse(readFileSync('src/game/maps.json')); for (let i = 0; i < 8; i++) out[i] = kept[i];
writeFileSync('src/game/maps.json', '[\n' + out.map(m => '  ' + JSON.stringify(m)).join(',\n') + '\n]\n');
writeFileSync('art/out/maps.ppm', Buffer.concat([Buffer.from(`P6\n${W * 4} ${H * 4}\n255\n`), img]));
