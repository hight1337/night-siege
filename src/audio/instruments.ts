import { type Rnd, rng } from './synth';

/** The players of the score. Every note is computed once into a buffer; nothing here is a bare oscillator, so nothing buzzes. */
export type Held = 'strings' | 'voices' | 'breath';
export type Struck = 'harp' | 'glass';
interface Take { note: number; buf: AudioBuffer }
export type Band = Record<Held | Struck, Take[]> & { skin: AudioBuffer };

export const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);

/** In-place inverse Fourier transform; the length is a power of two. */
function ifft(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= n; len <<= 1) {
    const h = len >> 1, wr = Math.cos(Math.PI / h), wi = Math.sin(Math.PI / h);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = i; k < i + h; k++) {
        const m = k + h, xr = re[m] * cr - im[m] * ci, xi = re[m] * ci + im[m] * cr;
        re[m] = re[k] - xr; im[m] = im[k] - xi; re[k] += xr; im[k] += xi;
        const c = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = c;
      }
    }
  }
}
function level(d: Float32Array, rms: number) { let s = 0, p = 0; for (const x of d) { s += x * x; p = Math.max(p, Math.abs(x)); } const g = Math.min(rms / Math.sqrt(s / d.length || 1), 0.9 / (p || 1)); for (let i = 0; i < d.length; i++) d[i] *= g; }

const bump = (f: number, c: number, w: number) => Math.exp(-(((f - c) / w) ** 2));
/** How loud a harmonic is, by its number and its frequency, and how far its players drift apart, in cents. */
const HELD: Record<Held, { notes: number[]; spread: number; amp(h: number, f: number): number }> = {
  strings: { notes: [36, 43, 50, 57, 64], spread: 26, amp: (h, f) => h ** -1.05 * Math.exp(-f / 2400) * (1 + 0.6 * bump(f, 290, 90) + 0.4 * bump(f, 470, 130)) },
  voices: { notes: [48, 55, 62, 69], spread: 34, amp: (h, f) => h ** -0.7 * (bump(f, 380, 210) + 0.4 * bump(f, 820, 200) + 0.035 * bump(f, 2500, 400)) },
  breath: { notes: [59, 66, 73], spread: 48, amp: h => [0, 1, 0.22, 0.09, 0.03][h] ?? 0 },
};
/**
 * A section holding one note. Each harmonic is a narrow cloud of frequencies instead of a line, as when many people play together,
 * and the result runs round without a seam.
 */
