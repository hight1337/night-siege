import type { Ev, Sim } from '../game/sim';
import type { Mixer } from './mixer';
import { ANVIL, BONE, BRONZE, GLASS, glide, hit, LINK, PLATE, rng, STONE, swell, Tape, WOOD } from './synth';
import { ENEMIES } from '../game/data';

type Make = (t: Tape, r: () => number) => void;
interface Def { len: number; level: number; make: Make; /** Different takes. */ n?: number; /** Shortest pause between two of them. */ gap?: number; /** Echo. */ wet?: number; /** Clear of the crowd and never thinned. */ lead?: boolean; vary?: number }

const knocks = (t: Tape, r: () => number, n: number, from: number, to: number, f0: number, f1: number, parts: number[][], g = 1) => { for (let i = 0; i < n; i++) t.ring(from + (to - from) * (i / n) ** 1.2 + r() * 0.03, f0 + r() * (f1 - f0), g * (0.35 + r() * 0.65) * (1 - 0.5 * i / n), parts); };
const thud = (t: Tape, at: number, f: number, g: number, dec = 0.09) => { t.tone(at, dec * 6, hit(0.002, dec, g), glide(f * 1.9, f, 0.05)); t.air(at, 0.08, hit(0.001, 0.018, g * 0.7), 700, 0.7, 'l'); };

/** Water: a slap, then drops and bubbles that each chirp upwards. */
const splash = (t: Tape, r: () => number, at: number, g: number, n = 9, len = 0.6) => { t.air(at, 0.35, hit(0.006, 0.07, g), glide(1900, 500, 0.25), 0.7); t.air(at, 0.2, hit(0.002, 0.05, g * 0.7), 380, 0.7, 'l'); for (let i = 0; i < n; i++) { const x = at + 0.05 + r() * len, f = 420 + r() * 900; t.tone(x, 0.07, hit(0.004, 0.016, g * 0.4 * r()), glide(f, f * 1.7, 0.05)); } };
/** A lake cracking: high notes run ahead through the sheet and the low ones come after. */
const sheet = (t: Tape, r: () => number, at: number, g: number, f = 2600) => { const k = 0.85 + r() * 0.4; t.tone(at, 0.4, hit(0.001, 0.075, g), x => f * k * (0.09 + 0.91 * Math.exp(-x * 24))); t.tone(at + 0.01, 0.4, hit(0.001, 0.06, g * 0.5), x => f * 1.5 * k * (0.08 + 0.92 * Math.exp(-x * 30))); t.air(at, 0.03, hit(0.0004, 0.006, g * 1.3), 3600, 0.8, 'h'); };

