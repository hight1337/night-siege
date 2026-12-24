// Ranks the towers against every enemy and writes the advice of the book of enemies: node tools/foes.mjs [runs] [write]
import { execFile } from 'child_process';
import fs from 'fs';
const WHO = 'bones hound knight brute ghost necro maw king drowned warden diver singer golem jotun morena'.split(' '), runs = process.argv[2] ?? 8, res = {}, jobs = [...WHO];
await Promise.all(Array.from({ length: 8 }, async () => { for (let w; (w = jobs.shift()); ) res[w] = await new Promise((ok, no) => execFile('node', ['art/out/sim/dev-duel.js', w, runs], (e, so, se) => e ? no(new Error(se)) : ok(JSON.parse(so).out))); }));
const ids = Object.keys(res.bones), score = {};
// Alone and as a help to a mixed defence count the same.
for (const w of WHO) { const v = ids.map(t => Math.log(res[w][t][0]) * 0.5 + Math.log(res[w][t][1])), mean = v.reduce((a, b) => a + b) / v.length; score[w] = Object.fromEntries(ids.map((t, i) => [t, v[i] - mean])); }
const usual = Object.fromEntries(ids.map(t => [t, WHO.reduce((a, w) => a + score[w][t], 0) / WHO.length]));
console.log(''.padEnd(9) + ids.map(t => t.slice(0, 7).padStart(8)).join(''));
console.log('usual'.padEnd(9) + ids.map(t => usual[t].toFixed(2).padStart(8)).join(''));
for (const w of WHO) console.log(w.padEnd(9) + ids.map(t => score[w][t].toFixed(2).padStart(8)).join(''));
console.log('--- difference from what the tower usually gives');
for (const w of WHO) console.log(w.padEnd(9) + ids.map(t => (score[w][t] - usual[t]).toFixed(2).padStart(8)).join(''));
if (process.argv[3] === 'write') {
  const merges = ids.slice(4);
  fs.writeFileSync('src/game/advice.json', '{\n' + WHO.map(w => `  "${w}": ${JSON.stringify([...merges].sort((a, b) => score[w][b] - score[w][a]))}`).join(',\n') + '\n}\n');
}
