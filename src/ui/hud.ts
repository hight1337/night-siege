import { BASE_IDS, type BaseId, COST, ENEMIES, type EnemyId, isBase, merged, type SpellId, SPELLS, type TowerId, TOWERS } from '../game/data';
import type { Sim, Tower } from '../game/sim';
import { save } from '../save';

export const $ = <E extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document) => root.querySelector(s) as E;
export const icon = (id: string) => `./icons/${id}.webp`;
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const num = (v: number) => v.toLocaleString('ru-RU', { maximumFractionDigits: 1 });
const GLYPH = {
  up: '<svg viewBox="0 0 40 40"><path d="M20 6 33 19 27 19 27 23 20 16 13 23 13 19 7 19Z"/><path d="M20 19 33 32 27 32 27 35 20 28 13 35 13 32 7 32Z"/></svg>',
  merge: '<svg viewBox="0 0 40 40"><path d="M5 7h7c3 6 6 9 8 9s5-3 8-9h7c-3 9-7 13-12 14v6h6l-9 9-9-9h6v-6C12 20 8 16 5 7Z"/></svg>',
  pause: '<svg viewBox="0 0 40 40"><path d="M11 8h6v24h-6zM23 8h6v24h-6z"/></svg>',
  book: '<svg viewBox="0 0 40 40"><path d="M5 8c6-2 11-1 14 2v23c-3-3-8-4-14-2zM35 8c-6-2-11-1-14 2v23c3-3 8-4 14-2z"/></svg>',
};

export interface Actions {
  build(spot: number, id: BaseId): void; upgrade(t: Tower): void; sell(t: Tower): void; merge(a: Tower, b: Tower): void;
  startMerge(t: Tower): void; close(): void; call(): void; ring(): void; spell(id: SpellId): void; speed(): void; pause(): void; book(): void;
  sound(n: 'hover' | 'click' | 'deny'): void;
}
/** What the cursor rests on inside a menu, so the scene can show it. */
export interface Peek { build?: BaseId; upgrade?: boolean; mate?: Tower }

const ROOT = `
<div class="hud" hidden>
  <div class="purse frame">
    <span title="Золото"><img src="./ui/coin.webp" alt=""><b id="gold"></b></span>
    <span title="Сколько ещё выдержат ворота"><img src="./ui/gate.webp" alt=""><b id="lives"></b></span>
  </div>
  <div class="wave frame">
    <div class="wave-top"><b id="wave-n"></b><span id="wave-t"></span></div>
    <div class="foes" id="foes"></div>
    <button class="btn hot" id="call"></button>
  </div>
  <div class="tools">
    <button class="btn" id="speed" title="Скорость (F)"></button>
    <button class="btn glyph" id="book" title="Слияния (Tab)">${GLYPH.book}</button>
    <button class="btn glyph" id="pause" title="Пауза (Esc)">${GLYPH.pause}</button>
  </div>
  <div class="boss" id="boss" hidden><b></b><div><i></i><u></u></div></div>
  <div class="news" id="news"></div>
  <div class="meet" id="meet"></div>
  <button class="bell" id="bell" aria-label="Ударить в колокол"><i class="aura"></i><img class="cold" src="./ui/bell.webp" alt=""><img class="lit" src="./ui/bell.webp" alt=""><span></span></button>
  <div class="spells" id="spells"></div>
  <div class="hint" id="hint" hidden></div>
</div>
<div class="marks" id="marks"></div>
<div class="ring" id="ring" hidden></div>
<div class="card frame" id="card" hidden></div>`;

/** Everything drawn over the battle. Reads the simulation, reports clicks through Actions. */
export class Hud {
  private readonly el = {} as Record<string, HTMLElement>;
  private last: Record<string, string | number> = {};
  private open: { spot: number; tower: Tower | null; level: number } | null = null;
  private met = new Set<string>(save.json('siege.met') ?? []);
  private meets: EnemyId[] = []; private meetT = 0;
  peek: Peek = {};
  /** The spell being aimed. */
  aim: SpellId | null = null;
  noSpell(id: SpellId) { const b = this.el.spells.querySelector(`[data-s="${id}"]`); if (b) replay(b, 'no'); }

  constructor(private root: HTMLElement, private act: Actions) {
    root.insertAdjacentHTML('beforeend', ROOT);
    for (const id of ['gold', 'lives', 'wave-n', 'wave-t', 'foes', 'call', 'speed', 'book', 'pause', 'boss', 'news', 'meet', 'bell', 'spells', 'hint', 'marks', 'ring', 'card']) this.el[id] = $('#' + id, root);
    this.el.call.onclick = () => act.call(); this.el.speed.onclick = () => act.speed(); this.el.pause.onclick = () => act.pause(); this.el.book.onclick = () => act.book(); this.el.bell.onclick = () => act.ring();
    // Space belongs to the bell: a clicked button must not keep the keyboard.
    root.addEventListener('pointerup', () => (document.activeElement as HTMLElement | null)?.tagName === 'BUTTON' && (document.activeElement as HTMLElement).blur());
  }
  show(on: boolean) { $('.hud', this.root).hidden = !on; if (!on) { this.closeMenu(); this.marks([]); this.el.meet.innerHTML = this.el.news.innerHTML = ''; this.meets = []; } this.last = {}; }
  private set(k: string, v: string | number, fn: (e: HTMLElement) => void) { if (this.last[k] !== v) { this.last[k] = v; fn(this.el[k] ?? this.el.bell); } }
  private text(k: string, v: string) { this.set(k, v, e => { e.textContent = v; }); }

