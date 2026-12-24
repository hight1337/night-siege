import type { Campaign } from '../campaign';
import { BASE_IDS, type BranchId, PARENTS, type RelicId, RELICS, SPELL_IDS, SPELLS, type TowerId, TOWERS, TREE } from '../game/data';
import { type Gift, GIFTS, LEVELS, PLACES, placeOf } from '../game/levels';
import { icon, replay } from './hud';
import CELLS from './keep.json';
import { Air } from './air';

type House = BranchId | 'relic';
const HOUSES: Record<House, [name: string, about: string]> = {
  arrow: ['Стрельбище', 'Усиливает все башни со стрелами.'], fire: ['Кузница', 'Усиливает все башни с огнём.'], ice: ['Ледник', 'Усиливает все башни с холодом.'], bolt: ['Громовая вышка', 'Усиливает все башни с молнией.'],
  fort: ['Казна', 'Отвечает за золото, ворота и слияния.'], bell: ['Звонница', 'Делает удар колокола сильнее.'], magic: ['Башня магов', 'Усиливает твои заклинания.'], relic: ['Часовня', 'Здесь лежат реликвии. Надетые действуют в каждом бою.'],
};
/** The court is painted on a taller sheet than the one its cells were measured on. */
const PIC = 2400, SHEET = 1800, SPAN = 58, SAFE = { x0: 470, x1: 1965, y0: 430, y1: 1990 };
const down = (percentFromBottom: number) => ((100 - percentFromBottom) / 100 * SHEET + (PIC - SHEET) / 2) / PIC * 100;
/** How much, in as few signs as possible: stands on the picture itself. */
const TAG: Record<string, string> = { arrow1: '+20%', arrow2: '+10%', arrow4: '×2', fire1: '+25%', fire2: '+20%', fire3: '+10%', ice1: '+10%', ice3: '+10%', bolt1: '+20%', bolt2: '+1', bolt4: '12 с', fort1: '+40', fort2: '+8', fort3: '−20', fort4: '+10%', bell1: '+33%', bell2: '+3 с', bell3: '3 с', magic1: '−20%', magic2: '+3', magic3: '+3 с', magic4: '×2', glass: '×3', lamp: '12-й', heart: '1-й', ring: '0', crown: '4 с', horn: '−0,5 с', scale: '3 с', pearl: '+15%', mirror: '4 с' };
/** The relic and the tower made of ice share a name, so relics keep their pictures under one of their own. */
export const relicIcon = (id: RelicId) => icon(`relic_${id}`);
const art = (id: string, src = icon(id)) => `<div class="pic"><img src="${src}" alt="">${TAG[id] ? `<b>${TAG[id]}</b>` : ''}</div>`;
const star = '<img src="./ui/star.webp" alt="звёзд">';
const LOCK = '<img class="mark" src="./ui/lock.webp" alt="">', DONE = '<img class="mark" src="./ui/seal.webp" alt="">';

