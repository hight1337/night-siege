// Lamps that stand too close to a building spot move along the outer side of the road, or go. node tools/lamps.mjs
import fs from 'fs';
const maps = JSON.parse(fs.readFileSync('src/game/maps.json'));
maps.forEach((m, k) => {
  const f = `public/maps/${k + 1}.json`, s = JSON.parse(fs.readFileSync(f)), near = (x, z) => Math.min(...m.spots.map(q => Math.hypot(q[0] - x, q[1] - z)));
  const before = s.lamp.length; let moved = 0;
  s.lamp = s.lamp.filter(l => {
    if (near(l[0], l[2]) >= 2.7) return true;
    for (let r = 0.4; r <= 2; r += 0.2) for (let a = 0; a < 6.28; a += 0.4) {
      const x = l[0] + Math.cos(a) * r, z = l[2] + Math.sin(a) * r;
      const road = Math.min(...m.paths.flatMap(p => p.slice(1).flatMap((b, i) => Array.from({ length: 12 }, (_, t) => Math.hypot(p[i][0] + (b[0] - p[i][0]) * t / 12 - x, p[i][1] + (b[1] - p[i][1]) * t / 12 - z)))));
      if (near(x, z) >= 2.75 && road > 2.3 && road < 3.6) { l[0] = +x.toFixed(2); l[2] = +z.toFixed(2); moved++; return true; }
    }
    return false;
  });
  fs.writeFileSync(f, JSON.stringify(s)); console.log(k + 1, 'lamps', before, '->', s.lamp.length, 'moved', moved);
});
