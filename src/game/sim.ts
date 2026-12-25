import { BELL, BREAK, BURST, CHAINS, COST, CROWN, HEART, HORN, ICE, LAMP, MELT, MIRROR, PEAL, PEARL, SCALE, SONG, STOMP, WINTER, RAIN, TOLL, type SpellId, SPELLS, WALL, type BaseId, EARLY_GOLD, type Element, ENEMIES, type EnemyId, isBase, merged, MERGE_COST, type MergeId, PARENTS, POWER, REACH, SELL, type TowerId, TOWERS, upgradeCost, waveBonus } from './data';
import type { Level } from './levels';
import { FIELDS, type Field } from './path';

export interface Enemy {
  uid: number; id: EnemyId; road: number; d: number; lane: number; hp: number; max: number; x: number; z: number; yaw: number;
  slow: number; slowT: number; hold: number; burn: number; burnT: number; /** Killed while marked: bursts into ice. */ brittle: number;
  /** Metres of throw-back still to travel. */ push: number;
  dead: boolean; t: number; cast: number; step: number; hit: number; stage: number; stun: number; worth: boolean; /** No song helps it before this moment. */ sung: number; /** Held up by a wall or open water. */ wall: boolean; /** Ice shell left, and how much there was. */ shell: number; shellMax: number; /** Swims below the ice, out of reach. */ under: boolean;
}
export interface Tower { uid: number; id: TowerId; spot: number; x: number; z: number; level: number; cd: number; yaw: number; spent: number; chained: number; hot: number; kills: number; /** Attacks so far. */ n: number }
export interface Shot { uid: number; kind: 'arrow' | 'pitch' | 'shard' | 'spark' | 'pot' | 'comet' | 'pierce'; x: number; y: number; z: number; px: number; py: number; pz: number; tx: number; tz: number; from: [number, number, number]; target: Enemy | null; t: number; life: number; dmg: number; tower: Tower; hits?: Set<number>; dx: number; dz: number; dead: boolean }
/** A wall across the road: `at` is its distance along each road, or null where it does not stand. */
export interface Wall { uid: number; x: number; z: number; yaw: number; at: (number | null)[]; t: number; life: number }
/** A patch of thin ice: strength left, and how long the water has been open (0 when frozen). */
export interface Ice { i: number; x: number; z: number; r: number; hp: number; max: number; open: number; broken: number }
/** A soul on our side, walking back along the road. */
export interface Spirit { uid: number; road: number; d: number; left: number; x: number; z: number; yaw: number; t: number; hits: Set<number> }
/** What is left of a spell: seconds to the next charge and charges in hand. */
export interface Magic { id: SpellId; wait: number; full: number; n: number; max: number }
export interface Pool { x: number; z: number; r: number; dps: number; t: number; life: number }

/** Things that happened during a step, for sound and pictures. The rules never look at them. */
export type Ev =
  | { k: 'shot' | 'pulse' | 'freeze' | 'burst' | 'ring'; tw: Tower }
  | { k: 'chain' | 'beam'; tw: Tower; pts: [number, number][] }
  | { k: 'cone'; tw: Tower }
  | { k: 'strike'; tw: Tower; x: number; z: number; r: number }
  | { k: 'boom'; x: number; z: number; r: number; from: Shot['kind'] | 'ice' | 'rain' }
  | { k: 'hit'; e: Enemy; el: Element }
  | { k: 'die' | 'spawn' | 'raise' | 'leak'; e: Enemy }
  | { k: 'cast' | 'roar'; e: Enemy }
  | { k: 'chained' | 'freed' | 'super'; tw: Tower }
  | { k: 'build' | 'upgrade' | 'merge' | 'sell'; tw: Tower }
  | { k: 'cast_rain'; x: number; z: number } | { k: 'fall'; x: number; z: number; t: number } | { k: 'wall' | 'crumble'; w: Wall } | { k: 'spirit'; s: Spirit } | { k: 'saved' | 'bound'; e: Enemy } | { k: 'charged'; id: SpellId }
  | { k: 'crack' | 'break' | 'freeze_over'; ice: Ice } | { k: 'sink' | 'unshell' | 'shelled' | 'song' | 'healed' | 'dive' | 'surface'; e: Enemy } | { k: 'scale'; x: number; z: number } | { k: 'gale' }
  | { k: 'wave'; n: number } | { k: 'cleared'; n: number; gold: number } | { k: 'bell' } | { k: 'ready' } | { k: 'win' } | { k: 'lose' };

const TOP: Record<string, number> = { arrow: 3.3, pitch: 3.3, shard: 3.3, spark: 3.3, ballista: 2.9, fire: 3, comet: 3.9 };
const FLAT = ['king', 'brute', 'maw', 'golem', 'jotun', 'morena'];

export class Sim {
  gold: number; lives: number; wave = 0; rest = 20; soul = 0; bell = 0; time = 0;
  state: 'play' | 'won' | 'lost' = 'play';
  enemies: Enemy[] = []; towers: Tower[] = []; shots: Shot[] = []; pools: Pool[] = []; walls: Wall[] = []; spirits: Spirit[] = []; magic: Magic[] = []; ice: Ice[] = []; events: Ev[] = [];
  kills = 0; merges = 0; rings = 0; leaked = 0; casts = 0;
  /** What each kind of enemy has taken from the gate. */
  readonly toll: Partial<Record<EnemyId, number>> = {};
  private uid = 1; private queue: { at: number; id: EnemyId; road: number }[] = []; private clock = 0;
  private later: { at: number; fn: () => void }[] = [];
  private readonly rnd: () => number;

  readonly field: Field; readonly full: number; readonly need: number; readonly hold: number;
  private readonly income: number; private cloud = 12; private bind = CROWN.every; private savedAt = 0; private gale = 12; private scaleAt = 0; private readonly mergeAt: number;

