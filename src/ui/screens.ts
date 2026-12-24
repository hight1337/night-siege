import type { Campaign } from '../campaign';
import { type BaseId, ENEMIES, type EnemyId, type RelicId, RELICS, SPELLS, TOWERS } from '../game/data';
import { type Gift, GIFTS, LEVELS, type Place, placeOf, PLACES } from '../game/levels';
import type { Sim } from '../game/sim';
import { Keep, relicIcon } from './keep';
import MAP1 from './map1.json';
import MAP2 from './map2.json';
import { clock, icon, mergeSheet, replay } from './hud';

export interface ScreenActions { fight(n: number): void; map(): void; title(): void; resume(): void; again(): void; volume(k: 'music' | 'sfx', v: number): void; shake(v: number): void; sound(n: 'click' | 'deny' | 'hover' | 'gain'): void; /** The player is looking at this level: its ground can start loading. */ soon(n: number): void }
export interface Levels { music: number; sfx: number; shake: number }
export interface Outcome { stars: number; more: number; gifts: Gift[]; relic: RelicId | null }

const LOCK = '<svg viewBox="0 0 40 40"><path d="M12 18v-5a8 8 0 0 1 16 0v5h3v16H9V18Zm4 0h8v-5a4 4 0 0 0-8 0Z"/></svg>';
const GIFT: Record<Gift, [string, string, string]> = {
  arrow: ['', '', ''], fire: ['', '', ''],
  ice: [icon('ice'), TOWERS.ice.name, TOWERS.ice.about], bolt: [icon('bolt'), TOWERS.bolt.name, TOWERS.bolt.about],
  bell: ['./ui/bell.webp', 'Колокол', 'Заряжается от убитых врагов. Ударь в него, и все башни на время озвереют.'],
  top: ['./ui/star.webp', 'Третий уровень башен', 'Любую башню теперь можно улучшить ещё раз.'],
  rain: [icon('rain'), SPELLS.rain.name, `${SPELLS.rain.about} Клавиша ${SPELLS.rain.key}.`], wall: [icon('wall'), SPELLS.wall.name, `${SPELLS.wall.about} Клавиша ${SPELLS.wall.key}.`],
  niche: [relicIcon('ring'), 'Второе место для реликвии', 'Теперь в бой можно брать сразу две.'],
  niche3: [relicIcon('ring'), 'Третье место для реликвии', 'Теперь в бой можно брать сразу три.'],
};
/** The picture of the map in pixels and the part of it that must always stay in sight. */
const NODES: Record<number, number[][]> = { 1: MAP1, 2: MAP2 };
const PIC = { w: 2400, h: 1900 }, SAFE = { x0: 150, x1: 2250, y0: 300, y1: 1650 };

/** Title, map of the campaign, improvements, pause and results: everything that is not the battle itself. */
export class Screens {
  private title: HTMLElement | null = null; private chart: HTMLElement | null = null; private veil: HTMLElement | null = null;
  private onClose: (() => void) | null = null; /** The land last looked at. */ private land: Place = PLACES[0];
  constructor(private root: HTMLElement, private act: ScreenActions, private camp: Campaign, private levels: () => Levels) { addEventListener('resize', () => { this.fit(); if (this.veil === this.yard?.el) this.yard?.fit(); }); }
  get open() { return !!this.veil; }
  get onMap() { return !!this.chart; }

  showTitle() {
    this.close(false); this.hide();
    const e = (this.title = document.createElement('div')), c = this.camp, l = LEVELS[c.current - 1];
    e.className = 'title';
    e.innerHTML = `<h1><img class="logo" src="./ui/logo.webp" alt="Ночная осада"></h1>
      <div class="start"><button class="btn hot" data-a="go">${c.total ? 'Продолжить' : 'Играть'}</button>${c.total ? `<p>${c.done ? 'Все земли свободны' : `${c.place.name}: ${l.name}`}<span class="count"><img src="./ui/star.webp" alt="Звёзды:">${c.total} из ${LEVELS.length * 3}</span></p>` : ''}
      <button class="btn" data-a="book">Слияния башен</button><button class="btn" data-a="set">Настройки</button></div>`;
    e.onclick = ev => {
      const a = (ev.target as HTMLElement).closest('button')?.dataset.a;
      if (!a) return;
      this.act.sound('click');
      if (a === 'go') this.act.map(); else if (a === 'book') this.book(); else this.settings();
    };
    this.root.append(e);
  }
  /** Takes the title and the map away. */
  hide() { this.title?.remove(); this.chart?.remove(); this.title = this.chart = null; }

