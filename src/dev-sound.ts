/** Dev only: measures the finished sounds and the score, since they cannot be judged by eye. */
import { hz, tune } from './audio/instruments';
import { Mixer } from './audio/mixer';
import { Music, type Scene } from './audio/music';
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
/** Plays a stretch of one piece at the default volume: loudness, loudest moment, bands and harshness. Returns the samples too, for a file. */
export async function score(scene: Scene, intensity = 0.5, secs = 60, volume?: number) {
  const c = new OfflineAudioContext(2, 44100 * secs, 44100), m = new Mixer(c as any); if (volume !== undefined) { (m as any).vol.music = volume; (m as any).apply(); }
  const mu = new Music(m, () => Promise.resolve()); await mu.prerender(secs, scene, intensity);
  const b = await c.startRendering(), d = b.getChannelData(0), e = b.getChannelData(1), S: number[] = []; let p = 0, bad = 0, jump = 0, cross = 0, ll = 0, rr = 0;
  for (let i = 0; i < d.length; i += 44100 * 5) { let s = 0; for (let j = i; j < i + 44100 * 5 && j < d.length; j++) { s += d[j] * d[j]; p = Math.max(p, Math.abs(d[j]), Math.abs(e[j])); if (!Number.isFinite(d[j])) bad++; if (j) jump = Math.max(jump, Math.abs(d[j] - d[j - 1])); cross += d[j] * e[j]; ll += d[j] ** 2; rr += e[j] ** 2; } S.push(db(Math.sqrt(s / (44100 * 5)))); }
  // Average power of eight windows in octave-like bands.
  const bands = [[30, 80], [80, 200], [200, 500], [500, 1200], [1200, 3000], [3000, 8000]].map(([lo, hi]) => { let E = 0; const N = 8192; for (let w = 1; w <= 8; w++) { const o = Math.floor(d.length * w / 9); for (let k = 0; k < 24; k++) { const f = lo * (hi / lo) ** ((k + 0.5) / 24), a = 6.2832 * f / 44100; let re = 0, im = 0; for (let i = 0; i < N; i++) { const h = 0.5 - 0.5 * Math.cos(6.2832 * i / N); re += d[o + i] * h * Math.cos(a * i); im += d[o + i] * h * Math.sin(a * i); } E += (re * re + im * im) / N / N; } } return db(Math.sqrt(E / 192)); });
  return { rms: db(Math.sqrt(ll / d.length)), peak: db(p), jump: +jump.toFixed(3), bad, width: +(cross / Math.sqrt(ll * rr)).toFixed(2), every5s: S, bands, buffer: b };
}
/** How far every instrument is from its written pitch, in cents, and whether a held note clicks where it runs round. */
export async function pitch() {
  const c = new OfflineAudioContext(1, 44100, 44100), B = await tune(c, () => Promise.resolve()), out: string[] = [];
  for (const k of ['strings', 'voices', 'breath', 'harp', 'glass'] as const) out.push(k + ' ' + B[k].map(({ note, buf }) => {
    const d = buf.getChannelData(0), N = 65536, o = 6000, f0 = hz(note); let best = 0, at = 0;
    for (let ct = -60; ct <= 60; ct += 2) { const a = 6.2832 * f0 * 2 ** (ct / 1200) / 44100; let re = 0, im = 0; for (let i = 0; i < N; i++) { const h = 0.5 - 0.5 * Math.cos(6.2832 * i / N); re += d[o + i] * h * Math.cos(a * i); im += d[o + i] * h * Math.sin(a * i); } const e = re * re + im * im; if (e > best) { best = e; at = ct; } }
    return `${note}:${at}${k === 'strings' || k === 'voices' || k === 'breath' ? '/' + (Math.abs(d[0] - d[d.length - 1]) * 1000 | 0) : ''}`;
  }).join(' '));
  return out;
}
/** Draws a spectrogram over the page: time across, 40 Hz to 8 kHz upwards. */
export function draw(list: [string, AudioBuffer][]) {
  document.querySelector('#spec')?.remove(); const v = document.createElement('canvas'); v.id = 'spec'; v.width = 1200; v.height = 200 * list.length; v.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:99999;background:#000'; document.body.append(v); const g = v.getContext('2d')!;
  list.forEach(([name, b], row) => { const d = b.getChannelData(0), N = 4096, X = 400, Y = 100;
    for (let x = 0; x < X; x++) { const o = Math.floor((d.length - N) * x / X); for (let y = 0; y < Y; y++) { const f = 40 * 200 ** (y / Y), a = 6.2832 * f / 44100, n = Math.min(N, Math.ceil(44100 / f * 24)); let re = 0, im = 0; for (let i = 0; i < n; i += 2) { const h = 0.5 - 0.5 * Math.cos(6.2832 * i / n); re += d[o + i] * h * Math.cos(a * i); im += d[o + i] * h * Math.sin(a * i); } const e = 20 * Math.log10(Math.sqrt(re * re + im * im) / n + 1e-9), q = Math.max(0, Math.min(1, (e + 105) / 55)); g.fillStyle = `hsl(${260 - q * 220} 90% ${q * 60}%)`; g.fillRect(x * 3, (row + 1) * 200 - (y + 1) * 2, 3, 2); } }
    g.fillStyle = '#fff'; g.font = '16px sans-serif'; g.fillText(name, 8, row * 200 + 20); });
}
