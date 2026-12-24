import * as THREE from 'three/webgpu';
import { quads, T } from './stage';

/**
 * Ring buffer of instanced quads whose whole life is computed in the vertex shader.
 * The CPU writes a record once at spawn, so thousands of live effects cost one small upload per frame.
 */
class Ring {
  readonly attrs: THREE.InstancedBufferAttribute[]; readonly data: Float32Array[];
  private head = 0; private from = 0; private fresh = 0;
  constructor(readonly cap: number, geo: THREE.InstancedBufferGeometry, names: string[]) {
    this.attrs = names.map(n => geo.getAttribute(n) as THREE.InstancedBufferAttribute);
    this.data = this.attrs.map(a => a.array as Float32Array);
  }
  next() { const i = this.head; this.head = (this.head + 1) % this.cap; this.fresh++; return i * 4; }
  flush() {
    if (!this.fresh) return;
    const n = Math.min(this.fresh, this.cap), wrap = this.from + n > this.cap;
    for (const a of this.attrs) { a.clearUpdateRanges(); if (!wrap) a.addUpdateRange(this.from * 4, n * 4); a.needsUpdate = true; }
    this.from = this.head; this.fresh = 0;
  }
}

/** Light is added, matter covers: both live in one premultiplied draw call. */
const premultiplied = () => {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
  m.fog = false;
  return m;
};

export const enum P { Glow, Spark, Ring, Fire, Flare, Smoke, Shard, Soul }

export class Particles {
  readonly mesh: THREE.Mesh;
  private ring: Ring; private c = new THREE.Color();