  constructor(readonly level: Level, readonly perks: ReadonlySet<string> = new Set(), seed = (Math.random() * 1e9) | 0) {
    const has = (k: string) => perks.has(k);
    this.field = FIELDS[level.field - 1];
    this.ice = this.field.ice.map((p, i) => ({ i, x: p.x, z: p.z, r: p.r, hp: 1, max: 1, open: 0, broken: 0 }));
    for (const c of this.ice) this.refreeze(c);
    this.gold = level.start + (has('fort1') ? 40 : 0);
    this.full = this.lives = level.lives + (has('fort2') ? 8 : 0);
    this.mergeAt = has('fort3') ? 70 : MERGE_COST;
    this.income = level.gold * (has('fort4') ? 1.1 : 1);
    this.need = BELL.need * (has('bell1') ? 0.75 : 1); this.hold = BELL.hold + (has('bell2') ? 3 : 0);
    this.magic = level.spells.map(id => { const full = SPELLS[id].wait * (has('magic1') ? 0.8 : 1), max = has('magic4') ? 2 : 1; return { id, wait: full, full, n: max, max }; });
    if (has('bell4') && level.bell) this.soul = this.need;
    this.rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  // ---------------------------------------------------------------- player's actions
  at(spot: number) { return this.towers.find(t => t.spot === spot) ?? null; }
  get waves() { return this.level.waves.length; }
  /** What the next wave brings. */
  get next() { return this.level.waves[this.wave] ?? []; }
  get resting() { return this.state === 'play' && this.wave < this.waves && !this.queue.length; }

  /** Who is still to come or still walking in this wave. */
  get remaining() {
    const n: Partial<Record<EnemyId, number>> = {};
    for (const q of [...this.queue, ...this.enemies.filter(e => !e.dead)]) n[q.id] = (n[q.id] ?? 0) + 1;
    return n;
  }
  /** Gold for calling the next wave right now. */
  get early() { return this.wave ? Math.round(Math.max(0, this.rest) * EARLY_GOLD * (this.perks.has('glass') ? 3 : 1)) : 0; }
  /** The smith's ring pays for the first one. */
  get gifted() { return !this.merges && this.perks.has('ring'); }
  get mergeCost() { return this.gifted ? 0 : this.mergeAt; }
  /** Damage of magic keeps up with the waves, a little behind their health. */
  private might(dmg: number) { return dmg * this.level.hp * (1 + this.level.grow * (Math.max(1, this.wave) - 1) * 0.6); }

  build(spot: number, id: BaseId) {
    if (this.state !== 'play' || this.at(spot) || this.gold < COST[id] || !this.level.towers.includes(id)) return null;
    this.gold -= COST[id];
    const [x, z] = this.field.spots[spot], t: Tower = { uid: this.uid++, id, spot, x, z, level: 1, cd: 0.3, yaw: 0, spent: COST[id], chained: 0, hot: 0, kills: 0, n: 0 };
    this.towers.push(t);
    this.events.push({ k: 'build', tw: t });
    return t;
  }
  /** Price of the next level of a tower, or null when there is none here. */
  upgradePrice(t: { id: TowerId; level: number }) { return t.level >= this.level.top ? null : upgradeCost(t.id, t.level); }
  upgrade(t: Tower) {
    const c = this.upgradePrice(t);
    if (this.state !== 'play' || c === null || this.gold < c) return false;
    this.gold -= c; t.spent += c; t.level++;
    this.events.push({ k: 'upgrade', tw: t });
    return true;
  }
  sellPrice(t: Tower) { return Math.round(t.spent * (this.perks.has('ring') ? 1 : SELL)); }
  sell(t: Tower) {
    if (this.state !== 'play') return;
    this.gold += this.sellPrice(t);
    this.drop(t);
    this.events.push({ k: 'sell', tw: t });
  }
  /** What `a` moved into `b` would become, and at which level. */
  preview(a: Tower, b: Tower): { id: MergeId; level: number } | null {
    const id = a === b ? null : merged(a.id, b.id);
    return id && { id, level: Math.max(1, Math.floor((a.level + b.level) / 2)) };
  }
  /** `a` leaves its spot and joins `b`. */
  merge(a: Tower, b: Tower) {
    const p = this.preview(a, b);
    if (this.state !== 'play' || !p || this.gold < this.mergeCost) return false;
    const cost = this.mergeCost;
    this.gold -= cost;
    this.drop(a);
    Object.assign(b, { id: p.id, level: p.level, spent: a.spent + b.spent + cost, cd: 0.4, kills: a.kills + b.kills });
    this.merges++;
    this.events.push({ k: 'merge', tw: b });
    return true;
  }
  private drop(t: Tower) { this.towers.splice(this.towers.indexOf(t), 1); }

  callWave() {
    if (!this.resting) return;
    this.gold += this.early;
    if (this.wave && this.rest > 2 && this.perks.has('glass')) this.fill(this.need * 0.1);
    this.nextWave();
  }
  private nextWave() {
    this.wave++; this.clock = 0; this.rest = BREAK;
    for (const p of this.level.waves[this.wave - 1]) for (let i = 0; i < p.n; i++) this.queue.push({ at: p.at + i * p.gap, id: p.id, road: p.road ?? 0 });
    this.queue.sort((a, b) => a.at - b.at);
    this.events.push({ k: 'wave', n: this.wave });
  }

  ring() {
    if (this.state !== 'play' || !this.level.bell || this.soul < this.need || this.bell > 0) return false;
    this.soul = 0; this.bell = this.hold; this.rings++;
    this.events.push({ k: 'bell' });
    for (const t of this.towers) if (t.chained > 0) { t.chained = 0; this.events.push({ k: 'freed', tw: t }); }
    for (const e of this.enemies) this.unshell(e);
    if (this.perks.has('bell3')) { for (const e of this.enemies) e.stun = Math.max(e.stun, ENEMIES[e.id].boss ? 0.7 : 3); this.later.push({ at: this.time + 0.2, fn: () => { for (const e of [...this.enemies]) if (!e.dead) this.hurt(e, this.might(PEAL), 'phys', null); } }); }
    // Merged towers answer one after another, so every super gets its own moment.
    this.towers.filter(t => !isBase(t.id)).forEach((t, i) => this.later.push({ at: this.time + 0.35 + i * 0.28, fn: () => this.super(t) }));
    return true;
  }

  // ---------------------------------------------------------------- magic
  spell(id: SpellId) { return this.magic.find(m => m.id === id); }
  /** Where a spell would land: a wall always finds the road by itself. */
  target(id: SpellId, x: number, z: number) {
    if (id === 'rain') return { x, z, yaw: 0, at: [] as (number | null)[] };
    const p = { x: 0, z: 0, yaw: 0 }, best = { x: 0, z: 0, yaw: 0, far: 1e9 };
    for (const r of this.field.roads) for (let d = 3; d < r.length - 2.5; d += 0.4) { r.at(d, 0, p); const far = Math.hypot(p.x - x, p.z - z); if (far < best.far) Object.assign(best, p, { far }); }
    const at = this.field.roads.map(r => { let far = 1.1, w: number | null = null; for (let d = 0; d < r.length; d += 0.2) { r.at(d, 0, p); const q = Math.hypot(p.x - best.x, p.z - best.z); if (q < far) { far = q; w = d; } } return w; });
    return { x: best.x, z: best.z, yaw: best.yaw, at };
  }
  cast(id: SpellId, x: number, z: number) {
    const m = this.spell(id);
    if (this.state !== 'play' || !m || !m.n || !this.wave) return false;
    m.n--; this.casts++;
    const q = this.target(id, x, z);
    if (id === 'wall') {
      const w: Wall = { uid: this.uid++, x: q.x, z: q.z, yaw: q.yaw, at: q.at, t: 0, life: WALL.life + (this.perks.has('magic3') ? 3 : 0) };
      this.walls.push(w); this.events.push({ k: 'wall', w });
      return true;
    }
    this.events.push({ k: 'cast_rain', x, z });
    const n = this.perks.has('magic2') ? 8 : RAIN.stones, dmg = this.might(RAIN.dmg);
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + this.rnd(), r = i ? Math.sqrt(i / n) * SPELLS.rain.r * 0.68 : 0, sx = x + Math.cos(a) * r, sz = z + Math.sin(a) * r, at = this.time + 0.15 + i * 0.17;
      this.later.push({ at, fn: () => this.events.push({ k: 'fall', x: sx, z: sz, t: RAIN.fall }) });
      this.later.push({ at: at + RAIN.fall, fn: () => {
        this.events.push({ k: 'boom', x: sx, z: sz, r: RAIN.r, from: 'rain' });
        for (const e of this.near(sx, sz, RAIN.r)) { this.ignite(e, dmg * 0.2, 3); this.hurt(e, dmg, 'fire', null); }
      } });
    }
    return true;
  }
  private runMagic(dt: number) {
    if (this.wave) for (const m of this.magic) if (m.n < m.max && (m.wait -= dt) <= 0) { m.n++; m.wait = m.full; this.events.push({ k: 'charged', id: m.id }); }
    for (const w of this.walls) if ((w.t += dt) >= w.life) this.events.push({ k: 'crumble', w });
    this.walls = this.walls.filter(w => w.t < w.life);
    for (const s of this.spirits) {
      s.t += dt;
      if (s.t < 0.6) continue;
      const v = Math.min(s.left, LAMP.speed * dt); s.d -= v; s.left -= v;
      this.field.roads[s.road].at(Math.max(0, s.d), 0, s); s.yaw += Math.PI;
      for (const e of this.near(s.x, s.z, 1.15)) if (!s.hits.has(e.uid)) { s.hits.add(e.uid); this.hurt(e, this.might(LAMP.dmg), 'fire', null); }
    }
    this.spirits = this.spirits.filter(s => s.left > 0.01 && s.d > 0);
    if (this.perks.has('mirror') && this.enemies.length && (this.gale -= dt) <= 0) { this.gale = MIRROR.every; this.events.push({ k: 'gale' }); for (const e of this.enemies) this.chill(e, MIRROR.slow, MIRROR.for); }
    if (this.perks.has('crown') && this.enemies.length && (this.bind -= dt) <= 0) {
      const e = this.enemies.filter(e => !e.dead && e.stun <= 0 && e.d > 2).reduce<Enemy | null>((a, b) => !a || b.hp > a.hp ? b : a, null);
      if (e) { this.bind = CROWN.every; e.stun = ENEMIES[e.id].boss ? CROWN.boss : CROWN.hold; this.events.push({ k: 'bound', e }); }
    }
  }
  private fill(n: number) { if (!this.level.bell || (this.bell > 0 && !this.perks.has('bell4')) || this.soul >= this.need) return; this.soul = Math.min(this.need, this.soul + n); if (this.soul >= this.need) this.events.push({ k: 'ready' }); }

