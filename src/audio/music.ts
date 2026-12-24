import type { Mixer } from './mixer';
import { type Band, type Held, hz, nearest, type Struck, tune } from './instruments';

/**
 * Quiet company, not a song. A small string section and closed voices drift through warm chords, now and then a harp says a few notes
 * and falls silent again. No figure ever comes back the same way. The lake is higher, thinner and made of glass; a boss brings a low pulse.
 */
type Place = 'menu' | 'pass' | 'lake';
export type Scene = Place | 'boss-pass' | 'boss-lake';
/** `n` is held by the section, `p` is what the harp may pick from, `to` are the chords that may follow. */
interface Chord { n: number[]; p: number[]; to: number[] }
interface Piece { chords: Chord[]; held: [Held, number][]; hand: Struck; /** Chance of a phrase over one chord. */ talk: number; /** Seconds of one chord. */ len: [number, number]; pace: number; drum: number; pulse?: boolean; gain: number }

const D_MINOR: Chord[] = [
  { n: [38, 50, 57, 65], p: [57, 62, 65, 69, 72, 76], to: [1, 3, 4] }, // D minor
  { n: [34, 46, 53, 62], p: [58, 62, 65, 69, 74, 77], to: [2, 3] }, // B flat
  { n: [41, 48, 57, 65], p: [60, 65, 69, 72, 76, 79], to: [3, 4, 0] }, // F
  { n: [36, 48, 55, 64], p: [60, 64, 67, 72, 74, 76], to: [0, 5, 1] }, // C
  { n: [43, 50, 58, 65], p: [58, 62, 65, 67, 70, 77], to: [0, 1, 3] }, // G minor
  { n: [45, 52, 60, 67], p: [57, 60, 64, 67, 72, 76], to: [1, 0] }, // A minor
];
const E_MINOR: Chord[] = [
  { n: [40, 52, 59, 67], p: [71, 74, 76, 79, 83, 86], to: [1, 2, 3] }, // E minor
  { n: [36, 48, 55, 64], p: [71, 74, 76, 79, 83, 88], to: [2, 3] }, // C
  { n: [43, 50, 59, 62], p: [71, 74, 79, 81, 83, 86], to: [3, 5, 0] }, // G
  { n: [42, 50, 57, 66], p: [69, 74, 78, 81, 86], to: [0, 4, 1] }, // D over F sharp
  { n: [47, 54, 62, 66], p: [69, 74, 78, 81, 83], to: [1, 2] }, // B minor
  { n: [45, 52, 60, 67], p: [69, 74, 76, 79, 83, 88], to: [0, 1, 3] }, // A minor
];
const SIEGE: Chord[] = [
  { n: [38, 45, 50, 57], p: [57, 62, 65, 69], to: [1, 2] }, // D minor
  { n: [34, 46, 53, 58], p: [58, 62, 65, 70], to: [2, 3, 4] }, // B flat
  { n: [43, 50, 55, 62], p: [58, 62, 67, 70], to: [0, 3] }, // G minor
  { n: [33, 45, 52, 57], p: [57, 62, 64, 69], to: [0, 1] }, // A
  { n: [39, 46, 51, 58], p: [58, 63, 67, 70], to: [0, 3] }, // E flat
];
const up = (c: Chord[], k: number) => c.map(x => ({ ...x, n: x.n.map(v => v + k), p: x.p.map(v => v + k) }));
const PIECES: Record<Scene, Piece> = {
  menu: { chords: D_MINOR, held: [['strings', 0.8], ['voices', 0.5]], hand: 'harp', talk: 0.8, len: [9, 13], pace: 0.72, drum: 0, gain: 1 },
  pass: { chords: D_MINOR, held: [['strings', 1]], hand: 'harp', talk: 0.6, len: [9, 13], pace: 0.6, drum: 1, gain: 1 },
  lake: { chords: E_MINOR, held: [['breath', 0.5], ['strings', 0.62]], hand: 'glass', talk: 0.65, len: [10, 15], pace: 0.8, drum: 0.7, gain: 1 },
  'boss-pass': { chords: SIEGE, held: [['strings', 0.9], ['voices', 0.6]], hand: 'harp', talk: 0, len: [5.76, 5.76], pace: 0.48, drum: 1.1, pulse: true, gain: 1 },
  'boss-lake': { chords: up(SIEGE, 2), held: [['strings', 0.7], ['voices', 0.6], ['breath', 0.3]], hand: 'glass', talk: 0.35, len: [5.76, 5.76], pace: 0.72, drum: 1, pulse: true, gain: 1 },
};
const AHEAD = 0.8, TICK = 150, STEP = 0.36;
const pick = <T>(a: T[]) => a[(Math.random() * a.length) | 0], between = (a: number, b: number) => a + Math.random() * (b - a);

/** One piece while it sounds. A new scene gets a new stand and the old one fades away with everything still ringing on it. */
interface Stand { piece: Piece; out: GainNode; held: GainNode; hand: GainNode; drum: GainNode; pulse: GainNode; chord: number; next: number; beat: number; quiet: number }