  constructor(private time: any, cap = 16000) {
    const mk = () => new Float32Array(cap * 4), a0 = mk();
    for (let i = 3; i < a0.length; i += 4) a0[i] = -1e3;
    const g = quads(cap, { aPos: a0, aVel: mk(), aCol: mk(), aFx: mk() });
    this.ring = new Ring(cap, g, ['aPos', 'aVel', 'aCol', 'aFx']);
    const m = premultiplied();
    const pos = T.attribute('aPos', 'vec4'), vel = T.attribute('aVel', 'vec4'), col = T.attribute('aCol', 'vec4'), fx = T.attribute('aFx', 'vec4');
    const age = time.sub(pos.w), k = age.div(vel.w.max(0.001));
    // drag and gravity share one number: whole part drag, sign of the fraction is not needed for either.
    const kind = fx.x, drag = fx.y.max(0.01), seed = fx.z.fract(), fall = fx.z.floor().mul(0.1), grow = fx.w;
    const decay = age.mul(drag).negate().exp();
    const flat = pos.xyz.add(vel.xyz.mul(decay.oneMinus().div(drag)));
    const wave = T.vec3(age.mul(3).add(seed.mul(20)).sin(), 0, age.mul(2.3).add(seed.mul(31)).cos()).mul(kind.greaterThan(6.5).select(age.mul(0.35), 0));
    const c0 = flat.add(wave).sub(T.vec3(0, age.mul(age).mul(fall), 0));
    const center = T.vec3(c0.x, kind.greaterThan(5.5).and(kind.lessThan(6.5)).or(kind.greaterThan(0.5).and(kind.lessThan(1.5))).select(c0.y.max(0.06), c0.y), c0.z);
    const out = k.oneMinus().clamp(0, 1).pow(3).oneMinus();
    const size = col.w.mul(T.mix(1, grow, out)), corner = T.positionGeometry.xy.mul(2);
    const vc = T.cameraViewMatrix.mul(T.vec4(center, 1)).xyz;
    const turn = seed.mul(6.283).add(kind.greaterThan(4.5).select(age.mul(seed.sub(0.5)).mul(kind.greaterThan(5.5).select(16, 1.4)), 0)), cs = turn.cos(), sn = turn.sin();
    const rc = T.vec2(corner.x.mul(cs).sub(corner.y.mul(sn)), corner.x.mul(sn).add(corner.y.mul(cs)));
    const sprite = vc.add(T.vec3(rc.mul(size), 0));
    const v = T.cameraViewMatrix.mul(T.vec4(vel.xyz.mul(decay).sub(T.vec3(0, age.mul(fall).mul(2), 0)), 0)).xy;
    const sp = v.length(), dir = v.div(sp.max(0.001));
    const streak = vc.add(T.vec3(dir.mul(corner.x).mul(size.add(sp.mul(0.03))).add(T.vec2(dir.y.negate(), dir.x).mul(corner.y).mul(size.mul(0.4))), 0));
    const lying = T.cameraViewMatrix.mul(T.vec4(center.add(T.vec3(corner.x, 0, corner.y).mul(size)), 1)).xyz;
    const vp = T.select(kind.lessThan(0.5), sprite, T.select(kind.lessThan(1.5), streak, T.select(kind.lessThan(2.5), lying, sprite)));
    m.vertexNode = T.select(k.greaterThanEqual(0).and(k.lessThan(1)), T.cameraProjectionMatrix.mul(T.vec4(vp, 1)), T.vec4(0, 0, -10, 1));

    const vk = T.varying(k), vkind = T.varying(kind), vseed = T.varying(seed), vcol = T.varying(col.rgb);
    const shade = T.Fn(() => {
      const q = T.uv().sub(0.5).mul(2), r = q.length(), fade = vk.oneMinus().clamp(0, 1), o = T.vec4(0).toVar();
      T.If(vkind.lessThan(0.5), () => { o.xyz.assign(vcol.mul(r.oneMinus().clamp(0, 1).pow(2.2)).mul(fade.pow(1.4))); })
        .ElseIf(vkind.lessThan(1.5), () => { o.xyz.assign(vcol.mul(q.x.abs().oneMinus().clamp(0, 1)).mul(q.y.abs().oneMinus().clamp(0, 1).pow(1.6)).mul(fade)); })
        .ElseIf(vkind.lessThan(2.5), () => {
          const w = fade.mul(0.16).add(0.02), band = T.smoothstep(w, 0, r.sub(0.86).abs()), fill = T.smoothstep(0.2, 0.9, r).mul(r.lessThan(0.86).select(1, 0)).mul(0.1);
          o.xyz.assign(vcol.mul(band.add(fill)).mul(fade.pow(1.6)));
        }).ElseIf(vkind.lessThan(3.5), () => {
          // Fire eats itself from the edges, from a pale yellow heart to ember, and leaves a little soot.
          const n = T.mx_fractal_noise_float(T.vec3(q.x.mul(1.5), q.y.mul(1.5), vseed.mul(40).add(vk.mul(1.6))), 3, 2.1, 0.55).mul(0.5).add(0.5);
          const body = n.add(r.oneMinus().mul(0.8)).sub(0.42), mask = T.smoothstep(vk.mul(0.8), vk.mul(0.8).add(0.26), body).mul(T.smoothstep(1, 0.7, r));
          const heat = body.mul(fade).mul(1.5).clamp(0, 1), top = vcol.r.max(vcol.g).max(vcol.b);
          o.assign(T.vec4(T.mix(vcol.mul(0.2), T.mix(vcol, T.mix(vcol, T.vec3(top), 0.55).mul(1.5), heat.pow(3)), heat).mul(mask).mul(fade.pow(0.6)), mask.mul(vk).mul(0.35).mul(fade)));
        }).ElseIf(vkind.lessThan(4.5), () => {
          const an = T.atan(q.y, q.x), edge = r.oneMinus().clamp(0, 1), long = an.mul(2).cos().abs().pow(34), short = an.mul(3.5).add(vseed.mul(20)).cos().abs().pow(22).mul(0.45);
          o.xyz.assign(vcol.mul(long.add(short).mul(edge.pow(2.4)).add(edge.pow(6).mul(1.6))).mul(fade.pow(1.5)));
        }).ElseIf(vkind.lessThan(5.5), () => {
          const n = T.mx_fractal_noise_float(T.vec3(q.mul(1.3), vseed.mul(30).add(vk.mul(0.7))), 4, 2.1, 0.55).mul(0.5).add(0.5);
          const a = T.smoothstep(0.25, 0.85, n.add(r.oneMinus().mul(0.7)).sub(0.2)).mul(T.smoothstep(1, 0.5, r)).mul(T.smoothstep(0, 0.12, vk)).mul(fade.pow(1.3)).mul(0.6);
          o.assign(T.vec4(vcol.mul(n.mul(0.7).add(0.5)).mul(a), a));
        }).ElseIf(vkind.lessThan(6.5), () => {
          // A splinter: a lit and a shaded half.
          const s = T.smoothstep(0.02, -0.02, q.x.abs().mul(1.7).add(q.y.abs()).sub(0.9)).mul(T.smoothstep(1, 0.75, vk));
          o.assign(T.vec4(vcol.mul(q.x.greaterThan(q.y.mul(0.3)).select(1.25, 0.6)).mul(s), s));
        }).Else(() => {
          const body = T.smoothstep(1, 0, T.vec2(q.x.mul(1.6), q.y).length()).pow(1.7), pulse = T.smoothstep(0, 0.15, vk).mul(fade);
          o.xyz.assign(vcol.mul(body.add(r.oneMinus().clamp(0, 1).pow(8).mul(2))).mul(pulse));
        });
      return o;
    })();
    m.colorNode = shade.xyz; m.opacityNode = shade.w; m.premultipliedAlpha = true;
    m.outputNode = shade;
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 6;
  }