/** The fortress between battles: every improvement bought builds its house one step further. */
export class Keep {
  readonly el = document.createElement('div');
  private at: House;
  private yard: HTMLElement; private side: HTMLElement; private air: Air;
  constructor(private c: Campaign, private act: { sound(n: 'click' | 'deny' | 'hover' | 'gain'): void; leave(): void }, at?: House) {
    // Opens on the house where something can be done.
    this.at = at ?? (c.idle ? 'relic' : TREE.find(b => b.perks.some(p => c.can(p.id)))?.id ?? 'arrow');
    this.el.className = 'keep';
    this.el.innerHTML = `<div class="yard"><img class="court" src="./ui/keep.webp" alt="">${(Object.keys(HOUSES) as House[]).map(h => {
      const [x0, x1, y0, y1] = (CELLS as Record<string, number[]>)[h], top = down(y1), bottom = down(y0), mid = x0 + 6.6 / SPAN * 100;
      return `<div class="step" data-s="${h}" style="left:${x0}%;top:${top}%;width:${x1 - x0}%"></div><button class="house" data-h="${h}" style="left:${mid - 9}%;width:18%;top:${top + (bottom - top) * 0.3}%;height:${(bottom - top) * 0.7}%"><span><b>${HOUSES[h][0]}</b><i></i></span></button>`;
    }).join('')}</div><div class="dawn"></div><canvas class="air"></canvas><aside class="frame"></aside>`;
    this.yard = this.el.querySelector('.yard')!; this.side = this.el.querySelector('aside')!; this.air = new Air(this.el.querySelector('canvas')!, b => this.owned(b));
    for (const b of this.yard.querySelectorAll<HTMLElement>('.house')) b.onclick = () => { this.act.sound('click'); this.at = b.dataset.h as House; this.paint(); };
    for (const b of TREE) this.build(b.id, false);
    this.paint();
  }
  private owned(b: BranchId) { return TREE.find(t => t.id === b)!.perks.filter(p => this.c.perks.has(p.id)).length; }
  /** Shows a house at its present step; a new step grows out of the ground over the old one. */
  private build(b: BranchId, grow: boolean) {
    const box = this.yard.querySelector<HTMLElement>(`[data-s="${b}"]`)!, n = this.owned(b), old = [...box.children];
    if (!n) { box.replaceChildren(); return; }
    const i = new Image(); i.src = `./ui/keep/${b}${n}.webp`; i.alt = '';
    if (!grow) { box.replaceChildren(i); return; }
    i.className = 'grow'; box.append(i);
    i.addEventListener('animationend', () => { i.className = ''; for (const o of old) o.remove(); });
  }
  fit() {
    const W = innerWidth - this.side.offsetWidth, H = innerHeight, k = Math.max(W / PIC, H / PIC, Math.min(W / (SAFE.x1 - SAFE.x0), H / (SAFE.y1 - SAFE.y0))), slide = (win: number, a: number, b: number) => Math.min(0, Math.max(win - PIC * k, win / 2 - (a + b) / 2 * k));
    Object.assign(this.yard.style, { width: `${PIC * k}px`, height: `${PIC * k}px`, left: `${slide(W, SAFE.x0, SAFE.x1)}px`, top: `${slide(H, SAFE.y0, SAFE.y1)}px` });
    // the widest sign must not reach past the edge of the court
    this.yard.style.setProperty('--s', String(Math.max(0.7, Math.min(1, 216 * k / (6.3 * parseFloat(getComputedStyle(document.documentElement).fontSize))))));
    this.air.place(W, H, PIC * k, slide(W, SAFE.x0, SAFE.x1), slide(H, SAFE.y0, SAFE.y1));
  }
  private paint() {
    const { c } = this;
    for (const h of this.yard.querySelectorAll<HTMLElement>('.house')) {
      const id = h.dataset.h as House, b = TREE.find(b => b.id === id), open = !b || c.branchOpen(b.id), can = b ? b.perks.some(p => c.can(p.id)) : c.idle;
      h.className = `house${id === this.at ? ' on' : ''}${open ? '' : ' shut'}${can ? ' can' : ''}`;
      h.querySelector('i')!.innerHTML = !open ? LOCK : (b ? b.perks.map(p => `<u${c.perks.has(p.id) ? ' class="own"' : ''}></u>`) : Array.from({ length: c.niches }, (_, k) => `<u${c.worn[k] ? ' class="own"' : ''}></u>`)).join('');
      h.setAttribute('aria-label', HOUSES[id][0] + (open ? '' : '. Пока закрыто'));
    }
    const [name, about] = HOUSES[this.at], b = TREE.find(b => b.id === this.at);
    this.side.innerHTML = `<header><span class="count" title="Свободные звёзды">${star}${c.free}</span><p>${c.free ? 'свободных звёзд' : 'Звёзды дают за уровни'}</p><button class="btn" data-a="ok">К карте</button></header>
      <div class="what"><h2>${name}</h2><div><p>${about}</p>${b ? this.helps(b.id) : ''}</div></div>
      <div class="rows">${b ? this.steps(b.id) : this.relics()}</div>
      ${c.perks.size && b ? '<footer><button class="link" data-a="reset">Вернуть все звёзды и разложить заново</button></footer>' : ''}`;
    this.side.onclick = ev => {
      const e = (ev.target as HTMLElement).closest('button');
      if (!e) return;
      if (e.dataset.a === 'ok') { this.act.sound('click'); this.act.leave(); }
      else if (e.dataset.a === 'reset') { this.act.sound('click'); c.reset(); for (const b of TREE) this.build(b.id, false); this.paint(); }
      else if (e.dataset.p) {
        const id = e.dataset.p;
        if (!c.buy(id)) { this.act.sound('deny'); replay(e, 'no'); return; }
        this.act.sound('gain'); this.build(this.at as BranchId, true); this.air.burst(this.at as BranchId); this.paint();
        const row = this.side.querySelector(`[data-row="${id}"]`); if (row) replay(row, 'bought');
      } else if (e.dataset.r) { if (c.wear(e.dataset.r as any)) { this.act.sound('gain'); this.paint(); } }
    };
    this.fit();
  }
  /** Whom this house makes stronger, as pictures. */
  private helps(b: BranchId) {
    if (b === 'magic') return `<div class="helps">${SPELL_IDS.map(s => `<img src="${icon(s)}" alt="${SPELLS[s].name}" title="${SPELLS[s].name}. ${SPELLS[s].about}">`).join('')}</div>`;
    if (!BASE_IDS.includes(b as any)) return '';
    return `<div class="helps">${(Object.keys(TOWERS) as TowerId[]).filter(t => PARENTS[t].includes(b as any)).map(t => `<img src="${icon(t)}" alt="${TOWERS[t].name}" title="${TOWERS[t].name}">`).join('')}</div>`;
  }
  private steps(b: BranchId) {
    const { c } = this, T = TREE.find(t => t.id === b)!, open = c.branchOpen(b), from = LEVELS[c.opensAfter(b) - 1];
    return T.perks.map((p, i) => {
      const own = c.perks.has(p.id), can = c.can(p.id), before = i > 0 && !c.perks.has(T.perks[i - 1].id);
      const deed = own ? `<em class="done">${DONE}Куплено</em>` : can ? `<button class="btn hot" data-p="${p.id}" aria-label="Купить: ${p.name}">Купить ${star}${p.cost}</button>` : '';
      const why = deed ? '' : !open ? `<em>${LOCK}Откроется после этапа «${from.name}»</em>` : before ? `<em>${LOCK}Сначала «${T.perks[i - 1].name}»<span class="cost">${star}${p.cost}</span></em>` : `<em class="poor">Не хватает звёзд<span class="cost">${star}${c.free} из ${p.cost}</span></em>`;
      return `<section data-row="${p.id}" class="${own ? 'own' : can ? 'can' : 'wait'}">${art(p.id)}<div><h3>${p.name}</h3><p>${p.about}</p>${why}</div>${deed ? `<div class="deed">${deed}</div>` : ''}</section>`;
    }).join('');
  }
  private relics() {
    const { c } = this, after = (g: Gift) => LEVELS[Number(Object.keys(GIFTS).find(n => GIFTS[Number(n)].includes(g))) - 1].name;
    // Relics of a land not yet reached stay a promise.
    const known = RELICS.filter(r => c.reached(placeOf(r.from))), ahead = PLACES.filter(p => !c.reached(p) && RELICS.some(r => placeOf(r.from) === p));
    const more = c.niches < 2 ? ` Второе место откроется после этапа «${after('niche')}».` : c.niches < 3 && c.reached(PLACES[1]) ? ` Третье место откроется после этапа «${after('niche3')}».` : '';
    return `<p class="niches">Надето ${c.worn.length} из ${c.niches}.${more}</p>` + known.map(r => {
      const has = c.has(r.id), on = c.worn.includes(r.id), l = LEVELS[r.from - 1];
      return `<section class="${on ? 'own' : has ? 'can' : 'wait'}">${art(r.id, relicIcon(r.id))}<div><h3>${r.name}</h3><p>${r.about}</p>${has ? '' : `<em>${LOCK}${r.stars > 1 ? 'Три звезды' : 'Победа'} на этапе «${l.name}»</em>`}</div>${has ? `<div class="deed"><button class="btn${on ? '' : ' hot'}" data-r="${r.id}">${on ? 'Снять' : 'Надеть'}</button></div>` : ''}</section>`;
    }).join('') + ahead.map(p => `<p class="niches">Другие реликвии ждут на землях «${p.name}».</p>`).join('');
  }
}
