import './ui/style.css';
import { Mixer } from './audio/mixer';
import { Music } from './audio/music';
import { Sfx } from './audio/sfx';
import { bestiary } from './bestiary';
import { Campaign } from './campaign';
import { ENEMIES, type EnemyId, isBase, type SpellId, SPELLS, starsFor, TOWERS } from './game/data';
import { LEVELS, PLACES, placeOf } from './game/levels';
import { FIELDS } from './game/path';
import { Lessons, type Tip } from './lessons';
import { type Ev, Sim, type Tower } from './game/sim';
import { type Land, loadArmy, loadHome, loadLand } from './gfx/models';
import { Stage } from './gfx/stage';
import { View } from './gfx/view';
import { save } from './save';
import { $, Hud } from './ui/hud';
import { type Outcome, Screens, type Tab } from './ui/screens';

const canvas = $<HTMLCanvasElement>('#view'), ui = $('#ui');
ui.insertAdjacentHTML('beforeend', '<div class="load"><img src="./ui/logo.webp" alt="Ночная осада"><div class="track"><i></i></div></div>');
const curtain = $('.load', ui), track = $('.load i', ui);

start().catch(err => {
  console.error(err);
  curtain.innerHTML = '<p>Игра не запустилась: браузер не смог включить трёхмерную графику. Обнови браузер или включи в его настройках аппаратное ускорение, потом открой страницу снова.</p><button class="btn hot">Попробовать ещё раз</button>';
  $('button', curtain).onclick = () => location.reload();
});

/** The game is made for a mouse and a large screen: a phone gets told so before it downloads anything. */
async function askPhone() {
  if (!matchMedia('(pointer: coarse) and (hover: none)').matches || Math.min(screen.width, screen.height) > 700) return;
  const bar = $('.track', curtain), note = document.createElement('div'); note.className = 'note';
  note.innerHTML = '<p>Эта игра сделана для компьютера: в ней нужны мышь и большой экран. Открой ссылку там.</p><button class="btn">Всё равно открыть</button>';
  bar.style.display = 'none'; curtain.append(note);
  await new Promise<void>(ok => { $('button', note).onclick = () => ok(); });
  note.remove(); bar.style.display = '';
}

/** Fetches pictures of the interface ahead of time. A missing one is no reason to stop the game. */
const kept: HTMLImageElement[] = []; // the browser forgets a picture nobody holds
function pictures(...names: string[]) { return Promise.all(names.map(n => { const i = new Image(); kept.push(i); i.src = `./ui/${n}.webp`; return i.decode().catch(() => {}); })); }

