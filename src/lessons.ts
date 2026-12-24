import { type BaseId, ENEMIES, isBase } from './game/data';
import type { Sim, Tower } from './game/sim';
import { save } from './save';

type At = { spot: number } | { dish: string } | { gate: true } | { bell: true } | { spell: 'rain' | 'wall' };
/** One line of help. `at` is what the pointer shows, `to` is where it drags. */
export interface Tip { html: string; at?: At; to?: At; /** Number of the lesson on the first level. */ step?: number }
const LESSONS = ['first', 'build', 'start', 'merge', 'up'];
export const STEPS = LESSONS.length;

/** Teaches by doing: every line stays only until the player has done it once, ever. */
export class Lessons {
  private readonly known: Set<string>;
  constructor() { const l = save.json('siege.known'); this.known = new Set(Array.isArray(l) ? l.filter(x => typeof x === 'string') : []); if (this.known.has('build')) for (const k of ['first', 'start']) this.known.add(k); }
  knows(k: string) { return this.known.has(k); }
  learn(...l: string[]) { const n = this.known.size; for (const k of l) this.known.add(k); if (this.known.size > n) this.keep(); }
  /** The first level is a lesson until all of it is learnt. */
  get on() { return LESSONS.some(k => !this.known.has(k)); }
  skip() { this.learn(...LESSONS); }
  again() { for (const k of LESSONS) this.known.delete(k); this.keep(); }
  private keep() { save.set('siege.known', JSON.stringify([...this.known])); }

  /** What the player has just shown they can do. */
  watch(s: Sim) {
    if (s.towers.length) this.learn('first');
    if (s.towers.length > 1) this.learn('build');
    if (s.wave) this.learn('first', 'build', 'start');
    if (s.merges) this.learn('merge');
    if (s.towers.some(t => t.level > 1 && (isBase(t.id) || t.level > 2))) this.learn('up');
    if (s.rings) this.learn('bell');
    for (const m of s.magic) if (m.n < m.max) this.learn(m.id);
  }
  /** Waits with the next wave while the player is being shown how to merge. */
  holds(s: Sim) { return s.level.n === 1 && !this.knows('merge') && !!this.pair(s) && s.gold >= s.mergeCost; }
  private pair(s: Sim): [Tower, Tower] | null {
    const l = s.towers.filter(t => isBase(t.id));
    // Two different towers show more than two alike.
    for (const a of l) for (const b of l) if (a !== b && a.id !== b.id) return [a, b];
    return l.length > 1 ? [l[0], l[1]] : null;
  }

  private near(s: Sim, spots: number[]) { const t = s.towers[0], far = (i: number) => Math.hypot(s.field.spots[i][0] - t.x, s.field.spots[i][1] - t.z); return [...spots].sort((a, b) => far(a) - far(b))[0]; }

  /** `menu` is the spot whose menu is open, `spots` the free spots from the best one down. */
  tip(s: Sim, menu: number, spots: number[]): Tip | null {
    const first = s.level.n === 1, dish = (id: BaseId | 'up') => ({ dish: id });
    if (!s.wave) {
      if (!this.knows('first')) return menu >= 0 ? { html: 'Выбери <b>лучников</b>: они бьют далеко и часто.', at: dish('arrow'), step: 1 } : { html: 'Мёртвые пойдут по дороге к воротам. Нажми на <b>круг у дороги</b> и поставь башню.', at: { spot: spots[0] }, step: 1 };
      if (!this.knows('build')) return menu >= 0 && !s.at(menu) ? { html: 'Теперь <b>жаровня</b>: её огонь жжёт сразу нескольких.', at: dish('fire'), step: 2 } : { html: 'Золота хватит ещё на одну башню. Поставь её <b>рядом</b>.', at: { spot: this.near(s, spots) }, step: 2 };
      if (!this.knows('start')) return { html: 'Отсюда придут враги, на значке видно кто. Нажми на него, чтобы <b>начать бой</b>.', at: { gate: true }, step: 3 };
    }
    if (s.towers.some(t => t.chained > 0) && s.soul >= s.need) return { html: 'Король сковал башни. <b>Удар колокола</b> порвёт цепи.', at: { bell: true } };
    if (s.soul >= s.need && s.bell <= 0 && s.enemies.some(e => e.id === 'morena') && s.enemies.filter(e => e.shell > 0).length > 5) return { html: 'Морена одела мёртвых в лёд. <b>Удар колокола</b> разобьёт все панцири сразу.', at: { bell: true } };
    if (!this.knows('ice') && s.ice.length && s.wave && s.enemies.some(e => s.ice.some(c => Math.hypot(e.x - c.x, e.z - c.z) < c.r))) return { html: 'Под мёртвыми <b>тонкий лёд</b>. Он трескается от ударов башен, а сильнее всего от огня. Когда лёд проломится, они утонут.' };
    if (!this.knows('bell') && s.level.bell && s.bell <= 0 && s.soul >= s.need) return { html: 'Колокол полон. Нажми <b>Пробел</b>, когда врагов соберётся много: башни ненадолго озвереют.', at: { bell: true } };
    if (!this.knows('rain') && s.spell('rain')?.n && s.enemies.length > 7) return { html: 'У тебя есть <b>огненный дождь</b>. Нажми <b>E</b> и укажи на толпу.', at: { spell: 'rain' } };
    if (!this.knows('wall') && s.spell('wall')?.n && s.enemies.some(e => !ENEMIES[e.id].free && !e.under && e.d > s.field.roads[e.road].length * 0.6)) return { html: 'Враги близко к воротам. Нажми <b>R</b> и перегороди дорогу <b>заслоном</b>.', at: { spell: 'wall' } };
    if (!this.knows('merge') && s.gold >= s.mergeCost) {
      const p = this.pair(s);
      if (p) return { html: `Две башни можно слить в новую, намного сильнее${s.mergeCost ? `. Это стоит ${s.mergeCost} золота` : ''}. <b>Перетащи одну на другую.</b>`, at: { spot: p[0].spot }, to: { spot: p[1].spot }, step: first ? 4 : undefined };
    }
    if (this.knows('merge') && !this.knows('up')) {
      const t = s.towers.filter(t => { const p = s.upgradePrice(t); return p !== null && p <= s.gold; }).sort((a, b) => +isBase(a.id) - +isBase(b.id))[0];
      if (t) return menu === t.spot ? { html: 'Стрелка вверх <b>улучшит</b> башню: она станет бить сильнее.', at: dish('up'), step: first ? 5 : undefined } : { html: 'Золото лучше не копить. Нажми на башню, чтобы <b>улучшить</b> её.', at: { spot: t.spot }, step: first ? 5 : undefined };
    }
    return null;
  }
}
