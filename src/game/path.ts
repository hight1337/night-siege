import maps from './maps.json';

export interface P2 { x: number; z: number }

/** A road sampled at even steps, so an enemy is just a distance along it. */
export class Road {
  readonly length: number;
  private xs: number[] = [];
  private zs: number[] = [];
  private static STEP = 0.25;

  constructor(points: number[][]) {
    const raw: P2[] = [], n = points.length;
    for (let i = 0; i < n - 1; i++) {
      const a = points[Math.max(0, i - 1)], b = points[i], c = points[i + 1], d = points[Math.min(n - 1, i + 2)];
      for (let k = 0; k < 40; k++) {
        const t = k / 40, q = (j: number) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
        raw.push({ x: q(0), z: q(1) });
      }
    }
    raw.push({ x: points[n - 1][0], z: points[n - 1][1] });
    let left = 0, len = 0;
    this.xs.push(raw[0].x); this.zs.push(raw[0].z);
    for (let i = 1; i < raw.length; i++) {
      const a = raw[i - 1], b = raw[i], s = Math.hypot(b.x - a.x, b.z - a.z);
      for (left += s; left >= Road.STEP; ) {
        left -= Road.STEP;
        const t = 1 - left / s;
        this.xs.push(a.x + (b.x - a.x) * t); this.zs.push(a.z + (b.z - a.z) * t);
      }
      len += s;
    }
    this.length = len;
  }

  /** Point at distance d, shifted sideways by `lane`. Returns the heading too. */
  at(d: number, lane: number, out: { x: number; z: number; yaw: number }) {
    const last = this.xs.length - 1, f = Math.min(last - 0.001, Math.max(0, d / Road.STEP)), i = f | 0, t = f - i;
    const i0 = Math.max(0, i - 2), i1 = Math.min(last, i + 3), dx = this.xs[i1] - this.xs[i0], dz = this.zs[i1] - this.zs[i0], l = Math.hypot(dx, dz) || 1;
    out.x = this.xs[i] + (this.xs[i + 1] - this.xs[i]) * t - (dz / l) * lane;
    out.z = this.zs[i] + (this.zs[i + 1] - this.zs[i]) * t + (dx / l) * lane;
    out.yaw = Math.atan2(dx, dz);
    return out;
  }
}

/** The ground of one level: where the dead walk and where towers may stand. */
export interface Field { id: number; spots: number[][]; roads: Road[]; paths: number[][][]; fort: { at: number[]; yaw: number }; /** Patches of thin ice: centre, radius and where each road enters and leaves them. */ ice: Patch[] }
export interface Patch { x: number; z: number; r: number; span: ([number, number] | null)[] }
const patch = ([x, z, r]: number[], roads: Road[]): Patch => ({ x, z, r, span: roads.map(q => { const p = { x: 0, z: 0, yaw: 0 }; let a = -1, b = -1; for (let d = 0; d < q.length; d += 0.1) { q.at(d, 0, p); if (Math.hypot(p.x - x, p.z - z) < r) { if (a < 0) a = d; b = d; } } return a < 0 ? null : [a, b] as [number, number]; }) });
export const FIELD_SIZE = [72, 50];
export const FIELDS: Field[] = (maps as { spots: number[][]; paths: number[][][]; fort: Field['fort']; ice?: number[][] }[]).map((m, i) => { const roads = m.paths.map(p => new Road(p)); return { id: i + 1, spots: m.spots, paths: m.paths, fort: m.fort, roads, ice: (m.ice ?? []).map(c => patch(c, roads)) }; });
