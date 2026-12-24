import type { BranchId } from '../game/data';

/** Where things burn, smoke and glow in the court, in the metres of art/keep.py. */
const DX = 12.4, DY = 16.4, BIG = 1.32, SPAN = 58, SIN = Math.sin(40 * Math.PI / 180), COS = Math.cos(40 * Math.PI / 180);
const AT: Record<BranchId, [number, number]> = { arrow: [-DX, DY], magic: [0, DY + 0.6], bolt: [DX, DY], fire: [-DX, 0], bell: [0, 0], ice: [DX, 0], fort: [-DX * 0.52, -DY + 0.6] };
const BOWLS: [number, number][] = [[-DX * 0.5, DY * 0.5], [DX * 0.5, DY * 0.5], [-DX * 0.98, -DY * 0.62], [DX * 0.98, -DY * 0.62], [0, -DY * 0.5]];
const LAMPS: [number, number, number][] = [[-2, 25.4, 2.2], [2, 25.4, 2.2], [DX * 0.52 - 3.1, -DY - 2.2, 1.9], [DX * 0.52 + 3.1, -DY - 2.2, 1.9]];

type Kind = 'flame' | 'spark' | 'smoke' | 'mist' | 'mote' | 'dust';
interface Bit { kind: Kind; x: number; y: number; z: number; vx: number; vz: number; r: number; age: number; life: number; tint: string }
const PUFF: Record<string, HTMLCanvasElement> = {};
/** Soft round spot of one colour, drawn once. */
const puff = (tint: string) => PUFF[tint] ??= (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!, f = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  f.addColorStop(0, `rgba(${tint},1)`); f.addColorStop(0.35, `rgba(${tint},.45)`); f.addColorStop(1, `rgba(${tint},0)`); g.fillStyle = f; g.fillRect(0, 0, 64, 64); return c;
})();
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/** Fire, smoke, frost and birds over the painted court. */
export class Air {
  private g: CanvasRenderingContext2D; private bits: Bit[] = []; private k = 1; private ox = 0; private oy = 0; private W = 0; private H = 0;
  private last = 0; private t = 0; private birds = 6; private bolt = 0; private running = false;
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  constructor(private el: HTMLCanvasElement, private owned: (b: BranchId) => number) { this.g = el.getContext('2d')!; }
  place(W: number, H: number, size: number, ox: number, oy: number) {
    const d = Math.min(devicePixelRatio, 1.5);
    if (this.W !== W || this.H !== H) { this.W = W; this.H = H; this.el.width = W * d; this.el.height = H * d; this.el.style.width = `${W}px`; this.el.style.height = `${H}px`; }
    this.k = size / SPAN; this.ox = ox; this.oy = oy; this.g.setTransform(d, 0, 0, d, 0, 0);
    if (!this.running) { this.running = true; requestAnimationFrame(this.tick); }
  }
  private sx(x: number) { return this.ox + (x + SPAN / 2) * this.k; }
  private sy(y: number, z: number) { return this.oy + (SPAN / 2 - (y - 1.2) * SIN - (z - 3.2) * COS) * this.k; }
  private add(kind: Kind, x: number, y: number, z: number, r: number, life: number, tint: string, vx = 0, vz = 0) { if (this.bits.length < 420) this.bits.push({ kind, x, y, z, r, life, tint, vx, vz, age: 0 }); }
  /** A new piece of a house: dust from under it and gold sparks. */
  burst(b: BranchId) {
    const [x, y] = AT[b];
    for (let i = 0; i < 26; i++) { const a = rnd(0, 6.28), q = rnd(2.5, 5); this.add('dust', x + Math.cos(a) * q, y + Math.sin(a) * q, 0.3, rnd(1, 2), rnd(0.8, 1.5), '205,186,150', Math.cos(a) * 2.4, rnd(0.2, 1)); }
    for (let i = 0; i < 46; i++) this.add('spark', x + rnd(-3, 3), y + rnd(-2, 2), rnd(0.5, 5), rnd(0.1, 0.2), rnd(0.8, 1.8), '255,214,110', rnd(-2.5, 2.5), rnd(2, 7));
  }
  private tick = (now: number) => {
    if (!this.el.isConnected) { if (this.last) { this.running = false; return; } requestAnimationFrame(this.tick); return; }
    const dt = Math.min(0.05, (now - (this.last || now)) / 1000); this.last = now; this.t += dt;
    if (!this.calm) this.emit(dt);
    this.draw(dt); requestAnimationFrame(this.tick);
  };
  private emit(dt: number) {
    const every = (perSecond: number) => Math.random() < perSecond * dt, own = this.owned;
    for (const [x, y] of BOWLS) {
      if (every(16)) this.add('flame', x + rnd(-0.28, 0.28), y, 1.55, rnd(0.34, 0.6), rnd(0.45, 0.8), Math.random() < 0.5 ? '255,122,30' : '255,176,64', rnd(-0.15, 0.15), rnd(1.4, 2.4));
      if (every(1.6)) this.add('spark', x + rnd(-0.3, 0.3), y, 2.2, rnd(0.06, 0.1), rnd(1, 2), '255,190,90', rnd(-0.5, 0.7), rnd(1.5, 3));
    }
    const [fx, fy] = AT.fire, [ix, iy] = AT.ice, [mx, my] = AT.magic;
    if (own('fire')) { if (every(3 + own('fire'))) this.add('smoke', fx + rnd(-0.4, 0.4), fy + 0.5, 3 + own('fire') * 1.1, rnd(0.7, 1.1), rnd(3, 4.5), '92,88,92', rnd(0.4, 0.8), rnd(1.1, 1.7)); if (every(4)) this.add('spark', fx + rnd(-0.8, 0.8), fy - 0.6, 2.4, rnd(0.06, 0.11), rnd(0.7, 1.4), '255,170,70', rnd(-1, 1), rnd(1.6, 3.4)); }
    if (own('ice') && every(3 + own('ice'))) this.add('mist', ix + rnd(-3.4, 3.4), iy + rnd(-2.6, 2.2), rnd(0.2, 1), rnd(1.4, 2.4), rnd(3, 5), '206,238,255', rnd(-0.35, 0.35), 0.12);
    if (own('magic') && every(2.5 * own('magic'))) { const a = rnd(0, 6.28); this.add('mote', mx + Math.cos(a) * 3.6, my + Math.sin(a) * 3.2, rnd(0.2, 1), rnd(0.12, 0.22), rnd(2.5, 4), '96,255,226', 0, rnd(0.9, 1.9)); }
    if (own('bolt') >= 1 && (this.bolt -= dt) < 0) this.bolt = rnd(1.6, 4.2) / Math.sqrt(own('bolt'));
  }
  private spot(x: number, y: number, r: number, tint: string, a: number) { this.g.globalAlpha = Math.max(0, Math.min(1, a)); this.g.drawImage(puff(tint), x - r, y - r, r * 2, r * 2); }
  private draw(dt: number) {
    const { g, k, t } = this; g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, this.W, this.H);
    this.bits = this.bits.filter(b => (b.age += dt) < b.life);
    const soft = (b: Bit) => b.kind === 'smoke' || b.kind === 'mist' || b.kind === 'dust';
    for (const b of this.bits) {
      const u = b.age / b.life; b.x += b.vx * dt; b.z += b.vz * dt;
      if (b.kind === 'spark') b.vz -= dt * 1.6;
      if (b.kind === 'dust') b.vx *= 1 - dt * 2;
      if (soft(b)) this.spot(this.sx(b.x), this.sy(b.y, b.z), b.r * (1 + u * 1.7) * k, b.tint, Math.sin(Math.PI * Math.min(1, u * 1.15)) * (b.kind === 'smoke' ? 0.34 : b.kind === 'dust' ? 0.5 : 0.12));
    }
    // light adds up
    g.globalCompositeOperation = 'lighter';
    BOWLS.forEach(([x, y], i) => { const f = 1 + 0.12 * Math.sin(t * 9 + i * 2) + 0.08 * Math.sin(t * 23 + i * 5); this.spot(this.sx(x), this.sy(y, 0.4), 5.4 * f * k, '255,140,50', 0.34 * f); });
    LAMPS.forEach(([x, y, z], i) => this.spot(this.sx(x), this.sy(y, z), (2.2 + 0.12 * Math.sin(t * 7 + i * 3)) * k, '255,176,80', 0.4));
    for (const b of this.bits) {
      if (soft(b)) continue;
      const u = b.age / b.life, x = this.sx(b.kind === 'mote' ? b.x + Math.sin(b.age * 2 + b.r * 90) * 0.4 : b.x), y = this.sy(b.y, b.z);
      if (b.kind === 'flame') this.spot(x, y, b.r * (1.15 - u * 0.8) * k, b.tint, 0.75 * (1 - u));
      else { this.spot(x, y, b.r * 2.6 * k, b.tint, 0.5 * (1 - u)); this.spot(x, y, b.r * k, '255,250,225', 1 - u); }
    }
    if (this.owned('bolt') && this.bolt < 0.16 && !this.calm) this.arc();
    g.globalCompositeOperation = 'source-over'; if (!this.calm) this.flock(dt); g.globalAlpha = 1;
  }
  /** A discharge from the ball on top of the thunder tower. */
  private arc() {
    const { g, k } = this, n = this.owned('bolt'), z = [0, 2.6, 3.6, 5.2, 6.6][n] * BIG, x0 = this.sx(AT.bolt[0]), y0 = this.sy(AT.bolt[1], z);
    this.spot(x0, y0, 3.4 * k, '160,140,255', 0.8);
    for (let i = 0; i < 2; i++) {
      const a = rnd(0, 6.28), L = rnd(1.4, 2.6) * k; g.beginPath(); g.moveTo(x0, y0);
      for (let s = 1; s <= 6; s++) g.lineTo(x0 + Math.cos(a) * L * s / 6 + rnd(-0.18, 0.18) * k, y0 + Math.sin(a) * L * 0.7 * s / 6 + rnd(-0.18, 0.18) * k);
      g.globalAlpha = 0.5; g.strokeStyle = '#9a7dff'; g.lineWidth = 0.16 * k; g.stroke(); g.globalAlpha = 1; g.strokeStyle = '#f2ecff'; g.lineWidth = 0.05 * k; g.stroke();
    }
  }
  /** Crows cross the court once in a while, their shadows below them. */
  private flock(dt: number) {
    this.birds += dt; const u = (this.birds % 19) / 8; if (u > 1) return;
    const { g, k } = this;
    for (let i = 0; i < 5; i++) {
      const x = -34 + u * 70 - i * 1.9 + Math.sin(i * 7) * 0.8, y = 6 + Math.sin(u * 3 + i) * 1.6 + (i % 2) * 2.4 + u * 6, f = Math.sin(this.t * 11 + i * 1.7), w = 0.95 * k;
      for (const [z, c] of [[0, '#0a0e1a40'], [11, '#15161d']] as const) {
        const X = this.sx(x + (z ? 0 : 3)), Y = this.sy(y, z), q = f * 0.42 * k * (z ? 1 : 0.4); g.fillStyle = c; g.beginPath(); g.moveTo(X + 0.45 * k, Y); g.quadraticCurveTo(X, Y - 0.12 * k, X - 0.05 * k, Y); g.lineTo(X - 0.25 * k, Y - w * 0.75 - q); g.lineTo(X - 0.3 * k, Y); g.lineTo(X - 0.62 * k, Y - 0.12 * k); g.lineTo(X - 0.6 * k, Y + 0.14 * k); g.lineTo(X - 0.3 * k, Y + 0.05 * k); g.lineTo(X - 0.2 * k, Y + w * 0.55 - q); g.closePath(); g.fill();
      }
    }
  }
}
