import { BASE_IDS, type BaseId, BREAK, COST, ENEMIES, type EnemyId, isBase, merged, type SpellId, SPELLS, type TowerId, TOWERS } from '../game/data';
import type { Sim, Tower } from '../game/sim';
import { bestiary } from '../bestiary';
import { STEPS } from '../lessons';

export const $ = <E extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document) => root.querySelector(s) as E;
export const icon = (id: string) => `./icons/${id}.webp`;
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const num = (v: number) => v.toLocaleString('ru-RU', { maximumFractionDigits: 1 });
const GLYPH = {
  skull: '<svg viewBox="0 0 40 40"><path fill-rule="evenodd" d="M20 4C10.500 4 5 10.500 5 18.500c0 4.700 2 8 5 10.200V33c0 1.700 1.300 3 3 3h2v-4h3v4h4v-4h3v4h2c1.700 0 3-1.300 3-3v-4.300c3-2.200 5-5.500 5-10.200C35 10.500 29.500 4 20 4ZM13.500 16a4 4 0 1 1 0 8 4 4 0 0 1 0-8Zm13 0a4 4 0 1 1 0 8 4 4 0 0 1 0-8ZM20 23.500l2.200 4.500h-4.400Z"/></svg>',
  up: '<svg viewBox="0 0 40 40"><path d="M20 6 33 19 27 19 27 23 20 16 13 23 13 19 7 19Z"/><path d="M20 19 33 32 27 32 27 35 20 28 13 35 13 32 7 32Z"/></svg>',
  merge: '<svg viewBox="0 0 40 40"><path d="M5 7h7c3 6 6 9 8 9s5-3 8-9h7c-3 9-7 13-12 14v6h6l-9 9-9-9h6v-6C12 20 8 16 5 7Z"/></svg>',
  pause: '<svg viewBox="0 0 40 40"><path d="M11 8h6v24h-6zM23 8h6v24h-6z"/></svg>',
  book: '<svg viewBox="0 0 40 40"><path d="M5 8c6-2 11-1 14 2v23c-3-3-8-4-14-2zM35 8c-6-2-11-1-14 2v23c3-3 8-4 14-2z"/></svg>',
};

export interface Actions {
  build(spot: number, id: BaseId): void; upgrade(t: Tower): void; sell(t: Tower): void; merge(a: Tower, b: Tower): void;
  startMerge(t: Tower): void; close(): void; ring(): void; spell(id: SpellId): void; speed(): void; pause(): void; book(): void; foe(id: EnemyId): void; skip(): void;
  sound(n: 'hover' | 'click' | 'deny'): void;
}
/** What the cursor rests on inside a menu, so the scene can show it. */
export interface Peek { build?: BaseId; upgrade?: boolean; mate?: Tower }

const ROOT = `
<div class="hud" hidden>
  <div class="purse">
    <span title="Золото"><img src="./ui/coin.webp" alt=""><b id="gold"></b></span>
    <span title="Сколько ещё выдержат ворота"><img src="./ui/gate.webp" alt=""><b id="lives"></b></span>
    <span title="Волна">${GLYPH.skull}<b id="wave-n"></b></span>
  </div>
  <div class="tools">
    <button id="speed" title="Скорость (F)"></button>
    <button id="book" title="Книга: враги и слияния (Tab)">${GLYPH.book}</button>
    <button id="pause" title="Пауза (Esc)">${GLYPH.pause}</button>
  </div>
  <div class="boss" id="boss" hidden><b></b><div><i></i><u></u></div></div>
  <div class="news" id="news"></div>
  <div class="meet" id="meet"></div>
  <div class="powers" id="powers"><button class="bell" id="bell" aria-label="Ударить в колокол"><i class="aura"></i><img class="cold" src="./ui/bell.webp" alt=""><img class="lit" src="./ui/bell.webp" alt=""><span></span></button><div class="spells" id="spells"></div></div>
  <div class="hint" id="hint" hidden></div>
</div>
<div class="marks" id="marks"></div>
<div class="ring" id="ring" hidden></div>
<div class="card" id="card" hidden></div>
<img class="finger" id="finger" src="./ui/finger.webp" alt="" hidden>`;

