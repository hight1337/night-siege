import * as THREE from 'three/webgpu';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { type Gait, GAITS, pose, stride, type Walker } from './motion';
import { type Stage, T } from './stage';

export interface Model { geometry: THREE.BufferGeometry; source: THREE.MeshStandardMaterial }
export const CHARS = ['bones', 'hound', 'knight', 'ghost', 'brute', 'necro', 'king', 'archer', 'drowned', 'warden', 'diver', 'singer', 'golem', 'morena'] as const;
/** Everything that is seen only on the frozen lake. It is fetched together with the first field of the lake. */
export const LAKE_NAMES = ['drowned', 'warden', 'diver', 'singer', 'golem', 'morena', 'spruce_a', 'spruce_b', 'hut', 'boat', 'floe', 'reed', 'hole', 'rack', 'shell'] as const;
/** What stands behind the title: the only models the player waits for. */
const HOME_NAMES = ['fort', 'bell', 'spot', 'crypt', 'gate', 'tree_a', 'tree_b', 'grave_a', 'grave_b', 'grave_c', 'rock_a', 'rock_b', 'fence', 'lamp', 'ruin', 'bush', 'tuft', 'skulls', 'arrow', 'pot', 'dart', 'meteor', 'brand'] as const;
export const MODEL_NAMES = [...CHARS, 'spot', 'tier2', 'tier3', 't_arrow', 't_fire', 't_ice', 't_bolt',
  'm_ballista', 'm_dragon', 'm_winter', 'm_thunder', 'm_pitch', 'm_shard', 'm_spark', 'm_steam', 'm_comet', 'm_aurora', 'h_ballista', 'h_dragon', 'f_ice', 'f_bolt', 'f_winter', 'f_thunder', 'f_comet', 'f_aurora',
  'fort', 'bell', 'crypt', 'gate', 'tree_a', 'tree_b', 'grave_a', 'grave_b', 'grave_c', 'rock_a', 'rock_b', 'fence', 'lamp', 'ruin', 'bush', 'tuft', 'skulls', 'arrow', 'pot', 'dart', 'meteor', 'brand', 'bulwark',
  'spruce_a', 'spruce_b', 'hut', 'boat', 'floe', 'reed', 'hole', 'rack', 'shell'] as const;
export type ModelName = (typeof MODEL_NAMES)[number];

/** A file did not arrive, as opposed to a browser that cannot run the game. */
export class LoadError extends Error {}
/** One hiccup on a slow connection should not cost the whole start. */
const retry = <V>(load: () => Promise<V>) => load().catch(() => new Promise(r => setTimeout(r, 800)).then(load)).catch(e => { throw new LoadError(String(e?.message ?? e)); });

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
/** Released models store positions, normals and picture coordinates as short whole numbers; the game works with plain ones. */
function plain(g: THREE.BufferGeometry) {
  for (const k in g.attributes) {
    const a = g.attributes[k];
    if (a.array instanceof Float32Array && !(a as any).isInterleavedBufferAttribute) continue;
    const n = a.itemSize, out = new Float32Array(a.count * n);
    for (let i = 0; i < a.count; i++) for (let c = 0; c < n; c++) out[i * n + c] = a.getComponent(i, c);
    g.setAttribute(k, new THREE.BufferAttribute(out, n));
  }
  return g;
}
async function load(name: string) {
  const gltf = await retry(() => loader.loadAsync(`./models/${name}.glb`));
  let out!: Model;
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o: any) => { if (o.isMesh) out = { geometry: plain(o.geometry).applyMatrix4(o.matrixWorld), source: o.material }; });
  return out;
}
export type Models = Record<ModelName, Model>;
async function loadAll(names: readonly ModelName[], onStep?: () => void) {
  const out = {} as Models;
  await Promise.all(names.map(async name => { out[name] = await load(name); onStep?.(); }));
  return out;
}
export const loadHome = (onStep: () => void) => loadAll(HOME_NAMES, onStep);
/** Towers and creatures that every battle needs. They arrive while the player looks at the menu and the map. */
const ARMY_NAMES = MODEL_NAMES.filter(n => ![...LAKE_NAMES, ...HOME_NAMES].includes(n as any));
export const loadArmy = (onStep: (part: number) => void) => { let n = 0; return loadAll(ARMY_NAMES, () => onStep(++n / ARMY_NAMES.length)); };
let lake: Promise<Models> | null = null;
const loadLake = () => (lake ??= loadAll(LAKE_NAMES).catch(e => { lake = null; throw e; }));
/** Where every tree and grave of a field stands: x, y, z, turn, size. */
export type Scenery = Record<string, number[][]>;
export interface Land { id: number; ground: Model; scenery: Scenery; /** Models this land brings along. */ more: Models | null }
export async function loadLand(id: number): Promise<Land> {
  const [ground, scenery, more] = await Promise.all([load(`ground_${id}`), retry(async () => { const r = await fetch(`./maps/${id}.json`); if (!r.ok) throw new Error(`map ${id}: ${r.status}`); return (await r.json()) as Scenery; }), id > 8 ? loadLake() : null]);
  return { id, ground, scenery, more };
}

