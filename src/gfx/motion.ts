import { T } from './stage';

/**
 * How each creature moves. Angles are radians about the joint, forward and up is negative.
 * Pairs are [raised, struck]: the pose at the top of a blow (or a spell) and the pose it lands in.
 */
type Two = [number, number];
export interface Gait {
  /** Size in the game, before anything else. */ big: number;
  /** Leg swing and how far the knee folds as the foot comes forward. */ leg: number; knee: number;
  arm: number; elbow: number; bob: number; sway: number; lean: number; twist: number; nod: number;
  /** Loose cloth: idle ripple and how far it trails. */ cloth: number; trail: number;
  /** Uneven, clattering pace. */ jerk?: number; float?: boolean; four?: boolean; glide?: boolean; flinch: number;
  right: Two; rightElbow: Two; left: Two; leftElbow: Two; bow: Two; turn: Two; head: Two; leap?: Two;
  death: 'scatter' | 'tumble' | 'topple' | 'fade' | 'slump' | 'collapse' | 'kneel'; lasts: number; /** When it starts to burn away, 0..1. */ gone: number;
}

export const GAITS = {
  bones: { big: 1.32, leg: 0.6, knee: 0.9, arm: 0.4, elbow: 0.25, bob: 0.05, sway: 0.07, lean: 0.1, twist: 0.24, nod: 0.12, cloth: 0.1, trail: 0.25, jerk: 0.4, flinch: 0.28, right: [-1.25, 0.45], rightElbow: [-0.25, 0.3], left: [-0.5, 0.2], leftElbow: [-0.2, 0], bow: [-0.14, 0.34], turn: [-0.5, 0.5], head: [-0.15, 0.1], death: 'scatter', lasts: 1.35, gone: 0.5 },
  hound: { big: 1.36, leg: 0.8, knee: 0.95, arm: 0, elbow: 0, bob: 0.13, sway: 0.02, lean: 0, twist: 0, nod: 0.2, cloth: 0.5, trail: 0, four: true, flinch: 0.2, right: [0, 0], rightElbow: [0, 0], left: [0, 0], leftElbow: [0, 0], bow: [-0.4, 0.2], turn: [0, 0], head: [-0.4, 0.35], leap: [0.25, 0.9], death: 'tumble', lasts: 1.2, gone: 0.5 },
  knight: { big: 1.58, leg: 0.42, knee: 0.7, arm: 0.2, elbow: 0.1, bob: 0.045, sway: 0.06, lean: 0.04, twist: 0.12, nod: 0.05, cloth: 0.07, trail: 0.16, flinch: 0.08, right: [-1.3, 0.35], rightElbow: [-0.3, 0.35], left: [-0.15, 0.25], leftElbow: [-0.1, 0], bow: [-0.12, 0.3], turn: [-0.45, 0.4], head: [-0.1, 0.1], death: 'topple', lasts: 1.9, gone: 0.66 },
  ghost: { big: 1.72, leg: 0, knee: 0, arm: 0.12, elbow: 0.15, bob: 0.08, sway: 0.05, lean: 0.14, twist: 0.1, nod: 0.1, cloth: 0.2, trail: 0.4, float: true, flinch: 0.22, right: [-0.9, 0.4], rightElbow: [-0.4, 0.3], left: [-0.9, 0.4], leftElbow: [-0.4, 0.3], bow: [-0.3, 0.45], turn: [0, 0], head: [-0.3, 0.15], leap: [0.3, 0.5], death: 'fade', lasts: 1.25, gone: 0.25 },
  brute: { big: 2.2, leg: 0.4, knee: 0.6, arm: 0.3, elbow: 0.15, bob: 0.06, sway: 0.13, lean: 0.05, twist: 0.26, nod: 0.08, cloth: 0.08, trail: 0.15, flinch: 0.05, right: [-1.35, 0.3], rightElbow: [-0.25, 0.2], left: [-1.1, 0.3], leftElbow: [-0.3, 0.2], bow: [-0.28, 0.4], turn: [0.1, -0.05], head: [-0.3, 0.2], death: 'slump', lasts: 1.9, gone: 0.62 },
  necro: { big: 1.58, leg: 0, knee: 0, arm: 0.14, elbow: 0.08, bob: 0.02, sway: 0.03, lean: 0.07, twist: 0.08, nod: 0.05, cloth: 0.09, trail: 0.2, glide: true, flinch: 0.14, right: [-0.5, 0.2], rightElbow: [-0.05, 0], left: [-1.05, -0.4], leftElbow: [-0.35, 0], bow: [-0.22, 0.2], turn: [0, 0], head: [-0.35, 0.1], death: 'collapse', lasts: 1.7, gone: 0.6 },
  king: { big: 2.9, leg: 0.4, knee: 0.6, arm: 0.2, elbow: 0.12, bob: 0.035, sway: 0.05, lean: 0.03, twist: 0.12, nod: 0.05, cloth: 0.09, trail: 0.22, flinch: 0.012, right: [-1.15, 0.3], rightElbow: [-0.2, 0.2], left: [-1.0, 0], leftElbow: [-0.3, 0], bow: [-0.3, 0.25], turn: [0, 0], head: [-0.4, 0.1], death: 'kneel', lasts: 3.6, gone: 0.72 },
  drowned: { big: 1.4, leg: 0.42, knee: 0.55, arm: 0.12, elbow: 0.1, bob: 0.05, sway: 0.12, lean: 0.12, twist: 0.3, nod: 0.1, cloth: 0.12, trail: 0.22, jerk: 0.5, flinch: 0.24, right: [-0.8, 0.5], rightElbow: [-0.3, 0.2], left: [-0.7, 0.45], leftElbow: [-0.3, 0.2], bow: [-0.2, 0.4], turn: [-0.2, 0.2], head: [-0.3, 0.2], death: 'slump', lasts: 1.6, gone: 0.55 },
  warden: { big: 1.58, leg: 0.4, knee: 0.6, arm: 0.14, elbow: 0.08, bob: 0.04, sway: 0.05, lean: 0.03, twist: 0.1, nod: 0.04, cloth: 0.08, trail: 0.16, flinch: 0.07, right: [-1.2, 0.3], rightElbow: [-0.3, 0.3], left: [-0.2, 0.25], leftElbow: [-0.1, 0], bow: [-0.12, 0.3], turn: [-0.4, 0.4], head: [-0.1, 0.1], death: 'topple', lasts: 1.9, gone: 0.66 },
  diver: { big: 1.5, leg: 0.62, knee: 0.95, arm: 0.5, elbow: 0.35, bob: 0.1, sway: 0.08, lean: 0.16, twist: 0.2, nod: 0.1, cloth: 0.22, trail: 0.2, flinch: 0.24, right: [-1.3, 0.5], rightElbow: [-0.4, 0.3], left: [-1.3, 0.5], leftElbow: [-0.4, 0.3], bow: [-0.25, 0.5], turn: [0, 0], head: [-0.35, 0.25], leap: [0.25, 0.4], death: 'tumble', lasts: 1.3, gone: 0.5 },
  singer: { big: 1.68, leg: 0, knee: 0, arm: 0.08, elbow: 0.08, bob: 0.07, sway: 0.04, lean: 0.06, twist: 0.06, nod: 0.05, cloth: 0.17, trail: 0.34, float: true, flinch: 0.16, right: [-0.95, -0.4], rightElbow: [-0.3, -0.1], left: [-0.95, -0.4], leftElbow: [-0.3, -0.1], bow: [-0.22, -0.05], turn: [0, 0], head: [-0.4, -0.1], leap: [0.35, 0], death: 'fade', lasts: 1.5, gone: 0.28 },
  golem: { big: 2.15, leg: 0.36, knee: 0.5, arm: 0.28, elbow: 0.12, bob: 0.06, sway: 0.1, lean: 0.05, twist: 0.2, nod: 0.05, cloth: 0.04, trail: 0.05, flinch: 0.03, right: [-1.5, 0.35], rightElbow: [-0.25, 0.2], left: [-1.5, 0.35], leftElbow: [-0.25, 0.2], bow: [-0.25, 0.4], turn: [0, 0], head: [-0.25, 0.2], death: 'scatter', lasts: 1.9, gone: 0.6 },
  morena: { big: 2.6, leg: 0, knee: 0, arm: 0.1, elbow: 0.06, bob: 0.02, sway: 0.03, lean: 0.05, twist: 0.06, nod: 0.04, cloth: 0.09, trail: 0.2, glide: true, flinch: 0.012, right: [-1.3, -0.3], rightElbow: [-0.2, 0], left: [-1.3, -0.4], leftElbow: [-0.3, 0], bow: [-0.25, 0.15], turn: [0, 0], head: [-0.4, 0.05], death: 'collapse', lasts: 3.4, gone: 0.7 },
  archer: { big: 1, leg: 0, knee: 0, arm: 0, elbow: 0, bob: 0, sway: 0, lean: 0, twist: 0, nod: 0, cloth: 0.14, trail: 0, flinch: 0, right: [0, 0], rightElbow: [0, 0], left: [0, 0], leftElbow: [0, 0], bow: [0, 0], turn: [0, 0], head: [0, 0], death: 'fade', lasts: 1, gone: 0.3 },
} satisfies Record<string, Gait>;
export type Walker = keyof typeof GAITS;

