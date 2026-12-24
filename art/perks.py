"""Emblems of the improvements, struck from the same metal and crystal as the towers. One unit is 100 px, seen from above.
Usage: blender -b --factory-startup -P art/perks.py -- <perk id ...>"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *


def cut(pts, z, th, mat, x=0., y=0., s=1., deg=0., bevel=.03, **kw):
    """Outline to plate, whichever way round it was drawn."""
    c, q = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    P = [((a * c - b * q) * s + x, (a * q + b * c) * s + y) for a, b in pts]
    if sum(P[i][0] * P[(i + 1) % len(P)][1] - P[(i + 1) % len(P)][0] * P[i][1] for i in range(len(P))) < 0:
        P = P[::-1]
    return plate('p', P, z, th, mat, bevel=bevel, **kw)


def round_(pts, n=6):
    """Closed soft outline through the points."""
    out, m = [], len(pts)
    for i in range(m):
        a, b, c, d = (pts[(i + k - 1) % m] for k in range(4))
        for k in range(n):
            t = k / n
            out.append(tuple(.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3) for j in (0, 1)))
    return out


def arc(r, w, a0, a1, z, th, mat, x=0., y=0., n=26):
    A = [math.radians(a0 + (a1 - a0) * i / n) for i in range(n + 1)]
    return cut([(math.cos(a) * r, math.sin(a) * r) for a in A] + [(math.cos(a) * (r - w), math.sin(a) * (r - w)) for a in A[::-1]], z, th, mat, x, y, bevel=.02)


def bar(x0, y0, x1, y1, w, z, th, mat):
    l, a = math.hypot(x1 - x0, y1 - y0), math.degrees(math.atan2(y1 - y0, x1 - x0))
    return cut([(-l / 2, -w / 2), (l / 2, -w / 2), (l / 2, w / 2), (-l / 2, w / 2)], z, th, mat, (x0 + x1) / 2, (y0 + y1) / 2, deg=a)


def facet(pts, z, h, mat, x=0., y=0., s=1., deg=0.):
    """Outline rising to a ridge in the middle: heads, bolts, crystals."""
    c, q = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    P = [((a * c - b * q) * s + x, (a * q + b * c) * s + y) for a, b in pts]
    if sum(P[i][0] * P[(i + 1) % len(P)][1] - P[(i + 1) % len(P)][0] * P[i][1] for i in range(len(P))) < 0:
        P = P[::-1]
    n = len(P)
    cx, cy = sum(p[0] for p in P) / n, sum(p[1] for p in P) / n
    return obj('f', [(a, b, z) for a, b in P] + [(cx, cy, z + h)], [(i, (i + 1) % n, n) for i in range(n)] + [tuple(range(n))[::-1]], mat, smooth=0)


HEAD = [(0, .3), (.17, -.02), (.09, -.05), (.06, -.16), (-.06, -.16), (-.09, -.05), (-.17, -.02)]
FLAME = round_([(0, .72), (.16, .36), (.4, .1), (.42, -.24), (.2, -.52), (-.2, -.52), (-.42, -.24), (-.34, .06), (-.16, .12), (-.12, .4)])
HOT = round_([(.02, .3), (.14, .02), (.22, -.2), (.1, -.42), (-.12, -.42), (-.22, -.2), (-.08, -.04)])
BOLT = [(.12, .72), (-.34, -.06), (-.06, -.06), (-.16, -.72), (.36, .14), (.06, .14), (.3, .72)]
BELL = round_([(0, .56), (.2, .5), (.29, .26), (.33, -.04), (.5, -.3), (.5, -.38), (0, -.4), (-.5, -.38), (-.5, -.3), (-.33, -.04), (-.29, .26), (-.2, .5)], 5)


def arrow(x, y, deg, s, metal, wood, feather):
    d = math.radians(deg)
    u, v = (-math.sin(d), math.cos(d)), (math.cos(d), math.sin(d))
    at = lambda a, b=0.: (x + u[0] * a * s + v[0] * b * s, y + u[1] * a * s + v[1] * b * s)
    bar(*at(-.6), *at(.45), .075 * s, .1, .09, wood)
    facet(HEAD, .1, .14, metal, *at(.46), s * 1.05, deg)
    for k in (-.62, -.48, -.34):
        for q in (-1, 1):
            p, r = at(k, 0), at(k - .12, q * .17)
            bar(*p, *r, .07 * s, .12, .05, feather)


def flame(x, y, s, fire, lamp, z=.0):
    cut(FLAME, z + .08, .14, fire, x, y, s, bevel=.05); cut(HOT, z + .2, .06, lamp, x, y, s, bevel=.02)


def bell(x, y, s, gold, dark, deg=0.):
    cut(BELL, .1, .2, gold, x, y, s, deg, bevel=.07)
    a = math.radians(deg)
    o = lambda px, py: (x + (px * math.cos(a) - py * math.sin(a)) * s, y + (px * math.sin(a) + py * math.cos(a)) * s)
    bar(*o(-.4, -.24), *o(.4, -.24), .05 * s, .22, .04, gold); bar(*o(-.31, .02), *o(.31, .02), .04 * s, .22, .04, gold)
    ball('c', (*o(0, -.47), .1), .1 * s, gold, 16, 1); arc(.11 * s, .05 * s, 0, 360, .1, .1, gold, *o(0, .62))


def flake(x, y, s, m, z=.1):
    for k in range(6):
        a = math.radians(k * 60 + 30)
        p = lambda r, da=0.: (x + math.cos(a + da) * r * s, y + math.sin(a + da) * r * s)
        bar(x, y, *p(.68), .085 * s, z, .1, m)
        for r, l in ((.3, .2), (.48, .17)):
            for q in (-1, 1):
                b = a + q * .9
                bar(*p(r), p(r)[0] + math.cos(b) * l * s, p(r)[1] + math.sin(b) * l * s, .06 * s, z, .08, m)


def coin(x, y, z, r, gold):
    tube('d', (x, y, z), [(0, r), (.1, r), (.13, r * .93), (.13, r * .8), (.09, r * .74), (.09, .005)], gold, seg=36, axis='Z', cap=False, smooth=30)
    cut([(-.06, -.24), (.06, -.24), (.06, -.06), (.24, -.06), (.24, .06), (.06, .06), (.06, .24), (-.06, .24), (-.06, .06), (-.24, .06), (-.24, -.06), (-.06, -.06)], z + .11, .06, gold, x, y, r / .42, bevel=.015)


from kit import _metal, _wood, _stone
# Enamel behind the emblem: every branch keeps its colour, so it is known before it is read.
FIELD = {'arrow': '#5f8f4e', 'fire': '#6b1f1c', 'ice': '#1d5590', 'bolt': '#4b3596', 'fort': '#2f6076', 'bell': '#17706a', 'magic': '#83357c', 'relic': '#34466b'}


def medal(branch):
    en = material('enamel', FIELD[branch], rough=.38, grime=.0, bump=0)
    lit = _metal('rim', '#e9c27a', '#c9974a', '#fff0c4', .34, metal=.6, grime=.25)
    tube('en', (0, 0, -.2), [(0, .83), (.02, .6), (.0, .005)], en, seg=64, axis='Z', cap=False, smooth=60)
    tube('rm', (0, 0, -.22), [(0, .87), (.1, .865), (.13, .845), (.12, .82), (.03, .81)], lit, seg=64, axis='Z', cap=False, smooth=50)


def meteor(x, y, s, fire, lamp, stone):
    """A burning stone with its tail pointing up and to the right."""
    cut(round_([(-.42, -.1), (-.3, -.42), (.06, -.44), (.3, -.18), (.34, .16), (.72, .76), (.22, .44), (.26, .86), (-.02, .42), (-.2, .56), (-.2, .24)]), .08, .14, fire, x, y, s, bevel=.05)
    cut(round_([(-.3, -.1), (-.2, -.32), (.06, -.33), (.22, -.12), (.2, .14), (.3, .42), (-.02, .2), (-.14, .22)]), .18, .08, lamp, x, y, s, bevel=.02)
    facet([(math.cos(k * .8976 + .3) * .24, math.sin(k * .8976 + .3) * .23) for k in range(7)], .22, .16, stone, x - .05 * s, y - .12 * s, s)


def rampart(x, y, s, stone, rune, mortar):
    cut([(-.68, -.46), (.68, -.46), (.68, .36), (-.68, .36)], .04, .12, mortar, x, y, s, bevel=.02)
    for r in range(3):
        for k in ((-.46, 0, .46) if r % 2 == 0 else (-.58, -.23, .23, .58)):
            w = .43 if r % 2 == 0 or abs(k) < .3 else .22
            cut([(-w / 2, -.125), (w / 2, -.125), (w / 2, .125), (-w / 2, .125)], .1, .2, stone, x + k * s, y + (-.33 + r * .28) * s, s, bevel=.03)
    for k in (-.5, 0, .5): cut([(-.17, -.12), (.17, -.12), (.17, .12), (-.17, .12)], .1, .2, stone, x + k * s, y + .48 * s, s, bevel=.035)
    facet([(0, .2), (.15, 0), (0, -.2), (-.15, 0)], .28, .1, rune, x, y - .05 * s, s)


SKULL = round_([(0, .52), (.36, .42), (.5, .1), (.36, -.2), (-.36, -.2), (-.5, .1), (-.36, .42)])
TOWER = [(-.32, -.62), (.32, -.62), (.25, .1), (.4, .18), (.4, .56), (.24, .56), (.24, .4), (.09, .4), (.09, .56), (-.09, .56), (-.09, .4), (-.24, .4), (-.24, .56), (-.4, .56), (-.4, .18), (-.25, .1)]
UP = [(0, .24), (.24, -.01), (.1, -.01), (.1, -.24), (-.1, -.24), (-.1, -.01), (-.24, -.01)]


def draw(w):
    """One language for all of them: the thing it acts on, large; in the corner what becomes of it.
    Green arrow up: stronger. Arrows outwards: farther. Double chevron: sooner. Clock with a plus: longer.
    Two bars: the enemy stands still. An enemy is always a skull."""
    # Metals here are paler and less mirror-like than on the towers: an icon has no sky to reflect.
    steel, iron = _metal('steel', '#dfe6ee', '#b9c4d0', '#ffffff', .36, metal=.35, grime=.4), _metal('iron', '#93a0b0', '#76828f', '#e6edf5', .42, metal=.35, grime=.4)
    gold, bronze = _metal('gold', '#f6c451', '#e0a336', '#fff3c0', .3, metal=.45, grime=.35), _metal('bronze', '#e29a4e', '#c27c36', '#ffe0a8', .34, metal=.45, grime=.35)
    wood, dark = _wood('wood', '#a8713f', '#855630'), material('dark', '#17151c', '#0e0d12', rough=.5)
    fire, lamp, ember, gice, ice, gb, am, soul, jade = mats('fire', 'lamp', 'ember', 'gice', 'ice', 'gbolt', 'amethyst', 'soul', 'jade')
    st, crim = _stone('pale', '#dcdcd6', '#b9bcc0', mossy=0), material('crimson', '#e8554a', '#c23c38', rough=.8)
    bone, face = material('bone', '#f4ead2', '#d8c8a4', rough=.7, bump=0, grime=.2), material('face', '#fff8e6', '#f2e6c8', rough=.8, bump=0, grime=0)
    good, red = material('good', '#2fb845', '#1f9c38', rough=.6, bump=0, grime=0), material('red', '#e0342c', '#c02822', rough=.6, bump=0, grime=0)
    frost, spirit = material('frost', '#9fe2ff', '#6cc4f0', rough=.25, bump=0, grime=0), material('spirit', '#e6fbff', '#b8ecff', rough=.6, bump=0, grime=0)
    mortar = material('mortar', '#5a5e68', '#484c56', rough=.9)
    if not w.startswith('g_'): medal(w[3:] if w.startswith('el_') else w[:-1] if w[:-1] in FIELD else 'magic' if w in ('rain', 'wall') else 'relic')

    def skull(x, y, s=1., z=.1, m=bone, deg=0.):
        a = math.radians(deg); at = lambda u, v: (x + (u * math.cos(a) - v * math.sin(a)) * s, y + (u * math.sin(a) + v * math.cos(a)) * s)
        cut([(-.27, -.5), (.27, -.5), (.3, -.1), (-.3, -.1)], z, .16, m, x, y, s, deg, bevel=.04); cut(SKULL, z, .24, m, x, y, s, deg, bevel=.09)
        for q in (-1, 1): cut(round_([(-.13, .1), (.11, .14), (.13, -.06), (-.05, -.12)] if q < 0 else [(.13, .1), (-.11, .14), (-.13, -.06), (.05, -.12)]), z + .22, .05, dark, *at(q * .21, .06), s * 1.1, deg, bevel=.005)
        cut([(0, .08), (.07, -.06), (-.07, -.06)], z + .22, .05, dark, *at(0, -.15), s, deg, bevel=.005)
        for k in (-.13, 0, .13): bar(*at(k, -.5), *at(k, -.32), .035 * s, z + .15, .04, dark)

    def tower(x, y, s=1., z=.08): cut(TOWER, z, .2, st, x, y, s, bevel=.04); cut([(-.08, -.16), (.08, -.16), (.08, .06), (0, .14), (-.08, .06)], z + .19, .03, dark, x, y - .08 * s, s, bevel=.005)

    def disc(x, y, r, m, z): tube('dc', (x, y, z), [(0, r), (.05, r), (.06, r - .02), (.06, .005)], m, seg=40, axis='Z', cap=False, smooth=30)

    def seal(kind, x=.5, y=-.48, s=1.):
        z = .62
        disc(x, y, .37 * s, dark, z); disc(x, y, .325 * s, face, z + .03); f, t = z + .1, .07
        if kind == 'up': cut(UP, f, t, good, x, y, 1.02 * s, bevel=.02)
        elif kind == 'plus': cut([(-.075, -.22), (.075, -.22), (.075, -.075), (.22, -.075), (.22, .075), (.075, .075), (.075, .22), (-.075, .22), (-.075, .075), (-.22, .075), (-.22, -.075), (-.075, -.075)], f, t, good, x, y, s, bevel=.02)
        elif kind == 'fast':
            for k in (-.11, .09): cut([(-.09, .2), (.02, .2), (.16, 0), (.02, -.2), (-.09, -.2), (.05, 0)], f, t, good, x + k * s, y, s, bevel=.015)
        elif kind == 'slow':
            for k in (-.09, .11): cut([(.09, .2), (-.02, .2), (-.16, 0), (-.02, -.2), (.09, -.2), (-.05, 0)], f, t, red, x + k * s, y, s, bevel=.015)
        elif kind == 'stop':
            for k in (-.095, .095): cut([(-.06, -.19), (.06, -.19), (.06, .19), (-.06, .19)], f, t, red, x + k * s, y, s, bevel=.02)
        elif kind in ('clock', 'long'):
            for k in range(12): bar(*(c + d * .27 * s for c, d in ((x, math.cos(k * .5236)), (y, math.sin(k * .5236)))), *(c + d * .22 * s for c, d in ((x, math.cos(k * .5236)), (y, math.sin(k * .5236)))), .03 * s, f, .03, dark)
            bar(x, y - .03, x, y + .19 * s, .055 * s, f, .05, dark); bar(x - .02, y, x + .14 * s, y - .08 * s, .055 * s, f, .05, dark)
            if kind == 'long': seal('plus', x + .28 * s, y + .3 * s, .56 * s)
        elif kind in ('cheap', 'free'):
            coin(x, y, f - .06, .27 * s, gold)
            if kind == 'cheap': cut(UP, f + .12, t, good, x, y, 1.0 * s, 180, bevel=.02)
            else: bar(x - .22 * s, y - .22 * s, x + .22 * s, y + .22 * s, .1 * s, f + .12, t, red)

    def out(x, y, r, s=1., m=lamp, angles=(0, 60, 120, 180, 240, 300)):
        for a in angles: cut(UP, .3, .08, m, x + math.cos(math.radians(a)) * r, y + math.sin(math.radians(a)) * r, s, a - 90, bevel=.02)

    def block(x, y, s=1.):
        """A skull caught in a lump of ice."""
        facet([(-.5, -.62), (.44, -.66), (.68, -.2), (.6, .4), (.2, .72), (-.36, .66), (-.68, .24), (-.66, -.26)], .02, .1, ice, x, y, s); skull(x, y - .02, .86 * s, .14, frost)
        for px, py, d in ((-.52, .46, 35), (.5, .52, -30), (-.56, -.42, 140), (.0, .72, 0)): facet([(0, .3), (.1, 0), (0, -.12), (-.1, 0)], .3, .12, ice, x + px * s, y + py * s, s, d)

    def burning(x, y, s=1.):
        cut(round_([(0, .98), (.2, .62), (.42, .74), (.52, .36), (.68, .1), (.56, -.36), (.2, -.62), (-.2, -.62), (-.56, -.36), (-.68, .1), (-.5, .34), (-.46, .8), (-.2, .58)]), .04, .12, fire, x, y, s, bevel=.05); skull(x, y - .1 * s, .8 * s, .16)

    def spook(x, y, s=1.):
        cut(round_([(0, .66), (.34, .52), (.42, .1), (.46, -.5), (.27, -.36), (.13, -.56), (0, -.38), (-.15, -.56), (-.28, -.36), (-.46, -.5), (-.42, .1), (-.34, .52)]), .12, .22, spirit, x, y, s, bevel=.08)
        for q in (-1, 1): ball('e', (x + q * .14 * s, y + .24 * s, .33), .09 * s, dark, 14, 1.3)

    def spark(x, y, s=1., m=lamp): cut([(math.cos(k * .3927) * (.4 if k % 2 == 0 else .19), math.sin(k * .3927) * (.4 if k % 2 == 0 else .19)) for k in range(16)], .34, .06, m, x, y, s, bevel=.01)

    if w == 'el_arrow':
        for x, d in ((-.26, 14), (.26, -14)): arrow(x, 0, d, 1.02, steel, wood, crim)
        arrow(0, .04, 0, 1.14, steel, wood, crim)
    elif w == 'el_fire': flame(0, .02, 1.12, fire, lamp, .06)
    elif w == 'el_ice': flake(0, 0, 1.12, frost, .1)
    elif w == 'el_bolt': cut(BOLT, .1, .2, gb, 0, 0, 1.14, bevel=.03)
    elif w == 'g_heart':
        H = round_([(0, -.72), (.42, -.36), (.7, .06), (.66, .44), (.36, .62), (.08, .5), (0, .36), (-.08, .5), (-.36, .62), (-.66, .44), (-.7, .06), (-.42, -.36)], 6)
        cut(H, 0, .16, bronze, s=1.12, bevel=.05); cut(H, .1, .2, red, s=.96, bevel=.1); cut(round_([(-.46, .3), (-.3, .46), (-.2, .4), (-.36, .14)], 5), .24, .04, face, bevel=.01)
    elif w == 'g_boot':
        B = [(-.34, .74), (.2, .74), (.2, .1), (.34, -.12), (.72, -.24), (.8, -.42), (.8, -.6), (-.36, -.6), (-.4, -.2)]
        lea, sole = material('lea', '#a5662f', '#7c4720', rough=.6, bump=.2, bump_scale=30), material('sole', '#3a2415', '#2a190e', rough=.8)
        cut(B, .06, .22, lea, x=.02, bevel=.07); cut([(-.4, -.56), (.86, -.56), (.86, -.72), (.0, -.72), (-.02, -.66), (-.1, -.66), (-.1, -.8), (-.4, -.8)], .06, .26, sole, bevel=.03)
        cut([(-.4, .6), (.26, .6), (.26, .84), (-.4, .84)], .1, .28, bone, bevel=.06)
        for k in range(3): cut(round_([(-.3 , .42 - k * .24), (-.62, .56 - k * .24), (-.96, .5 - k * .2), (-.62, .34 - k * .22)], 5), .16 + k * .03, .1, frost, bevel=.03)
        for y in (.3, .06): bar(-.08, y, .2, y - .06, .07, .2, .08, gold)
    elif w == 'g_up': cut(UP, .0, .14, dark, s=3.4, bevel=.03); cut(UP, .1, .14, good, y=.02, s=2.75, bevel=.06)
    elif w == 'g_down': cut(UP, .0, .14, dark, s=3.4, deg=180, bevel=.03); cut(UP, .1, .14, red, y=-.02, s=2.75, deg=180, bevel=.06)
    elif w == 'g_no':
        for d in (45, -45): cut([(-.8, -.17), (.8, -.17), (.8, .17), (-.8, .17)], 0 if d > 0 else .02, .14, dark, deg=d, bevel=.05)
        for d in (45, -45): cut([(-.72, -.09), (.72, -.09), (.72, .09), (-.72, .09)], .1 if d > 0 else .12, .14, red, deg=d, bevel=.04)
    elif w == 'arrow1':
        arc(.72, .12, -68, 68, .1, .14, wood, -.32, .1); bar(-.05, .76, -.05, -.56, .03, .08, .03, st); arrow(-.1, .1, -90, .95, steel, wood, crim); seal('up')
    elif w == 'arrow2':
        tower(0, -.02, .86); out(0, 0, .66, .86, lamp, (0, 45, 135, 180, 225, 315))
    elif w == 'arrow3':
        cut(round_([(-.5, .56), (0, .68), (.5, .56), (.52, .0), (.3, -.44), (0, -.7), (-.3, -.44), (-.52, .0)]), .08, .16, gold, .06, 0, 1.05, bevel=.05); cut(round_([(-.5, .56), (0, .68), (.5, .56), (.52, .0), (.3, -.44), (0, -.7), (-.3, -.44), (-.52, .0)]), .22, .06, iron, .06, .01, .84, bevel=.03)
        cut([(0, .3), (.08, .08), (.34, .14), (.14, -.02), (.26, -.26), (.02, -.1), (-.16, -.32), (-.12, -.04), (-.36, 0), (-.12, .1)], .28, .04, dark, .08, .02, bevel=.005); arrow(-.04, .06, -125, .98, steel, wood, crim)
        for o in PARTS[-8:]: o.location.z += .26
    elif w == 'arrow4':
        for k in range(3): arrow(-.56 + k * .27, -.06, 0, .7, iron, wood, st)
        arrow(.36, .0, 0, 1.02, gold, wood, crim)
    elif w == 'fire1':
        for a in (24, -24): bar(-.1 - .56 * math.cos(math.radians(a)), -.36 - .56 * math.sin(math.radians(a)), -.1 + .56 * math.cos(math.radians(a)), -.36 + .56 * math.sin(math.radians(a)), .19, .06, .18, wood)
        flame(-.1, .2, .86, fire, lamp, .1); seal('up')
    elif w == 'fire2':
        spark(0, 0, 1.25, fire); spark(0, 0, .72, lamp)
        for o in PARTS[-1:]: o.location.z += .06
        out(0, 0, .69, .8, lamp, (0, 60, 120, 180, 240, 300))
    elif w == 'fire3':
        burning(-.04, -.02, .84); arrow(-.44, .38, -128, .56, steel, wood, crim); arrow(.4, .4, 128, .56, steel, wood, crim)
        for o in PARTS[-16:]: o.location.z += .4
        seal('up')
    elif w == 'fire4':
        burning(-.4, .02, .62); burning(.46, .26, .36); burning(.46, -.42, .36)
        for y, a in ((.18, -72), (-.24, -112)): cut(UP, .34, .08, lamp, .1, y, .62, a, bevel=.02)
    elif w == 'ice1':
        flake(-.08, .1, .98, gice); facet([(math.cos(k * 1.047 - .08) * .17 - .08, math.sin(k * 1.047) * .17 + .1) for k in range(6)], .14, .12, ice); seal('up')
    elif w == 'ice2': block(-.1, .06, .88); seal('long', .44, -.5)
    elif w == 'ice3':
        block(-.06, -.04, .86); arrow(-.44, .38, -128, .56, steel, wood, crim); arrow(.4, .4, 128, .56, steel, wood, crim)
        for o in PARTS[-16:]: o.location.z += .4
        seal('up')
    elif w == 'ice4': skull(-.08, -.08, .98); flake(-.08, .5, .42, gice, .5); flake(-.6, .1, .3, gice, .5); flake(.46, .1, .3, gice, .5); seal('stop')
    elif w == 'bolt1': cut(BOLT, .1, .18, gb, -.12, .06, 1.12, bevel=.03); seal('up')
    elif w == 'bolt2':
        for x, y in ((-.5, .34), (0, -.36)): skull(x, y, .46)
        skull(.5, .3, .46); [cut([(-.5, .02), (.04, .13), (0, .02), (.5, -.02), (-.04, -.13), (0, -.02)], .5, .1, lamp, x, y, q, d, bevel=.01) for x, y, d, q in ((-.25, .0, -52, .78), (.26, -.02, 50, .78))]; seal('plus', .52, -.4, .8)
    elif w == 'bolt3': skull(-.1, -.12, .96); cut(BOLT, .5, .1, gb, -.12, .42, .62, bevel=.02); seal('stop')
    elif w == 'bolt4':
        cut(round_([(-.62, .1), (-.6, .36), (-.34, .44), (-.16, .66), (.18, .62), (.3, .42), (.6, .36), (.64, .1), (.3, .02), (-.3, .02)]), .3, .24, steel, -.02, .18, bevel=.1)
        cut(BOLT, .4, .12, gb, -.14, -.02, .54, bevel=.02); skull(-.2, -.56, .46); seal('clock', .46, -.44)
    elif w == 'fort1':
        coin(-.38, -.3, 0, .36, gold); coin(.2, -.34, .02, .36, gold); coin(-.1, .22, .14, .42, gold); seal('plus')
    elif w == 'fort2':
        s = .94
        cut([(-.5, -.66), (.5, -.66), (.5, .2), (.34, .5), (0, .66), (-.34, .5), (-.5, .2)], .05, .12, st, -.1, .06, 1.06 * s); cut([(-.36, -.62), (.36, -.62), (.36, .16), (.24, .38), (0, .5), (-.24, .38), (-.36, .16)], .13, .1, wood, -.1, .06, s)
        for y in (-.32, .1): bar(-.1 - .34, y, -.1 + .34, y, .1, .2, .05, iron)
        bar(-.1, -.52, -.1, .5, .03, .19, .03, dark); seal('plus')
    elif w == 'fort3':
        tower(-.5, .36, .5); tower(.5, .36, .5); tower(0, -.3, .8)
        for q in (-1, 1): cut(UP, .3, .08, lamp, q * .2, .42, .56, 180 - q * 38, bevel=.02)
        seal('cheap', .54, -.44, .92)
    elif w == 'fort4':
        skull(-.34, .3, .62); coin(.36, .32, .1, .34, gold); coin(-.12, -.42, .1, .34, gold); cut(UP, .3, .08, lamp, 0, .06, .5, 215, bevel=.02); seal('up')
    elif w == 'bell1': bell(-.1, .08, .98, gold, dark); seal('fast')
    elif w == 'bell2':
        bell(-.06, .1, .74, gold, dark, 12)
        for r in (.6, .74): arc(r, .065, -30, 30, .1, .08, lamp, -.06, .1); arc(r, .065, 150, 210, .1, .08, lamp, -.06, .1)
        seal('long', .4, -.5)
    elif w == 'bell3':
        bell(-.1, .4, .56, gold, dark)
        for r in (.5, .64): arc(r, .06, -32, 24, .1, .08, lamp, -.1, .36); arc(r, .06, 156, 212, .1, .08, lamp, -.1, .36)
        skull(-.12, -.42, .62); seal('stop', .5, -.42, .92)
    elif w == 'bell4':
        bell(-.2, 0, .92, gold, dark); cut([(-.16, -.66), (.16, -.66), (.16, .66), (-.16, .66)], .1, .1, dark, .56, 0, 1, bevel=.04)
        for k in range(5): cut([(-.105, -.095), (.105, -.095), (.105, .095), (-.105, .095)], .2, .06, good, .56, -.48 + k * .24, 1, bevel=.02)
    elif w == 'magic1': meteor(-.4, .14, .66, fire, lamp, st); rampart(.32, .3, .5, st, jade, mortar); seal('clock', -.16, -.5, .9); seal('fast', .46, -.44, .9)
    elif w == 'magic2':
        for x, y, q in ((-.52, .28, .48), (-.04, .3, .54), (.42, .28, .46), (-.44, -.24, .6), (.04, -.3, .62)): meteor(x, y, q, fire, lamp, st)
        seal('plus')
    elif w == 'magic3': rampart(-.06, .06, .98, st, jade, mortar); seal('long', .44, -.5)
    elif w == 'magic4':
        for k in range(2): meteor(-.46 + k * .1, .3 - k * .62, .66, fire, lamp, st); rampart(.42 - k * .1, .32 - k * .66, .46, st, jade, mortar)
    elif w == 'rain':
        meteor(-.06, .04, .94, fire, lamp, st); meteor(-.52, .28, .44, fire, lamp, st); meteor(.5, .1, .4, fire, lamp, st)
        for x, y, q in ((-.36, -.58, .32), (.02, -.68, .32), (.4, -.56, .32)): skull(x, y, q)
    elif w == 'wall':
        rampart(.2, .02, .92, st, jade, mortar); skull(-.6, -.1, .42); skull(-.52, .34, .34); skull(-.5, -.5, .34)
    elif w == 'glass':
        x = -.16
        for y in (-.52, .64): bar(x - .38, y, x + .38, y, .15, .14, .24, gold)
        for q in (-.34, .34): bar(x + q, -.5, x + q, .62, .06, .1, .1, gold)
        cut(round_([(-.27, .52), (.27, .52), (.26, .28), (.05, .0), (.26, -.28), (.27, -.52), (-.27, -.52), (-.26, -.28), (-.05, .0), (-.26, .28)], 5), .1, .16, material('glass', '#bfe6ee', '#9accd8', rough=.15), x, .06, bevel=.05)
        cut([(-.2, .3), (.2, .3), (.03, .04), (.02, -.24), (.22, -.47), (-.22, -.47), (-.02, -.24), (-.03, .04)], .24, .04, lamp, x, .06, bevel=.01)
        coin(.44, .4, .1, .27, gold); coin(.54, .08, .24, .27, gold); seal('fast')
    elif w == 'lamp':
        skull(-.5, -.42, .5); cut(UP, .3, .08, lamp, -.38, .12, .6, -30, bevel=.02); spook(.22, .02, 1.02)
        x, y = .6, -.46
        arc(.13, .045, 0, 180, .6, .06, gold, x, y + .24); cut([(-.2, .14), (.2, .14), (.1, .28), (-.1, .28)], .6, .12, gold, x, y); cut([(-.17, -.26), (.17, -.26), (.19, .15), (-.19, .15)], .56, .1, lamp, x, y, bevel=.02); cut([(-.22, -.36), (.22, -.36), (.19, -.24), (-.19, -.24)], .6, .12, gold, x, y)
        for q in (-.17, .17): bar(x + q, y - .26, x + q, y + .15, .04, .62, .08, gold)
    elif w == 'heart':
        cut([(-.5, -.66), (.5, -.66), (.5, .2), (.34, .5), (0, .66), (-.34, .5), (-.5, .2)], .05, .12, st, .2, .1, 1.02); cut([(-.36, -.62), (.36, -.62), (.36, .16), (.24, .38), (0, .5), (-.24, .38), (-.36, .16)], .13, .1, wood, .2, .1, .96)
        for y in (-.26, .16): bar(-.14, y, .54, y, .1, .2, .05, iron)
        cut(round_([(0, .3), (.18, .5), (.44, .46), (.54, .18), (.36, -.2), (0, -.6), (-.36, -.2), (-.54, .18), (-.44, .46), (-.18, .5)], 5), .28, .14, crim, .2, .12, .56, bevel=.05)
        burning(-.4, -.34, .52)
        for o in PARTS[-9:]: o.location.z += .3
    elif w == 'ring':
        arc(.6, .15, 0, 360, .1, .2, gold, -.06, -.06); cut([(-.2, .3), (.2, .3), (.26, .44), (-.26, .44)], .1, .26, gold, -.06, .16)
        facet([(math.cos(k * 1.047) * .22 - .06, math.sin(k * 1.047) * .19 + .68) for k in range(6)], .26, .2, fire)
        tower(-.23, -.04, .34); tower(.13, -.04, .34); cut(UP, .3, .08, lamp, -.05, -.32, .44, 180, bevel=.02); seal('free', .5, -.46)
    elif w == 'shard':
        bell(-.02, .2, .82, gold, dark)
        cut([(-.03, .56), (.05, .54), (.02, .3), (.14, .12), (.02, -.1), (.16, -.4), (.04, -.4), (-.1, -.08), (.02, .1), (-.09, .28)], .34, .04, dark, .04, .2, .82, bevel=.004)
        for a in (0, 180): arc(.66, .06, a - 24, a + 24, .1, .08, lamp, -.02, .2)
        skull(-.4, -.46, .5, .4); seal('long', .4, -.48)
    elif w == 'crown':
        skull(0, -.2, .98)
        cut([(-.56, -.42), (.56, -.42), (.66, .3), (.34, .0), (.2, .5), (0, .08), (-.2, .5), (-.34, .0), (-.66, .3)], .4, .16, gold, 0, .5, .62, bevel=.04)
        for k in range(7):
            t = (k - 3) / 3
            for q in (1,): arc(.15, .055, 0, 360, .56 + .05 * (k % 2), .08, iron, t * .72, -.42 + t * .14)

    elif w == 'horn':
        # a fisher's horn, a skull under it, and a burning stone that comes back sooner
        rim = lambda i, q: (math.cos(math.radians(212 - i * 9.5)) * (.5 + q * (.25 - .2 * (i / 20) ** .8)) - .2, math.sin(math.radians(212 - i * 9.5)) * (.5 + q * (.25 - .2 * (i / 20) ** .8)) + .12)
        cut([rim(i, 1) for i in range(21)] + [rim(i, -1) for i in range(20, -1, -1)], .12, .2, bone, bevel=.07)
        for i, m, w0 in ((0, gold, .13), (8, gold, .07), (15, gold, .06), (20, gold, .1)): bar(*rim(i, 1.12), *rim(i, -1.12), w0, .2, .17, m)
        skull(-.2, -.14, .5, .16); meteor(.5, .16, .52, fire, lamp, st); seal('fast')
    elif w == 'scale':
        cut([(-.5, -.66), (.5, -.66), (.5, .2), (.34, .5), (0, .66), (-.34, .5), (-.5, .2)], .05, .12, st, -.02, .1, 1.02); cut([(-.36, -.62), (.36, -.62), (.36, .16), (.24, .38), (0, .5), (-.24, .38), (-.36, .16)], .13, .1, wood, -.02, .1, .96)
        for y in (-.26, .16): bar(-.36, y, .32, y, .1, .2, .05, iron)
        flake(-.02, .14, .74, frost, .3); block(-.42, -.42, .5)
        for o in PARTS[-14:]: o.location.z += .42
        seal('stop')
    elif w == 'pearl':
        cut(round_([(0, .84), (.2, .42), (.46, .02), (.44, -.36), (0, -.64), (-.44, -.36), (-.46, .02), (-.2, .42)], 6), .06, .2, frost, -.04, .02, 1.04, bevel=.09)
        cut(round_([(-.3, .02), (-.22, .1), (-.16, -.04), (-.22, -.28), (-.33, -.18)], 5), .26, .03, spirit, -.06, .04, bevel=.01)
        tower(-.02, -.12, .66, .28); seal('up')
    elif w == 'mirror':
        cut([(-.09, -.5), (.09, -.5), (.12, -.86), (-.12, -.86)], .08, .16, gold, -.16, .1, bevel=.03)
        tube('mr', (-.16, .16, .06), [(0, .6), (.12, .59), (.17, .55), (.16, .49), (.09, .46), (.09, .005)], gold, seg=48, axis='Z', cap=False, smooth=50)
        disc(-.16, .16, .46, material('glass', '#3f78b4', '#2c5c96', rough=.2, bump=0, grime=0), .17)
        flake(-.16, .16, .58, spirit, .26); skull(.46, .34, .38, .3, frost); skull(-.6, -.42, .34, .3, frost); seal('slow', .46, -.42)

for w in sys.argv[sys.argv.index('--') + 1:]:
    reset()
    draw(w)
    for o in PARTS[2:] if not w.startswith('g_') else []: o.data.transform(Matrix.Diagonal((.87, .87, 1, 1)))  # nothing touches the rim
    size = (256, 256)
    studio(1.78, size, elev=89.9, az=0, clear=True)
    for o in bpy.data.objects:
        if o.type == 'LIGHT':
            o.rotation_euler = {'key': (.6, -.5, 0), 'warm': (-.9, .7, 0), 'rim': (.2, -1.1, 0)}[o.name.split('.')[0]]
            o.data.energy *= 1.25
    bpy.data.worlds['w'].node_tree.nodes['Background'].inputs[1].default_value = 1.25
    shot(os.path.join(OUT, 'p_' + w + '.png'), 40)
    PARTS.clear()
    print('ASSET', w)
