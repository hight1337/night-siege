import * as THREE from 'three/webgpu';
import { ENEMIES, type EnemyId, type SpellId, type TowerId, TOWERS } from '../game/data';
import { type Field, FIELDS } from '../game/path';
import type { Enemy, Ev, Sim, Tower, Wall } from '../game/sim';
import { P, Particles, Ribbons } from './fx';
import { Route } from './route';
import { ThinIce } from './ice';
import KITS from './kits.json';
import { GAITS } from './motion';
import { Crowd, type Land, type Model, type ModelName, type Models, scatter, surface, Swarm } from './models';
import { quads, type Stage, T } from './stage';

type Kit = { body: ModelName; head?: [ModelName, number]; float?: [ModelName, number]; archers?: [number, number] };
const kit = (id: TowerId) => (KITS as any)[id] as Kit;
/** Where a tower's shots and sparks leave it. */
const MUZZLE: Record<TowerId, number> = { arrow: 3, fire: 2.4, ice: 2.3, bolt: 2.95, ballista: 2.3, dragon: 2.5, winter: 2.4, thunder: 3, pitch: 3, shard: 3, spark: 3, steam: 2.7, comet: 2.8, aurora: 2.6 };
const LIGHT: Partial<Record<TowerId, [number, number]>> = { fire: [3.6, 0.75], dragon: [3.6, 0.8], pitch: [3, 0.5], steam: [3, 0.5], comet: [3, 0.5], ice: [3, 0.45], winter: [4, 0.6], shard: [2.6, 0.4], bolt: [2.8, 0.45], thunder: [3.2, 0.5], spark: [2.6, 0.4], aurora: [3.4, 0.55], arrow: [2.2, 0.3], ballista: [2.2, 0.3] };
const RUNE = 0x8fb7c9, SPOTS = 14;
const body = (id: string) => (id === 'maw' ? 'brute' : id === 'jotun' ? 'golem' : id) as Exclude<EnemyId, 'maw' | 'jotun'>;
/** Two bosses wear the bodies of their lesser kin, only far larger. */
const scaleOf = (id: EnemyId) => (id === 'maw' ? 1.55 : id === 'jotun' ? 1.5 : 1);
/** What bursts out of the fallen; everyone else is dry bone. */
const CHIPS: Partial<Record<EnemyId, number>> = { knight: 0x59606e, drowned: 0x4f7f78, warden: 0xbfe6ff, diver: 0x4aa89a, singer: 0xd8f0f0, golem: 0x9fd0ec, jotun: 0x9fd0ec, morena: 0xd8f4ff };
const HEAVY = new Set<EnemyId>(['brute', 'golem', 'maw', 'king', 'jotun']);
/** Scenery that was modelled under snow already. */
const NORTH = /^(spruce|hut|boat|floe|reed|hole|rack)/;
/** Air of each field: moon colour and strength, mist colour, mist thickness. */
const MOODS: number[][] = [
  [0xb4c8f4, 2.3, 0.085, 0.12, 0.165, 0.3], [0xa0c8ff, 2.2, 0.065, 0.12, 0.18, 0.42], [0xc0c4ee, 2.2, 0.095, 0.11, 0.16, 0.38], [0x9cd0e8, 2.0, 0.085, 0.14, 0.16, 0.66],
  [0xd8b8b4, 2.1, 0.13, 0.095, 0.115, 0.44], [0xa4d4c8, 2.0, 0.06, 0.125, 0.115, 0.5], [0xb8b4f0, 2.1, 0.1, 0.095, 0.165, 0.44], [0xa6c4ff, 2.1, 0.075, 0.115, 0.17, 0.42],
  // The lake: snow throws the moon back, so it is weaker here; the last number is how white everything is.
  [0xaec8ff, 1.15, 0.1, 0.15, 0.22, 0.3, 0.9], [0xc4ccf4, 1.1, 0.12, 0.15, 0.21, 0.32, 1], [0x9cc8f4, 1.1, 0.08, 0.15, 0.2, 0.42, 0.9], [0xb4d4f0, 1.1, 0.11, 0.16, 0.2, 0.46, 1],
  [0xa8b8f4, 1.05, 0.1, 0.12, 0.21, 0.42, 0.9], [0x98d0ec, 1.1, 0.07, 0.15, 0.19, 0.36, 0.85], [0xa0c4ff, 1.05, 0.08, 0.13, 0.22, 0.46, 1],
];

interface TV { tw: Tower; id: TowerId; level: number; group: THREE.Group; base: THREE.Mesh | null; body: THREE.Mesh; head: THREE.Mesh | null; float: THREE.Mesh | null; born: number; kick: number; yaw: number; hot: number; chained: number; seen: boolean; /** Winding up for the next shot, 0..1. */ charge: number; /** Seconds since it last had work. */ idle: number; pop: number; spin: number; jaw: number }
interface Corpse { id: EnemyId; x: number; z: number; yaw: number; step: number; clock: number; seed: number; amp: number; t: number; /** Lands a last blow on the gate first. */ strike: boolean; frost: number; burn: number }
/** What the picture remembers about a creature between frames. */
interface Seen { act: number; blow: number; blowFor: number; amp: number; clock: number; yaw: number; foot: number; /** Health when last seen, and how long the bar stays up after a wound. */ hp: number; bar: number }
export interface Pointer { /** Spot under the cursor. */ hover: number; /** Spot whose menu is open. */ open: number; /** Range to draw: centre and radius. */ range: { x: number; z: number; r: number; next?: number; color: number } | null; ghost: { id: TowerId; spot: number } | null; /** Spots a merge can go to. */ mates: number[]; empty: boolean; /** A spell in hand over this point. */ spell: { id: SpellId; x: number; z: number; yaw: number } | null }

/** Turns the state of the battle into a picture. Reads the simulation, never changes it. */
export class View {
  readonly fx: Particles; readonly rib: Ribbons;
  private readonly root = new THREE.Group(); private readonly route: Route;
  private readonly crowds = {} as Record<EnemyId | 'archer', Crowd>;
  private readonly seen = new WeakMap<Enemy, Seen>();
  private head(id: EnemyId) { return this.crowds[id].head * scaleOf(id); }
  field: Field = FIELDS[FIELDS.length - 1]; private land: Land | null = null; private readonly place = new THREE.Group(); private readonly runeGeo: THREE.InstancedBufferGeometry;
  private readonly swarms: Record<'arrow' | 'pot' | 'dart' | 'meteor' | 'brand', Swarm> & { shell?: Swarm };
  private readonly ice: ThinIce;
  /** Colour of the light the dead come out of, and of the dust under their feet. */
  private aura = 0x6cff6a; private dirt = 0x6a5c4a;
  private readonly mats = new Map<ModelName, THREE.Material>();
  private towers = new Map<number, TV>();
  private corpses: Corpse[] = [];
  private souls: { x: number; z: number; y: number; t: number; color: number; px: number; py: number; pz: number; side: number }[] = [];
  private walls = new Map<number, { w: Wall; m: THREE.Mesh; t: number; hurt: number }>(); private stones: { x: number; z: number; t: number; life: number; dx: number; dz: number; big: number }[] = [];
  private shade: THREE.Mesh | null = null;
  private bell!: THREE.Mesh; private swing = 0; private swingV = 0; readonly bellAt = new THREE.Vector3();
  private readonly bars: { geo: THREE.InstancedBufferGeometry; a: THREE.InstancedBufferAttribute; b: THREE.InstancedBufferAttribute };
  private readonly runes: THREE.InstancedBufferAttribute;
  private readonly uRange = T.uniform(new THREE.Vector4(0, 0, 0, 0)); private readonly uNext = T.uniform(0); private readonly uRangeCol = T.uniform(new THREE.Color());
  private readonly uWave = T.uniform(new THREE.Vector4(0, 0, 0, 0)); private readonly uFrost = T.uniform(0);
  private ghost: { id: TowerId; g: THREE.Group } | null = null;
  private frost = 0; private wave = { t: 9 }; private clock = 0; private rangeA = 0; private dust = 0;
  readonly at: Pointer = { hover: -1, open: -1, range: null, ghost: null, mates: [], empty: true, spell: null };