/** Everything drawn over the battle. Reads the simulation, reports clicks through Actions. */
export class Hud {
  private readonly el = {} as Record<string, HTMLElement>;
  private last: Record<string, string | number> = {};
  private open: { spot: number; tower: Tower | null; level: number } | null = null;
  private meets: EnemyId[] = []; private meetT = 0;
  peek: Peek = {};
  /** The spell being aimed. */
  aim: SpellId | null = null;
  noSpell(id: SpellId) { const b = this.el.spells.querySelector(`[data-s="${id}"]`); if (b) replay(b, 'no'); }

  constructor(private root: HTMLElement, private act: Actions) {
    root.insertAdjacentHTML('beforeend', ROOT);
    for (const id of ['gold', 'lives', 'wave-n', 'speed', 'book', 'pause', 'boss', 'news', 'meet', 'powers', 'bell', 'spells', 'hint', 'marks', 'ring', 'card', 'finger']) this.el[id] = $('#' + id, root);
    this.el.speed.onclick = () => act.speed(); this.el.pause.onclick = () => act.pause(); this.el.book.onclick = () => act.book(); this.el.meet.onclick = () => { if (this.meets.length) act.foe(this.meets[0]); }; this.el.hint.onclick = ev => { if ((ev.target as HTMLElement).closest('button')) act.skip(); }; this.el.bell.onclick = () => act.ring();
    // Space belongs to the bell: a clicked button must not keep the keyboard.
    root.addEventListener('pointerup', () => (document.activeElement as HTMLElement | null)?.tagName === 'BUTTON' && (document.activeElement as HTMLElement).blur());
  }
  show(on: boolean) { $('.hud', this.root).hidden = !on; if (!on) { this.closeMenu(); this.marks([]); this.el.meet.innerHTML = this.el.news.innerHTML = ''; this.meets = []; } this.last = {}; }
  private set(k: string, v: string | number, fn: (e: HTMLElement) => void) { if (this.last[k] !== v) { this.last[k] = v; fn(this.el[k] ?? this.el.bell); } }
  private text(k: string, v: string) { this.set(k, v, e => { e.textContent = v; }); }

  update(sim: Sim, speed: number, dt: number) {
    this.sim = sim;
    this.set('bellOn', sim.level.bell ? 1 : 0, () => { this.el.bell.hidden = !sim.level.bell; });
    const gold = Math.floor(sim.gold);
    this.text('gold', String(gold));
    $('.hud', this.root).classList.toggle('done', sim.state !== 'play');
    this.set('lives', sim.lives, e => { e.textContent = String(sim.lives); e.classList.toggle('low', sim.lives <= 5); if (typeof this.shown === 'number' && sim.lives < this.shown) replay(e.parentElement!, 'knock'); this.shown = sim.lives; });
    this.text('speed', `×${speed}`);
    this.text('wave-n', `${sim.wave}/${sim.waves}`);
    const boss = sim.enemies.find(e => ENEMIES[e.id].boss && !e.dead);
    this.set('boss', boss?.id ?? '', e => { e.hidden = !boss; if (boss) $('b', e).textContent = ENEMIES[boss.id].name; });
    if (boss) { $('i', this.el.boss).style.width = `${(boss.hp / boss.max * 100).toFixed(1)}%`; $('u', this.el.boss).style.width = `${(boss.shell > 0 ? boss.shell / boss.shellMax * 100 : 0).toFixed(1)}%`; }

    const fill = sim.bell > 0 ? sim.bell / sim.hold : sim.soul / sim.need, state = sim.bell > 0 ? 'ringing' : fill >= 1 ? 'ready' : '';
    this.set('bellS', state, e => { e.className = `bell ${state}`; $('span', e).textContent = state === 'ready' ? 'Пробел' : ''; });
    this.set('bellF', Math.round(fill * 100), e => { e.style.setProperty('--fill', String(fill)); e.title = state ? '' : `Колокол заряжается от убитых врагов: ${Math.round(fill * 100)}%`; });

    this.set('spells', sim.magic.map(m => m.id).join(), e => {
      e.innerHTML = sim.magic.map(m => { const d = SPELLS[m.id]; return `<button class="spell ${m.id}" data-s="${m.id}" title="${d.name}. ${d.about}" aria-label="${d.name}"><img src="${icon(m.id)}" alt=""><i></i><kbd>${d.key}</kbd><b></b></button>`; }).join('');
      for (const b of e.children as any as HTMLElement[]) b.onclick = () => this.act.spell(b.dataset.s as SpellId);
    });
    for (const m of sim.magic) {
      const b = this.el.spells.querySelector<HTMLElement>(`[data-s="${m.id}"]`)!, k = m.n < m.max ? Math.ceil(m.wait / m.full * 100) : 0, key = `${m.n}/${k}/${m.id === this.aim}/${!!sim.wave}`;
      if (this.last['s' + m.id] === key) continue;
      if (typeof this.last['s' + m.id] === 'string' && m.n > parseInt(this.last['s' + m.id] as string)) replay(b, 'fresh');
      this.last['s' + m.id] = key;
      b.classList.toggle('off', !m.n); b.classList.toggle('aim', m.id === this.aim); b.style.setProperty('--w', `${k}%`);
      b.querySelector('b')!.textContent = !m.n ? String(Math.ceil(m.wait)) : m.max > 1 ? `×${m.n}` : '';
    }

    if (this.open) this.afford(sim);
    if (this.meets.length && (this.meetT -= dt) <= 0) this.nextMeet();
  }
  private shown: number | undefined; private sim!: Sim;
  forget() { this.shown = undefined; this.meetT = 0; this.meets = []; }

