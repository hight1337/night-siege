// What every improvement is worth to a player who builds the towers it helps: margin with the branch owned step by step.
// node tools/perks.mjs [levels, comma separated]
import { execFile } from 'child_process';
const LV = (process.argv[2] ?? '5,6,8').split(','), WHO = { arrow: 'archer', fire: 'fiery', ice: 'icy', bolt: 'stormy', fort: 'usual', bell: 'usual', magic: 'usual' };
const run = (n, p, perks) => new Promise(ok => execFile('node', ['art/out/sim/dev-sim.js', n, 16, JSON.stringify({ perks }), p], (e, so, se) => { if (e) throw new Error(se); ok(JSON.parse(so).out[p].margin); }));
const jobs = Object.entries(WHO).flatMap(([b, p]) => LV.flatMap(n => [0, 1, 2, 3, 4].map(k => ({ b, p, n, k })))), res = {};
let i = 0; await Promise.all(Array.from({ length: 8 }, async () => { for (let j; (j = jobs[i++]); ) (res[j.b] ??= {})[j.n + '/' + j.k] = await run(j.n, j.p, Array.from({ length: j.k }, (_, q) => j.b + (q + 1))); }));
for (const b in WHO) console.log(b.padEnd(6), LV.map(n => `L${n} ${res[b][n + '/0'].toFixed(2)}: ` + [1, 2, 3, 4].map(k => (res[b][n + '/' + k] / res[b][n + '/0']).toFixed(2)).join(' ')).join('   '));
