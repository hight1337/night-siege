// Win rate of the usual player for a few balance changes side by side: node tools/duel.mjs '<level>:<pilot>:<json>' ...
import { execFile } from 'node:child_process';
const jobs = process.argv.slice(2).map(a => { const [n, p, ...j] = a.split(':'); return [n, p, j.join(':') || '{}']; });
await Promise.all(jobs.map(([n, p, j]) => new Promise(ok => execFile('node', ['art/out/sim/dev-sim.js', n, 16, j, p], (e, so, se) => { if (e) console.log(n, p, String(se).slice(0, 300)); else { const r = JSON.parse(so).out[p]; console.log(n, p, j.slice(-14), `win ${Math.round(r.win * 100)}% stars ${r.stars.toFixed(1)} margin ${r.margin.toFixed(2)} min ${r.min.toFixed(1)}`); } ok(); }))));
