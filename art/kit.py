"""Materials and masonry shared by towers, props and the undead."""
from lib import *

RND = random.Random(7)


def mats(*names):
    return [M[n]() for n in names]


def _stone(name, a, b, moss='#4d5a3a', mossy=.5, **kw):
    def paint(g, co, c, f, ao):
        x, y, z = g.sep(co)[:3]
        nz = g.sep(g.new('NewGeometry').outputs['Normal'])[2]
        # every block its own shade, pits and hairline cracks, damp running down from the top
        shade = g.m('MULTIPLY_ADD', g.sep(g.voronoi(co, 1.9, out='Color'))[0], .75, .62)
        c = g.mix(1, c, g.comb(shade, shade, g.m('MULTIPLY_ADD', shade, .9, .1)), 'MULTIPLY')
        pit = g.step(g.noise(co, 21, 3, .6), .36, .5)
        warp = g.vm('ADD', co, g.vm('SCALE', g.noise(co, 4, 3, out='Color'), scale=.25))
        crack = g.step(g.voronoi(warp, 2.7, 'DISTANCE_TO_EDGE'), .002, .022)
        c = g.mix(g.m('MULTIPLY', g.m('SUBTRACT', 1, crack), .75), c, (.012, .013, .018, 1))
        damp = g.step(g.noise(g.vm('MULTIPLY', co, (5, 5, .7)), 1.7, 4, .6), .5, .72)
        c = g.mix(g.m('MULTIPLY', damp, .4), c, g.mix(1, c, (.35, .38, .42, 1), 'MULTIPLY'))
        green = g.m('MULTIPLY', g.m('MULTIPLY', g.step(nz, .25, .8), g.step(g.noise(co, 3.3, 5, .65), .44, .62)), mossy)
        c = g.mix(green, c, g.mix(g.noise(co, 30, 2), (*srgb('#2c3622'), 1), (*srgb(moss), 1)))
        return c, g.m('ADD', g.m('MULTIPLY', pit, .5), g.m('ADD', g.m('MULTIPLY', crack, .8), g.m('MULTIPLY', green, .4)))
    o = dict(rough=.82, wear=.55, wear_col='#a3abb8', wear_metal=0, grime=1, bump=.35, bump_scale=9, edge=.03, paint=paint)
    o.update(kw)
    return material(name, a, b, **o)


def _wood(name, a, b, **kw):
    def paint(g, co, c, f, ao):
        # grain follows the longest direction of a plank closely enough when stretched on two axes
        n1 = g.noise(g.vm('MULTIPLY', co, (18, 18, 1.6)), 1.6, 5, .6, 1.2)
        n2 = g.noise(g.vm('MULTIPLY', co, (2, 16, 16)), 1.4, 4, .6, .8)
        w = g.m('MAXIMUM', g.step(n1, .5, .66), g.m('MULTIPLY', g.step(n2, .54, .68), .7))
        c = g.mix(g.m('MULTIPLY', w, .7), c, g.mix(1, c, (.3, .26, .24, 1), 'MULTIPLY'))
        return c, g.m('SUBTRACT', 1, w)
    return material(name, a, b, rough=.74, wear=.6, wear_col='#a98a62', wear_metal=0, grime=.9, bump=.15, bump_scale=18, edge=.015, paint=paint, **kw)


def _shingle(name, a, b):
    def paint(g, co, c, f, ao):
        x, y, z = g.sep(co)[:3]
        ang = g.m('ARCTAN2', y, x)
        br = g.new('TexBrick', offset=.5)
        g.put(br.inputs['Vector'], g.comb(g.m('MULTIPLY', ang, 1.6), g.m('MULTIPLY', z, 2.6), 0))
        for k, v in (('Scale', 2.6), ('Mortar Size', .03), ('Mortar Smooth', .4), ('Brick Width', .55), ('Row Height', .5)):
            br.inputs[k].default_value = v
        g.put(br.inputs['Color1'], (.55, .55, .55, 1)); g.put(br.inputs['Color2'], (1.3, 1.3, 1.3, 1)); g.put(br.inputs['Mortar'], (.1, .1, .1, 1))
        return g.mix(1, c, br.outputs['Color'], 'MULTIPLY'), g.m('SUBTRACT', 1, br.outputs['Fac'])
    return material(name, a, b, rough=.62, wear=.5, wear_col='#7f8ba3', wear_metal=0, grime=.7, bump=.1, edge=.02, paint=paint)


