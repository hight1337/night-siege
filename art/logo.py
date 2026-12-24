"""The title: letters forged like blades, moonlight on top, the glow of fires below, the moon itself inside an O.
Usage: blender -b --factory-startup -P art/logo.py -- logo|hudbell"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from icons_util import load, frame

what = sys.argv[-1]
reset()


def curve(P, n=10):
    """Catmull-Rom through (x, y, width)."""
    out = []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
        for k in range(n):
            t = k / n
            out.append(tuple(.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3) for j in range(3)))
    return out + [P[-1]]


def forged(P, mat, z=0., grow=0., ridge=.62, deep=.16):
    """A stroke with a sharp ridge down its middle, like a blade."""
    n, V, F = len(P), [], []
    for i, (x, y, w) in enumerate(P):
        a, b = P[max(0, i - 1)], P[min(n - 1, i + 1)]
        d = Vector((b[0] - a[0], b[1] - a[1])).normalized()
        if grow and i in (0, n - 1):
            x += d.x * grow * (1.9 if i else -1.9); y += d.y * grow * (1.9 if i else -1.9)
        h = max(.001, w / 2 + (grow if not grow or 0 < i < n - 1 else 0))
        nx, ny = -d.y, d.x
        V += [(x + nx * h, y + ny * h, z - deep), (x + nx * h, y + ny * h, z), (x, y, z + (h - grow) * ridge), (x - nx * h, y - ny * h, z), (x - nx * h, y - ny * h, z - deep)]
    for i in range(n - 1):
        for k in range(4):
            F.append((i * 5 + k, i * 5 + k + 1, (i + 1) * 5 + k + 1, (i + 1) * 5 + k))
        F.append((i * 5 + 4, i * 5, (i + 1) * 5, (i + 1) * 5 + 4))
    F += [tuple(range(5)), tuple(range((n - 1) * 5, n * 5))]
    return obj('s', V, F, mat, smooth=24)


def stem(a, b, w):
    """Straight stroke with spearhead ends."""
    A, B = Vector(a), Vector(b)
    return [(*A.lerp(B, t), w * k) for t, k in ((-.05, .02), (.045, 1.5), (.13, .98), (.32, .84), (.5, .8), (.68, .84), (.87, .98), (.955, 1.5), (1.05, .02))]


def bar(a, b, w):
    A, B = Vector(a), Vector(b)
    return [(*A.lerp(B, t), w * k) for t, k in ((0, .5), (.38, .7), (.5, 1.55), (.62, .7), (1, .5))]


def arc(*P):
    return curve(P)


W = .185
LET = {
    'Н': (.74, [stem((.08, 1), (.08, 0), W), stem((.66, 1), (.66, 0), W), bar((.08, .5), (.66, .5), .1)]),
    'О': (.84, [arc((.44, 1.07, .02), (.28, .98, .12), (.09, .74, .2), (.07, .5, .215), (.09, .26, .2), (.28, .02, .12), (.44, -.07, .02)), arc((.4, 1.07, .02), (.56, .98, .12), (.75, .74, .2), (.77, .5, .215), (.75, .26, .2), (.56, .02, .12), (.4, -.07, .02))]),
    'о': (1.0, [arc(*[(.5 + .45 * math.sin(math.tau * k / 16 + math.pi * .75), .5 + .45 * math.cos(math.tau * k / 16 + math.pi * .75), .15 + .045 * math.cos(math.tau * k / 16)) for k in range(-1, 18)])]),
    'Ч': (.72, [stem((.64, 1), (.64, 0), W), arc((.03, 1.07, .02), (.07, .98, .25), (.075, .8, .17), (.14, .56, .15), (.34, .45, .11), (.64, .5, .06))]),
    'А': (.84, [arc((.45, 1.12, .02), (.38, .96, .1), (.24, .5, .095), (.12, .12, .1), (.06, .03, .2), (-.06, -.05, .02)), arc((.3, 1.2, .02), (.41, 1.0, .2), (.55, .5, .185), (.68, .12, .2), (.76, .03, .28), (.92, -.05, .02)), bar((.17, .33), (.62, .33), .085)]),
    'Я': (.74, [stem((.66, 1), (.66, 0), W), arc((.68, .99, .06), (.42, 1.0, .12), (.15, .9, .17), (.09, .74, .19), (.16, .57, .16), (.4, .48, .1), (.68, .49, .06)), arc((.44, .5, .08), (.3, .3, .15), (.15, .08, .19), (-.06, -.06, .02))]),
    'С': (.76, [arc((.74, .72, .02), (.7, .86, .19), (.52, .99, .13), (.3, .97, .13), (.1, .74, .2), (.075, .5, .215), (.1, .26, .2), (.3, .03, .13), (.52, .02, .12), (.68, .14, .1), (.78, .3, .02))]),
    'Д': (.92, [arc((.5, 1.12, .02), (.43, .96, .1), (.31, .55, .095), (.2, .16, .1)), arc((.36, 1.2, .02), (.47, 1.0, .2), (.6, .55, .185), (.7, .14, .19)), arc((.02, .09, .06), (.2, .1, .13), (.46, .1, .1), (.72, .1, .13), (.92, .09, .06)), arc((.08, .16, .05), (.07, .02, .17), (.03, -.13, .02)), arc((.86, .16, .05), (.87, .02, .17), (.91, -.13, .02))]),
}

def full_moon(cx, cy, z, R, mat):
    """A whole disc with real craters: rims and hollows are modelled, so the light draws them."""
    rnd = random.Random(11)
    C = [(-.38, -.3, .27), (.44, .36, .15), (-.02, .5, .09), (.2, -.62, .12), (-.66, .28, .1), (.62, -.2, .09), (.1, -.02, .07), (-.3, .72, .08), (.44, -.42, .06), (.72, .1, .05)]
    C += [(rnd.uniform(-.8, .8), rnd.uniform(-.8, .8), rnd.uniform(.03, .06)) for _ in range(26)]
    n, m, V, F = 160, 70, [], []
    for i in range(m + 1):
        a = math.pi / 2 * i / m
        for j in range(n):
            b = 2 * math.pi * j / n
            x, y, h = math.sin(a) * math.cos(b), math.sin(a) * math.sin(b), 0
            for u, v, r in C:
                d = math.hypot(x - u, y - v) / r
                if d < 1.5:
                    h += r * (.34 * (d * d - 1) if d < .9 else .16 * math.exp(-((d - 1) / .16) ** 2))
            V.append((cx + x * R * (1 + h * .2), cy + y * R * (1 + h * .2), z + (math.cos(a) * .55 + h * .8) * R))
    for i in range(m):
        for j in range(n):
            F.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
    obj('moon', V, F, mat, smooth=80)


def surround(path):
    """Dark iron outline, a thin lit edge and a soft glow of fires, all grown from the letters themselves."""
    import numpy as np
    im = bpy.data.images.load(path)
    w, h = im.size
    px = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4)
    al = px[..., 3]

    def blur(a, r):
        k = np.exp(-.5 * (np.arange(-3 * r, 3 * r + 1) / r) ** 2); k /= k.sum()
        a = np.apply_along_axis(lambda v: np.convolve(v, k, 'same'), 1, a)
        return np.apply_along_axis(lambda v: np.convolve(v, k, 'same'), 0, a)
    st = lambda a, lo, hi: np.clip((a - lo) / (hi - lo), 0, 1)
    b = blur((al > .5).astype(np.float32), 9)
    rim, iron = st(b, .05, .085), st(b, .1, .14)
    q = 5
    solid = rim[::q, ::q] > .5
    out = np.zeros_like(solid); out[0], out[-1], out[:, 0], out[:, -1] = True, True, True, True
    while True:
        g = out.copy()
        g[1:] |= out[:-1]; g[:-1] |= out[1:]; g[:, 1:] |= out[:, :-1]; g[:, :-1] |= out[:, 1:]
        g &= ~solid
        if (g == out).all():
            break
        out = g
    # everything not reachable from outside belongs to the letter; the border itself keeps its lit edge
    full = np.pad(np.kron(~out, np.ones((q, q), np.float32))[:h, :w], ((0, max(0, h - out.shape[0] * q)), (0, max(0, w - out.shape[1] * q))))
    full = blur(full, 5)
    rim, iron = np.maximum(rim, st(full, .8, .95)), np.maximum(iron, st(full, .9, .995))
    y = np.linspace(0, 1, h)[:, None]
    low = np.clip(1 - y * 1.5, 0, 1) ** 1.2
    edge = np.stack([.42 + .5 * low, .5 - .1 * low, .62 - .5 * low], -1) * .8
    body = np.stack([.05 + .09 * low, .058 + .01 * low, .08 - .03 * low], -1)
    back = edge * (1 - iron[..., None]) + body * iron[..., None]
    g = blur((al > .5).astype(np.float32), 34)
    halo = np.clip(g * 1.1, 0, 1) * (.35 + .4 * low)
    hcol = np.stack([.02 + .75 * low, .03 + .25 * low, .06 - .02 * low], -1)
    ra = rim + halo * (1 - rim)
    rc = (back * rim[..., None] + hcol * (halo * (1 - rim))[..., None]) / np.maximum(ra, 1e-4)[..., None]
    oa = al + ra * (1 - al)
    oc = (px[..., :3] * al[..., None] + rc * (ra * (1 - al))[..., None]) / np.maximum(oa, 1e-4)[..., None]
    im.pixels = np.dstack([oc, oa]).astype(np.float32).ravel()
    im.filepath_raw = path; im.file_format = 'PNG'; im.save()


if what == 'logo':
    def embers(g, co, f, ao):
        n = g.noise(g.vm('MULTIPLY', co, (1, 1, .4)), 2.6, 5, .6, .8)
        vein = g.step(g.m('ABSOLUTE', g.m('SUBTRACT', n, .5)), .022, .0)
        y = g.sep(co)[1]
        return g.m('MULTIPLY', g.m('MULTIPLY', vein, g.step(y, .75, -.1)), g.step(g.noise(co, 1.7, 2), .42, .6), clamp=True)
    cold = material('cold', '#a4adba', '#525b69', metal=1, rough=.3, wear=1, wear_col='#f2f6ff', bump=.35, bump_scale=9, grime=.9)
    hot = material('hot', '#a4adba', '#4a525f', metal=1, rough=.3, wear=1, wear_col='#f2f6ff', bump=.4, bump_scale=9, grime=.9, emit='#ff6a1c', emit_fn=embers)
    sea = lambda g, co, c, f, ao: (g.mix(g.m('MULTIPLY', g.step(g.noise(co, 1.9, 2, .4), .44, .58), .62), c, (.13, .17, .22, 1)), None)
    moon = material('moon', '#a9b2b6', '#98a4ac', rough=1, grime=.25, bump=.12, bump_scale=9, edge=.0, emit='#c8dcea', emit_fn=lambda g, co, f, ao: .13, paint=sea)
    night = material('night', '#0a1420', rough=1, grime=0, emit='#29425c', emit_fn=lambda g, co, f, ao: .1)
    dawn = material('dawn', '#1a0803', rough=1, grime=0, emit='#ff7a22', emit_fn=lambda g, co, f, ao: g.m('MULTIPLY', g.step(g.sep(co)[1], 1.5, .1), g.m('MULTIPLY_ADD', g.noise(co, 2.4, 4), .5, .12)))
    black = material('black', '#040406', rough=1, grime=0)
    lit = glow('lit', '#ffc060')
    H1, H2, WIDE = 1.16, 1.72, 8.0
    for row, (word, h, y0) in enumerate((('НоЧНАЯ', H1, H2 + .2), ('ОСАДА', H2, 0))):
        # Every letter is measured as it was really forged, then set between the same two lines.
        G_ = []
        for ch in word:
            objs = [forged([(px * h, py * h, pw * h) for px, py, pw in P], hot if row else cold, .1) for P in LET[ch][1]]
            C = [v.co for o in objs for v in o.data.vertices]
            lo, hi, l, r = min(c.y for c in C), max(c.y for c in C), min(c.x for c in C), max(c.x for c in C)
            k = h / (hi - lo)
            for o in objs:
                o.data.transform(Matrix.Diagonal((k if ch == 'о' else 1, k, 1, 1)) @ Matrix.Translation((-l, -lo, 0)))
            G_.append((ch, objs, (r - l) * (k if ch == 'о' else 1)))
        # Slanted neighbours stand closer, so the gaps look even.
        near = {'ЧН': .0, 'НА': -.13, 'АЯ': -.12, 'СА': -.1, 'АД': -.07, 'ДА': -.07, 'но': .0}
        kern = [near.get((word[i] + word[i + 1]).upper(), 0) * h for i in range(len(word) - 1)]
        gap = (WIDE - sum(g[2] for g in G_) - sum(kern)) / (len(word) - 1)
        x = 0
        for i, (ch, objs, w) in enumerate(G_):
            for o in objs:
                o.data.transform(Matrix.Translation((x, y0, 0)))
            cx, cy = x + w / 2, y0 + h / 2
            if ch == 'о':
                full_moon(cx, cy, -.25, w * .3, moon)
                tube('sky', (cx, cy, -.3), [(0, w * .43), (.02, .001)], night, seg=48, axis='Z', cap=False)
            if ch == 'О':
                tube('disc', (cx, cy, -.16), [(0, .44 * h), (.02, .001)], dawn, seg=48, axis='Z', cap=False).data.transform(Matrix.Translation((cx, 0, 0)) @ Matrix.Scale(.78, 4, (1, 0, 0)) @ Matrix.Translation((-cx, 0, 0)))
                # the last fortress against the glow of the burning horizon
                q = lambda u, v: (cx + u, cy - .64 + v)
                P = [(-.05, -.12), (-.38, .1), (-.38, .16), (-.3, .16), (-.3, .3), (-.27, .3), (-.27, .26), (-.23, .26), (-.23, .3), (-.19, .3), (-.19, .26), (-.15, .26), (-.15, .3), (-.12, .3), (-.12, .2), (-.09, .2), (-.09, .72), (-.13, .72), (0, 1.0), (.13, .72), (.09, .72), (.09, .2), (.14, .2), (.14, .42), (.17, .42), (.17, .38), (.2, .38), (.2, .42), (.24, .42), (.24, .38), (.27, .38), (.27, .42), (.3, .42), (.3, .1), (.38, .1), (.05, -.12)]
                plate('fort', [q(*p) for p in P], -.1, .02, black)
                for u, v, a, b in ((0, .55, .04, .09), (.215, .2, .035, .07), (-.21, .1, .035, .07)):
                    box('w', (*q(u, v), -.07), (a, b, .02), lit)
            print('LETTER', ch, round(min(v.co.y for o in objs for v in o.data.vertices), 3), round(max(v.co.y for o in objs for v in o.data.vertices), 3), 'x', round(x, 2), round(x + w, 2), 'gap', round(gap, 2))
            x += w + gap + (kern[i] if i < len(kern) else 0)
    size = (1500, 720)
    studio(8, size, elev=89, az=0, look=(WIDE / 2, 1.5, 0), clear=True)
    for o in bpy.data.objects:
        if o.type == 'LIGHT':
            k = o.name.split('.')[0]
            o.rotation_euler = {'key': (-.95, -.35, 0), 'warm': (1.15, .25, 0), 'rim': (-.3, 1.0, 0)}[k]
            o.data.energy = {'key': 4.6, 'warm': 6.5, 'rim': 1.3}[k]
            o.data.color = {'key': (.68, .84, 1), 'warm': (1, .42, .12), 'rim': (.7, .8, 1)}[k]
    frame(1.1)
else:
    load('bell')
    studio(3, (420, 420), elev=9, az=0, clear=True)
    frame(1.05)
    for o in bpy.data.objects:
        if o.type == 'LIGHT': o.data.energy *= 1.3
shot(os.path.join(OUT, what + '.png'), 64)
if what == 'logo':
    surround(os.path.join(OUT, 'logo.png'))
print('ASSET', what)