const DEFS: Record<string, Def> = {
  // ---- the lake
  crack: { len: 0.9, level: 0.13, n: 4, gap: 0.12, wet: 0.45, make: (t, r) => { sheet(t, r, 0, 1); sheet(t, r, 0.07 + r() * 0.08, 0.5, 3400); t.crackle(0, 0.4, 60, x => 0.4 * Math.exp(-x * 8), 3600); } },
  icefall: { len: 1.8, level: 0.23, n: 3, gap: 0.1, wet: 0.35, lead: true, make: (t, r) => { sheet(t, r, 0, 0.9, 2200); thud(t, 0.02, 54, 1.2, 0.12); t.air(0.01, 0.5, hit(0.002, 0.1, 1), glide(3200, 500, 0.35), 0.7); t.crackle(0, 0.7, 110, x => 0.7 * Math.exp(-x * 5), 2800); splash(t, r, 0.12, 1, 16, 1.1); for (let i = 0; i < 8; i++) t.ring(0.03 + r() * 0.4, 900 + r() * 1900, 0.3 * r(), GLASS.map(p => [p[0], p[1], p[2] * 0.4])); } },
  splash: { len: 0.8, level: 0.11, n: 4, gap: 0.06, wet: 0.2, make: (t, r) => splash(t, r, 0, 1) },
  refreeze: { len: 1.4, level: 0.05, n: 2, gap: 0.3, wet: 0.5, make: (t, r) => { t.crackle(0, 1.2, 45, x => 0.5 * Math.sin(x / 1.2 * Math.PI), 4200); for (let i = 0; i < 6; i++) t.ring(i * 0.16 + r() * 0.08, 1900 + r() * 2200, 0.16, GLASS); } },
  lament: { len: 2.6, level: 0.1, n: 2, gap: 0.9, wet: 0.8, make: (t, r) => { const k = 1 + r() * 0.05; [[0, 0.95, 440], [0.7, 0.8, 523], [1.25, 1.25, 392]].forEach(([x, l, f]) => t.voice(x, l, swell(l, 0.7, 0.35), y => f * k * (1 + 0.012 * Math.sin(y * 34)) * (1 - 0.06 * Math.exp(-y * 12)), [[820, 5, 1], [1250, 6, 0.7], [2900, 9, 0.35]], 0.12)); } },
  blizzard: { len: 3.4, level: 0.15, wet: 0.4, lead: true, gap: 0.5, make: t => { t.air(0, 3.3, swell(3.3, 1, 0.35), x => 700 + 420 * Math.sin(x * 2.3) + 160 * Math.sin(x * 7.1), 2.4); t.air(0, 3.3, swell(3.3, 0.6, 0.35), x => 2100 + 700 * Math.sin(x * 1.7 + 1), 1.6); } },
  winter: { len: 3.8, level: 0.27, wet: 0.7, lead: true, make: t => { for (const [f, g] of [[220, 1], [233, 0.7], [330, 0.6], [110, 0.8]]) t.voice(0, 3.4, swell(3.4, g, 0.3), x => f * (0.94 + 0.09 * Math.min(1, x / 1.1)) * (1 + 0.01 * Math.sin(x * 33 + f)), [[x => 500 + 480 * Math.min(1, x / 1.2), 4, 1], [1300, 6, 0.7], [2800, 7, 0.4]], 0.2); t.air(0, 3.5, swell(3.5, 0.9, 0.3), glide(500, 2600, 1.5), 1.4); t.crackle(0.9, 1.5, 80, x => 0.5 * Math.exp(-x * 2), 3600); } },
  stamp: { len: 1.8, level: 0.27, wet: 0.3, lead: true, make: (t, r) => { thud(t, 0, 36, 2, 0.22); t.air(0, 0.9, hit(0.003, 0.18, 1.1), glide(1100, 160, 0.6), 0.7, 'l'); knocks(t, r, 12, 0.04, 0.8, 300, 1000, STONE, 0.4); } },
  die_drowned: { len: 0.9, level: 0.11, n: 4, gap: 0.05, wet: 0.12, make: (t, r) => { t.voice(0, 0.42, swell(0.42, 0.9, 0.2), glide(128 + r() * 34, 74, 0.4), [[glide(620, 330, 0.35), 3, 1], [1300, 5, 0.35]], 0.7); splash(t, r, 0.24, 0.7, 10, 0.45); thud(t, 0.26, 82, 0.5, 0.05); } },
  die_warden: { len: 1.2, level: 0.16, n: 3, gap: 0.09, wet: 0.2, make: (t, r) => { t.air(0, 0.1, hit(0.001, 0.02, 0.8), 3400, 0.8, 'h'); knocks(t, r, 9, 0, 0.4, 1500, 3200, GLASS.map(p => [p[0], p[1], p[2] * 0.3]), 0.35); [0.36, 0.45, 0.6].forEach((x, i) => t.ring(x, 230 + r() * 360, 0.8 / (1 + i * 0.4), PLATE)); thud(t, 0.36, 60, 1); } },
  die_diver: { len: 0.8, level: 0.12, n: 3, gap: 0.05, wet: 0.12, make: (t, r) => { t.voice(0, 0.3, hit(0.012, 0.09, 1), glide(300 + r() * 70, 120, 0.26), [[glide(1250, 620, 0.25), 3, 1], [2700, 5, 0.5]], 1); splash(t, r, 0.2, 0.7, 9, 0.4); } },
  die_singer: { len: 2, level: 0.12, n: 2, gap: 0.1, wet: 0.7, make: t => { t.voice(0, 1.8, swell(1.8, 0.9, 0.12), x => 620 * (1 - 0.32 * x / 1.8) * (1 + 0.02 * Math.sin(x * 36)), [[glide(1100, 700, 1.6), 5, 1], [2900, 8, 0.4]], 0.25); t.air(0.1, 1.7, swell(1.7, 0.6, 0.25), glide(3000, 900, 1.6), 2); } },
  die_golem: { len: 1.9, level: 0.21, n: 2, gap: 0.2, wet: 0.25, make: (t, r) => { t.air(0, 0.9, hit(0.004, 0.16, 1), glide(2400, 260, 0.6), 0.6, 'l'); [0, 0.22, 0.5].forEach(x => thud(t, x, 46 + r() * 14, 1.2, 0.12)); knocks(t, r, 22, 0, 1.3, 260, 1000, STONE, 0.6); knocks(t, r, 14, 0, 0.8, 1300, 3000, GLASS.map(p => [p[0], p[1], p[2] * 0.35]), 0.25); } },
  die_morena: { len: 5, level: 0.26, wet: 0.7, lead: true, make: (t, r) => { t.voice(0, 3.2, swell(3.2, 1.2, 0.12), x => 392 * (1 - 0.5 * x / 3.2) * (1 + 0.025 * Math.sin(x * 40)), [[glide(1300, 520, 3), 4, 1], [2900, 6, 0.5]], 0.5); t.crackle(0.6, 2.6, 90, x => 0.6 * Math.exp(-x * 1.2), 3400); knocks(t, r, 30, 0.8, 3.6, 1000, 3400, GLASS, 0.22); thud(t, 1.9, 40, 1.8, 0.28); t.air(1.9, 2.6, hit(0.02, 0.6, 0.9), glide(1800, 300, 2), 0.7); } },

  // ---- towers
  bow: { len: 0.32, level: 0.1, n: 4, gap: 0.05, make: (t, r) => { t.string(0, 150 + r() * 40, 0.9, 0.93); t.ring(0, 420 + r() * 80, 0.35, WOOD); t.air(0.01, 0.2, hit(0.012, 0.045, 0.7), glide(3400, 1300, 0.18), 1.4); } },
  sparkbow: { len: 0.34, level: 0.1, n: 3, gap: 0.06, make: (t, r) => { t.string(0, 170, 0.7, 0.93); t.air(0.01, 0.2, hit(0.01, 0.04, 0.5), glide(4200, 1800, 0.16), 1.4); for (let i = 0; i < 7; i++) t.air(r() * 0.12, 0.012, hit(0.0005, 0.004, 1), 5200, 1, 'h'); } },
  ballista: { len: 0.7, level: 0.17, n: 2, wet: 0.2, make: (t, r) => { t.string(0, 62 + r() * 6, 1.2, 0.975); t.ring(0, 130, 1, WOOD); t.ring(0.012, 240, 0.7, WOOD); thud(t, 0, 70, 0.8); t.air(0.01, 0.35, hit(0.02, 0.09, 0.8), glide(2600, 500, 0.3), 1.2); knocks(t, r, 6, 0.3, 0.6, 800, 1100, LINK, 0.12); } },
  toss: { len: 0.35, level: 0.07, n: 2, gap: 0.1, make: t => { t.air(0, 0.33, swell(0.32, 1, 0.35), glide(420, 900, 0.3), 1.3); t.ring(0.02, 300, 0.25, WOOD); } },
  fireboom: { len: 0.9, level: 0.15, n: 3, gap: 0.09, wet: 0.12, make: (t, r) => { t.air(0, 0.85, hit(0.006, 0.13, 1), glide(2400, 240, 0.4), 0.7, 'l'); thud(t, 0, 58, 0.55, 0.1); knocks(t, r, 4, 0, 0.12, 900, 1700, STONE, 0.3); t.crackle(0.08, 0.7, 55, x => 0.35 * Math.exp(-x * 4)); } },
  flame: { len: 0.62, level: 0.095, n: 4, gap: 0.24, make: t => { t.air(0, 0.6, swell(0.6, 1, 0.3), x => 620 + 260 * Math.sin(x * 23), 0.8); t.air(0, 0.6, swell(0.6, 0.45, 0.3), 2600, 0.7); t.crackle(0, 0.5, 40, () => 0.14); } },
  chill: { len: 0.9, level: 0.07, n: 3, gap: 0.15, wet: 0.35, make: (t, r) => { for (let i = 0; i < 6; i++) t.ring(i * 0.028 + r() * 0.02, 1500 + r() * 2300, 0.3 / (1 + i * 0.3), GLASS); t.air(0, 0.5, swell(0.5, 0.5, 0.2), glide(5200, 2100, 0.45), 1.8); } },
  freeze: { len: 1.5, level: 0.16, n: 2, gap: 0.2, wet: 0.4, make: (t, r) => { t.air(0, 0.7, hit(0.004, 0.12, 0.9), glide(6500, 900, 0.4), 0.9); t.crackle(0, 0.55, 110, x => 0.7 * Math.exp(-x * 5), 3400); for (let i = 0; i < 10; i++) t.ring(0.02 + i * 0.035 + r() * 0.03, 900 + r() * 2600, 0.35 / (1 + i * 0.2), GLASS); thud(t, 0, 85, 0.5); } },
  icebreak: { len: 0.6, level: 0.12, n: 3, gap: 0.07, wet: 0.2, make: (t, r) => { t.air(0, 0.1, hit(0.001, 0.02, 0.9), 3800, 0.8, 'h'); for (let i = 0; i < 9; i++) t.ring(r() * 0.2, 1700 + r() * 3600, 0.4 * r(), GLASS.map(p => [p[0], p[1], p[2] * 0.3])); t.crackle(0, 0.3, 90, x => 0.5 * Math.exp(-x * 8), 4200); } },
  zap: { len: 0.45, level: 0.13, n: 4, gap: 0.07, wet: 0.15, make: (t, r) => { t.air(0, 0.03, hit(0.0004, 0.007, 1.8), 3200, 0.6, 'h'); let x = 0.012; while (x < 0.3) { t.air(x, 0.022, hit(0.0004, 0.006, 1.1 * Math.exp(-x * 9)), 1800 + r() * 4200, 1.1); x += 0.006 + r() * 0.028; } t.voice(0, 0.3, hit(0.002, 0.06, 0.6), 96 + r() * 20, [[900, 2, 1], [2600, 2, 0.7]], 0.8); } },
  thunder: { len: 2.6, level: 0.24, n: 2, gap: 0.2, wet: 0.35, lead: true, make: (t, r) => { t.air(0, 0.05, hit(0.0003, 0.012, 2.4), 2600, 0.5, 'h'); for (let i = 0; i < 16; i++) t.air(r() * 0.16, 0.05, hit(0.0005, 0.012, 1.3 * r()), 700 + r() * 3000, 0.8); t.air(0.02, 2.5, x => 1.6 * Math.exp(-x * 1.9) * (0.65 + 0.35 * Math.sin(x * 21 + 3 * Math.sin(x * 7))), glide(620, 90, 1.6), 0.6, 'l'); thud(t, 0, 48, 1, 0.16); } },
  steam: { len: 1, level: 0.15, n: 2, gap: 0.15, wet: 0.12, make: (t, r) => { t.air(0, 0.95, x => Math.min(1, x / 0.01) * (0.25 + Math.exp(-x * 7)) * Math.max(0, 1 - x / 0.95), glide(5200, 2600, 0.8), 0.7); thud(t, 0, 66, 0.8); t.ring(0, 210 + r() * 20, 0.35, PLATE); t.tone(0.04, 0.5, hit(0.05, 0.12, 0.05), glide(1900, 1300, 0.4)); } },
  star: { len: 1.4, level: 0.09, gap: 0.25, wet: 0.3, make: (t, r) => { t.tone(0, 1.2, swell(1.2, 0.2, 0.7), glide(1900, 420, 1.2)); t.tone(0, 1.2, swell(1.2, 0.12, 0.7), glide(2860, 640, 1.2)); t.air(0, 1.2, swell(1.2, 0.8, 0.85), glide(3000, 500, 1.2), 1.6); for (let i = 0; i < 5; i++) t.ring(r() * 0.5, 2200 + r() * 2000, 0.06, GLASS); } },
  crash: { len: 1.8, level: 0.23, n: 2, gap: 0.12, wet: 0.3, lead: true, make: (t, r) => { t.air(0, 1.7, hit(0.004, 0.24, 1.3), glide(3000, 140, 0.8), 0.6, 'l'); thud(t, 0, 42, 1.2, 0.18); knocks(t, r, 12, 0.03, 0.8, 300, 1200, STONE, 0.4); t.crackle(0.1, 1.3, 60, x => 0.4 * Math.exp(-x * 2.4)); } },
  beam: { len: 1.1, level: 0.12, n: 2, gap: 0.12, wet: 0.45, make: (t, r) => { [660, 990, 1320, 1486].forEach((f, i) => { const v = 5 + r() * 3; t.tone(i * 0.02, 1, hit(0.02, 0.2, 0.3 / (1 + i * 0.4)), x => f * (1 + 0.012 * Math.sin(x * TAU * v)) * (1 + 0.25 * Math.exp(-x * 22))); }); t.air(0, 0.4, hit(0.003, 0.06, 0.5), 5200, 1.2); } },
  // ---- the dead
  tick: { len: 0.07, level: 0.05, n: 6, gap: 0.035, make: (t, r) => { t.ring(0, 900 + r() * 900, 0.8, BONE); t.air(0, 0.02, hit(0.0004, 0.004, 0.5), 3000, 0.8); } },
  clang: { len: 0.22, level: 0.055, n: 5, gap: 0.06, make: (t, r) => { t.ring(0, 620 + r() * 420, 0.8, PLATE.map(p => [p[0], p[1], p[2] * 0.35])); t.air(0, 0.015, hit(0.0003, 0.003, 0.7), 4200, 0.8); } },
  die_bones: { len: 0.75, level: 0.11, n: 5, gap: 0.05, wet: 0.1, make: (t, r) => { t.air(0, 0.05, hit(0.0008, 0.012, 0.8), 1500, 0.8); knocks(t, r, 13, 0, 0.6, 480, 1900, BONE); knocks(t, r, 2, 0.06, 0.4, 260, 380, WOOD, 0.5); } },
  die_hound: { len: 0.6, level: 0.11, n: 3, gap: 0.05, wet: 0.1, make: (t, r) => { knocks(t, r, 9, 0.02, 0.45, 900, 2600, BONE, 0.9); t.voice(0, 0.22, hit(0.01, 0.05, 0.9), glide(420 + r() * 90, 190, 0.18), [[900, 3, 1], [2100, 4, 0.5]], 0.7); } },
  die_knight: { len: 1.15, level: 0.16, n: 3, gap: 0.09, wet: 0.18, make: (t, r) => { t.ring(0, 540, 0.6, PLATE); [0.34, 0.41, 0.52, 0.6, 0.74].forEach((x, i) => t.ring(x + r() * 0.03, 260 + r() * 520, 0.9 / (1 + i * 0.45), PLATE)); thud(t, 0.35, 62, 1); knocks(t, r, 5, 0.45, 0.95, 1100, 2100, LINK, 0.2); } },
  die_ghost: { len: 1.3, level: 0.1, n: 3, gap: 0.1, wet: 0.55, make: (t, r) => { const f = 520 + r() * 130; t.voice(0, 1.2, swell(1.2, 0.8, 0.15), x => f * (1 - 0.45 * x) * (1 + 0.03 * Math.sin(x * 38)), [[glide(1100, 480, 1.1), 7, 1], [2600, 6, 0.25]], 0.45); t.air(0, 1.2, swell(1.2, 0.8, 0.2), glide(2200, 700, 1.1), 3); } },
  die_brute: { len: 1.6, level: 0.2, n: 2, gap: 0.2, wet: 0.2, make: (t, r) => { t.voice(0, 0.95, swell(0.95, 1.4, 0.25), glide(92, 48, 0.9), [[glide(520, 260, 0.8), 3, 1], [1150, 4, 0.4]], 0.9); thud(t, 0.72, 44, 1.6, 0.16); t.air(0.72, 0.5, hit(0.004, 0.07, 0.8), 420, 0.8, 'l'); knocks(t, r, 9, 0.8, 1.4, 420, 1300, BONE, 0.5); } },
  die_necro: { len: 1.5, level: 0.15, wet: 0.5, make: t => { t.voice(0, 1.2, swell(1.2, 1, 0.12), x => 300 * (1 - 0.35 * x) * (1 + 0.05 * Math.sin(x * 52)), [[glide(1500, 700, 1.1), 5, 1], [2900, 6, 0.6]], 1); t.air(0.05, 1.3, swell(1.3, 0.9, 0.3), glide(4200, 900, 1.2), 1.5); t.ring(0.75, 880, 0.3, GLASS); } },
  die_king: { len: 4.6, level: 0.27, wet: 0.5, lead: true, make: (t, r) => { t.voice(0, 2.8, swell(2.8, 1.5, 0.15), glide(74, 34, 2.6), [[glide(620, 240, 2.4), 3, 1], [1250, 4, 0.5], [2500, 5, 0.2]], 1); [1.3, 1.36, 2.5, 2.58, 2.7].forEach(x => t.ring(x, 170 + r() * 180, 0.8, PLATE)); thud(t, 1.3, 40, 1.6, 0.2); thud(t, 2.5, 34, 2, 0.3); knocks(t, r, 24, 2.5, 4.1, 300, 1700, BONE, 0.5); t.air(2.5, 2, hit(0.01, 0.5, 0.8), glide(900, 160, 1.4), 0.6, 'l'); } },
  rise: { len: 0.8, level: 0.08, n: 3, gap: 0.25, make: (t, r) => { t.air(0, 0.75, swell(0.75, 1, 0.3), 330, 0.8, 'l'); knocks(t, r, 10, 0, 0.55, 220, 700, STONE, 0.4); } },
  chant: { len: 1.8, level: 0.13, gap: 0.5, wet: 0.6, make: t => { for (const [f, g] of [[98, 1], [104, 0.6], [147, 0.7]]) t.voice(0, 1.7, swell(1.7, g, 0.35), x => f * (1 + 0.012 * Math.sin(x * 31)), [[glide(380, 760, 1.2), 5, 1], [glide(900, 1250, 1.2), 7, 0.6], [2500, 8, 0.15]], 0.3); } },
  roar: { len: 3, level: 0.3, wet: 0.5, lead: true, make: t => { t.voice(0, 2.7, x => 1.6 * Math.min(1, x / 0.2) * Math.exp(-Math.max(0, x - 1.2) * 2.2), x => 66 + 26 * Math.sin(Math.min(1, x / 1.4) * Math.PI) + 3 * Math.sin(x * 70), [[x => 380 + 520 * Math.sin(Math.min(1, x / 1.8) * Math.PI), 2.6, 1.3], [1350, 4, 0.5], [2400, 5, 0.12]], 0.6); t.air(0, 2.6, swell(2.6, 0.3, 0.35), 520, 0.8); t.tone(0, 2.6, swell(2.6, 0.5, 0.35), x => 44 + 8 * Math.sin(x * 2)); t.drive(1.1); } },
  gate: { len: 1.5, level: 0.24, n: 2, gap: 0.12, wet: 0.35, lead: true, make: (t, r) => { thud(t, 0, 52, 1.6, 0.16); t.ring(0, 118, 1.1, WOOD.map(p => [p[0], p[1], p[2] * 2.6])); t.ring(0.006, 205, 0.8, WOOD); t.ring(0.01, 330, 0.35, PLATE); knocks(t, r, 6, 0.12, 0.7, 700, 1500, LINK, 0.18); } },
  // ---- chains, bell, war
  chains: { len: 1.5, level: 0.19, gap: 0.12, n: 3, wet: 0.25, lead: true, make: (t, r) => { t.air(0, 0.3, swell(0.3, 0.5, 0.6), glide(500, 1700, 0.3), 1.6); knocks(t, r, 22, 0.05, 0.9, 700, 2100, LINK, 0.7); t.ring(0.32, 360, 0.8, PLATE); thud(t, 0.32, 70, 0.6); } },
  snap: { len: 0.8, level: 0.15, gap: 0.08, n: 2, wet: 0.2, make: (t, r) => { t.ring(0, 900, 1, LINK); t.air(0, 0.03, hit(0.0004, 0.006, 1.2), 3600, 0.8, 'h'); knocks(t, r, 10, 0.08, 0.6, 900, 2300, LINK, 0.4); } },
  bell: { len: 9, level: 0.36, lead: true, wet: 0.45, vary: 0, make: t => { t.ring(0, 147, 1, BRONZE.map(p => [p[0], p[1], p[2] * 1.15])); t.air(0, 0.06, hit(0.0006, 0.012, 0.7), 1900, 0.8); t.ring(0, 420, 0.4, WOOD); t.tone(0, 1, hit(0.003, 0.2, 0.5), 73.5); } },
  ready: { len: 4, level: 0.09, lead: true, wet: 0.6, vary: 0, make: t => { t.ring(0, 294, 0.5, BRONZE.map(p => [p[0], p[1], p[2] * 0.6]), 0.004); t.ring(0.42, 294, 0.28, BRONZE.map(p => [p[0], p[1], p[2] * 0.6]), 0.004); } },
  horn: { len: 3, level: 0.15, wet: 0.7, lead: true, vary: 0, make: t => { for (const [f, d] of [[73.4, 0], [73.9, 0], [110, 0.7], [110.6, 0.7]]) t.voice(d, 2.9 - d, swell(2.9 - d, 0.8, 0.35), x => f * (1 - 0.05 * Math.exp(-x * 9)), [[x => 240 + 420 * Math.sin(Math.min(1, x / 1.9) * Math.PI), 1.1, 1], [1100, 2, 0.18]], 0.12); } },
  clear: { len: 3, level: 0.1, wet: 0.7, lead: true, vary: 0, make: t => { for (const [f, d] of [[146.8, 0], [220, 0.25], [293.7, 0.5]]) t.voice(d, 2.4, swell(2.4, 0.6, 0.25), f, [[620, 1.2, 1], [1500, 2, 0.2]], 0.08); } },
  // ---- building
  build: { len: 0.9, level: 0.17, n: 2, wet: 0.15, lead: true, make: (t, r) => { [0, 0.11, 0.2, 0.31].forEach((x, i) => { t.ring(x, 210 + r() * 160, 1 - i * 0.12, STONE.map(p => [p[0], p[1], p[2] * 1.7])); thud(t, x, 78, 0.5, 0.04); }); t.air(0, 0.5, hit(0.01, 0.12, 0.35), 900, 0.7); t.ring(0.46, 1150, 0.4, ANVIL.map(p => [p[0], p[1], p[2] * 0.5])); } },
  upgrade: { len: 1.3, level: 0.15, n: 2, wet: 0.25, lead: true, make: (t, r) => { t.ring(0, 980 + r() * 40, 0.8, ANVIL); t.ring(0.17, 1310 + r() * 40, 0.8, ANVIL); thud(t, 0, 95, 0.4, 0.04); thud(t, 0.17, 95, 0.4, 0.04); } },
  merge: { len: 3.2, level: 0.2, wet: 0.45, lead: true, vary: 0, make: (t, r) => { t.air(0, 0.75, swell(0.75, 1, 0.85), glide(180, 1100, 0.7), 1.1); knocks(t, r, 12, 0, 0.6, 200, 520, STONE, 0.4); t.ring(0.68, 220, 0.75, BRONZE.map(p => [p[0], p[1], p[2] * 0.5])); t.ring(0.68, 330, 0.4, BRONZE.map(p => [p[0], p[1], p[2] * 0.4])); thud(t, 0.68, 55, 1.2, 0.14); for (let i = 0; i < 7; i++) t.ring(0.72 + i * 0.06, 1320 * 2 ** ([0, 3, 7, 10, 12, 15, 19][i] / 12), 0.09, GLASS); } },
  coins: { len: 0.7, level: 0.11, n: 2, wet: 0.1, lead: true, make: (t, r) => { for (let i = 0; i < 8; i++) t.ring(i * 0.045 + r() * 0.03, 2600 + r() * 1900, 0.6 * (1 - i / 11), GLASS.map(p => [p[0], p[1], p[2] * 0.35])); } },
  // ---- spells and relics
  summon: { len: 1.4, level: 0.15, wet: 0.45, lead: true, make: t => { t.air(0, 0.9, swell(0.9, 1, 0.7), glide(240, 1500, 0.8), 0.9); t.voice(0, 1.1, swell(1.1, 0.5, 0.5), glide(98, 147, 0.9), [[700, 2, 1], [1500, 3, 0.4]], 0.3); } },
  stonefall: { len: 1.5, level: 0.21, n: 3, gap: 0.05, wet: 0.2, lead: true, make: (t, r) => { thud(t, 0, 48 + r() * 8, 1.6, 0.13); t.air(0, 0.7, hit(0.001, 0.13, 1.1), glide(1500, 260, 0.5), 0.7, 'l'); knocks(t, r, 12, 0.05, 0.6, 260, 900, STONE, 0.5); } },
  wallup: { len: 1.5, level: 0.21, wet: 0.25, lead: true, make: (t, r) => { t.air(0, 0.5, swell(0.5, 1, 0.8), 260, 0.8, 'l'); [0.08, 0.17, 0.26, 0.36].forEach(x => { thud(t, x, 58, 0.9, 0.07); t.ring(x, 150 + r() * 90, 0.7, STONE); }); knocks(t, r, 10, 0.3, 0.6, 260, 700, STONE, 0.4); } },
  walldown: { len: 1.8, level: 0.17, wet: 0.25, lead: true, make: (t, r) => { t.air(0, 1.2, hit(0.02, 0.3, 1), glide(900, 180, 0.9), 0.7, 'l'); knocks(t, r, 26, 0, 1.1, 180, 760, STONE, 0.8); thud(t, 0.18, 52, 1, 0.12); } },
  blessing: { len: 2.4, level: 0.085, wet: 0.7, lead: true, gap: 0.4, make: t => { [[0, 587], [0.09, 880], [0.2, 1175]].forEach(([x, f]) => t.ring(x, f, 0.5, GLASS)); t.air(0, 0.6, swell(0.6, 0.4, 0.5), 2600, 1.2); } },
  charged: { len: 1.2, level: 0.05, wet: 0.5, lead: true, vary: 0, make: t => { t.ring(0, 440, 0.4, GLASS); t.ring(0.12, 660, 0.35, GLASS); } },
  // ---- endings and buttons
  win: { len: 9, level: 0.24, wet: 0.6, lead: true, vary: 0, make: t => { [[0, 220], [0.55, 294], [1.1, 370], [1.75, 440], [2.6, 220], [2.6, 294]].forEach(([x, f]) => t.ring(x, f, 0.5, BRONZE.map(p => [p[0], p[1], p[2] * 0.8]))); for (const f of [73.4, 146.8, 220, 370]) t.voice(2.4, 5, swell(5, 0.35, 0.3), f, [[700, 1.2, 1], [1700, 2, 0.2]], 0.05); } },
  lose: { len: 5, level: 0.27, wet: 0.5, lead: true, vary: 0, make: (t, r) => { thud(t, 0, 40, 2, 0.3); t.air(0, 3, hit(0.01, 0.7, 1.2), glide(1600, 110, 2), 0.6, 'l'); knocks(t, r, 26, 0.05, 2.4, 110, 520, WOOD, 0.8); knocks(t, r, 18, 0.2, 2.6, 180, 700, STONE, 0.6); t.ring(1.7, 98, 0.8, BRONZE); for (const f of [49, 58.3, 73.4]) t.voice(1, 3.8, swell(3.8, 0.6, 0.3), f, [[420, 1.4, 1]], 0.2); } },
  hover: { len: 0.05, level: 0.022, n: 2, gap: 0.04, lead: true, make: t => { t.ring(0, 1500, 0.6, WOOD.map(p => [p[0], p[1], p[2] * 0.15])); } },
  click: { len: 0.16, level: 0.075, lead: true, make: t => { t.ring(0, 420, 0.8, WOOD); t.ring(0.004, 1900, 0.25, LINK.map(p => [p[0], p[1], p[2] * 0.4])); } },
  deny: { len: 0.3, level: 0.08, gap: 0.15, lead: true, make: t => { t.ring(0, 150, 1, WOOD); t.ring(0.09, 126, 1, WOOD); } },
};
const TAU = Math.PI * 2;
export const SOUNDS = Object.keys(DEFS);

