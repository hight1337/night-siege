"""The fortress between battles: a court at daybreak where every improvement bought adds a piece to its building.
One picture with everything unbuilt, then a cut-out of each building at each step, all taken by the same camera.
Usage: blender -b --factory-startup -P art/keep.py -- base | <building> [first step] [last step]"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

A = sys.argv[sys.argv.index('--') + 1:]
reset()
C, S = math.cos, math.sin
W, H, SPAN, ELEV = 2400, 1800, 58, 40
DX, DY, BIG = 12.4, 16.4, 1.32
# where each building stands: (x, y, turn)
AT = {'arrow': (-DX, DY, 8), 'magic': (0, DY + .6, 0), 'bolt': (DX, DY, -8), 'fire': (-DX, 0, 12), 'bell': (0, 0, 0), 'ice': (DX, 0, -10), 'fort': (-DX * .52, -DY + .6, 6), 'relic': (DX * .52, -DY + .6, -6)}
st, ds, pale, mo, slate, red, wood, dw, iron, steel, bronze, copper, gold = mats('stone', 'dstone', 'pale', 'mortar', 'slate', 'red', 'wood', 'dwood', 'iron', 'steel', 'bronze', 'copper', 'gold')
lamp, fire, gice, gbolt, soul, ice, am, jade, blue, crim, frost, dark, char = mats('lamp', 'fire', 'gice', 'gbolt', 'soul', 'ice', 'amethyst', 'jade', 'blue', 'crimson', 'frost', 'dark', 'char')
hay = material('hay', '#c9a452', '#9a7632', rough=.95, bump=.8, bump_scale=30, grime=.6)
coal = material('coal', '#17161a', '#0c0b0e', rough=.55, bump=.6, bump_scale=14)
LIGHTS = []


def cobble(g, co, scale, a='#5a5a66', b='#77747a'):
    """Trodden paving: (colour, height)."""
    w2 = g.vm('ADD', co, g.vm('SCALE', g.noise(co, 1.5, 3, out='Color'), scale=.3 / scale))
    edge, tone = g.voronoi(w2, scale, 'DISTANCE_TO_EDGE'), g.sep(g.voronoi(w2, scale, out='Color'))[0]
    dome = g.step(edge, .015, .13)
    stone = g.mix(tone, (*srgb(a), 1), (*srgb(b), 1))
    stone = g.mix(g.m('MULTIPLY', g.step(g.noise(co, 14, 4, .65), .45, .65), .4), stone, (*srgb('#4c4d59'), 1))
    return g.mix(dome, g.mix(g.step(g.noise(co, 1.2, 4), .45, .6), (*srgb('#3a3632'), 1), (*srgb('#46523a'), 1)), stone), dome


pave = material('pave', '#888888', rough=.9, grime=.35, bump=.15, bump_scale=9, paint=lambda g, co, c, f, ao: cobble(g, co, 1.9, '#7d766e', '#978c7c'))


def moved(fn, at, yaw=0., s=1.):
    n, l = len(PARTS), len(LIGHTS)
    fn()
    M_ = Matrix.Translation(at) @ Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Scale(s, 4)
    for o in PARTS[n:]: o.data.transform(M_)
    for q in LIGHTS[l:]: q[0] = M_ @ q[0]; q[1] *= s * s


def light(x, y, z, power, col=(1, .56, .22)): LIGHTS.append([Vector((x, y, z)), power, col])


def window(x, y, z, yaw=0., w=.34, h=.7, glass=None):
    def f():
        box('w', (0, 0, h / 2), (w, .12, h), glass or lamp)
        for q in (-1, 1): block((q * (w / 2 + .09), -.02, h / 2), (.17, .2, h + .06), ds)
        block((0, -.03, h + .1), (w + .4, .24, .2), ds); block((0, -.05, -.06), (w + .4, .3, .13), ds)
        box('wb', (0, -.07, h / 2), (.03, .03, h), iron); box('wc', (0, -.07, h / 2), (w, .03, .03), iron)
    moved(f, (x, y, z), yaw)


def door(x, y, z=0., yaw=0., w=.9, h=1.5):
    def f():
        box('d', (0, 0, h / 2), (w, .1, h), dw)
        for k in range(4): box('p', ((k - 1.5) * w / 4, -.06, h / 2), (w / 4 - .03, .05, h - .04), wood, bevel=.012)
        for q in (.28, .72): box('h', (0, -.1, h * q), (w, .03, .09), iron)
        for q in (-1, 1): block((q * (w / 2 + .13), -.04, h / 2), (.24, .3, h), ds)
        block((0, -.05, h + .14), (w + .56, .34, .28), ds); block((0, -.3, .02), (w + .5, .6, .16), ds)
    moved(f, (x, y, z), yaw)


def cone(z, r, h, mat, seg=18):
    tube('rf', (0, 0, 0), [(z, r * .86), (z - .06, r * 1.12), (z + .05, r * 1.1), (z + h * .42, r * .58), (z + h, .05)], mat, seg=seg, axis='Z', smooth=40)
    for k in range(seg):
        a = k * 2 * math.pi / seg
        spike('ed', [(C(a) * r * 1.12, S(a) * r * 1.12, z - .02, .045), (C(a) * r * .59, S(a) * r * .59, z + h * .42, .03), (0, 0, z + h, .02)], mat, 4)
    spike('fn', [(0, 0, z + h - .1, .06), (0, 0, z + h + .5, .02)], gold, 7); ball('fb', (0, 0, z + h + .12), .11, gold, 12, 1, 8)


def gable(x, y, w, l, z, h, mat):
    """Shingled roof with its ridge along y."""
    P = [(x - w / 2, y - l / 2, z), (x + w / 2, y - l / 2, z), (x, y - l / 2, z + h), (x - w / 2, y + l / 2, z), (x + w / 2, y + l / 2, z), (x, y + l / 2, z + h)]
    obj('rf', P, [(0, 1, 2), (5, 4, 3), (0, 2, 5, 3), (1, 4, 5, 2), (0, 3, 4, 1)], ds)
    n = max(4, round(l / .5))
    for sx in (-1, 1):
        for r in range(6):
            for c in range(n):
                o = box('sh', (0, 0, 0), (l / n - .02, w / 2 / 6 * 1.55, .06), mat, bevel=.012)
                o.data.transform(Matrix.Translation((x + sx * w / 2 * (1 - r / 6 - .07), y - l / 2 + l / n * (c + .5) + jit(.015), z + h * r / 6 + .13)) @ Matrix.Rotation(-sx * math.atan2(h, w / 2) - sx * .06 + jit(.02), 4, 'Y').inverted() @ Matrix.Rotation(math.pi / 2, 4, 'Z'))
    box('rg', (x, y, z + h + .12), (.2, l + .1, .14), dw, bevel=.03)


def shed(x, y, w, l, z, h, mat):
    """Lean-to roof: high at the back, low in front."""
    a = math.atan2(h, l)
    n, m = max(4, round(w / .5)), max(4, round(l / .45))
    box('bs', (x, y, z + h / 2), (w, math.hypot(l, h), .08), dw, rot=(a, 0, 0))
    for r in range(m):
        for c in range(n):
            t = (r + .5) / m
            o = box('sh', (0, 0, 0), (w / n - .02, l / m * 1.4, .06), mat, bevel=.012)
            o.data.transform(Matrix.Translation((x - w / 2 + w / n * (c + .5) + jit(.015), y - l / 2 + l * t, z + h * t + .1)) @ Matrix.Rotation(a - .06 + jit(.02), 4, 'X'))


def post(x, y, z0, z1, w=.2, mat=None): box('ps', (x, y, (z0 + z1) / 2), (w, w, z1 - z0), mat or dw, bevel=.025)


def beam(a, b, r=.07, mat=None): return spike('bm', [(*a, r), (*b, r)], mat or dw, 6)


def pad(r, n=16, mat=None):
    """Paved footing every building stands on, built or not."""
    tube('pd', (0, 0, 0), [(-.3, r), (.1, r - .05), (.12, .01)], pave, seg=40, axis='Z')
    course(-.05, r + .16, .34, n, mat or ds, .62, .03)
    # bronze studs and a worn inlay keep the empty rings from looking like hoops
    for k in range(8):
        a = (k + .5) * math.tau / 8; ball('st', (C(a) * (r + .14), S(a) * (r + .14), .3), .14, bronze, 14, .6)
    tube('in', (0, 0, 0), [(.11, r * .86), (.135, r * .85), (.135, r * .8), (.11, r * .79)], bronze, seg=48, axis='Z', cap=False)


def barrel(x, y, r=.3, h=.75):
    tube('br', (x, y, 0), [(.0, r * .82), (h * .5, r), (h, r * .82), (h - .04, r * .74), (h - .05, .01)], wood, seg=14, axis='Z', smooth=30)
    for z in (.14, .72): tube('bh', (x, y, 0), [(h * z - .04, r * .93), (h * z, r * 1.0), (h * z + .04, r * .95)], iron, seg=18, axis='Z', cap=False)


def crate(x, y, s=.6, yaw=0.):
    def f():
        box('c', (0, 0, s / 2), (s, s, s), wood, bevel=.02)
        for q in (-1, 1):
            for z in (.08, .92): box('e', (0, q * s / 2, s * z), (s + .06, .06, .1), dw, bevel=.01); box('e', (q * s / 2, 0, s * z), (.06, s + .06, .1), dw, bevel=.01)
    moved(f, (x, y, 0), yaw)


def target(x, y, yaw=0.):
    def f():
        for q in (-1, 1): beam((q * .5, .5, 0), (0, .06, 1.75), .06)
        beam((0, -.1, 0), (0, .1, 1.75), .06)
        for r, d, m in ((.62, 0, hay), (.5, .05, pale), (.36, .07, crim), (.2, .09, pale), (.09, .11, crim)):
            tube('t', (0, -.12 - d, 1.15), [(-.05, .01), (-.05, r), (.06, r), (.06, .01)], m, seg=26, axis='Y', cap=False)
        for a, b in ((.1, 1.25), (-.16, 1.02)): spike('ar', [(a, -.2, b, .016), (a * 1.3, -.85, b + .12, .016)], wood, 5)
    moved(f, (x, y, 0), yaw)


# ---------------------------------------------------------------- buildings, each with five looks: 0 unbuilt … 4 finished
def b_arrow(n):
    pad(3.6, 20)
    target(-1.9, -1.9, -.25)
    if n < 1:
        for x in (.6, 1.6, 2.4): crate(x, .7 + x * .2, .55, x)
    if n >= 1:
        # butts and a long rack of bows
        target(-.35, -2.4, 0)
        for x in (.9, 2.6): post(x, -1.5, 0, 1.5, .14)
        beam((.8, -1.5, 1.4), (2.7, -1.5, 1.4), .06); beam((.8, -1.5, .5), (2.7, -1.5, .5), .06)
        for k in range(5):
            x = 1.05 + k * .35
            spike('bw', bend([(x, -1.62, .3, .02), (x + .14, -1.66, .6, .035), (x + .2, -1.68, .95, .04), (x + .14, -1.66, 1.3, .035), (x, -1.62, 1.6, .02)], 3), wood, 6, smooth=60); beam((x, -1.62, .3), (x, -1.62, 1.6), .008, pale)
        barrel(2.95, -.7)
    if n >= 2:
        # the shooting tower: four raking posts, a floor, a rail
        for a in (-1, 1):
            for b in (-1, 1): spike('lg', [(a * 1.35 + .4, b * 1.25 + .9, 0, .13), (a * 1.05 + .4, b * .95 + .9, 3.2, .11)], dw, 8)
            for z0, z1 in ((.3, 1.6), (1.6, 3.0)):
                beam((-1.25 + .4, a * 1.15 + .9, z0), (1.15 + .4, a * 1.05 + .9, z1), .06, wood); beam((a * 1.25 + .4, -1.15 + .9, z0), (a * 1.15 + .4, 1.05 + .9, z1), .06, wood)
        for k in range(8): box('fl', (-1.05 + k * .415, .9, 3.25), (.39, 3.0, .12), wood, bevel=.02)
        for k in range(9): beam((-1.32, -.62 - .02 * k, .2 + k * .34), (-.72, -.62 - .02 * k, .2 + k * .34), .04, wood)
        for x in (-1.36, -.68): beam((x, -.6, 0), (x, -.72, 3.6), .055, wood)
        moved(lambda: [box('rl', (0, -1.42, z), (2.9, .09, .16), wood, bevel=.02) for z in (3.7, 4.05)] and None, (.4, .9, 0)); 
        for q in (1, 2, 3): moved(lambda: [box('rl', (0, -1.42, z), (2.9, .09, .16), wood, bevel=.02) for z in (3.7, 4.05)] and None, (.4, .9, 0), q * math.pi / 2)
        lantern((1.95, -.62, 3.5), iron, lamp, 1.8); light(1.95, -.9, 3.6, 26)
    if n >= 3:
        for a in (-1, 1):
            for b in (-1, 1): post(a * 1.25 + .4, b * 1.25 + .9, 3.3, 5.3, .17)
        r = 1.95
        V = [(-r + .4, -r + .9, 5.3), (r + .4, -r + .9, 5.3), (r + .4, r + .9, 5.3), (-r + .4, r + .9, 5.3), (.4, .9, 7.0)]
        obj('rf', V, [(3, 2, 1, 0), (0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], slate, bevel=.04)
        for v in V[:4]: beam(v, V[4], .07, dw)
        for a, b in zip(V[:4], V[1:4] + V[:1]): beam(a, b, .07, dw)
        moved(lambda: None, (0, 0, 0))
    if n >= 4:
        spike('fn', [(.4, .9, 6.9, .06), (.4, .9, 8.0, .03)], gold, 8); ball('fb', (.4, .9, 7.1), .15, gold, 14)
        obj('hd', [(.4, .9, 8.75), (.12, .9, 7.95), (.4, .82, 8.05), (.68, .9, 7.95), (.4, .98, 8.05)], [(0, 1, 2), (0, 2, 3), (0, 3, 4), (0, 4, 1), (1, 4, 3, 2)], gold, smooth=5)
        for x in (-.35, 1.15): banner((x, -.7, 3.15), .62, 1.7, crim, 0, gold)
        target(-2.6, -.4, -.5)


def b_fire(n):
    pad(3.6, 20)
    # an anvil on its stump and a heap of coal: that is how a smithy starts
    tube('sp', (-1.5, -1.9, 0), [(0, .42), (.6, .38), (.61, .01)], dw, seg=14, axis='Z')
    loft('an', [(-2.35, -1.5, .84, .02, .03, .05, 2), (-2.2, -1.5, .84, .1, .07, .1, 2.4), (-1.98, -1.5, .84, .16, .08, .16, 3), (-1.6, -1.5, .84, .16, .08, .16, 3), (-1.5, -1.5, .84, .13, .08, .1, 3)], iron, seg=16)
    box('ab', (-1.5, -1.85, .66), (.36, .5, .1), iron, bevel=.02)
    for k in range(26):
        a, r = RND.uniform(0, 6.28), RND.uniform(0, .8)
        rock((1.9 + C(a) * r, -1.7 + S(a) * r * .7, .1 + (.8 - r) * .5), (.2, .18, .16), coal, k, 6)
    if n < 1: crate(.2, .8, .6, .3); crate(.95, 1.1, .5, 1.)
    if n >= 1:
        # the forge: a hearth of hewn stone with a hood
        for k in range(3):
            for i in range(5):
                x = -.1 + (i - 2) * .56
                block((x, -.5, .24 + k * .32), (.53, .4, .3), st); 
                if k < 2 or i in (0, 4): block((x, 1.6, .24 + k * .32), (.53, .4, .3), st)
            for y in (0, .55, 1.1):
                for x in (-1.25, 1.05): block((x, y, .24 + k * .32), (.4, .53, .3), st)
        box('cr', (-.1, .55, .55), (2.2, 2.0, .8), mo)
        for k in range(16): rock((-.1 + RND.uniform(-.8, .8), .5 + RND.uniform(-.7, .7), 1.0), (.18, .16, .12), coal, k + 40, 6)
        flames((-.1, .45, 1.0), .75, 1.25, fire, 6); light(-.1, -.1, 1.9, 170, (1, .42, .12))
        tube('bk', (.9, -2.2, 0), [(0, .34), (.5, .4), (.48, .33), (.42, .01)], wood, seg=14, axis='Z')
    if n >= 2:
        for x in (-2.3, 2.1): post(x, -1.1, 0, 3.0, .24); post(x, 2.1, 0, 4.0, .24)
        beam((-2.5, -1.1, 3.0), (2.3, -1.1, 3.0), .11); beam((-2.5, 2.1, 4.0), (2.3, 2.1, 4.0), .11)
        for x in (-2.3, 2.1): beam((x, -1.1, 2.1), (x * .62, -1.1, 3.0), .07)
        shed(-.1, .5, 5.4, 4.1, 3.0, 1.15, red)
        for k in range(4): spike('tl', [(-1.5 + k * .28, -1.24, 2.95, .02), (-1.5 + k * .28, -1.24, 2.2 - .1 * (k % 2), .02)], steel, 6); box('th', (-1.5 + k * .28, -1.24, 2.15 - .1 * (k % 2)), (.2, .1, .12), steel, bevel=.02)
    if n >= 3:
        def ch():
            square(0, 6.0, .8, .6, 14, 2, st, mo, .3); box('cp', (0, 0, 6.1), (1.55, 1.55, .26), ds, bevel=.05); square(6.2, 6.75, .55, .52, 1, 2, ds, mo, .3)
            box('gl', (0, 0, 6.7), (.7, .7, .08), fire)
        moved(ch, (1.1, 2.1, 0)); light(1.1, 2.1, 7.2, 36, (1, .42, .12))
    if n >= 4:
        # a fire that never goes out, held by a bronze crown
        tube('cw', (1.1, 2.1, 0), [(6.75, .62), (6.9, .8), (7.15, .86), (7.12, .74), (6.95, .1)], bronze, seg=20, axis='Z', cap=False, smooth=40)
        for k in range(8): spike('cs', [(1.1 + C(k * .785) * .82, 2.1 + S(k * .785) * .82, 7.1, .08), (1.1 + C(k * .785) * .98, 2.1 + S(k * .785) * .98, 7.5, .012)], bronze, 6)
        flames((1.1, 2.1, 7.0), .75, 1.35, fire, 6); light(1.1, 1.6, 7.8, 130, (1, .42, .12))
        for x in (-2.3, 2.1): lantern((x, -1.42, 2.2), iron, lamp, 1.8); light(x, -1.7, 2.3, 30)


def b_ice(n):
    pad(3.6, 20, frost)
    course(.1, 1.75, .42, 14, frost, .42, .03); course(.5, 1.72, .36, 14, frost, .42, .03, 12)
    tube('wt', (0, 0, 0), [(.55, 1.4), (.56, .01)], gice, seg=30, axis='Z'); light(0, -.3, 1.4, 22, (.3, .7, 1))
    def shard(a, r, w, h, lean=.25, z=0.): gem((C(a) * r, S(a) * r, z), w, h, ice, 6, (C(a) * lean, S(a) * lean))
    if n < 1: crate(-2.5, -1.3, .55, .4); barrel(2.6, -1.2)
    if n >= 1:
        for k, (a, r, w, h) in enumerate(((.4, .5, .26, 1.7), (2.2, .6, .22, 1.5), (4.0, .5, .24, 1.6), (5.3, .8, .16, 1.0), (3.1, .95, .15, .9))): shard(a, r, w, h, .3, .5)
        for k in range(7): shard(3.5 + k * .42, 2.75 + .15 * (k % 2), .13 + .05 * (k % 3), .55 + .25 * (k % 3), .3, .05)
    if n >= 2:
        # six ribs of stone bend over the well
        for k in range(6):
            a = k * math.pi / 3 + .52
            for i in range(9):
                t = i / 8; rr, z = 2.45 * C(t * 1.18) ** .8, .2 + 3.5 * S(t * 1.42)
                block((0, 0, 0), (.44, .46, .5), frost, 0, .045).data.transform(Matrix.Translation((C(a) * rr, S(a) * rr, z)) @ Matrix.Rotation(a + math.pi / 2, 4, 'Z') @ Matrix.Rotation(t * 1.1, 4, 'X'))
        tube('kr', (0, 0, 0), [(3.45, .95), (3.45, 1.25), (3.8, 1.25), (3.85, .95)], frost, seg=24, axis='Z', cap=False, bevel=.03)
    if n >= 3:
        gem((0, 0, .5), .62, 3.6, ice, 6); light(0, -1.4, 2.2, 90, (.3, .7, 1))
        for k in range(6): a = k * math.pi / 3 + .52; shard(a, 2.6, .2, 1.2, .35, .1); spike('ic', [(C(a) * 1.75, S(a) * 1.75, 2.75, .09), (C(a) * 1.75, S(a) * 1.75, 2.2, .005)], ice, 6)
    if n >= 4:
        gem((0, 0, 3.7), .78, 3.9, ice, 6)
        for k in range(6): a = k * math.pi / 3; shard(a, .78, .3, 1.9, .32, 3.7)
        for k in range(12): a = k * math.pi / 6; spike('rg', [(C(a) * 1.3, S(a) * 1.3, 3.7, .09), (C(a) * 1.6, S(a) * 1.6, 4.3, .01)], steel, 6)
        light(0, -2, 5.5, 150, (.3, .7, 1))


def b_bolt(n):
    pad(3.6, 20)
    drum(.05, .95, 2.05, 1.9, 2, 16, st, mo, .4)
    tube('fl', (0, 0, 0), [(.95, 1.7), (.98, .01)], ds, seg=30, axis='Z')
    if n < 1: ball('or', (0, 0, 1.3), .4, copper, 20); crate(2.7, -1.2, .55, .5)
    if n >= 1:
        drum(.95, 3.1, 1.6, 1.45, 5, 13, st, mo, .36)
        for z in (1.5, 2.6): hoop(z, 1.6 - (z - 1) * .05, copper, .14, .05)
        door(0, -1.66, .9, 0, .8, 1.35); window(1.28, -.95, 1.9, .93, .24, .5)
    if n >= 2:
        drum(3.1, 4.9, 1.4, 1.25, 4, 11, st, mo, .34); course(4.85, 1.62, .28, 14, ds, .5, .03); merlons(5.12, 1.48, 9, st, (.44, .3, .42))
        window(-.3, -1.32, 3.5, -.2, .28, .62)
        for k in range(4): a = k * math.pi / 2 + .785; spike('cd', bend([(C(a) * 1.75, S(a) * 1.75, .9, .05), (C(a) * 1.72, S(a) * 1.72, 3.0, .05), (C(a) * 1.6, S(a) * 1.6, 4.8, .05)], 4), copper, 7, smooth=60)
    if n >= 3:
        spike('ms', [(0, 0, 4.9, .3), (0, 0, 7.6, .12)], bronze, 14, smooth=60)
        for k, r in enumerate((1.0, .84, .68, .52)): tube('cl', (0, 0, 5.6 + k * .5), [(-.09, r), (0, r + .11), (.09, r), (0, r - .11), (-.09, r)], copper, seg=32, axis='Z', cap=False, smooth=60); [beam((0, 0, 5.6 + k * .5), (C(q) * r, S(q) * r, 5.6 + k * .5), .04, bronze) for q in (0, 2.09, 4.19)]
    if n >= 4:
        ball('or', (0, 0, 8.05), .52, am, 28, 1, 16); light(0, -1.2, 8.1, 130, (.55, .4, 1))
        for k in range(4): a = k * math.pi / 2 + .4; spike('pr', bend([(C(a) * .2, S(a) * .2, 7.35, .08), (C(a) * .74, S(a) * .74, 7.75, .07), (C(a) * .78, S(a) * .78, 8.35, .05), (C(a) * .42, S(a) * .42, 8.95, .01)], 4), bronze, 8, smooth=60)
        for k in range(4):
            a = k * math.pi / 2 + .785; spike('rd', [(C(a) * 1.5, S(a) * 1.5, 5.3, .06), (C(a) * 1.5, S(a) * 1.5, 6.6, .015)], bronze, 7); ball('rb', (C(a) * 1.5, S(a) * 1.5, 6.6), .14, am, 14); light(C(a) * 1.7, S(a) * 1.7, 6.6, 10, (.55, .4, 1))


def b_fort(n):
    pad(3.8, 22)
    # the storehouse stands from the first day
    square(0, 1.9, 1.35, 1.35, 5, 4, st, mo, .3); gable(0, 0, 3.3, 3.2, 1.9, 1.35, red) if n < 3 else None
    door(0, -1.36, 0, 0, .9, 1.35)
    if n < 1: crate(2.3, -1.2, .6, .3); barrel(-2.2, -1.5)
    if n >= 1:
        # full coffers: chests, coins, a scale of barrels
        for x, y, q in ((2.45, -1.6, .35), (-2.4, -1.7, -.3)):
            def chest():
                box('ch', (0, 0, .28), (1.0, .6, .5), wood, bevel=.02); tube('li', (0, .02, .55), [(-.52, .31), (.52, .31)], wood, seg=20, axis='X')
                for k in (-.4, 0, .4): box('st', (k, 0, .3), (.09, .66, .56), gold, bevel=.01); tube('sl', (k, .02, .55), [(-.05, .34), (.05, .34)], gold, seg=20, axis='X')
            moved(chest, (x, y, .05), q)
        for k in range(46):
            a, r = RND.uniform(0, 6.28), RND.uniform(0, .75) ** 1.0
            tube('cn', (1.35 + C(a) * r * 1.1, -2.35 + S(a) * r * .5, .14 + (.75 - r) * .22), [(0, .13), (.035, .13), (.036, .01)], gold, seg=12, axis='Z')
        light(1.5, -2.6, 1.0, 18, (1, .75, .3))
    if n >= 2:
        for sx in (-1, 1):
            def side():
                square(0, 2.5, .92, .86, 6, 2, st, mo, .28); box('cv', (0, 0, 2.6), (2.0, 2.0, .22), ds, bevel=.05)
                for a in (-1, 0, 1):
                    for b in (-1, 0, 1):
                        if a or b: block((a * .78, b * .78, 2.9), (.4, .4, .42), st, 0, .05)
                window(0, -.92, 1.2, 0, .28, .6)
            moved(side, (sx * 2.2, .7, 0))
    if n >= 3:
        square(1.9, 4.1, 1.35, 1.25, 6, 4, st, mo, .3); box('cv', (0, 0, 1.95), (2.9, 2.9, .18), ds, bevel=.04); gable(0, 0, 3.2, 3.1, 4.1, 1.6, red)
        for x in (-.6, .6): window(x, -1.32, 2.6, 0, .34, .78)
        light(0, -2, 3.0, 40)
    if n >= 4:
        for sx in (-1, 1): banner((sx * 2.2, -.36, 2.5), .8, 1.7, blue, 0, gold); moved(lambda: (tube('sh', (0, 0, 0), [(3.0, .8), (3.05, .82), (4.5, .04)], blue, seg=16, axis='Z'), spike('sf', [(0, 0, 4.4, .05), (0, 0, 5.0, .015)], gold, 7)), (sx * 2.2, .7, 0))
        tube('cn', (0, -1.62, 4.75), [(-.06, .01), (-.06, .5), (.0, .54), (.06, .5), (.06, .01)], gold, seg=30, axis='Y', cap=False)
        for a, b in ((.09, .56), (.56, .09)): box('cx', (0, -1.72, 4.75), (a, .05, b), bronze, bevel=.01)
        spike('mt', [(0, 0, 5.6, .05), (0, 0, 7.7, .03)], gold, 7); obj('fg', [(0, 0, 7.6), (1.25, .12, 7.35), (.95, .02, 7.1), (1.25, -.1, 6.8), (0, 0, 6.65), (0, .04, 7.6), (1.25, .16, 7.35), (.95, .06, 7.1), (1.25, -.06, 6.8), (0, .04, 6.65)], [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5), (0, 5, 6, 1), (1, 6, 7, 2), (2, 7, 8, 3), (3, 8, 9, 4)], blue)


def peal(z, s=1.):
    n = len(PARTS)
    tube('b', (0, 0, 0), [(-.18, .001), (-.2, .3), (-.3, .43), (-.6, .5), (-.95, .6), (-1.2, .78), (-1.36, .93), (-1.42, .93), (-1.38, .84), (-1.1, .62)], bronze, seg=36, axis='Z', cap=False, smooth=60)
    for q, r in ((-.42, .47), (-1.06, .68), (-1.14, .73)): tube('r', (0, 0, q), [(-.03, r), (0, r + .035), (.03, r)], gold, seg=36, axis='Z', cap=False)
    ball('cb', (0, 0, -1.46), .15, iron, 14); box('hd', (0, 0, -.1), (.3, .2, .3), iron, bevel=.03)
    for o in PARTS[n:]: o.data.transform(Matrix.Translation((0, 0, z)) @ Matrix.Scale(s, 4))


def b_bell(n):
    pad(3.6, 20)
    if n < 2:
        # a bell on a trestle in the yard
        for sx in (-1, 1):
            for sy in (-1, 1): beam((sx * 1.55, sy * .8, 0), (sx * 1.15, 0, 2.7), .11)
            beam((sx * 1.4, -.5, .9), (sx * 1.4, .5, .9), .07, wood)
        box('tb', (0, 0, 2.72), (2.9, .26, .26), dw, bevel=.03); peal(2.6, 1.)
        if n >= 1:
            course(.1, 2.5, .4, 18, st, .4, .03, 105, 330)
            for sx in (-1, 1): lantern((sx * 1.15, -.35, 2.1), iron, lamp, 1.8); light(sx * 1.15, -.6, 2.2, 30)
            tube('hp', (0, 0, 2.86), [(-.06, .3), (.02, .34), (.1, .28)], gold, seg=20, axis='Z')
        else: crate(2.4, -1.4, .55, .3)
        return
    square(0, 3.4, 1.7, 1.55, 9, 4, st, mo, .36); door(0, -1.75, 0, 0, 1.0, 1.6); box('cv', (0, 0, 3.5), (3.6, 3.6, .26), ds, bevel=.06)
    for q in range(4): moved(lambda: window(0, -1.62, 2.2, 0, .3, .7) if q else None, (0, 0, 0), q * math.pi / 2)
    for a in (-1, 1):
        for b in (-1, 1):
            for k in range(6): block((a * 1.3, b * 1.3, 3.85 + k * .42), (.56, .56, .4), st, 0, .045)
    for k in range(4):
        def arch():
            for i in range(7): t = math.pi * (i + .5) / 7; block((C(t) * .92, -1.32, 5.95 + S(t) * .46), (.42, .46, .34), ds, 0, .04)
            block((0, -1.35, 3.8), (2.0, .2, .3), ds, 0, .04)
        moved(arch, (0, 0, 0), k * math.pi / 2)
    box('hd', (0, 0, 6.75), (3.3, 3.3, .46), st, bevel=.06); box('bm', (0, 0, 6.4), (2.6, .24, .24), dw, bevel=.02); peal(6.3, 1.05); light(0, -1.2, 4.4, 60)
    if n == 2:
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                if a or b: block((a * 1.35, b * 1.35, 7.15), (.5, .5, .4), st, 0, .05)
    if n >= 3:
        z, r = 7.0, 2.0
        V = [(-r, -r, z), (r, -r, z), (r, r, z), (-r, r, z), (-.62, -.62, z + 1.25), (.62, -.62, z + 1.25), (.62, .62, z + 1.25), (-.62, .62, z + 1.25), (0, 0, z + 2.6)]
        obj('sp', V, [(3, 2, 1, 0), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 8), (5, 6, 8), (6, 7, 8), (7, 4, 8)], slate, bevel=.05)
        for k in range(4): c, s = (-1, 1, 1, -1)[k], (-1, -1, 1, 1)[k]; spike('rd', [(c * r, s * r, z, .08), (c * .62, s * .62, z + 1.25, .06), (0, 0, z + 2.6, .04)], gold if n > 3 else iron, 6)
    if n >= 4:
        spike('fin', [(0, 0, 9.5, .08), (0, 0, 10.3, .02)], gold, 8); ball('fb', (0, 0, 9.75), .17, gold, 14)
        for sx in (-1, 1): banner((sx * 1.15, -1.86, 3.4), .6, 2.0, crim, 0, gold); lantern((sx * .75, -1.6, 4.0), iron, lamp, 1.6)
        for q in range(4): moved(lambda: tube('su', (0, -1.75, 6.75), [(-.05, .01), (-.05, .2), (.04, .16), (.05, .01)], gold, seg=18, axis='Y'), (0, 0, 0), q * math.pi / 2)
        light(0, -2.4, 5.2, 90)


def b_magic(n):
    pad(3.6, 20)
    # a ring of standing stones with a sign burning in the floor
    if n < 2:
        for k in range(7):
            a = k * 2 * math.pi / 7 + .22
            block((C(a) * 2.6, S(a) * 2.6, .7), (.55, .36, 1.4 + .3 * (k % 2)), ds, a - math.pi / 2, .07, .05)
    for r in (1.1, 1.75): tube('ru', (0, 0, .12), [(0, r), (.035, r), (.035, r + .09), (0, r + .09)], jade, seg=40, axis='Z', cap=False)
    light(0, -.4, .9, 26, (.2, 1, .75))
    if n < 1:
        for k in range(3): a = k * 2.094 + .52; beam((C(a) * 1.75, S(a) * 1.75, .14), (C(a + 2.094) * 1.75, S(a + 2.094) * 1.75, .14), .045, jade)
        return
    if n == 1:
        # the altar and its books
        square(.1, .95, .62, .55, 2, 2, pale, mo, .24); box('tp', (0, 0, 1.02), (1.4, 1.4, .16), ds, bevel=.04)
        for sx in (-1, 1): box('bk', (sx * .2, -.05, 1.16), (.4, .56, .06), pale, rot=(0, -sx * .12, 0), bevel=.01)
        twin((0, 0, 2.0), .24, .5, .45, jade); light(0, -.7, 2.0, 60, (.2, 1, .75))
        return
    drum(.05, 3.0, 1.75, 1.45, 7, 15, st, mo, .38); door(0, -1.78, 0, 0, .9, 1.45); course(2.95, 1.62, .26, 14, ds, .46, .03)
    window(1.2, -1.12, 1.6, .82, .26, .6, jade); window(-1.2, -1.12, 1.6, -.82, .26, .6, jade); light(0, -2.3, 2.1, 34)
    if n == 2: merlons(3.2, 1.46, 9, st, (.42, .3, .4))
    if n >= 3:
        drum(3.2, 5.4, 1.3, 1.5, 5, 13, st, mo, .34); course(5.35, 1.72, .26, 15, ds, .46, .03)
        for a in (-.62, 0, .62): window(S(a) * 1.42, -C(a) * 1.42, 3.95, a, .28, .75, jade)
        cone(5.65, 1.62, 2.7, slate); light(0, -2.2, 4.5, 60, (.2, 1, .75))
        def bay(): drum(0, 1.3, .5, .5, 3, 7, st, mo, .22); cone(1.35, .55, 1.0, slate, 12)
        moved(bay, (1.55, .2, 3.6)); spike('cb', [(1.05, .1, 2.5, .1), (1.55, .2, 3.6, .46)], ds, 10)
    if n >= 4:
        for t, r in ((.5, 1.5), (-.4, 1.85)):
            o = tube('or', (0, 0, 0), [(-.05, r), (0, r + .06), (.05, r), (0, r - .06), (-.05, r)], gold, seg=48, axis='Z', cap=False, smooth=60)
            o.data.transform(Matrix.Translation((0, 0, 7.5)) @ Matrix.Rotation(t, 4, 'X') @ Matrix.Rotation(t * .7, 4, 'Y'))
        twin((0, 0, 9.35), .36, .85, .6, jade); light(0, -1, 9.3, 140, (.2, 1, .75))
        for a in (.6, 2.4, 4.3): twin((C(a) * 1.85, S(a) * 1.85, 7.5 + C(a) * .3), .15, .34, .28, jade)
        for sx in (-1, 1): banner((sx * 1.0, -1.72, 2.95), .55, 1.35, blue, sx * .55, gold)


def b_relic(n):
    pad(3.8, 22)
    square(0, 2.7, 1.6, 1.6, 7, 4, pale, mo, .32); 
    def nave(): square(0, 2.3, 1.15, 1.15, 6, 3, pale, mo, .3)
    moved(nave, (0, -.9, 0)); gable(0, -.7, 2.9, 3.0, 2.3, 1.35, slate); door(0, -2.08, 0, 0, .95, 1.5)
    tube('ro', (0, -2.2, 3.0), [(-.06, .01), (-.06, .3), (0, .36), (.04, .28), (.04, .01)], gold, seg=26, axis='Y', cap=False); tube('rl', (0, -2.22, 3.0), [(-.08, .01), (-.08, .22), (0, .22)], lamp, seg=20, axis='Y', cap=False)
    for sx in (-1, 1): window(sx * 1.62, .2, 1.2, sx * math.pi / 2, .3, .9); window(sx * 1.15 + sx * .02, -1.2, 1.0, sx * math.pi / 2, .26, .8); spike('pn', [(sx * 1.05, -2.0, 2.3, .16), (sx * 1.05, -2.0, 3.0, .14), (sx * 1.05, -2.0, 3.8, .01)], pale, 4)
    drum(2.7, 3.7, 1.35, 1.3, 2, 13, pale, mo, .3); tube('dm', (0, .1, 0), [(3.7, 1.42)] + [(3.72 + 1.35 * S(t * .1745), 1.4 * C(t * .1745)) for t in range(0, 9)] + [(5.1, .01)], copper, seg=28, axis='Z', smooth=50)
    for k in range(6): a = k * math.pi / 3 + .52; window(S(a) * 1.3, -C(a) * 1.3, 2.95, a, .22, .5)
    spike('fn', [(0, .1, 5.0, .08), (0, .1, 6.1, .02)], gold, 8); ball('fb', (0, .1, 5.3), .17, gold, 14)
    for sx in (-1, 1): post(sx * 2.4, -2.1, 0, 1.0, .4, ds); lantern((sx * 2.4, -2.1, 1.0), iron, lamp, 2.4); light(sx * 2.4, -2.4, 1.6, 45)
    light(0, -3.0, 1.6, 46)


BUILD = dict(arrow=b_arrow, fire=b_fire, ice=b_ice, bolt=b_bolt, fort=b_fort, bell=b_bell, magic=b_magic, relic=b_relic)


# ---------------------------------------------------------------- the court
def court():
    def paint(g, co, c, f, ao):
        x, y, z = g.sep(co)[:3]
        warp = g.m('MULTIPLY', g.m('SUBTRACT', g.noise(co, .32, 6, .62), .5), 14)
        cob, dome = cobble(g, co, 1.05)
        gr = g.mix(g.step(g.noise(co, .5, 5, .6), .36, .64), (*srgb('#3f5232'), 1), (*srgb('#6f7a48'), 1))
        gr = g.mix(g.step(g.noise(co, 1.3, 4, .6), .55, .72), gr, (*srgb('#85794b'), 1))
        gr = g.mix(g.step(g.noise(co, 9, 4, .7), .35, .65), g.mix(1, gr, (.6, .64, .55, 1), 'MULTIPLY'), gr)
        dirt = g.mix(g.noise(co, 1.1, 6, .65), (*srgb('#54483a'), 1), (*srgb('#85735b'), 1))
        # the yard is paved where people walk and grows over towards the walls
        far = g.m('ADD', g.m('MAXIMUM', g.m('ABSOLUTE', x), g.m('MULTIPLY', g.m('ABSOLUTE', g.m('SUBTRACT', y, 1)), .82)), warp)
        p = g.step(far, 19.5, 17.5)
        c = g.mix(g.step(far, 22.5, 19.5), gr, dirt)
        hole = g.step(g.noise(co, .75, 5, .6), .62, .67)
        p = g.m('MULTIPLY', p, g.m('SUBTRACT', 1, hole))
        return g.mix(p, c, cob), g.m('ADD', g.m('MULTIPLY', g.m('MULTIPLY', dome, p), 1.4), g.m('MULTIPLY', g.noise(co, 8, 5, .7), .5))
    gnd = material('court', '#888888', rough=.92, grime=.5, bump=.2, bump_scale=9, paint=paint)
    box('gd', (0, 0, -.25), (130, 130, .5), gnd)
    # the wall that keeps the night out runs past the edges of the picture
    L, B = 24.5, 28.5
    for k in range(4): wall((-L + k * L / 2, B), (-L + (k + 1) * L / 2, B), 0, 4.6, 9, 1.0, st, mo, 1.3)
    box('wk', (0, B, 4.62), (2 * L, 1.0, .1), ds)
    for sx in (-1, 1):
        wall((sx * L, B), (sx * (L + 1.5), 0), 0, 4.4, 8, 1.1, st, mo, 1.3); wall((sx * (L + 1.5), 0), (sx * (L + 1.5), -34), 0, 4.4, 8, 1.2, st, mo, 1.3)
        for y, x in ((B, L), (0, L + 1.5)):
            def tw():
                drum(0, 6.6, 2.4, 2.2, 13, 17, st, mo, .4); course(6.55, 2.55, .34, 19, ds, .6, .03); window(0, -2.34, 4.2, 0, .4, .9); banner((0, -2.6, 3.9), 1.1, 2.5, blue, 0, gold)
                for k in range(8): a = k * .785; post(C(a) * 2.0, S(a) * 2.0, 6.8, 7.9, .2)
                cone(7.9, 2.35, 3.0, slate, 20)
            moved(tw, (sx * x, y, 0), -sx * .25)
    # the gate in the back wall: the eye needs somewhere to go past the houses
    def gate():
        for sx in (-1, 1):
            def tw(): drum(0, 6.4, 1.9, 1.75, 12, 14, st, mo, .4); course(6.35, 2.0, .34, 16, ds, .55, .03); cone(6.7, 1.95, 3.4, slate, 18); window(0, -1.86, 4.3, 0, .4, .9); banner((0, -2.1, 3.9), 1.1, 2.6, crim, 0, gold)
            moved(tw, (sx * 3.6, 0, 0)); post(sx * 2.0, -1.9, 0, 1.5, .5, ds); lantern((sx * 2.0, -1.9, 1.5), iron, lamp, 2.6); light(sx * 2.0, -2.4, 2.2, 130)
        box('arch', (0, .1, 3.0), (5.0, 1.6, 6.0), st, bevel=.05); box('gd2', (0, -.75, 1.9), (3.0, .1, 3.8), dw)
        for k in range(6): box('gp', ((k - 2.5) * .5, -.85, 1.9), (.46, .1, 3.76), wood, bevel=.02)
        for z in (.8, 2.0, 3.1): box('gi', (0, -.94, z), (3.0, .06, .18), iron, bevel=.02)
        for sx in (-1, 1): block((sx * 1.72, -.82, 1.95), (.46, .5, 3.9), ds)
        block((0, -.86, 4.1), (4.1, .56, .5), ds); ball('gs', (0, -1.1, 4.7), .4, gold, 20, .5)
        for k in range(5): block(((k - 2) * 1.0, -.5, 6.3), (.6, .5, .7), ds)
    moved(gate, (0, B - .6, 0))
    # tall banners and fire bowls give the open ground colour and warm pools of light
    for x, y, m in ((-DX * .5, DY * 1.36, blue), (DX * .5, DY * 1.36, blue), (-18.6, DY * .52, crim), (18.6, DY * .52, crim), (-18.6, -DY * .56, blue), (18.6, -DY * .56, blue)):
        post(x, y, 0, 4.6, .16); ball('bk', (x, y, 4.7), .16, gold, 14); banner((x, y - .12, 4.4), 1.3, 2.9, m, 0, gold)
    for x, y in ((-DX * .5, DY * .5), (DX * .5, DY * .5), (-DX * .98, -DY * .62), (DX * .98, -DY * .62), (0, -DY * .5)):
        for k in range(3): a = k * math.tau / 3 + .5; beam((x + C(a) * .6, y + S(a) * .6, 0), (x + C(a) * .3, y + S(a) * .3, 1.1), .07, iron)
        tube('bw', (x, y, 0), [(.95, .15), (1.05, .45), (1.35, .68), (1.42, .66), (1.3, .5), (1.25, .01)], iron, seg=24, axis='Z')
        for k in range(7): a = k * .9; ball('co', (x + C(a) * .3, y + S(a) * .3, 1.36), .17, coal, 8)
        flames((x, y, 1.35), .42, 1.2, fire); light(x, y - .2, 2.6, 260)
    r = random.Random(5)
    # goods lie in heaps by the walls, not scattered about
    for hx, hy in ((-21, 20), (-21.5, 7), (21, 19), (21.6, 6), (-21.8, -9), (21.8, -10)):
        for k in range(5):
            x, y = hx + r.uniform(-1.4, 1.4), hy + (k - 2) * 1.05
            crate(x, y, r.uniform(.8, 1.1), r.uniform(0, 1.5)) if k % 2 else barrel(x, y, .5, 1.2)
    n = len(PARTS)
    from icons_util import load
    for x, y, m, k in ((-19.8, 24.6, 'tree_b', .9), (19.6, 24.4, 'tree_a', .85), (-21.5, -4, 'tree_a', .8), (21.6, -4.5, 'tree_b', .8), (-17.8, -15.5, 'tree_b', .95), (18.2, -14.8, 'tree_a', .95), (-21.5, -19.5, 'tree_a', .85), (21.8, -20, 'tree_b', .85), (-14.6, -20.5, 'bush', 1.5), (15, -20, 'bush', 1.5), (-20.5, 13.5, 'bush', 1.6), (20.8, 12.6, 'bush', 1.6), (-19, -12.4, 'rock_a', .8), (19.8, -11.8, 'rock_b', .8), (-9.4, 26.6, 'bush', 1.3), (9.8, 26.4, 'bush', 1.3)):
        load(m, (x, y, 0), r.uniform(0, 360), k)
    for _ in range(60):
        x, y = r.uniform(-34, 34), r.uniform(-30, 44)
        if abs(x) > L + 4.5 or y > B + 3.5: load(r.choice(('tree_a', 'tree_b')), (x, y, 0), r.uniform(0, 360), r.uniform(.8, 1.15))


def shoot(path, box_=None, samples=44):
    for v, p, c in LIGHTS:
        l = bpy.data.lights.new('l', 'POINT'); l.energy, l.color, l.shadow_soft_size = p * 1.5, c, .25
        o = bpy.data.objects.new('l', l); o.location = v; bpy.context.scene.collection.objects.link(o)
    studio(SPAN, (W, H), elev=ELEV, az=0, look=(0, 1.2, 3.2))
    for o in bpy.data.objects:
        if o.type != 'LIGHT' or o.data.type != 'SUN': continue
        k = o.name.split('.')[0]
        # low sun from the left, cool sky from the right: morning after the siege
        o.rotation_euler = {'key': (math.radians(56), 0, math.radians(-52)), 'warm': (math.radians(35), 0, math.radians(60)), 'rim': (math.radians(-50), 0, math.radians(20))}[k]
        o.data.energy = {'key': 4.9, 'warm': 1.15, 'rim': 1.2}[k]; o.data.color = {'key': (1, .68, .4), 'warm': (.55, .72, 1), 'rim': (1, .8, .6)}[k]
    bpy.data.worlds['w'].node_tree.nodes['Background'].inputs[1].default_value = 1.15
    s = bpy.context.scene
    if box_:
        s.render.use_border = s.render.use_crop_to_border = True
        s.render.border_min_x, s.render.border_max_x, s.render.border_min_y, s.render.border_max_y = box_
    shot(path, samples)


def cell(b):
    """The part of the picture a building owns: x0, x1, y0, y1 from the bottom left."""
    e = math.radians(ELEV); x, y, _ = AT[b]
    px, py = x / SPAN + .5, ((y - 1.2) * S(e) + (0 - 3.2) * C(e)) / (SPAN * H / W) + .5
    w, lo, hi = 6.6 / SPAN, 4.0 / (SPAN * H / W), 13.6 / (SPAN * H / W)
    q = lambda v, n: round(v * n) / n
    return q(max(0, px - w), W), q(min(1, px + w + 4.6 / SPAN), W), q(max(0, py - lo), H), q(min(1, py + hi), H)


json.dump({b: [round(v * 100, 3) for v in cell(b)] for b in AT}, open(os.path.join(ROOT, 'src', 'ui', 'keep.json'), 'w'))
court()
for b, (x, y, t) in AT.items():
    if b != A[0]: moved(lambda: BUILD[b](0), (x, y, 0), math.radians(t), BIG)
if A[0] == 'base':
    shoot(os.path.join(OUT, 'keep.png'))
    # the same court with more land above and below, for tall windows
    bpy.context.scene.render.resolution_y = W; shot(os.path.join(OUT, 'keep_tall.png'), 44)
    print('ASSET keep')
else:
    k = int(A[1]); x, y, t = AT[A[0]]
    moved(lambda: BUILD[A[0]](k), (x, y, 0), math.radians(t), BIG)
    shoot(os.path.join(OUT, f'keep_{A[0]}{k}.png'), cell(A[0]), 56)
    print('ASSET', A[0], k)