  constructor(private stage: Stage, private models: Record<ModelName, Model>) {
    this.fx = new Particles(stage.time); this.rib = new Ribbons(stage.time);
    this.ice = new ThinIce(stage);
    this.root.add(this.place, this.ice.group);
    stage.scene.add(this.root, this.rib.mesh, this.fx.mesh);
    this.bell = new THREE.Mesh(models.bell.geometry, surface(stage, models.bell, { env: 1.6, extra: (e: any) => e.add(T.vec3(1, 0.5, 0.12).mul(this.uWave.w).mul(0.7)) }));
    this.bell.rotation.order = 'YXZ'; this.bell.castShadow = true; this.root.add(this.bell);
    this.swarms = { arrow: new Swarm(stage, models.arrow, 260), pot: new Swarm(stage, models.pot, 40, { glow: 4 }), dart: new Swarm(stage, models.dart, 60), meteor: new Swarm(stage, models.meteor, 24, { glow: 5 }), brand: new Swarm(stage, models.brand, 24, { glow: 5 }) };
    for (const s of Object.values(this.swarms)) this.root.add(s.mesh);
    this.people();

    // Health bars: thin, only on the wounded, always on top.
    const n = 300, mk = () => new Float32Array(n * 4), geo = quads(n, { aA: mk(), aB: mk() });
    this.bars = { geo, a: geo.getAttribute('aA') as any, b: geo.getAttribute('aB') as any };
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: false });
    m.fog = false;
    const A = T.attribute('aA', 'vec4'), B = T.attribute('aB', 'vec4'), q = T.positionGeometry;
    const c = T.cameraProjectionMatrix.mul(T.cameraViewMatrix.mul(T.vec4(A.xyz, 1)).add(T.vec4(q.x.mul(A.w), q.y.mul(B.y), 0, 0)));
    m.vertexNode = c;
    const uv = T.uv(), hp = T.varying(B.x), ghostHp = T.varying(B.z), aspect = T.varying(A.w.div(B.y)), ex = uv.x.min(uv.x.oneMinus()).mul(aspect), ey = uv.y.min(uv.y.oneMinus()), rim = ex.min(ey);
    const fill = uv.x.lessThan(hp).select(T.mix(T.vec3(0.75, 0.1, 0.06), T.vec3(0.95, 0.75, 0.42), hp).mul(uv.y.mul(0.5).add(0.7)), uv.x.lessThan(ghostHp).select(T.vec3(0.9, 0.85, 0.8), T.vec3(0.05, 0.045, 0.05)));
    // A shell of ice lies over the health as a second, blue bar.
    const sh = T.varying(B.w), iced = uv.y.greaterThan(0.5).and(uv.x.lessThan(sh)), seamed = uv.y.sub(0.5).abs().lessThan(0.05).and(sh.greaterThan(0.001));
    m.colorNode = T.vec4(rim.lessThan(0.17).or(seamed).select(T.vec3(0.012, 0.012, 0.018), iced.select(T.vec3(0.35, 0.78, 1).mul(uv.y.mul(0.5).add(0.6)), fill)), 0.94);
    const bars = new THREE.Mesh(geo, m);
    bars.frustumCulled = false; bars.renderOrder = 9;
    this.root.add(bars);

    // Building spots: a carved ring on the ground that answers the cursor.
    const rg = (this.runeGeo = quads(SPOTS, { aA: new Float32Array(SPOTS * 4), aB: new Float32Array(SPOTS * 4) }));
    this.runes = rg.getAttribute('aB') as any;
    const rm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    rm.fog = false;
    rm.positionNode = T.vec3(A.x.add(q.x.mul(A.w).mul(2)), A.y, A.z.add(q.y.mul(A.w).mul(2)));
    const d = uv.sub(0.5).mul(2), r = d.length(), an = T.atan(d.y, d.x), rc = T.varying(B), spin = an.add(stage.time.mul(0.25));
    const teeth = T.smoothstep(0.1, 0.3, spin.mul(6).sin().add(0.55));
    const ringA = T.smoothstep(0.045, 0, r.sub(0.86).abs()).mul(teeth), ringB = T.smoothstep(0.02, 0, r.sub(0.73).abs()).mul(0.6);
    const plus = T.smoothstep(0.03, 0.01, d.x.abs().min(d.y.abs())).mul(T.smoothstep(0.3, 0.26, r)).mul(rc.w.greaterThan(1).select(1, 0));
    rm.colorNode = rc.rgb.mul(ringA.add(ringB).add(plus).add(T.smoothstep(1, 0.2, r).mul(0.12)));
    const runes = new THREE.Mesh(rg, rm);
    runes.frustumCulled = false; runes.renderOrder = 2;
    this.route = new Route(stage.time); this.root.add(runes, this.route.group);
  }

  /** Raises the crowds whose models have arrived; the lake brings its own later. */
  private people() {
    const { stage, models } = this;
    const look: Record<EnemyId | 'archer', any> = {
      bones: { rim: 0xc4dcf4, rimGain: 0.45, lift: 0.24 }, hound: { rim: 0xc4dcf4, rimGain: 0.45, lift: 0.24 }, knight: { rim: 0xa8c4ff, rimGain: 0.6, lift: 0.36 }, ghost: { rim: 0x7dfff0, rimGain: 1, glow: 1.6 },
      brute: { rim: 0xc4dcf4, rimGain: 0.45, lift: 0.26 }, maw: { rim: 0xff9a80, rimGain: 0.5, lift: 0.22, tint: (b: any) => b.mul(T.vec3(1.25, 0.72, 0.66)) }, necro: { rim: 0xb9a0ff, rimGain: 0.75, lift: 0.4 }, king: { rim: 0xb8e8c0, rimGain: 0.42, night: 0.4, lift: 0.2 }, archer: { rim: 0x9fc4e8, rimGain: 0.35, lift: 0.2 },
      drowned: { rim: 0x9fe8d8, rimGain: 0.4, lift: 0.16 }, warden: { rim: 0xa8dcff, rimGain: 0.5, lift: 0.16, glow: 2 }, diver: { rim: 0x7dffe8, rimGain: 0.45, lift: 0.2 }, singer: { rim: 0xb8fff0, rimGain: 0.8, lift: 0.18, glow: 2 },
      golem: { rim: 0xa8dcff, rimGain: 0.4, lift: 0.1, glow: 2 }, jotun: { rim: 0xb0a8ff, rimGain: 0.6, lift: 0.1, glow: 3, tint: (b: any) => b.mul(T.vec3(0.66, 0.66, 1.05)) }, morena: { rim: 0xa8ecff, rimGain: 0.5, lift: 0.14, glow: 2.4 },
    };
    for (const id in look) {
      if (this.crowds[id as EnemyId] || !models[body(id)]) continue;
      const cap = id === 'bones' ? 260 : id === 'drowned' ? 200 : id === 'archer' ? 48 : ENEMIES[id as EnemyId].boss ? 3 : 90;
      const c = (this.crowds[id as EnemyId] = new Crowd(stage, models[body(id)], body(id), cap, look[id as EnemyId]));
      this.root.add(c.mesh); this.show(c);
    }
    if (models.shell && !this.swarms.shell) {
      // The crust is ice: whoever is inside shows through.
      const s = (this.swarms.shell = new Swarm(stage, models.shell, 160, { rim: 0xbfeaff, rimGain: 0.7, lift: 0.08, env: 1.4, stark: true })), crust = s.mesh.material as THREE.MeshStandardNodeMaterial;
      crust.transparent = true; crust.opacityNode = T.normalViewGeometry.z.clamp(0, 1).oneMinus().mul(0.6).add(0.24); s.mesh.castShadow = false;
      this.root.add(s.mesh); s.begin(); s.put(0, -8, 0, 0, 0, 1, 1); s.end();
    }
  }
  /** One copy under the ground, so that the picture card is ready before the first one walks in. */
  private show(c: Crowd) { c.begin(); c.put({ x: 0, y: -30, z: 0, yaw: 0, step: 0, amp: 0, act: 0, hit: 0, frost: 0, burn: 0, dead: 0, clock: 0, seed: 0 }); c.end(); }

  // ---------------------------------------------------------------- the land
  get landId() { return this.land?.id ?? 0; }
  /** Lays another battlefield under the towers and frees the old one. */
  setLand(land: Land) {
    const S = this.stage, M = this.models, f = (this.field = FIELDS[land.id - 1]), old = this.land;
    for (const m of [...this.place.children] as THREE.Mesh[]) { this.place.remove(m); (m.material as THREE.Material).dispose(); (m as any).dispose?.(); }
    if (old) { old.ground.geometry.dispose(); const o = old.ground.source; for (const t of [o.map, o.normalMap, o.roughnessMap, o.emissiveMap]) t?.dispose(); }
    this.land = land;
    if (land.more && !M.shell) { Object.assign(M, land.more); this.people(); }
    S.mood(MOODS[land.id - 1]); this.ice.lay(f); this.route.lay(f);
    const north = !!land.scenery.hole; this.aura = north ? 0x62e4ff : 0x6cff6a; this.dirt = north ? 0xa8bccf : 0x6a5c4a;
    const add = (m: THREE.Object3D) => { this.place.add(m); return m as THREE.Mesh; }, p = T.positionWorld;
    const g = surface(S, land.ground, {
      tint: (b: any) => {
        const snow = T.mx_fractal_noise_float(p.xz.mul(0.8), 3, 2.1, 0.55).mul(0.5).add(0.5);
        return T.mix(b, b.max(T.vec3(0.2, 0.3, 0.42)), T.smoothstep(this.uFrost.oneMinus(), this.uFrost.oneMinus().add(0.35), snow.add(0.12)).mul(this.uFrost.min(1)).mul(0.7));
      },
      extra: (e: any) => {
        // Reach of the tower and the wave of the bell are drawn into the ground itself, so they follow every hill.
        const d = p.xz.sub(this.uRange.xy).length(), R = this.uRange.z, line = T.smoothstep(0.09, 0.02, d.sub(R).abs()).mul(0.9), inside = T.smoothstep(R, 0, d).oneMinus().pow(3).mul(d.lessThan(R).select(1, 0)).mul(0.07).add(d.lessThan(R).select(0.02, 0));
        const next = T.smoothstep(0.07, 0.02, d.sub(this.uNext).abs()).mul(T.atan(p.z.sub(this.uRange.y), p.x.sub(this.uRange.x)).mul(24).sin().greaterThan(0).select(0.7, 0));
        const w = p.xz.sub(this.uWave.xy).length().sub(this.uWave.z), wave = T.smoothstep(0.6, -4, w).oneMinus().mul(T.smoothstep(0.6, -0.6, w)).pow(2).mul(this.uWave.w);
        return e.add(this.uRangeCol.mul(line.add(inside).add(next)).mul(this.uRange.w)).add(T.vec3(1, 0.55, 0.14).mul(wave).mul(0.45));
      },
    });
    const ground = add(new THREE.Mesh(land.ground.geometry, g));
    ground.receiveShadow = true; ground.castShadow = true; ground.frustumCulled = false;
    for (const name in land.scenery) add(scatter(S, M[name as ModelName], land.scenery[name], { glow: 3.2, sway: name === 'tuft' ? 0.16 : name === 'bush' ? 0.06 : name === 'reed' ? 0.12 : name.startsWith('tree') || name.startsWith('spruce') ? 0.012 : 0, shadow: name !== 'tuft' && name !== 'reed', snow: NORTH.test(name) ? 0 : 0.9 }));
    add(scatter(S, M.spot, f.spots.map(([x, z]) => [x, 0, z, x * 7 + z, 1]), { shadow: false, snow: 0.6 }));
    const [fx, fz] = f.fort.at, yaw = f.fort.yaw;
    add(scatter(S, M.fort, [[fx, 0, fz, yaw, 1]], { glow: 3, snow: 0.7 }));
    this.bellAt.set(fx + Math.sin(yaw) * -0.6, 8.3, fz + Math.cos(yaw) * -0.6);
    this.bell.position.copy(this.bellAt); this.bell.rotation.y = yaw;

    const A = this.runeGeo.getAttribute('aA') as THREE.InstancedBufferAttribute;
    f.spots.forEach(([x, z], i) => A.setXYZW(i, x, 0.24, z, 1.55));
    A.needsUpdate = true; this.runeGeo.instanceCount = f.spots.length;

    const L = S.lamps; L.length = 0;
    const lamp = (x: number, z: number, r: number, color: number, gain: number, flicker = 0.25) => L.push({ x, z, r, color, gain, flicker, seed: L.length * 2.3 });
    for (const [x, , z, a, s] of land.scenery.lamp) lamp(x + Math.cos(a) * 0.45 * s, z - Math.sin(a) * 0.45 * s, 5, 0xffa04a, 1.1);
    const by = (u: number, v: number, r: number, gain: number) => lamp(fx + u * Math.cos(yaw) + v * Math.sin(yaw), fz - u * Math.sin(yaw) + v * Math.cos(yaw), r, 0xffa652, gain, 0.15);
    by(0, 7.4, 6.5, 1.5); by(-5.5, 6, 4, 0.5); by(5.5, 6, 4, 0.5); by(-2, 1, 6, 0.4);
    // The dead come out of green light: from a crypt at the side or a gate at the back.
    this.graves = f.paths.map(([[x, z]]) => Math.abs(x) > 24 ? [x - Math.sign(x) * 2.2, z] : [x, z + 2.4]);
    for (const [x, z] of this.graves) lamp(x, z, 6.4, this.aura, 0.8, 0.4);
    if (land.scenery.hut) for (const [x, , z, a, s] of land.scenery.hut) lamp(x + Math.sin(a) * 2.2 * s, z + Math.cos(a) * 2.2 * s, 3.6 * s, 0xffa04a, 0.7, 0.12);
  }
  private graves: number[][] = [];

  private mat(name: ModelName) {
    let m = this.mats.get(name);
    if (!m) {
      const u = (k: string) => T.uniform(0).onObjectUpdate(({ object }: any) => object.userData[k] ?? 0), hot = u('hot'), ch = u('ch'), born = u('born'), sel = u('sel'), ghost = u('ghost'), charge = u('charge');
      const n = surface(this.stage, this.models[name], {
        glow: hot.mul(1.4).add(charge.mul(1.5)).add(/ice|winter|shard/.test(name) ? 1.2 : 2.2), rim: 0x9fc4e8, rimGain: 0.22, snow: name === 'bulwark' ? 0 : 0.3,
        tint: (b: any) => T.mix(b, b.dot(T.vec3(0.33)).mul(T.vec3(0.3, 0.5, 0.28)), ch.mul(0.8)),
        extra: (e: any) => {
          const edge = T.normalView.z.clamp(0, 1).oneMinus().pow(2);
          return e.mul(ch.mul(0.85).oneMinus()).add(T.vec3(1, 0.55, 0.12).mul(edge.mul(0.75).add(0.02)).mul(hot)).add(T.vec3(0.5, 0.8, 1).mul(edge).mul(sel).mul(0.7))
            .add(T.vec3(1, 0.72, 0.3).mul(T.smoothstep(0.35, 0, p_y().sub(born).abs())).mul(born.lessThan(4.4).select(3, 0)))
            .add(T.vec3(0.35, 0.7, 0.9).mul(edge.add(name === 'bulwark' ? 0.55 : 0.18)).mul(ghost));
        },
      });
      const p_yv = T.positionWorld.y, dots = T.screenCoordinate.x.add(T.screenCoordinate.y).mod(3);
      n.opacityNode = p_yv.greaterThan(born).or(ghost.greaterThan(0.5).and(dots.lessThan(1.5))).select(0, 1);
      n.alphaTest = 0.5;
      const L = () => T.attribute('_limb', 'vec3'), g = T.positionGeometry;
      if (name === 'h_dragon') {
        const jaw = u('jaw');
        n.positionNode = T.Fn(() => { const l = L(), p = g.toVar(), a = jaw.sub(0.16).mul(l.x.greaterThan(0.5).select(1, 0)), y = p.y.sub(l.z), z = p.z.add(l.y); return T.vec3(p.x, y.mul(a.cos()).sub(z.mul(a.sin())).add(l.z), y.mul(a.sin()).add(z.mul(a.cos())).sub(l.y)); })();
      } else if (name === 'h_ballista') {
        // Loose, the string is straight and the bolt is gone; winding draws both back.
        const pull = u('pull');
        n.positionNode = T.Fn(() => { const k = L().x, slack = pull.oneMinus().mul(0.78); return k.greaterThan(1.5).select(g.mul(T.smoothstep(0.12, 0.3, pull)).add(T.vec3(0, 0, slack)), g.add(T.vec3(0, 0, slack.mul(k.greaterThan(0.5).select(g.x.abs().div(1.1).oneMinus().max(0), 0))))); })();
      } else if (name === 'm_comet') {
        const spin = u('spin');
        n.positionNode = T.Fn(() => { const l = L(), a = l.x.greaterThan(3.5).select(spin.mul(-1.6), l.x.greaterThan(2.5).select(spin, 0)), y = g.y.sub(l.z), c = a.cos(), q = a.sin(); return T.vec3(g.x.mul(c).sub(y.mul(q)), g.x.mul(q).add(y.mul(c)).add(l.z), g.z); })();
      }
      this.mats.set(name, (m = n));
    }
    return m;
    function p_y() { return T.positionWorld.y; }
  }

  private assemble(id: TowerId, level: number) {
    const k = kit(id), group = new THREE.Group(), M = this.models;
    const part = (name: ModelName, y = 0) => { const m = new THREE.Mesh(M[name].geometry, this.mat(name)); m.position.y = y; m.castShadow = m.receiveShadow = true; m.userData = { born: 9 }; group.add(m); return m; };
    const base = level > 1 ? part(level > 2 ? 'tier3' : 'tier2') : null;
    return { group, base, body: part(k.body, 0.12), head: k.head ? part(k.head[0], k.head[1] + 0.12) : null, float: k.float ? part(k.float[0], k.float[1] + 0.12) : null };
  }
  private raise(tw: Tower, now: boolean) {
    this.remove(tw.uid);
    const a = this.assemble(tw.id, tw.level);
    a.group.position.set(tw.x, 0, tw.z); a.group.scale.setScalar(1 + (tw.level - 1) * 0.07);
    this.root.add(a.group);
    this.towers.set(tw.uid, { ...a, tw, id: tw.id, level: tw.level, born: now ? 9 : -0.4, kick: 0, yaw: tw.yaw, hot: 0, chained: 0, seen: true, charge: 0, idle: 9, pop: 0, spin: 0, jaw: 0 });
  }
  private remove(uid: number) { const t = this.towers.get(uid); if (t) { this.root.remove(t.group); this.towers.delete(uid); } }

  /** Takes in the towers and creatures. They are drawn once far below the ground, so nothing stutters when they first appear. */
  muster(army: Partial<Models>) {
    Object.assign(this.models, army); this.people();
    const g = new THREE.Group(); g.position.y = -60;
    for (const id in TOWERS) for (const l of [2, 3]) g.add(this.assemble(id as TowerId, l).group);
    g.add(new THREE.Mesh(this.models.bulwark.geometry, this.mat('bulwark')));
    g.traverse(o => { o.frustumCulled = false; });
    this.root.add(g); this.parade();
    return () => { this.root.remove(g); };
  }
  /** One of every creature under the ground; the next ordinary frame clears them away. */
  parade() { for (const c of Object.values(this.crowds)) this.show(c); }
  /** Effects, ice and snow, drawn once under the loading screen for the same reason. */
  warm() {
    for (const s of Object.values(this.swarms)) { s.begin(); s.put(0, -8, 0, 0, 0, 1, 1); s.end(); }
    this.ice.group.visible = true; const land = this.stage.snow.value; this.stage.showSnow(1);
    return () => { this.ice.group.visible = this.field.ice.length > 0; this.stage.showSnow(land); };
  }

  reset() {
    for (const id of [...this.towers.keys()]) this.remove(id);
    this.corpses = []; this.souls = []; this.frost = 0; this.wave.t = 9;
    Object.assign(this.at, { hover: -1, open: -1, range: null, ghost: null, mates: [], spell: null }); this.route.stop();
    for (const w of this.walls.values()) this.root.remove(w.m); this.walls.clear(); this.stones = [];
  }

  // ---------------------------------------------------------------- what just happened
  event(ev: Ev, sim: Sim) {
    const { fx, rib, stage: S } = this;
    switch (ev.k) {
      case 'wave': this.route.show([...new Set(sim.level.waves[ev.n - 1].map(p => p.road))]); break;
      case 'spawn': {
        const e = ev.e;
        fx.smoke(e.x, 0.4, e.z, 3, 0.7, this.dirt === 0x6a5c4a ? 0x24402a : 0x4a6878, 1); for (let i = 0; i < 4; i++) fx.add(P.Soul, e.x + Math.random() - 0.5, 0.2, e.z + Math.random() - 0.5, 0, 1 + Math.random(), 0, this.aura, 1.2, 0.18, 0.4, 0.9, 1);
        break;
      }
      case 'raise': {
        const e = ev.e;
        fx.add(P.Ring, e.x, 0.12, e.z, 0, 0, 0, this.aura, 0.9, 0.35, 2.4, 0.5); fx.shards(e.x, 0.1, e.z, 6, 2.4, this.dirt === 0x6a5c4a ? 0x4a3c2c : 0xb4d0e0, 0.12); fx.smoke(e.x, 0.2, e.z, 3, 0.6, 0x2c3a28, 1);
        S.flash(e.x, e.z, this.aura, 0.8, 2.4, 0.5);
        break;
      }
      case 'hit': {
        const e = ev.e, y = this.head(e.id) * 0.55, x = e.x + (Math.random() - 0.5) * 0.3, z = e.z + 0.2;
        if (ev.el === 'phys') { fx.sparks(x, y, z, 3, 2.6, 0xffe0b0, 2.4, 0.25); fx.shards(x, y, z, 1, 1.8, 0xb8ac94, 0.08); }
        else if (ev.el === 'cold') fx.shards(x, y, z, 2, 1.6, 0x9fdcff, 0.09, 1.2);
        else if (ev.el === 'bolt') { fx.sparks(x, y, z, 4, 3.4, 0xc0a8ff, 3, 0.22); fx.add(P.Glow, x, y, z, 0, 0, 0, 0xb79bff, 0.9, 0.55, 1.2, 0.14); }
        else fx.add(P.Fire, x, y, z, 0, 1, 0, 0xff7a28, 1, 0.28, 1.2, 0.3);
        break;
      }
      case 'die': this.die(ev.e); break;
      case 'leak': {
        const e = ev.e; this.bury(e, true);
        fx.add(P.Ring, e.x, 0.15, e.z, 0, 0, 0, 0xff3a24, 1.6, 0.6, 3.4, 0.6); fx.sparks(e.x, 1, e.z, 16, 5, 0xff5a34, 2.4, 0.6); fx.smoke(e.x, 0.5, e.z, 5, 1, 0x3a2020);
        S.flash(e.x, e.z, 0xff3018, 2.4, 5, 0.6); S.bleed(Math.min(0.85, 0.35 + ENEMIES[e.id].lives * 0.1)); S.shake(0.16);
        break;
      }
      case 'shot': { const v = this.towers.get(ev.tw.uid); if (v) v.kick = 1; if (ev.tw.id === 'comet') { fx.add(P.Flare, ev.tw.x, 2.9, ev.tw.z, 0, 0, 0, 0xff9ad8, 1.6, 0.9, 1.3, 0.3); this.stage.flash(ev.tw.x, ev.tw.z, 0xff8ad0, 0.8, 3); } break; }
      case 'pulse': this.nova(ev.tw, 0x8fd8ff, 0.5, 0.75); break;
      case 'freeze': this.nova(ev.tw, 0xb8ecff, 1.1, 0.7); fx.shards(ev.tw.x, 0.6, ev.tw.z, 26, 7, 0xbfeaff, 0.15, 1.3); fx.smoke(ev.tw.x, 0.3, ev.tw.z, 8, 2.6, 0x8fb8d0, 1.4, 0.3); break;
      case 'burst': {
        this.nova(ev.tw, 0xffd8bc, 0.6, 0.55);
        const { x, z } = ev.tw;
        for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283 + Math.random() * 0.3, s = 5.5 + Math.random() * 3; fx.add(P.Smoke, x + Math.cos(a) * 0.8, 0.9 + Math.random() * 0.9, z + Math.sin(a) * 0.8, Math.cos(a) * s, 0.4, Math.sin(a) * s, 0xc8d0d8, 0.55, 0.55, 2.6, 0.75 + Math.random() * 0.4, 2.2); }
        fx.smoke(x, 3, z, 4, 0.7, 0xaab2ba, 1.4, 2.6); this.stage.flash(x, z, 0xff9a60, 0.9, 5);
        break;
      }
      case 'ring': this.nova(ev.tw, TOWERS[ev.tw.id].color, 0.9, 1, 1.6); if (ev.tw.id === 'winter') { this.frost = 1.6; this.wideRing(ev.tw.x, ev.tw.z, 0xb8ecff); } if (ev.tw.id === 'dragon') for (let i = 0; i < 60; i++) { const a = i / 60 * 6.283, s = 9 + Math.random() * 5; fx.add(P.Fire, ev.tw.x, 0.8, ev.tw.z, Math.cos(a) * s, 0.8, Math.sin(a) * s, 0xff6a1e, 0.9, 0.8, 1.5, 0.8, 1.6); } break;
      case 'chain': case 'beam': {
        const beam = ev.k === 'beam', col = beam ? 0x7dffd0 : TOWERS[ev.tw.id].el === 'bolt' ? 0xb79bff : 0xd0b8ff, own = ev.tw.id !== 'spark';
        let a: [number, number, number] = [ev.pts[0][0], own ? MUZZLE[ev.tw.id] : 0.9, ev.pts[0][1]];
        ev.pts.slice(1).forEach(([x, z], i) => {
          const b: [number, number, number] = [x, 0.9, z];
          if (!own && i % 2 === 1) { a = b; return; }
          if (beam) { rib.beam(a, b, col, 0.22, 0.4); rib.beam(a, b, 0x9fb4ff, 0.1, 0.55); } else rib.lightning(a, b, col, own ? 0.3 : 0.2);
          fx.add(P.Glow, x, 0.9, z, 0, 0, 0, col, 1.2, 0.8, 1.3, 0.2); this.stage.flash(x, z, col, 0.75, 2.4, 0.22);
          a = b;
        });
        if (own) { fx.add(P.Flare, ev.tw.x, MUZZLE[ev.tw.id], ev.tw.z, 0, 0, 0, col, 1.8, 0.9, 1.3, 0.2); const v = this.towers.get(ev.tw.uid); if (v) v.kick = 1; }
        break;
      }
      case 'cone': {
        const { x, z, yaw } = ev.tw, y = 2.35, v = this.towers.get(ev.tw.uid); if (v) v.kick = Math.max(v.kick, 0.3);
        const reach = sim.stats(ev.tw).range;
        for (let i = 0; i < 4; i++) {
          const a = yaw + (Math.random() - 0.5) * 0.75, s = reach * (1.7 + Math.random() * 0.7), life = 0.45 + Math.random() * 0.2;
          fx.add(P.Fire, x + Math.sin(yaw) * 0.95, y, z + Math.cos(yaw) * 0.95, Math.sin(a) * s, -3.6 + Math.random() * 1.4, Math.cos(a) * s, ev.tw.hot ? 0xffa040 : 0xff6a1e, 1.15, 0.24, 3.4, life, 1.5, Math.random() * 0.12);
        }
        this.stage.flash(x + Math.sin(yaw) * 3, z + Math.cos(yaw) * 3, 0xff6a1e, 0.8, 4, 0.25);
        break;
      }
      case 'strike': {
        const { x, z, r } = ev, v = this.towers.get(ev.tw.uid); if (v) v.kick = 1;
        fx.add(P.Flare, ev.tw.x, 2.4, ev.tw.z, 0, 0, 0, 0xd8c4ff, 1.8, 1.4, 1.3, 0.22); fx.sparks(ev.tw.x, 2.2, ev.tw.z, 8, 3.4, 0xd8c8ff, 2.6, 0.35);
        rib.lightning([x + (Math.random() - 0.5) * 4, 17, z - 3 + (Math.random() - 0.5) * 2], [x, 0.2, z], 0xc7a8ff, 0.6, 2.2);
        fx.add(P.Flare, x, 0.7, z, 0, 0, 0, 0xe0d0ff, 2.2, r * 1.5, 1.2, 0.2); fx.add(P.Ring, x, 0.12, z, 0, 0, 0, 0xb79bff, 1.2, 0.4, r * 2.6, 0.4);
        fx.sparks(x, 0.4, z, 14, 5, 0xd8c8ff, 3, 0.4); fx.shards(x, 0.2, z, 5, 3, 0x4a4450, 0.12); fx.smoke(x, 0.3, z, 3, 0.7, 0x302c3a);
        S.flash(x, z, 0xb79bff, 2, 5.5, 0.35);
        break;
      }
      case 'crack': {
        const c = ev.ice; this.ice.hit(c, 0.8);
        for (let i = 0; i < 7; i++) { const a = Math.random() * 6.28, r = Math.random() * c.r * 0.7; fx.shards(c.x + Math.cos(a) * r, 0.05, c.z + Math.sin(a) * r, 2, 2.2, 0xcdeeff, 0.1); }
        fx.smoke(c.x, 0.1, c.z, 3, c.r * 0.5, 0x9ab8c8, 0.8, 0.3);
        break;
      }
      case 'break': {
        const c = ev.ice; this.ice.hit(c, 1);
        for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283 + Math.random() * 0.4, r = c.r * (0.25 + Math.random() * 0.7), x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r; fx.shards(x, 0.1, z, 2, 4.4, 0xd4f2ff, 0.24, 1.2); this.splash(x, z, 0.7 + Math.random() * 0.5); }
        fx.add(P.Ring, c.x, 0.1, c.z, 0, 0, 0, 0xbfeaff, 0.8, c.r * 0.4, 2.9, 0.7); fx.smoke(c.x, 0.3, c.z, 6, c.r * 0.6, 0x8fb0c0, 1.3, 0.7); S.flash(c.x, c.z, 0x8fdcff, 0.8, c.r * 2, 0.6); S.shake(0.05);
        break;
      }
      case 'freeze_over': { const c = ev.ice; for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; fx.add(P.Glow, c.x + Math.cos(a) * c.r, 0.15, c.z + Math.sin(a) * c.r, -Math.cos(a) * c.r * 0.9, 0.2, -Math.sin(a) * c.r * 0.9, 0xbfeaff, 1.2, 0.09, 0.4, 1, 0.8, Math.random() * 0.2); } break; }
      case 'sink': case 'dive': case 'surface': {
        const e = ev.e, k = ev.k === 'sink' ? 1 : 0.7;
        this.splash(e.x, e.z, 1.3 * k); for (let i = 0; i < 2; i++) fx.add(P.Ring, e.x, 0.08, e.z, 0, 0, 0, 0xa8e8f4, 0.7, 0.3, 4 * k, 0.8, 2, i * 0.16);
        if (ev.k === 'surface') fx.shards(e.x, 0.1, e.z, 7, 3.4, 0xcdeeff, 0.14);
        break;
      }
      case 'shelled': { const e = ev.e, h = this.head(e.id); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, r = 1.5; fx.add(P.Glow, e.x + Math.cos(a) * r, h * Math.random(), e.z + Math.sin(a) * r, -Math.cos(a) * r * 2.4, 0, -Math.sin(a) * r * 2.4, 0xbfeaff, 1.6, 0.1, 0.4, 0.4, 0.2); } fx.add(P.Flare, e.x, h * 0.6, e.z, 0, 0, 0, 0xbfeaff, 1, 0.8, 1.3, 0.25); break; }
      case 'unshell': { const e = ev.e, h = this.head(e.id), n = ENEMIES[e.id].boss ? 34 : 13; fx.shards(e.x, h * 0.55, e.z, n, 4.6, 0xc4ecff, 0.2, 1.3); fx.smoke(e.x, h * 0.4, e.z, 2, 0.5, 0x9ab8c8, 0.7); fx.add(P.Ring, e.x, 0.12, e.z, 0, 0, 0, 0xbfeaff, 0.8, 0.4, 2.8, 0.35); S.flash(e.x, e.z, 0x9fe0ff, 0.6, 2.6, 0.3); break; }
      case 'song': {
        const e = ev.e, h = this.head(e.id); this.blow(e, 1.3);
        for (let i = 0; i < 3; i++) fx.add(P.Ring, e.x, 0.14, e.z, 0, 0, 0, 0x7dffd0, 0.9, 0.5, 7.2, 0.9, 2, i * 0.2);
        for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; fx.add(P.Soul, e.x, h * 0.85, e.z, Math.cos(a) * 3, 0.5 + Math.random() * 0.8, Math.sin(a) * 3, 0x8dffd8, 1.2, 0.17, 0.4, 1.1, 1.2, Math.random() * 0.3); }
        S.flash(e.x, e.z, 0x6cffc8, 1, 5, 0.8);
        break;
      }
      case 'healed': { const e = ev.e, h = this.head(e.id); for (let i = 0; i < 4; i++) fx.add(P.Soul, e.x + (Math.random() - 0.5) * 0.7, h * 0.3, e.z + (Math.random() - 0.5) * 0.7, 0, 1.6, 0, 0x7dffb8, 1.3, 0.16, 0.4, 0.8, 0.8, Math.random() * 0.2); break; }
      case 'scale': this.wideRing(ev.x, ev.z, 0xb8ecff); fx.shards(ev.x, 0.4, ev.z, 24, 6, 0xbfeaff, 0.18, 1.3); fx.smoke(ev.x, 0.4, ev.z, 7, 2.4, 0x8fb8d0, 1.3, 0.3); S.flash(ev.x, ev.z, 0x9fe4ff, 1.4, 8, 0.8); break;
      case 'gale': this.frost = 1.5; for (let i = 0; i < 90; i++) fx.add(P.Smoke, -34 + Math.random() * 30, 0.6 + Math.random() * 3.4, -17 + Math.random() * 34, 26 + Math.random() * 12, 0, 3 + Math.random() * 4, 0xb8d4e8, 0.55, 0.8, 2.4, 1.6, 0.35, Math.random() * 1.2); break;
      case 'cast_rain': S.flash(ev.x, ev.z, 0xff7a2a, 0.9, 6, 0.7); fx.add(P.Ring, ev.x, 0.16, ev.z, 0, 0, 0, 0xff8a3a, 1.1, 3, 1.4, 0.6); break;
      case 'fall': { const a = Math.random() * 0.8 - 0.4; this.stones.push({ x: ev.x, z: ev.z, t: 0, life: ev.t, dx: 5 + a * 3, dz: -7 + a * 4, big: 1.15 + Math.random() * 0.4 }); break; }
      case 'wall': {
        const { w } = ev, m = new THREE.Mesh(this.models.bulwark.geometry, this.mat('bulwark'));
        m.position.set(w.x, -3, w.z); m.rotation.y = w.yaw; m.castShadow = m.receiveShadow = true; m.userData = { born: 9 };
        this.root.add(m); this.walls.set(w.uid, { w, m, t: 0, hurt: 0 });
        for (let i = 0; i < 18; i++) { const u = (i / 17 - 0.5) * 3.8, sd = i % 2 ? 1 : -1; fx.add(P.Smoke, w.x + Math.cos(w.yaw) * u, 0.2, w.z - Math.sin(w.yaw) * u, Math.sin(w.yaw) * sd * 2.2, 0.6, Math.cos(w.yaw) * sd * 2.2, 0x6a5e50, 0.8, 0.5, 2.2, 0.9 + Math.random() * 0.4, 2.4); }
        fx.shards(w.x, 0.3, w.z, 18, 4.4, 0x7a7c86, 0.18); S.flash(w.x, w.z, 0x7fe8d0, 1.6, 5, 0.8); S.shake(0.08);
        break;
      }
      case 'crumble': {
        const { w } = ev, o = this.walls.get(w.uid);
        if (o) { this.root.remove(o.m); this.walls.delete(w.uid); }
        for (let i = 0; i < 5; i++) { const u = (i / 4 - 0.5) * 3.2, x = w.x + Math.cos(w.yaw) * u, z = w.z - Math.sin(w.yaw) * u; fx.shards(x, 0.8 + (i % 2) * 0.6, z, 8, 3, 0x8a8c94, 0.26, 1.2); fx.smoke(x, 0.5, z, 3, 0.9, 0x6a645c, 1.2); }
        break;
      }
      case 'spirit': { const { x, z } = ev.s; fx.add(P.Flare, x, 0.9, z, 0, 0, 0, 0xcfeaff, 1.8, 1.4, 1.3, 0.5); fx.add(P.Ring, x, 0.14, z, 0, 0, 0, 0xbfe4ff, 1, 0.4, 3, 0.7); S.flash(x, z, 0xbfe4ff, 1.4, 4, 0.8); break; }
      case 'saved': { const e = ev.e; fx.blast(e.x, 0.7, e.z, 1.6, 0xffd070); fx.add(P.Ring, e.x, 0.15, e.z, 0, 0, 0, 0xffe0a0, 1.6, 0.8, 5, 0.8); S.flash(e.x, e.z, 0xffd080, 2, 6, 0.8); break; }
      case 'bound': { const e = ev.e; for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.6; rib.beam([e.x + Math.cos(a) * 2, 0.1, e.z + Math.sin(a) * 2], [e.x, this.head(e.id) * 0.6, e.z], 0xffd27a, 0.18, 0.8); } fx.add(P.Ring, e.x, 0.14, e.z, 0, 0, 0, 0xffd27a, 1.2, 0.5, 3, 0.6); fx.shards(e.x, 0.2, e.z, 8, 2.4, 0x4a3c2c, 0.12); S.flash(e.x, e.z, 0xffc860, 1, 3.4, 0.6); break; }
      case 'boom': {
        if (ev.from === 'rain') { fx.blast(ev.x, 0.4, ev.z, ev.r, 0xff7a2a); fx.shards(ev.x, 0.4, ev.z, 12, 5.4, 0x3a3034, 0.2); fx.add(P.Ring, ev.x, 0.14, ev.z, 0, 0, 0, 0xffa050, 1.2, 0.5, ev.r * 2, 0.45); S.flash(ev.x, ev.z, 0xff7a2a, 2, 5, 0.5); S.shake(0.04); break; }
        if (ev.from === 'ice') { fx.shards(ev.x, 0.8, ev.z, 12, 4.4, 0xa8e4ff, 0.17, 1.3); fx.add(P.Ring, ev.x, 0.12, ev.z, 0, 0, 0, 0x8fdcff, 0.9, 0.4, 3.4, 0.35); fx.smoke(ev.x, 0.4, ev.z, 2, 0.7, 0x86a8c0, 0.8); S.flash(ev.x, ev.z, 0x7fd4ff, 0.8, 3); break; }
        const comet = ev.from === 'comet', c = comet ? 0xff78b8 : ev.from === 'pitch' ? 0xff9a3a : 0xff7424;
        if (ev.from === 'pitch') { for (let i = 0; i < 3; i++) fx.fire(ev.x, 0.35, ev.z, 0.5, c, 1.2, 0.45); fx.sparks(ev.x, 0.4, ev.z, 4, 3, c, 2.4, 0.35); S.flash(ev.x, ev.z, c, 0.6, 2.2); }
        else { fx.blast(ev.x, 0.4, ev.z, ev.r * 0.85, c); S.flash(ev.x, ev.z, comet ? 0xff8a90 : c, comet ? 2.4 : 1.3, ev.r * 2.6, comet ? 0.6 : 0.4); if (ev.from === 'pot') fx.shards(ev.x, 0.4, ev.z, 5, 3.4, 0x9a5034, 0.12); else { fx.shards(ev.x, 0.4, ev.z, 10, 5, 0x4a4048, 0.2); S.shake(0.05); } }
        break;
      }
      case 'cast': { const e = ev.e; this.blow(e, 1.15); for (let i = 0; i < 16; i++) fx.add(P.Soul, e.x + (Math.random() - 0.5) * 1.6, 0.2, e.z + (Math.random() - 0.5) * 1.6, 0, 1.6 + Math.random() * 1.4, 0, 0x8dff6a, 1.6, 0.2, 0.4, 1, 0.8, Math.random() * 0.3); fx.add(P.Ring, e.x, 0.12, e.z, 0, 0, 0, 0x7dff5a, 1.2, 0.6, 3.4, 0.7); S.flash(e.x, e.z, 0x6cff5a, 1.4, 4, 0.8); break; }
      case 'roar': if (ev.e.id === 'jotun' || ev.e.id === 'morena') { this.winter(ev.e); break; } else { const e = ev.e; this.blow(e, e.id === 'maw' ? 1.7 : 2.6); if (e.id === 'maw') fx.shards(e.x, 1.8, e.z, 18, 5, 0x9a5a4a, 0.18, 1.3); for (let i = 0; i < 3; i++) fx.add(P.Ring, e.x, 0.14, e.z, 0, 0, 0, 0x8dff5a, 1.6, 1, 8, 1.1, 2, i * 0.18); fx.blast(e.x, 1, e.z, 2.2, 0x7dff5a, 0x243020); S.flash(e.x, e.z, 0x7dff5a, 2.4, 9, 1.4); S.shake(0.2); break; }
      case 'chained': { const { x, z } = ev.tw, k = sim.enemies.find(e => e.id === 'king'); if (k) for (let i = 0; i < 3; i++) rib.beam([k.x, 2.4, k.z], [x, 1.6, z], 0x8dff5a, 0.2, 0.9); fx.smoke(x, 1, z, 6, 1.2, 0x223a22); break; }
      case 'freed': { const { x, z } = ev.tw; fx.shards(x, 1.6, z, 14, 5, 0x5a6a58, 0.16); fx.sparks(x, 1.6, z, 14, 5, 0xffd070, 2.6, 0.5); break; }
      case 'super': { const { x, z, id } = ev.tw, c = TOWERS[id].color; fx.add(P.Flare, x, MUZZLE[id], z, 0, 0, 0, c, 2.4, 2.2, 1.3, 0.5); fx.add(P.Ring, x, 0.14, z, 0, 0, 0, c, 1.8, 0.7, 4, 0.6); S.flash(x, z, c, 2.2, 7, 0.7); const v = this.towers.get(ev.tw.uid); if (v) v.kick = 1.6; break; }
      case 'build': this.raise(ev.tw, false); this.dusty(ev.tw, 0xffc070); break;
      case 'upgrade': { this.raise(ev.tw, false); this.towers.get(ev.tw.uid)!.born = 0.3; this.dusty(ev.tw, 0xffd890); fx.add(P.Ring, ev.tw.x, 0.16, ev.tw.z, 0, 0, 0, 0xffc860, 1.4, 0.8, 2.6, 0.6); break; }
      case 'merge': { this.raise(ev.tw, false); const { x, z, id } = ev.tw, c = TOWERS[id].color; this.dusty(ev.tw, c); fx.add(P.Flare, x, 1.8, z, 0, 0, 0, c, 2.6, 2.6, 1.3, 0.6); for (let i = 0; i < 3; i++) fx.add(P.Ring, x, 0.15, z, 0, 0, 0, c, 1.6, 0.8, 4.4, 0.8, 2, i * 0.14); fx.sparks(x, 1.4, z, 34, 6, c, 3, 0.9); S.flash(x, z, c, 2.8, 7, 1); break; }
      case 'sell': { this.remove(ev.tw.uid); fx.smoke(ev.tw.x, 0.8, ev.tw.z, 9, 1.4, 0x5a5248, 1.3); fx.shards(ev.tw.x, 1, ev.tw.z, 16, 4, 0x7a7c86, 0.2); break; }
      case 'bell': {
        this.wave.t = 0; this.swingV = 4.2; S.shockwave(this.bellAt.x, this.bellAt.y, this.bellAt.z, 1, 1.5); S.shake(0.14);
        const { x, z } = this.bellAt;
        fx.add(P.Flare, x, this.bellAt.y - 0.8, z, 0, 0, 0, 0xffc060, 1.8, 4, 1.3, 0.8); S.flash(x, z, 0xffb050, 2.4, 14, 1.6);
        break;
      }
      case 'win': for (let i = 0; i < 40; i++) { const a = Math.random() * 6.28, r = Math.random() * 6; fx.add(P.Soul, this.bellAt.x + Math.cos(a) * r, 0.5, this.bellAt.z + Math.sin(a) * r, 0, 2 + Math.random() * 2, 0, 0xffd890, 2, 0.24, 0.4, 2.6, 0.4, Math.random() * 2); } this.swingV = 4; this.wave.t = 0; break;
      case 'lose': { const [x, z] = [this.field.fort.at[0], this.field.fort.at[1]]; for (let i = 0; i < 9; i++) fx.blast(x + (Math.random() - 0.5) * 9, 1 + Math.random() * 4, z + (Math.random() - 0.5) * 9, 1.8 + Math.random(), 0xff5a24); S.flash(x, z, 0xff4a1a, 3, 14, 2); S.shake(0.3); break; }
    }
  }
  /** Water thrown up through the ice. */
  private splash(x: number, z: number, k: number) {
    for (let i = 0; i < 7; i++) { const a = Math.random() * 6.28, r = (0.6 + Math.random()) * k; this.fx.add(P.Spark, x, 0.15, z, Math.cos(a) * r, (3 + Math.random() * 2.4) * k, Math.sin(a) * r, 0xa8dcec, 0.8, 0.11, 0.8, 0.75, 0.3, 0, 5); }
    this.fx.add(P.Smoke, x, 0.4, z, 0, 1.3 * k, 0, 0xa4c4d0, 0.7, 0.4 * k, 2, 0.6, 1.4);
  }
  /** Bosses of the lake: one stamps the ice to pieces, the other calls the cold down on everyone. */
  private winter(e: Enemy) {
    const { fx, stage: S } = this, stamp = e.id === 'jotun', h = this.head(e.id);
    this.blow(e, stamp ? 1.35 : 2.2);
    for (let i = 0; i < 4; i++) fx.add(P.Ring, e.x, 0.14, e.z, 0, 0, 0, 0xa8e8ff, 1.3, 1.2, 9, 1.1, 2, (stamp ? 0.88 : 0.3) + i * 0.13);
    if (stamp) { for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; fx.add(P.Smoke, e.x + Math.cos(a), 0.2, e.z + Math.sin(a), Math.cos(a) * 6, 0.6, Math.sin(a) * 6, 0xb4c8d8, 0.8, 0.6, 2.6, 1.1, 2.2, 0.88); } S.shake(0.1); }
    else { this.frost = 1.6; for (let i = 0; i < 46; i++) { const a = Math.random() * 6.283, r = 1 + Math.random() * 2, s = 5 + Math.random() * 7; fx.add(P.Glow, e.x + Math.cos(a) * r, h * (0.3 + Math.random() * 0.7), e.z + Math.sin(a) * r, Math.cos(a) * s - Math.sin(a) * 4, 0.6, Math.sin(a) * s + Math.cos(a) * 4, 0xc8f0ff, 1.8, 0.12, 0.5, 1.6, 1.2, Math.random() * 0.7); } }
    fx.add(P.Flare, e.x, h * 0.75, e.z, 0, 0, 0, 0xc8f0ff, 1.6, 2.6, 1.3, 0.7); S.flash(e.x, e.z, 0x8fdcff, 2, 9, 1.4);
  }
  /** Links two towers for a moment before one leaves its place. */
  mergeFrom(a: Tower, b: Tower) {
    const c = TOWERS[a.id].color;
    for (let i = 0; i < 3; i++) this.rib.beam([a.x, 1.6, a.z], [b.x, 1.8, b.z], c, 0.3, 0.7);
    for (let i = 0; i < 26; i++) { const t = 0.5 + Math.random() * 0.25, y = 0.3 + Math.random() * 2.4; this.fx.add(P.Soul, a.x + Math.random() - 0.5, y, a.z + Math.random() - 0.5, (b.x - a.x) / t, (1.5 - y) / t, (b.z - a.z) / t, c, 1.8, 0.24, 0.6, t, 0.05, Math.random() * 0.12); }
    this.fx.smoke(a.x, 0.8, a.z, 8, 1.2, 0x5a5650, 1.2); this.fx.shards(a.x, 0.9, a.z, 12, 3.4, 0x7a7c86, 0.18);
    this.remove(a.uid);
  }
  private dusty(t: Tower, c: number) { for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; this.fx.add(P.Smoke, t.x + Math.cos(a), 0.2, t.z + Math.sin(a), Math.cos(a) * 2.6, 0.4, Math.sin(a) * 2.6, 0x6a5e50, 0.8, 0.5, 2, 0.9 + Math.random() * 0.4, 2.4); } this.fx.sparks(t.x, 0.6, t.z, 12, 3.4, c, 2.6, 0.7, 1.4); this.stage.flash(t.x, t.z, c, 1.4, 4, 0.7); }
  private nova(t: Tower, c: number, gain: number, light: number, wide = 1) { const r = TOWERS[t.id].range * wide; this.fx.add(P.Ring, t.x, 0.16, t.z, 0, 0, 0, c, gain, r * 0.28, 4.1, 0.6); this.stage.flash(t.x, t.z, c, light, r * 1.3, 0.55); const v = this.towers.get(t.uid); if (v) v.kick = 1; }
  private wideRing(x: number, z: number, c: number) { for (let i = 0; i < 3; i++) this.fx.add(P.Ring, x, 0.2, z, 0, 0, 0, c, 0.35, 5, 7, 1.2, 2, i * 0.12); }
  private blow(e: Enemy, dur: number) { const v = this.look(e); v.blow = 0; v.blowFor = dur; }
  private look(e: Enemy) { let v = this.seen.get(e); if (!v) this.seen.set(e, (v = { act: 0, blow: -1, blowFor: 1, amp: 0, clock: e.uid * 1.7, yaw: e.yaw, foot: 0, hp: e.hp + e.shell, bar: 0 })); return v; }
  private bury(e: Enemy, strike: boolean) { const v = this.look(e); this.corpses.push({ id: e.id, x: e.x, z: e.z, yaw: v.yaw, step: e.step, clock: v.clock, seed: e.uid * 2.39 % 6.28, amp: v.amp, t: 0, strike, frost: e.slowT > 0 ? 1 : 0, burn: e.burnT > 0 ? 1 : 0 }); }
  private die(e: Enemy) {
    const fx = this.fx, size = ENEMIES[e.id].size, y = this.head(e.id) * 0.5;
    this.bury(e, false);
    if (ENEMIES[e.id].cold) fx.shards(e.x, y, e.z, Math.round(9 * size), 4.4, CHIPS[e.id]!, 0.13 * size, 1.2); else if (e.id !== 'ghost') fx.shards(e.x, y, e.z, Math.round(4 * size), 3, CHIPS[e.id] ?? 0xcfc3a6, 0.11 * size); else fx.smoke(e.x, 1, e.z, 4, 0.8, 0x3fa8a0, 1);
    fx.smoke(e.x, 0.3, e.z, Math.round(2 * size), 0.5 * size, 0x4a453c, 0.9); this.stage.flash(e.x, e.z, this.aura, 0.45, 2 * size, 0.4);
    if (e.id === 'brute') { fx.blast(e.x, 0.8, e.z, 1.3, 0x8dff5a, 0x2a3420); this.stage.shake(0.06); }
    if (e.id === 'maw') { fx.blast(e.x, 1.4, e.z, 2.8, 0x8dff5a, 0x2a3420); fx.shards(e.x, 1.6, e.z, 24, 6, 0x9a5a4a, 0.2, 1.4); this.stage.flash(e.x, e.z, 0x9dff6a, 2.4, 10, 1.2); this.stage.shake(0.18); }
    if (e.id === 'golem') { fx.smoke(e.x, 0.6, e.z, 6, 1.1, 0xa4bccc, 1.2); this.stage.shake(0.05); }
    if (e.id === 'jotun' || e.id === 'morena') { fx.blast(e.x, 2, e.z, 2.6, 0x9fe4ff, 0x4a6070); fx.shards(e.x, 2, e.z, 40, 7, 0xc8ecff, 0.26, 1.4); for (let i = 0; i < 3; i++) fx.add(P.Ring, e.x, 0.15, e.z, 0, 0, 0, 0xbfeaff, 1.3, 1, 8, 1.1, 2, i * 0.16); this.stage.flash(e.x, e.z, 0x9fe4ff, 2.4, 11, 1.3); this.stage.shake(0.15); }
    if (e.id === 'king') { fx.blast(e.x, 2, e.z, 2, 0xffd070); this.stage.flash(e.x, e.z, 0xffe0a0, 2, 9, 1); }
    const n = ENEMIES[e.id].boss ? 12 : HEAVY.has(e.id) ? 3 : 1;
    for (let i = 0; i < n && this.souls.length < 90; i++) this.souls.push({ x: e.x, y, z: e.z, t: -i * 0.07, color: 0xffc870, px: e.x, py: y, pz: e.z, side: Math.random() * 2 - 1 });
  }

  // ---------------------------------------------------------------- every frame
  /** `dt` is real time, `gdt` is battle time (0 while paused, doubled at speed two). */
  update(sim: Sim | null, dt: number, gdt: number) {
    const { fx, rib, stage: S } = this, t = (this.clock += dt);
    this.running = gdt > 0; this.pace = dt > 0 ? gdt / dt : 1;
    // The bell hangs still, answers a full charge with a slight tremble, and swings for real when rung.
    const ready = !!sim && sim.level.bell && sim.soul >= sim.need && sim.bell <= 0;
    this.swingV += (-this.swing * 22 - this.swingV * 0.5) * dt + (ready ? Math.sin(t * 9) * 0.35 * dt : 0);
    if (sim && sim.bell > 0 && Math.abs(this.swing) < 0.05 && Math.abs(this.swingV) < 2.6) this.swingV = Math.sign(this.swingV || 1) * 3.2;
    this.swing += this.swingV * dt; this.bell.rotation.x = this.swing;
    this.wave.t += dt;
    const w = this.wave.t, bell = sim ? Math.min(1, sim.bell) : 0;
    this.uWave.value.set(this.bellAt.x, this.bellAt.z, w * 30, Math.max(0, 1 - w / 1.9) * 0.9);
    S.gold = bell * 0.75;
    this.frost = Math.max(0, this.frost - gdt * 0.3); this.uFrost.value = Math.min(1, this.frost);

    this.drawEnemies(sim, gdt); this.drawTowers(sim, dt, gdt); this.drawMagic(sim, dt, gdt); this.drawShots(sim); this.drawMarks(sim, dt);

    if (sim) for (const p of sim.pools) {
      const k = Math.min(1, (p.life - p.t) * 1.5); S.field.add(p.x, p.z, p.r * 2.2, 0xff5a20, 0.9 * k);
      if (gdt > 0 && Math.random() < 0.55) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * p.r * 0.85; fx.fire(p.x + Math.cos(a) * r, 0.15, p.z + Math.sin(a) * r, 0.42, 0xff6420, 1.1, 0.6); }
    }
    for (const s of this.souls) {
      s.t += dt / 1.15;
      if (s.t <= 0) continue;
      const k = Math.min(1, s.t), e = k * k * (3 - 2 * k), b = this.bellAt, x = s.x + (b.x - s.x) * e + Math.sin(k * 3.14) * s.side * 1.6, z = s.z + (b.z - s.z) * e, y = s.y + (b.y - 1 - s.y) * e + Math.sin(k * 3.14) * 3;
      rib.add(s.px, s.py, s.pz, x, y, z, 0.13, s.color, 1.1, 0.42); fx.add(P.Glow, x, y, z, 0, 0, 0, s.color, 0.75, 0.26, 0.5, 0.12);
      s.px = x; s.py = y; s.pz = z;
      if (k >= 1) { fx.add(P.Glow, b.x, b.y - 0.9, b.z, 0, 0, 0, 0xffc060, 0.6, 0.9, 1.4, 0.35); this.swingV += 0.12 * s.side; }
    }
    this.souls = this.souls.filter(s => s.t < 1);

    // The land breathes: embers over the lamps, marsh lights over the graves.
    if ((this.dust += dt) > 0.07) {
      this.dust = 0;
      const L = this.land?.scenery.lamp, l = L?.[(Math.random() * L.length) | 0], g = this.graves[(Math.random() * this.graves.length) | 0];
      if (l) fx.add(P.Glow, l[0] + Math.random() - 0.5, 1.9, l[2] + Math.random() - 0.5, Math.random() - 0.3, 0.5 + Math.random() * 0.5, Math.random() - 0.5, 0xff9a48, 1.5, 0.035, 0.6, 2.5, 0.2);
      if (g) fx.add(P.Soul, g[0] + Math.random() * 4 - 2, 0.2, g[1] + Math.random() * 3 - 1.5, 0.2, 0.35, 0, this.aura, 0.7, 0.1, 0.5, 2.6, 0.1);
      if (Math.random() < 0.5) fx.add(P.Soul, (Math.random() - 0.5) * 56, 0.4 + Math.random(), -18 + Math.random() * 32, 0.25, 0.12, 0.05, 0x9fd8ff, 0.45, 0.07, 0.8, 5, 0.05);
    }
    fx.flush(); rib.flush();
  }

  private drawEnemies(sim: Sim | null, gdt: number) {
    const { fx, stage: S } = this, B = this.bars;
    for (const id in this.crowds) this.crowds[id as EnemyId].begin();
    this.ice.begin(); this.swarms.shell?.begin();
    let n = 0;
    if (sim) for (const e of sim.enemies) {
      const def = ENEMIES[e.id], still = e.stun > 0 || e.push > 0, grow = Math.min(1, e.t * 2.4), frost = e.hold > 0 ? 1 : e.slowT > 0 ? 0.55 : 0, burn = e.burnT > 0 ? 1 : 0;
      const v = this.look(e), near = (a: number, b: number, k: number) => a + (b - a) * (1 - Math.exp(-gdt * k)), left = this.field.roads[e.road].length - e.d;
      // Ice stops them in mid-stride; anything else lets them settle.
      if (e.hold <= 0) { v.clock += gdt * (e.slowT > 0 ? 0.6 : 1); v.amp = near(v.amp, still ? 0 : grow, 9); }
      if (v.blow >= 0) { v.blow += gdt / v.blowFor; const b = v.blow; v.act = b < 0.32 ? b / 0.32 : b < 0.68 ? 1 : b < 1 ? 1 + (b - 0.68) / 0.32 : 0; if (b >= 1) v.blow = -1; }
      else v.act = near(v.act, left < 2.2 ? 1 - left / 2.6 : 0, 10);
      let d = e.yaw - v.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); v.yaw += d * (1 - Math.exp(-gdt * 8));
      const C = this.crowds[e.id];
      if (e.under) {
        // Only a shadow slides under the ice, with bubbles after it.
        this.ice.swimmer(e.x, e.z, v.yaw, e.t * 9, 1); v.act = 0;
        if (gdt > 0 && Math.random() < 0.16) fx.add(P.Glow, e.x - Math.sin(v.yaw) * 0.9 + (Math.random() - 0.5) * 0.4, 0.06, e.z - Math.cos(v.yaw) * 0.9, 0, 0.05, 0, 0x9ff0f0, 0.8, 0.09, 1.6, 0.8, 1);
        continue;
      }
      if (e.shell > 0) { const h = this.head(e.id); this.swarms.shell?.put(e.x, (grow - 1) * h * 0.8, e.z, Math.sin(v.yaw), 0, Math.cos(v.yaw), h * (def.boss ? 0.56 : 0.66) * (0.86 + 0.14 * e.shell / e.shellMax)); }
      C.put({ x: e.x, y: (grow - 1) * this.head(e.id) * 0.8, z: e.z, yaw: v.yaw, step: e.step, amp: v.amp, act: v.act, hit: e.hit, frost, burn, dead: 0, clock: v.clock, seed: e.uid * 2.39 % 6.28, scale: scaleOf(e.id) });
      // Heavy feet raise dust exactly when they land.
      const foot = Math.floor(e.step * C.perMetre / Math.PI + 0.5);
      if (foot !== v.foot) {
        v.foot = foot;
        if (e.id !== 'morena' && (HEAVY.has(e.id) || e.id === 'knight' || e.id === 'warden')) {
          const big = def.boss ? 1.5 : HEAVY.has(e.id) ? 1.1 : 0.5, sd = (foot % 2 ? 1 : -1) * 0.16 * C.big * scaleOf(e.id), fx0 = e.x + Math.cos(v.yaw) * sd, fz0 = e.z - Math.sin(v.yaw) * sd;
          for (let i = 0; i < (HEAVY.has(e.id) ? 6 : 2); i++) { const a = Math.random() * 6.28, q = big * (0.7 + Math.random()); fx.add(P.Smoke, fx0, 0.12, fz0, Math.cos(a) * q, 0.25, Math.sin(a) * q, this.dirt, 0.6, 0.26 * big, 2.2, 0.6 + Math.random() * 0.3, 2.6); }
          if (e.id === 'king') { fx.shards(fx0, 0.1, fz0, 4, 1.8, 0x4c4438, 0.1); fx.add(P.Ring, fx0, 0.12, fz0, 0, 0, 0, 0x7dff5a, 0.35, 0.4, 2.6, 0.5); }
        } else if (e.id === 'hound' && foot % 2) fx.add(P.Smoke, e.x, 0.1, e.z, -Math.sin(v.yaw) * 1.2, 0.3, -Math.cos(v.yaw) * 1.2, 0x5c5244, 0.5, 0.2, 2, 0.45, 2.4);
      }
      if (gdt > 0) {
        if (burn && Math.random() < 0.18) fx.fire(e.x, this.head(e.id) * (0.3 + Math.random() * 0.4), e.z, 0.3 * def.size, 0xff7a28, 1, 0.4);
        if (frost && Math.random() < 0.06) fx.add(P.Smoke, e.x, 0.4, e.z, 0, 0.2, 0, 0x9fc8e0, 0.8, 0.4, 1.8, 0.9);
        if (e.id === 'ghost' && Math.random() < 0.35) fx.add(P.Soul, e.x - Math.sin(v.yaw) * 0.5 + (Math.random() - 0.5) * 0.6, 0.5 + Math.random() * 0.8, e.z - Math.cos(v.yaw) * 0.5, -Math.sin(v.yaw) * 0.5, 0.2, -Math.cos(v.yaw) * 0.5, 0x58e8d8, 0.5, 0.2, 0.3, 0.9, 0.8);
        if (e.id === 'necro' && (v.act > 0.3 || Math.random() < 0.12)) fx.add(P.Soul, e.x - Math.cos(v.yaw) * 0.55 + (Math.random() - 0.5) * 0.3, C.head * 0.95, e.z + Math.sin(v.yaw) * 0.55, 0, 0.7, 0, 0x8dff5a, 0.9 + v.act, 0.14, 0.4, 0.7, 0.6);
        if (e.id === 'drowned' && Math.random() < 0.09) fx.add(P.Spark, e.x + (Math.random() - 0.5) * 0.7, this.head(e.id) * (0.3 + Math.random() * 0.4), e.z + (Math.random() - 0.5) * 0.5, 0, -0.2, 0, 0x9fe0e8, 0.7, 0.05, 1, 0.5, 0.2, 0, 4);
        if (e.id === 'singer' && Math.random() < 0.2) fx.add(P.Soul, e.x + (Math.random() - 0.5) * 0.9, 0.3 + Math.random() * 1.6, e.z + (Math.random() - 0.5) * 0.7, 0, 0.5, 0, 0x8dffd8, 0.7, 0.13, 0.4, 1, 0.7);
        if (def.cold && Math.random() < (def.boss ? 0.4 : 0.14)) { const w = def.size * 0.9; fx.add(P.Smoke, e.x + (Math.random() - 0.5) * w, this.head(e.id) * Math.random() * 0.8, e.z + (Math.random() - 0.5) * w, 0, -0.35, 0, 0xa8c8dc, 0.55, 0.5, 1.8, 1.1, 0.6); }
        if (e.id === 'morena' && Math.random() < 0.5) { const a = this.clock * 1.6 + Math.random() * 6.28, r = 1.2 + Math.random() * 1.2; fx.add(P.Glow, e.x + Math.cos(a) * r, 0.3 + Math.random() * 3, e.z + Math.sin(a) * r, -Math.sin(a) * 2, 0.4, Math.cos(a) * 2, 0xc8f0ff, 1.3, 0.07, 0.5, 1.3, 0.5); }
        if (e.id === 'king' && Math.random() < 0.3) fx.add(P.Soul, e.x + (Math.random() - 0.5) * 2, 0.2, e.z + (Math.random() - 0.5) * 2, 0, 1.4, 0, 0x8dff5a, 1.1, 0.16, 0.5, 1.4, 0.5);
      }
      // Snow throws every light back, so a glowing crowd needs far less of it there.
      const dull = 1 - 0.6 * Math.min(1, S.snow.value);
      if (burn) S.field.add(e.x, e.z, 1.7, 0xff6a20, 0.45 * dull);
      if (e.id === 'king') S.field.add(e.x, e.z, 6.5, 0x6cff4a, 0.4); else if (e.id === 'necro') S.field.add(e.x, e.z, 3, 0x6cff4a, 0.5 * dull); else if (e.id === 'ghost') S.field.add(e.x, e.z, 2.2, 0x4ae8d8, 0.4 * dull); else if (e.id === 'singer') S.field.add(e.x, e.z, 3, 0x5cffc8, 0.4 * dull); else if (e.id === 'jotun' || e.id === 'morena') S.field.add(e.x, e.z, 6, 0x6cc8ff, 0.35);
      const k = Math.max(0, e.hp / e.max);
      const ice = e.shell > 0 ? e.shell / e.shellMax : 0;
      // The small fry show their health only while they are being hit: a crowd of bars hides the crowd.
      const stout = def.hp >= 200, now = e.hp + e.shell; if (now < v.hp - 0.01) v.bar = 1.2; else v.bar -= gdt; v.hp = now;
      if ((k < 0.995 || (ice > 0 && ice < 0.995)) && !def.boss && (stout || v.bar > 0) && n < 300) { const size = stout ? 0.75 + def.size * 0.35 : 0.72; B.a.setXYZW(n, e.x, this.head(e.id) + 0.32, e.z, size); B.b.setXYZW(n++, k, stout ? 0.17 : 0.12, Math.min(1, k + e.hit * 0.08), ice); }
    }
    for (const c of this.corpses) {
      const g = GAITS[body(c.id)], was = c.t; c.t += gdt;
      // A blow at the gate: up, down, and only then the light goes out of them.
      const hold = c.strike ? 0.42 : 0, act = c.strike ? Math.min(2, 1 + c.t / 0.42) : 0, q = Math.max(0, c.t - hold) / (c.strike ? 0.9 : g.lasts);
      if (c.strike && was < 0.1 && c.t >= 0.1) { const y = this.head(c.id) * 0.55, x = c.x + Math.sin(c.yaw) * 0.9, z = c.z + Math.cos(c.yaw) * 0.9; fx.sparks(x, y, z, 14, 4.5, 0xffb070, 2.8, 0.5); fx.shards(x, y, z, 8, 3.2, 0x6b4a30, 0.14); fx.add(P.Flare, x, y, z, 0, 0, 0, 0xffc890, 1.6, 0.9, 1.3, 0.16); }
      const hits = (at: number) => was / g.lasts < at && c.t / g.lasts >= at && !c.strike;
      if ((c.id === 'knight' || c.id === 'warden') && hits(0.4)) { for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; fx.add(P.Smoke, c.x - Math.sin(c.yaw), 0.15, c.z - Math.cos(c.yaw), Math.cos(a) * 1.8, 0.3, Math.sin(a) * 1.8, this.dirt, 0.7, 0.35, 2.2, 0.8, 2.6); } fx.sparks(c.x - Math.sin(c.yaw), 0.2, c.z - Math.cos(c.yaw), 5, 2.4, 0xffe0b0, 2, 0.3); }
      if (c.id === 'king' && hits(0.16)) { fx.add(P.Ring, c.x, 0.14, c.z, 0, 0, 0, 0xffd070, 1.2, 0.8, 5, 0.9); fx.smoke(c.x, 0.2, c.z, 10, 2.2, 0x6a5c4a, 1.4, 0.4); }
      if (c.id === 'king' && hits(0.44)) { fx.blast(c.x, 1.6, c.z, 3, 0x9dff6a, 0x243020); fx.shards(c.x, 2, c.z, 26, 6, 0xd8a040, 0.16, 1.4); S.flash(c.x, c.z, 0xc8ff9a, 3, 14, 1.6); S.shake(0.2); }
      if (q < 1) this.crowds[c.id].put({ x: c.x, y: 0, z: c.z, yaw: c.yaw, step: c.step, amp: c.amp * Math.max(0, 1 - q * 5), act, hit: 0, frost: c.frost, burn: c.burn * 0.4, dead: q > 0 ? Math.max(0.001, q) : 0, clock: c.clock + c.t, seed: c.seed, scale: scaleOf(c.id) });
      else c.t = 99;
    }
    this.corpses = this.corpses.filter(c => c.t < 99);
    this.swarms.shell?.end(); this.ice.end(sim, gdt);
    B.geo.instanceCount = n; B.a.needsUpdate = B.b.needsUpdate = true;
  }

  private drawTowers(sim: Sim | null, dt: number, gdt: number) {
    const S = this.stage, t = this.clock, near = (a: number, b: number, k: number) => a + (b - a) * (1 - Math.exp(-dt * k));
    if (sim) for (const v of this.towers.values()) {
      const w = v.tw, k = kit(v.id), sel = this.at.open === w.spot ? 1 : this.at.hover === w.spot ? 0.7 : this.at.mates.includes(w.spot) ? 0.9 : 0;
      v.born = Math.min(9, v.born + dt * (v.born < 3.6 ? 5.2 : 40)); v.kick = Math.max(0, v.kick - dt * 5);
      v.hot = near(v.hot, w.chained > 0 ? 0 : w.hot, 7); v.chained = near(v.chained, w.chained > 0 ? 1 : 0, 6);
      let d = w.yaw - v.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); v.yaw += d * (1 - Math.exp(-dt * 16));
      const every = TOWERS[v.id].every, wait = Math.max(0, Math.min(1, w.cd / every)), free = 1 - v.chained;
      v.idle = v.kick > 0.05 ? 0 : v.idle + gdt;
      const busy = v.idle < Math.max(1.4, every * 1.3), u01 = busy ? 1 - wait : 0;
      v.charge = near(v.charge, u01 * u01 * free, 18);
      if (v.born > 3.6 && v.pop < 1) v.pop = Math.min(1, v.pop + dt * 2.6);
      const pop = v.pop > 0 && v.pop < 1 ? Math.sin(v.pop * 9.4) * (1 - v.pop) * 0.09 : 0, size = 1 + (w.level - 1) * 0.07;
      v.group.scale.set(size * (1 - pop * 0.5), size * (1 + pop), size * (1 - pop * 0.5));
      v.spin += dt * (0.5 + v.charge * 3.2 + v.hot * 4) * free;
      v.jaw += ((v.id !== 'dragon' ? 0 : busy ? 0.4 + Math.sin(t * 31) * 0.025 : 0.1 + Math.sin(t * 1.1) * 0.05) * free - v.jaw) * (1 - Math.exp(-dt * 12));
      for (const m of v.group.children) { const u = m.userData; u.hot = v.hot; u.ch = v.chained; u.born = v.born; u.sel = sel; u.charge = v.charge; u.spin = v.spin; u.jaw = v.jaw; u.pull = !busy ? 1 : wait > 0.82 ? 0 : Math.min(1, (0.82 - wait) / 0.55); }
      if (v.head) {
        if (v.id === 'ballista') {
          // Kicks hard, then the winch hauls it home.
          const back = v.kick * 0.34, look = busy ? 0 : Math.sin(t * 0.4 + w.x) * 0.35;
          v.head.rotation.set(-v.kick * 0.09, v.yaw + look, 0, 'YXZ'); v.head.position.x = -Math.sin(v.yaw) * back; v.head.position.z = -Math.cos(v.yaw) * back;
        } else {
          // The beast breathes, looks about when bored, and leans into its fire.
          const rest = busy ? 0 : 1;
          v.head.rotation.set((busy ? 0.1 + Math.sin(t * 23) * 0.012 : Math.sin(t * 1.1) * 0.035) * free + v.chained * 0.18, v.yaw + (Math.sin(t * 0.5 + w.x) * 0.5 * rest + (busy ? Math.sin(t * 5) * 0.1 : 0)) * free, Math.sin(t * 0.7) * 0.04 * rest, 'YXZ');
          v.head.scale.setScalar(1 + Math.sin(t * 1.1) * 0.012 * rest + (busy ? 0.03 : 0));
        }
      }
      if (v.float) {
        const at = k.float![1] + 0.12 + Math.sin(t * 1.6 + w.x) * 0.06 * free - v.chained * 0.25, f = v.float;
        if (v.id === 'thunder') { const lift = v.charge * 0.75, slam = v.kick; f.position.y = at + lift * (1 - slam) - slam * 0.62; f.rotation.set(0, f.rotation.y + dt * (0.5 + v.charge * 5) * free, Math.sin(t * 34) * 0.02 * v.charge); f.scale.setScalar(1 + v.charge * 0.06); }
        else if (v.id === 'comet') { f.position.y = at; f.rotation.y += dt * (0.6 + v.charge * 2) * free; f.scale.setScalar(Math.max(0.12, (1 - v.kick) * (0.55 + 0.45 * (busy ? 1 - wait : 1)) + v.charge * 0.1)); }
        else {
          const cold = v.id === 'ice' || v.id === 'winter';
          f.position.y = at + (cold ? v.charge * 0.32 - v.kick * 0.3 : v.charge * 0.08); f.rotation.y += dt * (0.6 + v.hot * 3 + v.charge * (cold ? 5 : 2.4) + v.kick * 6) * free;
          f.scale.set(1 + v.kick * 0.2 - v.charge * 0.05, 1 - v.kick * 0.12 + v.charge * 0.07, 1 + v.kick * 0.2 - v.charge * 0.05);
        }
      }
      if (v.id === 'steam') { const sh = Math.sin(t * 57) * 0.012 * v.charge * v.charge; v.body.scale.set(1 + v.charge * 0.05 - v.kick * 0.03, 1 + v.charge * 0.03 - v.kick * 0.13, 1 + v.charge * 0.05 - v.kick * 0.03); v.body.position.x = sh; v.body.rotation.z = sh * 0.6; }
      if (v.id === 'fire') v.body.scale.set(1 + v.kick * 0.03, 1 - v.kick * 0.05, 1 + v.kick * 0.03);
      if (k.archers && v.born > 2) {
        const [y, r] = k.archers, n = v.id === 'arrow' ? v.level : 3, s = size;
        for (let i = 0; i < n; i++) {
          const a = n === 1 ? 0 : i / n * 6.283 + 0.7, q = n === 1 ? 0 : r, late = i * 0.07, draw = busy ? Math.min(1, Math.max(0, 1 - wait - late) / (1 - late)) : 1;
          this.crowds.archer.put({ x: w.x + Math.cos(a) * q * s, y: (y + 0.12) * s, z: w.z + Math.sin(a) * q * s, yaw: v.yaw + (busy ? 0 : Math.sin(t * 0.45 + i * 2.3) * 0.7), step: 0, amp: Math.max(0, 1 - Math.max(0, v.idle - 1.2) * 2), act: 0, hit: 0, frost: v.id === 'shard' ? 0.25 : 0, burn: v.hot * 0.3, dead: 0, clock: t, seed: i * 2.1 + w.x, draw });
        }
      }
      const l = LIGHT[v.id]!; S.field.add(w.x, w.z, l[0] * (1 + v.hot * 0.5), v.hot > 0.1 ? 0xffa040 : TOWERS[v.id].color, (l[1] * 0.75 + v.kick * 0.1 + v.hot * 0.12) * (1 - v.chained * 0.8) * Math.min(1, Math.max(0, v.born)));
      if (gdt > 0 && !w.chained) {
        const R = Math.random();
        if (v.id === 'fire' && R < 0.3 + v.charge * 0.3) this.fx.fire(w.x + (Math.random() - 0.5) * 0.4, 2.6, w.z + (Math.random() - 0.5) * 0.4, 0.42 + v.charge * 0.16, 0xff7a28, 1.05 + v.charge * 0.3, 0.6);
        if (v.id === 'dragon' && !busy && R < 0.05) this.fx.add(P.Smoke, w.x + Math.sin(v.yaw) * 1.1, 2.8, w.z + Math.cos(v.yaw) * 1.1, Math.sin(v.yaw) * 0.5, 0.5, Math.cos(v.yaw) * 0.5, 0x3a3230, 0.8, 0.16, 2.4, 1.1, 1);
        if ((v.id === 'ice' || v.id === 'winter') && R < 0.05 + v.charge * 0.35) { const a = Math.random() * 6.28, q = 1.5 + Math.random(), l = 0.55; this.fx.add(P.Glow, w.x + Math.cos(a) * q, 1.2 + Math.random() * 1.6, w.z + Math.sin(a) * q, -Math.cos(a) * q / l, 0.6, -Math.sin(a) * q / l, 0x9fe0ff, 1.4, 0.06, 0.6, l, 0.05); }
        if (v.id === 'comet' && R < 0.1 + v.charge * 0.5) { const a = Math.random() * 6.28; this.fx.add(P.Soul, w.x + Math.cos(a) * 1.1, 1.7, w.z + Math.sin(a) * 1.1, -Math.cos(a) * 1.2, 1.7, -Math.sin(a) * 1.2, 0xff8ad0, 1.3, 0.13, 0.4, 0.7, 0.6); }
        if (v.id === 'aurora' && R < 0.12) { const a = t * 1.3 + Math.random() * 6.28; this.fx.add(P.Soul, w.x + Math.cos(a) * 0.8, 1.4, w.z + Math.sin(a) * 0.8, 0, 1.1, 0, Math.random() < 0.5 ? 0x7dffd0 : 0x9fb4ff, 0.8, 0.2, 0.5, 1.6, 0.4); }
        if (v.id === 'steam' && R < 0.05 + v.charge * 0.3) this.fx.add(P.Smoke, w.x, 2.9, w.z, 0.2, 1.1, 0, 0xaab2ba, 0.7, 0.3, 2.6, 1.5, 0.8);
        if ((v.id === 'bolt' || v.id === 'thunder' || v.id === 'spark') && R < 0.03 + v.charge * v.charge * 0.16) { const a = Math.random() * 6.28; this.rib.lightning([w.x, MUZZLE[v.id], w.z], [w.x + Math.cos(a) * 0.9, MUZZLE[v.id] - 0.9, w.z + Math.sin(a) * 0.9], 0xb79bff, 0.1, 0.5); }
        if (v.hot > 0.3 && R < 0.4) { const a = Math.random() * 6.28; this.fx.add(P.Glow, w.x + Math.cos(a) * 1.1, 0.3, w.z + Math.sin(a) * 1.1, 0, 2.4 + Math.random() * 2, 0, 0xffb050, 2, 0.07, 0.3, 0.9, 0.6); }
      }
      if (w.chained > 0 && Math.random() < 0.3) { const a = t * 2 + Math.random() * 6.28, y = 0.4 + Math.random() * 2.2; this.rib.add(w.x + Math.cos(a) * 1.15, y, w.z + Math.sin(a) * 1.15, w.x + Math.cos(a + 0.9) * 1.15, y + 0.3, w.z + Math.sin(a + 0.9) * 1.15, 0.16, 0x8dff5a, 1.8, 0.5); }
    }
    // What a tower would look like here.
    const g = this.at.ghost;
    if (this.ghost && (!g || g.id !== this.ghost.id)) { this.root.remove(this.ghost.g); this.ghost = null; }
    if (g) {
      if (!this.ghost) { const a = this.assemble(g.id, 1); for (const m of a.group.children) { m.userData.ghost = 1; m.castShadow = false; } this.root.add(a.group); this.ghost = { id: g.id, g: a.group }; }
      const [x, z] = this.field.spots[g.spot]; this.ghost.g.position.set(x, 0.02, z); this.ghost.g.rotation.y = Math.sin(t * 0.8) * 0.1;
    }
  }

  /** Walls rise and tremble, friendly spirits walk, stones fall, and a spell in hand shows where it will land. */
  private drawMagic(sim: Sim | null, dt: number, gdt: number) {
    const { fx, stage: S } = this;
    for (const o of this.walls.values()) {
      o.t += gdt;
      const left = o.w.life - o.w.t, up = Math.min(1, o.t / 0.32), pressed = !!sim?.enemies.some(e => e.wall), shake = pressed ? 0.018 : 0, end = left < 1.6 ? (1.6 - left) * 0.02 : 0;
      o.m.position.y = 0.95 - (1 - up) ** 3 * 3 + Math.sin(Math.min(1, o.t * 2) * Math.PI) * 0.06; o.m.rotation.z = (shake + end) * Math.sin(this.clock * 47);
      if (gdt > 0 && (pressed || left < 1.6) && Math.random() < 0.2) { const u = (Math.random() - 0.5) * 3; fx.shards(o.w.x + Math.cos(o.w.yaw) * u, 1.4, o.w.z - Math.sin(o.w.yaw) * u, 1, 1.4, 0x8a8c94, 0.09); }
      S.field.add(o.w.x, o.w.z, 3.2, 0x7fe8d0, 0.4);
    }
    if (sim) for (const s of sim.spirits) {
      const grow = Math.min(1, s.t * 3) * Math.min(1, s.left);
      this.crowds.ghost.put({ x: s.x, y: 0.05 + (grow - 1) * 0.8, z: s.z, yaw: s.yaw, step: s.t * 2, amp: 1, act: 0, hit: 0.35, frost: 0.9, burn: 0, dead: 0, clock: this.clock, seed: s.uid, scale: 0.95 });
      if (gdt > 0 && Math.random() < 0.7) fx.add(P.Soul, s.x + (Math.random() - 0.5) * 0.7, 0.3 + Math.random() * 1.2, s.z + (Math.random() - 0.5) * 0.7, 0, 0.6, 0, 0xffe6a8, 1.4, 0.2, 0.4, 0.8, 0.6);
      S.field.add(s.x, s.z, 3.2, 0xffe2a0, 0.9 * grow);
    }
    const sp = this.at.spell, wall = sp?.id === 'wall';
    if (wall && !this.shade) { this.shade = new THREE.Mesh(this.models.bulwark.geometry, this.mat('bulwark')); this.shade.userData = { born: 9, ghost: 1 }; this.root.add(this.shade); }
    if (this.shade) { this.shade.visible = wall; if (sp) { this.shade.position.set(sp.x, 0.95, sp.z); this.shade.rotation.y = sp.yaw; } }
    if (sp?.id === 'rain' && Math.random() < dt * 24) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 2.6; fx.add(P.Glow, sp.x + Math.cos(a) * r, 0.2, sp.z + Math.sin(a) * r, 0, 1.4, 0, 0xff8a3a, 1.4, 0.07, 0.4, 0.8, 0.4); }
  }

  private gone = 0; private running = false; private pace = 1;
  private drawShots(sim: Sim | null) {
    const W = this.swarms, { fx, rib, stage: S } = this;
    for (const k in W) if (k !== 'shell') W[k as keyof typeof W]!.begin();
    if (sim) for (const s of sim.shots) {
      if (s.t < 0) continue;
      const dx = s.x - s.px, dy = s.y - s.py, dz = s.z - s.pz, go = dx || dy || dz, id = s.tower.id;
      if (s.kind === 'pot') { W.pot.put(s.x, s.y, s.z, dx, dy, dz, 1, s.t * 9); if (go && Math.random() < 0.6) fx.fire(s.x, s.y, s.z, 0.22, 0xff7a28, 1.1, 0.35); S.field.add(s.x, s.z, 2.2, 0xff7a28, 0.5); }
      else if (s.kind === 'comet') { W.meteor.put(s.x, s.y, s.z, dx, dy, dz, 1.15, s.t * 5); if (go) { rib.add(s.px, s.py, s.pz, s.x, s.y, s.z, 0.9, 0xff8ad0, 1.2, 0.4); fx.fire(s.x, s.y, s.z, 0.5, 0xff78b0, 1.1, 0.45); } S.field.add(s.tx, s.tz, 3.4, 0xff8ad0, 0.8 * Math.min(1, s.t / s.life)); }
      else if (s.kind === 'pierce') { W.dart.put(s.x, s.y, s.z, dx, dy, dz, 1.5); if (go) rib.add(s.px, s.py, s.pz, s.x, s.y, s.z, 0.26, 0xffe2b0, 0.9, 0.3); }
      else { W.arrow.put(s.x, s.y, s.z, dx, dy, dz, 1); if (go) rib.add(s.px, s.py, s.pz, s.x, s.y, s.z, id === 'arrow' ? 0.05 : 0.11, s.tower.hot ? 0xffb050 : TOWERS[id].color, id === 'arrow' ? 0.7 : 1.7, 0.2); }
    }
    const fallen = this.gone; this.gone = this.clock;
    const step = this.running ? this.clock - fallen : 0;
    for (const s of this.stones) {
      const k0 = 1 - s.t / s.life; s.t += step * this.pace; const k = Math.max(0, 1 - s.t / s.life), at = (q: number): [number, number, number] => [s.x + s.dx * q, 0.3 + 15 * q, s.z + s.dz * q], a = at(k0), b = at(k);
      W.brand.put(b[0], b[1], b[2], -s.dx, -15, -s.dz, s.big, s.t * 6);
      if (step) { rib.add(...a, ...b, 0.8, 0xff7a2a, 1.3, 0.38); fx.fire(b[0], b[1], b[2], 0.5, 0xff6a1e, 1.2, 0.45); }
      S.field.add(s.x, s.z, 2.6, 0xff7a2a, (1 - k) * 0.9);
    }
    this.stones = this.stones.filter(s => s.t < s.life);
    for (const k in W) if (k !== 'shell') W[k as keyof typeof W]!.end();
    for (const id in this.crowds) this.crowds[id as EnemyId].end();
  }

  private readonly c = new THREE.Color();
  private drawMarks(sim: Sim | null, dt: number) {
    const A = this.at, r = A.range, t = this.clock;
    this.rangeA += ((r ? 1 : 0) - this.rangeA) * (1 - Math.exp(-dt * 14));
    if (r) { const u = this.uRange.value; u.x = r.x; u.y = r.z; u.z += (r.r - u.z) * (1 - Math.exp(-dt * 18)); this.uNext.value = r.next ?? -9; this.uRangeCol.value.setHex(r.color); } else if (this.rangeA < 0.02) this.uRange.value.z = 0;
    this.uRange.value.w = this.rangeA;
    this.route.update(dt, this.fx);
    this.field.spots.forEach((_, i) => {
      const tw = sim?.at(i), mate = A.mates.includes(i), on = A.hover === i || A.open === i;
      let gain = 0, plus = 0;
      if (sim && sim.state === 'play') {
        if (mate) { gain = 0.75 + Math.sin(t * 5) * 0.2 + (on ? 0.6 : 0); this.c.setHex(0xffc860); }
        else if (!tw && !A.mates.length && A.empty) { gain = on ? 1 : 0.3 + Math.sin(t * 1.8 + i) * 0.06; plus = 1.1; this.c.setHex(on ? 0xffd890 : RUNE); }
        else if (tw && on) { gain = 0.5; this.c.setHex(RUNE); }
      }
      this.runes.setXYZW(i, this.c.r * gain, this.c.g * gain, this.c.b * gain, plus);
    });
    this.runes.needsUpdate = true;
  }

  /** Middle of a tower on the screen, for menus. */
  onScreen(spot: number, h = 1.2) { const [x, z] = this.field.spots[spot]; return this.stage.project(x, h, z); }
}