export class Sfx {
  private takes: Record<string, AudioBuffer[]> = {}; private last: Record<string, number> = {}; private turn = 0; private voices = 0;
  private tolls: number[] = [];
  constructor(private mix: Mixer) {}
  /** Computes every take, giving the page a breath between them. */
  async prepare() {
    let seed = 7, slice = performance.now();
    for (const k of SOUNDS) {
      const D = DEFS[k];
      this.takes[k] = [];
      for (let i = 0; i < (D.n ?? 1); i++) {
        const r = rng(seed += 101), t = new Tape(this.mix.ctx.sampleRate, D.len, r);
        D.make(t, r); this.takes[k].push(t.done(this.mix.ctx, D.level));
        if (performance.now() - slice > 12) { await new Promise(f => setTimeout(f)); slice = performance.now(); }
      }
    }
  }
  play(k: string, x = 0, o: { gain?: number; rate?: number; at?: number } = {}) {
    const D = DEFS[k], T = this.takes[k], c = this.mix.ctx, now = c.currentTime;
    if (!T?.length || c.state !== 'running') return;
    if (now - (this.last[k] ?? -9) < (D.gap ?? 0.03) || (!D.lead && this.voices > 26)) return;
    this.last[k] = now;
    const s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(), v = D.vary ?? 0.07;
    s.buffer = T[this.turn++ % T.length];
    s.playbackRate.value = (o.rate ?? 1) * (1 + (Math.random() * 2 - 1) * v);
    g.gain.value = (o.gain ?? 1) * (v ? 0.85 + Math.random() * 0.3 : 1);
    p.pan.value = Math.max(-0.75, Math.min(0.75, x / 30));
    s.connect(g).connect(p).connect(D.lead ? this.mix.sfx : this.mix.crowd);
    if (D.wet) { const w = c.createGain(); w.gain.value = D.wet; p.connect(w).connect(this.mix.space); }
    this.voices++; s.onended = () => { this.voices--; p.disconnect(); };
    s.start(now + (o.at ?? 0));
  }
  ui(k: 'hover' | 'click' | 'deny' | 'gain') { this.play(k === 'gain' ? 'upgrade' : k); }