  update(sim: Sim, speed: number, dt: number) {
    this.sim = sim;
    this.set('bellOn', sim.level.bell ? 1 : 0, () => { this.el.bell.hidden = !sim.level.bell; });
    const gold = Math.floor(sim.gold), rest = sim.resting;
    this.text('gold', String(gold));
    $('.hud', this.root).classList.toggle('done', sim.state !== 'play');
    this.set('lives', sim.lives, e => { e.textContent = String(sim.lives); e.classList.toggle('low', sim.lives <= 5); if (typeof this.shown === 'number' && sim.lives < this.shown) replay(e.parentElement!, 'knock'); this.shown = sim.lives; });
    this.text('speed', `×${speed}`);
    this.text('wave-n', sim.wave ? `Волна ${sim.wave} из ${sim.waves}` : 'Перед боем');
    this.text('wave-t', rest ? (sim.wave || sim.rest < 100 ? `через ${Math.max(0, Math.ceil(sim.rest))} с` : '') : '');
    const boss = sim.enemies.find(e => ENEMIES[e.id].boss && !e.dead);
    const list: Partial<Record<EnemyId, number>> = {};
    if (rest) for (const p of sim.next) list[p.id] = (list[p.id] ?? 0) + p.n;
    const foes = rest ? list : sim.remaining, key = Object.entries(foes).map(x => x.join('')).join();
    this.set('foes', key, e => { e.innerHTML = Object.entries(foes).map(([id, n]) => `<span title="${ENEMIES[id as EnemyId].name}"><img src="${icon(id)}" alt="">${n}</span>`).join(''); });
    this.set('call', rest ? `${sim.wave}/${sim.early}` : '', e => { (e as HTMLButtonElement).hidden = !rest; e.innerHTML = sim.wave ? `Начать сейчас <span class="price"><img src="./ui/coin.webp" alt="">+${sim.early}</span>` : 'Начать бой'; });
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
    this.card(`<h3>Свободное место</h3><p>Наведи на башню, чтобы узнать, что она умеет.</p>`);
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
    this.beside(cx, cy, 160);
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
  marks(list: { key: string; x: number; y: number; cls: string; html: string; click?: () => void }[]) {
    const seen = new Set<string>();
    for (const m of list) {
      seen.add(m.key);
      let e = this.pool.get(m.key);
      if (!e) { e = document.createElement('div'); e.innerHTML = m.html; if (m.click) e.onclick = m.click; this.el.marks.append(e); this.pool.set(m.key, e); }
      if (e.className !== m.cls) e.className = m.cls;
      e.style.transform = `translate(${m.x.toFixed(1)}px, ${m.y.toFixed(1)}px)`;
    }
    for (const [k, e] of this.pool) if (!seen.has(k)) { e.remove(); this.pool.delete(k); }
  }

  // ---------------------------------------------------------------- words
  news(title: string, sub = '', tone = '') { const e = document.createElement('div'); e.className = tone; e.innerHTML = `<b>${title}</b>${sub && `<span>${sub}</span>`}`; this.el.news.replaceChildren(e); e.addEventListener('animationend', () => e.remove()); }
  hint(html: string | null) { this.set('hint', html ?? '', e => { e.hidden = !html; if (html) { e.innerHTML = html; replay(e, 'in'); } }); }
  /** A newcomer gets a short introduction, once ever. */
  meet(id: EnemyId) {
    if (this.met.has(id)) return;
    this.met.add(id); save.set('siege.met', JSON.stringify([...this.met]));
    this.meets.push(id);
    if (this.meets.length === 1) { this.meetT = 0; }
  }
  private nextMeet() {
    const box = this.el.meet;
    if (box.firstChild) { box.innerHTML = ''; this.meets.shift(); this.meetT = 0.4; return; }
    const d = ENEMIES[this.meets[0]];
    box.innerHTML = `<div class="frame"><img src="${icon(this.meets[0])}" alt=""><div><h3>${d.name}</h3><p>${d.about}</p></div></div>`;
    this.meetT = 7;
  }
}
/** Restart a one-off CSS animation. */
export function replay(e: Element, cls: string) { e.classList.remove(cls); void (e as HTMLElement).offsetWidth; e.classList.add(cls); }

/** All ten merges on one sheet; those that need a tower still to come are dimmed. */
export function mergeSheet(have: BaseId[]) {
  const seen = new Set<string>(), all = BASE_IDS.flatMap((a, i) => BASE_IDS.slice(i).flatMap(b => { const m = merged(a, b)!; if (seen.has(m)) return []; seen.add(m); return [{ a, b, m, ok: have.includes(a) && have.includes(b) }]; }));
  return `<div class="sheet">${all.sort((x, y) => +y.ok - +x.ok).map(({ a, b, m, ok }) => { const d = TOWERS[m]; return `<div${ok ? '' : ' class="later"'}><span class="sum"><img src="${icon(a)}" alt="${TOWERS[a].name}"><i>+</i><img src="${icon(b)}" alt="${TOWERS[b].name}"></span><img class="big" src="${icon(m)}" alt=""><div><h3>${d.name}</h3><p>${ok ? d.about : 'Одна из этих башен откроется дальше по карте.'}</p></div></div>`; }).join('')}</div>`;
}