  // ---------------------------------------------------------------- the map
  /** `won` is the level just beaten: its stars land and the road to the next one opens before the player's eyes. */
  showMap(won = 0, first = false, place: Place = won ? placeOf(won) : this.camp.place) {
    this.close(false); this.hide(); this.land = place;
    const e = (this.chart = document.createElement('div')), c = this.camp;
    e.className = 'chart';
    e.innerHTML = `<div class="land"><img src="./ui/map${place.id}.webp" alt="">${LEVELS.filter(l => placeOf(l.n) === place).map((l, i) => {
      const at = NODES[place.id][i], open = c.open(l.n), best = c.best(l.n), next = open && !best;
      return `<button class="node${open ? '' : ' shut'}${next ? ' next' : ''}${won === l.n ? ' won' : ''}${first && l.n === won + 1 ? ' fresh' : ''}" data-n="${l.n}" style="left:${at[0]}%;top:${at[1]}%" aria-label="Этап ${i + 1}. ${l.name}${open ? '' : '. Пока закрыт'}"><i>${open ? i + 1 : LOCK}</i>${best ? `<span class="got">${stars(best)}</span>` : ''}<b>${l.name}</b></button>`;
    }).join('')}</div>
    <header><h2>${place.name}</h2><span class="count" title="Собрано звёзд"><img src="./ui/star.webp" alt="Звёзды:">${c.starsIn(place)} из ${(place.to - place.from + 1) * 3}</span>${PLACES.filter(p => p !== place).map(p => c.reached(p) ? `<button class="btn${p === c.place ? ' hot' : ''}${first && won === p.from - 1 ? ' fresh' : ''}" data-p="${p.id}">${p.name}</button>` : `<button class="btn shut" data-p="${p.id}" title="Откроется, когда пройдёшь последний этап этой земли"><img src="./ui/lock.webp" alt="Закрыто:">${p.name}</button>`).join('')}</header>
    <nav><button class="btn${c.anything || c.idle ? ' hot' : ''}" data-a="keep">Крепость${c.free ? `<span class="count"><img src="./ui/star.webp" alt="свободных звёзд:">${c.free}</span>` : ''}</button><button class="btn" data-a="book">Слияния</button><button class="btn" data-a="set">Настройки</button><button class="btn" data-a="out">В меню</button></nav>`;
    e.onclick = ev => {
      const b = (ev.target as HTMLElement).closest('button');
      if (!b) return;
      if (b.dataset.p) {
        const p = PLACES.find(p => p.id === Number(b.dataset.p))!;
        if (!c.reached(p)) { this.act.sound('deny'); replay(b, 'no'); return; }
        this.act.sound('click'); this.showMap(0, false, p); return;
      }
      if (b.dataset.n) {
        const n = Number(b.dataset.n);
        if (!c.open(n)) { this.act.sound('deny'); replay(b, 'no'); return; }
        this.act.sound('click'); this.level(n); return;
      }
      this.act.sound('click');
      const a = b.dataset.a;
      if (a === 'keep') this.keep(); else if (a === 'book') this.book(); else if (a === 'set') this.settings(); else this.act.title();
    };
    this.root.append(e); this.fit();
    if (c.place === place) this.act.soon(c.current);
  }
  /** The picture covers the window, but never so large that a level falls off the edge. */
  private fit() {
    const l = this.chart?.querySelector<HTMLElement>('.land');
    if (!l) return;
    const W = innerWidth, H = innerHeight, k = Math.min(Math.max(W / PIC.w, H / PIC.h), W / (SAFE.x1 - SAFE.x0), H / (SAFE.y1 - SAFE.y0)), w = PIC.w * k, h = PIC.h * k;
    const slide = (win: number, size: number, a: number, b: number) => size <= win ? (win - size) / 2 : Math.min(0, Math.max(win - size, win / 2 - (a + b) / 2 * k));
    Object.assign(l.style, { width: `${w}px`, height: `${h}px`, left: `${slide(W, w, SAFE.x0, SAFE.x1)}px`, top: `${slide(H, h, SAFE.y0, SAFE.y1)}px` });
    l.style.setProperty('--k', String(Math.max(0.72, Math.min(1.25, k * 1.55))));
  }
  private level(n: number) {
    const l = LEVELS[n - 1], best = this.camp.best(n), who = [...new Set(l.waves.flat().map(p => p.id))] as EnemyId[], roads = new Set(l.waves.flat().map(p => p.road)).size;
    this.act.soon(n);
    this.panel('', `<h2>${l.name}</h2>${best ? `<div class="stars small">${stars(best)}</div>` : ''}<p>${l.about}</p><div class="foes">${who.map(id => `<span title="${ENEMIES[id].name}"><img src="${icon(id)}" alt="${ENEMIES[id].name}"></span>`).join('')}</div>
      <dl class="tally"><dt>Волн</dt><dd>${l.waves.length}</dd>${roads > 1 ? '<dt>Дорог</dt><dd>2</dd>' : ''}<dt>Прочность ворот</dt><dd>${l.lives}</dd></dl>${this.prizes(n)}
      <button class="btn hot" data-a="go">В бой</button><button class="btn" data-a="no">Назад к карте</button>`,
      { go: () => { this.close(false); this.act.fight(n); }, no: () => this.close() }, () => {});
  }
  /** What this level still has to give. */
  private prizes(n: number) {
    const c = this.camp, list: [string, string, string][] = c.best(n) ? [] : (GIFTS[n] ?? []).map(g => [GIFT[g][0], GIFT[g][1], 'за победу']);
    for (const r of RELICS) if (r.from === n && !c.has(r.id)) list.push([relicIcon(r.id), r.name, r.stars > 1 ? 'за три звезды' : 'за победу']);
    return list.length ? `<div class="prizes"><h3>Можно получить</h3>${list.map(([i, a, b]) => `<div><img src="${i}" alt=""><b>${a}</b><span>${b}</span></div>`).join('')}</div>` : '';
  }
  /** A line on the map when something went wrong. */
  trouble(text: string) { this.panel('', `<h2>Не вышло</h2><p>${text}</p><button class="btn hot" data-a="ok">Понятно</button>`, { ok: () => this.close() }, () => {}); }