  // ---------------------------------------------------------------- menus on the field
  openBuild(spot: number, sim: Sim) {
    this.sim = sim; this.open = { spot, tower: null, level: 0 }; this.peek = {};
    const T = sim.level.towers, AT = T.length === 2 ? [[-1.1, 0], [1.1, 0]] : T.length === 3 ? [[-1.05, -0.8], [1.05, -0.8], [0, 1.1]] : [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    this.fill(T.map((id, i) => ({ at: AT[i], html: `<img src="${icon(id)}" alt="${TOWERS[id].name}">`, price: COST[id], key: String(i + 1), id, over: () => { this.peek = { build: id }; this.card(this.about(id, 1)); }, click: () => this.act.build(spot, id) })));
    this.el.card.hidden = true; // tells about a tower once the mouse is on it
    this.afford(sim);
  }
  openTower(t: Tower, sim: Sim) {
    this.sim = sim; this.open = { spot: t.spot, tower: t, level: t.level }; this.peek = {};
    const up = sim.upgradePrice(t), can = isBase(t.id), mates = sim.towers.some(o => sim.preview(t, o));
    const list: any[] = [{ at: [0, -1.35], html: GLYPH.up, price: up, note: up === null ? 'предел' : '', key: 'U', id: 'up', over: () => { this.peek = { upgrade: true }; this.card(this.about(t.id, t.level, up !== null)); }, click: () => this.act.upgrade(t) }];
    if (can) list.push({ at: [-1.35, 0], html: GLYPH.merge, price: mates ? sim.mergeCost : null, note: mates ? (sim.mergeCost ? '' : 'даром') : 'не с кем', key: 'Q', id: 'merge', over: () => { this.peek = {}; this.card(this.pairs(t, sim)); }, click: () => this.act.startMerge(t) });
    list.push({ at: [can ? 1.35 : 0, can ? 0 : 1.35], html: '<img class="coin" src="./ui/coin.webp" alt="">', gain: sim.sellPrice(t), key: 'X', id: 'sell', over: () => { this.peek = {}; this.card(`<h3>Продать</h3><p>Вернётся ${sim.sellPrice(t)} золота, место освободится.</p>`); }, click: () => this.act.sell(t) });
    this.fill(list);
    this.card(this.about(t.id, t.level));
    this.afford(sim);
  }
  private fill(list: { at: number[]; html: string; price?: number | null; gain?: number; note?: string; key: string; id: string; over: () => void; click: () => void }[]) {
    const r = this.el.ring;
    r.innerHTML = ''; r.hidden = false;
    for (const o of list) {
      const b = document.createElement('button');
      b.className = 'dish'; b.dataset.id = o.id; b.style.setProperty('--x', String(o.at[0])); b.style.setProperty('--y', String(o.at[1]));
      if (o.price) b.dataset.price = String(o.price);
      const off = o.price === null;
      b.innerHTML = `${o.html}<kbd>${o.key}</kbd><span class="price">${o.note || `<img src="./ui/coin.webp" alt="">${o.gain ? '+' + o.gain : o.price}`}</span>`;
      b.classList.toggle('off', off);
      b.onpointerenter = () => { this.act.sound('hover'); o.over(); };
      b.onpointerleave = () => { this.peek = {}; const p = this.open; if (p?.tower) this.card(this.about(p.tower.id, p.tower.level)); };
      b.onclick = () => { if (off || b.classList.contains('poor')) { this.act.sound('deny'); replay(b, 'no'); } else o.click(); };
      r.append(b);
    }
  }
  private afford(sim: Sim) { for (const b of this.el.ring.children as any as HTMLElement[]) b.classList.toggle('poor', Number(b.dataset.price ?? 0) > sim.gold); }
  press(id: string) { ($(`[data-id="${id}"]`, this.el.ring) as HTMLButtonElement | null)?.click(); }
  get menuSpot() { return this.open?.spot ?? -1; }
  get menuTower() { return this.open?.tower ?? null; }
  closeMenu() { this.open = null; this.peek = {}; this.el.ring.hidden = this.el.card.hidden = true; }

  /** Keeps the menu on its tower and inside the window. */
  place(x: number, y: number) {
    const W = innerWidth, H = innerHeight, cx = Math.min(W - 150, Math.max(150, x)), cy = Math.min(H - 150, Math.max(160, y));
    this.el.ring.style.transform = `translate(${cx}px, ${cy}px)`;
    this.beside(cx, cy, 125);
  }
  private beside(cx: number, cy: number, gap: number) {
    const c = this.el.card, w = c.offsetWidth, h = c.offsetHeight, right = cx + gap + w < innerWidth - 16;
    c.style.transform = `translate(${Math.round(right ? cx + gap : cx - gap - w)}px, ${Math.round(Math.min(innerHeight - h - 16, Math.max(100, cy - h / 2)))}px)`;
  }
  private card(html: string) { this.el.card.innerHTML = html; this.el.card.hidden = false; }
  private about(id: TowerId, level: number, next = false) {
    const top = this.sim.level.top, d = TOWERS[id], S = this.sim.stats({ id, level: Math.max(1, level) }), N = next ? this.sim.stats({ id, level: Math.min(top, level + 1) }) : S;
    const to = (f: (s: typeof S) => number, k = 0) => { const [a, b] = [S, N].map(x => num(Number(f(x).toFixed(k)))); return a === b ? a : `${a} <em>${b}</em>`; };
    const rows: [string, string][] = d.kind === 'cone' ? [['Урон в секунду', to(s => s.dmg / s.every)]] : [['Урон', to(s => s.dmg) + (d.kind === 'arrow' && d.n && d.n > 1 ? ` × ${d.n}` : '')], ['Удар каждые', `${num(d.every)} с`]];
    if (S.burn) rows.push(['Поджог', `${to(s => s.burn![0])} в секунду`]);
    if (d.slow) rows.push(['Замедляет', `на ${Math.round((1 - d.slow[0]) * 100)}%`]);
    return `<h3>${d.name}</h3>${level ? `<div class="pips" aria-label="Уровень ${level} из ${top}">${[1, 2, 3].slice(0, top).map(l => `<img src="./ui/${l <= level + (next ? 1 : 0) ? 'star' : 'star_off'}.webp" alt="">`).join('')}</div>` : ''}<p>${d.about}</p><dl>${rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>${d.bell && this.sim.level.bell ? `<p class="toll"><img src="./ui/bell.webp" alt="">На удар колокола: ${d.bell}.</p>` : ''}`;
  }
  private pairs(t: Tower, sim: Sim) {
    const ids = [...new Set(sim.towers.filter(o => sim.preview(t, o)).map(o => o.id))] as BaseId[];
    if (!ids.length) return `<h3>Слить башни</h3><p>Нужна ещё одна простая башня. Две станут одной новой, а место освободится.</p>`;
    return `<h3>Слить башни</h3><p>Эта башня переедет к другой, и вместе они станут:</p><ul class="mix">${ids.map(id => { const m = merged(t.id, id)!; return `<li><img src="${icon(id)}" alt=""><i>→</i><img src="${icon(m)}" alt=""><b>${TOWERS[m].name}</b></li>`; }).join('')}</ul>`;
  }

  // ---------------------------------------------------------------- merging
  /** Labels over every tower this one can join. */
  mates(list: { t: Tower; id: TowerId; x: number; y: number; on: boolean; poor: boolean }[]) {
    this.marks(list.map(m => ({ key: `m${m.t.uid}`, x: m.x, y: m.y, cls: `mate${m.on ? ' on' : ''}${m.poor ? ' poor' : ''}`, html: `<img src="${icon(m.id)}" alt=""><b>${TOWERS[m.id].name}</b>` })));
  }
  mateCard(id: TowerId | null, level: number, x: number, y: number) { if (!id) { this.el.card.hidden = true; return; } const k = `${id}${level}`; if (this.last.mate !== k || this.el.card.hidden) { this.last.mate = k; this.card(this.about(id, level)); } this.beside(x, y, 120); }
  private readonly pool = new Map<string, HTMLElement>();
  marks(list: { key: string; x: number; y: number; cls: string; html: string; click?: () => void; fresh?: (e: HTMLElement) => void }[]) {
    const seen = new Set<string>();
    for (const m of list) {
      seen.add(m.key);
      let e = this.pool.get(m.key);
      if (!e) { e = document.createElement('div'); e.innerHTML = m.html; if (m.click) e.onclick = m.click; this.el.marks.append(e); this.pool.set(m.key, e); }
      if (e.className !== m.cls) e.className = m.cls;
      e.style.transform = `translate(${m.x.toFixed(1)}px, ${m.y.toFixed(1)}px)`;
      m.fresh?.(e);
    }
    for (const [k, e] of this.pool) if (!seen.has(k)) { e.remove(); this.pool.delete(k); }
  }

  /** The mark at the mouth of a road: who comes next, how soon, and the gold for not waiting. */
  gate(sim: Sim, road: number, x: number, y: number, mark: EnemyId, click: () => void) {
    const n = new Map<EnemyId, number>();
    for (const p of sim.next) if (p.road === road) n.set(p.id, (n.get(p.id) ?? 0) + p.n);
    return {
      key: `w${sim.wave}r${road}`, x, y, click, cls: `spawn${x > innerWidth / 2 ? ' left' : ''}${y > innerHeight / 2 ? ' up' : ''}`,
      html: `<button aria-label="Начать волну"><i></i><img src="${icon(mark)}" alt=""></button><span class="price">${sim.wave ? '<img src="./ui/coin.webp" alt="">' : 'Начать бой'}<b></b></span><div class="party">${[...n].map(([id, k]) => `<span><img src="${icon(id)}" alt="${ENEMIES[id].name}">${k}</span>`).join('')}</div>`,
      fresh: (e: HTMLElement) => {
        const t = sim.wave ? Math.min(1, sim.rest / BREAK).toFixed(2) : '1', g = sim.wave ? `+${sim.early}` : '';
        if (e.dataset.t !== t) { e.dataset.t = t; e.style.setProperty('--t', t); }
        if (e.dataset.g !== g) { e.dataset.g = g; $('.price b', e).textContent = g; }
      },
    };
  }

  // ---------------------------------------------------------------- where things stand
  /** Everything that stays on the screen moves to where no tower spot lies under it. `spots` holds the round of every spot and the tower above it as boxes (x0, y0, x1, y1), `mouths` the points where the roads begin. Returns where their marks stand. */
  settle(sim: Sim, spots: { base: number[]; full: number[] }[], mouths: { x: number; y: number }[]) {
    const W = innerWidth, H = innerHeight, rem = parseFloat(getComputedStyle(document.documentElement).fontSize), taken: number[][] = [], m = 0.8 * rem;
    const over = (a: number[], b: number[]) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
    const cost = (b: number[]) => 1e4 * (Math.max(0, -b[0]) + Math.max(0, -b[1]) + Math.max(0, b[2] - W) + Math.max(0, b[3] - H)) + spots.reduce((s, q) => s + 60 * over(b, q.base) + 6 * over(b, q.full), 0) + 400 * taken.reduce((s, q) => s + over(b, q), 0);
    for (const s of ['.purse', '.tools']) { const r = $(s, this.root).getBoundingClientRect(); taken.push([r.left, r.top, r.right, r.bottom]); }
    // A mark is a round portrait with a label under it. It stays as near to its road as it can.
    const gates = mouths.map(p => {
      const parts = (x: number, y: number) => [[x - 1.9 * rem, y - 1.9 * rem, x + 1.9 * rem, y + 1.9 * rem], [x - 3.3 * rem, y + 1.2 * rem, x + 3.3 * rem, y + 2.9 * rem]];
      let best = p, low = Infinity;
      for (let i = -18; i <= 18; i++) for (let j = -18; j <= 18; j++) {
        const x = Math.min(W - 3.6 * rem, Math.max(3.6 * rem, p.x)) + i * rem / 2, y = p.y + j * rem / 2, v = Math.hypot(x - p.x, y - p.y) / rem + parts(x, y).reduce((s, b) => s + cost(b), 0);
        if (v < low) { low = v; best = { x, y }; }
      }
      taken.push(...parts(best.x, best.y));
      return best;
    });
    const bar = Math.min(13 * rem, W / 2 - 20 * rem); taken.push([W / 2 - bar, 0, W / 2 + bar, 3.4 * rem]); // the health of a boss
    /** `at` lists places from the most wanted one down. */
    const put = (e: HTMLElement, w: number, h: number, at: number[][]) => {
      let best = at[0], low = Infinity;
      for (const [i, c] of at.entries()) { const v = i / 3 + cost([c[0], c[1], c[0] + w, c[1] + h]); if (v < low) { low = v; best = c; } }
      e.style.left = `${best[0]}px`; e.style.top = `${best[1]}px`; taken.push([best[0], best[1], best[0] + w, best[1] + h]);
      return low;
    };
    /** Places along a row, spreading from `from`. */
    const row = (w: number, y: number, from: number) => Array.from({ length: 121 }, (_, i) => m + (W - 2 * m - w) * i / 120).sort((a, b) => Math.abs(a - from) - Math.abs(b - from)).map(x => [x, y]);
    const n = sim.magic.length, bell = sim.level.bell, top = 4.2 * rem;
    // Where the bell and the spells find no free place they become smaller.
    if (bell || n) for (const k of [1, 0.84, 0.7]) {
      const w = ((bell ? 5.4 : 0) + n * 4.4) * rem * k, h = 5.6 * rem * k, y = H - h - 0.6 * rem, x = W / 2 - 2.7 * rem * k, e = this.el.powers;
      const v = put(e, w, h, [[x, y], ...row(w, y, x), ...row(w, 0.4 * rem, x)]);
      e.style.transformOrigin = '0 0'; e.style.transform = k < 1 ? `scale(${k})` : '';
      if (v < 200) break;
      if (k > 0.7) taken.pop();
    }
    const mw = 18 * rem, mh = 6.4 * rem, low = H - mh - m;
    put(this.el.meet, mw, mh, [low, top, H * 0.3, H * 0.45, H * 0.6].flatMap(y => row(mw, y, W)));
    // The line of help is wide and low; where that covers a spot it becomes narrow and high.
    const first = sim.level.n === 1;
    for (const [cw, ch] of first ? [[30, 6.6]] : [[30, 4.4], [23, 5.6], [18, 6.8], [15, 7.6]]) {
      const w = Math.min(cw * rem, W - 2 * m), h = ch * rem, x = W / 2 - w / 2;
      const v = put(this.el.hint, w, h, [H - h - m, H - h - 6.8 * rem, 0.6 * rem, top, H * 0.4].flatMap(y => row(w, y, x)));
      this.el.hint.style.width = `${w}px`; this.el.hint.style.height = `${h}px`; taken.pop();
      if (v < 200) break;
    }
    return gates;
  }

  /** The pointer of the lessons: beats over one place, or drags from the first place to the second. */
  finger(a: { x: number; y: number; low?: number } | null, b: { x: number; y: number } | null = null) {
    const e = this.el.finger; e.hidden = !a;
    if (!a) return;
    const t = performance.now() / 1000;
    if (b) {
      const k = t % 2.2 / 2.2, u = Math.min(1, Math.max(0, (k - 0.15) / 0.6)), s = u * u * (3 - 2 * u);
      e.style.transform = `translate(${a.x + (b.x - a.x) * s}px, ${a.y + (b.y - a.y) * s - Math.sin(s * Math.PI) * 26}px)`; e.style.opacity = String(Math.min(1, k * 10, (1 - k) * 8));
    } else {
      // Too close to the top edge it points from below.
      const hop = 6 + Math.abs(Math.sin(t * 3.4)) * 14, under = a.y < e.offsetHeight * 2.1;
      e.style.transform = under ? `translate(${a.x}px, ${(a.low ?? a.y + 30) + hop}px) rotate(180deg)` : `translate(${a.x}px, ${a.y - hop}px)`; e.style.opacity = '1';
    }
  }
  /** Centre of a dish of the open menu. */
  dishAt(id: string) { const r = this.el.ring.querySelector(`[data-id="${id}"]`)?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top + r.height * 0.1 } : null; }
  gateAt() { const r = this.el.marks.querySelector('.spawn button')?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top, low: r.bottom + r.height * 0.45 } : null; }
  bellAt() { const r = this.el.bell.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top }; }
  spellAt(id: SpellId) { const r = this.el.spells.querySelector(`[data-s="${id}"]`)?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top } : null; }

  // ---------------------------------------------------------------- words
  news(title: string, sub = '', tone = '') { const e = document.createElement('div'); e.className = tone; e.innerHTML = `<b>${title}</b>${sub && `<span>${sub}</span>`}`; this.el.news.replaceChildren(e); e.addEventListener('animationend', () => e.remove()); }
  hint(html: string | null, step?: number) {
    this.set('hint', html ? `${step}${html}` : '', e => {
      e.hidden = !html;
      if (!html) return;
      e.innerHTML = `<div>${step ? `<ol aria-label="Урок ${step} из ${STEPS}">${Array.from({ length: STEPS }, (_, i) => `<li${i + 1 < step ? ' class="done"' : i + 1 === step ? ' class="now"' : ''}></li>`).join('')}</ol>` : ''}<p>${html}</p>${step ? '<button>Пропустить обучение</button>' : ''}</div>`;
      replay(e, 'in');
    });
  }
  /** A newcomer gets a short introduction, once ever. */
  meet(id: EnemyId) {
    if (!bestiary.meet(id)) return;
    this.meets.push(id);
    if (this.meets.length === 1) { this.meetT = 0; }
  }
  private nextMeet() {
    const box = this.el.meet;
    if (box.firstChild) { box.innerHTML = ''; this.meets.shift(); this.meetT = 0.4; return; }
    const d = ENEMIES[this.meets[0]];
    box.innerHTML = `<button title="Открыть книгу врагов"><img src="${icon(this.meets[0])}" alt=""><span><b>${d.name}</b>${d.about}<em>Чем его бить</em></span></button>`;
    this.meetT = 7;
  }
}
/** Restart a one-off CSS animation. */
export function replay(e: Element, cls: string) { e.classList.remove(cls); void (e as HTMLElement).offsetWidth; e.classList.add(cls); }

/** All ten merges on the two pages of the book; those that need a tower still to come are dimmed. */
export function mergeSheet(have: BaseId[]) {
  const seen = new Set<string>(), all = BASE_IDS.flatMap((a, i) => BASE_IDS.slice(i).flatMap(b => { const m = merged(a, b)!; if (seen.has(m)) return []; seen.add(m); return [{ a, b, m, ok: have.includes(a) && have.includes(b) }]; })).sort((x, y) => +y.ok - +x.ok);
  const row = ({ a, b, m, ok }: (typeof all)[0]) => { const d = TOWERS[m]; return `<li${ok ? '' : ' class="later"'}><span class="sum"><img src="${icon(a)}" alt="${TOWERS[a].name}"><i>+</i><img src="${icon(b)}" alt="${TOWERS[b].name}"></span><img class="big" src="${icon(m)}" alt=""><div><h3>${d.name}</h3><p>${ok ? d.about : 'Одна из этих башен откроется дальше по карте.'}</p></div></li>`; };
  return [all.slice(0, 5), all.slice(5)].map(l => `<div class="page"><ul class="sheet">${l.map(row).join('')}</ul></div>`).join('');
}