async function start() {
  await askPhone();
  // ---------------------------------------------------------------- loading
  const stage = new Stage(canvas);
  await stage.init();
  const camp = new Campaign();
  // Frames, buttons and the map come before the towers, so no screen of the menu opens half bare.
  const dressed = pictures(`map${PLACES.indexOf(camp.place) + 1}`, 'panel', 'hide', 'btn', 'btn_hot', 'btn_off', 'dish', 'dish_hot', 'lock', 'star', 'star_off', 'coin');
  let got = 0;
  const HOME = 8, home = loadLand(HOME); // the fortress of the King's barrow stands behind the title
  const models = await loadHome(() => { track.style.width = `${80 * (1 - 0.88 ** ++got)}%`; });
  const view = new View(stage, models);
  view.setLand(await home);
  const cold = view.warm();
  track.style.width = '88%';
  await stage.compile();
  cold();
  await dressed;
  track.style.width = '100%';

  const mix = new Mixer(), music = new Music(mix), sfx = new Sfx(mix);
  void sfx.prepare();
  let shake = Number(save.get('siege.shake') ?? 0.5);
  stage.shakeScale = shake;

  // ---------------------------------------------------------------- state
  let sim: Sim | null = null, speed = 1, paused = false, over = 0, shown = false;
  /** Tower being joined to another one; `drag` while the button is held. */
  let join: { t: Tower; drag: boolean } | null = null, mate: Tower | null = null;
  let hover = -1;
  const mouse = { x: -999, y: -999, down: false, sx: 0, sy: 0, lx: 0, ly: 0, spot: -1, moved: false, pan: false, on: false };

  const hud = new Hud(ui, {
    build: (spot, id) => { if (sim?.build(spot, id)) hud.closeMenu(); else sfx.ui('deny'); },
    upgrade: t => { if (sim?.upgrade(t)) hud.openTower(t, sim); else sfx.ui('deny'); },
    sell: t => { sim?.sell(t); hud.closeMenu(); },
    merge: (a, b) => merge(a, b),
    startMerge: t => { hud.closeMenu(); join = { t, drag: false }; sfx.ui('click'); },
    close: () => hud.closeMenu(),
    skip: () => lessons.skip(),
    ring: () => ring(), spell: id => ready(id),
    speed: () => { speed = speed % 3 + 1; sfx.ui('click'); },
    pause: () => pause(), book: () => book(), foe: id => { if (bestiary.has(id)) { sfx.ui('click'); book('foes', id); } else sfx.ui('deny'); },
    sound: n => sfx.ui(n),
  });
  const screens = new Screens(ui, {
    fight, map: toMap, resume: () => setPaused(false), again: () => fight(sim!.level.n), lesson: () => void travel(LEVELS[0].field, () => { lessons.again(); play(1); }, true), title: toTitle, soon: n => void soon(LEVELS[n - 1].field).catch(() => {}),
    sound: n => sfx.ui(n),
    volume: (k, v) => mix.setVolume(k, v), shake: v => { shake = stage.shakeScale = v; save.set('siege.shake', String(v)); },
  }, camp, () => ({ ...mix.volume, shake }));

  // ---------------------------------------------------------------- between battles
  /** A dark cloth over the change of battlefields. */
  const cloth = document.createElement('div'); cloth.className = 'cloth'; cloth.innerHTML = '<p>Готовим башни</p><div class="track"><i></i></div>'; ui.append(cloth);
  const pauseFor = (ms: number) => new Promise(r => setTimeout(r, ms));
  let moving = false, ahead: { id: number; land: Promise<Land> } | null = null, outcome: Outcome | null = null;
  /** Starts loading a battlefield before it is needed. */
  function soon(id: number): Promise<Land> {
    if (ahead?.id !== id) { const land = loadLand(id); ahead = { id, land }; land.catch(() => { if (ahead?.land === land) ahead = null; }); }
    return ahead!.land;
  }
  let army: Promise<void> | null = null, armed = false;
  /** Brings the towers and creatures; asked again after a failure, it tries again. */
  const arm = () => (army ??= (async () => {
    const cold = view.muster(await loadArmy(part => { $('.track i', cloth).style.width = `${part * 100}%`; }));
    await stage.compile(); view.parade(); stage.render(); cold();
    armed = true; cloth.classList.remove('wait');
  })().catch(err => { army = null; throw err; }));
  async function travel(field: number, then: () => void, battle = false) {
    if (moving) return;
    moving = true; cloth.classList.add('on'); cloth.classList.toggle('wait', battle && !armed);
    try {
      const [land] = await Promise.all([view.landId === field ? null : soon(field), pauseFor(320), battle ? arm() : null]);
      if (land) { ahead = null; clear(); view.setLand(land); await stage.compile(); }
      then();
      await pauseFor(60);
    } catch (err) {
      console.error(err);
      toMap(); screens.trouble('Этап не загрузился. Проверь интернет и попробуй ещё раз.');
    } finally { cloth.classList.remove('on'); moving = false; }
  }
  /** Leaves the battle, whatever it was. */
  function clear() {
    sim = null; join = mate = null; hud.aim = null; hover = -1; over = 0; shown = false; outcome = null;
    view.reset(); hud.closeMenu(); hud.show(false); setPaused(false); stage.gold = 0; stage.zoom = 1; stage.pan.set(0, 0);
    if (G) G.sim = null;
  }
  function fight(n: number) { void travel(LEVELS[n - 1].field, () => play(n), true); }
  function play(n: number) {
    clear(); screens.close(false); screens.hide(); hud.forget(); speed = 1;
    sim = new Sim(LEVELS[n - 1], camp.powers); sim.rest = 1e6; // the first wave waits for the player
    if (G) G.sim = sim;
    stage.cutTo(0); hud.show(true); music.setScene(n >= PLACES[1].from ? 'lake' : 'pass'); bare = ''; order = rank(sim);
  }
  function toMap() {
    const from = sim?.level.n, won = outcome ? from! : 0, first = !!outcome && outcome.more === outcome.stars;
    clear(); screens.showMap(won, first, from ? placeOf(from) : undefined); music.setScene('menu');
  }
  function toTitle() { void travel(LEVELS[HOME - 1].field, () => { clear(); stage.cutTo(1); screens.showTitle(); music.setScene('menu'); }); }
  function setPaused(on: boolean) { paused = on; stage.dim = on ? 0.6 : 0; mix.muffle(on); }
  function pause() { if (!sim || sim.state !== 'play') return; cancel(); setPaused(true); screens.pause(); }
  function book(tab: Tab = 'merge', foe?: EnemyId) { if (!sim || sim.state !== 'play') return; cancel(); setPaused(true); screens.book(() => setPaused(false), sim.level.towers, tab, foe); }
  function cancel() { join = mate = null; hud.aim = null; hud.closeMenu(); hud.mateCard(null, 1, 0, 0); }
  function ring() { if (!sim?.ring()) { if (sim && sim.bell <= 0) sfx.ui('deny'); } }
  /** Takes a spell in hand; the next click on the field throws it. */
  function ready(id: SpellId) {
    if (busy()) return;
    const m = sim!.spell(id), was = hud.aim;
    if (!m) return;
    if (!m.n || !sim!.wave) { sfx.ui('deny'); hud.noSpell(id); if (!sim!.wave) hud.news('Сначала начни бой', '', 'small'); return; }
    cancel(); sfx.ui('click');
    if (was !== id) hud.aim = id;
  }
  function merge(a: Tower, b: Tower) {
    if (!sim) return;
    if (sim.gold < sim.mergeCost) { sfx.ui('deny'); hud.news('Не хватает золота', `Слияние стоит ${sim.mergeCost}`, 'small'); return; }
    view.mergeFrom(a, b); sim.merge(a, b); cancel();
  }

  const G: any = import.meta.env.DEV || import.meta.env.MODE === 'check' ? ((window as any).G = { stage, view, hud, mix, music, sfx, play, fight, camp, screens, sim, speed: 0, ms: 0 }) : null;

  // ---------------------------------------------------------------- what the battle tells us
  function tell(ev: Ev, s: Sim) {
    if (ev.k === 'spawn' || ev.k === 'raise') hud.meet(ev.e.id);
    else if (ev.k === 'wave') {
      const W = s.level.waves, two = (i: number) => W[i].some(p => p.road), last = ev.n === s.waves, both = new Set(W[ev.n - 1].map(p => p.road)).size > 1, boss = W[ev.n - 1].find(p => ENEMIES[p.id].boss)?.id;
      const sub = boss === 'king' ? 'Её ведёт сам король курганов' : boss === 'jotun' ? 'С ней идёт Ледолом, хозяин льдов' : boss === 'morena' ? 'Её ведёт сама Морена' : boss ? 'С ней идёт праматерь утроб' : two(ev.n - 1) && !W.slice(0, ev.n - 1).some((_, i) => two(i)) ? (both ? 'Мёртвые идут сразу с двух сторон' : 'Мёртвые идут по второй дороге') : '';
      hud.news(last ? 'Последняя волна' : `Волна ${ev.n}`, sub, last ? 'bad' : '');
    } else if (ev.k === 'cleared') hud.news('Волна отбита', `За неё ${ev.gold} золота`, 'small');
    else if (ev.k === 'break') lessons.learn('ice');
    else if (ev.k === 'win') { const stars = starsFor(s.lives, s.full); outcome = { stars, ...camp.win(s.level.n, stars) }; }
    // A menu must not outlive its tower.
    if ((ev.k === 'win' || ev.k === 'lose') || (ev.k === 'merge' && hud.menuTower)) cancel();
  }

  // One line of help at a time, each only until the player has done it once.
  const lessons = new Lessons();
  let bare = ''; let order: number[] = [];
  /** Spots of this field, the one that sees most of the road first. */
  function rank(s: Sim) {
    const at = { x: 0, z: 0, yaw: 0 };
    return s.field.spots.map(([x, z], i) => { let c = 0; for (const r of s.field.roads) for (let d = 0; d < r.length; d += 0.5) { r.at(d, 0, at); if (Math.hypot(at.x - x, at.z - z) < 5.8) c++; } return { i, c }; }).sort((a, b) => b.c - a.c).map(x => x.i);
  }
  function hint(s: Sim) {
    const was = lessons.on;
    lessons.watch(s);
    if (was && !lessons.on && s.level.n === 1 && s.state === 'play') hud.news('Обучение пройдено', 'Дальше справишься сам', 'small');
    if (s.state !== 'play') { hud.hint(null); hud.finger(null); return; }
    if (hud.aim) { hud.hint(`${hud.aim === 'rain' ? 'Нажми туда, где врагов больше всего' : 'Нажми на дорогу, где поставить стену'}. Правая кнопка мыши отменит.`); hud.finger(null); return; }
    if (join) { hud.hint(join.drag ? null : 'Выбери башню, с которой слить. Правая кнопка мыши отменит.'); hud.finger(null); return; }
    const t = lessons.tip(s, hud.menuSpot, order.filter(i => !s.at(i)));
    if (lessons.holds(s) && s.resting && s.rest < 8) s.rest = 8;
    hud.hint(t && t.html, t?.step);
    const to = (a: Tip['at']) => !a ? null : 'spot' in a ? view.onScreen(a.spot, s.at(a.spot) ? 2.4 : 0.5) : 'dish' in a ? hud.dishAt(a.dish) : 'gate' in a ? hud.gateAt() : 'bell' in a ? hud.bellAt() : hud.spellAt(a.spell);
    // An open menu would lie under the pointer of a merge.
    if (t?.to && hud.menuSpot >= 0) hud.finger(null); else hud.finger(to(t?.at), t?.to ? to(t.to) : null);
  }
  /** Finds room for the bell, the spells and the texts once per battle and window. */
  function settle(s: Sim) {
    const key = `${s.level.n}/${innerWidth}/${innerHeight}/${s.magic.length}`;
    if (key === bare) return;
    bare = key;
    const spots = s.field.spots.map(([x, z]) => { const c = stage.whole(x, 0.1, z), k = stage.whole(x + 1.55, 0.1, z).x - c.x, base = [c.x - k, c.y - k * 0.8, c.x + k, c.y + k * 0.8]; return { base, full: [base[0], Math.min(stage.whole(x, 2.4, z).y, base[1]), base[2], base[3]] }; });
    const mouths = s.field.roads.map((_, i) => mouth(s, i, true));
    shift = hud.settle(s, spots, mouths).map((p, i) => ({ x: p.x - mouths[i].x, y: p.y - mouths[i].y }));
  }
  let shift: { x: number; y: number }[] = [];
  const way = { x: 0, z: 0, yaw: 0 };
  /** The point of the screen where a road begins; `whole` is the view of the whole field. */
  function mouth(s: Sim, road: number, whole = false) { s.field.roads[road].at(3, 0, way); return whole ? stage.whole(way.x, 0.6, way.z) : stage.project(way.x, 0.6, way.z); }
  /** Where the mark of a road stands: at its mouth, moved off the spots and never beyond the window. */
  function markAt(s: Sim, road: number) {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize), p = mouth(s, road), d = shift[road] ?? { x: 0, y: 0 };
    return { x: Math.max(3.6 * rem, Math.min(innerWidth - 3.6 * rem, p.x + d.x)), y: Math.max(2.1 * rem, Math.min(innerHeight - 3.1 * rem, p.y + d.y)) };
  }

  // ---------------------------------------------------------------- mouse
  /** Spot under a point of the screen: a tower answers over its whole height. */
  function spotAt(x: number, y: number) {
    let best = -1, near = 1e9;
    FIELDS[view.landId - 1].spots.forEach(([sx, sz], i) => {
      const a = stage.project(sx, 0.1, sz), ax = a.x, ay = a.y, top = stage.project(sx, sim?.at(i) ? 2.7 : 0.1, sz), rim = stage.project(sx + 1.55, 0.1, sz), r = rim.x - ax;
      const dy = top.y - ay, k = dy ? Math.min(1, Math.max(0, (y - ay) / dy)) : 0, d = Math.hypot(x - ax - (top.x - ax) * k, (y - ay - dy * k) * (k ? 1 : 1.2));
      if (d < r && d < near) { near = d; best = i; }
    });
    return best;
  }
  const busy = () => !sim || moving || paused || screens.open || sim.state !== 'play';
  canvas.addEventListener('pointerdown', e => {
    if (!sim) return;
    Object.assign(mouse, { down: true, sx: e.clientX, sy: e.clientY, lx: e.clientX, ly: e.clientY, moved: false, pan: e.button !== 0 });
    mouse.spot = busy() || e.button ? -1 : spotAt(e.clientX, e.clientY);
    canvas.setPointerCapture(e.pointerId);
  });
  addEventListener('pointermove', e => {
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = e.target === canvas;
    if (!mouse.down) return;
    if (!mouse.moved && Math.hypot(e.clientX - mouse.sx, e.clientY - mouse.sy) > 7) {
      mouse.moved = true;
      const t = mouse.spot >= 0 && !busy() ? sim!.at(mouse.spot) : null;
      if (t && isBase(t.id) && !join && !hud.aim) { hud.closeMenu(); join = { t, drag: true }; } else mouse.pan = true;
    }
    if (mouse.moved && mouse.pan) {
      const a = stage.pick(mouse.lx, mouse.ly)?.clone(), b = stage.pick(e.clientX, e.clientY);
      if (a && b) { stage.pan.x += a.x - b.x; stage.pan.y += a.z - b.z; }
    }
    mouse.lx = e.clientX; mouse.ly = e.clientY;
  });
  addEventListener('pointerup', e => {
    if (!mouse.down) return;
    mouse.down = false;
    if (busy()) return;
    if (join?.drag) { const t = mate; if (t) merge(join.t, t); join = mate = null; hud.mateCard(null, 1, 0, 0); return; }
    if (mouse.moved) return;
    if (e.button === 2) { cancel(); return; }
    if (e.button) return;
    if (hud.aim) { const p = stage.pick(e.clientX, e.clientY); if (p && sim!.cast(hud.aim, p.x, p.z)) hud.aim = null; else sfx.ui('deny'); return; }
    const i = spotAt(e.clientX, e.clientY);
    if (join) { const t = i >= 0 ? sim!.at(i) : null; if (t && t !== join.t && sim!.preview(join.t, t)) merge(join.t, t); else cancel(); return; }
    if (i < 0 || i === hud.menuSpot) { hud.closeMenu(); return; }
    const t = sim!.at(i);
    sfx.ui('click');
    if (t) hud.openTower(t, sim!); else hud.openBuild(i, sim!);
  });
  addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    if (!sim) return;
    const old = stage.zoom, p = stage.pick(e.clientX, e.clientY);
    stage.zoom = Math.min(2.6, Math.max(1, old * Math.exp(-e.deltaY * 0.0012)));
    const k = 1 - old / stage.zoom;
    if (p) { stage.pan.x += (p.x - stage.pan.x) * k; stage.pan.y += (p.z - stage.pan.y) * k; }
  }, { passive: false });

  // ---------------------------------------------------------------- keyboard: codes, so any layout works
  addEventListener('keydown', e => {
    if ((e.target as HTMLElement).tagName === 'INPUT') return;
    if (e.code === 'Tab' || e.code === 'Space') e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'Escape') {
      if (moving) return;
      if (screens.open) screens.close(); else if (screens.onMap) toTitle(); else if (join || hud.aim || hud.menuSpot >= 0) cancel(); else pause();
      return;
    }
    if (e.code === 'Tab' && screens.open && sim?.state === 'play') { screens.close(); return; }
    if (busy()) return;
    const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code);
    if (n >= 0 && n < sim!.level.towers.length && hud.menuSpot >= 0 && !hud.menuTower) hud.press(sim!.level.towers[n]);
    else if (e.code === 'KeyU') hud.press('up');
    else if (e.code === 'KeyQ') hud.press('merge');
    else if (e.code === 'KeyX') hud.press('sell');
    else if (e.code === 'Space') ring();
    else if (e.code === 'KeyE') ready('rain');
    else if (e.code === 'KeyR') ready('wall');
    else if (e.code === 'KeyF') { speed = speed % 3 + 1; sfx.ui('click'); }
    else if (e.code === 'KeyN' || e.code === 'Enter') sim!.callWave();
    else if (e.code === 'Tab') book();
  });
  for (const k of ['pointerdown', 'keydown'] as const) addEventListener(k, () => { mix.unlock(); mix.away(false); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { void mix.ctx.suspend(); if (!paused && !(window as any).G) pause(); } else mix.unlock(); });
  addEventListener('blur', () => mix.away(true)); addEventListener('focus', () => mix.away(false)); if (!document.hasFocus()) mix.away(true);

  // ---------------------------------------------------------------- frame
  function point(s: Sim) {
    const A = view.at, menu = hud.menuTower, open = hud.menuSpot;
    if (hud.aim && (busy() || !s.spell(hud.aim)?.n)) hud.aim = null;
    hover = !busy() && !hud.aim && (mouse.on || join?.drag) ? spotAt(mouse.x, mouse.y) : -1;
    if (join && (!s.towers.includes(join.t) || busy())) join = null;
    if (menu && !s.towers.includes(menu)) hud.closeMenu();
    const over = hover >= 0 ? s.at(hover) : null, res = join && over ? s.preview(join.t, over) : null;
    if ((mate !== null) !== !!res) sfx.ui('hover');
    mate = res ? over : null;
    canvas.style.cursor = hud.aim ? 'crosshair' : join ? (mate ? 'pointer' : 'grabbing') : mouse.down && mouse.pan ? 'grabbing' : hover >= 0 ? 'pointer' : 'default';
    Object.assign(A, { hover, open, range: null, ghost: null, mates: [], empty: !menu, spell: null });
    const p = hud.aim && mouse.on ? stage.pick(mouse.x, mouse.y) : null;
    if (hud.aim && p) {
      const q = s.target(hud.aim, p.x, p.z), d = SPELLS[hud.aim];
      A.range = { x: q.x, z: q.z, r: d.r, color: d.color }; A.spell = { id: hud.aim, x: q.x, z: q.z, yaw: q.yaw };
    } else if (join) {
      const list = s.towers.map(t => ({ t, p: s.preview(join!.t, t) })).filter(m => m.p);
      A.mates = list.map(m => m.t.spot);
      hud.mates(list.map(({ t, p }) => ({ t, id: p!.id, ...view.onScreen(t.spot, 3.6), on: t === mate, poor: s.gold < s.mergeCost })));
      if (mate && res) { const c = view.onScreen(mate.spot, 1.5); hud.mateCard(res.id, res.level, c.x, c.y); A.range = { x: mate.x, z: mate.z, r: s.stats(res).range, color: TOWERS[res.id].color }; } else hud.mateCard(null, 1, 0, 0);
    } else if (open >= 0) {
      const { x, y } = view.onScreen(open, menu ? 1.4 : 0.6), [sx, sz] = s.field.spots[open], P = hud.peek;
      hud.place(x, y);
      if (menu) A.range = { x: sx, z: sz, r: s.stats(menu).range, next: P.upgrade && menu.level < s.level.top ? s.stats({ id: menu.id, level: menu.level + 1 }).range : undefined, color: TOWERS[menu.id].color };
      else if (P.build) { A.ghost = { id: P.build, spot: open }; A.range = { x: sx, z: sz, r: s.stats({ id: P.build, level: 1 }).range, color: TOWERS[P.build].color }; }
    } else if (over) A.range = { x: over.x, z: over.z, r: s.stats(over).range, color: TOWERS[over.id].color };
    // Where the next wave will come from: a click there calls it early.
    if (!join) {
      const roads = s.resting && !busy() ? [...new Set(s.next.map(p => p.road))] : [];
      hud.marks(roads.map(r => {
        const top = s.next.filter(p => p.road === r).sort((a, b) => ENEMIES[b.id].hp - ENEMIES[a.id].hp)[0], p = markAt(s, r);
        return hud.gate(s, r, p.x, p.y, top.id, () => { sfx.ui('click'); s.callWave(); });
      }));
    }
  }

  function tick(dt: number) {
    const s = sim, run = s && !paused && !G?.hold ? dt * (G?.speed || speed) : 0;
    if (s) {
      for (let k = run; k > 0.0001; k -= 1 / 60) s.step(Math.min(k, 1 / 60));
      for (const e of s.events) { view.event(e, s); sfx.event(e, s); tell(e, s); }
      s.events.length = 0;
      stage.gold = s.bell > 0 ? 1 : 0;
      if (!paused) { hud.update(s, speed, dt); settle(s); }
      point(s);
      if (!paused) hint(s); else hud.finger(null);
      if (s.state !== 'play' && !shown && (over += dt) > 2.6) { shown = true; stage.dim = s.state === 'won' ? 0.35 : 0.6; screens.result(s, outcome); }
      const king = s.enemies.some(e => ENEMIES[e.id].boss), front = s.enemies.reduce((m, e) => Math.max(m, e.d / s.field.roads[e.road].length), 0);
      music.setBattle(s.state !== 'play' ? 0 : Math.min(1, s.enemies.length / 34 * 0.65 + front * 0.35), king && s.state === 'play');
      sfx.frame(s, paused);
    }
    if (screens.onMap && !moving) return false; // the picture of the map hides the whole field
    stage.update(dt); G?.cam?.(); view.update(s, dt, run);
    return true;
  }
  if (G) {
    void import('./dev-sound').then(m => { G.snd = m; });
    G.run = async (t: number) => { for (let i = 0; i < t * 60; i++) tick(1 / 60); await stage.render(); };
    G.look = (x: number, y: number, z: number, d = 5, yaw = 0.5, up = 0.45) => { G.cam = () => { const c = stage.camera; c.position.set(x + Math.sin(yaw) * Math.cos(up) * d, y + Math.sin(up) * d, z + Math.cos(yaw) * Math.cos(up) * d); c.lookAt(x, y, z); c.updateMatrixWorld(); }; };
    void import('./dev-sheet').then(m => { G.sheet = (...a: [any, any]) => m.sheet(G, ...a); G.row = (...a: [any]) => m.row(G, ...a); G.pilot = (...a: [any]) => m.pilot(G, ...a); G.cover = () => m.cover(G); });
  }

  stage.cutTo(1); stage.fade(1); screens.showTitle(); music.start(); music.setScene('menu');
  curtain.classList.add('done'); setTimeout(() => curtain.remove(), 800);
  void pictures('keep');
  arm().catch(err => console.warn('towers will be asked for again', err));
  let last = performance.now();
  stage.renderer.setAnimationLoop(() => {
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (tick(dt)) stage.render();
    if (G) G.ms = G.ms * 0.95 + (performance.now() - now) * 0.05;
  });
}