  // ---------------------------------------------------------------- the fortress
  private yard: Keep | null = null;
  keep() {
    this.close(false);
    this.yard = new Keep(this.camp, { sound: n => this.act.sound(n), leave: () => this.close() });
    this.veil = this.yard.el; { const p = this.land; this.onClose = () => this.showMap(0, false, p); }
    this.root.append(this.veil); this.yard.fit();
  }

  // ---------------------------------------------------------------- panels
  private panel(cls: string, html: string, on: Record<string, () => void>, onClose: (() => void) | null) {
    const calm = !!this.veil;
    this.close(false);
    const v = (this.veil = document.createElement('div'));
    v.className = `veil${calm ? ' calm' : ''}`; v.innerHTML = `<div class="frame panel ${cls}">${html}</div>`;
    v.onclick = ev => {
      if (ev.target === v && onClose) return this.close();
      const b = (ev.target as HTMLElement).closest('button');
      if (b?.dataset.a) { this.act.sound('click'); on[b.dataset.a](); }
    };
    this.onClose = onClose; this.root.append(v);
    const L = this.levels();
    for (const i of v.querySelectorAll('input')) {
      const k = i.name as keyof Levels, paint = () => i.style.setProperty('--v', `${i.value}%`);
      i.value = String(Math.round(L[k] * 100)); paint();
      i.oninput = () => { paint(); const x = Number(i.value) / 100; if (k === 'shake') this.act.shake(x); else this.act.volume(k, x); };
      i.onchange = () => { if (k === 'sfx') this.act.sound('click'); i.blur(); };
    }
  }
  /** Escape or a click beside the panel. */
  close(tell = true) { const f = this.onClose; if (tell && this.veil && !f) return; this.veil?.remove(); this.veil = null; this.onClose = null; if (tell) f?.(); }