  event(ev: Ev, _sim: Sim) {
    switch (ev.k) {
      case 'shot': { const id = ev.tw.id; this.play(id === 'ballista' ? 'ballista' : id === 'fire' ? 'toss' : id === 'comet' ? 'star' : id === 'spark' ? 'sparkbow' : 'bow', ev.tw.x, { rate: id === 'pitch' ? 0.88 : 1 }); break; }
      case 'pulse': this.play('chill', ev.tw.x); break;
      case 'freeze': this.play('freeze', ev.tw.x); break;
      case 'burst': this.play('steam', ev.tw.x); break;
      case 'cone': this.play('flame', ev.tw.x); break;
      case 'chain': this.play('zap', ev.tw.x, { gain: ev.tw.id === 'spark' ? 0.55 : 1, rate: ev.tw.id === 'spark' ? 1.25 : 1 }); break;
      case 'beam': this.play('beam', ev.tw.x); break;
      case 'strike': this.play('thunder', ev.x, { rate: 0.95 + Math.random() * 0.2 }); break;
      case 'ring': this.play(ev.tw.id === 'winter' ? 'freeze' : 'fireboom', ev.tw.x, { rate: 0.8, gain: 1.3 }); break;
      case 'crack': this.play('crack', ev.ice.x); break;
      case 'break': this.play('icefall', ev.ice.x); break;
      case 'freeze_over': this.play('refreeze', ev.ice.x); break;
      case 'sink': case 'dive': case 'surface': this.play('splash', ev.e.x, { gain: ev.k === 'sink' ? 1 : 0.6 }); break;
      case 'unshell': this.play('icebreak', ev.e.x); break;
      case 'shelled': this.play('chill', ev.e.x); break;
      case 'song': this.play('lament', ev.e.x); break;
      case 'scale': this.play('freeze', ev.x); break;
      case 'gale': this.play('blizzard'); break;
      case 'cast_rain': this.play('summon', ev.x); break;
      case 'wall': this.play('wallup', ev.w.x); break;
      case 'crumble': this.play('walldown', ev.w.x); break;
      case 'spirit': this.play('blessing', ev.s.x); break;
      case 'saved': this.play('fireboom', ev.e.x); this.play('blessing', ev.e.x, { rate: 0.8 }); break;
      case 'bound': this.play('chains', ev.e.x, { gain: 0.7 }); break;
      case 'charged': this.play('charged', 6); break;
      case 'boom': this.play(ev.from === 'rain' ? 'stonefall' : ev.from === 'ice' ? 'icebreak' : ev.from === 'comet' ? 'crash' : 'fireboom', ev.x, { gain: ev.from === 'pitch' ? 0.45 : 1, rate: ev.from === 'pitch' ? 1.35 : 1 }); break;
      case 'hit': if (ev.el === 'phys') this.play(ev.e.id === 'knight' || ev.e.id === 'warden' ? 'clang' : 'tick', ev.e.x); break;
      case 'die': this.play(`die_${ev.e.id === 'maw' ? 'brute' : ev.e.id === 'jotun' ? 'golem' : ev.e.id}`, ev.e.x, ev.e.id === 'jotun' ? { gain: 1.3, rate: 0.72 } : {}); if (ENEMIES[ev.e.id].boss) this.mix.duck(0.4, 2.5); break;
      case 'raise': this.play('rise', ev.e.x); break;
      case 'cast': this.play('chant', ev.e.x); break;
      case 'roar': if (ev.e.id === 'morena') this.play('winter', ev.e.x); else this.play('roar', ev.e.x, { rate: ev.e.id === 'jotun' ? 0.8 : 1 }); if (ev.e.id === 'jotun') this.play('stamp', ev.e.x, { at: 0.88 }); this.mix.duck(0.35, 1.6); break;
      case 'chained': this.play('chains', ev.tw.x, { at: 0.25 }); break;
      case 'freed': this.play('snap', ev.tw.x); break;
      case 'leak': this.play('gate', 17); break;
      case 'build': case 'upgrade': case 'merge': this.play(ev.k, ev.tw.x); break;
      case 'sell': this.play('coins', ev.tw.x); break;
      case 'wave': this.play('horn', -8); break;
      case 'cleared': this.play('clear'); this.play('coins', 0, { gain: 0.6, at: 0.3 }); break;
      case 'ready': this.play('ready', 12); break;
      case 'bell': this.play('bell', 12); this.mix.duck(0.45, 0.9); this.tolls = [2.7, 5.4]; break;
      case 'win': this.play('win', 8, { at: 0.5 }); break;
      case 'lose': this.play('lose', 12); this.mix.duck(0.2, 3); break;
    }
  }
  /** The bell keeps swinging while the frenzy lasts. */
  frame(sim: Sim, paused: boolean) { if (!paused && this.tolls.length && sim.bell > 0 && 8 - sim.bell >= this.tolls[0]) { this.tolls.shift(); this.play('bell', 12, { gain: 0.55 }); } if (sim.bell <= 0) this.tolls.length = 0; }
}