  // ---------------------------------------------------------------- step
  step(dt: number) {
    if (this.state !== 'play') { this.moveShots(dt); return; }
    this.time += dt; this.clock += dt;
    this.bell = Math.max(0, this.bell - dt);
    while (this.queue.length && this.queue[0].at <= this.clock) { const q = this.queue.shift()!; this.spawn(q.id, q.road, 0, true); }
    for (let i = this.later.length; i--; ) if (this.later[i].at <= this.time) { const l = this.later.splice(i, 1)[0]; l.fn(); }
    const quiet = !this.queue.length && !this.enemies.length;
    if (this.wave < this.waves && !this.queue.length) {
      // The countdown runs while stragglers are still on the road; a clean field shortens the wait.
      if (quiet && this.paid < this.wave) this.payday();
      if (quiet || this.wave === 0) this.rest -= dt; else this.rest -= dt * 0.35;
      if (this.rest <= 0) { if (this.paid < this.wave) this.payday(); this.nextWave(); }
    } else if (this.wave === this.waves && quiet) { this.state = 'won'; this.events.push({ k: 'win' }); }
    this.moveEnemies(dt);
    this.runIce(dt);
    this.runMagic(dt);
    this.runTowers(dt);
    this.moveShots(dt);
    for (const p of this.pools) { p.t += dt; for (const e of this.enemies) if (!e.under && Math.hypot(e.x - p.x, e.z - p.z) < p.r) this.ignite(e, p.dps, 0.4); }
    this.pools = this.pools.filter(p => p.t < p.life);
    this.enemies = this.enemies.filter(e => !e.dead);
  }
  private paid = 0;
  private payday() { this.paid = this.wave; const g = Math.round(waveBonus(this.wave) * this.income); this.gold += g; this.events.push({ k: 'cleared', n: this.wave, gold: g }); }