def _metal(name, a, b, wear_col, rough=.42, **kw):
    o = dict(metal=.95, rough=rough, wear=.8, wear_col=wear_col, grime=.95, bump=.16, bump_scale=16, edge=.012)
    o.update(kw)
    return material(name, a, b, **o)


def _verdigris(g, co, c, f, ao):
    cav = g.m('SUBTRACT', 1, g.step(ao, .35, .95))
    v = g.m('MULTIPLY', g.m('MAXIMUM', cav, g.step(g.noise(co, 4, 5, .65), .56, .7)), .75)
    return g.mix(v, c, (*srgb('#4f8a78'), 1)), None


def _cloth(name, a, b, emblem=None):
    def paint(g, co, c, f, ao):
        t = g.step(g.noise(g.vm('MULTIPLY', co, (60, 60, 14)), 2, 3), .4, .6)
        dirt = g.step(g.noise(co, 5, 4, .6), .45, .7)
        return g.mix(g.m('MULTIPLY', dirt, .55), g.mix(g.m('MULTIPLY', t, .16), c, (.02, .02, .02, 1)), (.02, .017, .015, 1)), g.m('MULTIPLY', t, .3)
    return material(name, a, b, rough=.9, grime=.7, wear=.0, bump=.2, bump_scale=20, edge=.0, paint=paint)


def glow(name, hexs, base='#101010', cells=0., rough=.25):
    fn = None
    if cells:
        fn = lambda g, co, f, ao: g.m('MULTIPLY_ADD', g.step(g.noise(co, cells, 4, .6, .6), .35, .65), .8, .2)
    return material(name, base, rough=rough, grime=0, emit=hexs, emit_fn=fn, edge=.005)


def crystal(name, a, b, hexs):
    """Facets lit from inside: bright core lines, dark clear edges."""
    def inside(g, co, f, ao):
        n = g.noise(co, 2.4, 4, .6, 1.4)
        vein = g.step(g.m('ABSOLUTE', g.m('SUBTRACT', n, .5)), .07, .0)
        fres = g.new('LayerWeight').outputs['Facing']
        return g.m('ADD', g.m('MULTIPLY', vein, .7), g.m('MULTIPLY_ADD', g.noise(co, 5, 2), .35, .08), clamp=True)
    return material(name, a, b, rough=.12, grime=.1, wear=.9, wear_col='#f4fdff', wear_metal=0, bump=.06, edge=.02, emit=hexs, emit_fn=inside)


def _bone(name, a, b):
    def paint(g, co, c, f, ao):
        crack = g.step(g.voronoi(g.vm('ADD', co, g.vm('SCALE', g.noise(co, 9, 3, out='Color'), scale=.12)), 8, 'DISTANCE_TO_EDGE'), .004, .03)
        stain = g.step(g.noise(co, 6, 4, .65), .45, .7)
        c = g.mix(g.m('MULTIPLY', stain, .55), c, (*srgb('#5c4a34'), 1))
        return g.mix(g.m('MULTIPLY', g.m('SUBTRACT', 1, crack), .6), c, (.02, .015, .01, 1)), crack
    return material(name, a, b, rough=.55, wear=.6, wear_col='#fff3d8', wear_metal=0, grime=1, bump=.15, bump_scale=24, edge=.012, paint=paint)