  /** `fall` is gravity in tenths, a whole number. */
  add(kind: P, x: number, y: number, z: number, vx: number, vy: number, vz: number, color: number, gain: number, size: number, grow: number, life: number, drag = 2, delay = 0, fall = 0) {
    const i = this.ring.next(), [a, b, c, d] = this.ring.data;
    a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = this.time.value + delay;
    b[i] = vx; b[i + 1] = vy; b[i + 2] = vz; b[i + 3] = life;
    this.c.setHex(color);
    c[i] = this.c.r * gain; c[i + 1] = this.c.g * gain; c[i + 2] = this.c.b * gain; c[i + 3] = size;
    d[i] = kind; d[i + 1] = drag; d[i + 2] = Math.floor(fall) + Math.random() * 0.98 + 0.01; d[i + 3] = grow;
  }

  sparks(x: number, y: number, z: number, n: number, speed: number, color: number, gain = 3, life = 0.5, up = 0.6) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, s = speed * (0.3 + Math.random());
      this.add(P.Spark, x, y, z, Math.cos(a) * s, (Math.random() * 0.9 + 0.1) * speed * up, Math.sin(a) * s, color, gain, 0.05 + Math.random() * 0.06, 0.3, life * (0.5 + Math.random()), 2, 0, 45);
    }
  }
  shards(x: number, y: number, z: number, n: number, speed: number, color: number, size = 0.13, gain = 1) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, s = speed * (0.3 + Math.random());
      this.add(P.Shard, x, y, z, Math.cos(a) * s, speed * (0.4 + Math.random() * 0.8), Math.sin(a) * s, color, gain * (0.7 + Math.random() * 0.6), size * (0.5 + Math.random()), 0.8, 0.6 + Math.random() * 0.7, 1, 0, 50);
    }
  }
  smoke(x: number, y: number, z: number, n: number, r: number, color: number, life = 1.4, rise = 0.8) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, s = r * (0.4 + Math.random());
      this.add(P.Smoke, x + Math.cos(a) * r * 0.3, y, z + Math.sin(a) * r * 0.3, Math.cos(a) * s, rise * (0.4 + Math.random()), Math.sin(a) * s, color, 1, r * (0.35 + Math.random() * 0.3), 2.2, life * (0.6 + Math.random() * 0.7), 1.8, Math.random() * 0.08);
    }
  }
  fire(x: number, y: number, z: number, r: number, color = 0xff7a28, gain = 1.5, life = 0.6) {
    this.add(P.Fire, x + (Math.random() - 0.5) * r, y, z + (Math.random() - 0.5) * r, (Math.random() - 0.5) * 0.3, 1 + Math.random() * 1.3, (Math.random() - 0.5) * 0.3, color, gain, r * (0.55 + Math.random() * 0.4), 0.55, life * (0.7 + Math.random() * 0.6), 0.6);
  }

  private heat = 0; private heatAt = 0;
  /** Overlapping blasts share one brightness budget, so a strong defence never burns the enemies out of sight. */
  private budget(cost: number) {
    const now = performance.now();
    this.heat = this.heat * Math.exp((this.heatAt - now) / 280) + cost; this.heatAt = now;
    return 1 / (1 + Math.max(0, this.heat - 2.2) * 0.35);
  }
  blast(x: number, y: number, z: number, r: number, color: number, soot = 0x2a2422) {
    const k = this.budget(r * 0.55);
    this.add(P.Glow, x, y + 0.3, z, 0, 0, 0, color, k * 1.5, r * 1.5, 1.2, 0.22);
    this.add(P.Ring, x, 0.12, z, 0, 0, 0, color, k * 0.8, r * 0.35, 2.9, 0.4);
    if (r > 1) this.add(P.Flare, x, y + 0.4, z, 0, 0, 0, 0xffe8c8, 1.7 * k, r * 1.4, 1.15, 0.13);
    for (let i = Math.max(3, Math.min(12, 3 + r * 3) * Math.sqrt(k)) | 0; i--; ) {
      const a = Math.random() * 6.283, s = r * (0.5 + Math.random() * 1.9);
      this.add(P.Fire, x, y, z, Math.cos(a) * s, 0.6 + Math.random() * r * 1.4, Math.sin(a) * s, color, k * 1.15, r * (0.3 + Math.random() * 0.32), 1.6, 0.4 + Math.random() * 0.4, 2.8, Math.random() * 0.05);
    }
    if (k > 0.5) this.smoke(x, y + 0.2, z, Math.min(6, 2 + r * 1.5) | 0, r * 0.8, soot, 1.3, 1.2);
    this.sparks(x, y, z, (5 + r * 6 * k) | 0, 3 + r * 2, color, 2.6, 0.6);
  }
  flush() { this.ring.flush(); }
}