export interface Look { glow?: number | any; rim?: number; rimGain?: number; env?: number; tint?: any; extra?: (base: any) => any; night?: number; /** Snow settles on whatever faces up when the land is white: how thick, from 0 to 1. */ snow?: number; /** Must stay darker than snow: on white land its own light, shine and fire light are held back. */ stark?: boolean; /** Own light, so a figure stands out from the night. */ lift?: number }

/** Blender's baked maps under moonlight, plus everything the light field says about this point. */
export function surface(stage: Stage, model: Model, o: Look = {}) {
  const s = model.source, m = new THREE.MeshStandardNodeMaterial();
  for (const t of [s.map, s.normalMap, s.roughnessMap, s.emissiveMap]) if (t) t.anisotropy = 8;
  m.normalMap = s.normalMap; m.normalScale.copy(s.normalScale);
  m.roughnessMap = m.metalnessMap = m.aoMap = s.roughnessMap;
  m.roughness = m.metalness = 1;
  m.envMapIntensity = o.env ?? 1;
  let base = T.texture(s.map!).rgb;
  if (o.tint) base = o.tint(base);
  const white = stage.snow.min(1), hold = o.stark ? white.mul(0.62).oneMinus() : T.float(1);
  if (o.stark) base = T.mix(base, base.pow(1.15).mul(0.74), white);
  if (o.snow) {
    const w = T.positionWorld, drift = T.mx_noise_float(w.mul(2.3)).mul(0.28), lie = T.smoothstep(0.42, 0.78, T.normalWorldGeometry.y.add(drift)).mul(stage.snow);
    base = T.mix(base, T.vec3(0.62, 0.72, 0.84), lie.mul(o.snow));
  }
  m.colorNode = T.vec4(base, 1);
  // Fire light has no direction in the field, so upward and camera-facing sides simply get more of it.
  const n = T.normalWorld, soft = n.y.mul(0.3).add(n.z.mul(0.25)).add(0.62).clamp(0.2, 1.1);
  const ao = T.texture(s.roughnessMap!).r;
  const lit = stage.glowAt();
  let e = base.mul(o.stark ? lit.div(lit.mul(white).mul(1.4).add(1)) : lit).mul(soft).mul(ao).mul(o.night ?? 1);
  if (s.emissiveMap) e = e.add(T.texture(s.emissiveMap).rgb.mul(o.glow ?? 2.4));
  if (o.lift) e = e.add(base.pow(0.8).mul(T.vec3(0.92, 1, 1.08)).mul(o.lift).mul(hold).mul(ao));
  if (o.rim) e = e.add(T.color(o.rim).mul(T.normalViewGeometry.z.clamp(0, 1).oneMinus().pow(2.4)).mul(o.rimGain ?? 0.5).mul(hold));
  if (o.extra) e = o.extra(e);
  m.emissiveNode = e;
  return m;
}

/** Static copies of one model. `sway` bends them in the wind by their height. */
export function scatter(stage: Stage, model: Model, list: number[][], o: Look & { sway?: number; shadow?: boolean } = {}) {
  const mat = surface(stage, model, o), mesh = new THREE.InstancedMesh(model.geometry, mat, list.length), d = new THREE.Object3D();
  list.forEach(([x, y, z, yaw, s], i) => { d.position.set(x, y, z); d.rotation.y = yaw; d.scale.setScalar(s); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix); });
  if (o.sway) {
    const p = T.positionLocal, h = T.positionGeometry.y, w = T.sin(stage.time.mul(1.3).add(p.x.mul(0.6)).add(p.z.mul(0.4))).mul(0.6).add(T.sin(stage.time.mul(3.1).add(p.x.mul(1.9))).mul(0.25)).add(0.4);
    mat.positionNode = p.add(T.vec3(w.mul(h).mul(o.sway), 0, w.mul(h).mul(o.sway * 0.3)));
  }
  mesh.castShadow = o.shadow ?? true; mesh.receiveShadow = true; mesh.frustumCulled = false;
  return mesh;
}

/** One creature as the picture needs it. */
export interface Pose { x: number; y: number; z: number; yaw: number; step: number; amp: number; act: number; hit: number; frost: number; burn: number; dead: number; clock: number; seed: number; draw?: number; scale?: number }

/** Every living copy of one creature in a single draw call. The vertex shader moves them by joints tagged in Blender. */
export class Crowd {
  readonly mesh: THREE.Mesh; readonly head: number; readonly big: number; readonly perMetre: number;
  private readonly geo = new THREE.InstancedBufferGeometry();
  private readonly buf: THREE.InstancedInterleavedBuffer;
  private n = 0;