/** Radians of the walk per metre of road: long enough strides that no foot slides. */
export const stride = (g: Gait, hip: number) => g.leg ? Math.PI / (2 * hip * g.big * Math.sin(g.leg)) * (g.four ? 0.62 : 1) : 2.4 / g.big;

const rotX = (v: any, a: any) => { const c = a.cos(), s = a.sin(); return T.vec3(v.x, v.y.mul(c).sub(v.z.mul(s)), v.y.mul(s).add(v.z.mul(c))); };
const rotY = (v: any, a: any) => { const c = a.cos(), s = a.sin(); return T.vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s))); };

/** Instance data: B = (scale, metres walked, how much it walks 0..1, blow 0..2), C.w = death 0..1, D = (own clock, seed, archer's draw). */
export function pose(name: Walker, perMetre: number, A: any, B: any, C: any, D: any) {
  const g: Gait = GAITS[name], bow = name === 'archer';
  const L = T.attribute('_limb', 'vec3'), K = T.attribute('_knee', 'vec3'), kind = L.x, is = (k: number) => kind.sub(k).abs().lessThan(0.5);
  const src = T.positionGeometry, p = src.toVar(), n = T.normalGeometry.toVar();
  const amp = B.z, act = B.w, q = C.w, t = D.x, seed = D.y, hit = C.x.mul(g.flinch);
  const raw = B.y.mul(perMetre), ph = g.jerk ? raw.add(raw.mul(2).sin().mul(g.jerk)) : raw, s = ph.sin(), c = ph.cos();
  const up = T.smoothstep(0, 0.75, act).mul(T.smoothstep(1, 1.22, act).oneMinus()), down = T.smoothstep(1, 1.22, act).mul(T.smoothstep(1.6, 2, act).oneMinus());
  const blow = (v: Two) => up.mul(v[0]).add(down.mul(v[1]));
  const ease = (a: number, b: number) => T.smoothstep(a, b, q);
  const kneel = g.death === 'kneel' ? ease(0, 0.16) : T.float(0);

  // Two joints per limb: hip and knee, shoulder and elbow.
  const a = T.float(0).toVar(), b = T.float(0).toVar(), side = T.float(0).toVar();
  if (g.four) {
    // Gallop: the fore pair lands almost together, the hind pair answers half a stride later.
    const paw = (phase: number, k: number) => () => { const f = ph.add(phase); a.assign(f.sin().mul(g.leg).mul(amp).sub(up.mul(0.8)).add(down.mul(0.5))); b.assign(f.cos().negate().max(0).mul(g.knee * k).mul(amp).add(up.mul(0.5 * k))); };
    T.If(is(1), paw(0, 1)).ElseIf(is(2), paw(0.55, 1)).ElseIf(is(3), paw(2.6, -0.9)).ElseIf(is(4), paw(3.15, -0.9))
      .ElseIf(is(5), () => { a.assign(ph.add(0.8).sin().mul(g.nod).mul(amp).add(blow(g.head))); })
      .ElseIf(is(6), () => { const far = src.z.negate().sub(0.44).max(0); side.assign(t.mul(5).sub(far.mul(6)).sin().mul(far).mul(0.55)); a.assign(ph.cos().mul(0.35).mul(amp)); });
  } else if (bow) {
    // Draw is a cycle: loose, reach over the shoulder for an arrow, set it, pull.
    const d = D.z, reach = T.smoothstep(0.06, 0.3, d).mul(T.smoothstep(0.36, 0.62, d).oneMinus()), pull = T.smoothstep(0.55, 0.95, d), rest = amp.oneMinus(), loose = T.smoothstep(0.1, 0, d);
    T.If(is(3), () => { a.assign(reach.mul(0.4).add(rest.mul(0.75)).sub(loose.mul(0.12))); b.assign(rest.mul(-0.35)); })
      .ElseIf(is(4), () => { a.assign(reach.mul(-1.5).add(loose.mul(0.35)).add(rest.mul(0.7))); b.assign(reach.mul(-1.1).add(pull.oneMinus().mul(-0.3)).mul(rest.oneMinus())); })
      .ElseIf(is(5), () => { a.assign(rest.mul(0.1).add(reach.mul(0.12)).add(t.mul(0.8).add(seed).sin().mul(0.05))); })
      .ElseIf(is(6), () => { a.assign(t.mul(2.6).add(seed).sub(src.y.mul(5)).sin().mul(g.cloth)); });
  } else {
    const leg = (f: number) => () => { a.assign(s.mul(g.leg * f).mul(amp).sub(kneel.mul(0.12))); b.assign(c.mul(-f).max(0).mul(g.knee).mul(amp).add(hit).add(kneel.mul(1.6))); };
    const idle = t.mul(1.7).add(seed).sin().mul(0.05);
    const arm = (f: number, v: Two, e: Two) => () => {
      a.assign(s.mul(g.arm * f).mul(amp).add(idle.mul(f)).add(blow(v)).sub(hit.mul(1.6)));
      b.assign(s.mul(f).max(0).mul(-g.elbow).mul(amp).add(blow(e)));
      if (g.float) a.addAssign(t.mul(2.1).add(seed).add(f * 0.8).sin().mul(0.16));
    };
    T.If(is(1), leg(1)).ElseIf(is(2), leg(-1)).ElseIf(is(3), arm(-1, g.left, g.leftElbow)).ElseIf(is(4), arm(1, g.right, g.rightElbow))
      .ElseIf(is(5), () => {
        a.assign(ph.mul(2).sin().mul(g.nod).mul(amp).add(blow(g.head)).add(idle.mul(0.6)).sub(hit));
        if (g.jerk) side.assign(raw.mul(5.3).add(seed).sin().mul(0.035).mul(amp).mul(src.y.sub(0.95)));
        if (g.death === 'kneel') a.addAssign(ease(0.1, 0.3).mul(0.5));
      })
      .ElseIf(is(6), () => {
        // A ripple runs down the cloth, and the whole of it lags behind the walk.
        const h = L.z.sub(src.y).max(0), wave = t.mul(g.float ? 2.6 : 2.2).add(seed).add(raw.mul(0.6)).sub(h.mul(5)).sin();
        a.assign(h.mul(1.5).min(1).mul(wave.mul(g.cloth).add(amp.mul(g.trail)).add(ph.mul(2).sin().mul(0.05).mul(amp)).sub(up.mul(0.15))));
        side.assign(t.mul(1.9).add(seed).sub(h.mul(4)).cos().mul(h).mul(g.cloth * 0.45).add(s.mul(h).mul(0.12).mul(amp).mul(g.leg)));
      });
  }

  // Coming apart: every piece tumbles its own way, drops and settles.
  const loose = g.death === 'scatter' ? q : g.death === 'tumble' ? q.sub(0.3).max(0).mul(1.3) : g.death === 'kneel' ? q.sub(0.42).max(0).mul(1.7) : T.float(0);
  const h1 = kind.mul(1.7).add(seed.mul(5.3)), dir = T.vec2(h1.sin(), h1.mul(1.31).cos());
  const kv = T.vec3(0, K.z, K.y.negate()), pv = T.vec3(0, L.z, L.y.negate()).toVar();
  T.If(kind.lessThan(0.5), () => { pv.assign(T.vec3(0, 0.6, 0)); });
  T.If(K.x.greaterThan(0.5), () => { p.assign(rotX(p.sub(kv), b).add(kv)); n.assign(rotX(n, b)); });
  a.addAssign(loose.mul(h1.mul(2.3).sin().mul(3.6)));
  p.assign(rotX(p.sub(pv), a)); n.assign(rotX(n, a));
  const flight = pv.y.add(loose.mul(2.1)).sub(loose.mul(loose).mul(7.4)).max(0.1), spread = g.death === 'kneel' ? 0.55 : 0.8;
  p.addAssign(T.vec3(pv.x.add(dir.x.mul(loose).mul(spread)), T.mix(pv.y, flight, loose.greaterThan(0).select(1, 0)), pv.z.add(dir.y.mul(loose).mul(spread))));
  p.x.addAssign(side);

  // The body as a whole: shoulders turn against the hips, weight rolls from foot to foot, blows bend the back.
  const above = T.smoothstep(0.4, 0.85, src.y), live = q.greaterThan(0).select(0, 1);
  if (g.four) {
    const pitch = ph.add(0.4).sin().mul(0.15).mul(amp).add(up.mul(g.bow[0])).add(down.mul(g.bow[1])).sub(hit.mul(0.6)), mid = T.vec3(0, 0.45, 0);
    p.assign(rotX(p.sub(mid), pitch).add(mid)); n.assign(rotX(n, pitch));
  } else {
    const turn = s.mul(-g.twist).mul(amp).add(blow(g.turn)).mul(above).mul(is(5).select(0.35, 1));
    p.assign(rotY(p, turn)); n.assign(rotY(n, turn));
    const lean = amp.mul(g.lean).add(blow(g.bow)).sub(hit).add(t.mul(1.7).add(seed).sin().mul(0.012)), waist = T.vec3(0, 0.5, 0);
    const back = lean.mul(T.smoothstep(0.35, 0.7, src.y));
    p.assign(rotX(p.sub(waist), back).add(waist)); n.assign(rotX(n, back));
  }
  p.x.addAssign(p.y.mul(s).mul(g.sway).mul(amp).mul(live));
  if (g.float) p.y.addAssign(t.mul(1.8).add(seed).sin().mul(g.bob).add(0.16));
  else if (g.four) p.y.addAssign(ph.add(1.2).sin().max(-0.3).add(0.3).mul(g.bob).mul(amp));
  else p.y.addAssign(c.abs().sub(0.5).mul(g.bob).mul(amp).sub(kneel.mul(0.3)));
  if (g.leap) { p.y.addAssign(up.mul(g.leap[0])); p.z.addAssign(down.mul(g.leap[1])); }

  // Everyone falls their own way.
  switch (g.death) {
    case 'tumble': {
      const f = ease(0, 0.6).mul(5.4), m = T.vec3(0, 0.42, 0);
      p.assign(rotX(p.sub(m), f)); n.assign(rotX(n, f));
      p.addAssign(T.vec3(0, T.mix(0.42, 0.2, ease(0, 0.5)).add(q.mul(3).min(1).mul(Math.PI).sin().mul(0.25)), q.mul(1.1)));
      break;
    }
    case 'topple': {
      // Stands a moment longer than it should, then goes over like a door, and the plate bounces once.
      const fall = q.sub(0.07).max(0).div(0.33).min(1), after = q.sub(0.4).max(0).div(0.14).min(1), f = fall.mul(fall).mul(fall).mul(-1.5).add(after.mul(Math.PI).sin().mul(0.13)), m = T.vec3(0, 0.05, -0.16);
      p.assign(rotX(p.sub(m), f).add(m)); n.assign(rotX(n, f)); p.y.addAssign(fall.mul(0.12));
      break;
    }
    case 'fade': { const k = q.mul(q).mul(0.7).oneMinus(); p.assign(T.vec3(p.x.mul(k), p.y.mul(q.mul(0.7).add(1)).add(q.mul(0.35)), p.z.mul(k))); p.assign(rotY(p, q.mul(p.y).mul(1.6))); break; }
    case 'slump': {
      const d = ease(0, 0.42), w = q.sub(0.42).max(0).mul(26).sin().mul(q.sub(0.42).max(0).mul(-7).exp()).mul(0.1).mul(q.greaterThan(0.42).select(1, 0)), sy = d.mul(0.6).oneMinus().add(w);
      p.assign(rotX(p, d.mul(0.42))); p.assign(T.vec3(p.x.mul(d.mul(0.34).add(1).sub(w)), p.y.mul(sy).max(0.02), p.z.mul(d.mul(0.3).add(1).sub(w)).sub(d.mul(0.25))));
      break;
    }
    case 'collapse': {
      // Nothing left inside the robe: it sinks to the ground turning, and the staff clatters down after it.
      const d = ease(0, 0.5), staff = is(4).and(K.x.greaterThan(0.5)), f = ease(0.12, 0.45);
      const robe = rotY(T.vec3(p.x.mul(d.mul(0.35).add(1)), p.y.mul(d.mul(0.88).oneMinus()).add(0.02), p.z.mul(d.mul(0.35).add(1))), d.mul(2.4).mul(p.y));
      const rod = rotX(p, f.mul(f).mul(1.52)).add(T.vec3(0, f.mul(0.08), 0));
      p.assign(staff.select(rod, robe));
      break;
    }
  }
  const face = (v: any) => rotY(v, A.w);
  T.normalLocal.assign(face(n));
  return face(p.mul(B.x)).add(A.xyz);
}