  spawn(id: EnemyId, road: number, d: number, worth: boolean) {
    const def = ENEMIES[id], L = this.level, hp = def.hp * L.hp * (def.boss ? 1 : 1 + L.grow * (Math.max(1, this.wave) - 1));
    const wide = def.boss ? 0 : id === 'brute' || id === 'golem' ? 0.35 : 0.85;
    const e: Enemy = { uid: this.uid++, id, road, d, lane: (this.rnd() * 2 - 1) * wide, hp, max: hp, x: 0, z: 0, yaw: 0, slow: 1, slowT: 0, hold: 0, burn: 0, burnT: 0, brittle: 0, push: 0, dead: false, t: 0, cast: 3, step: this.rnd() * 6, hit: 0, stage: 0, stun: 0, worth, sung: 0, wall: false, shell: hp * (def.shell ?? 0), shellMax: hp * (def.shell ?? 0), under: false };
    this.field.roads[road].at(d, e.lane, e);
    this.enemies.push(e);
    this.events.push({ k: worth ? 'spawn' : 'raise', e });
    return e;
  }

  private moveEnemies(dt: number) {
    for (const e of [...this.enemies]) {
      const def = ENEMIES[e.id], road = this.field.roads[e.road];
      e.t += dt; e.hit = Math.max(0, e.hit - dt * 6);
      e.slowT -= dt; e.brittle -= dt; e.hold = Math.max(0, e.hold - dt); e.stun = Math.max(0, e.stun - dt);
      if (e.slowT <= 0) e.slow = 1;
      if (e.burnT > 0) { e.burnT -= dt; this.hurt(e, e.burn * dt, 'fire', null, true); if (e.dead) continue; }
      if (e.push > 0) { const s = Math.min(e.push, dt * 9); e.push -= s; e.d = Math.max(0, e.d - s); }
      else if (e.hold <= 0 && e.stun <= 0) { const v = def.speed * (def.free ? 1 : e.slow) * dt, stop = this.barred(e); e.wall = e.d + v > stop; const go = e.wall ? Math.max(0, stop - e.d) : v; e.d += go; e.step += go; }
      road.at(e.d, e.lane, e);
      if (e.id === 'necro' && e.hold <= 0 && (e.cast -= dt) <= 0) {
        e.cast = 5; e.stun = 0.9;
        this.events.push({ k: 'cast', e });
        for (let i = 0; i < 2; i++) this.spawn('bones', e.road, e.d + 0.6 + i * 0.7, false);
      }
      if (e.id === 'king' && e.stage < CHAINS.at.length && e.hp < e.max * CHAINS.at[e.stage]) {
        e.stage++; e.stun = 2.4; e.hold = 0;
        this.events.push({ k: 'roar', e });
        const near = this.towers.filter(t => t.chained <= 0).sort((a, b) => Math.hypot(a.x - e.x, a.z - e.z) - Math.hypot(b.x - e.x, b.z - e.z)).slice(0, CHAINS.towers);
        for (const t of near) { t.chained = CHAINS.hold; this.events.push({ k: 'chained', tw: t }); }
        for (let i = 0; i < CHAINS.summon; i++) this.spawn('bones', e.road, Math.max(0, e.d - 1.5 + i * 0.6), false);
      }
      if (e.id === 'singer' && e.hold <= 0 && !e.under && (e.cast -= dt) <= 0) {
        // Singers never heal one another, and songs do not add up: otherwise a few of them held up by cold outlive any defence.
        const hurt = this.near(e.x, e.z, SONG.r).filter(o => o.id !== 'singer' && !ENEMIES[o.id].boss && o.hp < o.max && this.time >= o.sung);
        if (hurt.length) { e.cast = SONG.every; e.stun = 0.8; this.events.push({ k: 'song', e }); for (const o of hurt) { o.sung = this.time + SONG.every; o.hp = Math.min(o.max, o.hp + o.max * SONG.heal); this.events.push({ k: 'healed', e: o }); } } else e.cast = 0.4;
      }
      if (e.id === 'jotun' && e.stage < STOMP.at.length && e.hp < e.max * STOMP.at[e.stage]) {
        e.stage++; e.stun = 2; e.hold = 0;
        this.events.push({ k: 'roar', e }); this.cover(e, e.max * STOMP.shell);
        this.later.push({ at: this.time + 0.9, fn: () => { for (const c of this.ice) if (!c.open) this.shatter(c); } });
        for (let i = 0; i < STOMP.wake; i++) this.spawn('drowned', e.road, Math.max(0, e.d - 1.6 + i * 0.6), false);
      }
      if (e.id === 'morena' && e.stage < WINTER.at.length && e.hp < e.max * WINTER.at[e.stage]) {
        e.stage++; e.stun = 2.4; e.hold = 0;
        this.events.push({ k: 'roar', e });
        for (let i = 0; i < WINTER.wake; i++) this.spawn('drowned', e.road, Math.max(0, e.d - 1.8 + i * 0.6), false);
        for (const o of this.enemies) if (!o.dead) this.cover(o, o.max * (o === e ? WINTER.own : WINTER.shell));
        for (const c of this.ice) if (c.open) c.open = Math.min(c.open, 0.2);
      }
      if (e.id === 'maw' && e.stage < BURST.at.length && e.hp < e.max * BURST.at[e.stage]) {
        e.stage++; e.stun = 1.6; e.hold = 0;
        this.events.push({ k: 'roar', e });
        for (let i = 0; i < BURST.bones; i++) this.spawn('bones', e.road, Math.max(0, e.d - 1.2 + i * 0.6), false);
      }
      if (e.d >= road.length) {
        if (!def.boss && this.savedAt < this.wave && this.perks.has('heart')) {
          // The heart beats once a wave: whoever came first burns at the gate, and those behind them too.
          this.savedAt = this.wave; this.events.push({ k: 'saved', e });
          for (const o of this.near(e.x, e.z, HEART.r)) if (o !== e) this.hurt(o, this.might(HEART.dmg), 'fire', null);
          e.shell = 0; this.hurt(e, 1e9, 'fire', null);
          continue;
        }
        e.dead = true; this.leaked++;
        this.lives = Math.max(0, this.lives - def.lives); this.toll[e.id] = (this.toll[e.id] ?? 0) + def.lives;
        this.events.push({ k: 'leak', e });
        if (this.perks.has('scale') && this.time >= this.scaleAt) { this.scaleAt = this.time + SCALE.every; this.events.push({ k: 'scale', x: e.x, z: e.z }); for (const o of this.near(e.x, e.z, SCALE.r)) { this.stop(o, SCALE.hold); this.chill(o, 0.6, SCALE.hold); } }
        if (!this.lives) { this.state = 'lost'; this.events.push({ k: 'lose' }); return; }
      }
    }
  }

