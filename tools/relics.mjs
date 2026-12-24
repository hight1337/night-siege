// What every relic alone is worth to the usual player. node tools/relics.mjs [levels]
import { execFile } from 'child_process';
const LV = (process.argv[2] ?? '5,6,7,8').split(','), IDS = ['', 'glass', 'lamp', 'heart', 'ring', 'shard', 'crown', 'mirror', 'scale', 'horn', 'pearl'], WISH = ['arrow1', 'fire1', 'fort1', 'bell1', 'fire2', 'arrow2', 'fort2', 'ice1'];
const run = (n, r) => new Promise(ok => execFile('node', ['art/out/sim/dev-sim.js', n, 16, JSON.stringify({ perks: r ? [...WISH, r] : WISH }), 'usual'], (e, so, se) => { if (e) throw new Error(se); ok(JSON.parse(so).out.usual); }));
const jobs = IDS.flatMap(r => LV.map(n => [r, n])), res = {}; let i = 0;
await Promise.all(Array.from({ length: 8 }, async () => { for (let j; (j = jobs[i++]); ) (res[j[0]] ??= {})[j[1]] = await run(j[1], j[0]); }));
for (const r of IDS.slice(1)) console.log(r.padEnd(6), LV.map(n => `L${n} x${(res[r][n].margin / res[''][n].margin).toFixed(2)} stars ${res[''][n].stars.toFixed(1)}>${res[r][n].stars.toFixed(1)}`).join('   '));
