// Shrinks the finished models inside the built game: node tools/pack.mjs [folder = dist/models]
// The full-quality files in public/models are never touched. Results are cached, so only changed models are packed again.
import { Logger, NodeIO, PropertyType } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, prune, quantize, reorder, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

const dir = process.argv[2] ?? 'dist/models', cache = 'node_modules/.cache/pack', self = await fs.readFile(new URL(import.meta.url));
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, fs.mkdir(cache, { recursive: true })]);
sharp.concurrency(2);

/** Longest side and quality of each kind of map; the fortress and the grounds fill the screen, so they keep more. */
const RULES = {
  base: { q: 82 }, normal: { q: 80 }, orm: { q: 74 }, emit: { q: 78 },
  ground: { normal: { q: 72, side: 3072 }, base: { q: 80 } },
  fort: { normal: { q: 78, side: 2048 }, base: { q: 80 }, orm: { q: 72 } },
};
async function pack(file) {
  const full = path.join(dir, file), raw = await fs.readFile(full), key = createHash('sha1').update(self).update(raw).digest('hex'), kept = path.join(cache, key + '.glb');
  let out = await fs.readFile(kept).catch(() => null);
  if (!out) {
    const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
    const doc = await io.readBinary(new Uint8Array(raw)), name = file.replace(/\.glb$/, ''), own = RULES[name.replace(/_\d+$/, '')];
    doc.setLogger(new Logger(Logger.Verbosity.ERROR));
    for (const t of doc.getRoot().listTextures()) {
      const kind = t.getName().split('_').pop(), rule = { ...RULES[kind], ...own?.[kind] }, was = Buffer.from(t.getImage());
      if (Math.max(...t.getSize()) < 64) continue;
      let pic = sharp(was);
      if (rule.side) pic = pic.resize({ width: rule.side, height: rule.side, fit: 'inside', withoutEnlargement: true });
      const small = await pic.webp({ quality: rule.q, effort: 6, smartSubsample: true }).toBuffer();
      if (small.length < was.length) t.setImage(new Uint8Array(small));
    }
    // Joint tags (_LIMB, _KNEE) hold exact numbers and must stay exact.
    await doc.transform(dedup({ propertyTypes: [PropertyType.ACCESSOR] }), weld(), prune({ keepAttributes: true, keepSolidTextures: true }), reorder({ encoder: MeshoptEncoder, target: 'size' }),
      quantize({ pattern: /^(POSITION|NORMAL|TEXCOORD)/, quantizePosition: 16, quantizeNormal: 12, quantizeTexcoord: 16 }));
    doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
    out = Buffer.from(await io.writeBinary(doc));
    await fs.writeFile(kept, out);
  }
  await fs.writeFile(full, out);
  return [file, raw.length, out.length];
}
const files = (await fs.readdir(dir)).filter(f => f.endsWith('.glb')), done = [];
await Promise.all(Array.from({ length: Math.min(6, os.cpus().length) }, async () => { for (let f; (f = files.shift()); ) done.push(await pack(f)); }));
const mb = i => (done.reduce((a, d) => a + d[i], 0) / 1048576).toFixed(1);
if (process.env.LIST) for (const d of done.sort((a, b) => b[2] - a[2]).slice(0, +process.env.LIST)) console.log(d[0].padEnd(16), (d[1] / 1024).toFixed(0).padStart(6), '->', (d[2] / 1024).toFixed(0).padStart(5), 'KB');
console.log(`models: ${mb(1)} -> ${mb(2)} MB`);