  /** How far along its road a creature may go before a wall stops it. */
  private barred(e: Enemy) {
    let stop = 1e9;
    if (!ENEMIES[e.id].free) for (const w of this.walls) { const d = w.at[e.road]; if (d === null || e.d > d) continue; const s = d - 0.75 - (e.uid % 5) * 0.32; if (s < stop) stop = Math.max(e.d, s); if (ENEMIES[e.id].boss && e.d >= s - 0.05) w.t += this.pressing; }
    if (!ENEMIES[e.id].free && !ENEMIES[e.id].wet) for (const c of this.ice) { const q = c.open ? this.field.ice[c.i].span[e.road] : null; if (q && e.d <= q[0] + 0.05) stop = Math.min(stop, Math.max(e.d, q[0] - 0.2 - (e.uid % 5) * 0.3)); }
    return stop;
  }

  // ---------------------------------------------------------------- thin ice
  private refreeze(c: Ice) { c.open = 0; c.hp = c.max = ICE.hp * this.level.hp * (1 + this.level.grow * (Math.max(1, this.wave) - 1)) * ICE.grow ** c.broken; }
  private on(e: Enemy) { return this.ice.find(c => !c.open && Math.hypot(e.x - c.x, e.z - c.z) < c.r) ?? null; }
  private runIce(dt: number) {
    for (const c of this.ice) if (c.open && (c.open -= dt) <= 0) { this.refreeze(c); this.events.push({ k: 'freeze_over', ice: c }); }
    if (!this.ice.length) return;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const heavy = e.id === 'golem' || e.id === 'jotun';
      if (e.id !== 'diver' && !heavy) continue;
      const c = this.on(e);
      if (heavy) { if (c && e.stun <= 0 && e.hold <= 0) this.strain(c, c.max / ICE.step * dt); }
      else if (!!c !== e.under) { e.under = !!c; if (c) { e.slowT = e.burnT = e.hold = 0; } this.events.push({ k: c ? 'dive' : 'surface', e }); }
    }
  }
  private strain(c: Ice, dmg: number) {
    if (c.open) return;
    const was = c.hp / c.max; c.hp -= dmg; const k = c.hp / c.max;
    if (k <= 0) this.shatter(c); else if ((was > 0.66 && k <= 0.66) || (was > 0.33 && k <= 0.33)) this.events.push({ k: 'crack', ice: c });
  }
  /** Whoever stands on it goes down; giants climb out hurt. */
  private shatter(c: Ice) {
    c.open = ICE.open; c.broken++;
    this.events.push({ k: 'break', ice: c });
    for (const e of [...this.enemies]) {
      const def = ENEMIES[e.id];
      if (e.dead || def.free || def.wet || Math.hypot(e.x - c.x, e.z - c.z) > c.r) continue;
      e.under = false;
      if (def.boss || def.lives > 2) { e.shell = 0; e.stun = Math.max(e.stun, def.boss ? 0.5 : 1.4); this.hurt(e, e.max * (def.boss ? ICE.boss : ICE.big), 'cold', null); }
      else { e.shell = 0; this.events.push({ k: 'sink', e }); this.sunk = true; this.hurt(e, 1e9, 'cold', null, true); this.sunk = false; }
    }
  }
  /** Those who went under the ice leave no bodies behind. */
  sunk = false;
  private cover(e: Enemy, n: number) { if (e.shell >= n) return; e.shell = e.shellMax = n; this.events.push({ k: 'shelled', e }); }
  private unshell(e: Enemy) { if (e.shell > 0) { e.shell = 0; this.events.push({ k: 'unshell', e }); } }
  /** A boss at the wall wears it down much faster than time does. */
  private get pressing() { return 1 / 60 * (WALL.life / WALL.boss); }

  // ---------------------------------------------------------------- damage
  private hurt(e: Enemy, dmg: number, el: Element, by: Tower | null, quiet = false) {
    if (e.dead || e.under) return;
    let weak = ENEMIES[e.id].weak?.[el] ?? 1;
    const P = this.perks;
    if (el === 'phys' && weak < 1 && P.has('arrow3')) weak = (1 + weak) / 2;
    if (e.burnT > 0 && P.has('fire3')) weak *= 1.1;
    if ((e.slowT > 0 || e.hold > 0) && P.has('ice3')) weak *= 1.1;
    if (el === 'bolt' && !quiet && P.has('bolt3') && this.rnd() < 0.12) this.stop(e, 0.5);
    if (el === 'fire' || !quiet) { const c = this.ice.length ? this.on(e) : null; if (c && dmg < 1e8) this.strain(c, dmg * (el === 'fire' ? ICE.fire : 1)); if (e.dead) return; }
    if (e.shell > 0) {
      // The shell takes the whole blow; what is left of it does not reach the body.
      e.shell -= dmg * (el === 'fire' ? MELT : 1);
      if (e.shell <= 0) { e.shell = 0; this.events.push({ k: 'unshell', e }); } else if (!quiet) { e.hit = 0.5; this.events.push({ k: 'hit', e, el: 'cold' }); }
      return;
    }
    e.hp -= dmg * weak;
    if (!quiet) { e.hit = 1; this.events.push({ k: 'hit', e, el }); }
    if (e.hp > 0) return;
    e.dead = true; this.kills++;
    if (by) by.kills++;
    const def = ENEMIES[e.id];
    if (e.worth) this.gold += def.gold * this.income;
    this.fill(def.soul * (e.worth ? 1 : 0.5));
    if (this.bell > 0 && P.has('shard')) this.bell = Math.min(this.hold, this.bell + TOLL);
    if (e.worth && P.has('lamp') && ++this.souls % LAMP.every === 0) { const s: Spirit = { uid: this.uid++, road: e.road, d: e.d, left: LAMP.walk, x: e.x, z: e.z, yaw: e.yaw, t: 0, hits: new Set() }; this.spirits.push(s); this.events.push({ k: 'spirit', s }); }
    if (P.has('horn') && this.wave) for (const m of this.magic) if (m.n < m.max) m.wait -= HORN;
    if (!this.sunk) this.events.push({ k: 'die', e });
    if (e.burnT > 0 && P.has('fire4')) for (const o of this.near(e.x, e.z, 1.7)) this.ignite(o, e.burn, 2.5);
    if (e.id === 'maw') for (let i = 0; i < BURST.brutes; i++) this.spawn('brute', e.road, Math.max(0, e.d - 0.8 + i * 1.6), false);
    if (e.id === 'brute') for (let i = 0; i < 3; i++) this.spawn('bones', e.road, Math.max(0, e.d - 0.7 + i * 0.7), false);
    if (e.brittle > 0) {
      this.events.push({ k: 'boom', x: e.x, z: e.z, r: 1.5, from: 'ice' });
      const splash = Math.min(e.max * 0.35, 90);
      for (const o of this.near(e.x, e.z, 1.7)) { this.chill(o, 0.6, 1.4); this.hurt(o, splash, 'cold', by); }
    }
  }
  private souls = 0;
  private ignite(e: Enemy, dps: number, t: number) { if (dps >= e.burn || e.burnT <= 0) e.burn = dps; e.burnT = Math.max(e.burnT, t); }
  private chill(e: Enemy, f: number, t: number) { if (e.under || ENEMIES[e.id].free || ENEMIES[e.id].cold) return; if (this.perks.has('ice2')) { f *= 0.88; t *= 1.25; } const k = ENEMIES[e.id].boss ? 1 - (1 - f) * 0.5 : f; e.slow = e.slowT > 0 ? Math.min(e.slow, k) : k; e.slowT = Math.max(e.slowT, t); }
  private stop(e: Enemy, t: number) { if (!e.under && !ENEMIES[e.id].free && !ENEMIES[e.id].cold) e.hold = Math.max(e.hold, ENEMIES[e.id].boss ? t * 0.3 : t); }
  private shove(e: Enemy, m: number) { if (FLAT.includes(e.id)) m *= ENEMIES[e.id].boss ? 0.1 : 0.45; e.push = Math.max(e.push, m); }
  private near(x: number, z: number, r: number) { return this.enemies.filter(e => !e.dead && !e.under && Math.hypot(e.x - x, e.z - z) < r); }
  private left(e: Enemy) { return this.field.roads[e.road].length - e.d; }

  // ---------------------------------------------------------------- towers
  /** A tower's numbers with its level and every improvement counted in. */
  stats(t: { id: TowerId; level: number }) {
    const d = TOWERS[t.id], p = POWER[t.level - 1], of = PARENTS[t.id], on = (b: BaseId, i: number) => of.includes(b) && this.perks.has(b + i);
    return {
      ...d,
      dmg: d.dmg * p * (this.perks.has('pearl') && this.lives === this.full ? PEARL : 1) * (on('arrow', 1) ? 1.2 : 1) * (on('bolt', 1) ? 1.2 : 1) * (on('ice', 1) ? 1.1 : 1),
      range: d.range * REACH[t.level - 1] * (on('arrow', 2) ? 1.1 : 1) * (on('ice', 1) ? 1.05 : 1),
      burn: d.burn && [d.burn[0] * p * (this.perks.has('fire1') ? 1.25 : 1), d.burn[1]] as [number, number],
      r: d.r && d.r * (d.el === 'fire' && this.perks.has('fire2') ? 1.2 : 1),
      n: d.n && d.n + (on('bolt', 2) && d.kind !== 'arrow' ? 1 : 0),
    };
  }
  private runTowers(dt: number) {
    if (this.perks.has('bolt4') && this.enemies.length && (this.cloud -= dt) <= 0) {
      const t = this.towers.find(t => PARENTS[t.id].includes('bolt') && t.chained <= 0);
      if (t) { this.cloud = 12; const e = this.enemies.reduce((a, b) => b.hp > a.hp ? b : a); this.smite(t, e.x, e.z, 85 * this.level.hp * (1 + this.level.grow * (this.wave - 1) * 0.6), 1.6); }
    }
    for (const t of this.towers) {
      t.hot = this.bell > 0 ? 1 : 0;
      if (t.chained > 0) { t.chained -= dt; if (t.chained <= 0) this.events.push({ k: 'freed', tw: t }); continue; }
      t.cd -= dt * (this.bell > 0 ? BELL.haste : 1);
      if (t.cd > 0) continue;
      const s = this.stats(t), list = this.near(t.x, t.z, s.range);
      if (!list.length) { t.cd = 0.08; continue; }
      t.cd = Math.max(-0.05, t.cd) + s.every;
      list.sort((a, b) => this.left(a) - this.left(b));
      t.n++;
      if (t.n % 4 === 0 && this.perks.has('arrow4') && PARENTS[t.id].includes('arrow')) s.dmg *= 2;
      if (t.n % 5 === 0 && this.perks.has('ice4') && PARENTS[t.id].includes('ice')) for (const e of ['pulse', 'freeze', 'burst'].includes(s.kind) ? list : [list[0]]) this.stop(e, 0.8);
      this.attack(t, s, list);
    }
  }
  private aim(t: Tower, e: { x: number; z: number }) { t.yaw = Math.atan2(e.x - t.x, e.z - t.z); }

  private attack(t: Tower, s: ReturnType<Sim['stats']>, list: Enemy[]) {
    const first = list[0];
    switch (s.kind) {
      case 'arrow': {
        this.aim(t, first);
        for (let i = 0; i < (s.n ?? 1); i++) this.fly(t, t.id === 'arrow' ? 'arrow' : (t.id as 'pitch'), list[i % list.length], s.dmg, i * 0.05);
        this.events.push({ k: 'shot', tw: t });
        break;
      }
      case 'pot': case 'comet': {
        // The fullest spot within reach, a little ahead of where the crowd is now.
        let best = first, top = -1;
        for (const e of list.slice(0, 14)) { const n = this.near(e.x, e.z, s.r!).length; if (n > top) { top = n; best = e; } }
        this.aim(t, best); this.lob(t, s.kind, best, s.dmg);
        this.events.push({ k: 'shot', tw: t });
        break;
      }
      case 'pulse': for (const e of list) { this.chill(e, ...s.slow!); this.hurt(e, s.dmg, s.el, t); } this.events.push({ k: 'pulse', tw: t }); break;
      case 'freeze': for (const e of list) { this.chill(e, ...s.slow!); this.stop(e, s.hold!); this.hurt(e, s.dmg, s.el, t); } this.events.push({ k: 'freeze', tw: t }); break;
      case 'burst': for (const e of list) { this.shove(e, s.push!); this.chill(e, ...s.slow!); this.hurt(e, s.dmg, s.el, t); } this.events.push({ k: 'burst', tw: t }); break;
      case 'chain': case 'beam': this.aim(t, first); this.arc(t, first, s.dmg, s.n!, s.kind); break;
      case 'pierce': this.aim(t, this.line(t, list)); this.bolt(t, t.yaw, s.dmg); this.events.push({ k: 'shot', tw: t }); break;
      case 'cone': {
        this.aim(t, first);
        for (const e of list) { const a = Math.atan2(e.x - t.x, e.z - t.z) - t.yaw; if (Math.cos(a) > 0.82) { this.ignite(e, ...s.burn!); this.hurt(e, s.dmg, 'fire', t, this.rnd() < 0.8); } }
        this.events.push({ k: 'cone', tw: t });
        break;
      }
      case 'strike': { const e = list.reduce((a, b) => b.hp > a.hp ? b : a); this.aim(t, e); this.smite(t, e.x, e.z, s.dmg, s.r!); break; }
    }
  }
  private smite(t: Tower, x: number, z: number, dmg: number, r: number) {
    this.events.push({ k: 'strike', tw: t, x, z, r });
    for (const o of this.near(x, z, r)) this.hurt(o, Math.hypot(o.x - x, o.z - z) < 0.3 ? dmg : dmg * 0.5, 'bolt', t);
  }
  /** The direction that skewers the most enemies. */
  private line(t: Tower, list: Enemy[]) {
    let best = list[0], top = -1;
    for (const e of list.slice(0, 12)) {
      const l = Math.hypot(e.x - t.x, e.z - t.z) || 1, dx = (e.x - t.x) / l, dz = (e.z - t.z) / l;
      const n = this.enemies.filter(o => { const a = (o.x - t.x) * dx + (o.z - t.z) * dz; return a > 0 && a < 15 && Math.abs((o.x - t.x) * dz - (o.z - t.z) * dx) < 0.7; }).length;
      if (n > top) { top = n; best = e; }
    }
    return best;
  }
  private arc(t: Tower, first: Enemy, dmg: number, n: number, kind: 'chain' | 'beam', reach = 3) {
    const seen = new Set<Enemy>(), pts: [number, number][] = [[t.x, t.z]];
    const slow = TOWERS[t.id].slow;
    let cur: Enemy | undefined = first, left = n, k = 1;
    while (cur && seen.size < 45) {
      seen.add(cur); pts.push([cur.x, cur.z]);
      const cold = cur.slowT > 0;
      if (kind === 'beam' && slow) this.chill(cur, ...slow);
      const { x, z }: Enemy = cur;
      this.hurt(cur, dmg * k, 'bolt', t);
      if (!(kind === 'beam' && cold)) left--;
      if (kind === 'chain') k *= 0.85;
      if (left <= 0) break;
      cur = this.near(x, z, reach).filter(o => !seen.has(o)).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
    }
    this.events.push({ k: kind, tw: t, pts });
  }

  // ---------------------------------------------------------------- projectiles
  private shot(t: Tower, kind: Shot['kind'], o: Partial<Shot>) {
    const y = TOP[t.id] ?? 3, s: Shot = { uid: this.uid++, kind, x: t.x, y, z: t.z, px: t.x, py: y, pz: t.z, tx: t.x, tz: t.z, from: [t.x, y, t.z], target: null, t: 0, life: 1, dmg: 0, tower: t, dx: 0, dz: 0, dead: false, ...o };
    this.shots.push(s);
    return s;
  }
  private fly(t: Tower, kind: Shot['kind'], e: Enemy, dmg: number, delay = 0) { this.shot(t, kind, { target: e, tx: e.x, tz: e.z, dmg, t: -delay, life: 0.12 + Math.hypot(e.x - t.x, e.z - t.z) / 21 }); }
  private lob(t: Tower, kind: 'pot' | 'comet', e: Enemy, dmg: number, delay = 0) {
    const life = kind === 'pot' ? 0.75 : 1, p = { x: 0, z: 0, yaw: 0 }, v = e.hold > 0 || e.stun > 0 ? 0 : ENEMIES[e.id].speed * (ENEMIES[e.id].free ? 1 : e.slow);
    this.field.roads[e.road].at(e.d + v * (life + delay), e.lane, p);
    this.shot(t, kind, { tx: p.x, tz: p.z, dmg, t: -delay, life });
  }
  private bolt(t: Tower, yaw: number, dmg: number) { this.shot(t, 'pierce', { dx: Math.sin(yaw), dz: Math.cos(yaw), dmg, life: 0.62, hits: new Set(), y: 0.9 }); }

  private moveShots(dt: number) {
    for (const s of this.shots) {
      s.t += dt;
      if (s.t < 0) continue;
      s.px = s.x; s.py = s.y; s.pz = s.z;
      const k = Math.min(1, s.t / s.life), [fx, fy, fz] = s.from;
      if (s.kind === 'pierce') {
        const l = k * 15;
        s.x = fx + s.dx * l; s.z = fz + s.dz * l; s.y = Math.max(0.8, fy - l * 0.7);
        for (const e of this.enemies) if (!e.dead && !s.hits!.has(e.uid) && this.seg(e, s) < 0.75) { s.hits!.add(e.uid); this.hurt(e, s.dmg, 'phys', s.tower); }
      } else {
        const aim = s.target && !s.target.dead ? s.target : null;
        if (aim) { s.tx = aim.x; s.tz = aim.z; }
        s.x = fx + (s.tx - fx) * k; s.z = fz + (s.tz - fz) * k;
        s.y = s.kind === 'comet' ? 14 * (1 - k) ** 0.8 + 0.2 : fy * (1 - k) + 0.7 * k + Math.sin(k * Math.PI) * (s.kind === 'pot' ? 2.6 : 0.5);
        if (s.kind === 'comet') { s.x = s.tx - 5 * (1 - k); s.z = s.tz - 6 * (1 - k); }
      }
      if (k >= 1) { s.dead = true; if (s.kind !== 'pierce') this.land(s); }
    }
    this.shots = this.shots.filter(s => !s.dead);
  }
  private seg(e: Enemy, s: Shot) {
    const dx = s.x - s.px, dz = s.z - s.pz, l = dx * dx + dz * dz || 1, k = Math.max(0, Math.min(1, ((e.x - s.px) * dx + (e.z - s.pz) * dz) / l));
    return Math.hypot(e.x - s.px - dx * k, e.z - s.pz - dz * k);
  }
  private land(s: Shot) {
    const d = this.stats(s.tower), e = s.target;
    if (s.kind === 'pot' || s.kind === 'comet') {
      const w = this.stats({ id: s.kind === 'pot' ? 'fire' : 'comet', level: s.tower.level }), r = w.r!, b = w.burn!;
      this.events.push({ k: 'boom', x: s.x, z: s.z, r, from: s.kind });
      for (const o of this.near(s.x, s.z, r)) { this.ignite(o, b[0], b[1]); this.hurt(o, s.dmg, 'fire', s.tower); }
      if (s.kind === 'comet') this.pools.push({ x: s.x, z: s.z, r: 1.9, dps: b[0], t: 0, life: 4 });
      return;
    }
    if (s.kind === 'pitch') {
      this.events.push({ k: 'boom', x: s.x, z: s.z, r: d.r ?? 0.9, from: 'pitch' });
      for (const o of this.near(s.x, s.z, d.r ?? 0.9)) { if (d.burn) this.ignite(o, ...d.burn); this.hurt(o, s.dmg, 'fire', s.tower); }
      return;
    }
    if (!e || e.dead) return;
    if (s.kind === 'shard') { e.brittle = 2; this.chill(e, ...TOWERS.shard.slow!); this.hurt(e, s.dmg, 'cold', s.tower); return; }
    const { x, z } = e;
    this.hurt(e, s.dmg, d.el === 'bolt' ? 'bolt' : 'phys', s.tower);
    if (s.kind === 'spark') {
      const next = this.near(x, z, 2.6).filter(o => o !== e).slice(0, this.perks.has('bolt2') ? 3 : 2);
      for (const o of next) this.hurt(o, s.dmg * 0.6, 'bolt', s.tower);
      if (next.length) this.events.push({ k: 'chain', tw: s.tower, pts: next.flatMap(o => [[x, z], [o.x, o.z]] as [number, number][]) });
    }
  }

  // ---------------------------------------------------------------- the bell's answer
  private super(t: Tower) {
    if (!this.towers.includes(t) || this.state !== 'play') return;
    const s = this.stats(t), wide = this.near(t.x, t.z, s.range * 1.5), any = () => this.enemies[(this.rnd() * this.enemies.length) | 0];
    this.events.push({ k: 'super', tw: t });
    switch (t.id) {
      case 'ballista': for (let i = 0; i < 14; i++) this.bolt(t, (i / 14) * Math.PI * 2, s.dmg * 1.6); break;
      case 'dragon': for (const e of wide) { this.ignite(e, s.burn![0] * 1.8, 5); this.hurt(e, s.dmg * 14, 'fire', t); } this.events.push({ k: 'ring', tw: t }); break;
      case 'winter': for (const e of [...this.enemies]) { this.chill(e, 0.4, 5); this.stop(e, 3); this.hurt(e, s.dmg, 'cold', t); } this.events.push({ k: 'ring', tw: t }); break;
      case 'thunder': for (let i = 0; i < 10; i++) this.later.push({ at: this.time + i * 0.14, fn: () => { const e = any(); if (e && !e.dead) this.smite(t, e.x, e.z, s.dmg * 0.9, 1.7); } }); break;
      case 'pitch': case 'shard': for (let i = 0; i < 22 && wide.length; i++) this.fly(t, t.id, wide[i % wide.length], s.dmg * 1.3, i * 0.05); break;
      case 'spark': for (const e of wide) this.smite(t, e.x, e.z, s.dmg * 2.4, 0.5); break;
      case 'steam': for (const e of wide) { this.shove(e, 5); this.hurt(e, s.dmg * 1.6, 'fire', t); } this.events.push({ k: 'ring', tw: t }); break;
      case 'comet': { const l = [...this.enemies].sort((a, b) => this.left(a) - this.left(b)); for (let i = 0; i < 5 && l.length; i++) this.lob(t, 'comet', l[Math.min(l.length - 1, i * Math.max(1, (l.length / 5) | 0))], s.dmg, i * 0.18); break; }
      case 'aurora': { const e = this.enemies.reduce<Enemy | null>((a, b) => !a || Math.hypot(b.x - t.x, b.z - t.z) < Math.hypot(a.x - t.x, a.z - t.z) ? b : a, null); if (e) this.arc(t, e, s.dmg * 1.6, 45, 'beam', 30); break; }
    }
  }
}