/** Fading camera-facing line segments: lightning, trails, beams. */
export class Ribbons {
  readonly mesh: THREE.Mesh; private ring: Ring; private c = new THREE.Color();
  constructor(private time: any, cap = 7000) {
    const mk = () => new Float32Array(cap * 4), b0 = mk();
    for (let i = 3; i < b0.length; i += 4) b0[i] = -1e3;
    const g = quads(cap, { aFrom: mk(), aTo: b0, aCol: mk() });
    this.ring = new Ring(cap, g, ['aFrom', 'aTo', 'aCol']);
    const A = T.attribute('aFrom', 'vec4'), B = T.attribute('aTo', 'vec4'), C = T.attribute('aCol', 'vec4');
    const k = time.sub(B.w).div(C.w.max(0.001));
    const va = T.cameraViewMatrix.mul(T.vec4(A.xyz, 1)).xyz, vb = T.cameraViewMatrix.mul(T.vec4(B.xyz, 1)).xyz;
    const d = vb.xy.sub(va.xy), dir = d.div(d.length().max(0.001)), c = T.positionGeometry.xy, w = A.w.mul(k.oneMinus().clamp(0, 1).mul(0.6).add(0.4));
    // Neighbours overlap a little so joints do not show.
    const p = T.mix(va, vb, c.x.add(0.5)).add(T.vec3(dir.mul(c.x).mul(w).mul(0.5).add(T.vec2(dir.y.negate(), dir.x).mul(c.y).mul(w)), 0));
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    m.fog = false;
    m.vertexNode = T.select(k.greaterThanEqual(0).and(k.lessThan(1)), T.cameraProjectionMatrix.mul(T.vec4(p, 1)), T.vec4(0, 0, -10, 1));
    const y = T.uv().y.sub(0.5).abs().mul(2).oneMinus(), fade = T.varying(k).oneMinus().clamp(0, 1);
    m.colorNode = T.varying(C.rgb).mul(y.pow(2).add(y.pow(9).mul(2.2))).mul(fade.mul(fade));
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
  }
  add(ax: number, ay: number, az: number, bx: number, by: number, bz: number, width: number, color: number, gain: number, life: number) {
    const i = this.ring.next(), [a, b, c] = this.ring.data;
    a[i] = ax; a[i + 1] = ay; a[i + 2] = az; a[i + 3] = width;
    b[i] = bx; b[i + 1] = by; b[i + 2] = bz; b[i + 3] = this.time.value;
    this.c.setHex(color);
    c[i] = this.c.r * gain; c[i + 1] = this.c.g * gain; c[i + 2] = this.c.b * gain; c[i + 3] = life;
  }
  lightning(a: [number, number, number], b: [number, number, number], color: number, width = 0.3, wild = 1) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(3, Math.min(18, (len / 0.6) | 0));
    for (let strand = 0; strand < 2; strand++) {
      let p = a;
      const amp = (strand ? 0.34 : 0.2) * wild;
      for (let i = 1; i <= n; i++) {
        const t = i / n, j = i === n ? 0 : amp, r = () => (Math.random() - 0.5) * 2 * j, q: [number, number, number] = [a[0] + (b[0] - a[0]) * t + r(), a[1] + (b[1] - a[1]) * t + r(), a[2] + (b[2] - a[2]) * t + r()];
        this.add(...p, ...q, strand ? width * 0.45 : width, color, strand ? 1.6 : 2.8, strand ? 0.2 : 0.3);
        if (!strand && i < n && Math.random() < 0.28) { const s = 0.5 + Math.random() * 0.7, u = Math.random() * 6.28; this.add(...q, q[0] + Math.cos(u) * s, Math.max(0.1, q[1] - Math.random() * s), q[2] + Math.sin(u) * s, width * 0.35, color, 1.8, 0.17); }
        p = q;
      }
    }
  }
  /** A smooth hanging beam. */
  beam(a: [number, number, number], b: [number, number, number], color: number, width: number, life: number) {
    let p = a;
    for (let i = 1; i <= 8; i++) {
      const t = i / 8, q: [number, number, number] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + Math.sin(t * Math.PI) * 0.7, a[2] + (b[2] - a[2]) * t];
      this.add(...p, ...q, width, color, 2.4, life); this.add(...p, ...q, width * 3, color, 0.35, life * 1.6);
      p = q;
    }
  }
  flush() { this.ring.flush(); }
}
