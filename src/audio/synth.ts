/** Small sound workshop: every effect is computed once into a buffer, from the way its material rings, scrapes or breathes. */
export type Rnd = () => number;
export const rng = (seed: number): Rnd => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const TAU = Math.PI * 2;
type V = number | ((t: number) => number);
const at = (v: V, t: number) => (typeof v === 'number' ? v : v(t));

export class Tape {
  readonly d: Float32Array;
  constructor(readonly sr: number, readonly len: number, readonly r: Rnd) { this.d = new Float32Array(Math.ceil(sr * len)); }

  /** Struck body: partials [ratio, loudness, seconds to fade]. */
  ring(t0: number, f: number, gain: number, parts: number[][], hard = 0.0008) {
    const { d, sr } = this, i0 = (t0 * sr) | 0;
    for (const [k, a, dec] of parts) {
      const w = TAU * f * k / sr, ph = this.r() * TAU, n = Math.min(d.length - i0, (dec * 6.5 * sr) | 0), q = Math.exp(-1 / (dec * sr));
      if (f * k > sr * 0.45) continue;
      const c = 2 * Math.cos(w);
      let y1 = Math.sin(ph - w), y2 = Math.sin(ph - 2 * w), e = gain * a;
      for (let i = 0; i < n; i++) { const y = c * y1 - y2; y2 = y1; y1 = y; d[i0 + i] += y * e * Math.min(1, i / (hard * sr + 1)); e *= q; }
    }
  }
  /** Filtered noise: centre may glide. kind: 'b' band, 'l' low, 'h' high. */
  air(t0: number, len: number, gain: (t: number) => number, f: V, q = 1, kind: 'b' | 'l' | 'h' = 'b') {
    const { d, sr, r } = this, i0 = (t0 * sr) | 0, n = Math.min(d.length - i0, (len * sr) | 0);
    let lo = 0, ba = 0, g = 0, k = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      if (!(i & 15)) { g = Math.tan(Math.PI * Math.min(0.45, at(f, t) / sr)); k = 1 / (1 + g * (g + 1 / q)); }
      const x = r() * 2 - 1, hp = (x - lo - ba * (g + 1 / q)) * k, bp = ba + g * hp, lp = lo + g * bp;
      ba = bp + g * hp; lo = lp + g * bp;
      d[i0 + i] += (kind === 'b' ? bp / Math.sqrt(q) : kind === 'l' ? lp : hp) * gain(t);
    }
  }
  /** Voice or horn: a buzzing source through moving formants. `edge` 0..1 opens the top. */
  voice(t0: number, len: number, gain: (t: number) => number, f: V, formants: [V, number, number][], rough = 0) {
    const { d, sr, r } = this, i0 = (t0 * sr) | 0, n = Math.min(d.length - i0, (len * sr) | 0), S = formants.map(() => [0, 0, 0, 0]);
    let ph = r(), jit = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      jit += (r() * 2 - 1 - jit) * 0.004;
      ph += at(f, t) * (1 + jit * rough * 3) / sr; if (ph >= 1) ph -= 1;
      const x = (ph * 2 - 1) + (r() * 2 - 1) * rough * 0.35;
      let y = 0;
      for (let j = 0; j < formants.length; j++) {
        const [ff, q, a] = formants[j], s = S[j];
        if (!(i & 31)) { s[2] = Math.tan(Math.PI * Math.min(0.45, at(ff, t) / sr)); s[3] = 1 / (1 + s[2] * (s[2] + 1 / q)); }
        const g = s[2], hp = (x - s[0] - s[1] * (g + 1 / q)) * s[3], bp = s[1] + g * hp, lp = s[0] + g * bp;
        s[1] = bp + g * hp; s[0] = lp + g * bp; y += bp * a;
      }
      d[i0 + i] += y * gain(t);
    }
  }
  /** Plain tone with a gliding pitch. */
  tone(t0: number, len: number, gain: (t: number) => number, f: V) {
    const { d, sr } = this, i0 = (t0 * sr) | 0, n = Math.min(d.length - i0, (len * sr) | 0);
    let ph = 0;
    for (let i = 0; i < n; i++) { const t = i / sr; ph += TAU * at(f, t) / sr; d[i0 + i] += Math.sin(ph) * gain(t); }
  }
  /** Plucked string. */
  string(t0: number, f: number, gain: number, damp: number) {
    const { d, sr, r } = this, i0 = (t0 * sr) | 0, p = Math.max(2, (sr / f) | 0), b = new Float32Array(p);
    let lp = 0;
    for (let i = 0; i < p; i++) b[i] = lp += (r() * 2 - 1 - lp) * 0.5;
    for (let i = 0, j = 0; i0 + i < d.length; i++) { const k = (j + 1) % p, y = b[j]; b[j] = (b[j] + b[k]) * 0.5 * damp; d[i0 + i] += y * gain; j = k; }
  }
  /** Dry snaps scattered in time: embers, cracking ice, gravel. */
  crackle(t0: number, len: number, rate: number, gain: (t: number) => number, f = 2400) { for (let t = 0; t < len; t += -Math.log(1 - this.r()) / rate) this.ring(t0 + t, f * (0.6 + this.r() * 1.1), gain(t) * (0.3 + this.r()), [[1, 1, 0.0018], [1.7, 0.6, 0.0012]], 0.0001); }
  /** Overdrive. */
  drive(k: number) { const { d } = this, n = Math.tanh(k); for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * k) / n; return this; }

  /** Same loudness for every sound of one level: the loudest 40 ms decide. */
  done(ctx: BaseAudioContext, level: number) {
    const { d, sr } = this, w = (sr * 0.04) | 0;
    let top = 0, peak = 0;
    for (let i = 0; i < d.length; i += w) { let s = 0; for (let j = i; j < i + w && j < d.length; j++) { s += d[j] * d[j]; peak = Math.max(peak, Math.abs(d[j])); } top = Math.max(top, Math.sqrt(s / w)); }
    const g = Math.min(level / (top || 1), 0.96 / (peak || 1)), tail = Math.min(d.length, (sr * 0.02) | 0);
    for (let i = 0; i < d.length; i++) d[i] *= g;
    for (let i = 0; i < tail; i++) d[d.length - 1 - i] *= i / tail;
    const b = ctx.createBuffer(1, d.length, sr); b.copyToChannel(d as any, 0); return b;
  }
}
/** Quick rise, exponential fall. */
export const hit = (a: number, dec: number, gain = 1) => (t: number) => gain * Math.min(1, t / a) * Math.exp(-Math.max(0, t - a) / dec);
/** Swell in and out over the whole length. */
export const swell = (len: number, gain = 1, peak = 0.4) => (t: number) => { const x = t / len; return gain * (x < peak ? Math.sin(x / peak * Math.PI / 2) ** 2 : Math.cos(Math.min(1, (x - peak) / (1 - peak)) * Math.PI / 2) ** 2); };
export const glide = (a: number, b: number, len: number) => (t: number) => a * (b / a) ** Math.min(1, t / len);

