import { execFile } from 'child_process';
import { cpus } from 'os';
const [, , runs, change, pilots] = process.argv, C = JSON.parse(change), jobs = [], res = {};
const levels = process.env.LEVELS ? process.env.LEVELS.split(',').map(Number) : Array.from({ length: 15 }, (_, i) => i + 1);
for (const n of levels) for (const p of pilots.split(',')) jobs.push([n, p]);
const next = async () => { for (let j; (j = jobs.shift()); ) await new Promise(done => execFile('node', ['art/out/sim/dev-sim.js', j[0], runs, JSON.stringify(C[j[0]] ?? {}), j[1]], (e, so, se) => { if (e) console.error(j, se.slice(-600)); else (res[j[0]] ??= {})[j[1]] = JSON.parse(so).out[j[1]]; done(); })); };
await Promise.all(Array.from({ length: Math.max(2, Math.min(8, cpus().length - 4)) }, next));
const f = (v, d = 2) => v.toFixed(d);
for (const p of pilots.split(',')) { console.log('== ' + p); for (const n of levels) { const r = res[n]?.[p]; if (r) console.log(`${r.endless ? `ENDLESS ${Math.round(r.endless * 100)}%  ` : ''}${n}  win ${String(Math.round(r.win * 100)).padStart(3)}%  stars ${f(r.stars, 1)}  margin ${f(r.margin)}  min ${f(r.min, 1)}  empty ${f(r.quiet, 0)}s  bells ${f(r.rings, 1)}  casts ${f(r.casts, 1)}  merges ${f(r.merges, 1)}  gold ${f(r.gold, 0)}  sunk ${f(r.sunk * 100, 0)}%  leaks ${r.leaks.map(v => f(v, 0)).join(' ')}  |  when it breaks ${r.edge.map(v => f(v, 0)).join(' ')}`); } }