M = {
    'stone': lambda: _stone('stone', '#7b8190', '#565c6b'),
    'dstone': lambda: _stone('dstone', '#454a58', '#2f333f', mossy=.25),
    'pale': lambda: _stone('pale', '#a7a9ac', '#7d8088', mossy=.35),
    'frost': lambda: _stone('frost', '#6d8199', '#47586f', moss='#e6f6ff', mossy=1.0),
    'char': lambda: _stone('char', '#3a3230', '#221d1e', mossy=0),
    'mortar': lambda: material('mortar', '#22242b', '#17191f', rough=.95, bump=.4, grime=.8),
    'wood': lambda: _wood('wood', '#6b4a30', '#4a3222'),
    'dwood': lambda: _wood('dwood', '#3d2b20', '#281c16'),
    'slate': lambda: _shingle('slate', '#3f4d6b', '#2c3750'),
    'red': lambda: _shingle('red', '#7a3328', '#54221d'),
    'iron': lambda: _metal('iron', '#3b3e46', '#26282e', '#9aa2ad'),
    'bronze': lambda: _metal('bronze', '#b27a35', '#8a5a26', '#ffd58a', .34, paint=_verdigris),
    'copper': lambda: _metal('copper', '#b8653a', '#8a4527', '#ffb98a', .32, paint=_verdigris),
    'gold': lambda: _metal('gold', '#d8a03a', '#a87424', '#ffe6a0', .28),
    'steel': lambda: _metal('steel', '#8b94a0', '#5d6570', '#dfe7f0', .32),
    'rust': lambda: _metal('rust', '#6b5548', '#4a2f22', '#a7a29c', .6, metal=.7),
    'bone': lambda: _bone('bone', '#e0d2ae', '#b9a47c'),
    'blue': lambda: _cloth('blue', '#2f5f8f', '#1f4468'),
    'crimson': lambda: _cloth('crimson', '#9a2b2b', '#6b1c20'),
    'rag': lambda: _cloth('rag', '#4a4038', '#2c2622'),
    'robe': lambda: _cloth('robe', '#35283f', '#1e1626'),
    'fire': lambda: glow('fire', '#ff7a1e', '#200a02', 7),
    'ember': lambda: glow('ember', '#c23a0c', '#4a180c', 5, .8),
    'lamp': lambda: glow('lamp', '#ffb14a', '#201004'),
    'gice': lambda: glow('gice', '#6fd0ff', '#0a2030'),
    'gbolt': lambda: glow('gbolt', '#a98bff', '#140a28', 9),
    'soul': lambda: glow('soul', '#8dff5a', '#0a2005'),
    'ice': lambda: crystal('ice', '#a9dcf2', '#5aa3d6', '#2f9be8'),
    'amethyst': lambda: crystal('amethyst', '#8f74d8', '#553aa6', '#7a4dff'),
    'jade': lambda: crystal('jade', '#7fe0c4', '#3aa58c', '#1fe0a8'),
    'dark': lambda: material('dark', '#0c0b0d', '#070708', rough=.9),
    'earth': lambda: material('earth', '#3a3026', '#241e19', rough=.95, bump=.6, bump_scale=12, grime=.6),
    'flesh': lambda: material('flesh', '#8c7a6a', '#6e4c4a', rough=.5, bump=.35, bump_scale=9, grime=1, wear=.4, wear_col='#c9b59a', wear_metal=0),
}


def jit(k):
    return RND.uniform(-k, k)


def block(c, s, mat, yaw=0., bevel=.035, rough=.02):
    """One hewn stone: slightly skewed, never twice the same."""
    from mathutils import Euler
    R = Euler((0, 0, yaw)).to_matrix()
    V = [Vector(c) + R @ Vector((x * s[0] / 2 + jit(rough), y * s[1] / 2 + jit(rough), z * s[2] / 2 + jit(rough * .6))) for z in (-1, 1) for y in (-1, 1) for x in (-1, 1)]
    return obj('b', V, [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)], mat, bevel=bevel)


def course(z, r, h, n, mat, depth=.26, gap=.03, start=0., arc=360., out=.02, skip=()):
    """A ring of stones."""
    w = math.radians(arc) * r / n - gap
    for i in range(n):
        if i in skip:
            continue
        a = math.radians(start) + math.radians(arc) * (i + .5) / n
        rr = r - depth / 2 + jit(out)
        block((math.cos(a) * rr, math.sin(a) * rr, z + h / 2), (w * 1.02, depth, h - gap), mat, a - math.pi / 2)


def drum(z0, z1, r0, r1, rows, n, mat, mortar, depth=.26, skip=None, out=.02):
    """Round tower wall laid course by course over a dark core."""
    h = (z1 - z0) / rows
    tube('core', (0, 0, 0), [(z0, r0 - depth * .55), (z1, r1 - depth * .55)], mortar, seg=20, axis='Z')
    for k in range(rows):
        r = r0 + (r1 - r0) * (k + .5) / rows
        course(z0 + k * h, r, h, n, mat, depth, start=180 / n * (k % 2) + jit(3), out=out, skip=skip(k) if skip else ())


