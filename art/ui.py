"""Interface pieces cut from the same iron, bronze and stone as the game. One unit is 100 px, seen straight from above.
Usage: blender -b --factory-startup -P art/ui.py -- <piece>"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

what = sys.argv[-1]
reset()


def rim(w, h, prof, mat, cut=0.):
    """A moulding along a rectangle with clipped corners. prof: (inset, height)."""
    V, F = [], []
    for ins, z in prof:
        x, y, c = w / 2 - ins, h / 2 - ins, max(.001, cut - ins * .586)
        V += [(x - c, -y, z), (x, -y + c, z), (x, y - c, z), (x - c, y, z), (-x + c, y, z), (-x, y - c, z), (-x, -y + c, z), (-x + c, -y, z)]
    for k in range(len(prof) - 1):
        for i in range(8):
            j = (i + 1) % 8
            F.append((k * 8 + i, k * 8 + j, (k + 1) * 8 + j, (k + 1) * 8 + i))
    return obj('rim', V, F, mat, smooth=20)


def slab(w, h, z, mat, cut=0.):
    x, y, c = w / 2, h / 2, max(.001, cut)
    P = [(x - c, -y), (x, -y + c), (x, y - c), (x - c, y), (-x + c, y), (-x, y - c), (-x, -y + c), (-x + c, -y)]
    return plate('slab', P, z, .1, mat)


def rivet(x, y, z, r, mat):
    return ball('r', (x, y, z), r, mat, 14, .7)


def disc(rings, mat, seg=48):
    return tube('d', (0, 0, 0), rings, mat, seg=seg, axis='Z', cap=False, smooth=30)


def scallop(w, h, c, d=0., n=9):
    """Outline of a plaque whose corners are bitten out by a circle of radius c, moved inwards by d. Counter-clockwise."""
    R = c + d; a0 = math.acos(min(1, d / R)); arc = [(w / 2 - R * math.cos(t), h / 2 - R * math.sin(t)) for t in [math.pi / 2 - a0 + (2 * a0 - math.pi / 2) * k / n for k in range(n + 1)]]
    arc = sorted(arc, key=lambda q: q[1])
    q1 = arc; q2 = [(-x, y) for x, y in arc][::-1]
    return q1 + q2 + [(-x, -y) for x, y in arc] + [(x, -y) for x, y in arc][::-1]


def relief(w, h, c, prof, mat, fill=False, smooth=40):
    """A moulding or, with `fill`, a cushion over the same plaque. prof: (inset, height)."""
    V, F = [], []
    for d, z in prof: V += [(x, y, z) for x, y in scallop(w, h, c, d)]
    n = len(V) // len(prof)
    for k in range(len(prof) - 1): F += [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for i in range(n)]
    if fill: F.append(tuple(range((len(prof) - 1) * n, len(prof) * n)))
    return obj('relief', V, F, mat, smooth=smooth)


def cushion(d0, d1, z, rise, n=9):
    return [(d0 + (d1 - d0) * k / n, z + rise * math.sin(k / n * math.pi / 2) ** .8) for k in range(n + 1)]


def enamel(name, a, b, deep):
    """Fired glass over metal: clouded, darker where it runs thick towards the rim."""
    def paint(g, co, c, f, ao):
        c = g.mix(g.step(ao, .95, .35), c, (*srgb(deep), 1))
        return g.mix(g.m('MULTIPLY', g.step(g.noise(co, 1.6, 4, .6, .8), .42, .7), .55), c, (*srgb(b), 1)), None
    return material(name, a, a, rough=.13, grime=.25, bump=.03, bump_scale=5, edge=0, paint=paint)


def oak(name, a, b, along='X', off=0.):
    """Planed plank with long straight grain and a few knots."""
    def paint(g, co, c, f, ao):
        q = g.vm('ADD', co, (off * 3.1, off * 1.7, off)); st = (.35, 5, 5) if along == 'X' else (5, .35, 5)
        warp = g.vm('ADD', g.vm('MULTIPLY', q, st), g.vm('SCALE', g.noise(q, .8, 3, out='Color'), scale=.8))
        n1, n2 = g.noise(warp, 1.3, 5, .62), g.noise(g.vm('MULTIPLY', warp, (1, 1, 1)), 6, 4, .6)
        c = g.mix(g.step(n1, .35, .68), c, (*srgb(b), 1))
        c = g.mix(g.m('MULTIPLY', g.step(n2, .55, .72), .5), c, g.mix(1, c, (.35, .3, .27, 1), 'MULTIPLY'))
        return c, g.m('MULTIPLY', g.m('SUBTRACT', 1, n2), .6)
    return material(name, a, a, rough=.6, wear=.5, wear_col='#8a6540', wear_metal=0, grime=.9, bump=.05, edge=.03, paint=paint)


def paper(name, w, h, a='#efdcb2', b='#d8bb84', burn='#6b431e'):
    """Old parchment: fibres, stains, edges browned by hands and candles."""
    def paint(g, co, c, f, ao):
        x, y = g.sep(co)[:2]
        d = g.m('MINIMUM', g.m('SUBTRACT', w / 2, g.m('ABSOLUTE', x)), g.m('SUBTRACT', h / 2, g.m('ABSOLUTE', y)))
        d = g.m('ADD', d, g.m('MULTIPLY', g.m('SUBTRACT', g.noise(co, 2.2, 6, .7), .5), .5))
        c = g.mix(g.m('MULTIPLY', g.step(g.noise(co, .9, 6, .68), .42, .72), .6), c, (*srgb(b), 1))
        fib = g.noise(g.vm('MULTIPLY', co, (3, 26, 3)), 2, 5, .6)
        c = g.mix(g.m('MULTIPLY', g.step(fib, .5, .75), .2), c, (*srgb('#a9834c'), 1))
        c = g.mix(g.m('MULTIPLY', g.step(d, .34, .02), .62), c, (*srgb(burn), 1))
        return c, g.m('ADD', g.m('MULTIPLY', fib, .25), g.m('MULTIPLY', g.noise(co, 1.4, 4, .6), .5))
    return material(name, a, a, rough=.9, grime=.3, bump=.12, bump_scale=30, edge=0, paint=paint)


iron, bronze, gold, dark, steel = mats('iron', 'bronze', 'gold', 'dark', 'steel')
from kit import _metal
import random
from mathutils import Matrix
plain = _metal('plain', '#c08a3e', '#a87430', '#ffd58a', .42)
size = (400, 400)
if what == 'panel':
    size = (640, 640); w = 6.36
    rim(w, w, [(0, -.05), (.03, .14), (.08, .2), (.16, .22), (.22, .16), (.25, .02)], iron, .3)
    rim(w - .5, w - .5, [(0, 0), (.02, .1), (.055, .13), (.09, .1), (.11, 0)], gold, .24)
    rim(w - .74, w - .74, [(0, -.02), (.02, .05), (.05, .05), (.07, -.02)], bronze, .2)
    e = w / 2
    for k in range(4):
        n = len(PARTS)
        plate('c', [(e + .02, e - 1.22), (e + .02, e - .2), (e - .2, e + .02), (e - 1.22, e + .02), (e - 1.32, e - .14), (e - 1.18, e - .34), (e - .86, e - .36), (e - .62, e - .62), (e - .36, e - .86), (e - .34, e - 1.18), (e - .14, e - 1.32)], .24, .14, bronze, bevel=.05, seg=3)
        plate('c2', [(e - .1, e - 1.0), (e - .1, e - .26), (e - .26, e - .1), (e - 1.0, e - .1), (e - .82, e - .24), (e - .52, e - .52), (e - .24, e - .82)], .32, .08, gold, bevel=.03, seg=2)
        disc([(.3, .2), (.42, .19), (.45, .15), (.42, .12)], gold, 28); PARTS[-1].location.x = PARTS[-1].location.y = e - .33
        gem((e - .33, e - .33, .36), .14, .14, crystal('r%d' % k, '#ffb36a', '#d9541a', '#ff6a1a'), 8)
        for q in (1.1,):
            rivet(e - .17, e - q, .32, .06, gold); rivet(e - q, e - .17, .32, .06, gold)
        for o in PARTS[n:]: o.data.transform(Matrix.Rotation(k * math.pi / 2, 4, 'Z') @ Matrix.Translation(o.location)); o.location = (0, 0, 0)
elif what.startswith('btn'):
    # night-blue glass for ordinary buttons, ember glass for the one that matters
    size = (420, 160); w, h, c = 3.98, 1.38, .2
    frame, bead, body = {'btn': (steel, bronze, ('#1c3550', '#12263c', '#060d17')), 'btn_hot': (gold, gold, ('#8f2f0a', '#b8560f', '#3d0d02')), 'btn_off': (iron, iron, ('#2b2e35', '#23262c', '#0f1013'))}[what]
    relief(w + .1, h + .1, c - .04, [(0, -.05), (.03, .03), (.07, .05), (.12, .02)], iron)
    relief(w, h, c, [(.02, .0), (.03, .13), (.06, .19), (.1, .2), (.135, .15), (.15, .06), (.17, .0)], frame)
    relief(w, h, c, [(.17, -.02), (.175, .07), (.195, .095), (.215, .07), (.22, -.02)], bead)
    relief(w, h, c, cushion(.215, .52, .0, .2), enamel('en', *body), fill=True, smooth=80)
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * (w / 2 - .05), sy * (h / 2 - .05)
            ball('b', (x, y, .1), .105, bead if what != 'btn' else bronze, 20, .8)
elif what in ('row', 'row_can', 'row_own', 'row_wait'):
    size = (960, 280); w, h, c = 9.5, 2.7, .24
    frame, bead = {'row': (iron, bronze), 'row_can': (gold, gold), 'row_own': (bronze, bronze), 'row_wait': (iron, iron)}[what]
    tone = {'row_own': ('#b7ad74', '#9c9656', '#4a4a1c'), 'row_wait': ('#94897a', '#7c7060', '#3a3025')}.get(what, ('#cfb27a', '#b89559', '#5e3814'))
    slab(w - .3, h - .3, -.04, paper('pp', w - .3, h - .3, *tone))
    relief(w + .08, h + .08, c - .03, [(0, -.06), (.03, .04), (.06, .05), (.1, .0)], dark)
    relief(w, h, c, [(.02, -.02), (.03, .1), (.06, .15), (.1, .15), (.13, .1), (.15, .0)], frame)
    relief(w, h, c, [(.15, -.02), (.155, .05), (.17, .07), (.19, .05), (.195, -.02)], bead)
    for sx in (-1, 1):
        for sy in (-1, 1): ball('b', (sx * (w / 2 - .07), sy * (h / 2 - .07), .06), .12, bead, 20, .8)
elif what in ('sign', 'sign_can', 'sign_on', 'sign_off'):
    # a carved board that hangs in front of every house
    size = (520, 200); w, h, c = 4.96, 1.78, .3
    frame, bead, tone = {'sign': (bronze, bronze, ('#4d3019', '#331e10')), 'sign_can': (gold, gold, ('#6b3d18', '#48270e')), 'sign_on': (gold, gold, ('#7d2309', '#541405')), 'sign_off': (iron, iron, ('#3a3531', '#28241f'))}[what]
    for k in range(3): box('p', (0, (k - 1) * .5, .0), (w - .3, .49, .12), oak('sg%d' % k, *tone, off=k + 1), bevel=.03)
    relief(w + .08, h + .08, c - .03, [(0, -.06), (.03, .04), (.06, .06), (.12, .0)], dark)
    relief(w, h, c, [(.02, -.02), (.03, .13), (.07, .2), (.11, .2), (.15, .13), (.17, .02)], frame)
    relief(w, h, c, [(.2, .02), (.205, .1), (.22, .115), (.235, .1), (.24, .02)], bead)
    for sx in (-1, 1):
        for sy in (-1, 1): ball('b', (sx * (w / 2 - .09), sy * (h / 2 - .09), .1), .15, bead, 22, .8)
elif what in ('pip', 'pip_on'):
    size = (100, 100)
    disc([(-.05, .46), (.08, .46), (.13, .42), (.13, .36), (.06, .32), (.02, .3)], gold if what == 'pip_on' else bronze, 40)
    if what == 'pip_on': gem((0, 0, .02), .31, .26, crystal('g', '#9dff7a', '#3fc23a', '#4dff2a'), 8)
    else: disc([(.03, .32), (-.04, .22), (-.08, .01)], dark, 40)
elif what == 'medal':
    size = (300, 300)
    disc([(-.05, 1.46), (.1, 1.45), (.2, 1.38), (.21, 1.31), (.13, 1.25), (.1, 1.2)], gold, 72)
    disc([(.1, 1.22), (.17, 1.2), (.17, 1.17), (.08, 1.14), (.0, 1.12)], bronze, 72)
    for k in range(4):
        a = (k + .5) * math.tau / 4
        rivet(math.cos(a) * 1.35, math.sin(a) * 1.35, .2, .085, steel)
    for k in range(32):
        a = k * math.tau / 32; rivet(math.cos(a) * 1.4, math.sin(a) * 1.4, .15, .03, gold)
elif what == 'tag':
    size = (180, 90); w, h, c = 1.72, .82, .13
    relief(w, h, c, [(.0, -.05), (.01, .06), (.04, .1), (.07, .1), (.1, .03)], gold)
    relief(w, h, c, cushion(.09, .3, .0, .05), enamel('en', '#22303f', '#16212c', '#0a1016'), fill=True, smooth=80)
elif what in ('seal', 'lock'):
    size = (160, 160)
    if what == 'seal':
        wax = material('wax', '#1c6a28', '#114a1a', rough=.28, bump=.12, bump_scale=5, grime=.5, edge=.03)
        r = random.Random(4); P = [(math.cos(k * math.tau / 40) * q, math.sin(k * math.tau / 40) * q) for k in range(40) for q in [.68 + .05 * math.sin(k * .9) + r.uniform(-.02, .02)]]
        plate('w', P, .05, .16, wax, bevel=.06, seg=4, smooth=60); disc([(.12, .52), (.22, .49), (.22, .45), (.13, .42), (.12, .01)], wax, 40)
        plate('v', [(-.34, .02), (-.22, .14), (-.08, .0), (.22, .3), (.34, .18), (-.08, -.24)][::-1], .2, .14, material('wl', '#d6f5b8', rough=.35, grime=.2, edge=.02), bevel=.03, seg=2)
    else:
        plate('b', [(-.42, -.56), (.42, -.56), (.5, -.48), (.5, .1), (-.5, .1), (-.5, -.48)], .1, .3, bronze, bevel=.06, seg=3)
        spike('s', [(-.3, .08, .1, .085), *[(-.3 * math.cos(t * math.pi / 10), .34 + .3 * math.sin(t * math.pi / 10), .1, .085) for t in range(11)], (.3, .08, .1, .085)], steel, 12)
        rivet(0, -.16, .25, .11, dark); plate('k', [(-.045, -.4), (.045, -.4), (.045, -.16), (-.045, -.16)], .26, .02, dark)
        for sx in (-1, 1):
            for sy in (-.44, -.02): rivet(sx * .38, sy, .25, .05, gold)
elif what == 'board':
    # the back of a tall panel: old oak, tarred between the planks
    size = (900, 1400); r = random.Random(2)
    box('bk', (0, 0, -.3), (9.4, 14.4, .1), dark)
    for k in range(8):
        wd = oak('o%d' % k, *[('#3b2616', '#29190e'), ('#352112', '#24150b'), ('#422b19', '#2e1c10')][k % 3], along='Y', off=k * 2.3)
        box('p', ((k - 3.5) * 1.15, 0, r.uniform(-.02, .02)), (1.13, 14.6, .2), wd, bevel=.035)
elif what == 'hide':
    # night-blue tooled leather behind the windows
    size = (900, 900)
    def paint(g, co, c, f, ao):
        x, y = g.sep(co)[:2]
        k = lambda v: g.m('ABSOLUTE', g.m('SUBTRACT', g.m('FRACT', g.m('MULTIPLY', v, 1 / 1.5)), .5))
        q = g.m('ABSOLUTE', g.m('SUBTRACT', g.m('ADD', k(x), k(y)), .5)); line = g.step(q, .035, .012)
        c = g.mix(g.m('MULTIPLY', line, .35), c, (*srgb('#0a131b'), 1))
        return g.mix(g.m('MULTIPLY', g.step(g.noise(co, .7, 5, .6), .4, .7), .4), c, (*srgb('#0f1e2a'), 1)), g.m('ADD', g.m('MULTIPLY', line, -.5), g.m('MULTIPLY', g.voronoi(co, 14, 'DISTANCE_TO_EDGE'), .5))
    box('l', (0, 0, 0), (9.4, 9.4, .1), material('lt', '#182b3b', '#122230', rough=.62, grime=.2, bump=.1, bump_scale=30, paint=paint))
elif what == 'ribbon':
    # painted cloth behind the name of a house
    size = (900, 170); cl = material('cl', '#6e1710', '#510e0a', rough=.8, bump=.25, bump_scale=40, grime=.6)
    for sx in (-1, 1): plate('t', [(sx * 3.3, -.72), (sx * 4.42, -.72), (sx * 4.05, -.16), (sx * 4.42, .4), (sx * 3.3, .4)][::sx], -.2, .06, cl, bevel=.02)
    plate('m', [(-3.75, -.5), (3.75, -.5), (3.75, .72), (-3.75, .72)], .0, .1, cl, bevel=.03)
    for y in (-.38, .6): plate('g', [(-3.75, y - .035), (3.75, y - .035), (3.75, y + .035), (-3.75, y + .035)], .07, .04, gold, bevel=.01)
elif what.startswith('dish'):
    size = (240, 240)
    f, m = {'dish': (iron, dark), 'dish_hot': (gold, dark)}[what]
    disc([(-.05, 1.18), (.12, 1.17), (.2, 1.1), (.2, 1.03), (.08, .95), (-.02, .9), (-.05, .01)], f)
    disc([(.0, .93), (-.03, .85), (-.04, .01)], m)
    disc([(.05, .96), (.11, .94), (.11, .915), (.05, .9)], bronze if what == 'dish' else gold)
    for k in range(8):
        a = (k + .5) * math.tau / 8
        rivet(math.cos(a) * 1.065, math.sin(a) * 1.065, .2, .045, bronze if what == 'dish' else gold)
elif what == 'coin':
    size = (160, 160)
    disc([(-.1, .74), (.08, .74), (.12, .7), (.12, .6), (.05, .56), (.05, .01)], gold)
    plate('cross', [(-.1, -.4), (.1, -.4), (.1, -.1), (.4, -.1), (.4, .1), (.1, .1), (.1, .4), (-.1, .4), (-.1, .1), (-.4, .1), (-.4, -.1), (-.1, -.1)], .1, .12, gold, bevel=.03)
elif what == 'book':
    # the open book of enemies: tooled leather, brass corners, two stacks of sheets
    size = (1440, 820); r = random.Random(5)
    lea = material('lea', '#4a1c12', '#33110b', rough=.55, bump=.3, bump_scale=34, grime=.5, wear=.3, wear_col='#8a4a2c')
    edge = material('edge', '#cdb282', '#a98a58', rough=.95, bump=.5, bump_scale=60, grime=.5)
    for sx in (-1, 1):
        n = len(PARTS)
        box('c', (sx * 3.58, 0, -.3), (7.04, 8.04, .3), lea, bevel=.1)
        for k in range(7): box('e', (sx * (3.42 - k * .018), -.012 * k + .02, -.12 + k * .035), (6.76 - k * .036, 7.5 - k * .02, .03), edge, bevel=.008)
        for sy in (-1, 1):
            P = [(7.1, 4.02), (5.75, 4.02), (5.9, 3.8), (6.45, 3.66), (6.72, 3.4), (6.86, 2.85), (7.1, 2.7)]
            Q = [(sx * a, sy * b) for a, b in P]
            if sx * sy > 0: Q = Q[::-1]
            Q = Q[::-1] if sum(Q[i][0] * Q[(i + 1) % 7][1] - Q[(i + 1) % 7][0] * Q[i][1] for i in range(7)) < 0 else Q
            plate('k', Q, -.02, .16, bronze, bevel=.05, seg=3)
            rivet(sx * 6.86, sy * 3.78, .06, .1, gold); rivet(sx * 6.0, sy * 3.9, .05, .055, gold); rivet(sx * 6.98, sy * 2.95, .05, .055, gold)
    box('sp', (0, 0, -.34), (.6, 8.04, .3), lea, bevel=.08)
    page = paper('page', 6.7, 7.3, '#c9ae7a', '#b39158', '#6d4820')
    for sx in (-1, 1):
        # a sheet falls towards the spine
        V, F, N = [], [], 24
        for i in range(N + 1):
            t = i / N; x = .03 + t * 6.62; z = .16 + .16 * math.sin(min(1, t * 3.2) * math.pi / 2) - .05 * (1 - min(1, t * 9)) ** 2
            V += [(sx * (x - 3.34), -3.68, z), (sx * (x - 3.34), 3.68, z)]
        for i in range(N): F.append((2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1)[::sx])
        obj('pg', V, F, page, smooth=60).location.x = sx * 3.34
        rim(5.9, 6.76, [(0, .325), (.018, .335), (.036, .325)], material('ink', '#a8773a', '#94642c', rough=.9, bump=0), .3); PARTS[-1].location.x = sx * 3.46
elif what in ('tab', 'tab_on'):
    # a cloth marker hanging out of the book
    size = (300, 110); cl = material('cl', *(('#a8301c', '#8a2012') if what == 'tab_on' else ('#2f5a78', '#23465f')), rough=.85, bump=.25, bump_scale=40, grime=.45)
    plate('m', [(-1.42, -.6), (1.42, -.6), (1.42, .36), (1.3, .48), (-1.3, .48), (-1.42, .36)], 0, .1, cl, bevel=.03)
    for x in (-1.3, 1.3): plate('g', [(x - .025, -.6), (x + .025, -.6), (x + .025, .36), (x - .025, .36)], .06, .04, gold, bevel=.01)
    plate('g', [(-1.3, .33), (1.3, .33), (1.3, .38), (-1.3, .38)], .06, .04, gold, bevel=.01)
elif what == 'close':
    size = (160, 160)
    disc([(-.1, .76), (.1, .75), (.17, .7), (.17, .62), (.08, .57), (.06, .01)], gold)
    disc([(.02, .6), (.1, .54), (.12, .01)], enamel('ruby', '#b8301c', '#e0552a', '#5a0e06'))
    for d in (45, -45): turn(plate('x', [(-.4, -.07), (.4, -.07), (.4, .07), (-.4, .07)], .2 if d > 0 else .21, .1, gold, bevel=.03), d)
elif what == 'finger':
    size = (200, 240)
    A = [(0, -1.05), (.8, -.12), (.34, -.12), (.34, 1.02), (-.34, 1.02), (-.34, -.12), (-.8, -.12)]
    B = [(0, -.82), (.5, -.25), (.21, -.25), (.21, .89), (-.21, .89), (-.21, -.25), (-.5, -.25)]
    plate('a', A, 0, .2, gold, bevel=.06)
    plate('b', B, .12, .1, enamel('ruby', '#e2451c', '#ff8a3a', '#7a1206'), bevel=.04)
    rivet(0, .62, .2, .09, gold)
elif what == 'gate':
    size = (160, 160)
    st, blue = mats('stone', 'blue')
    P = [(-.62, .66), (.62, .66), (.62, .05), (.5, -.28), (0, -.74), (-.5, -.28), (-.62, .05)]
    plate('s', P[::-1], 0, .14, steel, bevel=.05)
    plate('s', [(x * .82, y * .82 + .01) for x, y in P][::-1], .08, .1, blue, bevel=.02)
    plate('t', [(-.3, -.3), (.3, -.3), (.3, .3), (.36, .3), (.36, .46), (.2, .46), (.2, .36), (.09, .36), (.09, .46), (-.09, .46), (-.09, .36), (-.2, .36), (-.2, .46), (-.36, .46), (-.36, .3), (-.3, .3)], .16, .08, gold, bevel=.02)
    plate('d', [(-.1, -.3), (.1, -.3), (.1, -.05), (0, .05), (-.1, -.05)], .21, .02, dark)
elif what == 'star' or what == 'star_off':
    size = (160, 160)
    p = lambda r: [(math.sin(i * math.pi / 5) * (r if i % 2 == 0 else r * .46), math.cos(i * math.pi / 5) * (r if i % 2 == 0 else r * .46)) for i in range(10)][::-1]
    V = [(x, y, 0) for x, y in p(.76)] + [(0, 0, .26)]
    obj('star', V, [(i, (i + 1) % 10, 10) for i in range(10)] + [tuple(range(10))[::-1]], gold if what == 'star' else iron, smooth=0)
elif what == 'bar':
    size = (640, 60)
    rim(6.36, .56, [(0, 0), (.02, .1), (.06, .12), (.1, .02)], bronze, .14)
    for sx in (-1, 1):
        turn(plate('e', [(-.2, -.2), (.2, -.2), (.2, .2), (-.2, .2)], .12, .1, bronze, bevel=.03), 45); PARTS[-1].location.x = sx * 2.98
        rivet(sx * 2.98, 0, .2, .07, gold)
studio(max(size) / 100, size, elev=89.9, az=0, clear=True)
for o in bpy.data.objects:
    if o.type == 'LIGHT':
        o.rotation_euler = {'key': (.6, -.5, 0), 'warm': (-.9, .7, 0), 'rim': (.2, -1.1, 0)}[o.name.split('.')[0]]
        o.data.energy *= 1.1
shot(os.path.join(OUT, 'u_' + what + '.png'), 48)
print('ASSET', what)