export class Music {
  private readonly hall: ConvolverNode; private readonly dry: GainNode;
  private band: Band | null = null; private stand: Stand | null = null;
  private scene: Place = 'menu'; private boss = false; private intensity = 0; private timer = 0;
  /** The players are ready. */
  readonly ready: Promise<void>;

  constructor(private readonly mix: Mixer, rest?: () => Promise<void>) {
    const c = mix.ctx, sr = c.sampleRate, len = (sr * 4.2) | 0, ir = c.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch), pre = (sr * (0.018 + ch * 0.004)) | 0; let lp = 0; for (let i = pre; i < len; i++) { const t = (i - pre) / sr; lp += (Math.random() * 2 - 1 - lp) * (0.08 + 0.3 * Math.exp(-t * 1.6)); d[i] = lp * Math.exp(-t * 1.7) * Math.min(1, t / 0.03) * Math.min(1, (len - i) / (sr * 0.5)); } }
    this.hall = c.createConvolver(); this.hall.buffer = ir; this.dry = c.createGain(); this.dry.gain.value = 0.62;
    // The bottom is kept lean: on small speakers it only booms.
    const lean = c.createBiquadFilter(); lean.type = 'highpass'; lean.frequency.value = 58; lean.Q.value = 0.5;
    this.dry.connect(lean); this.hall.connect(lean); lean.connect(mix.musicIn);
    this.ready = tune(c, rest).then(b => { this.band = b; });
  }
  start() { if (!this.timer) this.timer = window.setInterval(() => this.tick(), TICK); }
  setScene(s: Place) { this.scene = s; this.intensity = 0; this.boss = false; }
  setBattle(intensity: number, boss: boolean) { this.intensity = intensity; this.boss = boss; }
  /** For listening tests: plays a whole stretch on an offline context. */
  async prerender(seconds: number, scene: Scene, intensity: number) {
    await this.ready; this.open(scene, 0.05); this.intensity = intensity; this.levels(0, 0.05);
    this.write(seconds);
  }

  private tick() {
    const c = this.mix.ctx, t = c.currentTime;
    if (!this.band || c.state !== 'running') return;
    const want: Scene = this.boss && this.scene !== 'menu' ? `boss-${this.scene}` : this.scene;
    if (!this.stand || this.stand.piece !== PIECES[want]) this.open(want, t + 0.05);
    const s = this.stand!; if (s.next < t - 1) s.next = s.beat = t + 0.1;
    this.levels(t, 1.8); this.write(t + AHEAD);
  }
  private open(scene: Scene, t: number) {
    const c = this.mix.ctx, old = this.stand, piece = PIECES[scene], g = (to: AudioNode, wet = 0, v = 0) => { const n = c.createGain(); n.gain.value = v; n.connect(to); if (wet) { const w = c.createGain(); w.gain.value = wet; n.connect(w).connect(this.hall); } return n; };
    if (old) { old.out.gain.cancelScheduledValues(t); old.out.gain.setTargetAtTime(0, t, 0.9); setTimeout(() => { old.out.disconnect(); for (const n of [old.held, old.hand, old.drum, old.pulse]) n.disconnect(); }, 9000); }
    // The hall is fed before the fader of the stand, so the old piece rings out by itself.
    const out = c.createGain(); out.gain.value = piece.gain; out.connect(this.dry);
    this.stand = { piece, out, held: g(out, 0.5), hand: g(out, 0.75, 0.5), drum: g(out, 0.3), pulse: g(out, 0.22), chord: 0, next: t + (old ? 0.4 : 0.1), beat: t + (old ? 0.8 : 2), quiet: 4 + ((Math.random() * 4) | 0) };
  }
  private levels(t: number, slow: number) {
    const s = this.stand!, i = this.intensity, to = (n: GainNode, v: number) => n.gain.setTargetAtTime(v, t, slow), P = s.piece;
    to(s.held, P.pulse ? 0.44 : 0.42 + i * 0.1); to(s.hand, P.pulse ? 0.3 : 0.5 - i * 0.18);
    to(s.drum, P.drum * (P.pulse ? 0.3 : Math.max(0, i - 0.15) * 0.3)); to(s.pulse, P.pulse ? 0.5 : 0);
  }
  private write(until: number) {
    const s = this.stand!, P = s.piece;
    while (s.next < until) {
      const C = P.chords[s.chord], len = between(...P.len), still = --s.quiet <= 0;
      this.section(s, C, s.next, len, still ? 0.6 : 1);
      if (P.pulse) this.strokes(s, C, s.next, len);
      if (!still && Math.random() < P.talk * (1 - this.intensity * 0.5)) this.phrase(s, C, s.next + between(0.6, 2.2), s.next + len - 1);
      if (s.quiet <= -1) s.quiet = 5 + ((Math.random() * 5) | 0); // two chords without the harp, then on
      s.chord = pick(C.to); s.next += len;
    }
    while (!P.pulse && s.beat < until) {
      const i = this.intensity;
      if (i > 0.15 && P.drum) { this.beat(s, s.beat, 1); if (Math.random() < 0.4 + i * 0.4) this.beat(s, s.beat + between(0.42, 0.5), 0.5); }
      s.beat += between(2.5, 3.1) - i * 0.9;
    }
  }
  private section(s: Stand, C: Chord, t: number, len: number, gain: number) {
    const c = this.mix.ctx, fast = s.piece.pulse;
    for (const [kind, g0] of s.piece.held) C.n.forEach((note, i) => {
      if (kind === 'breath' && i < 2) return; if (kind === 'voices' && i < 1) return;
      const m = kind === 'breath' ? note + 12 : note, take = nearest(this.band![kind], m), at = t + Math.random() * (fast ? 0.2 : 1.4), rise = fast ? 0.9 : between(2.4, 4), end = t + len + (fast ? 1.4 : 3.4);
      const env = c.createGain(), soft = c.createBiquadFilter(), g = g0 * gain * [0.42, 0.44, 0.46, 0.44][i];
      soft.type = 'lowpass'; soft.Q.value = 0.3; soft.frequency.setValueAtTime(1100, at); soft.frequency.linearRampToValueAtTime(between(2400, 3600), at + len * 0.5); soft.frequency.linearRampToValueAtTime(1100, end);
      env.gain.setValueAtTime(0, at); env.gain.linearRampToValueAtTime(g, at + rise); env.gain.setValueAtTime(g, Math.max(at + rise, t + len - 0.4)); env.gain.linearRampToValueAtTime(0, end);
      // Two halves of the section sit left and right and never play the same moment.
      for (const side of [-1, 1]) { const o = c.createBufferSource(), p = c.createStereoPanner(); o.buffer = take.buf; o.loop = true; o.playbackRate.value = hz(m) / hz(take.note) * (1 + side * 0.0007); p.pan.value = side * (i ? 0.62 : 0.2); o.connect(p).connect(soft); o.start(at, Math.random() * take.buf.duration); o.stop(end + 0.05); }
      soft.connect(env).connect(s.held);
    });
  }
  /** A few notes that wander among those of the chord, each a little softer or later than expected. */
  private phrase(s: Stand, C: Chord, t: number, end: number) {
    const n = 2 + ((Math.random() * 4) | 0), P = s.piece; let k = (Math.random() * C.p.length) | 0;
    for (let i = 0; i < n && t < end; i++) {
      this.strike(s, P.hand, C.p[k], t, (i ? 0.6 : 0.8) * between(0.7, 1));
      if (Math.random() < 0.16) this.strike(s, P.hand, C.p[(k + 2) % C.p.length], t + 0.05, 0.4);
      const by = pick([-2, -1, -1, 1, 1, 2]); k += k + by < 0 || k + by >= C.p.length ? -by : by;
      t += P.pace * pick([1, 1, 1.5, 2]) * between(0.95, 1.07);
    }
  }
  private strike(s: Stand, kind: Struck, note: number, t: number, g0: number) {
    const c = this.mix.ctx, take = nearest(this.band![kind], note), o = c.createBufferSource(), g = c.createGain(), l = c.createBiquadFilter(), p = c.createStereoPanner();
    o.buffer = take.buf; o.playbackRate.value = hz(note) / hz(take.note); l.type = 'lowpass'; l.frequency.value = 2200 + g0 * 2600; g.gain.value = g0 * (kind === 'glass' ? 0.6 : 0.9); p.pan.value = between(-0.35, 0.35);
    o.connect(l).connect(g).connect(p).connect(s.hand); o.start(t);
  }
  /** Low bows for a boss: groups of three, some strokes left out, never the same bar twice. */
  private strokes(s: Stand, C: Chord, t: number, len: number) {
    const c = this.mix.ctx, take = nearest(this.band!.strings, C.n[1]);
    for (let i = 0, n = Math.round(len / STEP); i < n; i++) {
      const strong = i % 6 === 0, at = t + i * STEP + Math.random() * 0.012;
      if (strong) this.beat(s, at, i ? 0.7 : 1); else if (i % 6 === 4 && Math.random() < 0.5) this.beat(s, at, 0.35);
      if (!strong && Math.random() < 0.3) continue;
      const note = i % 6 === 3 && Math.random() < 0.5 ? C.n[1] + 7 : C.n[1], o = c.createBufferSource(), g = c.createGain(), l = c.createBiquadFilter(), v = strong ? 0.6 : between(0.26, 0.4);
      o.buffer = take.buf; o.playbackRate.value = hz(note) / hz(take.note); l.type = 'lowpass'; l.frequency.value = strong ? 900 : 600;
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + 0.035); g.gain.setTargetAtTime(0, at + 0.06, 0.09);
      o.connect(l).connect(g).connect(s.pulse); o.start(at, Math.random() * 4); o.stop(at + 0.7);
    }
  }
  private beat(s: Stand, t: number, gain: number) { const c = this.mix.ctx, o = c.createBufferSource(), g = c.createGain(); o.buffer = this.band!.skin; o.playbackRate.value = between(0.95, 1.05); g.gain.value = gain * between(0.85, 1); o.connect(g).connect(s.drum); o.start(t); }
}
