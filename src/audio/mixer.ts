import { save } from '../save';

/** Signal path: music (ducked, filtered) + sfx -> compressor -> soft clip -> speakers. */
export class Mixer {
  readonly sfx: GainNode;
  /** Ordinary effects; dips when something important sounds. */
  readonly crowd: GainNode;
  /** Short dark echo that puts effects into one place. */
  readonly space: ConvolverNode;
  readonly music: GainNode;
  readonly musicIn: BiquadFilterNode;
  private readonly comp: DynamicsCompressorNode;
  private vol = { music: 0.24, sfx: 0.3 };

  /** Tests pass an OfflineAudioContext to measure the exact same signal path. */
  constructor(readonly ctx = new AudioContext({ latencyHint: 'interactive' })) {
    const c = ctx;
    this.sfx = c.createGain();
    this.crowd = c.createGain();
    this.space = c.createConvolver();
    this.music = c.createGain();
    this.musicIn = c.createBiquadFilter();
    this.comp = c.createDynamicsCompressor();
    const saved = save.json('siege.volume');
    for (const k of ['music', 'sfx'] as const) if (Number.isFinite(saved?.[k])) this.vol[k] = Math.min(1, Math.max(0, saved[k]));
    const clip = c.createWaveShaper(), curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; curve[i] = Math.tanh(x * 1.15) / Math.tanh(1.15) * 0.97; }
    clip.curve = curve;
    this.comp.threshold.value = -16; this.comp.ratio.value = 5; this.comp.attack.value = 0.004; this.comp.release.value = 0.16; this.comp.knee.value = 12;
    this.musicIn.type = 'lowpass'; this.musicIn.frequency.value = 18000; this.musicIn.Q.value = 0.4;
    // Tonal balance of the score: tuck the low end, open the top.
    const low = c.createBiquadFilter(), high = c.createBiquadFilter();
    low.type = 'lowshelf'; low.frequency.value = 170; low.gain.value = -2.5;
    high.type = 'highshelf'; high.frequency.value = 3800; high.gain.value = 5;
    this.musicIn.connect(low).connect(high).connect(this.music).connect(this.comp);
    this.sfx.connect(this.comp);
    this.comp.connect(clip).connect(c.destination);
    const n = Math.ceil(c.sampleRate * 1.5), room = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = room.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < n; i++) { const t = i / n; lp += ((Math.random() * 2 - 1) - lp) * (0.5 - t * 0.42); d[i] = i < c.sampleRate * 0.012 ? 0 : lp * (1 - t) ** 4; }
      // A few early slaps give the echo a shape.
      for (const [ms, a] of [[23, 0.5], [41, 0.36], [67, 0.26], [98, 0.18]]) d[((ms + ch * 5) / 1000 * c.sampleRate) | 0] += a;
    }
    this.space.buffer = room;
    const back = c.createGain();
    back.gain.value = 1.5;
    const hollow = c.createBiquadFilter();
    hollow.type = 'highpass'; hollow.frequency.value = 170;
    this.space.connect(hollow).connect(back).connect(this.sfx);
    // Dozens of overlapping thumps turn to mud: thin the lows of ordinary effects and let clicks and crunch through.
    const thin = c.createBiquadFilter(), bright = c.createBiquadFilter();
    thin.type = 'lowshelf'; thin.frequency.value = 230; thin.gain.value = -9;
    bright.type = 'highshelf'; bright.frequency.value = 2200; bright.gain.value = 5;
    this.crowd.connect(thin).connect(bright).connect(this.sfx);
    this.apply();
  }
  get volume() { return { ...this.vol }; }
  setVolume(k: 'music' | 'sfx', v: number) {
    this.vol[k] = v;
    save.set('siege.volume', JSON.stringify(this.vol));
    this.apply();
  }
  /** Try an effects level without storing it. */
  preview(v: number) { this.vol.sfx = v; this.apply(); }
  private apply() {
    this.music.gain.setTargetAtTime(this.vol.music ** 1.6 * 0.62, this.ctx.currentTime, 0.03);
    this.sfx.gain.setTargetAtTime(this.vol.sfx ** 1.6 * 1.1, this.ctx.currentTime, 0.03);
  }
  /** Make room for a sound that matters. */
  duck(level: number, hold: number) {
    const g = this.crowd.gain, t = this.ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(level, t, 0.012);
    g.setTargetAtTime(1, t + hold, 0.22);
  }
  /** Muffle the score while the battle is frozen, open it back up on return. */
  muffle(on: boolean, speed = 0.12) { this.musicIn.frequency.setTargetAtTime(on ? 420 : 18000, this.ctx.currentTime, on ? speed : speed * 1.6); }
  /** Browsers only allow sound after a user gesture. */
  unlock() { if (this.ctx.state !== 'running' && !document.hidden) void this.ctx.resume(); }
}

export const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);
