/** Dev only: measures the finished sounds and the score, since they cannot be judged by eye. */
import { Mixer } from './audio/mixer';
import { Music } from './audio/music';
export const db = (x: number) => Math.round(200 * Math.log10(x || 1e-6)) / 10;
export async function measure(sfx: any) {
  const out: string[] = [];
  for (const k in sfx.takes) for (const b of sfx.takes[k].slice(0, 1)) {
    const d = b.getChannelData(0), sr = b.sampleRate; let p = 0, s = 0, bad = 0, zc = 0, last = 0;
    for (let i = 0; i < d.length; i++) { p = Math.max(p, Math.abs(d[i])); s += d[i] * d[i]; if (!Number.isFinite(d[i])) bad++; if (d[i] * last < 0) zc++; last = d[i]; if (Math.abs(d[i]) > p * 0.02) out.length; }
    let end = d.length - 1; while (end && Math.abs(d[end]) < p * 0.02) end--;
    out.push(`${k} пик ${db(p)} rms ${db(Math.sqrt(s / d.length))} центр ${Math.round(zc / 2 / (d.length / sr))}Гц длина ${(end / sr).toFixed(2)}/${b.duration.toFixed(2)}${bad ? ' NaN!' : ''}`);
  }
  return out;
}
export async function score(level: number, mode: 'menu' | 'battle', secs = 40) {
  const c = new OfflineAudioContext(2, 44100 * secs, 44100), m = new Mixer(c as any), mu = new Music(m);
  mu.prerender(secs, () => level, mode);
  const b = await c.startRendering(), d = b.getChannelData(0), S: number[] = []; let p = 0;
  for (let i = 0; i < d.length; i += 44100 * 4) { let s = 0; for (let j = i; j < i + 44100 * 4 && j < d.length; j++) { s += d[j] * d[j]; p = Math.max(p, Math.abs(d[j])); } S.push(db(Math.sqrt(s / (44100 * 4)))); }
  const bands = [[20, 120], [120, 400], [400, 1500], [1500, 8000]].map(([lo, hi]) => { let e = 0, n = 0; const N = 8192, o = 44100 * 20; for (let k = 1; k < 90; k++) { const f = lo * (hi / lo) ** (k / 90), w = 6.283 * f / 44100; let re = 0, im = 0; for (let i = 0; i < N; i++) { const h = 0.5 - 0.5 * Math.cos(6.283 * i / N); re += d[o + i] * h * Math.cos(w * i); im += d[o + i] * h * Math.sin(w * i); } e += Math.sqrt(re * re + im * im) / N; n++; } return db(e / n); });
  return { peak: db(p), every4s: S, bands };
}
