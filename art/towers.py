"""Towers. Bodies stand on z = 0 with a footprint of about one metre; `h_` parts turn to aim, `f_` parts float and spin.
Usage: blender -b --factory-startup -P art/towers.py -- <name>"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

which = sys.argv[sys.argv.index('--') + 1]
reset()
C, S = math.cos, math.sin


def polar(a, r, z=0):
    return (C(math.radians(a)) * r, S(math.radians(a)) * r, z)


def horn(P, mat, seg=12, n=4, **kw):
    """A curved, evenly tapering prong through a few points."""
    return spike('hn', bend(P, n), mat, seg, smooth=60, **kw)


def root(a, r, w, h, mat, lean=.28, n=3, seed=0):
    """A cluster of crystals growing out of the ground: one tall, smaller ones at its foot, all rooted below the surface."""
    q = random.Random(seed * 7 + int(a))
    for k in range(n):
        b = a + (0 if k == 0 else (-1) ** k * q.uniform(9, 14))
        f = 1 if k == 0 else q.uniform(.4, .62)
        gem(polar(b, r + (.0 if k == 0 else q.uniform(-.02, .08)), -.12), w * (1 if k == 0 else .72), (h + .12) * f, mat, 6, (C(math.radians(b)) * lean * (1 if k == 0 else 1.5), S(math.radians(b)) * lean * (1 if k == 0 else 1.5)))


# ---------------------------------------------------------------- ground works
def spot():
    """Empty foundation: flagstones, a survey stake with a rope and a stack of cut stone waiting for the builders."""
    st, ds, mo, wood, blue = mats('stone', 'dstone', 'mortar', 'wood', 'blue')
    tube('base', (0, 0, 0), [(-.2, 1.34), (.06, 1.3)], mo, seg=26, axis='Z')
    course(-.06, 1.4, .24, 15, st, .34, .035)
    course(-.02, 1.05, .15, 11, ds, .4, .03, 8)
    course(-.02, .64, .14, 7, ds, .42, .03)
    bronze, iron = mats('bronze', 'iron')
    # bronze compass let into the middle, a survey rope with pennants round the edge
    tube('disc', (0, 0, 0), [(.0, .3), (.1, .3), (.115, .28), (.115, .245), (.1, .235), (.1, .001)], bronze, seg=36, axis='Z', cap=False, smooth=45)
    P = [(math.cos(k * math.pi / 8) * (.225 if k % 4 == 0 else .14 if k % 2 == 0 else .055), math.sin(k * math.pi / 8) * (.225 if k % 4 == 0 else .14 if k % 2 == 0 else .055)) for k in range(16)]
    plate('star', P, .105, .03, bronze, bevel=.004)
    A = (45, 135, 225, 315)
    for a in A:
        x, y, _ = polar(a, 1.22)
        spike('stk', [(x, y, -.05, .04), (x, y, .52, .034), (x, y, .6, .004)], wood, 8, smooth=50)
        tube('cap', (x, y, .47), [(-.03, .037), (-.02, .047), (.02, .046), (.03, .035)], iron, seg=12, axis='Z', smooth=50)
        p, q = Vector(polar(a, 1.22)), Vector(polar(a + 90, 1.22))
        L = [(*p.lerp(q, t / 12), .47 - .16 * math.sin(math.pi * t / 12), .013) for t in range(13)]
        L = [(l[0], l[1], l[3], l[4]) for l in L]
        spike('rope', L, wood, 6, smooth=60)
        d = (q - p).normalized()
        for t in (3, 6, 9):
            c = Vector(L[t][:3])
            K = Matrix((d, Vector((0, 0, 1)), d.cross(Vector((0, 0, 1))))).transposed().to_4x4()
            plate('pn', [(-.055, 0), (.055, 0), (0, -.15)], 0, .008, blue).data.transform(Matrix.Translation(c) @ K)
    return 1024, 3.4


def ring(n=6):
    """Raised foundation every built tower stands on."""
    st, ds, mo = mats('stone', 'dstone', 'mortar')
    tube('base', (0, 0, 0), [(-.2, 1.36), (.2, 1.28)], mo, seg=26, axis='Z')
    course(-.08, 1.42, .26, 15, st, .34, .035)
    course(.1, 1.24, .16, 13, ds, .3, .03, 9)


def tier2():
    ring()
    iron, lamp, wood = mats('iron', 'lamp', 'dwood')
    for a in (45, 135, 225, 315):
        x, y, _ = polar(a, 1.24)
        spike('p', [(x, y, .1, .045), (x, y, .72, .035)], wood, 7)
        lantern((x, y, .74), iron, lamp, 1.1)
    hoop(.18, 1.3, iron, .07, .03)
    return 1024, 3.4


def tier3():
    ring()
    st, gold, lamp, iron, pale = mats('stone', 'gold', 'lamp', 'iron', 'pale')
    for k in range(4):
        a = 45 + 90 * k
        x, y, _ = polar(a, 1.24)
        for j in range(3):
            block((x, y, .22 + j * .2), (.3 - j * .03, .3 - j * .03, .19), pale, math.radians(a))
        tube('cap', (x, y, .72), [(0, .19), (.05, .2), (.09, .1)], gold, seg=8, axis='Z')
        lantern((x, y, .82), gold, lamp, 1.35)
    hoop(.17, 1.3, gold, .1, .035)
    hoop(.02, 1.42, iron, .06, .03)
    return 1024, 3.4


# ---------------------------------------------------------------- bodies of the four elements
def archers_top(z, r, wood, iron, st, n=18, h=.5):
    """Flared wooden gallery on brackets."""
    for k in range(8):
        a = 45 * k
        o = box('br', (0, 0, 0), (.09, .1, .5), wood, bevel=.012)
        o.data.transform(Matrix.Translation(polar(a, r - .2, z - .16)) @ Matrix.Rotation(math.radians(a), 4, 'Z') @ Matrix.Rotation(math.radians(38), 4, 'Y'))
    tube('fl', (0, 0, 0), [(z, r - .06), (z + .07, r)], wood, seg=16, axis='Z', bevel=.01)
    planks(z + .05, r, n, h, wood, .06, .05, tips=True)
    hoop(z + .2, r + .035, iron, .06, .025)


def t_arrow():
    st, mo, wood, iron, blue, ds, dark, lamp = mats('stone', 'mortar', 'wood', 'iron', 'blue', 'dstone', 'dark', 'lamp')
    drum(.1, 2.0, .94, .72, 7, 11, st, mo)
    archers_top(2.0, 1.0, wood, iron, st)
    for a in (-90, 30, 150):
        slit(a, .8, 1.38, (.09, .4), lamp, ds)
    for a in (-60, 90, 210):
        x, y, _ = polar(a, 1.09)
        banner((x, y, 2.12), .34, .8, blue, math.radians(a + 90), iron)
    door(-90, .93, wood, iron, ds)
    return 1024, 4.4


def door(a, r, wood, iron, st, h=.62):
    M_ = Matrix.Rotation(math.radians(a + 90), 4, 'Z') @ Matrix.Translation((0, -r, .12))
    parts = [box('d', (0, 0, h / 2), (.4, .1, h), wood, bevel=.01), box('h1', (0, -.055, h * .3), (.36, .02, .05), iron), box('h2', (0, -.055, h * .72), (.36, .02, .05), iron)]
    for sx in (-1, 1):
        for k in range(3):
            parts.append(block((sx * .27, -.02, .1 + k * h / 3), (.15, .2, h / 3 - .02), st))
    parts.append(block((0, -.03, h + .08), (.62, .22, .16), st))
    for o in parts:
        o.data.transform(M_)


def t_fire():
    ch, mo, iron, fire, bronze, ds, em = mats('char', 'mortar', 'iron', 'fire', 'bronze', 'dstone', 'ember')
    square(.1, 1.5, .86, .68, 5, 3, ds, mo)
    # furnace mouths glow on every side
    for k in range(4):
        q = Matrix.Rotation(math.pi / 2 * k, 4, 'Z')
        for o in (box('m', (0, -.77, .62), (.42, .16, .46), fire), box('m1', (-.27, -.8, .6), (.1, .16, .56), iron, bevel=.015), box('m2', (.27, -.8, .6), (.1, .16, .56), iron, bevel=.015), box('m3', (0, -.79, .92), (.66, .18, .1), iron, bevel=.015),
                  *[box('g', (-.12 + j * .12, -.86, .6), (.03, .03, .5), iron) for j in range(3)]):
            o.data.transform(q)
    tube('pl', (0, 0, 0), [(1.48, .86), (1.6, .92), (1.68, .86)], iron, seg=4, axis='Z', bevel=.02).data.transform(Matrix.Rotation(math.pi / 4, 4, 'Z') @ Matrix.Scale(1.0, 4))
    for a in (45, 135, 225, 315):
        horn([polar(a, .74, 1.55) + (.1,), polar(a, 1.0, 1.85) + (.092,), polar(a, 1.06, 2.2) + (.072,), polar(a, .98, 2.52) + (.042,), polar(a, .84, 2.72) + (.004,)], iron)
        tube('cb', polar(a, 1.035, 2.0), [(-.035, .1), (-.02, .115), (.02, .112), (.035, .095)], bronze, seg=14, axis='Z', smooth=50)
    tube('bowl', (0, 0, 0), [(1.68, .24), (1.74, .5), (2.0, .8), (2.16, .86), (2.2, .9), (2.24, .86), (2.12, .74)], bronze, seg=40, axis='Z', cap=False, smooth=60)
    for k in range(16):
        ball('rv', polar(22.5 * k, .885, 2.12), .026, iron, 8, 1, 5)
    tube('coal', (0, 0, 0), [(2.08, .77), (2.13, .5), (2.15, .01)], em, seg=18, axis='Z', cap=False)
    # a bonfire: coals banked against the rim, logs leaning together, tongues of flame between them
    for k in range(26):
        a, r = k * 137.5, .34 + .4 * math.sqrt((k + .5) / 26)
        q = .075 + .05 * ((k * 7) % 5) / 5
        rock(polar(a, r, 2.15), (q * 1.15, q, q * .8), em if k % 4 else ch, k, 4)
    for k in range(7):
        a, l = k * 360 / 7 + 8 * S(k * 3.1), .06 * S(k * 2.3)
        spike('log', [polar(a, .6, 2.12) + (.075,), polar(a, .3, 2.44 + l) + (.082,), polar(a + 12, -.07, 2.82 + l) + (.06,), polar(a + 12, -.1, 2.85 + l) + (.004,)], ch, 8)
    for k in range(6):
        a, h = k * 60 + 26, .5 + .22 * ((k * 5) % 3) / 2
        spike('tongue', [polar(a, .3, 2.1) + (.11,), polar(a + 14, .3, 2.1 + h * .4) + (.105,), polar(a + 40, .2, 2.1 + h * .78) + (.055,), polar(a + 60, .15, 2.1 + h * 1.15) + (.003,)], fire, 10)
    spike('tongue', [(0, 0, 2.1, .2), (.03, 0, 2.5, .19), (-.03, .03, 2.86, .12), (.05, 0, 3.24, .003)], fire, 12)
    return 1024, 4.2


def t_ice():
    fr, ice, mo, iron = mats('frost', 'ice', 'mortar', 'steel')
    drum(.1, 1.15, .9, .62, 4, 9, fr, mo, .3, out=.05)
    course(1.12, .78, .2, 9, fr, .5, .02)
    tube('well', (0, 0, 0), [(1.16, .5), (1.2, .3), (1.21, .001)], ice, seg=24, axis='Z', cap=False)
    for k in range(5):
        root(k * 72 + 12, .98, .15, .66 + .14 * (k % 2), ice, seed=k)
    for k in range(4):
        a = 90 * k + 45
        horn([polar(a, .56, 1.2) + (.12,), polar(a, .8, 1.42) + (.105,), polar(a, .9, 1.78) + (.082,), polar(a, .82, 2.16) + (.05,), polar(a, .62, 2.42) + (.004,)], fr, 9)
        tube('sr', polar(a, .885, 1.72), [(-.03, .092), (-.018, .106), (.018, .102), (.03, .086)], iron, seg=14, axis='Z', smooth=50)
        for j, (rr, z, w, h) in enumerate(((.8, 1.4, .05, .24), (.72, 1.3, .04, .17))):
            gem(polar(a, rr, z), w, h, ice, 5, (C(math.radians(a)) * .8, S(math.radians(a)) * .8))
    for k in range(20):
        a = k * 18 + 5
        l = .1 + .17 * abs(S(k * 1.9))
        spike('ici', [polar(a, .775, 1.16) + (.034,), polar(a, .785, 1.08) + (.026,), polar(a, .785, 1.08 - l) + (.002,)], ice, 7)
    return 1024, 4.2


def f_ice():
    ice, = mats('ice')
    twin((0, 0, 0), .28, .95, .6, ice)
    for k in range(3):
        twin(polar(k * 120, .48, .1), .08, .32, .24, ice, 5)
    return 512, 2.


def t_bolt():
    st, mo, copper, iron, gb, wood = mats('dstone', 'mortar', 'copper', 'iron', 'gbolt', 'dwood')
    drum(.1, 1.3, .86, .56, 5, 9, st, mo)
    hoop(1.28, .58, copper, .12, .06)
    tube('flr', (0, 0, 0), [(1.3, .54), (1.335, .53), (1.34, .001)], iron, seg=28, axis='Z', cap=False)
    tube('mast', (0, 0, 0), [(1.32, .4), (1.36, .4), (1.4, .28), (1.55, .2), (2.26, .15), (2.3, .19), (2.34, .19), (2.36, .001)], iron, seg=20, axis='Z', cap=False, smooth=50)
    for k in range(7):
        z = 1.5 + k * .12
        tube('coil', (0, 0, z), [(-.035, .2), (-.02, .3 - k * .012), (.02, .3 - k * .012), (.035, .2)], copper, seg=20, axis='Z', cap=False)
    for k in range(3):
        a = k * 120 + 30
        horn([polar(a, .1, 2.24) + (.075,), polar(a, .4, 2.36) + (.068,), polar(a, .55, 2.65) + (.056,), polar(a, .52, 3.0) + (.038,), polar(a, .34, 3.3) + (.003,)], copper)
        # stay rods run from an insulator on the wall up to the mast
        spike('leg', [polar(a, .6, 1.42) + (.03,), polar(a, .2, 1.98) + (.024,)], iron, 8)
        for j in range(3):
            tube('is', polar(a, .6, 1.33 + j * .045), [(-.022, .04), (-.01, .075), (.012, .06), (.022, .035)], iron, seg=14, axis='Z', smooth=50)
        ball('iso', polar(a, .6, 1.49), .05, gb, 14, 1, 8)
        slit(a + 60, .78, .62, (.13, .3), gb, st, 2, iron)
    return 1024, 4.6


def f_bolt():
    gb, copper = mats('gbolt', 'copper')
    ball('o', (0, 0, 0), .2, gb, 24, 1, 14)
    for k, ax in enumerate('XYZ'):
        tube('r', (0, 0, 0), [(-.025, .3 + k * .035), (.025, .3 + k * .035), (.025, .325 + k * .035), (-.025, .325 + k * .035), (-.025, .3 + k * .035)], copper, seg=40, axis=ax, cap=False)
    return 512, 1.2


# ---------------------------------------------------------------- merged towers
def m_ballista():
    st, mo, wood, iron, ds, gold, blue = mats('stone', 'mortar', 'wood', 'iron', 'dstone', 'gold', 'blue')
    square(.1, 1.5, 1.0, .88, 5, 3, st, mo, .28)
    for k in range(4):
        a = 45 + 90 * k
        x, y, _ = polar(a, 1.32)
        for j in range(4):
            block((x * (1 - j * .025), y * (1 - j * .025), .22 + j * .33), (.38, .38, .31), ds, math.radians(a))
    box('deck', (0, 0, 1.55), (2.1, 2.1, .14), wood, bevel=.02)
    for k in range(4):
        q = Matrix.Rotation(math.pi / 2 * k, 4, 'Z')
        for i in (-1, 0, 1):
            block((i * .72, -.98, 1.76), (.36, .22, .3), st).data.transform(q)
        banner((0, -1.03, 1.5), .42, .85, blue, 0, iron).data.transform(q)
    tube('piv', (0, 0, 0), [(1.6, .42), (1.75, .38), (1.85, .3)], iron, seg=16, axis='Z', bevel=.015)
    hoop(1.62, .43, gold, .07, .02)
    return 1024, 4.6


def h_ballista():
    """Pivot at the origin, shoots towards -Y."""
    wood, iron, steel, gold, dw = mats('wood', 'iron', 'steel', 'gold', 'dwood')
    box('st', (0, .1, .2), (.22, 1.9, .2), wood, bevel=.03)
    box('gr', (0, -.1, .32), (.1, 1.7, .05), iron, bevel=.01)
    box('pd', (0, 0, .05), (.4, .4, .2), dw, bevel=.03)
    for sx in (-1, 1):
        horn([(sx * .04, -.72, .24, .1), (sx * .5, -.84, .26, .085), (sx * .88, -.66, .28, .06), (sx * 1.12, -.36, .3, .03)], wood, 10, flat=.7)
        for t in (.3, .6):
            tube('bb', (sx * (.1 + t), -.8 + .05 * t, .25), [(-.03, .1), (.03, .1)], iron, seg=9, axis='X', cap=False)
        limb_of(1); spike('str', [(sx * 1.1, -.36, .3, .012), (0, .42, .34, .012)], steel, 5); limb_of()
        tube('wh', (sx * .24, .7, .2), [(-.04, .24), (.04, .24)], dw, seg=14, axis='X', bevel=.015)
        tube('wh2', (sx * .28, .7, .2), [(-.02, .1), (.03, .08)], gold, seg=10, axis='X')
    limb_of(2)
    spike('bolt', [(0, .4, .37, .035), (0, -1.0, .37, .035)], dw, 7)
    spike('tip', [(0, -1.0, .37, .09), (0, -1.36, .37, .003)], steel, 4)
    for sx in (-1, 1):
        plate('fl', [(0, .4), (sx * .13, .46), (sx * .13, .22), (0, .1)], .37, .015, steel)
    limb_of()
    return 1024, 3.


def m_dragon():
    ch, mo, iron, fire, gold, ds = mats('char', 'mortar', 'iron', 'fire', 'gold', 'dstone')
    drum(.1, 1.45, 1.04, .8, 5, 11, ch, mo, .3, out=.04)
    for k in range(6):
        a = 60 * k + 30
        horn([polar(a, 1.08, -.05) + (.12,), polar(a, 1.08, .5) + (.105,), polar(a, 1.04, 1.1) + (.088,), polar(a, 1.12, 1.6) + (.062,), polar(a, 1.34, 2.0) + (.003,)], iron)
        for z, w in ((.55, .118), (1.2, .1)):
            tube('hb', polar(a, 1.075 if z < 1 else 1.045, z), [(-.03, w), (-.018, w + .014), (.018, w + .012), (.03, w - .004)], gold, seg=14, axis='Z', smooth=50)
        slit(a + 30, .93, .8, (.2, .36), fire, ds, 2, iron)
    tube('col', (0, 0, 0), [(1.42, .86), (1.55, .96), (1.66, .9), (1.7, .6)], iron, seg=18, axis='Z', bevel=.015)
    hoop(1.52, .95, gold, .07, .03)
    return 1024, 4.6


def h_dragon():
    def scale(g, co, c, f, ao):
        d = g.voronoi(g.vm('MULTIPLY', co, (1, 1, .72)), 13)
        e = g.voronoi(g.vm('MULTIPLY', co, (1, 1, .72)), 13, 'DISTANCE_TO_EDGE')
        k = g.step(e, .0, .1)
        lit = g.m('MULTIPLY', g.step(d, .75, .1), .3)
        c = g.mix(lit, c, (.62, .2, .1, 1))
        return g.mix(g.m('MULTIPLY', g.m('SUBTRACT', 1, k), .75), c, (.025, .007, .005, 1)), g.m('MULTIPLY', k, .45)
    sk = material('scale', '#8a2b1f', '#5a1a18', metal=.25, rough=.42, wear=.5, wear_col='#e0a070', wear_metal=.4, grime=1, edge=.012, paint=scale)
    belly = material('belly', '#c98a4a', '#94572e', rough=.55, wear=.5, wear_col='#f0c890', wear_metal=0, grime=.9, bump=.2)
    fire, gold, bone, dark = mats('fire', 'gold', 'bone', 'dark')
    # neck rises out of the collar and curls towards -Y
    N = bend([(0, .0, -.12, .47), (0, .1, .18, .42), (0, .25, .5, .36), (0, .24, .8, .31), (0, .06, 1.03, .28), (0, -.14, 1.1, .25)], 4)
    spike('nk', N, sk, 26, smooth=80)
    # plates along the throat
    for k in range(1, len(N) - 5):
        p, q = Vector(N[k][:3]), Vector(N[k + 1][:3])
        d = (q - p).normalized()
        f = Vector((0, -1, 0)); f = (f - d * f.dot(d)).normalized()
        o = loft('bp', [(-.045, 0, 0, N[k][3] * .62, .02, .02, 2.2), (.0, 0, .02, N[k][3] * .66, .035, .03, 2.4), (.05, 0, .0, N[k][3] * .55, .018, .02, 2.2)], belly, seg=16, smooth=60)
        for v in o.data.vertices:
            v.co.z -= (v.co.x / N[k][3]) ** 2 * N[k][3] * .5
        R = Matrix((Vector((1, 0, 0)), d, f)).transposed().to_4x4()
        o.data.transform(Matrix.Translation(p + f * N[k][3] * .97) @ R)
    for k in range(3, len(N) - 2, 3):
        p, q = Vector(N[k][:3]), Vector(N[k + 1][:3])
        d = (q - p).normalized(); f = Vector((0, 1, 0)); f = (f - d * f.dot(d)).normalized()
        h = .3 - .012 * k
        horn([(*(p + f * N[k][3] * .85), .085), (*(p + f * (N[k][3] + h * .5) - d * .02), .05), (*(p + f * (N[k][3] + h) - d * .1), .003)], bone, 9, 3)
    loft('hd', [(.17, 0, 1.12, .1, .1, .1, 2.1), (.08, 0, 1.13, .23, .2, .17, 2.2), (-.1, 0, 1.15, .315, .23, .17, 2.4), (-.24, 0, 1.15, .325, .22, .13, 2.5), (-.4, 0, 1.12, .28, .19, .1, 2.6), (-.58, 0, 1.08, .215, .15, .08, 2.6), (-.78, 0, 1.055, .18, .13, .065, 2.6), (-.95, 0, 1.055, .17, .135, .06, 2.5), (-1.05, 0, 1.055, .13, .1, .05, 2.3), (-1.09, 0, 1.05, .05, .04, .03, 2)], sk, seg=30, smooth=75)
    limb_of(1, -.02, 1.0)
    loft('jw', [(.0, 0, 1.0, .18, .08, .1, 2.2), (-.14, 0, .93, .235, .07, .1, 2.4), (-.4, 0, .84, .205, .055, .085, 2.6), (-.7, 0, .75, .15, .05, .065, 2.6), (-.92, 0, .69, .125, .055, .055, 2.5), (-1.0, 0, .68, .07, .04, .035, 2.2)], sk, seg=26, smooth=75)
    limb_of()
    loft('thr', [(-.08, 0, 1.0, .17, .07, .06, 2.2), (-.4, 0, .97, .17, .08, .07, 2.3), (-.56, 0, .95, .07, .05, .04, 2)], fire, seg=16, smooth=70)
    limb_of(1, -.02, 1.0)
    spike('tng', bend([(0, -.4, .9, .06), (0, -.62, .83, .055), (0, -.8, .79, .035), (0, -.92, .81, .005)], 3), mats('crimson')[0], 10, .45, smooth=70)
    limb_of()
    for sx in (-1, 1):
        ball('ey', (sx * .272, -.33, 1.225), .056, fire, 14, 1, 8)
        horn([(sx * .285, -.08, 1.27, .055), (sx * .3, -.28, 1.34, .06), (sx * .235, -.48, 1.29, .045), (sx * .14, -.64, 1.2, .012)], sk, 10, 3)
        horn([(sx * .17, .02, 1.24, .1), (sx * .3, .24, 1.41, .082), (sx * .38, .52, 1.47, .056), (sx * .36, .76, 1.56, .03), (sx * .3, .92, 1.7, .003)], bone, 12)
        horn([(sx * .26, .02, 1.08, .06), (sx * .42, .16, 1.07, .045), (sx * .5, .34, 1.13, .003)], bone, 9)
        horn([(sx * .2, -.02, .95, .045), (sx * .3, .1, .9, .032), (sx * .33, .24, .92, .003)], bone, 8)
        ball('ns', (sx * .08, -1.0, 1.15), .035, fire, 7, 1, 5)
        for k in range(5):
            spike('tt', [(sx * (.2 - k * .015), -.42 - k * .13, 1.02, .035), (sx * (.19 - k * .015), -.44 - k * .13, .88 + .012 * k, .002)], bone, 5)
            if k < 4:
                limb_of(1, -.02, 1.0)
                spike('tb', [(sx * (.17 - k * .015), -.48 - k * .12, .82 - k * .03, .03), (sx * (.18 - k * .015), -.48 - k * .12, .94 - k * .03, .002)], bone, 5)
                limb_of()
    tube('ch', (0, .03, .05), [(-.05, .43), (-.045, .495), (0, .51), (.045, .49), (.05, .42)], gold, seg=36, axis='Z', cap=False, smooth=50)
    for k in range(10):
        ball('cs', (C(k * .628) * .5, .03 + S(k * .628) * .5, .05), .035, fire, 9, 1, 6)
    return 1024, 3.2


def m_winter():
    fr, ice, mo, steel = mats('frost', 'ice', 'mortar', 'steel')
    drum(.1, .8, 1.12, .96, 3, 11, fr, mo, .4, out=.05)
    course(.78, .98, .18, 11, fr, .7, .02)
    for k in range(6):
        a = 60 * k
        x, y, _ = polar(a, 1.0)
        for j in range(4):
            block((x * (1 - .015 * j), y * (1 - .015 * j), .98 + j * .27), (.27 - j * .012, .27 - j * .012, .265), fr, math.radians(a))
        q = 1 - .015 * 3
        block((x * q, y * q, 2.0), (.32, .32, .09), fr, math.radians(a), .02)
        tube('cp', (x * q, y * q, 2.05), [(-.02, .12), (.0, .14), (.03, .11)], steel, seg=16, axis='Z', smooth=50)
        gem((x * q, y * q, 2.04), .105, .42, ice, 6)
        for t in range(5):
            b = a - 6 + 3 * t
            spike('ic', [polar(b, 1.1, 1.97) + (.026,), polar(b, 1.1, 1.9 - .13 * abs(S(t * 2 + k))) + (.002,)], ice, 6)
        root(a + 30, 1.14, .16, .72 + .16 * (k % 2), ice, .25, 3, k)
        horn([polar(a, .92, 1.98) + (.05,), polar(a, .74, 2.12) + (.036,), polar(a, .66, 2.32) + (.003,)], steel, 9)
    tube('pool', (0, 0, 0), [(.93, .74), (.97, .72), (.975, .001)], ice, seg=36, axis='Z', cap=False)
    tube('pr', (0, 0, 0), [(.9, .76), (1.0, .77), (1.02, .73), (.98, .7)], steel, seg=36, axis='Z', cap=False, smooth=50)
    return 1024, 4.6


def f_winter():
    """The heart: a great crystal with smaller ones frozen onto it."""
    ice, steel = mats('ice', 'steel')
    twin((0, 0, 0), .4, 1.0, .8, ice, 8)
    for k in range(6):
        a = k * 60 + 15
        gem(polar(a, .28, -.12), .1, .5, ice, 6, (C(math.radians(a)) * .4, S(math.radians(a)) * .4))
        gem(polar(a + 30, .32, -.22), .07, .34, ice, 5, (C(math.radians(a + 30)) * .55, S(math.radians(a + 30)) * .55))
    return 512, 2.4


def m_thunder():
    st, mo, bronze, iron, gb, gold = mats('dstone', 'mortar', 'bronze', 'iron', 'gbolt', 'gold')
    drum(.1, 1.7, 1.02, .8, 6, 11, st, mo, .3)
    for k in range(4):
        a = 45 + 90 * k
        for j in range(3):
            block(polar(a, 1.12 - j * .08, .25 + j * .4), (.4, .34 - j * .05, .38), st, math.radians(a - 90))
        horn([polar(a, .8, 1.66) + (.15,), polar(a, 1.1, 1.88) + (.135,), polar(a, 1.24, 2.25) + (.108,), polar(a, 1.14, 2.7) + (.068,), polar(a, .86, 3.05) + (.003,)], bronze, 14)
        tube('hb', polar(a, 1.235, 2.2), [(-.05, .115), (-.03, .135), (.03, .133), (.05, .11)], gold, seg=18, axis='Z', smooth=50)
        # a lightning rune cast in bronze and set into the wall
        K = Matrix.Translation(polar(a + 45, .93, 1.02)) @ Matrix.Rotation(math.radians(a + 135), 4, 'Z') @ Matrix.Rotation(math.radians(86), 4, 'X')
        plate('rp', [(-.2, -.3), (0, -.4), (.2, -.3), (.2, .3), (0, .4), (-.2, .3)], .0, .16, bronze, bevel=.02).data.transform(K)
        plate('ri', [(-.155, -.27), (0, -.35), (.155, -.27), (.155, .27), (0, .35), (-.155, .27)], .062, .06, st, bevel=.005).data.transform(K)
        plate('rn', [(.05, .28), (-.1, -.03), (-.005, -.03), (-.05, -.28), (.1, .05), (.005, .05)], .1, .04, gb).data.transform(K)
    course(1.68, .98, .22, 11, st, .5, .03)
    tube('dish', (0, 0, 0), [(1.88, .8), (1.94, .84), (1.96, .7), (1.92, .1)], bronze, seg=40, axis='Z', smooth=50)
    tube('dr', (0, 0, 0), [(1.93, .56), (1.985, .55), (1.99, .5), (1.95, .47)], gold, seg=36, axis='Z', cap=False, smooth=50)
    tube('dg', (0, 0, 0), [(1.95, .5), (1.97, .01)], gb, seg=32, axis='Z', cap=False)
    return 1024, 5.


def f_thunder():
    """A war hammer no one is holding."""
    steel, gold, wood, gb = mats('steel', 'gold', 'dwood', 'gbolt')
    box('h', (0, 0, .1), (.98, .46, .46), steel, bevel=.09)
    for sx in (-1, 1):
        box('hb', (sx * .3, 0, .1), (.09, .52, .52), gold, bevel=.03)
        box('hf', (sx * .5, 0, .1), (.06, .34, .34), gb, bevel=.02)
    spike('gr', [(0, 0, .3, .07), (0, 0, 1.15, .06)], wood, 9)
    for k in range(4):
        tube('w', (0, 0, .5 + k * .15), [(-.02, .075), (.02, .075)], gold, seg=9, axis='Z', cap=False)
    ball('pm', (0, 0, 1.2), .1, gold, 10, 1, 6)
    box('rn', (0, -.235, .1), (.1, .03, .3), gb); box('rn2', (0, .235, .1), (.1, .03, .3), gb)
    return 512, 2.4


def m_pitch():
    st, mo, wood, iron, red, fire, ds, dark = mats('stone', 'mortar', 'wood', 'iron', 'crimson', 'fire', 'dstone', 'dark')
    drum(.1, 1.95, 1.04, .84, 7, 12, st, mo, .28)
    archers_top(1.95, 1.16, wood, iron, st, 20, .46)
    for k in range(4):
        a = 45 + 90 * k
        x, y, _ = polar(a, 1.36)
        horn([polar(a, 1.02, 1.8) + (.045,), polar(a, 1.24, 1.84) + (.042,), polar(a, 1.36, 1.95) + (.038,), (x, y, 2.07, .035)], iron, 9)
        tube('cup', (x, y, 2.06), [(0, .06), (.05, .17), (.17, .22), (.16, .18)], iron, seg=22, axis='Z', cap=False, smooth=50)
        tube('cl', (x, y, 2.06), [(.13, .185), (.18, .01)], fire, seg=18, axis='Z', cap=False)
        x, y, _ = polar(a - 45, 1.25)
        banner((x, y, 2.05), .42, .95, red, math.radians(a + 45), iron)
        slit(a, .92, 1.25, (.1, .4), fire, ds)
    door(-90, 1.02, wood, iron, ds)
    return 1024, 4.6


def m_shard():
    fr, mo, ice, steel, blue, wood = mats('frost', 'mortar', 'ice', 'steel', 'blue', 'dwood')
    drum(.1, 1.95, .98, .8, 7, 11, fr, mo, .28)
    course(1.93, 1.1, .16, 12, fr, .5, .02)
    for k in range(10):
        a = 36 * k
        gem(polar(a, 1.02, 1.97), .12, .44 + .26 * (k % 2), ice, 6, (C(math.radians(a)) * .35, S(math.radians(a)) * .35))
        gem(polar(a + 15, 1.04, 1.98), .07, .26, ice, 5, (C(math.radians(a + 15)) * .6, S(math.radians(a + 15)) * .6))
    for k in range(26):
        a, l = k * 13.85, .14 + .3 * abs(S(k * 1.7))
        spike('ici', [polar(a, 1.07, 1.97) + (.042,), polar(a, 1.085, 1.88) + (.034,), polar(a, 1.085, 1.88 - l) + (.002,)], ice, 7)
    tube('fl', (0, 0, 0), [(1.95, .9), (2.03, .88), (2.035, .001)], ice, seg=36, axis='Z', cap=False)
    for k in range(5):
        root(72 * k + 20, 1.04, .17, .74 + .2 * (k % 2), ice, .22, 3, k)
    for k in range(3):
        slit(120 * k - 90, .9, 1.3, (.09, .38), ice, fr)
    return 1024, 4.6


def m_spark():
    st, mo, wood, copper, gb, iron, ds = mats('stone', 'mortar', 'wood', 'copper', 'gbolt', 'iron', 'dstone')
    drum(.1, 1.95, .98, .78, 7, 11, ds, mo, .28)
    archers_top(1.95, 1.08, wood, copper, st, 18, .44)
    for z in (.55, 1.0, 1.45):
        hoop(z, 1.02 - z * .09, copper, .08, .05)
    for k in range(4):
        a = 45 + 90 * k
        # conductor runs down the wall into the ground, clamped at every hoop
        horn([polar(a, 1.1, -.1) + (.045,), polar(a, 1.06, .6) + (.042,), polar(a, .97, 1.5) + (.04,), polar(a, 1.12, 1.95) + (.038,), polar(a, 1.2, 2.3) + (.035,), polar(a, 1.2, 2.62) + (.03,)], copper, 10)
        for z in (.55, 1.0, 1.45):
            block(polar(a, 1.075 - z * .075, z + .04), (.15, .1, .13), iron, math.radians(a - 90), .015)
        for j in range(3):
            tube('rg', polar(a, 1.2, 2.32 + j * .08), [(-.035, .04), (-.015, .09), (.012, .08), (.035, .04)], iron, seg=16, axis='Z', cap=False, smooth=50)
        ball('or', polar(a, 1.2, 2.72), .088, gb, 18, 1, 10)
        for j in range(4):
            b = j * math.pi / 2 + .5
            x, y, _ = polar(a, 1.2)
            horn([(x, y, 2.58, .02), (x + C(b) * .1, y + S(b) * .1, 2.64, .018), (x + C(b) * .118, y + S(b) * .118, 2.75, .014), (x + C(b) * .07, y + S(b) * .07, 2.86, .002)], copper, 7, 3)
    door(-90, .96, wood, iron, ds)
    return 1024, 4.6


def m_steam():
    ds, mo, copper, iron, bronze, fire, lamp = mats('dstone', 'mortar', 'copper', 'iron', 'bronze', 'fire', 'lamp')
    drum(.1, .85, 1.04, .94, 3, 11, ds, mo, .3)
    for k in range(4):
        a = 90 * k + 45
        slit(a, 1.0, .46, (.34, .32), fire, ds, 3, iron)
    tube('pot', (0, 0, 0), [(.84, .7), (.95, .92), (1.4, 1.0), (1.85, .9), (2.15, .6), (2.25, .42)], copper, seg=44, axis='Z', smooth=60)
    for z, r in ((1.0, .94), (1.42, .995), (1.8, .92)):
        hoop(z, r - .01, iron, .08, .04)
        for k in range(18):
            ball('rv', polar(20 * k, r + .035, z + .04), .024, bronze, 6, 1, 4)
    tube('chm', (0, 0, 0), [(2.2, .4), (2.3, .44), (2.36, .3), (2.8, .26), (2.84, .36), (2.95, .36), (2.95, .24), (2.7, .2)], bronze, seg=32, axis='Z', cap=False, smooth=45)
    for k in range(4):
        a = 90 * k
        horn([polar(a, .85, 1.68) + (.085,), polar(a, 1.04, 1.72) + (.085,), polar(a, 1.19, 1.6) + (.085,), polar(a, 1.225, 1.35) + (.085,), polar(a, 1.225, 1.12) + (.085,), polar(a, 1.3, 1.0) + (.085,)], bronze, 16)
        tube('fl', polar(a, 1.225, 1.3), [(-.03, .09), (-.022, .118), (.022, .118), (.03, .09)], iron, seg=18, axis='Z', smooth=50)
        o = tube('ff', (0, 0, 0), [(-.03, .1), (-.022, .13), (.022, .13), (.03, .1)], iron, seg=18, axis='X', smooth=50); o.data.transform(Matrix.Rotation(math.radians(a), 4, 'Z') @ Matrix.Translation((.96, 0, 1.695)))
        o = tube('noz', (0, 0, 0), [(-.02, .08), (0, .1), (.1, .165), (.125, .165), (.11, .13), (.03, .001)], iron, seg=22, axis='Z', cap=False)
        o.data.transform(Matrix.Translation(polar(a, 1.29, 1.01)) @ Matrix.Rotation(math.radians(a), 4, 'Z') @ Matrix.Rotation(math.radians(140), 4, 'Y'))
        g = tube('ga', (0, 0, 0), [(-.02, .12), (.02, .15), (.05, .145), (.055, .115), (.03, .1)], bronze, seg=24, axis='Z', cap=False, smooth=50); f = tube('gf', (0, 0, 0), [(.028, .11), (.045, .06), (.05, .001)], lamp, seg=22, axis='Z', cap=False, smooth=70)
        for o in (g, f):
            o.data.transform(Matrix.Translation(polar(a + 45, .96, 1.6)) @ Matrix.Rotation(math.radians(a + 45), 4, 'Z') @ Matrix.Rotation(math.radians(80), 4, 'Y'))
    return 1024, 4.6


def m_comet():
    pale, mo, gold, slate, iron, ds = mats('dstone', 'mortar', 'gold', 'slate', 'iron', 'stone')
    star = glow('star', '#ff7ac8', '#200a18', 6)
    drum(.1, 1.75, .94, .78, 6, 11, pale, mo, .28)
    course(1.72, 1.0, .18, 12, ds, .5, .02)
    hoop(1.76, 1.0, gold, .09, .03)
    # gold star medallions and round glowing windows take turns
    for k in range(6):
        a, z = 60 * k - 90, 1.12
        K = Matrix.Translation(polar(a, .86, z)) @ Matrix.Rotation(math.radians(a + 90), 4, 'Z') @ Matrix.Rotation(math.radians(87), 4, 'X')
        tube('md', (0, 0, 0), [(-.06, .2), (.05, .2), (.065, .185), (.065, .165), (.045, .16)], gold, seg=32, axis='Z', cap=False, smooth=45).data.transform(K)
        tube('mb', (0, 0, 0), [(.046, .165), (.05, .001)], ds, seg=28, axis='Z', cap=False).data.transform(K)
        if k % 2 == 0:
            P = [(C(math.pi * j / 5 + math.pi / 2) * (.14 if j % 2 == 0 else .058), S(math.pi * j / 5 + math.pi / 2) * (.14 if j % 2 == 0 else .058)) for j in range(10)]
            plate('st', P, .055, .03, gold, bevel=.005).data.transform(K)
        else:
            # a crescent
            spike('mo', [(C(t) * .1, S(t) * .105, .055, .004 + .036 * S((t - .75) / 4.78 * math.pi)) for t in [.75 + j * 4.78 / 16 for j in range(17)]], gold, 8, .45, smooth=60).data.transform(K)
    tube('well', (0, 0, 0), [(1.8, .62), (1.84, .6), (1.8, .3), (1.79, .001)], star, seg=32, axis='Z', cap=False)
    # an armillary cradle: two rings on bearings, clear of the platform
    for tilt, r in ((24, .8), (-32, .7)):
        limb_of(3 if r > .75 else 4, 0, 2.8)
        o = tube('arm', (0, 0, 0), [(-.035, r), (.035, r), (.045, r + .028), (.035, r + .055), (-.035, r + .055), (-.045, r + .028), (-.035, r)], gold, seg=64, axis='X', cap=False, smooth=45)
        o.data.transform(Matrix.Translation((0, 0, 2.8)) @ Matrix.Rotation(math.radians(tilt), 4, 'Y'))
        if r > .75:
            for t in range(24):
                q = Vector((.0, C(t * .2618) * (r + .06), S(t * .2618) * (r + .06)))
                ball('sd', Matrix.Translation((0, 0, 2.8)) @ Matrix.Rotation(math.radians(tilt), 4, 'Y') @ q, .02, gold, 7, 1, 4)
    limb_of()
    for a in (90, 270):
        horn([polar(a, .66, 1.84) + (.1,), polar(a, .86, 2.0) + (.075,), polar(a, .98, 2.35) + (.062,), polar(a, .95, 2.8) + (.058,)], iron, 12)
        ball('br', polar(a, .9, 2.8), .1, gold, 16, 1, 10)
        tube('bf', polar(a, .72, 1.86), [(-.03, .17), (.02, .17), (.04, .13)], gold, seg=20, axis='Z', smooth=50)
    return 1024, 5.


def f_comet():
    ch = mats('char')[0]
    hot = glow('hot', '#ff7ac8', '#2a0a18', 5)
    rock((0, 0, 0), (.36, .36, .36), hot, 3, 9)
    for k in range(16):
        z = 1 - 2 * (k + .5) / 16
        d = Vector((math.cos(k * 2.4) * math.sqrt(1 - z * z), math.sin(k * 2.4) * math.sqrt(1 - z * z), z))
        w = .15 + .035 * math.sin(k * 5)
        o = rock((0, 0, 0), (w, w * .9, .075), ch, k, 6)
        o.data.transform(Matrix.Translation(d * .325) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4())
    return 512, 1.4


def m_aurora():
    pale, mo, jade, steel, frost = mats('pale', 'mortar', 'jade', 'steel', 'frost')
    drum(.1, 1.2, .96, .7, 4, 10, pale, mo, .3)
    course(1.18, .86, .16, 10, pale, .5, .02)
    tube('well', (0, 0, 0), [(1.24, .56), (1.3, .5), (1.26, .3), (1.25, .001)], jade, seg=30, axis='Z', cap=False)
    # five petals of white stone open around the crystal; a vein of light runs up the back of each
    for k in range(5):
        a = 72 * k + 18
        P = [polar(a, 1.02, -.08) + (.15,), polar(a, 1.0, .6) + (.135,), polar(a, .98, 1.3) + (.115,), polar(a, 1.02, 2.0) + (.088,), polar(a, .98, 2.6) + (.054,), polar(a, .8, 3.05) + (.003,)]
        o = horn(P, pale, 12)
        L = []
        for p in bend(P[1:5], 3)[:-1]:
            c = Vector(p[:3]); d = Vector((C(math.radians(a)), S(math.radians(a)), 0))
            L.append((*(c + d * p[3] * .87), p[3] * .22))
        L[-1] = (*L[-1][:3], .004)
        spike('ln', L, jade, 8, smooth=60)
        for z, rr, w in ((1.0, .985, .125), (1.95, 1.02, .092)):
            tube('bn', polar(a, rr, z), [(-.03, w), (-.02, w + .016), (.02, w + .014), (.03, w - .003)], steel, seg=18, axis='Z', smooth=50)
        root(a + 36, 1.05, .14, .6 + .12 * (k % 2), jade, .25, 3, k)
    hoop(1.22, .86, steel, .08, .03)
    return 1024, 4.8


def f_aurora():
    jade, steel = mats('jade', 'steel')
    twin((0, 0, 0), .22, .85, .6, jade)
    for k in range(3):
        a = 120 * k
        twin(polar(a, .7, 0), .1, .4, .32, jade, 5)
    turn(tube('r', (0, 0, 0), [(-.02, .66), (.02, .66), (.02, .7), (-.02, .7), (-.02, .66)], steel, seg=56, axis='Z', cap=False), 8, 'Y')
    return 512, 2.2


res, size = globals()[which]()
o = join(which)
low = which[:2] in ('f_',)
studio(size, elev=32, az=28, look=(0, 0, 0 if low else size * .36 if which[0] in 'tm' and which[1] == '_' else .4))
bake(o, res)
shot(os.path.join(OUT, which + '.png'))
export(o, which, limbs=which in ('h_ballista', 'h_dragon', 'm_comet'))
