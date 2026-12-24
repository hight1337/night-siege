import * as THREE from 'three/webgpu';
import * as T from 'three/tsl';
import type { Field, Road } from '../game/path';
import { P, type Particles } from './fx';

/** Seconds the light needs from the mouth of a road to the gate, and how far its tail reaches, in metres. */
const RUN = 2.8, TAIL = 11, HALF = 0.85;

/** A flat band along a road. uv.x is the way walked in metres, uv.y goes from -1 to 1 across. */
function band(road: Road) {
  const n = Math.ceil(road.length / 0.35), p = { x: 0, z: 0, yaw: 0 }, pos: number[] = [], uv: number[] = [], index: number[] = [];
  for (let i = 0; i <= n; i++) {
    const d = road.length * i / n;
    for (const s of [-1, 1]) { road.at(d, s * HALF, p); pos.push(p.x, 0.16, p.z); uv.push(d, s); }
    if (i < n) { const a = i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index);
  return g;
}

/** Shows once, as a wave begins, which way it will go: a tongue of fire runs down the road to the gate and dies away. */
export class Route {
  readonly group = new THREE.Group();
  private readonly lanes: { mesh: THREE.Mesh; head: { value: number }; gain: { value: number }; t: number }[] = [];
  private field: Field | null = null; private readonly p = { x: 0, z: 0, yaw: 0 };

  constructor(time: any) {
    for (let i = 0; i < 3; i++) {
      const head = T.uniform(-99), gain = T.uniform(0), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
      const d = T.uv().x, behind = head.sub(d), k = behind.div(TAIL).clamp(0, 1);
      // The band sways like a flame, is thick at the head and thins out towards the tail.
      const v = T.uv().y.add(d.mul(1.1).sub(time.mul(5)).sin().mul(k).mul(0.22)).abs(), w = T.mix(0.95, 0.2, k.pow(0.7)).mul(T.smoothstep(-0.1, 1.1, behind).pow(0.6));
      const n = T.mx_noise_float(T.vec2(d.mul(1.5).sub(time.mul(4)), T.uv().y.mul(1.6))).mul(0.5).add(0.5);
      const soft = T.smoothstep(w.max(0.001), 0, v), core = T.smoothstep(w.mul(0.45).max(0.001), 0, v), live = T.smoothstep(0, 0.25, behind).mul(k.oneMinus().pow(1.5));
      m.colorNode = T.mix(T.vec3(1.5, 0.32, 0.05), T.vec3(3.2, 1.9, 0.75), core.mul(k.oneMinus()));
      m.opacityNode = soft.pow(1.4).mul(0.7).add(core.mul(0.5)).mul(n.mul(0.7).add(0.5)).mul(live).mul(gain).clamp(0, 1);
      const mesh = new THREE.Mesh(new THREE.BufferGeometry(), m);
      mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.visible = false; this.group.add(mesh);
      this.lanes.push({ mesh, head, gain, t: 9 });
    }
  }

  lay(field: Field) {
    this.field = field; this.stop();
    this.lanes.forEach((l, i) => { l.mesh.geometry.dispose(); if (field.roads[i]) l.mesh.geometry = band(field.roads[i]); l.mesh.visible = !!field.roads[i]; });
  }
  show(roads: number[]) { for (const r of roads) if (this.lanes[r]) this.lanes[r].t = 0; }
  stop() { for (const l of this.lanes) { l.t = 9; l.gain.value = 0; } }

  update(dt: number, fx: Particles) {
    this.lanes.forEach((l, i) => {
      const road = this.field?.roads[i];
      if (!road || l.t >= 9) { l.mesh.visible = false; return; }
      l.t += dt;
      // The tail follows its head into the gate, so nothing is left lying on the road.
      const u = l.t / RUN, h = u * (road.length + TAIL * 0.2);
      l.head.value = h; l.gain.value = Math.min(1, l.t / 0.25); l.mesh.visible = true;
      if (h - TAIL > road.length) { l.t = 9; return; }
      if (h < road.length && Math.random() < dt * 45) {
        road.at(h - Math.random() * 1.5, (Math.random() - 0.5) * 0.9, this.p);
        fx.add(P.Spark, this.p.x, 0.25, this.p.z, (Math.random() - 0.5) * 1.6, 1 + Math.random() * 2, (Math.random() - 0.5) * 1.6, 0xffa648, 1.3, 0.05 + Math.random() * 0.04, 0.3, 0.5 + Math.random() * 0.5, 1.5, 0, 3);
      }
    });
  }
}
