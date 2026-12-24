// Finds how tough the enemies of each level must be to put the usual player on the target line. node tools/tune.mjs
import { execFile } from 'child_process';
const T = [2.25, 2, 1.8, 1.62, 1.47, 1.36, 1.27, 1.2, 1.5, 1.46, 1.42, 1.38, 1.34, 1.3, 1.22], C = JSON.parse(process.argv[2] ?? '{}'), only = process.env.LEVELS?.split(',').map(Number) ?? [9, 10, 11, 12, 13, 14, 15];
const run = (n, ch, runs) => new Promise(ok => execFile('node', ['art/out/sim/dev-sim.js', n, runs, JSON.stringify(ch), 'usual'], (e, so, se) => { if (e) throw new Error(se); ok(JSON.parse(so).out.usual); }));
const out = {};
await Promise.all(only.map(async n => { const r = await run(n, { ...C[n], hp: 1 }, 24); out[n] = { ...C[n], hp: +(r.margin / T[n - 1]).toFixed(2) }; }));
console.log(JSON.stringify(out));