def square(z0, z1, a0, a1, rows, n, mat, mortar, depth=.24):
    """Square tower wall; corners overlap like real quoins."""
    h = (z1 - z0) / rows
    box('core', (0, 0, (z0 + z1) / 2), (min(a0, a1) * 2 - depth, min(a0, a1) * 2 - depth, z1 - z0), mortar)
    for k in range(rows):
        a = a0 + (a1 - a0) * (k + .5) / rows
        for s in range(4):
            yaw = s * math.pi / 2
            lo, hi = -a, a - depth
            if k % 2:
                lo, hi = -a + depth, a
            step = (hi - lo) / n
            for i in range(n):
                u, v = lo + step * (i + .5), -a + depth / 2 + jit(.02)
                c, q = math.cos(yaw), math.sin(yaw)
                block((u * c - v * q, u * q + v * c, z0 + (k + .5) * h), (step - .03, depth, h - .03), mat, yaw)


def merlons(z, r, n, mat, s=(.3, .24, .3), start=0.):
    for i in range(n):
        a = math.radians(start) + 2 * math.pi * i / n
        block((math.cos(a) * r, math.sin(a) * r, z + s[2] / 2), s, mat, a - math.pi / 2, .04)


def planks(z, r, n, h, mat, th=.07, lean=0., start=0., tips=False):
    """Wooden hoarding: upright boards in a ring."""
    w = 2 * math.pi * r / n
    for i in range(n):
        a = math.radians(start) + 2 * math.pi * i / n
        hh = h + jit(h * .07)
        x = w * .47
        V = [(-x, 0, 0), (x, 0, 0), (x, 0, hh), (0, 0, hh + (w * .5 if tips else 0)), (-x, 0, hh)]
        V = [(p[0], y + p[2] * lean, p[2]) for y in (-th / 2, th / 2) for p in V]
        o = obj('pl', V, [(4, 3, 2, 1, 0), (5, 6, 7, 8, 9)] + [(k, (k + 1) % 5, 5 + (k + 1) % 5, 5 + k) for k in range(5)], mat, bevel=.012)
        o.data.transform(Matrix.Translation((math.cos(a) * r, math.sin(a) * r, z)) @ Matrix.Rotation(a - math.pi / 2, 4, 'Z'))


def hoop(z, r, mat, h=.09, t=.035, seg=28):
    tube('hoop', (0, 0, 0), [(z, r), (z, r + t), (z + h, r + t), (z + h, r)], mat, seg=seg, axis='Z', cap=False, bevel=.008)


def lantern(c, mat, light, s=1.):
    x, y, z = c
    tube('lb', c, [(-.02 * s, .07 * s), (.02 * s, .08 * s)], mat, seg=6, axis='Z')
    tube('ll', c, [(.02 * s, .05 * s), (.15 * s, .06 * s)], light, seg=6, axis='Z')
    tube('lt', c, [(.15 * s, .1 * s), (.24 * s, .02 * s), (.28 * s, .015 * s)], mat, seg=6, axis='Z')
    for k in range(3):
        a = k * 2.094
        box('lr', (x + math.cos(a) * .062 * s, y + math.sin(a) * .062 * s, z + .085 * s), (.014 * s, .014 * s, .14 * s), mat)


def banner(c, w, h, mat, yaw=0., rod=None, tail=.22):
    """Hanging cloth with a wave and a swallow tail."""
    n, V, F = 7, [], []
    for i in range(n + 1):
        t = i / n
        for j in range(5):
            u = j / 4 - .5
            cut = tail * h * (1 - abs(u) * 2) * (t ** 6)
            V.append((u * w * (1 - .08 * t), math.sin(t * 5 + u * 3) * .035 * (.3 + t), -t * h + cut))
    m = len(V)
    V += [(x, y + .02, z) for x, y, z in V]
    for i in range(n):
        for j in range(4):
            q = (i * 5 + j, i * 5 + j + 1, i * 5 + j + 6, i * 5 + j + 5)
            F += [q, tuple(m + k for k in q[::-1])]
    for i in range(n):
        for j, s in ((0, 1), (4, -1)):
            a, b = i * 5 + j, i * 5 + 5 + j
            F.append((a, b, m + b, m + a)[::s])
    o = obj('ban', V, F, mat, smooth=60)
    T = Matrix.Translation(c) @ Matrix.Rotation(yaw, 4, 'Z')
    o.data.transform(T)
    if rod:
        r = tube('rod', (0, 0, .01), [(-w * .6, .02), (w * .6, .02)], rod, seg=6, axis='X')
        r.data.transform(T)
    return o


