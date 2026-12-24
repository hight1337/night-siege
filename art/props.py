"""Fortress, graveyard and projectiles.
Usage: blender -b --factory-startup -P art/props.py -- <name>"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

which = sys.argv[sys.argv.index('--') + 1]
reset()


def moved(fn, at, yaw=0.):
    """Run a builder and move everything it made."""
    n = len(PARTS)
    fn()
    M_ = Matrix.Translation(at) @ Matrix.Rotation(yaw, 4, 'Z')
    for o in PARTS[n:]:
        o.data.transform(M_)


def fort():
    st, ds, mo, slate, wood, iron, lamp, blue, gold, dw, red = mats('stone', 'dstone', 'mortar', 'slate', 'wood', 'iron', 'lamp', 'blue', 'gold', 'dwood', 'red')

    def window(x, y, z, yaw=0., w=.3, h=.62):
        def f():
            box('w', (0, 0, h / 2), (w, .12, h), lamp)
            for q in (-1, 1):
                block((q * (w / 2 + .09), -.02, h / 2), (.17, .2, h + .06), ds)
            block((0, -.03, h + .1), (w + .4, .24, .2), ds); block((0, -.05, -.06), (w + .4, .3, .13), ds)
            box('wb', (0, -.07, h / 2), (.03, .03, h), iron); box('wc', (0, -.07, h / 2), (w, .03, .03), iron)
        moved(f, (x, y, z), yaw)

    def cone(z, r, h, mat):
        tube('rf', (0, 0, 0), [(z, r * .86), (z - .06, r * 1.12), (z + .05, r * 1.1), (z + h * .42, r * .58), (z + h, .05)], mat, seg=18, axis='Z', smooth=40)
        for k in range(18):
            a = k * math.pi / 9
            spike('ed', [(math.cos(a) * r * 1.12, math.sin(a) * r * 1.12, z - .02, .05), (math.cos(a) * r * .59, math.sin(a) * r * .59, z + h * .42, .035), (0, 0, z + h, .02)], mat, 4)
        spike('fn', [(0, 0, z + h - .1, .06), (0, 0, z + h + .55, .02)], gold, 7); ball('fb', (0, 0, z + h + .12), .11, gold, 9, 1, 6)

    # gatehouse: two round towers and an arch full of light
    for sx in (-1, 1):
        def gt():
            drum(-.3, 5.0, 1.42, 1.22, 12, 13, st, mo, .34)
            course(4.95, 1.5, .28, 14, ds, .5, .03)
            merlons(5.2, 1.36, 9, st, (.5, .32, .5))
            cone(5.75, 1.25, 2.1, slate)
            for k in range(7):
                a = k * 6.283 / 7
                spike('ps', [(math.cos(a) * 1.05, math.sin(a) * 1.05, 5.1, .07), (math.cos(a) * 1.05, math.sin(a) * 1.05, 5.8, .07)], dw, 6)
            window(-sx * .35, -1.28, 2.9, -sx * .27); window(sx * .75, -1.02, 1.6, sx * .66, .22, .5)
            banner((0, -1.5, 4.9), .8, 2.1, blue, 0, gold)
        moved(gt, (sx * 2.35, -4.3, 0))
    for sx in (-1, 1):
        for k in range(6):
            block((sx * 1.02, -4.9, .24 + k * .42), (.44, 1.0, .4), ds, 0, .045)
    for k in range(9):
        a = math.pi * (k + .5) / 9
        block((math.cos(a) * 1.0, -4.9, 2.5 + math.sin(a) * .78), (.46, 1.0, .4), ds, 0, .045).data.transform(Matrix.Identity(4))
    wall((-1.2, -4.75), (1.2, -4.75), 3.4, 1.2, 3, .6, st, mo, .9)
    warm = material('warm', '#140a04', rough=1, grime=0, emit='#ffa548', emit_fn=lambda g, co, f, ao: g.m('MULTIPLY', g.step(g.sep(co)[2], 3.1, -.2), g.m('MULTIPLY_ADD', g.noise(co, 1.1, 4, .5, .4), .7, .3)))
    box('glow', (0, -4.35, 1.55), (1.7, .1, 3.2), warm)
    for k in range(5):
        spike('pc', [((k - 2) * .34, -4.75, 1.9, .012), ((k - 2) * .34, -4.75, 2.1, .045), ((k - 2) * .34, -4.75, 3.3, .04)], iron, 5)
    for k in range(3):
        box('ph', (0, -4.75, 2.25 + k * .34), (1.75, .06, .07), iron)
    crest = plate('cr', [(-.36, .3), (0, .4), (.36, .3), (.33, -.12), (0, -.46), (-.33, -.12)], 0, .1, blue, bevel=.02)
    crest2 = plate('cr2', [(-.44, .37), (0, .48), (.44, .37), (.4, -.16), (0, -.56), (-.4, -.16)], -.04, .1, gold, bevel=.02)
    bl = tube('cb', (0, .0, .07), [(-.02, .16), (.05, .14)], gold, seg=12, axis='Z')
    for o in (crest, crest2, bl):
        o.data.transform(Matrix.Translation((0, -5.24, 4.05)) @ Matrix.Rotation(math.radians(90), 4, 'X'))
    for sx in (-1, 1):
        lantern((sx * 1.35, -5.55, 1.7), iron, lamp, 2.2); spike('la', [(sx * 1.35, -5.2, 2.35, .04), (sx * 1.35, -5.55, 2.32, .03)], iron, 6)
    for k in range(3):
        block((0, -5.45 - k * .3, .06 - k * .05), (2.0 + k * .3, .4, .14), ds)
    # curtain walls and corner towers
    for sx in (-1, 1):
        wall((sx * 3.5, -3.9), (sx * 5.5, .4), -.3, 3.3, 7, .8, st, mo, .75)
        wall((sx * 5.4, 1.6), (sx * 3.6, 5.2), -.3, 3.3, 6, .9, st, mo, .75)

        def ct():
            drum(-.3, 4.0, 1.25, 1.08, 9, 11, st, mo, .34)
            course(3.95, 1.34, .25, 12, ds, .5, .03); merlons(4.2, 1.2, 8, st, (.46, .3, .46))
            window(0, -1.14, 2.4, 0, .22, .5)
            tube('fl', (0, 0, 0), [(4.0, 1.0), (4.05, 1.0)], dw, seg=16, axis='Z')
        moved(ct, (sx * 5.6, 1.0, 0), sx * .5)
    # great hall behind the wall
    box('hall', (-2.6, 1.2, 1.6), (2.6, 4.2, 3.4), mo); box('hall2', (3.0, 1.6, 1.4), (2.2, 3.6, 3.0), mo)
    for x, y, w, l, z, h in ((-2.6, 1.2, 3.1, 4.7, 3.2, 1.5), (3.0, 1.6, 2.7, 4.1, 2.8, 1.35)):
        V = [(x - w / 2, y - l / 2, z), (x + w / 2, y - l / 2, z), (x, y - l / 2, z + h), (x - w / 2, y + l / 2, z), (x + w / 2, y + l / 2, z), (x, y + l / 2, z + h)]
        obj('rf', V, [(0, 1, 2), (5, 4, 3), (0, 2, 5, 3), (1, 4, 5, 2), (0, 3, 4, 1)], mo)
        for sx in (-1, 1):
            for r in range(6):
                for c in range(9):
                    t0, zz = r / 6, z + h * r / 6
                    o = box('sh', (0, 0, 0), (l / 9 - .02, w / 2 / 6 * 1.55, .06), red, bevel=.012)
                    o.data.transform(Matrix.Translation((x + sx * w / 2 * (1 - t0 - .07), y - l / 2 + l / 9 * (c + .5) + jit(.015), zz + .13)) @ Matrix.Rotation(-sx * math.atan2(h, w / 2) - sx * .06 + jit(.02), 4, 'Y').inverted() @ Matrix.Rotation(math.pi / 2, 4, 'Z'))
        window(x, y - l / 2 - .02 + .18, z - .9)

    # the bell tower
    def bt():
        square(-.3, 5.9, 1.62, 1.4, 14, 3, st, mo, .4)
        for k in range(4):
            q = k * math.pi / 2
            moved(lambda: (window(0, -1.5, 4.2, 0, .34, .8), window(0, -1.56, 2.2, 0, .26, .6)), (0, 0, 0), q)
        box('cor', (0, 0, 6.0), (3.3, 3.3, .3), ds, bevel=.06); box('cor2', (0, 0, 5.75), (3.05, 3.05, .24), st, bevel=.05)
        for a in (-1, 1):
            for b in (-1, 1):
                for k in range(5):
                    block((a * 1.22, b * 1.22, 6.36 + k * .42), (.56, .56, .4), st, 0, .045)
        for k in range(4):
            def arch():
                for i in range(7):
                    t = math.pi * (i + .5) / 7
                    block((math.cos(t) * .86, -1.26, 7.95 + math.sin(t) * .42), (.42, .46, .34), ds, 0, .04)
                block((0, -1.28, 6.3), (1.9, .2, .3), ds, 0, .04)
            moved(arch, (0, 0, 0), k * math.pi / 2)
        box('hd', (0, 0, 8.72), (3.1, 3.1, .5), st, bevel=.06)
        box('bm', (0, 0, 8.4), (2.4, .24, .24), dw, bevel=.02); box('bm2', (0, 0, 8.4), (.24, 2.4, .24), dw, bevel=.02)
        z, r = 8.95, 1.95
        V = [(-r, -r, z), (r, -r, z), (r, r, z), (-r, r, z), (-.62, -.62, z + 1.5), (.62, -.62, z + 1.5), (.62, .62, z + 1.5), (-.62, .62, z + 1.5), (0, 0, z + 3.5)]
        obj('sp', V, [(3, 2, 1, 0), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 8), (5, 6, 8), (6, 7, 8), (7, 4, 8)], slate, bevel=.05)
        for k in range(4):
            c, s = (-1, 1, 1, -1)[k], (-1, -1, 1, 1)[k]
            spike('rd', [(c * r, s * r, z, .09), (c * .62, s * .62, z + 1.5, .07), (0, 0, z + 3.5, .04)], gold, 6)
        spike('fin', [(0, 0, z + 3.4, .09), (0, 0, z + 4.4, .02)], gold, 8); ball('fb', (0, 0, z + 3.7), .17, gold, 12, 1, 8)
        for a in range(4):
            c, s = (-1, 1, 1, -1)[a], (-1, -1, 1, 1)[a]
            spike('pn', [(c * 1.45, s * 1.45, 6.2, .1), (c * 1.62, s * 1.62, 6.4, .09), (c * 1.62, s * 1.62, 7.0, .02)], ds, 6)
        banner((0, -1.72, 5.6), .95, 1.5, blue, 0, gold)
    moved(bt, (0, .6, 0), 0)
    box('yard', (0, -.5, -.25), (9, 8, .5), mo)
    return 4096, 15


def bell():
    """Hangs from the origin, mouth 1.35 below."""
    br, wood, iron, gold = mats('bronze', 'dwood', 'iron', 'gold')
    tube('b', (0, 0, 0), [(-.18, .001), (-.2, .3), (-.3, .43), (-.6, .5), (-.95, .6), (-1.2, .78), (-1.36, .93), (-1.42, .93), (-1.38, .84), (-1.1, .62), (-.6, .42), (-.3, .3)], br, seg=36, axis='Z', cap=False, smooth=60)
    for z, r in ((-.42, .47), (-1.06, .68), (-1.14, .73)):
        tube('r', (0, 0, z), [(-.03, r), (0, r + .035), (.03, r)], gold, seg=36, axis='Z', cap=False)
    for k in range(12):
        ball('st', (math.cos(k * math.pi / 6) * .58, math.sin(k * math.pi / 6) * .58, -.8), .045, gold, 7, .6, 5)
    for a in (0, 90):
        turn(tube('c', (0, 0, -.12), [(-.05, .1), (.05, .1), (.05, .16), (-.05, .16)], br, seg=14, axis='X', cap=False), a)
    spike('cl', [(0, 0, -.4, .03), (0, 0, -1.3, .04)], iron, 7); ball('cb', (0, 0, -1.42), .14, iron, 12, 1, 7)
    return 1024, 2.6


def crypt():
    """The dead come out of here. Door faces -Y; every side is finished."""
    ds, st, mo, soul, iron, bone, bronze = mats('dstone', 'stone', 'mortar', 'soul', 'iron', 'bone', 'bronze')
    dark = mats('dark')[0]
    C, S = math.cos, math.sin
    for sx in (-1, 1):
        wall((sx * 1.85, -1.5), (sx * 1.85, 2.1), -.4, 2.7, 6, .6, ds, mo, .6, False)
        for y in (-1.75, 2.15):
            for k in range(7):
                block((sx * 1.7, y, -.2 + k * .42), (.66 - .04 * (k % 2), .6, .4), st, 0, .05)
        # buttress lamps
        lantern((sx * 1.28, -2.12, 1.55), iron, soul, 1.5)
        spike('lh', bend([(sx * 1.5, -2.02, 2.2, .03), (sx * 1.4, -2.12, 2.24, .026), (sx * 1.28, -2.12, 2.16, .024), (sx * 1.28, -2.12, 1.95, .02)], 3), iron, 8, smooth=60)
    wall((-1.7, 2.15), (1.7, 2.15), -.4, 2.7, 6, .5, ds, mo, .6, False)
    # inside: a dark passage with the glow standing deep in it
    box('fl', (0, .2, -.1), (3.2, 3.6, .3), mo); box('bk', (0, 1.5, 1.2), (3.2, .1, 2.8), dark)
    for sx in (-1, 1):
        box('sd', (sx * 1.35, -.4, 1.2), (.3, 2.4, 2.8), dark)
    mist = material('mist', '#0a2005', rough=1, grime=0, emit='#8dff5a', emit_fn=lambda g, co, f, ao: g.m('MULTIPLY', g.step(g.sep(co)[2], 2.5, -.1), g.m('MULTIPLY_ADD', g.noise(co, 1.3, 4, .5, .4), .8, .15)))
    box('gl', (0, -.75, 1.1), (2.5, .05, 2.9), mist)
    # arch of cut stones with a keystone
    n = 9
    for k in range(n):
        t = math.pi * (k + .5) / n
        o = block((0, 0, 0), (.44, .62, .36), st if k != n // 2 else ds, 0, .04)
        o.data.transform(Matrix.Translation((C(t) * 1.13, -1.82, 1.72 + S(t) * .92)) @ Matrix.Rotation(-t, 4, 'Y'))
    for sx in (-1, 1):
        for k in range(5):
            block((sx * 1.13, -1.82, .02 + k * .37), (.42, .6, .35), st, 0, .04)
    # gable wall, stepped back from the arch
    obj('gb', [(-2.15, -1.7, 2.6), (2.15, -1.7, 2.6), (0, -1.7, 3.95), (-2.15, -1.4, 2.6), (2.15, -1.4, 2.6), (0, -1.4, 3.95)], [(0, 1, 2), (5, 4, 3), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)], ds)
    obj('gb2', [(-2.0, 2.3, 2.6), (2.0, 2.3, 2.6), (0, 2.3, 3.95), (-2.0, 2.0, 2.6), (2.0, 2.0, 2.6), (0, 2.0, 3.95)], [(2, 1, 0), (3, 4, 5), (1, 4, 3, 0), (2, 5, 4, 1), (0, 3, 5, 2)], ds)
    box('lt', (0, 2.12, 2.52), (3.5, .56, .42), ds, bevel=.04)
    # stone slates on both slopes, ridge stones on top
    for sx in (-1, 1):
        q = lambda y, u: Vector((sx * (2.5 - 2.5 * u), y, 2.62 + 1.44 * u))
        o = obj('rf', [q(-2.05, 0), q(2.55, 0), q(2.55, 1), q(-2.05, 1), q(-2.05, 0) - Vector((0, 0, .16)), q(2.55, 0) - Vector((0, 0, .16)), q(2.55, 1) - Vector((0, 0, .16)), q(-2.05, 1) - Vector((0, 0, .16))], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], mo)
        for r in range(6):
            for c in range(7):
                o = block((0, 0, 0), (.66, .6, .09), st if (r * 3 + c * 5) % 4 else ds, 0, .025, .02)
                o.data.transform(Matrix.Translation(q(-1.78 + c * .675 + (r % 2) * .0, (r + .42) / 6)) @ Matrix.Rotation(sx * (.52 + .05), 4, 'Y') @ Matrix.Translation((0, 0, .06)) @ Matrix.Rotation(math.pi / 2, 4, 'Z'))
    for c in range(9):
        block((0, -1.95 + c * .55, 4.12), (.34, .52, .24), ds, 0, .05)
    # the skull over the door, on a bronze wreath
    tube('wr', (0, -1.74, 3.2), [(-.06, .3), (-.05, .4), (.0, .42), (.03, .38)], bronze, seg=30, smooth=50)
    skull(3.2, -1.86, 1.35, bone, dark, soul)
    # cross bones under it
    for sx in (-1, 1):
        A, B = Vector((sx * .34, -1.84, 2.86)), Vector((-sx * .34, -1.84, 3.52))
        for t0, t1 in ((0, .26), (.74, 1)):
            spike('xb', [(*A.lerp(B, t0), .055), (*A.lerp(B, (t0 + t1) / 2), .032), (*A.lerp(B, t1), .03 if t0 == 0 else .055)], bone, 9, smooth=60)
    # obelisks by the path
    for sx in (-1, 1):
        block((sx * 1.95, -2.75, .1), (.72, .72, .34), st, 0, .05)
        o = tube('ob', (sx * 1.95, -2.75, 0), [(.24, .34), (1.5, .2), (1.78, .002)], ds, seg=4, axis='Z', bevel=.03)
        o.data.transform(Matrix.Translation((sx * 1.95, -2.75, 0)) @ Matrix.Rotation(math.pi / 4, 4, 'Z') @ Matrix.Translation((-sx * 1.95, 2.75, 0)))
        tube('oc', (sx * 1.95, -2.75, .3), [(-.03, .3), (0, .36), (.05, .33)], bronze, seg=4, axis='Z').data.transform(Matrix.Translation((sx * 1.95, -2.75, 0)) @ Matrix.Rotation(math.pi / 4, 4, 'Z') @ Matrix.Translation((-sx * 1.95, 2.75, 0)))
    for k in range(4):
        block((0, -2.2 - k * .42, .02 - k * .06), (2.3 + k * .3, .5, .2), st, 0, .04)
    return 1024, 8


def gate():
    """Ruined graveyard gate. Faces -Y."""
    st, ds, iron, soul, bone = mats('stone', 'dstone', 'iron', 'soul', 'bone')
    for sx in (-1, 1):
        for k in range(8):
            block((sx * 2.1, 0, .1 + k * .42), (.8 - .03 * (k > 0), .8 - .03 * (k > 0), .4), st if k % 3 else ds, jit(.06), .05)
        block((sx * 2.1, 0, 3.5), (1.1, 1.1, .24), ds, 0, .05); lantern((sx * 2.1, 0, 3.62), iron, soul, 2.6)
        # leaves torn open
        def leaf():
            for i in range(7):
                spike('ba', [(i * .24, 0, .2, .03), (i * .24, 0, 2.4 + .06 * i, .03), (i * .24, 0, 2.75 + .06 * i, .003)], iron, 5)
            for z in (.45, 1.3, 2.2):
                box('hb', (.72, 0, z), (1.6, .05, .07), iron)
            for i in range(3):
                tube('cr', (.36 + i * .4, 0, 1.75), [(-.025, .16), (.025, .16), (.025, .2), (-.025, .2)], iron, seg=12, axis='Y', cap=False)
        moved(leaf, (-1.65 if sx < 0 else 1.65, 0, 0), math.radians(108 if sx < 0 else 62))
        for i in range(5):
            x = sx * (2.7 + i * .42)
            spike('fe', [(x, 0, 0, .035), (x + jit(.05), jit(.05), 1.9, .03), (x + jit(.06), jit(.06), 2.2, .003)], iron, 5)
        box('fr', (sx * 3.6, 0, 1.5), (2.1, .05, .07), iron, rot=(0, sx * .04, 0)); box('fr2', (sx * 3.6, 0, .5), (2.1, .05, .07), iron)
    for dz, w in ((0, .045), (-.32, .035)):
        spike('ar', [((k - 8) * .235, 0, 4.12 + dz - ((k - 8) / 8) ** 2 * .5, w) for k in range(17)], iron, 9, smooth=60)
    for k in range(1, 8):
        x = (k - 4) * .45
        z = 4.12 - (x / 1.88) ** 2 * .5
        spike('av', [(x, 0, z - .32, .022), (x, 0, z, .022)], iron, 6)
        if k != 4:
            horn_ = [(x, 0, z, .04), (x, 0, z + .16, .045), (x, 0, z + .34, .003)]
            spike('ap', bend(horn_, 3), iron, 8, smooth=60)
    skull(4.14, -.06, 1.05, bone, mats('dark')[0], soul)
    return 1024, 8


def tree(seed):
    bark = material('bark', '#4b4038', '#2a2422', rough=.95, bump=.6, bump_scale=9, grime=1, wear=.4, wear_col='#8b8378', wear_metal=0,
                    paint=lambda g, co, c, f, ao: (c, g.step(g.noise(g.vm('MULTIPLY', co, (9, 9, 1.4)), 1.8, 4, .6, .7), .4, .6)))
    r = random.Random(seed)

    def grow(p, d, rad, L, deep):
        """A limb tapers all the way to a twig; each fork starts inside its parent, turned away from it."""
        n = (6, 5, 4, 3)[deep]
        pts, q, forks = [(*p, rad)], Vector(p), []
        turn = r.uniform(0, 6.283)
        for i in range(1, n + 1):
            d = (d + Vector((r.uniform(-.26, .26), r.uniform(-.26, .26), r.uniform(-.02, .2)))).normalized()
            q = q + d * L / n
            w = max(rad * (1 - i / n) ** .8, .004)
            pts.append((*q, w))
            if deep < 3 and i < n and i >= (2 if deep == 0 else 1):
                turn += 2.4 + r.uniform(-.4, .4)
                forks.append((Vector(q), (d * .75 + Vector((math.cos(turn), math.sin(turn), r.uniform(.1, .5)))).normalized(), w * .78, L * r.uniform(.5, .72) * (1 - .35 * i / n)))
        spike('br', bend(pts, 2) if deep < 2 else pts, bark, (12, 7, 5, 4)[deep], smooth=70)
        for f in forks:
            grow(*f, deep + 1)
    grow((0, 0, -.2), Vector((.08, 0, 1)), .34, 4.3, 0)
    # roots leave the trunk along its surface and dive into the ground
    for k in range(6):
        a = k * 1.05 + r.uniform(-.2, .2)
        c, t, l = math.cos(a), math.sin(a), r.uniform(.8, 1.15)
        w = r.uniform(-.22, .22)
        spike('rt', bend([(c * .1, t * .1, .95, .06), (c * .2, t * .2, .5, .13), (c * .38, t * .38, .14, .13), (c * l * .72 - t * w, t * l * .72 + c * w, .0, .085), (c * l * 1.15 - t * w * 1.6, t * l * 1.15 + c * w * 1.6, -.16, .02)], 3), bark, 8, smooth=70)
    return 1024, 5.6


def tree_a(): return tree(4)
def tree_b(): return tree(11)


def mound(earth):
    loft('md', [(-.95, 0, -.02, .1, .05, .05, 2), (-.7, 0, -.02, .4, .16, .05, 2.2), (0, 0, -.02, .48, .22, .05, 2.4), (.6, 0, -.02, .4, .14, .05, 2.2), (.75, 0, -.02, .1, .05, .05, 2)], earth, seg=24, smooth=70)


def grave_a():
    st, earth, ds = mats('stone', 'earth', 'dstone')
    P = [(-.42, 0), (.42, 0)] + [(math.cos(math.radians(t)) * .42, .74 + math.sin(math.radians(t)) * .44) for t in range(0, 181, 15)]
    o = plate('g', P, 0, .2, st, inset=.02, bevel=.03); c = box('c', (0, .72, .11), (.09, .46, .04), ds, bevel=.01); c2 = box('c2', (0, .8, .11), (.3, .09, .04), ds, bevel=.01)
    for q in (o, c, c2):
        q.data.transform(Matrix.Translation((0, .6, -.05)) @ Matrix.Rotation(math.radians(84), 4, 'X') @ Matrix.Rotation(.05, 4, 'Z'))
    block((0, .6, .04), (1.05, .42, .16), ds); mound(earth)
    return 512, 2.4


def grave_b():
    st, earth, ds = mats('dstone', 'earth', 'stone')
    n = len(PARTS)
    block((0, .6, .06), (.8, .6, .24), ds); block((0, .6, .26), (.56, .42, .2), ds)
    # one carved piece: arms widen towards their ends
    Q = [(-.13, 0), (.13, 0), (.09, .72), (.42, .7), (.42, .96), (.09, .94), (.13, 1.28), (-.13, 1.28), (-.09, .94), (-.42, .96), (-.42, .7), (-.09, .72)]
    plate('cr', Q, 0, .17, st, bevel=.025).data.transform(Matrix.Translation((0, .6, .34)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
    tube('ri', (0, .6, 1.17), [(-.045, .23), (.045, .23), (.055, .265), (.045, .3), (-.045, .3), (-.055, .265), (-.045, .23)], st, seg=32, axis='Y', cap=False, smooth=50)
    ball('bs', (0, .505, 1.17), .06, ds, 14, .5, 8)
    for o in PARTS[n:]:
        turn(o, 5, 'Y')
    mound(earth)
    return 512, 2.4


def grave_c():
    st, earth, ds, dark, bone = mats('stone', 'earth', 'dstone', 'dark', 'bone')
    # open grave with its slab thrown aside and an arm reaching out
    box('pit', (0, 0, .02), (.8, 1.6, .06), dark)
    for sx in (-1, 1):
        for k in range(4):
            block((sx * .52, -.75 + k * .5, .08), (.26, .48, .24), ds)
    block((0, .95, .08), (1.2, .26, .24), ds); block((0, -.98, .08), (1.2, .26, .22), ds)
    o = block((0, 0, 0), (.95, 1.7, .16), st, 0, .04); o.data.transform(Matrix.Translation((.95, -.1, .26)) @ Matrix.Rotation(.45, 4, 'Y') @ Matrix.Rotation(.2, 4, 'Z'))
    limb('ar', [(-.1, .1, 0, .05), (-.14, .02, .4, .04), (-.05, -.1, .72, .035)], bone, bone, 7)
    for k in range(4):
        spike('fg', [(-.08 + k * .03, -.1, .74, .016), (-.12 + k * .05, -.16, .86, .013), (-.1 + k * .05, -.24, .88, .003)], bone, 4)
    return 512, 2.8


def rock_a():
    st = mats('dstone')[0]
    rock((0, 0, .3), (.9, .7, .62), st, 5, 9); rock((.75, .3, .1), (.42, .36, .3), st, 8); rock((-.6, -.45, .06), (.3, .33, .2), st, 9)
    return 512, 2.8


def rock_b():
    st = mats('dstone')[0]
    rock((0, 0, .8), (.8, .65, 1.3), st, 21, 10); rock((-.7, .2, .35), (.55, .5, .7), st, 13, 8); rock((.55, -.5, .12), (.4, .4, .3), st, 14)
    return 512, 3.4


def fence():
    iron, st = mats('iron', 'dstone')
    for k in range(3):
        block((-1.5, 0, .15 + k * .36), (.36, .36, .35), st, jit(.05))
    block((-1.5, 0, 1.24), (.5, .5, .12), st)
    for i in range(9):
        x = -1.15 + i * .3
        if i != 5:
            spike('b', [(x, 0, 0, .024), (x + jit(.03), jit(.04), 1.05, .022), (x + jit(.04), jit(.05), 1.3, .002)], iron, 5)
    box('h', (.1, 0, .3), (2.8, .04, .05), iron); box('h2', (.1, 0, .92), (2.8, .04, .05), iron, rot=(0, .02, 0))
    return 512, 3.4


def lamp():
    iron, lm, st, wood = mats('iron', 'lamp', 'dstone', 'dwood')
    block((0, 0, .08), (.5, .5, .3), st)
    spike('p', [(0, 0, .1, .078), (0, 0, 2.16, .06), (0, 0, 2.28, .004)], wood, 10, smooth=50)
    for z, q in ((.3, .1), (2.08, .078), (1.52, .083)):
        tube('bd', (0, 0, z), [(-.035, q - .012), (-.025, q), (.025, q), (.035, q - .012)], iron, seg=16, axis='Z', smooth=50)
    spike('a', bend([(0, 0, 2.08, .034), (.2, 0, 2.27, .032), (.42, 0, 2.27, .027), (.5, 0, 2.14, .018)], 4), iron, 9, smooth=60)
    spike('a2', bend([(.04, 0, 1.52, .026), (.16, 0, 1.72, .022), (.22, 0, 2.0, .02), (.36, 0, 2.27, .018)], 4), iron, 8, smooth=60)
    lantern((.5, 0, 1.55), iron, lm, 2.2)
    return 512, 2.8


def ruin():
    st, ds, mo = mats('stone', 'dstone', 'mortar')
    for k in range(6):
        n = [6, 6, 5, 4, 2, 1][k]
        for i in range(n):
            block((-1.5 + i * .56 + .28 * (k % 2), 0, .16 + k * .36), (.53, .5, .34), st if (i + k) % 3 else ds, jit(.05), .045)
    for k in range(6):
        block((jit(1.8), -.7 + jit(.35), .08), (.4, .34, .26), st, jit(1.5), .04)
    return 512, 3.8


def bush():
    tw = material('twig', '#4a3f34', '#2c2622', rough=.95, grime=.8)
    r = random.Random(3)

    def grow(p, d, w, L, deep):
        pts, q, forks = [(*p, w)], Vector(p), []
        n = 4 if deep == 0 else 3
        for i in range(1, n + 1):
            d = (d + Vector((r.uniform(-.3, .3), r.uniform(-.3, .3), r.uniform(-.12, .16)))).normalized()
            q = q + d * L / n
            pts.append((*q, max(w * (1 - i / n), .0025)))
            if deep < 2 and i < n:
                a = r.uniform(0, 6.283)
                forks.append((Vector(q), (d + Vector((math.cos(a), math.sin(a), .25)) * .8).normalized(), w * (1 - i / n) * .8, L * r.uniform(.45, .65)))
        spike('t', pts, tw, 5 if deep == 0 else 3, smooth=80)
        for f in forks:
            grow(*f, deep + 1)
    for k in range(9):
        a = k * .7 + r.uniform(-.2, .2)
        grow(Vector((math.cos(a) * .05, math.sin(a) * .05, -.06)), Vector((math.cos(a) * .75, math.sin(a) * .75, 1)).normalized(), .021, r.uniform(.6, .95), 0)
    return 512, 1.6


def tuft():
    """Blades arch outwards from one root; each is thin, curved and ends in a point."""
    gr = material('grass', '#66734c', '#454f36', rough=.95, grime=0, wear=0, paint=lambda g, co, c, f, ao: (g.mix(g.step(g.sep(co)[2], .3, .0), c, g.mix(1, c, (.42, .42, .42, 1), 'MULTIPLY')), None))
    r = random.Random(5)
    for k in range(26):
        a, l = k * 2.4 + r.uniform(-.3, .3), r.uniform(.24, .5)
        x, y, d, o = math.cos(a), math.sin(a), .012 * math.sqrt(k) * 1.6, r.uniform(.1, .3) * l / .4
        spike('b', [(x * d, y * d, -.04, .013), (x * (d + o * .12), y * (d + o * .12), l * .42, .013), (x * (d + o * .45), y * (d + o * .45), l * .8, .009), (x * (d + o), y * (d + o), l * r.uniform(.82, 1.0), .0015)], gr, 3, smooth=80)
    return 256, 1.


def skulls():
    bone, dark = mats('bone', 'dark')
    for x, y, z, s, yaw, tip in ((0, 0, .2, .92, 12, -8), (.4, .1, .17, .8, -38, 6), (-.33, .16, .17, .78, 48, -14), (.08, .3, .42, .8, -14, 10)):
        first = len(PARTS)
        skull(0, 0, s, bone, dark, dark, False)
        for o in PARTS[first:]:
            o.data.transform(Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(yaw), 4, 'Z') @ Matrix.Rotation(math.radians(tip), 4, 'X'))
    r = random.Random(2)
    for k in range(6):
        a = r.uniform(0, 3.14)
        x, y = r.uniform(-.5, .5), r.uniform(-.45, -.1) if k % 2 else r.uniform(.3, .5)
        d = Vector((math.cos(a), math.sin(a), 0))
        p = Vector((x, y, .045))
        for t in (0, 1):
            for q in (-1, 1):
                ball('kb', p + d * .38 * t + Vector((-d.y, d.x, 0)) * .022 * q, .034, bone, 9, 1, 6)
        spike('b', [(*p, .028), (*(p + d * .12), .02), (*(p + d * .26), .02), (*(p + d * .38), .028)], bone, 9, smooth=60)
    return 1024, 1.6


# ---------------------------------------------------------------- projectiles, nose towards -Y
def arrow():
    wood, steel, blue = mats('wood', 'steel', 'blue')
    spike('s', [(0, .35, 0, .022), (0, -.35, 0, .022)], wood, 5); spike('h', [(0, -.33, 0, .06), (0, -.55, 0, .002)], steel, 4)
    for a in (0, 120, 240):
        turn(plate('f', [(0, .2), (.08, .28), (.08, .4), (0, .36)], 0, .01, blue), a, 'Y')
    return 256, 1.4


def dart():
    wood, steel, iron = mats('dwood', 'steel', 'iron')
    spike('s', [(0, .8, 0, .06), (0, -.6, 0, .06)], wood, 7); spike('h', [(0, -.55, 0, .16), (0, -1.1, 0, .003)], steel, 4)
    for a in (0, 90, 180, 270):
        turn(plate('f', [(0, .3), (.2, .5), (.2, .85), (0, .75)], 0, .025, iron), a, 'Y')
    return 256, 2.4


def pot():
    clay = material('clay', '#8a5236', '#5e3524', rough=.8, bump=.2, grime=.9)
    fire, iron = mats('fire', 'iron')
    tube('p', (0, 0, 0), [(-.2, .08), (-.14, .18), (0, .22), (.12, .17), (.17, .1), (.22, .13)], clay, seg=14, axis='Z'); tube('f', (0, 0, 0), [(.2, .11), (.3, .06), (.36, .01)], fire, seg=8, axis='Z')
    tube('b', (0, 0, 0), [(-.02, .225), (.02, .225)], iron, seg=14, axis='Z', cap=False)
    return 256, .8


def meteor():
    ch = mats('char')[0]
    hot = glow('hot', '#ff7ac8', '#2a0a18', 5)
    rock((0, 0, 0), (.4, .5, .4), hot, 3, 9)
    for k in range(11):
        d = Vector((math.cos(k * 2.4) * math.sin(1 + k * .3), math.sin(k * 2.4) * math.sin(1 + k * .3), math.cos(k * .9)))
        rock(d * .36, (.19, .17, .16), ch, k, 6)
    return 256, 1.6


def brand():
    """A burning stone of the fire rain."""
    ch, fire = mats('char', 'fire')
    rock((0, 0, 0), (.42, .52, .42), fire, 3, 9)
    for k in range(11):
        d = Vector((math.cos(k * 2.4) * math.sin(1 + k * .3), math.sin(k * 2.4) * math.sin(1 + k * .3), math.cos(k * .9)))
        rock(d * .37, (.21, .18, .17), ch, k, 6)
    return 256, 1.6


def bulwark():
    """A wall that grows out of the road: rough stones, a crest, runes that glow while it holds."""
    st, ds, mo, jade, iron = mats('pale', 'stone', 'mortar', 'jade', 'iron')
    box('core', (0, 0, .1), (3.3, .42, 2.0), mo)
    for r in range(4):
        n = 5 + r % 2
        for k in range(n):
            w = 3.5 / 5 if n == 5 or 0 < k < n - 1 else 3.5 / 10
            x = (k - 2) * .7 if n == 5 else [-1.575, -1.05, -.35, .35, 1.05, 1.575][k]
            block((x, 0, -.72 + r * .46), (w - .04, .72 - .03 * (k % 2), .43), st if (r + k) % 3 else ds, 0, .055, .035)
    for k in range(4): block(((k - 1.5) * .92, 0, 1.12), (.54, .66, .46), st, 0, .06, .03)
    for sx in (-1, 1):
        o = spike('bt', bend([(sx * 1.95, 0, -.9, .32), (sx * 1.9, 0, .2, .26), (sx * 1.74, 0, 1.25, .06)], 4), ds, 7, smooth=20)
        for q in (-1, 1): spike('sp', [(sx * .7, q * .3, .1, .07), (sx * .7, q * .82, .32, .004)], iron, 6)
    for q in (-1, 1):
        for x in (-1.05, 0, 1.05):
            gem((x, q * .33, .42), .1, .34, jade, 5, (0, q * .12))
    return 512, 4.6


# ---------------------------------------------------------------- the frozen lake
def spruce(seed, h):
    """A fir whose boughs hang under snow: every bough is a drooping fan of needles."""
    bark = mats('dwood')[0]
    nee = material('needles', '#2f4f46', '#1c3434', rough=.85, bump=.8, bump_scale=26, grime=.9)
    snow = material('snow', '#d9e4ee', '#a3b7cb', rough=.9, bump=.4, bump_scale=10, grime=.25)
    r = random.Random(seed); C, S = math.cos, math.sin
    spike('tr', [(0, 0, -.3, .19), (.02, .01, h * .3, .14), (-.02, .02, h * .7, .07), (0, 0, h * .97, .015)], bark, 9, smooth=60)
    rows = 9
    for k in range(rows):
        t = k / (rows - 1); z = h * (.17 + .74 * t); L = (1.28 * (1 - t) ** .85 + .2) * h / 4; n = max(5, int(10 - 4 * t))
        for j in range(n):
            a = 2 * math.pi * (j + .5 * (k % 2)) / n + r.uniform(-.14, .14); l = L * r.uniform(.86, 1.12)
            d = Vector((C(a), S(a), 0)); sd = Vector((-S(a), C(a), 0)); drop = .34 * l
            P = [Vector((0, 0, z)) + d * l * u + Vector((0, 0, .12 * l * u - (drop + .12 * l) * u ** 1.8)) for u in (0, .3, .62, .86, 1)]
            W = [.05 * l, .24 * l, .25 * l, .15 * l, .005]
            for lift, mat, kk in ((0, nee, 1.), (.035 * h / 4, snow, .66)):
                V, F = [], []
                for i, (p, w) in enumerate(zip(P, W)):
                    w *= kk * (1 if mat is nee else (1 if (j * 7 + k * 3) % 5 else .45))
                    saw = 1.12 if i % 2 else .92
                    V += [p - sd * w * saw - Vector((0, 0, w * .42)) + Vector((0, 0, lift)), p + Vector((0, 0, .06 * l * (1 if 0 < i < 4 else .2) + lift)), p + sd * w * saw - Vector((0, 0, w * .42)) + Vector((0, 0, lift)), p - Vector((0, 0, .03 * l if mat is nee else 0)) + Vector((0, 0, lift * .3))]
                for i in range(len(P) - 1): F += [(i * 4 + m, i * 4 + (m + 1) % 4, i * 4 + 4 + (m + 1) % 4, i * 4 + 4 + m) for m in range(4)]
                F += [(3, 2, 1, 0), tuple(range(len(V) - 4, len(V)))]
                obj('bo', V, F, mat, smooth=50)
    spike('tp', [(0, 0, h * .9, .09), (0, 0, h * .97, .055), (0, 0, h * 1.08, .004)], nee, 7, smooth=60)
    return 512, h * 1.2


def spruce_a(): return spruce(3, 4.2)
def spruce_b(): return spruce(9, 3.1)


def planks(P0, P1, P2, P3, n, mat, th=.05, gap=.02):
    """Boards between two edges: P0-P1 on one side, P3-P2 on the other."""
    P0, P1, P2, P3 = map(Vector, (P0, P1, P2, P3)); nn = (P1 - P0).cross(P3 - P0).normalized()
    for k in range(n):
        a, b = k / n + gap / 2, (k + 1) / n - gap / 2; e = jit(.012)
        q = [P0.lerp(P3, a), P1.lerp(P2, a), P1.lerp(P2, b), P0.lerp(P3, b)]; u = (P1 - P0).normalized() * e
        q = [q[0] + u, q[1] + u * 2, q[2] + u * 2, q[3] + u]
        obj('pk', [v - nn * th / 2 for v in q] + [v + nn * th / 2 for v in q], [(3, 2, 1, 0), (4, 5, 6, 7)] + [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)], mat, bevel=.008)


def hut():
    """A fisherman's log hut on short piles; one window is still warm."""
    wood, dw, iron, lamp, st, red = mats('wood', 'dwood', 'iron', 'lamp', 'stone', 'red')
    snow = material('snow', '#d9e4ee', '#a3b7cb', rough=.9, bump=.4, bump_scale=5, grime=.25)
    ice = mats('ice')[0]
    X, Y, Z = 1.35, 1.15, .38
    for x in (-X, X):
        for y in (-Y, Y): spike('pl', [(x, y, -.6, .15), (x, y, Z, .14)], dw, 9)
    planks((-X - .3, -Y - .75, Z), (X + .3, -Y - .75, Z), (X + .3, -Y, Z), (-X - .3, -Y, Z), 5, wood, .07)
    for k in range(8):
        z = Z + .14 + k * .22
        for y in (-Y, Y):
            for a, b in (((-X - .24, X + .24),) if y > 0 or k > 5 else ((-X - .24, -.86), (-.02, X + .24)) if k not in (2, 3, 4) else ((-X - .24, -.86), (-.02, .34), (1.0, X + .24))):
                tube('lg', (0, y, z), [(a, .1), (a + .02, .125), (b - .02, .125), (b, .1)], wood if k % 2 else dw, seg=9, axis='X', smooth=50)
        for x in (-X, X): tube('lh', (x, 0, z + .11), [(-Y - .24, .1), (-Y - .22, .125), (Y + .22, .125), (Y + .24, .1)], dw if k % 2 else wood, seg=9, axis='Y', smooth=50)
    zt = Z + 8 * .22 + .06
    # door, ajar on darkness; window with a cross and shutters
    box('dk', (-.44, -Y + .08, Z + .72), (.86, .05, 1.4), mats('dark')[0])
    planks((-.86, -Y - .14, Z + .02), (-.86, -Y - .14, Z + 1.36), (-.02, -Y - .14, Z + 1.36), (-.02, -Y - .14, Z + .02), 4, dw, .06)
    for z in (.3, 1.1): box('hg', (-.44, -Y - .185, Z + z), (.8, .03, .07), iron, bevel=.008)
    ball('hn', (-.14, -Y - .21, Z + .7), .035, iron, 8, 1, 5)
    box('wl', (.67, -Y + .02, Z + .78), (.62, .06, .62), lamp)
    for a, b in (((.67, .06, .7), (.05, .05)), ): box('wc', (.67, -Y - .05, Z + .78), (.05, .06, .62), dw); box('wd', (.67, -Y - .05, Z + .78), (.62, .06, .05), dw)
    for z in (.45, 1.11): box('ws', (.67, -Y - .13, Z + z), (.8, .12, .07), wood, bevel=.01)
    for sx in (-1, 1): planks((.67 + sx * .36, -Y - .15, Z + .48), (.67 + sx * .36, -Y - .15, Z + 1.08), (.67 + sx * .62, -Y - .19, Z + 1.08), (.67 + sx * .62, -Y - .19, Z + .48), 2, red, .04)
    # gables and roof under a thick blanket of snow
    top = zt + 1.15
    for y in (-Y, Y):
        for k in range(5):
            w = (X + .1) * (1 - k / 5.); z = zt + .11 + k * .22
            tube('gl', (0, y, z), [(-w, .1), (-w + .02, .125), (w - .02, .125), (w, .1)], dw if k % 2 else wood, seg=8, axis='X', smooth=50)
    for sx in (-1, 1):
        planks((sx * (X + .5), -Y - .5, zt - .28), (0, -Y - .5, top + .1), (0, Y + .5, top + .1), (sx * (X + .5), Y + .5, zt - .28), 10, dw, .06)
        V, F, n, m = [], [], 9, 7
        for lay in (0, 1):
            for i in range(n):
                for j in range(m):
                    u, v = i / (n - 1), j / (m - 1)
                    x = sx * (X + .56) * (1 - u); y = -Y - .56 + (2 * Y + 1.12) * v; zz = zt - .3 + (top + .42 - zt) * u
                    edge = min(1, 5 * min(u + .06, v + .06, 1.06 - v)); t = (.05 + .15 * edge + .05 * noise.noise(Vector((x * 1.5, y * 1.5, 2)))) if lay else .03
                    V.append((x + sx * t * .5 * lay, y, zz + t - (.05 if u == 0 and lay else 0)))
        N_ = n * m
        for i in range(n - 1):
            for j in range(m - 1):
                f = (i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j); F += [tuple(N_ + q for q in f), f[::-1]]
        ed = [j for j in range(m)] + [i * m + m - 1 for i in range(1, n)] + [(n - 1) * m + j for j in range(m - 2, -1, -1)] + [i * m for i in range(n - 2, 0, -1)]
        F += [(ed[k], ed[(k + 1) % len(ed)], N_ + ed[(k + 1) % len(ed)], N_ + ed[k]) for k in range(len(ed))]
        obj('sn', V, F, snow, smooth=80)
        for k in range(11):
            y = -Y - .45 + k * (2 * Y + .9) / 10; l = .16 + .2 * abs(math.sin(k * 2.3)); spike('ic', [(sx * (X + .5), y, zt - .28, .035), (sx * (X + .5), y, zt - .28 - l, .003)], ice, 6)
    # chimney
    for k in range(6): block((.62, .45, top - .75 + k * .24), (.5, .46, .22), st, .1 * (k % 2), .04)
    ball('cs', (.62, .45, top + .62), .28, snow, 12, .5, 6)
    # steps, a barrel and an oar by the wall
    for k in range(2): box('st', (-.44, -Y - .95 - k * .3, Z - .14 - k * .16), (.9, .3, .08), wood, bevel=.01)
    B_ = (1.25, -Y - .42, Z + .04)
    tube('br', B_, [(0, .17), (.1, .2), (.27, .22), (.44, .2), (.54, .17)], wood, seg=16, axis='Z', smooth=60)
    for z in (.1, .42): tube('bh', B_, [(z - .025, .2), (z - .02, .216), (z + .02, .216), (z + .025, .2)], iron, seg=16, axis='Z', smooth=60)
    ball('bs', (B_[0], B_[1], B_[2] + .54), .16, snow, 12, .45, 6)
    spike('or', [(-1.28, -Y - .3, Z, .03), (-1.2, -Y - .17, Z + 1.3, .03)], wood, 7); plate('ob', [(-.09, 0), (.09, 0), (.07, .5), (-.07, .5)], 0, .035, wood, bevel=.01).data.transform(Matrix.Translation((-1.2, -Y - .17, Z + 1.25)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
    return 1024, 5


def boat():
    """A rowing boat the ice has taken; it lies on its side, half full of snow."""
    wood, dw, iron = mats('wood', 'dwood', 'iron')
    snow = material('snow', '#d9e4ee', '#a3b7cb', rough=.9, bump=.4, bump_scale=5, grime=.25)
    n = 9; L_ = 1.55
    def rib(t, u):
        """t along the boat -1..1, u from keel 0 to rim 1"""
        w = .56 * (1 - abs(t) ** 2.6) + .02; h = .5 + .22 * abs(t) ** 2.2
        return Vector((w * math.sin(u * math.pi / 2) ** .8, t * L_ * (1 + .06 * u), h * u ** 1.5 + .1 * abs(t) ** 3))
    for sx in (-1, 1):
        for r in range(5):
            if r == 3 and sx > 0: continue
            u0, u1 = r / 5, (r + 1.12) / 5; V, F = [], []
            for i in range(n):
                t = -1 + 2 * i / (n - 1); a, b = rib(t, u0), rib(t, min(1.04, u1)); out = Vector((.03 + .012, 0, 0)); a.x += .012 * r * 0; q = [a, a + out, b + out, b]
                V += [Vector((sx * p.x, p.y, p.z)) for p in q]
            for i in range(n - 1): F += [(i * 4 + m, i * 4 + (m + 1) % 4, i * 4 + 4 + (m + 1) % 4, i * 4 + 4 + m) for m in range(4)]
            F += [(3, 2, 1, 0), tuple(range(len(V) - 4, len(V)))]
            obj('pl', V, F, wood if r % 2 else dw, smooth=30)
        spike('gw', [(*(lambda p: Vector((sx * (p.x + .03), p.y, p.z)))(rib(-1 + 2 * i / 12, 1.03)), .036) for i in range(13)], dw, 7, smooth=60)
    for i in range(1, 8):
        t = -1 + 2 * i / 8; spike('rb', bend([(*(lambda p: Vector((s * p.x * .96, p.y, p.z + .015)))(rib(t, u)), .026) for s, u in ((-1, 1), (-1, .6), (-1, .25), (1, .25), (1, .6), (1, 1))], 2), dw, 6, smooth=60)
    for sy in (-1, 1): spike('kl', bend([(0, 0, -.02, .05), (0, sy * L_ * .7, .02, .05), (0, sy * L_ * 1.0, .22, .05), (0, sy * L_ * 1.09, .84, .045)], 3), dw, 7, smooth=60)
    for y in (-.6, .35): box('bn', (0, y, .4), (.98, .24, .05), wood, bevel=.01)
    ball('sw', (0, .0, .1), .5, snow, 16, .3, 8).data.transform(Matrix.Scale(2.1, 4, (0, 1, 0)))
    spike('oa', [(.3, -1.1, .62, .026), (-.2, 1.1, .7, .026)], wood, 7)
    tube('rg', (0, -L_ * 1.12, .66), [(-.012, .05), (0, .065), (.012, .05)], iron, seg=12, axis='X', cap=False, smooth=60)
    M_ = Matrix.Translation((0, 0, -.1)) @ Matrix.Rotation(math.radians(24), 4, 'Y') @ Matrix.Rotation(math.radians(6), 4, 'X')
    for o in PARTS: o.data.transform(M_)
    ice = mats('ice')[0]
    for k in range(9):
        a = k * .7 + .2; x, y = .7 * math.cos(a), 1.6 * math.sin(a); spike('fl', [(x, y, -.1, .16), (x * 1.08, y * 1.05, .1, .13), (x * 1.18, y * 1.1, .34 + .1 * math.sin(k * 3), .004)], ice, 5)
    return 1024, 3.4


def floe():
    """Slabs of lake ice pushed up against one another."""
    ice = mats('ice')[0]
    pale = material('paleice', '#8fbad2', '#4f86aa', rough=.22, bump=.3, bump_scale=6, grime=.7, wear=.6, wear_col='#eefaff', wear_metal=0., edge=.03)
    snow = material('snow', '#d9e4ee', '#a3b7cb', rough=.9, bump=.4, bump_scale=6, grime=.25)
    r = random.Random(5)
    for k, (x, y, z, rx, ry, rz, s, m) in enumerate(((0, 0, .3, -52, 8, 10, .85, pale), (.5, .25, .24, -38, 24, 60, .62, ice), (-.52, .15, .2, -44, -20, -35, .66, pale), (.15, -.5, .1, -18, 6, 5, .7, pale), (-.3, -.55, .06, -12, -12, 80, .46, ice), (.75, -.3, .05, -10, 18, 20, .42, pale))):
        n = 6; P = [(math.cos(i * 1.047 + .2) * s * r.uniform(.75, 1.05), math.sin(i * 1.047 + .2) * s * r.uniform(.6, .9)) for i in range(n)]
        M_ = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(rz), 4, 'Z') @ Matrix.Rotation(math.radians(rx), 4, 'X') @ Matrix.Rotation(math.radians(ry), 4, 'Y')
        plate('sl', P, 0, .15, m, bevel=.02).data.transform(M_)
        if k < 4: plate('sn', [(a * .7, b * .7) for a, b in P], .1, .07, snow, inset=.05, smooth=80).data.transform(M_)
    return 512, 1.8


def reed():
    """Dry reeds with frosted heads standing out of the ice."""
    st = material('reeds', '#a08c5c', '#6b5a3a', rough=.8, bump=.2, grime=.5); hd = mats('dwood')[0]
    r = random.Random(7)
    for k in range(15):
        a, q = r.uniform(0, 6.28), r.uniform(0, .3); x, y = math.cos(a) * q, math.sin(a) * q; h = r.uniform(.6, 1.15); lx, ly = r.uniform(-.2, .2), r.uniform(-.2, .2)
        spike('st', bend([(x, y, -.05, .012), (x + lx * .3, y + ly * .3, h * .55, .01), (x + lx, y + ly, h, .007)], 3), st, 5, smooth=60)
        if k % 3: spike('hd', [(x + lx * .93, y + ly * .93, h * .95, .012), (x + lx, y + ly, h, .03), (x + lx * 1.12, y + ly * 1.12, h * 1.16, .03), (x + lx * 1.2, y + ly * 1.2, h * 1.24, .005)], hd, 7, smooth=70)
        else:
            b = r.uniform(0, 6.28); spike('lf', bend([(x, y, .1, .016), (x + math.cos(b) * .16, y + math.sin(b) * .16, h * .6, .02), (x + math.cos(b) * .4, y + math.sin(b) * .4, h * .52, .002)], 3), st, 4, .3, smooth=70)
    return 256, 1.3


def hole():
    """Where the dead climb out: a ring of heaved ice round black water that glows from below. The way out faces -Y."""
    ice = mats('ice')[0]
    pale = material('paleice', '#8fbad2', '#4f86aa', rough=.22, bump=.3, bump_scale=4, grime=.7, wear=.6, wear_col='#eefaff', wear_metal=0., edge=.03)
    snow = material('snow', '#d9e4ee', '#a3b7cb', rough=.9, bump=.4, bump_scale=4, grime=.25)
    dw, iron, soul = mats('dwood', 'iron', 'soul')
    water = material('deep', '#03141a', rough=.1, grime=0, emit='#4dffd6', emit_fn=lambda g, co, f, ao: g.m('MULTIPLY', g.step(g.noise(co, 1.6, 4, .55, .8), .42, .72), .8))
    C, S = math.cos, math.sin; r = random.Random(3)
    tube('wt', (0, .1, .06), [(-.05, 1.9), (.0, 1.88), (.02, .01)], water, seg=30, axis='Z', cap=False)
    n = 15
    for k in range(n):
        a = math.radians(-52 + 284 * k / (n - 1)); up = S(math.radians(180) * k / (n - 1)); h = .7 + 2.1 * up ** 1.3 * r.uniform(.75, 1.1); w = .46 * r.uniform(.85, 1.15)
        p = Vector((C(a) * 2.0, .1 + S(a) * 2.0, -.25)); d = Vector((C(a) * .26 * (1 - .2 * up), S(a) * .26, 1)).normalized(); sd = Vector((-S(a), C(a), 0)); nn = d.cross(sd).normalized()
        V = []
        for t, ww, th in ((0, 1.15, .3), (.45, 1., .24), (.78, .55, .16)): V += [p + d * h * t + sd * w * ww * q1 + nn * th * q2 * .6 for q1, q2 in ((-1, 0), (-.35, 1), (.45, .9), (1, 0), (.4, -1), (-.5, -.9))]
        V.append(p + d * h + sd * jit(.1)); F = [tuple(range(5, -1, -1))] + [(i * 6 + j, i * 6 + (j + 1) % 6, i * 6 + 6 + (j + 1) % 6, i * 6 + 6 + j) for i in range(2) for j in range(6)] + [(12 + j, 12 + (j + 1) % 6, 18) for j in range(6)]
        obj('sh', V, F, pale if k % 3 else ice, smooth=14, bevel=.02)
        ball('sf', (C(a) * 2.42, .1 + S(a) * 2.42, -.02), .42 * r.uniform(.8, 1.2), snow, 11, .5, 6)
        if k % 2: spike('in', [(C(a) * 1.62, .1 + S(a) * 1.62, 0, .14), (C(a) * 1.58, .1 + S(a) * 1.58, .35, .1), (C(a) * 1.56, .1 + S(a) * 1.56, .7 + .3 * up, .004)], ice, 5)
    for k in range(7):
        x, y = r.uniform(-1, 1), r.uniform(-.9, 1.1); P = [(C(i * 1.05) * r.uniform(.14, .32), S(i * 1.05) * r.uniform(.14, .3)) for i in range(6)]
        plate('fl', P, .1, .09, pale, bevel=.015).data.transform(Matrix.Translation((x, y, 0)) @ Matrix.Rotation(jit(.12), 4, 'X'))
    # the ramp they walk out on
    for k in range(4):
        P = [(-1.05 + jit(.1), .26), (1.05 + jit(.1), .26), (1.1 + jit(.1), -.26), (-1.1 + jit(.1), -.26)]
        plate('rm', P, 0, .16, pale, bevel=.025).data.transform(Matrix.Translation((jit(.06), -1.55 - k * .5, .1 - k * .035)) @ Matrix.Rotation(jit(.05), 4, 'Y'))
    # two crooked posts with a torn net and floats: people tried to close it once
    for sx in (-1, 1):
        spike('ps', bend([(sx * 1.62, -1.75, -.3, .11), (sx * 1.68, -1.78, .8, .1), (sx * 1.6, -1.8, 1.75, .08), (sx * 1.7, -1.85, 2.05, .02)], 3), dw, 8, smooth=60)
        lantern((sx * 1.36, -1.95, 1.28), iron, soul, 1.35)
        spike('lh', bend([(sx * 1.63, -1.8, 1.72, .03), (sx * 1.46, -1.93, 1.8, .026), (sx * 1.36, -1.95, 1.66, .022)], 3), iron, 7, smooth=60)
    return 1024, 5


def rack():
    """Drying poles with a net, fish and floats."""
    dw, wood, iron = mats('dwood', 'wood', 'iron'); fish = material('fish', '#9fb4b8', '#5c7480', rough=.35, bump=.2, grime=.6); rope = material('ropes', '#9a8560', '#6a583c', rough=.9, bump=.2)
    for sx in (-1, 1):
        for sy in (-1, 1): spike('ps', [(sx * 1.05, sy * .38, -.2, .05), (sx * 1.02, -sy * .07, 1.62, .04)], dw, 7)
    spike('br', [(-1.3, 0, 1.45, .045), (0, .01, 1.42, .045), (1.3, 0, 1.46, .04)], wood, 8)
    G = [[Vector((-.92 + 1.1 * u / 6, -.02 - .05 * math.sin(v * .8 + u), 1.41 - .98 * v / 6 - .1 * math.sin(math.pi * u / 6) * v / 6)) for v in range(7)] for u in range(7)]
    for u in range(6):
        for v in range(6):
            a, b = (G[u][v], G[u + 1][v + 1]) if (u + v) % 2 else (G[u][v + 1], G[u + 1][v]); spike('nt', [(*a, .012), (*b, .012)], rope, 4)
    spike('ne', [(*G[u][6], .018) for u in range(7)], rope, 6)
    for u in range(0, 7, 2): ball('fl', G[u][6] - Vector((0, 0, .04)), .06, wood, 9, .8, 5)
    for k in range(5):
        x = .38 + k * .16; z = 1.36; l = .4 + .06 * (k % 2)
        spike('ln', [(x, 0, 1.45, .008), (x, 0, z, .008)], rope, 4); spike('fs', [(x, 0, z + .02, .012), (x, 0, z - l * .25, .058), (x, 0, z - l * .6, .05), (x, 0, z - l * .85, .016)], fish, 8, .55, smooth=70)
        plate('ft', [(0, .02), (.07, -.1), (0, -.06), (-.07, -.1)], 0, .014, fish).data.transform(Matrix.Translation((x, 0, z - l * .85)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
    return 512, 2


def shell():
    """The frozen crust the warden and Morena's dead carry: plates of ice round a body one metre high."""
    ice = crystal('crust', '#a8def4', '#5fa8d8', '#4fb4f0'); r = random.Random(4); C, S = math.cos, math.sin
    for ring, (z, rad, n, h) in enumerate(((.2, .37, 7, .34), (.5, .4, 7, .36), (.79, .34, 6, .3))):
        for k in range(n):
            a = 2 * math.pi * (k + .5 * (ring % 2)) / n + r.uniform(-.1, .1)
            if ring == 2 and abs(a - 1.5 * math.pi) < .5: continue
            w = rad * math.pi / n * r.uniform(.82, 1.06); hh = h * r.uniform(.85, 1.15)
            P = [(-w, -hh * .32), (-w * .2, -hh * .55), (w * .9, -hh * .36), (w, hh * .2), (w * .15, hh * .62), (-w * .85, hh * .34)]
            o = plate('pl', P, 0, .06, ice, inset=.035, bevel=.008)
            o.data.transform(Matrix.Translation((C(a) * rad, S(a) * rad, z)) @ Matrix.Rotation(a + math.pi / 2, 4, 'Z') @ Matrix.Rotation(math.radians(90 + r.uniform(-9, 5) + (12 if ring == 2 else 0)), 4, 'X') @ Matrix.Rotation(r.uniform(-.2, .2), 4, 'Z'))
    for k in range(8):
        a = k * .785 + .3; z = .3 + .1 * (k * 3 % 5); spike('sp', [(C(a) * .38, S(a) * .38, z, .045), (C(a) * .44, S(a) * .44, z + .09, .035), (C(a) * .53, S(a) * .53, z + .26, .003)], ice, 5)
    return 512, 1.1


res, size = globals()[which]()
o = join(which)
studio(size, elev=30, az=-25 if which == 'fort' else 28, look=(0, 0, size * .3 if which not in ('arrow', 'dart', 'pot', 'meteor') else 0) if which != 'bell' else (0, 0, -.8))
bake(o, res, 16 if which == 'fort' else 24)
shot(os.path.join(OUT, which + '.png'))
export(o, which)
