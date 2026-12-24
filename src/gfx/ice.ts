import * as THREE from 'three/webgpu';
import type { Ice, Sim } from '../game/sim';
import type { Field } from '../game/path';
import { quads, type Stage, T } from './stage';

const CAP = 14, SWIMMERS = 48;
/**
 * Thin ice on the road: whole, cracking, broken into floes on dark water, and freezing over again.
 * One draw call; the shader gets how worn each patch is and how far it is open.
 */
export class ThinIce {
  readonly group = new THREE.Group();
  private readonly state: THREE.InstancedBufferAttribute; private readonly at: THREE.InstancedBufferAttribute; private readonly geo: THREE.InstancedBufferGeometry;
  private readonly swimAt: THREE.InstancedBufferAttribute; private readonly swimTo: THREE.InstancedBufferAttribute; private readonly swimGeo: THREE.InstancedBufferGeometry;
  private readonly worn = new Float32Array(CAP); private readonly open = new Float32Array(CAP); private readonly jolt = new Float32Array(CAP);
  private list: Field['ice'] = []; private n = 0;

  constructor(stage: Stage) {
    const g = (this.geo = quads(CAP, { aA: new Float32Array(CAP * 4), aB: new Float32Array(CAP * 4) }));
    this.at = g.getAttribute('aA') as any; this.state = g.getAttribute('aB') as any;
    const A = T.attribute('aA', 'vec4'), B = T.varying(T.attribute('aB', 'vec4')), q = T.positionGeometry;
    const m = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
    m.positionNode = T.vec3(A.x.add(q.x.mul(A.w).mul(2.5)), A.y, A.z.add(q.y.mul(A.w).mul(2.5)));
    m.normalNode = T.cameraViewMatrix.mul(T.vec4(0, 1, 0, 0)).xyz;
    const worn = B.x, open = B.y, seed = B.z, jolt = B.w;
    const d = T.uv().sub(0.5).mul(2.5), p = T.positionWorld.xz, t = stage.time;
    const edge = d.length().add(T.mx_noise_float(T.vec3(p.mul(0.9), seed)).mul(0.1)).add(T.mx_noise_float(T.vec3(p.mul(2.7), seed)).mul(0.035));
    const lie = T.smoothstep(1.12, 0.98, edge);
    // Plates of ice: distance to the nearest seam between two of them.
    const bob = T.vec2(t.mul(0.7).add(seed).sin(), t.mul(0.55).add(seed.mul(2)).cos()).mul(0.05).mul(open);
    const wp = p.add(bob).add(T.vec2(T.mx_noise_float(p.mul(1.1)), T.mx_noise_float(p.mul(1.1).add(9))).mul(0.3));
    const f = T.mx_worley_noise_vec2(wp.mul(0.95).add(seed), 1), seam = f.y.sub(f.x), f2 = T.mx_worley_noise_vec2(wp.mul(2.6).add(seed), 1), seam2 = f2.y.sub(f2.x);
    const plate = T.mx_cell_noise_float(T.vec3(p.mul(0.8).floor(), seed));
    // Cracks start under the feet in the middle and reach for the shore.
    const reach = T.smoothstep(worn.mul(1.9), worn.mul(1.9).sub(0.55), edge).mul(T.smoothstep(0.02, 0.14, worn));
    const crack = T.smoothstep(worn.mul(0.055).add(0.022), 0.004, seam).max(T.smoothstep(worn.mul(0.05).add(0.012), 0.002, seam2).mul(0.6).mul(T.smoothstep(0.35, 0.75, worn))).mul(reach);
    const veins = T.smoothstep(0.035, 0, seam).mul(0.16);
    const cloud = T.mx_fractal_noise_float(p.mul(T.vec2(0.7, 1.5)), 3, 2.1, 0.55).mul(0.5).add(0.5);
    const solid = T.mix(T.mix(T.vec3(0.07, 0.27, 0.34), T.vec3(0.26, 0.52, 0.6), cloud), T.vec3(0.8, 0.93, 1), crack.add(veins).clamp(0, 1));
    // Open water: the plates shrink and drift apart, some are gone altogether.
    const gap = open.mul(0.34).add(plate.mul(0.3).mul(open)), floe = T.smoothstep(gap, gap.add(0.05), seam), rimLight = T.smoothstep(gap.add(0.13), gap.add(0.03), seam).mul(floe);
    const ripple = T.mx_noise_float(T.vec3(p.mul(2.4), t.mul(0.9))).mul(0.5).add(0.5);
    const water = T.vec3(0.006, 0.026, 0.036).add(T.vec3(0.04, 0.13, 0.16).mul(ripple.pow(5)));
    const col = T.mix(water, T.mix(solid, T.vec3(0.72, 0.86, 0.95), rimLight.mul(open).mul(0.7)), T.mix(1, floe, open));
    m.colorNode = T.vec4(col, lie);
    m.opacityNode = lie;
    m.roughnessNode = T.mix(0.3, 0.12, open.mul(floe.oneMinus())); m.metalnessNode = T.float(0);
    // The brink shows where the ice is thin; fresh cracks flash for a moment.
    const brink = T.smoothstep(0.1, 0.02, edge.sub(1).abs());
    m.emissiveNode = col.mul(stage.glowAt()).add(T.vec3(0.35, 0.8, 0.9).mul(brink).mul(0.1)).add(T.vec3(0.5, 0.95, 1).mul(crack).mul(jolt.mul(1.1).add(0.1)).mul(T.mix(1, floe, open)));
    const mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.renderOrder = 1;

    // Swimmers seen through the ice: a long dark body with a beating tail and a pale wake.
    const sg = (this.swimGeo = quads(SWIMMERS, { aA: new Float32Array(SWIMMERS * 4), aB: new Float32Array(SWIMMERS * 4) }));
    this.swimAt = sg.getAttribute('aA') as any; this.swimTo = sg.getAttribute('aB') as any;
    const sm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
    sm.fog = false;
    const D = T.attribute('aB', 'vec4'), u = q.x.mul(1.5), v = q.y.mul(2.9);
    sm.positionNode = T.vec3(A.x.add(u.mul(D.y)).add(v.mul(D.x)), A.y, A.z.sub(u.mul(D.x)).add(v.mul(D.y)));
    const s = T.uv().sub(0.5).mul(2), beat = T.varying(D.z), al = T.varying(D.w), y = s.y, x = s.x.sub(y.sub(0.4).min(0).mul(beat.add(y.mul(3)).sin()).mul(0.42));
    const wide = T.smoothstep(-0.95, 0.25, y).mul(T.smoothstep(0.95, 0.45, y)).mul(0.36), fin = T.smoothstep(0.16, 0, y.add(0.78).abs()).mul(0.26), arms = T.smoothstep(0.12, 0, y.sub(0.22).abs()).mul(0.3);
    const w = wide.max(fin).add(arms.mul(0.5)), dark = T.smoothstep(w, w.sub(0.12), x.abs()), halo = T.smoothstep(w.add(0.38), w, x.abs()).mul(T.smoothstep(1, 0.7, y.abs()));
    sm.colorNode = T.mix(T.vec3(0.3, 0.85, 0.8), T.vec3(0.004, 0.02, 0.03), dark);
    sm.opacityNode = dark.mul(0.85).max(halo.mul(0.4)).mul(al);
    const swim = new THREE.Mesh(sg, sm);
    swim.frustumCulled = false; swim.renderOrder = 2;
    this.group.add(mesh, swim);
  }
  lay(f: Field) {
    this.list = f.ice; this.geo.instanceCount = Math.min(CAP, f.ice.length); this.worn.fill(0); this.open.fill(0); this.jolt.fill(0);
    f.ice.forEach((p, i) => { if (i < CAP) this.at.setXYZW(i, p.x, -0.015 + i * 0.002, p.z, p.r); });
    this.at.needsUpdate = true; this.group.visible = f.ice.length > 0;
  }
  hit(c: Ice, k = 1) { this.jolt[c.i] = Math.max(this.jolt[c.i], k); }
  begin() { this.n = 0; }
  swimmer(x: number, z: number, yaw: number, beat: number, a: number) {
    if (this.n >= SWIMMERS) return;
    this.swimAt.setXYZW(this.n, x, 0.035, z, 1); this.swimTo.setXYZW(this.n++, Math.sin(yaw), Math.cos(yaw), beat, a);
  }
  end(sim: Sim | null, dt: number) {
    if (!this.group.visible) return;
    const near = (a: number, b: number, k: number) => a + (b - a) * (1 - Math.exp(-dt * k));
    for (let i = 0; i < this.geo.instanceCount; i++) {
      const c = sim?.ice[i], out = !!c?.open;
      this.worn[i] = out ? 1 : near(this.worn[i], c ? 1 - Math.max(0, c.hp / c.max) : 0, 7);
      // Breaks at once, closes slowly in its last second and a half.
      this.open[i] = near(this.open[i], out ? Math.min(1, c!.open / 1.5) : 0, out && c!.open > 1.5 ? 11 : 3);
      this.jolt[i] = Math.max(0, this.jolt[i] - dt * 2.4);
      this.state.setXYZW(i, this.worn[i], this.open[i], i * 3.7 + this.list[i].x, this.jolt[i]);
    }
    this.state.needsUpdate = true;
    this.swimGeo.instanceCount = Math.max(1, this.n); if (!this.n) this.swimTo.setXYZW(0, 0, 1, 0, 0);
    this.swimAt.needsUpdate = this.swimTo.needsUpdate = true;
  }
}