def gem(c, r, h, mat, n=6, lean=(0, 0), low=.35):
    """Pointed crystal standing on c."""
    x, y, z = c
    V, F = [], []
    tw = jit(1)
    for zz, k in ((0, .7), (h * low, 1.), (h * .72, .82)):
        for i in range(n):
            a = tw + 2 * math.pi * i / n + jit(.12)
            q = r * k * (1 + jit(.12))
            V.append((x + math.cos(a) * q + lean[0] * zz, y + math.sin(a) * q + lean[1] * zz, z + zz + jit(.03) * h))
    V.append((x + lean[0] * h, y + lean[1] * h, z + h))
    V.append((x, y, z - r * .4))
    for s in range(2):
        for i in range(n):
            j = (i + 1) % n
            F.append((s * n + i, s * n + j, (s + 1) * n + j, (s + 1) * n + i))
    for i in range(n):
        F.append((2 * n + i, 2 * n + (i + 1) % n, 3 * n))
        F.append((i, 3 * n + 1, (i + 1) % n))
    return obj('gem', V, F, mat, smooth=12, bevel=.012)


def twin(c, r, up, down, mat, n=6):
    """Crystal pointed at both ends."""
    x, y, z = c
    V, F, tw = [], [], jit(1)
    for zz, k in ((-down * .45, .8), (0, 1.), (up * .5, .84)):
        for i in range(n):
            a, q = tw + 2 * math.pi * i / n + jit(.1), r * k * (1 + jit(.1))
            V.append((x + math.cos(a) * q, y + math.sin(a) * q, z + zz + jit(.03) * up))
    V += [(x, y, z + up), (x, y, z - down)]
    for s in range(2):
        F += [(s * n + i, s * n + (i + 1) % n, (s + 1) * n + (i + 1) % n, (s + 1) * n + i) for i in range(n)]
    F += [(2 * n + i, 2 * n + (i + 1) % n, 3 * n) for i in range(n)] + [((i + 1) % n, i, 3 * n + 1) for i in range(n)]
    return obj('twin', V, F, mat, smooth=12, bevel=.012)


def wall(p0, p1, z0, h, rows, w, mat, mortar, th=.7, top=True):
    """Straight curtain wall between two points of the plan."""
    A, B = Vector((*p0, 0)), Vector((*p1, 0))
    L, yaw = (B - A).length, math.atan2(p1[1] - p0[1], p1[0] - p0[0])
    mid = (A + B) / 2
    box('wc', (mid.x, mid.y, z0 + h / 2), (L, th * .7, h), mortar, rot=(0, 0, yaw))
    d, n = (B - A).normalized(), max(1, round(L / w))
    for k in range(rows):
        for i in range(n + k % 2):
            t = (i + .5 - .5 * (k % 2)) / n
            ww = L / n * (.5 if k % 2 and i in (0, n) else 1)
            t = min(1 - ww / L / 2, max(ww / L / 2, t))
            c = A + d * L * t
            block((c.x, c.y, z0 + (k + .5) * h / rows), (ww - .035, th + jit(.05), h / rows - .035), mat, yaw, .04)
    if top:
        m = round(L / .95)
        for i in range(m):
            c = A + d * L * (i + .5) / m
            block((c.x, c.y, z0 + h + .24), (.5, th * .95, .48), mat, yaw, .05)


def rock(c, s, mat, seed=0, cuts=7):
    """Boulder: an icosphere chopped by random planes."""
    import bmesh
    b = bmesh.new()
    bmesh.ops.create_icosphere(b, subdivisions=3, radius=1)
    r = random.Random(seed)
    for k in range(cuts):
        n = Vector((r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-.4, 1))).normalized()
        d = r.uniform(.62, .86)
        for v in b.verts:
            e = v.co.dot(n) - d
            if e > 0:
                v.co -= n * e
    for v in b.verts:
        v.co += v.co.normalized() * (noise.noise(v.co * 2.3 + Vector((seed, 0, 0))) * .09)
        v.co = Vector((v.co.x * s[0], v.co.y * s[1], v.co.z * s[2])) + Vector(c)
    V = [v.co.copy() for v in b.verts]
    F = [[v.index for v in f.verts] for f in b.faces]
    b.free()
    return obj('rock', V, F, mat, smooth=28)


def flames(c, r, h, mat, n=5):
    """Carved tongues of fire, for things seen from afar; live fire is added by the game."""
    for i in range(n):
        a = i * 6.283 / n + .3
        k = .55 if i else 1
        x, y = c[0] + math.cos(a) * r * .5 * (i > 0), c[1] + math.sin(a) * r * .5 * (i > 0)
        spike('fl', [(x, y, c[2], r * .45), (x + .03, y, c[2] + h * .35 * k, r * .5), (x - .04, y + .02, c[2] + h * .7 * k, r * .25), (x + .02, y, c[2] + h * k, .004)], mat, 6, smooth=60)