  constructor(stage: Stage, model: Model, readonly name: Walker, readonly cap: number, o: Look = {}) {
    const src = model.geometry, g: Gait = GAITS[name], limb = src.attributes._limb;
    this.geo.index = src.index;
    for (const k in src.attributes) this.geo.setAttribute(k, src.attributes[k]);
    let hip = 0.5;
    for (let i = 0; i < limb.count; i++) if (Math.round(limb.getX(i)) === 1) { hip = limb.getZ(i); break; }
    src.computeBoundingBox();
    this.big = g.big; this.head = src.boundingBox!.max.y * g.big; this.perMetre = stride(g, hip);
    this.buf = new THREE.InstancedInterleavedBuffer(new Float32Array(cap * 16), 16).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedInterleavedBuffer;
    ['aA', 'aB', 'aC', 'aD'].forEach((k, i) => this.geo.setAttribute(k, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4)));
    const A = T.attribute('aA', 'vec4'), B = T.attribute('aB', 'vec4'), C = T.attribute('aC', 'vec4'), D = T.attribute('aD', 'vec4');
    const fx = T.varying(C), local = T.varying(T.positionGeometry), dead = fx.w;
    const nz = T.mx_noise_float(local.mul(9)).mul(0.5).add(0.5);
    const cut = T.smoothstep(g.gone, 1, dead);
    // Burning: tongues climb the body and leave it readable in between.
    const lick = T.smoothstep(0.52, 0.86, T.mx_noise_float(local.mul(T.vec3(7, 4, 7)).sub(T.vec3(0, stage.time.mul(3.4), 0))).mul(0.5).add(0.5));
    const m = surface(stage, model, {
      ...o, stark: true,
      tint: (b: any) => T.mix(T.mix(b, T.vec3(0.42, 0.72, 1).mul(b.dot(T.vec3(0.33)).mul(0.9).add(0.22)), fx.y), b.mul(0.35), dead.mul(0.7)),
      extra: (e: any) => e.mul(dead.mul(2).oneMinus().clamp(0, 1)).add(T.vec3(1, 0.9, 0.75).mul(fx.x.mul(0.3))).add(T.mix(T.vec3(0.9, 0.13, 0.02), T.vec3(1.5, 0.75, 0.16), lick).mul(lick.mul(0.85).add(0.07)).mul(fx.z).mul(stage.snow.min(1).mul(0.35).oneMinus()))
        .add(T.mix(T.vec3(0.35, 1, 0.2), T.vec3(0.2, 0.8, 1.15), stage.snow.min(1)).mul(T.smoothstep(0.1, 0, nz.sub(cut))).mul(T.smoothstep(g.gone - 0.04, g.gone + 0.08, dead)).mul(2.2)),
    });
    m.opacityNode = T.select(nz.greaterThan(cut.mul(1.05)), 1, 0);
    m.alphaTest = 0.5;
    m.positionNode = T.Fn(() => pose(name, this.perMetre, A, B, C, D))();
    this.mesh = new THREE.Mesh(this.geo, m);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
  begin() { this.n = 0; }
  put(o: Pose) {
    if (this.n >= this.cap) return;
    const a = this.buf.array as Float32Array, i = this.n++ * 16;
    a[i] = o.x; a[i + 1] = o.y; a[i + 2] = o.z; a[i + 3] = o.yaw;
    a[i + 4] = (o.scale ?? 1) * this.big; a[i + 5] = o.step; a[i + 6] = o.amp; a[i + 7] = o.act;
    a[i + 8] = o.hit; a[i + 9] = o.frost; a[i + 10] = o.burn; a[i + 11] = o.dead;
    a[i + 12] = o.clock; a[i + 13] = o.seed; a[i + 14] = o.draw ?? 0;
  }
  end() {
    if (!(this.mesh.visible = this.n > 0)) return;
    this.geo.instanceCount = this.n;
    this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, this.n * 16); this.buf.needsUpdate = true;
  }
}

/** Many moving copies of a rigid thing: arrows, pots. Nose towards +Z. */
export class Swarm {
  readonly mesh: THREE.InstancedMesh; private n = 0; private readonly d = new THREE.Object3D();
  constructor(stage: Stage, model: Model, readonly cap: number, o: Look = {}) {
    this.mesh = new THREE.InstancedMesh(model.geometry, surface(stage, model, o), cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.castShadow = true;
  }
  begin() { this.n = 0; }
  put(x: number, y: number, z: number, dx: number, dy: number, dz: number, s: number, spin = 0) {
    if (this.n >= this.cap) return;
    const d = this.d;
    d.position.set(x, y, z); d.scale.setScalar(s);
    if (dx || dy || dz) d.lookAt(x + dx, y + dy, z + dz);
    if (spin) d.rotateX(spin);
    d.updateMatrix(); this.mesh.setMatrixAt(this.n++, d.matrix);
  }
  end() { if ((this.mesh.visible = this.n > 0)) { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; } }
}