export const BONE = [[1, 1, 0.02], [2.3, 0.6, 0.012], [3.9, 0.4, 0.008], [6.1, 0.2, 0.004]];
export const WOOD = [[1, 1, 0.055], [2.2, 0.5, 0.03], [3.6, 0.25, 0.016], [5.4, 0.12, 0.01]];
export const STONE = [[1, 1, 0.03], [1.8, 0.7, 0.02], [2.9, 0.4, 0.012]];
export const PLATE = [[1, 0.8, 0.16], [1.47, 0.7, 0.13], [2.09, 0.6, 0.1], [2.56, 0.5, 0.08], [3.39, 0.4, 0.06], [4.8, 0.3, 0.04], [6.3, 0.2, 0.025]];
export const LINK = [[1, 0.8, 0.07], [1.41, 0.7, 0.05], [2.3, 0.5, 0.04], [3.7, 0.35, 0.03]];
export const GLASS = [[1, 1, 0.3], [2.76, 0.5, 0.18], [5.4, 0.25, 0.09], [8.9, 0.1, 0.04]];
export const ANVIL = [[1, 0.7, 0.5], [1.58, 0.6, 0.36], [2.24, 0.5, 0.3], [2.92, 0.35, 0.2], [4.15, 0.25, 0.12], [5.6, 0.15, 0.07]];
/** Church bell: hum, prime, minor third, fifth and the nominal, each split in two so it beats. */
export const BRONZE = [[0.5, 0.9, 3.2], [0.502, 0.5, 3], [1, 0.8, 1.9], [1.004, 0.6, 1.8], [1.19, 0.85, 1.5], [1.194, 0.5, 1.4], [1.5, 0.35, 1], [2, 1, 1.05], [2.006, 0.6, 1], [2.52, 0.3, 0.55], [3.01, 0.42, 0.5], [4.02, 0.3, 0.32], [5.2, 0.2, 0.2], [6.7, 0.14, 0.12], [8.4, 0.08, 0.07]];
