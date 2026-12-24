import { type Mixer, mtof } from './mixer';

/**
 * A night, not a song. Low men's voices hum chords that drift without a tune, wind passes, something is bowed far away.
 * In battle a skin drum beats slowly under it, unevenly enough never to become a rhythm to tap to; the king adds a grinding low fifth.
 */
const AHEAD = 0.6, TICK = 120;
const CHORDS: { notes: number[]; to: number[] }[] = [
  { notes: [38, 45, 53, 57], to: [1, 2, 4] }, // D minor
  { notes: [34, 46, 53, 57], to: [0, 3] }, // B flat over D's fifth
  { notes: [31, 46, 50, 57], to: [0, 1, 4] }, // G minor, open top
  { notes: [36, 43, 52, 55], to: [0, 2] }, // C
  { notes: [33, 45, 51, 57], to: [0, 1] }, // A with a flat fifth leaning in
];
const FAR = [62, 65, 69, 70, 74];
type Layer = 'choir' | 'wind' | 'far' | 'drum' | 'dread';

export class Music {
  private layers = {} as Record<Layer, GainNode>;
  private hall: ConvolverNode; private noise: AudioBuffer; private skin: AudioBuffer; private gust: BiquadFilterNode;
  private timer = 0; private intensity = 0; private mode: 'menu' | 'battle' = 'menu';
  private chord = 0; private nextChord = 0; private nextFar = 0; private nextDrum = 0; private stroke = 0;
  private drones: OscillatorNode[] = [];

