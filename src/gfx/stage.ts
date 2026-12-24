import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { FIELD_SIZE } from '../game/path';

// TSL's published types lag behind the API, so shader code goes through an untyped alias.
export const T: any = TSL;

const MOON = new THREE.Vector3(-0.5, 0.78, -0.38).normalize();
const [W, H] = FIELD_SIZE;

/** Unit quad (-0.5..0.5) with vec4 per-instance attributes. */
export function quads(count: number, attrs: Record<string, Float32Array>) {
  const p = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry();
  g.index = p.index;
  for (const k of ['position', 'uv', 'normal']) g.setAttribute(k, p.getAttribute(k));
  for (const k in attrs) g.setAttribute(k, new THREE.InstancedBufferAttribute(attrs[k], 4).setUsage(THREE.DynamicDrawUsage));
  g.instanceCount = count;
  return g;
}

/**
 * All warm and magic light in the game: blobs drawn from above into a small picture that every surface and the mist read.
 * A hundred fires cost the same as one, which real point lights cannot do.
 */
class LightField {
  readonly target = new THREE.RenderTarget(576, 400, { type: THREE.HalfFloatType, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
  private readonly scene = new THREE.Scene();
  private readonly cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly pos: THREE.InstancedBufferAttribute; private readonly col: THREE.InstancedBufferAttribute;
  private readonly geo: THREE.InstancedBufferGeometry;
  private readonly c = new THREE.Color();
  private n = 0;
  static CAP = 700;

  constructor() {
    this.geo = quads(0, { aP: new Float32Array(LightField.CAP * 4), aC: new Float32Array(LightField.CAP * 4) });
    this.pos = this.geo.getAttribute('aP') as any; this.col = this.geo.getAttribute('aC') as any;
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    m.fog = false;
    const p = T.attribute('aP', 'vec4'), xz = p.xy.add(T.positionGeometry.xy.mul(p.z).mul(2));
    m.vertexNode = T.vec4(xz.x.div(W / 2), xz.y.div(-H / 2), 0.5, 1);
    const r = T.uv().sub(0.5).length().mul(2), f = r.oneMinus().clamp(0, 1);
    m.colorNode = T.varying(T.attribute('aC', 'vec4')).rgb.mul(f.mul(f).mul(f.mul(0.6).add(0.4)));
    const q = new THREE.Mesh(this.geo, m);
    q.frustumCulled = false;
    this.scene.add(q);
  }
  begin() { this.n = 0; }
  add(x: number, z: number, r: number, color: number, gain: number) {
    gain *= 3.4;
    if (this.n >= LightField.CAP || gain < 0.01) return;
    this.c.setHex(color);
    this.pos.setXYZW(this.n, x, z, r, 0);
    this.col.setXYZW(this.n++, this.c.r * gain, this.c.g * gain, this.c.b * gain, 1);
  }
  draw(r: THREE.WebGPURenderer) {
    this.geo.instanceCount = this.n;
    this.pos.needsUpdate = this.col.needsUpdate = true;
    const old = r.getRenderTarget();
    r.setRenderTarget(this.target); r.render(this.scene, this.cam); r.setRenderTarget(old);
  }
}

/** Owns the renderer, camera, light, weather and post-processing. Knows nothing about game rules. */
export class Stage {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(30, 1, 1, 400);
  readonly renderer: THREE.WebGPURenderer;
  readonly time = T.uniform(0);
  readonly field = new LightField();
  /** Lasting lights, refreshed by whoever owns them. */
  readonly lamps: { x: number; z: number; r: number; color: number; gain: number; flicker: number; seed: number }[] = [];
  private flashes: { x: number; z: number; r: number; color: number; gain: number; t: number; life: number }[] = [];
  private pipeline!: THREE.RenderPipeline;
  private pass: any;
  /** How white the land is, 0..1. */
  readonly snow = T.uniform(0); private flakes!: THREE.Mesh;
  private readonly uGold = T.uniform(0); private readonly uHurt = T.uniform(0); private readonly uFade = T.uniform(0); private readonly uDim = T.uniform(0);
  private readonly uShock = T.uniform(new THREE.Vector4(0.5, 0.5, 2, 0)); private readonly uAspect = T.uniform(1);
  private shock = { t: 9, life: 1, power: 0, at: new THREE.Vector3() };
  private hurt = 0; gold = 0; dim = 0; private fadeTo = 1;

  constructor(canvas: HTMLCanvasElement) {
    const q = new URLSearchParams(location.search);
    this.renderer = new THREE.WebGPURenderer({ canvas, antialias: false, powerPreference: 'high-performance', forceWebGL: q.has('webgl') } as any);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.25;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
  }

  async init() {
    await this.renderer.init();
    this.scene.background = new THREE.Color(0x070b12);
    this.buildSky();
    this.buildLight();
    this.buildMist();
    this.buildSnow();
    this.buildPost();
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  // ---------------------------------------------------------------- light from the field
  /** What the fires add at a point of the world: brighter near the ground. */
  glowAt(p: any = T.positionWorld) {
    const uv = T.vec2(p.x.div(W).add(0.5), p.z.div(H).add(0.5));
    return T.texture(this.field.target.texture, uv).level(0).rgb.mul(p.y.max(0).mul(-0.24).exp());
  }

  private buildSky() {
    // Seen only from the low title camera: moon, torn clouds, a few stars.
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false });
    m.fog = false;
    const d = T.positionLocal.normalize(), up = d.y.clamp(0, 1);
    const moonDir = new THREE.Vector3(0.05, 0.2, -0.98).normalize(), md = T.vec3(moonDir.x, moonDir.y, moonDir.z), a = d.dot(md);
    const q = d.xz.div(d.y.max(0.04).add(0.16)).mul(1.2).add(T.vec2(this.time.mul(0.008), 0));
    const cl = T.smoothstep(-0.12, 0.6, T.mx_fractal_noise_float(T.vec3(q, this.time.mul(0.006)), 5, 2.1, 0.55));
    const halo = a.max(0).pow(90).mul(0.55).add(a.max(0).pow(9).mul(0.16));
    const crater = T.mx_fractal_noise_float(d.mul(34), 3, 2, 0.5).mul(0.3).add(0.8);
    const disc = T.smoothstep(0.9972, 0.9976, a).mul(crater).mul(2.4);
    const cell = d.mul(70), pick = T.mx_cell_noise_float(cell), star = T.smoothstep(0.16, 0, cell.fract().sub(0.5).length()).mul(T.smoothstep(0.93, 1, pick)).mul(T.smoothstep(0.02, 0.4, up)).mul(1.4);
    const sky = T.mix(T.vec3(0.03, 0.055, 0.085), T.vec3(0.006, 0.012, 0.03), up.pow(0.55));
    const cloud = T.vec3(0.03, 0.045, 0.07).add(T.vec3(0.5, 0.62, 0.75).mul(halo));
    m.colorNode = T.mix(sky.add(T.vec3(0.55, 0.7, 0.85).mul(halo)).add(T.vec3(0.95, 0.96, 0.9).mul(disc)).add(star), cloud, cl.mul(T.smoothstep(0, 0.14, up)).mul(0.88));
    const s = new THREE.Mesh(new THREE.SphereGeometry(180, 48, 24), m);
    s.renderOrder = -10; s.frustumCulled = false;
    this.scene.add(s);

    // Reflections: a cold sky with one bright window where the moon is and warm light along the ground.
    const env = new THREE.Scene(), em = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide });
    const e = T.positionWorldDirection;
    em.colorNode = T.mix(T.vec3(0.05, 0.045, 0.05), T.vec3(0.1, 0.17, 0.3), T.smoothstep(-0.2, 0.7, e.y)).add(T.vec3(5, 6.4, 8.5).mul(T.smoothstep(0.95, 0.985, e.dot(T.vec3(MOON.x, MOON.y, MOON.z))))).add(T.vec3(0.7, 0.33, 0.12).mul(T.smoothstep(0.35, 0, e.y.add(0.08).abs())).mul(T.smoothstep(0, 1, e.z)).mul(0.6));
    env.add(new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16), em));
    this.scene.environment = new THREE.PMREMGenerator(this.renderer as any).fromScene(env, 0.03).texture;
    this.scene.environmentIntensity = 0.62;
  }

  private buildLight() {
    const s = (this.moon = new THREE.DirectionalLight(0xa6c4ff, 2.1));
    s.position.copy(MOON).multiplyScalar(70);
    s.castShadow = true;
    s.shadow.mapSize.set(4096, 4096);
    Object.assign(s.shadow.camera, { left: -33, right: 33, top: 26, bottom: -26, near: 10, far: 130 });
    s.shadow.normalBias = 0.05; s.shadow.bias = -0.0004; s.shadow.radius = 2.4;
    const fill = new THREE.DirectionalLight(0x5f7fc0, 0.35);
    fill.position.set(0.5, 0.5, 0.9);
    this.scene.add(s, s.target, fill, new THREE.HemisphereLight(0x6382bd, 0x2a2430, 0.5));
  }

  private moon!: THREE.DirectionalLight;
  private readonly uMist = T.uniform(new THREE.Vector3(0.075, 0.115, 0.17)); private readonly uThick = T.uniform(0.42);
  /** Air and moonlight of a place: colour of the moon, its strength, colour of the mist and how thick it lies. */
  mood([moon, power, r, g, b, thick, snow = 0]: number[]) { this.showSnow(snow); this.moon.color.setHex(moon); this.moon.intensity = power; this.uMist.value.set(r, g, b); this.uThick.value = thick; }

  /** Falling snow, all of it moved by the graphics card: a box of flakes that wraps around for ever. */
  private buildSnow() {
    const n = 1500, a = new Float32Array(n * 4);
    for (let i = 0; i < a.length; i++) a[i] = Math.random();
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), s = T.attribute('aS', 'vec4'), t = this.time;
    m.fog = false;
    const fall = s.y.sub(t.mul(s.w.mul(0.05).add(0.055))).fract(), drift = t.mul(0.9).add(s.w.mul(40)).sin().mul(0.7);
    const c = T.vec3(s.x.add(t.mul(0.012)).fract().sub(0.5).mul(66).add(drift), fall.mul(17), s.z.add(t.mul(0.006)).fract().sub(0.5).mul(46).add(drift.mul(0.4)));
    m.vertexNode = T.cameraProjectionMatrix.mul(T.cameraViewMatrix.mul(T.vec4(c, 1)).add(T.vec4(T.positionGeometry.xy.mul(s.w.mul(0.1).add(0.07)), 0, 0)));
    m.colorNode = T.vec3(0.62, 0.76, 0.95).mul(T.uv().sub(0.5).length().mul(2).oneMinus().clamp(0, 1).pow(1.5)).mul(T.varying(T.smoothstep(0, 0.05, fall).mul(T.smoothstep(1, 0.85, fall)))).mul(0.55);
    const q = (this.flakes = new THREE.Mesh(quads(n, { aS: a }), m));
    q.frustumCulled = false; q.renderOrder = 8; q.visible = false;
    this.scene.add(q);
  }

  showSnow(v: number) { this.snow.value = v; this.flakes.visible = v > 0; }

  private buildMist() {
    const p = T.positionWorld, t = this.time;
    const n = T.mx_fractal_noise_float(T.vec3(p.x.mul(0.09).add(t.mul(0.035)), p.z.mul(0.13).sub(t.mul(0.012)), t.mul(0.03)), 3, 2.2, 0.55).mul(0.5).add(0.5);
    const low = p.y.max(-0.5).mul(-0.75).exp().clamp(0, 1.3);
    const rim = T.smoothstep(19, 34, p.x.abs()).max(T.smoothstep(-13, -25, p.z)).max(T.smoothstep(14, 24, p.z).mul(0.7));
    const k = low.mul(T.smoothstep(0.3, 0.95, n)).mul(this.uThick).add(low.mul(0.05)).add(rim.mul(n.mul(0.35).add(0.68))).clamp(0, 0.96);
    const col = T.mix(this.uMist, T.vec3(0.02, 0.034, 0.055), rim).add(this.glowAt().mul(0.16));
    this.scene.fogNode = T.fog(col, k);
  }

  private buildPost() {
    const pass = (this.pass = T.pass(this.scene, this.camera, { samples: 4 }));
    const col = pass.getTextureNode('output'), glow = bloom(col, 0.38, 0.7, 0.95), uv = T.screenUV;
    // The bell's wave bends the picture as it rolls outwards.
    const d = uv.sub(this.uShock.xy).mul(T.vec2(this.uAspect, 1)), dl = d.length();
    const wave = T.smoothstep(0.13, 0, dl.sub(this.uShock.z).abs()).mul(this.uShock.w);
    const at = uv.sub(d.div(dl.max(0.001)).mul(wave));
    let o = col.sample(at).rgb.add(glow.rgb).add(T.vec3(1, 0.62, 0.2).mul(wave.mul(9)));
    const v = uv.sub(0.5).mul(T.vec2(1.02, 0.94)).length();
    // Night grade: shadows lean blue, lights stay warm, colour is never washed out.
    const l = o.dot(T.vec3(0.25, 0.6, 0.15));
    o = T.mix(T.vec3(l), o, 1.12).max(0);
    o = o.add(T.vec3(0.0015, 0.004, 0.011).mul(T.smoothstep(0.2, 0, l)));
    o = o.mul(T.mix(T.vec3(1), T.vec3(1.2, 1.03, 0.76), this.uGold));
    o = o.mul(T.smoothstep(1.02, 0.34, v).mul(0.6).add(0.4));
    o = T.mix(o, T.vec3(0.42, 0.015, 0.02), T.smoothstep(0.32, 0.8, v).mul(this.uHurt));
    o = T.mix(o, T.vec3(l).mul(0.42), this.uDim);
    o = o.add(T.rand(uv.add(T.fract(this.time))).sub(0.5).mul(o.add(0.012)).mul(0.06));
    this.pipeline = new THREE.RenderPipeline(this.renderer as any, T.vec4(o.max(0).mul(this.uFade), 1));
  }
  compile(): Promise<void> { return this.pass.compileAsync(this.renderer); }

  // ---------------------------------------------------------------- camera
  /** Zoom 1 shows the whole field at any window shape; more is closer. */
  zoom = 1; readonly pan = new THREE.Vector2();
  title = 1; private view = 1;
  private readonly look = new THREE.Vector3();
  private far() { const half = Math.tan((15 * Math.PI) / 180); return Math.max(24.4 / (half * this.camera.aspect), 13.4 / half * Math.sin(0.93) + 5); }
  private readonly still = new THREE.PerspectiveCamera(30, 1, 0.1, 400);
  /** Where a point of the world stands on the screen when the whole field is in sight. */
  whole(x: number, y: number, z: number) {
    const c = this.still, d = this.far();
    c.aspect = this.camera.aspect; c.position.set(0.4, Math.sin(0.93) * d, 0.9 + Math.cos(0.93) * d); c.lookAt(0.4, 0, 0.9); c.updateProjectionMatrix(); c.updateMatrixWorld();
    this.tmp.set(x, y, z).project(c);
    return { x: (this.tmp.x * 0.5 + 0.5) * innerWidth, y: (0.5 - this.tmp.y * 0.5) * innerHeight };
  }
  private place(dt: number) {
    const cam = this.camera, a = cam.aspect, elev = 0.93;
    const dist = this.far() / this.zoom;
    const mx = 25 * (1 - 1 / this.zoom), mz = 15 * (1 - 1 / this.zoom);
    this.pan.set(Math.max(-mx, Math.min(mx, this.pan.x)), Math.max(-mz, Math.min(mz, this.pan.y)));
    this.view += (this.title - this.view) * (1 - Math.exp(-dt * 2.2));
    const k = this.view < 0.001 ? 0 : this.view > 0.999 ? 1 : this.view * this.view * (3 - 2 * this.view);
    const sway = Math.sin(this.time.value * 0.16) * 0.7;
    // Two shots: the war table, and the fortress against the moon for the title.
    const wide = Math.max(1, 1.5 / a);
    this.look.set((this.pan.x + 0.4) * (1 - k) + (15.5 - 3.2 * Math.min(1, a / 1.6)) * k, 5.0 * k, (this.pan.y + 0.9) * (1 - k) - 2 * k);
    cam.position.set((this.pan.x + 0.4) * (1 - k) + (5 + sway) * k, Math.sin(elev) * dist * (1 - k) + 2.7 * k, (this.pan.y + 0.9 + Math.cos(elev) * dist) * (1 - k) + (15.5 * wide + 4) * k);
    if (this.quake > 0.001) { this.quake *= Math.exp(-dt * 7); cam.position.x += (Math.random() - 0.5) * this.quake; cam.position.y += (Math.random() - 0.5) * this.quake; }
    cam.lookAt(this.look);
    const fov = 30 + 14 * k;
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
  }
  private quake = 0;
  shakeScale = 1;
  shake(v: number) { this.quake = Math.max(this.quake, v * this.shakeScale); }
  cutTo(title: number) { this.title = this.view = title; }

  private readonly ray = new THREE.Raycaster(); private readonly plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); private readonly tmp = new THREE.Vector3();
  /** Point of the ground under the cursor. */
  pick(px: number, py: number, h = 0) {
    this.ray.setFromCamera(new THREE.Vector2((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2), this.camera);
    this.plane.constant = -h;
    return this.ray.ray.intersectPlane(this.plane, this.tmp);
  }
  /** Where a point of the world is on the screen, in pixels. */
  project(x: number, y: number, z: number) { this.tmp.set(x, y, z).project(this.camera); return { x: (this.tmp.x * 0.5 + 0.5) * innerWidth, y: (0.5 - this.tmp.y * 0.5) * innerHeight }; }

  private resize() {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    this.renderer.setSize(innerWidth, innerHeight);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.uAspect.value = this.camera.aspect;
  }

  // ---------------------------------------------------------------- one-off accents
  flash(x: number, z: number, color: number, gain: number, r: number, life = 0.35) { if (this.flashes.length < 260) this.flashes.push({ x, z, color, gain: gain * 0.4, r, t: 0, life }); }
  bleed(v: number) { this.hurt = Math.max(this.hurt, v); }
  shockwave(x: number, y: number, z: number, power: number, life: number) { this.shock = { t: 0, life, power, at: new THREE.Vector3(x, y, z) }; }
  fade(to: number, now = false) { this.fadeTo = to; if (now) this.uFade.value = to; }

  /** `dt` is real time: feedback keeps moving when the battle is paused or sped up. */
  update(dt: number) {
    this.time.value += dt;
    const t = this.time.value, near = (u: any, v: number, s: number) => { u.value += (v - u.value) * (1 - Math.exp(-dt * s)); };
    this.hurt *= Math.exp(-dt * 2.6);
    this.uHurt.value = this.hurt;
    near(this.uGold, this.gold, 5); near(this.uDim, this.dim, 6); near(this.uFade, this.fadeTo, 4);
    this.place(dt);
    this.camera.updateMatrixWorld();
    const s = this.shock;
    s.t += dt;
    const k = Math.min(1, s.t / s.life);
    this.tmp.copy(s.at).project(this.camera);
    this.uShock.value.set(this.tmp.x * 0.5 + 0.5, 0.5 - this.tmp.y * 0.5, k * 1.5, s.power * 0.02 * (1 - k) ** 1.5);
    this.field.begin();
    for (const l of this.lamps) this.field.add(l.x, l.z, l.r, l.color, l.gain * (1 - l.flicker + l.flicker * (0.5 + 0.25 * Math.sin(t * 11 + l.seed) + 0.25 * Math.sin(t * 17.3 + l.seed * 2.7))));
    for (const f of this.flashes) { f.t += dt; this.field.add(f.x, f.z, f.r, f.color, f.gain * Math.max(0, 1 - f.t / f.life) ** 2); }
    this.flashes = this.flashes.filter(f => f.t < f.life);
  }
  render() { this.field.draw(this.renderer); this.pipeline.render(); }
}