function held(ctx: BaseAudioContext, kind: Held, note: number, r: Rnd) {
  const sr = ctx.sampleRate, n = 1 << 18, D = HELD[kind], f0 = hz(note), re = new Float64Array(n), im = new Float64Array(n), wide = 2 ** (D.spread / 1200) - 1;
  for (let h = 1; h * f0 < 7000; h++) {
    const f = h * f0, a = D.amp(h, f); if (a < 1e-4) continue;
    const c = f / sr * n, w = Math.max(1.5, wide * f0 * h ** 0.85 / sr * n);
    for (let k = Math.max(1, Math.floor(c - w * 3)); k <= c + w * 3; k++) { const m = a * Math.exp(-(((k - c) / w) ** 2)) / Math.sqrt(w), p = r() * 6.2832; re[k] += m * Math.cos(p); im[k] += m * Math.sin(p); }
  }
  ifft(re, im);
  const b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = re[i];
  level(d, 0.1); return b;
}
/** A gut string plucked with the flesh of the finger, over a small wooden body. */
function harp(ctx: BaseAudioContext, note: number, r: Rnd) {
  const sr = ctx.sampleRate, f = hz(note), n = (sr * 3.6) | 0, b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
  const soft = 0.5, period = sr / f - soft, P = Math.floor(period - 0.2), frac = period - P, ap = (1 - frac) / (1 + frac), line = new Float32Array(P), at = Math.max(1, (P * 0.28) | 0), raw = new Float32Array(P);
  let lp = 0, lp2 = 0; const k = Math.min(0.75, 0.2 + f / 1800);
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < P; i++) { lp += (r() * 2 - 1 - lp) * k; lp2 += (lp - lp2) * k; raw[i] = lp2; }
  let mean = 0; for (const x of raw) mean += x / P;
  for (let i = 0; i < P; i++) line[i] = raw[i] - mean - (raw[(i + P - at) % P] - mean); // plucked away from its end
  const life = 1.5 * (220 / f) ** 0.45, keep = 10 ** (-3 / (life * 2.2 * f));
  let last = 0, x1 = 0, y1 = 0, b1 = 0, b2 = 0; const w = 6.2832 * 210 / sr, q = 0.985, c1 = 2 * q * Math.cos(w), c2 = -q * q;
  for (let i = 0, j = 0; i < n; i++) {
    const y = line[j], a = (y + last) * 0.5 * keep; last = y;
    const o = ap * a + x1 - ap * y1; x1 = a; y1 = o; line[j] = o; if (++j === P) j = 0;
    const body = y * 0.02 + c1 * b1 + c2 * b2; b2 = b1; b1 = body;
    d[i] = (y + body * 0.5) * Math.min(1, i / (sr * 0.003)) * Math.min(1, (n - i) / (sr * 0.4));
  }
  even(d, sr); return b;
}
/** A small glass bar touched with a felt hammer. */
function glass(ctx: BaseAudioContext, note: number, r: Rnd) {
  const sr = ctx.sampleRate, f = hz(note), n = (sr * 4) | 0, b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
  for (const [k, a, t] of [[1, 1, 1.25], [1.0022, 0.5, 1.1], [2.001, 0.12, 0.6], [3.98, 0.07, 0.22]]) { const w = 6.2832 * f * k / sr, p = r() * 6.28; if (f * k > 7000) continue; for (let i = 0; i < n; i++) d[i] += a * Math.sin(w * i + p) * Math.exp(-i / sr / t); }
  for (let i = 0; i < n; i++) d[i] *= Math.min(1, i / (sr * 0.007)) * Math.min(1, (n - i) / (sr * 0.5));
  even(d, sr); return b;
}
/** Single notes are matched by their first half second. */
function even(d: Float32Array, sr: number) { let s = 0; const m = (sr * 0.5) | 0; for (let i = 0; i < m; i++) s += d[i] * d[i]; const g = 0.12 / Math.sqrt(s / m || 1); for (let i = 0; i < d.length; i++) d[i] *= g; }
/** A big slack drum under a cloth: weight without a slap. */
function skin(ctx: BaseAudioContext, r: Rnd) {
  const sr = ctx.sampleRate, n = (sr * 1.8) | 0, b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0); let a = 0, c = 0, lp = 0;
  for (let i = 0; i < n; i++) { const t = i / sr, f = 52 + 20 * Math.exp(-t * 22); a += 6.2832 * f / sr; c += 6.2832 * f * 1.59 / sr; lp += (r() * 2 - 1 - lp) * 0.05; d[i] = (1 - Math.exp(-t * 260)) * (Math.sin(a) * Math.exp(-t * 4) + 0.3 * Math.sin(c) * Math.exp(-t * 8) + lp * 0.7 * Math.exp(-t * 26)) * Math.min(1, (n - i) / (sr * 0.2)); }
  even(d, sr); return b;
}

/** Computes the whole band in small steps, so that the picture keeps moving meanwhile. */
export async function tune(ctx: BaseAudioContext, rest = () => new Promise<void>(r => setTimeout(r, 8))): Promise<Band> {
  const r = rng(20261), out: Band = { strings: [], voices: [], breath: [], harp: [], glass: [], skin: skin(ctx, r) };
  for (const k of Object.keys(HELD) as Held[]) for (const note of HELD[k].notes) { out[k].push({ note, buf: held(ctx, k, note, r) }); await rest(); }
  for (let note = 48; note <= 81; note += 3) { out.harp.push({ note, buf: harp(ctx, note, r) }); await rest(); }
  for (let note = 66; note <= 90; note += 4) { out.glass.push({ note, buf: glass(ctx, note, r) }); await rest(); }
  return out;
}
export const nearest = (takes: Take[], note: number) => takes.reduce((a, b) => (Math.abs(b.note - note) < Math.abs(a.note - note) ? b : a));
