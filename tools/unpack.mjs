// Pull the pictures out of a model: node tools/unpack.mjs public/models/x.glb art/out/x_
import { readFileSync, writeFileSync } from 'fs';
const [, , file, to] = process.argv, b = readFileSync(file), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), o = 28 + n;
for (const [i, im] of j.images.entries()) { const v = j.bufferViews[im.bufferView]; writeFileSync(`${to}${i}.webp`, b.subarray(o + (v.byteOffset ?? 0), o + (v.byteOffset ?? 0) + v.byteLength)); console.log(i, im.name, v.byteLength >> 10, 'KB'); }