  constructor(private mix: Mixer) {
    const c = mix.ctx, sr = c.sampleRate;
    this.hall = c.createConvolver();
    const len = (sr * 5.5) | 0, ir = c.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < len; i++) { const t = i / len; lp += (Math.random() * 2 - 1 - lp) * (0.34 - t * 0.28); d[i] = lp * (1 - t) ** 2.6 * Math.min(1, i / 1400); } }
    this.hall.buffer = ir; this.hall.connect(mix.musicIn);
    const wet: Record<Layer, number> = { choir: 0.9, wind: 0.2, far: 1.3, drum: 0.45, dread: 0.5 };
    for (const l of Object.keys(wet) as Layer[]) { const g = (this.layers[l] = c.createGain()), s = c.createGain(); g.gain.value = 0; s.gain.value = wet[l]; g.connect(mix.musicIn); g.connect(s).connect(this.hall); }
    this.noise = c.createBuffer(2, sr * 6, sr);
    for (let ch = 0; ch < 2; ch++) { const d = this.noise.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    // Big loose skin: a falling low tone, its first two overtones and the slap of the hand.
    this.skin = c.createBuffer(1, sr * 1.6, sr);
    const d = this.skin.getChannelData(0); let a = 0, b = 0, e = 0, lp = 0;
    for (let i = 0; i < d.length; i++) { const t = i / sr, f = 58 + 34 * Math.exp(-t * 26); a += f / sr; b += f * 1.59 / sr; e += f * 2.14 / sr; lp += (Math.random() * 2 - 1 - lp) * 0.18; d[i] = Math.min(1, t * 700) * (Math.sin(a * 6.283) * Math.exp(-t * 4.6) + 0.38 * Math.sin(b * 6.283) * Math.exp(-t * 9) + 0.2 * Math.sin(e * 6.283) * Math.exp(-t * 14) + lp * 0.9 * Math.exp(-t * 48)); }
    this.gust = c.createBiquadFilter(); this.gust.type = 'bandpass'; this.gust.Q.value = 1.6; this.gust.frequency.value = 420; this.gust.connect(this.layers.wind);
  }
  start() {
    if (this.timer) return;
    const c = this.mix.ctx, t = c.currentTime, n = c.createBufferSource();
    n.buffer = this.noise; n.loop = true; n.connect(this.gust); n.start();
    for (const f of [mtof(26), mtof(26) * 1.004, mtof(33) * 0.998]) { const o = c.createOscillator(), l = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f; l.type = 'lowpass'; l.frequency.value = 170; g.gain.value = 0.16; o.connect(l).connect(g).connect(this.layers.dread); o.start(); this.drones.push(o); }
    this.nextChord = t + 0.1; this.nextFar = t + 7; this.nextDrum = t + 1.5;
    this.timer = window.setInterval(() => this.schedule(c.currentTime + AHEAD), TICK);
  }
  setMode(m: 'menu' | 'battle') { this.mode = m; if (m === 'menu') this.intensity = 0; }
  setIntensity(v: number) { this.intensity = v; }
  /** For listening tests: schedules a whole stretch on an offline context. */
  prerender(seconds: number, intensity: (t: number) => number, mode: 'menu' | 'battle') { this.start(); clearInterval(this.timer); this.mode = mode; for (let t = 0; t < seconds; t += 0.25) { this.intensity = intensity(t); this.levels(t); this.schedule(t + 0.25, false); } }

  private levels(t: number) {
    const i = this.intensity, war = this.mode === 'battle', to = (l: Layer, v: number, s: number) => this.layers[l].gain.setTargetAtTime(v, t, s);
    to('choir', 0.34 - i * 0.06, 2.5); to('wind', war ? 0.1 : 0.15, 3); to('far', war ? 0.12 * (1 - i * 0.7) : 0.18, 2);
    to('drum', war ? Math.max(0, i - 0.12) * 0.75 : 0, 1.6); to('dread', war ? i * i * 0.5 : 0, 2.2);
  }
  private schedule(until: number, live = true) {
    if (live) { if (this.mix.ctx.state !== 'running') return; this.levels(this.mix.ctx.currentTime); const n = this.mix.ctx.currentTime; if (this.nextChord < n - 2) this.nextChord = this.nextDrum = n + 0.1; }
    while (this.nextChord < until) { const len = 9 + Math.random() * 5; this.hum(this.nextChord, len); this.breeze(this.nextChord, len); this.nextChord += len; }
    while (this.nextFar < until) { this.bow(this.nextFar); this.nextFar += 11 + Math.random() * 15; }
    while (this.nextDrum < until) { const i = this.intensity, beat = 1.7 - i * 0.62; this.drum(this.nextDrum, this.stroke % 4 === 0 ? 1 : 0.55); if (i > 0.45 && Math.random() < 0.5) this.drum(this.nextDrum + beat * 0.27, 0.32); this.stroke++; this.nextDrum += beat * (0.96 + Math.random() * 0.08) * (Math.random() < 0.16 ? 1.5 : 1); }
  }
  private hum(t: number, len: number) {
    const c = this.mix.ctx, C = CHORDS[this.chord];
    C.notes.forEach((n, i) => {
      const out = c.createGain(), pan = c.createStereoPanner(), at = t + Math.random() * 1.6, end = t + len + 3.2;
      pan.pan.value = [-0.1, 0.35, -0.45, 0.5][i];
      out.gain.setValueAtTime(0, at); out.gain.linearRampToValueAtTime([0.5, 0.34, 0.26, 0.2][i], at + 3 + Math.random()); out.gain.setValueAtTime([0.5, 0.34, 0.26, 0.2][i], t + len - 1); out.gain.linearRampToValueAtTime(0, end);
      // Closed mouths: two soft formants, the upper one opening a little and closing again.
      const lo = c.createBiquadFilter(), hi = c.createBiquadFilter(), hg = c.createGain();
      lo.type = 'lowpass'; lo.frequency.value = 430 + i * 110; lo.Q.value = 0.8;
      hi.type = 'bandpass'; hi.Q.value = 5; hi.frequency.setValueAtTime(620, at); hi.frequency.linearRampToValueAtTime(820 + Math.random() * 240, at + len * 0.5); hi.frequency.linearRampToValueAtTime(600, end); hg.gain.value = 0.75;
      for (const k of [-1, 0, 1]) { const o = c.createOscillator(), v = c.createOscillator(), vg = c.createGain(); o.type = 'sawtooth'; o.frequency.value = mtof(n); o.detune.value = k * 7 + Math.random() * 4; v.frequency.value = 3.6 + Math.random() * 1.4; vg.gain.value = 5; v.connect(vg).connect(o.detune); o.connect(lo); o.connect(hi); o.start(at); v.start(at); o.stop(end); v.stop(end); }
      lo.connect(out); hi.connect(hg).connect(out); out.connect(pan).connect(this.layers.choir);
    });
    this.chord = C.to[Math.random() * C.to.length | 0];
  }
  private breeze(t: number, len: number) { const f = this.gust.frequency; f.setTargetAtTime(300 + Math.random() * 420, t, len * 0.25); f.setTargetAtTime(260 + Math.random() * 200, t + len * 0.55, len * 0.25); }
  /** One long far-off bowed note, now and then two. */
  private bow(t: number) {
    const c = this.mix.ctx, n = FAR[Math.random() * FAR.length | 0], len = 4.5 + Math.random() * 2.5;
    for (const [m, g0] of Math.random() < 0.35 ? [[n, 0.2], [n - 5, 0.14]] : [[n, 0.24]]) {
      const o = c.createOscillator(), v = c.createOscillator(), vg = c.createGain(), l = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(mtof(m) * 0.985, t); o.frequency.linearRampToValueAtTime(mtof(m), t + 0.9);
      v.frequency.value = 4.6; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(9, t + len * 0.6); v.connect(vg).connect(o.detune);
      l.type = 'lowpass'; l.frequency.value = 1150; l.Q.value = 0.6; p.pan.value = Math.random() * 1.4 - 0.7;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(g0, t + len * 0.45); g.gain.linearRampToValueAtTime(0, t + len);
      o.connect(l).connect(g).connect(p).connect(this.layers.far); o.start(t); v.start(t); o.stop(t + len); v.stop(t + len);
    }
  }
  private drum(t: number, gain: number) { const c = this.mix.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = this.skin; s.playbackRate.value = 0.94 + Math.random() * 0.1; g.gain.value = gain * (0.85 + Math.random() * 0.2); s.connect(g).connect(this.layers.drum); s.start(t); }
}