def slit(a, r, z, size, light, frame, bars=0, iron=None, sill=True):
    """A framed opening in a round wall at angle `a`: the light lies deep, stone stands round it."""
    w, h = size
    q = Matrix.Translation((math.cos(math.radians(a)) * r, math.sin(math.radians(a)) * r, z)) @ Matrix.Rotation(math.radians(a + 90), 4, 'Z')
    L = [box('in', (0, -.03, 0), (w * 1.1, .12, h * 1.05), light)]
    for sx in (-1, 1):
        L.append(block((sx * (w / 2 + .045), -.02, 0), (.09, .2, h + .02), frame, 0, .02, .006))
    L.append(block((0, -.035, h / 2 + .055), (w + .28, .24, .11), frame, 0, .025, .006))
    if sill:
        L.append(block((0, -.035, -h / 2 - .04), (w + .22, .23, .08), frame, 0, .02, .006))
    for k in range(bars):
        L.append(box('br', ((k + 1) / (bars + 1) * w - w / 2, -.1, 0), (.026, .026, h), iron or frame))
    for o in L:
        o.data.transform(q)


def skull(z, y, s, bone, dark, eye, jaw=True, x=0., lb=None):
    """Big readable head with real hollows for the eyes and the nose. Faces -Y."""
    if lb:
        limb_of(*lb)
    q = Matrix.Translation((x, y, z)) @ Matrix.Scale(s, 4)
    first = len(PARTS)
    cr = loft('cr', [(-.205, 0, -.005, .085, .1, .085, 2.4), (-.185, 0, .015, .135, .14, .115, 2.5), (-.12, 0, .035, .175, .185, .13, 2.4), (-.02, 0, .055, .2, .205, .14, 2.2), (.09, 0, .055, .19, .195, .135, 2.1), (.17, 0, .04, .14, .15, .1, 2), (.215, 0, .025, .05, .06, .04, 2)], bone, seg=28, smooth=60)
    cuts = [ball('c', (sx * .078, -.215, .012), .062, dark, 14, 1.05, 8) for sx in (-1, 1)]
    cuts.append(spike('n', [(0, -.26, -.028, .012), (0, -.24, -.085, .036), (0, -.14, -.085, .03)], dark, 3))
    carve(cr, *cuts)
    # upper jaw, cheekbones and brow grow out of the skull
    loft('mx', [(-.215, 0, -.115, .07, .035, .03, 2.8), (-.19, 0, -.11, .1, .05, .035, 2.8), (-.1, 0, -.09, .115, .06, .04, 2.6), (.0, 0, -.07, .1, .05, .03, 2.4)], bone, seg=16, smooth=55)
    for sx in (-1, 1):
        ball('ey', (sx * .078, -.19, .008), .03, eye, 10, 1, 6)
        spike('brow', bend([(sx * .012, -.222, .062, .02), (sx * .085, -.215, .092, .03), (sx * .15, -.165, .082, .024), (sx * .185, -.09, .045, .01)], 3), bone, 7, smooth=60)
        spike('chk', bend([(sx * .075, -.205, -.062, .02), (sx * .13, -.17, -.05, .028), (sx * .18, -.08, -.03, .018), (sx * .19, .0, -.01, .008)], 3), bone, 7, smooth=60)
    for i in range(6):
        u = (i - 2.5) * .029
        box('t', (u, -.222 + u * u * 2.4, -.15), (.024, .026, .042 + .008 * (i % 2)), bone, bevel=.006)
    if jaw:
        spike('jaw', bend([(-.15, -.01, -.075, .022), (-.145, -.05, -.16, .028), (-.09, -.17, -.215, .032), (0, -.215, -.222, .038), (.09, -.17, -.215, .032), (.145, -.05, -.16, .028), (.15, -.01, -.075, .022)], 3), bone, 8, smooth=60)
        for i in range(5):
            u = (i - 2) * .029
            box('t2', (u, -.208 + u * u * 2.6, -.188), (.023, .024, .036), bone, bevel=.005)
    for o in PARTS[first:]:
        o.data.transform(q)
    if lb:
        limb_of()