  private static sliders = `<div class="set"><label for="s-m">Музыка</label><input id="s-m" name="music" type="range"><label for="s-s">Звуки</label><input id="s-s" name="sfx" type="range"><label for="s-k">Тряска экрана</label><input id="s-k" name="shake" type="range"></div>`;
  settings() { this.panel('', `<h2>Настройки</h2>${Screens.sliders}<button class="btn hot" data-a="ok">Готово</button>`, { ok: () => this.close() }, () => {}); }
  book(back: () => void = () => {}, have: BaseId[] = this.camp.towers) { this.panel('wide', `<header><h2>Слияния башен</h2><button class="btn" data-a="ok">Закрыть</button></header>${mergeSheet(have)}`, { ok: () => this.close() }, back); }
  pause() {
    this.panel('', `<h2>Пауза</h2>${Screens.sliders}<button class="btn hot" data-a="go">Продолжить</button><button class="btn" data-a="again">Начать заново</button><button class="btn" data-a="out">Уйти на карту</button>`,
      { go: () => this.close(), again: () => { this.close(false); this.act.again(); }, out: () => { this.close(false); this.act.map(); } }, () => this.act.resume());
  }
  result(sim: Sim, out: Outcome | null) {
    const rows: [string, string | number][] = [['Время', clock(sim.time)], ['Убито врагов', sim.kills], ['Слито башен', sim.merges]];
    if (sim.level.bell) rows.push(['Ударов в колокол', sim.rings]);
    if (out) rows.unshift(['Прочность ворот', `${sim.lives} из ${sim.full}`]); else rows.unshift(['Волна', `${sim.wave} из ${sim.waves}`]);
    const gifts = (out?.gifts ?? []).map(g => GIFT[g]), relic = RELICS.find(r => r.id === out?.relic);
    if (relic) gifts.push([relicIcon(relic.id), `Реликвия «${relic.name}»`, `${relic.about}${this.camp.worn.includes(relic.id) ? '' : ' Надень её в часовне.'}`]);
    const home = placeOf(sim.level.n), last = sim.level.n === home.to;
    const note = !out ? advice(sim, this.camp) : last && out.more && out.stars === out.more ? home.done : out.stars < 3 ? `Чтобы взять три звезды, сохрани воротам хотя бы ${Math.ceil(sim.full * 0.9)}.` : '';
    this.panel('', `<h2>${out ? 'Крепость выстояла' : 'Ворота пали'}</h2>${out ? `<div class="stars">${stars(out.stars)}</div>` : ''}${note ? `<p>${note}</p>` : ''}
      ${gifts.length ? `<div class="gifts"><h3>Теперь у тебя есть</h3>${gifts.map(g => `<div><img src="${g[0]}" alt=""><p><b>${g[1]}</b>${g[2]}</p></div>`).join('')}</div>` : `<dl class="tally">${rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`}
      <button class="btn hot" data-a="${out ? 'out' : 'again'}">${out ? 'Дальше' : 'Попробовать снова'}</button><button class="btn" data-a="${out ? 'again' : 'out'}">${out ? 'Сыграть ещё раз' : 'На карту'}</button>`,
      { again: () => { this.close(false); this.act.again(); }, out: () => { this.close(false); this.act.map(); } }, null);
  }
}
const stars = (n: number) => [1, 2, 3].map(i => `<img src="./ui/${i <= n ? 'star' : 'star_off'}.webp" alt="">`).join('');
/** One thing worth changing next time, taken from how this battle went. */
function advice(sim: Sim, c: Campaign) {
  if (c.anything) return `Не потрачено звёзд: ${c.free}. Потрать их в крепости.`;
  if (!sim.merges) return 'Попробуй сливать башни: две простые вместе бьют намного сильнее.';
  if (sim.level.bell && !sim.rings) return 'Колокол так и не прозвонил. Бей в него, когда толпа у ворот.';
  if (sim.magic.length && !sim.casts) return 'Заклинания так и не пригодились. Они восстанавливаются сами, поэтому не береги их.';
  if (sim.gold > 350) return `Осталось ${Math.floor(sim.gold)} золота. Его хватило бы ещё на пару улучшений.`;
  if (sim.enemies.some(e => e.id === 'king')) return 'Король почти дошёл сам. Прибереги колокол на тот момент, когда он скуёт башни.';
  if (sim.enemies.some(e => e.id === 'morena')) return 'Когда Морена оденет мёртвых в лёд, ударь в колокол: он разобьёт все панцири сразу.';
  if (sim.enemies.some(e => e.id === 'jotun')) return 'Ледолом боится огня, а холод ему нипочём. Ставь у дороги больше огненных башен.';
  if (sim.enemies.some(e => e.id === 'singer')) return 'Плакальщица лечит всех вокруг. Урони на неё огненный дождь или встреть её сильной башней.';
  if (sim.ice.length) return 'Огонь топит лёд быстрее всего. Поставь огненную башню там, где дорога идёт по озеру.';
  return 'Башни у поворотов достают до врагов дольше. Начни с них.';
}
