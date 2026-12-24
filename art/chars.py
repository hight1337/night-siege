"""The undead and the archer. They face -Y; limbs are tagged with their joints so the game can move them.
Usage: blender -b --factory-startup -P art/chars.py -- <name>"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

which = sys.argv[sys.argv.index('--') + 1]
reset()
C, S, PI = math.cos, math.sin, math.pi


# ---------------------------------------------------------------- shared anatomy
def bone_(name, a, b, r, mat, seg=9, bow=0.):
    """A long bone: narrow shaft, two knuckles at each end, a slight natural bow."""
    A, B = Vector(a), Vector(b)
    side = (B - A).cross(Vector((1, 0, 0)))
    side = side.normalized() if side.length > .001 else Vector((0, 1, 0))
    q = lambda t, k: (*(A.lerp(B, t) + side * bow * S(PI * t)), r * k)
    return spike(name, [q(-.02, .8), q(.03, 1.45), q(.1, 1.4), q(.2, .92), q(.5, .76), q(.8, .92), q(.9, 1.4), q(.97, 1.45), q(1.02, .8)], mat, seg, smooth=60)


def fist(h, s, mat, axis=(0, 0, 1), side=1, r=.02):
    """Fingers closed round a grip that runs along `axis`."""
    h, d = Vector(h), Vector(axis).normalized()
    f = Vector((0, -1, 0)); f = (f - d * f.dot(d)).normalized()
    n = d.cross(f)
    ball('pm', h + Vector((0, .02 * s, 0)), .042 * s, mat, 10, 1.05, 6)
    for k in range(4):
        c = h + d * ((k - 1.5) * .024 * s)
        P = [(*(c + (n * C(a) * side + f * S(a)) * (.036 * s)), r * .72 * s) for a in [math.radians(x) for x in (-25, 35, 90, 145, 195)]]
        spike('fg', P, mat, 6, smooth=60)
    c = h + d * .055 * s
    spike('th', bend([(*(c + n * .035 * s * side), r * .8 * s), (*(c + f * .04 * s), r * .8 * s), (*(c - n * .02 * s * side + f * .03 * s), r * .6 * s)], 3), mat, 6, smooth=60)


def cage(z0, z1, w, d, bone, n=5, y=0., tilt=.05, r=.017):
    """Rib cage: closed hoops that meet the spine behind and the breastbone in front."""
    for i in range(n):
        t = i / (n - 1)
        z, k = z0 + (z1 - z0) * t, .8 + .34 * S(PI * (t * .8 + .12))
        full = i > 0
        A = [math.radians(a) for a in ((-90, -40, 0, 45, 80) if full else (-52, -20, 10, 45, 80))]
        P = [(C(a) * w * k, y + S(a) * d * k, z - tilt * (1 - (S(a) + 1) / 2) * 1.6 + tilt * .4, r * (1 if j else .8)) for j, a in enumerate(A)]
        P = [(0 if full and j == 0 else x, yy, zz, rr) for j, (x, yy, zz, rr) in enumerate(P)]
        mirror(spike('rib', bend(P, 3), bone, 7, 1.35, smooth=60))
    loft('strn', [(y - d * 1.17, 0, z0 + (z1 - z0) * .55 - tilt, .012, (z1 - z0) * .3, (z1 - z0) * .32, 2), (y - d * 1.06, 0, z0 + (z1 - z0) * .55 - tilt, .024, (z1 - z0) * .42, (z1 - z0) * .4, 2.4), (y - d * .95, 0, z0 + (z1 - z0) * .55 - tilt, .012, (z1 - z0) * .36, (z1 - z0) * .36, 2)], bone, seg=12, smooth=60)


def spine(a, b, n, r, bone, spikes=True):
    A, B = Vector(a), Vector(b)
    d = (B - A).normalized()
    for i in range(n):
        p = A.lerp(B, i / (n - 1))
        o = tube('vt', (0, 0, 0), [(-r * .9, r * .6), (-r * .7, r), (0, r * .78), (r * .7, r), (r * .9, r * .6)], bone, seg=10, axis='Z', smooth=60)
        o.data.transform(Matrix.Translation(p) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4())
        if spikes:
            spike('vs', [(p.x, p.y + r * .5, p.z, r * .5), (p.x, p.y + r * 2.0, p.z - r * .5, r * .12)], bone, 5)


def pelvis(z, s, bone):
    ball('sac', (0, .035 * s, z), .05 * s, bone, 12, 1.1, 7)
    mirror(loft('ili', [(-.075 * s, .06 * s, z - .005 * s, .025 * s, .025 * s, .03 * s, 2.2), (-.045 * s, .085 * s, z + .02 * s, .06 * s, .05 * s, .055 * s, 2.3), (.02 * s, .075 * s, z + .025 * s, .07 * s, .06 * s, .06 * s, 2.3), (.06 * s, .035 * s, z + .01 * s, .03 * s, .035 * s, .035 * s, 2.1)], bone, seg=14, smooth=60))


def collar(z, s, w, bone):
    mirror(spike('clv', bend([(.004 * s, -.082 * s, z - .062 * s, .018 * s), (.05 * s, -.085 * s, z - .035 * s, .015 * s), (.12 * s, -.05 * s, z - .008 * s, .015 * s), (w * s, .0 * s, z - .008 * s, .02 * s)], 4), bone, 7, smooth=60))
    mirror(loft('scp', [(.085 * s, .115 * s, z - .06 * s, .045 * s, .055 * s, .08 * s, 2.2), (.1 * s, .115 * s, z - .06 * s, .062 * s, .07 * s, .1 * s, 2.2), (.112 * s, .115 * s, z - .06 * s, .03 * s, .04 * s, .06 * s, 2.2)], bone, seg=12, smooth=60))


def leg(bone, s, hip, x=.09, r=.03, boot=None, spread=1.18):
    """Left leg; the caller mirrors it."""
    limb_of(1, 0, hip * s)
    K = (x * spread * s, -.045 * s, hip * .53 * s)
    A = (x * spread * s, .025 * s, .07 * s)
    L = [bone_('th', (x * s, 0, hip * s), K, r * s, bone, bow=.012 * s)]
    ball_ = ball('kn', (K[0], K[1] - .012 * s, K[2]), r * 1.45 * s, bone, 10, 1, 6)
    L.append(ball_)
    knee_of(K[1], K[2])
    L += [bone_('sh', K, A, r * .86 * s, bone, bow=-.012 * s), spike('fib', [(K[0] + .022 * s, K[1] + .015 * s, K[2] - .03 * s, r * .4 * s), (A[0] + .02 * s, A[1] + .01 * s, A[2] + .03 * s, r * .4 * s)], bone, 6)]
    X = A[0]
    if boot:
        L.append(loft('bt', [(.085 * s, X, .045 * s, .035 * s, .06 * s, .045 * s, 2.4), (.02 * s, X, .05 * s, .055 * s, .085 * s, .05 * s, 2.5), (-.08 * s, X, .035 * s, .055 * s, .04 * s, .035 * s, 2.6), (-.17 * s, X + .008 * s, .028 * s, .035 * s, .02 * s, .028 * s, 2.3)], boot, seg=14, smooth=60))
    else:
        L.append(loft('hl', [(.075 * s, X, .035 * s, .022 * s, .025 * s, .03 * s, 2.2), (.02 * s, X, .045 * s, .034 * s, .035 * s, .04 * s, 2.3), (-.06 * s, X, .035 * s, .04 * s, .022 * s, .03 * s, 2.4)], bone, seg=12, smooth=60))
        for k in range(4):
            q = (k - 1.5) * .022 * s
            L.append(spike('toe', bend([(X + q * .7, -.045 * s, .036 * s, .014 * s), (X + q * 1.1, -.11 * s, .03 * s, .012 * s), (X + q * 1.4, -.17 * s + abs(q) * .5, .012 * s, .007 * s)], 2), bone, 6, smooth=60))
    o = fuse(L)
    limb_of()
    return o


def arm(side, bone, s, sh, hand, r=.026, w=.2, axis=(0, 0, 1), out=.07, back=.08):
    """side -1 is the right arm (kind 4). Returns the centre of the fist."""
    limb_of(4 if side < 0 else 3, 0, sh * s)
    a, h = Vector((side * w * s, 0, sh * s)), Vector(hand) * s
    e = (a + h) / 2 + Vector((side * out * s, back * s, -.045 * s))
    ball('shj', a, r * 1.7 * s, bone, 10, 1, 6)
    bone_('ua', a, e, r * s, bone)
    ball('el', e, r * 1.4 * s, bone, 9, 1, 6)
    knee_of(e.y, e.z)
    bone_('fa', e, h, r * .82 * s, bone)
    n = (h - e).normalized().cross(Vector((0, 0, 1))).normalized()
    spike('ul', [(*(e.lerp(h, .1) + n * .02 * s), r * .42 * s), (*(e.lerp(h, .9) + n * .016 * s), r * .42 * s)], bone, 6)
    fist(h, s, bone, axis, side)
    return h


def sword(h, L, mat, grip, guard, s=1., tilt=(0, -.35, 1), w=.05, notch=(), fuller=None):
    """Blade with a ridge, wrapped grip, curled guard and pommel. The fist closes round the origin."""
    d = Vector(tilt).normalized()
    side = d.cross(Vector((0, 1, 0))).normalized()
    n = d.cross(side)
    b0 = h + d * .085 * s
    R = [(0, .8), (.03, 1), (.2, .92), (.5, .95), (.74, 1.04), (.87, .74), (1, .03)]
    V = []
    for i, (t, k) in enumerate(R):
        p = b0 + d * L * t
        cut = .55 if i in notch else 1
        V += [p + side * w * k * s * cut, p + n * .016 * s * min(1, k * 1.2), p - side * w * k * s, p - n * .016 * s * min(1, k * 1.2)]
    F = [(3, 2, 1, 0)] + [(i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j) for i in range(len(R) - 1) for j in range(4)] + [tuple(range((len(R) - 1) * 4, len(R) * 4))]
    obj('bl', V, F, mat, smooth=20)
    if fuller:
        for q in (1, -1):
            P = [p for p in (b0 + d * L * .06, b0 + d * L * .3, b0 + d * L * .62)]
            spike('ful', [(*(p + n * q * .0135 * s), k * w * .22 * s) for p, k in zip(P, (.8, 1, .15))], fuller, 6, .45)
    tube_ = [(-.085, .017), (-.06, .021), (-.03, .017), (0, .021), (.03, .017), (.06, .021), (.085, .018)]
    o = tube('gr', (0, 0, 0), [(a * s, b * s) for a, b in tube_], grip, seg=9, axis='Z', smooth=60)
    o.data.transform(Matrix.Translation(h) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4())
    spike('gd', bend([(*(b0 - side * .125 * s + d * .03 * s), .012 * s), (*(b0 - side * .07 * s), .021 * s), (*b0, .026 * s), (*(b0 + side * .07 * s), .021 * s), (*(b0 + side * .125 * s + d * .03 * s), .012 * s)], 3), guard, 8, smooth=60)
    ball('pml', h - d * .105 * s, .03 * s, guard, 10, 1, 6)


def gown(rows, mat, n=40, folds=7, deep=.1, tear=.0, seed=1, inner=.06, name='gn', top=True, phase=0., front=None):
    """One closed garment. rows run from top to bottom: (z, half width, half depth, y). Folds deepen downwards, the hem is torn."""
    rnd = random.Random(seed)
    z0, z1 = rows[0][0], rows[-1][0]
    rag, v = [], 0
    for i in range(n):
        v = v * .3 + rnd.uniform(-1, 1) * .7
        rag.append(tear * (.5 + .5 * v) * (1 if i % 2 else .35))
    R = [tuple(.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3) for j in range(4))
         for i in range(len(rows) - 1) for a, b, c, d in [(rows[max(0, i - 1)], rows[i], rows[i + 1], rows[min(len(rows) - 1, i + 2)])] for t in (0, .34, .67)] + [rows[-1]]
    V, F = [], []

    def ring(z, a, b, y, k, i, hem):
        t = 2 * PI * i / n
        q = (z0 - z) / max(.001, z0 - z1)
        f = 1 + deep * q ** .8 * (S(t * folds + phase + q * .9) * .75 + S(t * folds * .5 + 1.3) * .3)
        zz = z - (rag[i] if hem else rag[i] * max(0, q - .7) * 1.4)
        return (C(t) * a * f * k, y + S(t) * b * f * k, zz)
    for m, (z, a, b, y) in enumerate(R):
        V += [ring(z, a, b, y, 1, i, m == len(R) - 1) for i in range(n)]
    for m, (z, a, b, y) in reversed(list(enumerate(R[1:], 1))):
        V += [ring(z, a, b, y, 1 - inner, i, m == len(R) - 1) for i in range(n)]
    m = len(V) // n
    for r in range(m - 1):
        for i in range(n):
            j = (i + 1) % n
            F.append((r * n + i, r * n + j, (r + 1) * n + j, (r + 1) * n + i))
    F += [tuple(range(n)), tuple(range((m - 1) * n, m * n))]
    return obj(name, V, F, mat, smooth=75)


def strip(P, mat, th=.012, name='st', wave=0.):
    """A band of cloth: rows of (left point, right point)."""
    V, F, m = [], [], 5
    for r, (a, b) in enumerate(P):
        a, b = Vector(a), Vector(b)
        for i in range(m):
            p = a.lerp(b, i / (m - 1))
            V.append(p + Vector((0, wave * S(i * 2.1 + r * .8), 0)))
    n = len(V)
    V += [Vector(v) + Vector((0, th, 0)) for v in V]
    for r in range(len(P) - 1):
        for i in range(m - 1):
            f = (r * m + i, r * m + i + 1, (r + 1) * m + i + 1, (r + 1) * m + i)
            F += [f, tuple(n + j for j in f[::-1])]
    e = [i for i in range(m)] + [(r + 1) * m - 1 for r in range(1, len(P))] + [(len(P) - 1) * m + i for i in range(m - 2, -1, -1)] + [r * m for r in range(len(P) - 2, 0, -1)]
    F += [(e[k], n + e[k], n + e[(k + 1) % len(e)], e[(k + 1) % len(e)]) for k in range(len(e))]
    return obj(name, V, F, mat, smooth=70)


def smooth_rows(rows, n=3):
    return bend(rows, n)


def chain(pts, mat, r=.03, th=.009, n=None):
    """Interlocked links along a path."""
    P = [Vector(p) for p in pts]
    L = [(b - a).length for a, b in zip(P, P[1:])]
    n = n or max(2, int(sum(L) / (r * 1.75)))

    def at(d):
        for a, b, l in zip(P, P[1:], L):
            if d <= l:
                return a.lerp(b, d / max(l, 1e-5))
            d -= l
        return P[-1].copy()
    for k in range(n):
        p, q = at(sum(L) * (k + .5) / n), at(min(sum(L), sum(L) * (k + .9) / n)) - at(max(0, sum(L) * (k + .1) / n))
        o = tube('lk', (0, 0, 0), [(-th, r - th), (0, r), (th, r - th), (0, r - th * 2)], mat, seg=12, axis='X', cap=False, smooth=60)
        # close the ring's cross-section
        me = o.data
        sc = Matrix.Scale(1.45, 4, (0, 0, 1))
        me.transform(Matrix.Translation(p) @ q.to_track_quat('Z', 'Y').to_matrix().to_4x4() @ Matrix.Rotation(PI / 2 * (k % 2) + .3, 4, 'Z') @ sc)


# ---------------------------------------------------------------- creatures
def bones():
    """Rank and file: rattling, hunched, with whatever weapon it was buried with."""
    bone, rust, rag, dark, soul, wood, iron = mats('bone', 'rust', 'rag', 'dark', 'soul', 'dwood', 'iron')
    pelvis(.5, .86, bone)
    spine((0, .04, .53), (0, .045, .92), 8, .03, bone)
    cage(.65, .865, .145, .11, bone, 5, .005)
    collar(.9, 1, .185, bone)
    mirror(leg(bone, 1, .49), 2)
    limb_of(5, .03, .94)
    spine((0, .04, .93), (0, .015, 1.03), 3, .026, bone, False)
    skull(1.17, -.03, 1.12, bone, dark, soul, lb=(5, .03, .94))
    # what is left of a helmet: a rusty band with two ribs over the crown, so the bare skull shows from above
    limb_of(5, .03, .94)
    X, Y, cy, z0, top = .228, .24, .03, 1.245, 1.428
    o = tube('band', (0, 0, 0), [(-.03, .97), (-.026, 1.03), (.026, 1.01), (.03, .95)], rust, seg=28, axis='Z', smooth=50)
    o.data.transform(Matrix.Translation((0, cy, z0)) @ Matrix.Diagonal((X, Y, 1, 1)))
    arc = lambda u, x, y: (x * C(u), cy + y * C(u), z0 + (top - z0) * S(u) ** .75)
    for x, y in ((X, 0), (0, Y)):
        N = 15
        spike('rib', [arc(PI * k / N, x, y) + (.021,) for k in range(N + 1)], rust, 7, smooth=60)
    ball('kn', (0, cy, top + .012), .036, rust, 12, .7, 7)
    spike('nas', [(0, cy - Y - .004, z0 + .01, .026), (0, cy - Y - .022, z0 - .06, .024), (0, cy - Y - .03, z0 - .115, .012)], rust, 6)
    for k in range(10):
        a = PI / 5 * k + .31
        ball('rvt', (C(a) * X * 1.02, cy + S(a) * Y * 1.02, z0), .012, iron, 6, 1, 4)
    limb_of(6, 0, .55)
    gown([(.565, .125, .1, .01), (.5, .15, .12, .01), (.4, .17, .14, .0), (.31, .185, .155, .0)], rag, 34, 6, .12, .13, 3)
    limb_of()
    tube('blt', (0, .015, .545), [(-.022, .124), (-.016, .137), (.016, .135), (.022, .122)], wood, seg=20, axis='Z').data.transform(Matrix.Translation((0, .015, 0)) @ Matrix.Scale(.8, 4, (0, 1, 0)) @ Matrix.Translation((0, -.015, 0)))
    box('bkl', (0, -.098, .545), (.055, .02, .05), rust, bevel=.008)
    ax = (-.2, -.6, .8)
    h = arm(-1, bone, 1, .89, (-.29, -.2, .62), axis=ax)
    sword(h, .5, rust, wood, rust, 1, ax, .044, notch=(3,))
    h = arm(1, bone, 1, .89, (.27, -.2, .66), axis=(1, 0, 0))
    # round shield: planks, rim, boss, one bite missing
    q = Matrix.Translation((.285, -.262, .66)) @ Matrix.Rotation(math.radians(90), 4, 'X') @ Matrix.Rotation(math.radians(12), 4, 'Y')
    for k in range(5):
        x = (k - 2) * .078
        y = math.sqrt(max(0, .2 ** 2 - x * x)) + .004
        cut = .1 if k == 4 else 0
        P = [(x - .037, -y + .012), (x + .037, -y + .012), (x + .037, y - .012 - cut), (x, y - cut * .4), (x - .037, y - .012)]
        plate('pl', P, 0, .032, wood, bevel=.006).data.transform(q)
    A = [math.radians(a) for a in range(78, 78 + 325, 18)]
    spike('rim', [(C(a) * .205, S(a) * .205, 0, .017) for a in A], rust, 7, smooth=60).data.transform(q)
    tube('bos', (0, 0, 0), [(.014, .085), (.022, .082), (.03, .058), (.062, .045), (.075, .001)], rust, seg=16, axis='Z', cap=False, smooth=60).data.transform(q)
    for k in range(6):
        ball('rv', q @ Vector((C(k * PI / 3 + .3) * .07, S(k * PI / 3 + .3) * .07, .026)), .009, iron, 6, 1, 4)
    limb_of()
    return 1024, 1.6


def hound():
    """Bone hound: four free legs, whipping tail. Kinds: 1 2 front pair, 3 4 hind pair, 5 head, 6 tail."""
    bone, dark, soul, rag, iron, rust = mats('bone', 'dark', 'soul', 'rag', 'iron', 'rust')
    P = bend([(0, .43, .52, 0), (0, .25, .6, 0), (0, .02, .57, 0), (0, -.2, .6, 0), (0, -.33, .69, 0)], 4)
    for i, p in enumerate(P):
        a, b = Vector(P[max(0, i - 1)][:3]), Vector(P[min(len(P) - 1, i + 1)][:3])
        o = tube('v', (0, 0, 0), [(-.032, .022), (-.022, .036), (0, .029), (.022, .036), (.032, .022)], bone, seg=9, axis='Z', smooth=60)
        o.data.transform(Matrix.Translation(p[:3]) @ (b - a).to_track_quat('Z', 'Y').to_matrix().to_4x4())
        spike('vs', [(0, p[1], p[2] + .015, .017), (0, p[1] + .035, p[2] + .1 + .035 * S(i / 16 * PI), .004)], bone, 5)
    for i in range(6):
        y, k = -.23 + i * .078, .82 + .3 * S(PI * (i + 1) / 7) - .03 * i
        A = [math.radians(a) for a in (82, 35, -10, -55, -88 if i < 4 else -40)]
        mirror(spike('rb', bend([(C(a) * .125 * k, y + .03 * (1 - S(a)) * .7, .46 + S(a) * .135 * k, .015) for a in A], 3), bone, 7, 1.4, smooth=60))
    spike('ster', bend([(0, -.21, .33, .012), (0, -.1, .305, .024), (0, .05, .32, .018), (0, .12, .345, .006)], 3), bone, 8, smooth=60)
    mirror(loft('hip', [(.29, .05, .55, .02, .03, .03, 2.2), (.36, .075, .545, .045, .055, .06, 2.3), (.44, .07, .52, .045, .045, .06, 2.3), (.5, .04, .49, .02, .02, .03, 2.1)], bone, seg=12, smooth=60))
    mirror(loft('bld', [(-.32, .1, .52, .014, .03, .05, 2.2), (-.24, .118, .54, .026, .08, .1, 2.3), (-.16, .115, .56, .022, .07, .07, 2.3), (-.1, .1, .57, .01, .02, .03, 2.1)], bone, seg=12, smooth=60))
    # spiked collar still on the neck
    o = tube('cl', (0, 0, 0), [(-.03, .062), (-.024, .074), (.024, .074), (.03, .062)], rust, seg=16, axis='Z', cap=False)
    q = Matrix.Translation((0, -.28, .655)) @ Vector((0, -.62, .78)).to_track_quat('Z', 'Y').to_matrix().to_4x4()
    o.data.transform(q)
    for k in range(8):
        a = k * PI / 4
        spike('cs', [(*(q @ Vector((C(a) * .066, S(a) * .066, 0))), .017), (*(q @ Vector((C(a) * .13, S(a) * .13, 0))), .002)], iron, 6)
    limb_of(5, -.33, .69)
    first = len(PARTS)
    sk = loft('sk', [(-.33, 0, .745, .045, .045, .05, 2.1), (-.38, 0, .76, .085, .08, .075, 2.2), (-.46, 0, .765, .1, .085, .075, 2.3), (-.54, 0, .75, .085, .07, .06, 2.4), (-.62, 0, .72, .058, .052, .045, 2.4), (-.74, 0, .7, .045, .042, .035, 2.4), (-.82, 0, .69, .036, .03, .028, 2.3), (-.85, 0, .685, .018, .014, .016, 2)], bone, seg=22, smooth=60)
    carve(sk, *[ball('c', (sx * .078, -.548, .772), .036, dark, 12, 1, 7) for sx in (-1, 1)], spike('n', [(0, -.87, .71, .012), (0, -.8, .728, .02), (0, -.74, .74, .006)], dark, 5))
    mirror(ball('ey', (.066, -.54, .772), .02, soul, 9, 1, 6))
    mirror(spike('brw', bend([(.03, -.6, .775, .012), (.075, -.555, .815, .018), (.105, -.49, .8, .014), (.1, -.43, .77, .006)], 3), bone, 7, smooth=60))
    mirror(spike('zyg', bend([(.05, -.64, .7, .012), (.095, -.55, .725, .015), (.098, -.45, .725, .012)], 3), bone, 6, smooth=60))
    spike('jw', bend([(-.075, -.42, .69, .014), (-.07, -.5, .635, .02), (-.035, -.68, .612, .017), (0, -.81, .622, .02), (.035, -.68, .612, .017), (.07, -.5, .635, .02), (.075, -.42, .69, .014)], 3), bone, 7, smooth=60)
    for i in range(5):
        y = -.6 - i * .05
        w = .05 - i * .006
        L = .05 if i == 3 else .032
        mirror(spike('tt', [(w, y, .68, .011), (w + .002, y - .004, .68 - L, .002)], bone, 5))
        if i < 4:
            mirror(spike('tb', [(w - .012, y - .025, .62, .01), (w - .01, y - .028, .655, .002)], bone, 5))
    mirror(spike('ear', bend([(.06, -.42, .82, .026), (.095, -.37, .88, .018), (.125, -.31, .9, .003)], 2), bone, 6, smooth=60))
    for kind, y, front in ((1, -.23, True), (3, .39, False)):
        limb_of(kind, y, .52)
        if front:
            K, A = (.135, -.18, .3), (.135, -.235, .06)
        else:
            K, A = (.135, .31, .31), (.135, .45, .16)
        L = [ball('j', (.115, y, .515), .036, bone, 9, 1, 6), bone_('a', (.115, y, .515), K, .025, bone), ball('k', K, .032, bone, 9, 1, 6)]
        knee_of(K[1], K[2])
        L.append(bone_('b', K, A, .02, bone))
        F = A
        if not front:
            F = (.135, .4, .05)
            L += [ball('hk', A, .025, bone, 8, 1, 5), bone_('c', A, F, .017, bone)]
        L.append(ball('pw', (F[0], F[1] - .015, .042), .034, bone, 10, .8, 6))
        for t in (-1, 0, 1):
            L.append(spike('cw', bend([(F[0] + t * .018, F[1] - .03, .04, .014), (F[0] + t * .026, F[1] - .075, .032, .011), (F[0] + t * .03, F[1] - .115, .008, .002)], 2), bone, 6, smooth=60))
        mirror(fuse(L), kind + 1)
    limb_of(6, .46, .53)
    T = bend([(0, .45, .52, .024), (0, .56, .57, .02), (0, .68, .68, .015), (0, .78, .82, .01), (0, .83, .94, .004)], 3)
    spike('tl', T, bone, 8, smooth=60)
    for p in T[1:-2:2]:
        ball('tj', p[:3], p[3] * 1.5, bone, 8, .9, 5)
    limb_of()
    return 1024, 1.6


def knight():
    """Hollow plate armour: broad, slow, every plate overlapping the next."""
    steel, iron, soul, crim, dark, wood, gold, blue = mats('steel', 'iron', 'soul', 'crimson', 'dark', 'dwood', 'gold', 'rag')
    # mail under everything, so no gap ever shows daylight
    tube('ml', (0, 0, 0), [(.5, .15), (.6, .185), (.78, .17), (.95, .19), (1.05, .12), (1.12, .1)], dark, seg=20, axis='Z').data.transform(Matrix.Scale(.78, 4, (0, 1, 0)))
    loft('br', [(-.205, 0, .87, .05, .1, .1, 2.2), (-.185, 0, .87, .13, .14, .14, 2.3), (-.12, 0, .865, .205, .185, .175, 2.4), (.0, 0, .87, .24, .195, .185, 2.6), (.11, 0, .87, .21, .19, .18, 2.5), (.17, 0, .87, .12, .14, .14, 2.3)], steel, seg=30, smooth=60)
    spike('rid', bend([(0, -.17, .7, .008), (0, -.205, .8, .014), (0, -.215, .9, .016), (0, -.17, 1.04, .008)], 3), steel, 8, smooth=60)
    for sx in (-1, 1):
        spike('rl', bend([(sx * .05, -.155, 1.045, .012), (sx * .12, -.165, .985, .012), (sx * .195, -.11, .96, .01)], 3), gold, 7, smooth=60)
    tube('wst', (0, 0, .69), [(-.03, .18), (-.02, .205), (.02, .205), (.03, .18)], wood, seg=26, axis='Z')
    box('bk', (0, -.205, .69), (.07, .025, .06), gold, bevel=.01)
    # lames of the skirt, each tucked under the one above
    for k in range(3):
        z = .67 - k * .062
        tube('las', (0, 0, z), [(.012, .185 + k * .013), (0, .2 + k * .014), (-.06, .222 + k * .016), (-.068, .218 + k * .016), (-.06, .205 + k * .015)], steel if k % 2 == 0 else iron, seg=26, axis='Z', cap=False, smooth=50)
    limb_of(6, 0, .56)
    gown([(.56, .2, .185, 0), (.46, .225, .205, 0), (.36, .24, .22, 0), (.29, .25, .23, 0)], crim, 40, 8, .09, .07, 4)
    # legs
    limb_of(1, 0, .52)
    L = [tube('cu', (.115, 0, 0), [(.55, .08), (.5, .098), (.38, .09), (.33, .07)], steel, seg=18, axis='Z', smooth=60)]
    ball_ = [ball('kc', (.115, -.03, .32), .078, iron, 14, 1, 8), spike('kf', [(.115, -.09, .32, .045), (.115, -.13, .325, .004)], steel, 8)]
    L += ball_
    knee_of(-.02, .32)
    L += [tube('gr', (.115, .0, 0), [(.3, .062), (.26, .083), (.16, .086), (.09, .07), (.06, .078)], steel, seg=18, axis='Z', smooth=60),
          spike('gdr', bend([(.115, -.075, .27, .01), (.115, -.092, .19, .013), (.115, -.076, .1, .009)], 3), iron, 7, smooth=60),
          loft('sb', [(.1, .115, .04, .035, .045, .04, 2.4), (.05, .115, .05, .068, .065, .05, 2.5), (-.06, .118, .045, .075, .05, .045, 2.6), (-.15, .124, .035, .058, .028, .035, 2.5), (-.215, .13, .025, .012, .008, .02, 2)], iron, seg=18, smooth=60)]
    for t in range(3):
        L.append(spike('sl', bend([(.062 + t * .004, -.03 - t * .05, .02, .006), (.075 + t * .004, -.035 - t * .05, .072 - t * .009, .008), (.12, -.04 - t * .05, .097 - t * .015, .009), (.165 - t * .003, -.035 - t * .05, .072 - t * .009, .008), (.18 - t * .004, -.03 - t * .05, .02, .006)], 3), steel, 7, smooth=60))
    mirror(fuse(L), 2)
    # great helm: the slit is a real opening with the glow deep inside
    limb_of(5, 0, 1.06)
    tube('gor', (0, 0, 1.04), [(0, .17), (.03, .165), (.075, .128), (.1, .12), (.12, .128)], iron, seg=24, axis='Z', cap=False, smooth=50)
    hl = tube('hl', (0, -.01, 1.12), [(0, .12), (.01, .142), (.1, .163), (.2, .168), (.3, .14), (.355, .08), (.375, .001)], steel, seg=30, axis='Z', smooth=50)
    carve(hl, box('c1', (0, -.17, 1.302), (.24, .14, .034), dark), *[tube('h', (sx * (.035 + .032 * (k % 3)), -.17, 1.17 + .032 * (k // 3) + .016 * (k % 3 == 1)), [(-.05, .0085), (.05, .0085)], dark, seg=7) for sx in (-1, 1) for k in range(6)])
    mirror(ball('ey', (.056, -.115, 1.302), .025, soul, 10, 1.4, 6))
    A = [math.radians(a) for a in range(-150, -29, 12)]
    for z, r in ((1.33, .172), (1.272, .173)):
        spike('bd', [(C(a) * r, -.01 + S(a) * r, z, .009) for a in A], gold, 6, smooth=60)
    spike('nsl', bend([(0, -.165, 1.14, .007), (0, -.183, 1.22, .011), (0, -.184, 1.33, .013), (0, -.15, 1.43, .01), (0, -.06, 1.485, .008), (0, .05, 1.47, .006)], 3), gold, 7, smooth=60)
    # full horsehair crest: many locks, one flowing shape
    tube('ph', (0, .015, 1.485), [(-.02, .035), (.02, .03), (.045, .02)], gold, seg=12, axis='Z')
    rnd = random.Random(5)
    for k in range(17):
        u = (k % 5 - 2) * .013 + rnd.uniform(-.006, .006)
        v = (k // 5) * .035
        spike('hr', bend([(u, .015 + v * .2, 1.51, .014), (u * 1.6, .05 + v, 1.6 - v * .35, .027), (u * 2.2, .17 + v, 1.6 - v * .7, .027), (u * 2.6, .28 + v * .6, 1.49 - v, .02), (u * 3.0, .335 + v * .3, 1.35 - v + rnd.uniform(-.04, .03), .003)], 3), crim, 7, smooth=80)
    for side, kind in ((1, 3), (-1, 4)):
        limb_of(kind, 0, 1.0)
        for t in range(3):
            o = tube('pl', (0, 0, 0), [(-.055 + t * .0, .148 - t * .004), (-.045, .158 - t * .004), (.02, .14), (.075, .09), (.095, .001)] if t == 0 else [(-.065, .13 - t * .006), (-.055, .14 - t * .006), (-.01, .13 - t * .006)], steel if t != 1 else iron, seg=22, axis='Z', cap=False, smooth=60)
            M0 = Matrix.Translation((side * (.26 + t * .028), 0, 1.02 - t * .05)) @ Matrix.Rotation(math.radians(side * (24 + t * 6)), 4, 'Y')
            o.data.transform(M0)
            if t == 0:
                tube('pg', (0, 0, -.045), [(-.008, .156), (0, .166), (.008, .156)], gold, seg=26, axis='Z', cap=False, smooth=60).data.transform(M0)
        a, e, h = Vector((side * .29, 0, .96)), Vector((side * .345, .05, .77)), Vector((side * .3, -.19, .69))
        spike('ua', [(*a, .062), (*a.lerp(e, .5), .066), (*e, .056)], iron, 14, smooth=60)
        ball('ec', e, .068, steel, 12, 1, 7)
        spike('esp', [(*(e + Vector((side * .03, .04, 0))), .03), (*(e + Vector((side * .075, .085, .01))), .004)], steel, 7)
        knee_of(e.y, e.z)
        spike('fa', [(*e.lerp(h, .1), .05), (*e.lerp(h, .4), .062), (*e.lerp(h, .8), .064), (*e.lerp(h, .86), .072), (*e.lerp(h, .92), .055)], steel, 14, smooth=50)
        fist(h, 1.35, iron, (1, 0, 0) if side > 0 else (-.1, -.45, .9), side)
        if side > 0:
            q = Matrix.Translation((.33, -.268, .68)) @ Matrix.Rotation(math.radians(8), 4, 'Z') @ Matrix.Rotation(math.radians(90), 4, 'X')
            n = 9
            X = lambda v: .2 if v > -.1 else .2 * math.sqrt(max(0, 1 - ((-.1 - v) / .34) ** 2))
            rows = [.32 - .76 * r / 13 for r in range(14)]
            for grow, dz, m_, th in ((1.0, .004, crim, .016), (1.1, -.018, iron, .022)):
                V, F = [], []
                for sgn in (1, -1):
                    for r, v in enumerate(rows):
                        v2 = v * (1.055 if grow > 1 else 1)
                        for i in range(n):
                            u = (i / (n - 1) * 2 - 1)
                            w = max(X(max(v, -.438)), .004) * grow
                            top = .045 * (1 - abs(u)) if r == 0 else 0
                            V.append((u * w, v2 + top, dz + .05 * (1 - u * u) + sgn * th / 2))
                N = len(rows) * n
                for r in range(len(rows) - 1):
                    for i in range(n - 1):
                        f = (r * n + i, r * n + i + 1, (r + 1) * n + i + 1, (r + 1) * n + i)
                        F += [f, tuple(N + j for j in f[::-1])]
                ed = list(range(n)) + [(r + 1) * n - 1 for r in range(1, len(rows))] + [N - 1 - i for i in range(1, n)] + [r * n for r in range(len(rows) - 2, 0, -1)]
                F += [(ed[k], N + ed[k], N + ed[(k + 1) % len(ed)], ed[(k + 1) % len(ed)]) for k in range(len(ed))]
                obj('shd', V, F, m_, smooth=45).data.transform(q)
            z = .064
            spike('cv', [(0, .27, z, .011), (0, .1, z + .002, .018), (0, -.32, z - .002, .009)], gold, 7, .6).data.transform(q)
            spike('ch', [(-.15, .1, .034, .008), (-.07, .1, .058, .015), (0, .1, .065, .018), (.07, .1, .058, .015), (.15, .1, .034, .008)], gold, 7, .6).data.transform(q)
            ball('bs', q @ Vector((0, .1, .068)), .034, gold, 12, 1, 7)
            for r in range(3):
                for sx in (-1, 1):
                    ball('rv', q @ Vector((sx * .172, .24 - r * .16, .026)), .012, gold, 7, 1, 4)
        else:
            d = Vector((-.1, -.45, .9)).normalized()
            spike('mh', [(*(h - d * .2), .018), (*(h - d * .18), .026), (*(h - d * .15), .018), (*(h + d * .42), .018)], wood, 9, smooth=60)
            m = h + d * .5
            K = Matrix.Translation(m) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
            tube('mc', (0, 0, 0), [(-.1, .02), (-.085, .036), (-.07, .026), (.07, .032), (.085, .042), (.1, .02), (.15, .001)], iron, seg=14, axis='Z', cap=False, smooth=50).data.transform(K)
            for k in range(7):
                P = [(.022, -.07), (.07, -.045), (.108, .0), (.07, .05), (.022, .075)]
                o = plate('fl', P, 0, .014, steel, bevel=.004)
                o.data.transform(K @ Matrix.Rotation(2 * PI * k / 7, 4, 'Z') @ Matrix.Rotation(PI / 2, 4, 'X'))
    limb_of()
    return 1024, 2.


def ghost():
    """A drowned bride of a thing: long shroud, hollow face, chains wound round it."""
    robe = material('shroud', '#8fd6cc', '#3f8790', rough=.75, grime=.55, bump=.22, bump_scale=18, emit='#3fd8c8', emit_fn=lambda g, co, f, ao: g.m('MULTIPLY', g.m('MULTIPLY_ADD', g.step(g.sep(co)[2], .1, 1.2), .22, .05), ao))
    dark, soul, iron = mats('dark', 'soul', 'iron')
    pale = material('palebone', '#cfe8da', '#94b8ac', rough=.6, grime=.8, bump=.12, emit='#3fd8c8', emit_fn=lambda g, co, f, ao: .05)
    limb_of(6, 0, 1.0)
    cloth = gown([(1.04, .1, .09, -.01), (.98, .19, .13, -.005), (.88, .2, .15, 0), (.7, .185, .16, .02), (.5, .21, .19, .05), (.32, .23, .21, .1), (.17, .21, .19, .17), (.08, .16, .14, .24)], robe, 52, 8, .2, .22, 7, .05)
    limb_of(5, 0, 1.03)
    # hood: an open cowl over a hollow face
    n, rows = 28, smooth_rows([(-.175, 1.205, .118, .155), (-.185, 1.215, .15, .19), (-.12, 1.225, .182, .218), (-.02, 1.23, .195, .222), (.08, 1.21, .172, .195), (.16, 1.16, .115, .14), (.23, 1.08, .055, .07), (.27, 1.0, .012, .015)])
    V, F = [], []
    for y, z, w, h in rows:
        for i in range(n):
            a = 2 * PI * i / n
            V.append((C(a) * w, y + .035 * S(a) * (1 if y < -.1 else 0) * -1, z + S(a) * h * (1 if S(a) > 0 else .95)))
    m = len(rows)
    inner = [(-.17, 1.205, .108, .145), (-.09, 1.2, .118, .15), (-.03, 1.2, .09, .12)]
    for y, z, w, h in inner:
        for i in range(n):
            a = 2 * PI * i / n
            V.append((C(a) * w, y - .035 * S(a) * (1 if y < -.1 else 0), z + S(a) * h * (1 if S(a) > 0 else .95)))
    q = lambda r0, r1: [(r0 * n + i, r0 * n + (i + 1) % n, r1 * n + (i + 1) % n, r1 * n + i) for i in range(n)]
    for r in range(m - 1):
        F += q(r, r + 1)
    F += q(0, m) + q(m, m + 1) + q(m + 1, m + 2) + [tuple(range((m - 1) * n, m * n)), tuple(range((m + 2) * n, (m + 3) * n))]
    obj('hd', V, F, robe, smooth=70)
    # long hollow mask of a face, set well inside the cowl
    fc = loft('fc', [(-.16, 0, 1.195, .035, .06, .07, 2.1), (-.145, 0, 1.2, .07, .1, .11, 2.2), (-.1, 0, 1.2, .092, .125, .135, 2.3), (-.04, 0, 1.2, .08, .11, .12, 2.2)], pale, seg=22, smooth=60)
    carve(fc, *[loft('c', [(-.2, sx * .037, 1.215, .022, .034, .022, 2), (-.09, sx * .037, 1.215, .022, .034, .022, 2)], dark, seg=12) for sx in (-1, 1)], loft('mo', [(-.2, 0, 1.12, .021, .036, .036, 2), (-.09, 0, 1.12, .021, .036, .036, 2)], dark, seg=14))
    mirror(ball('ey', (.037, -.118, 1.217), .017, soul, 10, 1.3, 6))
    for sx, kind in ((1, 3), (-1, 4)):
        limb_of(kind, 0, .95)
        # sleeve: flows out of the shoulder, opens wide and hangs
        n2, P = 22, [(sx * .1, .0, .93, .085, .085, 0), (sx * .19, -.02, .915, .085, .09, 0), (sx * .265, -.12, .885, .08, .095, 0), (sx * .285, -.24, .87, .09, .13, .3), (sx * .285, -.33, .87, .105, .19, .7)]
        V, F = [], []
        P2 = P + [(sx * .285, -.315, .87, .088, .16, .7), (sx * .285, -.22, .88, .06, .07, .2)]
        for x, y, z, w, h, sag in P2:
            for i in range(n2):
                a = 2 * PI * i / n2
                s_ = S(a)
                V.append((x + C(a) * w, y + (.05 * (S(a * 3)) * sag if s_ < 0 else 0), z + (s_ * h * .55 if s_ > 0 else s_ * h * (1 + sag * (1 + .35 * S(i * 2.4))))))
        for r in range(len(P2) - 1):
            F += [(r * n2 + i, r * n2 + (i + 1) % n2, (r + 1) * n2 + (i + 1) % n2, (r + 1) * n2 + i) for i in range(n2)]
        F += [tuple(range(n2)), tuple(range((len(P2) - 1) * n2, len(P2) * n2))]
        obj('sl', V, F, robe, smooth=75)
        knee_of(-.2, .88)
        bone_('wr', (sx * .285, -.2, .885), (sx * .285, -.375, .89), .021, pale)
        ball('pm', (sx * .285, -.39, .89), .032, pale, 10, .8, 6)
        for k in range(4):
            u = (k - 1.5) * .02
            spike('fg', bend([(sx * .285 + u, -.4, .892, .012), (sx * .285 + u * 1.7, -.465, .905, .012), (sx * .285 + u * 2.0, -.525, .875, .009), (sx * .285 + u * 2.1, -.55, .835, .002)], 3), pale, 7, smooth=60)
        spike('th', bend([(sx * .255, -.385, .885, .012), (sx * .225, -.43, .875, .011), (sx * .225, -.465, .845, .003)], 3), pale, 6, smooth=60)
    limb_of(6, 0, 1.0)
    # one chain wound twice round the body, its end trailing with an open shackle
    W = []
    for k in range(64):
        a, t = -PI / 2 + k * .215, k / 63
        z = .88 - .36 * t
        o_ = Vector((C(a), S(a), 0))
        ok, q_, nn, _ = cloth.ray_cast(Vector((0, .02 + .06 * t, z)) + o_ * .6, -o_)
        W.append(q_ + o_ * .012)
    # folds are bridged, not followed into their depth
    for _ in range(3):
        W = [W[0]] + [b.lerp((a + c) / 2, .5) + Vector((b.x, b.y - .04, 0)).normalized() * .002 for a, b, c in zip(W, W[1:], W[2:])] + [W[-1]]
    chain(W, iron, .026, .0075)
    # a padlock holds the first turn, the last one hangs loose
    p = W[0]
    box('lk', (p.x, p.y - .012, p.z - .055), (.062, .034, .058), iron, bevel=.01)
    spike('sk', bend([(p.x + C(t) * .02, p.y - .012, p.z - .028 + S(t) * .034, .007) for t in (0, PI / 4, PI / 2, PI * .75, PI)], 2), iron, 7, smooth=60)
    ball('kh', (p.x, p.y - .031, p.z - .052), .009, dark, 8, 1, 5)
    p = W[-1]
    chain([(p.x, p.y - .004, p.z), (p.x + .01, p.y - .012, p.z - .07), (p.x + .012, p.y - .012, p.z - .15)], iron, .026, .0075)
    limb_of()
    return 1024, 1.8


def brute():
    """Sewn together from several men: hunched, one huge arm, a gut full of green light."""
    fl, bone, iron, dark, soul, rag, wood, rust = mats('flesh', 'bone', 'iron', 'dark', 'soul', 'rag', 'dwood', 'rust')
    gut = glow('gut', '#8dff5a', '#0a2005', 9)
    body = loft('b', [(-.4, 0, .7, .1, .12, .14, 2.1), (-.36, 0, .72, .24, .24, .26, 2.2), (-.26, 0, .75, .345, .34, .33, 2.3), (-.1, 0, .79, .415, .4, .36, 2.4), (.08, 0, .83, .41, .4, .35, 2.4), (.22, 0, .84, .33, .33, .28, 2.3), (.33, 0, .84, .17, .18, .14, 2.1)], fl, seg=36, smooth=70)
    trap = loft('tr', [(-.34, 0, 1.0, .1, .06, .1, 2.2), (-.24, 0, 1.03, .25, .11, .14, 2.3), (-.05, 0, 1.07, .37, .14, .18, 2.4), (.13, 0, 1.04, .33, .14, .16, 2.3), (.27, 0, .97, .16, .1, .12, 2.1)], fl, seg=28, smooth=70)
    # wound in the belly: a real cavity, ribs grown across it
    carve(body, ball('cv', (0, -.4, .64), .2, dark, 20, 1.05, 12))
    ball('gt', (0, -.27, .63), .13, gut, 18, 1.15, 10)
    for k in range(4):
        z = .52 + k * .078
        w = .19 - .02 * abs(k - 1.5)
        pts = [Vector((-w, -.2, z + .02)), Vector((-w * .55, -.4, z)), Vector((0, -.45, z - .008)), Vector((w * .55, -.4, z)), Vector((w, -.2, z + .02))]
        spike('rb', bend([(*p, r) for p, r in zip(pts, (.02, .024, .018, .024, .02))], 3), bone, 9, smooth=60)
    # seams lie on the skin
    def seam(o, a, b, n=7):
        A, B = Vector(a), Vector(b)
        P = [A.lerp(B, k / n) for k in range(n + 1)]
        sew(o, P, dark, .009, .001, 3)
        d = (B - A).normalized()
        for k in range(1, n):
            ok, q, nn, _ = o.closest_point_on_mesh(P[k])
            t = nn.cross(d).normalized()
            sew(o, [q + t * .042 + d * .008, q - t * .042 - d * .008], rag, .0085, .004, 5)
    seam(body, (.14, -.4, .98), (.42, -.05, .66)); seam(body, (-.42, -.1, .9), (-.3, .2, .6)); seam(trap, (-.05, -.25, 1.2), (-.12, .25, 1.15), 9); seam(body, (.05, .4, 1.05), (.1, .4, .65), 8)
    # bone plates broken through the back
    for k, (x, y, z, l) in enumerate(((0, .1, 1.17, .26), (.13, .13, 1.12, .19), (-.13, .13, 1.12, .2), (0, .24, 1.03, .22))):
        spike('bp', bend([(x * .8, y - .02, z - .05, .05), (x, y + .05, z + l * .45, .035), (x * 1.15, y + .13, z + l, .003)], 3), bone, 8, smooth=60)
    limb_of(5, -.3, 1.02)
    spike('nk', [(0, -.2, .98, .15), (0, -.33, 1.02, .125), (0, -.42, 1.05, .09)], fl, 16, smooth=70)
    skull(1.13, -.44, .82, bone, dark, soul, lb=(5, -.3, 1.02))
    limb_of(5, -.3, 1.02)
    # iron band riveted round the head
    q = Matrix.Translation((0, -.42, 1.24)) @ Matrix.Rotation(math.radians(-8), 4, 'X')
    tube('bnd', (0, 0, 0), [(-.018, .158), (-.012, .172), (.016, .166), (.02, .15)], rust, seg=24, axis='Z', cap=False, smooth=50).data.transform(q)
    for k in range(8):
        a = PI / 4 * k + .4
        ball('br', q @ Vector((C(a) * .168, S(a) * .168, .002)), .013, iron, 7, 1, 4)
    # legs
    limb_of(1, 0, .52)
    L = [spike('lg', bend([(.19, 0, .6, .15), (.235, -.03, .44, .15), (.25, -.04, .32, .115)], 3), fl, 18, smooth=70)]
    knee_of(-.04, .32)
    L += [spike('ca', bend([(.25, -.04, .34, .112), (.25, .01, .24, .118), (.245, .01, .1, .09)], 3), fl, 18, smooth=70),
          loft('ft', [(.11, .245, .05, .05, .06, .05, 2.3), (.03, .245, .06, .095, .085, .06, 2.5), (-.08, .25, .05, .115, .06, .05, 2.6), (-.16, .255, .04, .1, .035, .04, 2.5), (-.19, .255, .03, .05, .015, .02, 2)], fl, seg=20, smooth=70),
          tube('sh', (.246, .01, .17), [(-.04, .1), (-.034, .122), (.034, .126), (.04, .1)], iron, seg=22, axis='Z', smooth=50)]
    for t in range(4):
        L.append(spike('nl', [(.255 + (t - 1.5) * .048, -.165, .045, .018), (.258 + (t - 1.5) * .05, -.215, .02, .004)], bone, 6))
    mirror(fuse(L), 2)
    limb_of(1, 0, .52)
    knee_of(-.04, .32)
    chain([(.35, .02, .17), (.4, .06, .12), (.41, .12, .05)], iron, .03, .009)
    # ordinary arm, open hand
    limb_of(3, 0, 1.0)
    ball('dl', (.38, -.02, .99), .15, fl, 18, 1, 10)
    spike('ua', bend([(.38, -.02, .99, .14), (.49, 0, .85, .12), (.53, -.02, .7, .092)], 3), fl, 16, smooth=70)
    ball('eb', (.53, -.02, .71), .094, fl, 16, 1, 9)
    knee_of(-.02, .7)
    spike('fa', bend([(.53, -.02, .72, .092), (.525, -.12, .61, .1), (.5, -.25, .5, .068)], 3), fl, 16, smooth=70)
    tube('cuf', (0, 0, 0), [(-.03, .07), (-.024, .086), (.024, .083), (.03, .066)], rust, seg=18, axis='Z', smooth=50).data.transform(Matrix.Translation((.504, -.23, .515)) @ Vector((-.02, -.13, -.11)).to_track_quat('Z', 'Y').to_matrix().to_4x4())
    ball('pm', (.49, -.3, .455), .082, fl, 16, .95, 9)
    for t in range(4):
        x = .49 + (t - 1.5) * .038
        spike('fg', bend([(x, -.33, .44, .03), (x + (t - 1.5) * .008, -.405, .4, .028), (x + (t - 1.5) * .008, -.42, .325, .022), (x + (t - 1.5) * .006, -.395, .285, .01)], 3), fl, 10, smooth=70)
    spike('th', bend([(.43, -.3, .46, .03), (.38, -.36, .42, .026), (.385, -.395, .36, .01)], 3), fl, 10, smooth=70)
    # the borrowed arm: far too big, holding a tree
    limb_of(4, 0, 1.02)
    o = ball('dr', (-.4, -.02, 1.02), .21, fl, 22, 1, 12)
    seam(o, (-.24, -.16, 1.12), (-.3, -.1, .86), 6)
    spike('ur', bend([(-.4, -.02, 1.02, .19), (-.55, .02, .86, .175), (-.6, -.02, .7, .125)], 3), fl, 20, smooth=70)
    ball('eb', (-.6, -.02, .71), .127, fl, 18, 1, 10)
    knee_of(-.02, .7)
    spike('fr', bend([(-.6, -.02, .73, .125), (-.6, -.12, .61, .145), (-.55, -.27, .49, .095)], 3), fl, 20, smooth=70)
    A, B = Vector((-.52, -.2, .26)), Vector((-.7, -.66, 1.02))
    d = (B - A).normalized()
    spike('cl', bend([(*A, .04), (*A.lerp(B, .15), .055), (*A.lerp(B, .5), .06), (*A.lerp(B, .72), .115), (*A.lerp(B, .92), .14), (*B, .1)], 3), wood, 14, smooth=50)
    K = lambda t: Matrix.Translation(A.lerp(B, t)) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    for t, r in ((.68, .112), (.88, .146)):
        tube('cb', (0, 0, 0), [(-.028, r - .01), (-.022, r + .012), (.022, r + .018), (.028, r)], rust, seg=20, axis='Z', smooth=50).data.transform(K(t))
        for k in range(6):
            a = k * PI / 3 + t * 3
            spike('sp', [(*(K(t) @ Vector((C(a) * r, S(a) * r, 0))), .026), (*(K(t) @ Vector((C(a) * (r + .1), S(a) * (r + .1), .01))), .003)], iron, 7)
    g = A.lerp(B, .32)
    f = Vector((0, -1, 0)); f = (f - d * f.dot(d)).normalized(); n = d.cross(f)
    ball('hp', g - n * .05 - f * .0 + Vector((0, .05, 0)), .1, fl, 16, 1, 9)
    for k in range(4):
        c = g + d * ((k - 1.5) * .058)
        spike('gf', bend([(*(c + (-n * C(a) + f * S(a)) * .088), .034 if j < 4 else .024) for j, a in enumerate([math.radians(x) for x in (-30, 25, 80, 135, 185)])], 2), fl, 10, smooth=70)
    spike('gt', bend([(*(g + d * .13 - n * .06), .036), (*(g + d * .15 + f * .08), .034), (*(g + d * .13 + n * .06 + f * .05), .022)], 3), fl, 10, smooth=70)
    limb_of(6, 0, .62)
    gown([(.62, .355, .315, .0), (.52, .36, .33, .0), (.42, .355, .325, 0), (.34, .36, .33, 0)], rag, 48, 9, .07, .13, 6, .05)
    limb_of()
    # rope belt with a knot
    RB = [(C(a) * .372, S(a) * .333, .585 + .015 * S(a * 2), .024) for a in [2 * PI * k / 32 for k in range(33)]]
    spike('rp', RB, wood, 8, smooth=70)
    ball('kt', (.12, -.325, .585), .045, wood, 10, .9, 6)
    for sx in (.1, .15):
        spike('rt', bend([(sx, -.335, .57, .018), (sx + .01, -.36, .48, .018), (sx + .02, -.355, .4, .012)], 3), wood, 7, smooth=60)
    return 1024, 2.


def necro():
    """The one who wakes the others: horned hood, staff with a captured soul."""
    robe, bone, dark, soul, gold, wood, violet = mats('robe', 'bone', 'dark', 'soul', 'gold', 'dwood', 'crimson')
    limb_of(6, 0, .82)
    gown([(.86, .15, .12, 0), (.76, .15, .125, 0), (.6, .175, .15, .0), (.4, .215, .195, .005), (.2, .26, .245, .02), (.05, .3, .29, .035)], robe, 60, 9, .1, .05, 8, .05)
    limb_of()
    gown([(1.045, .1, .085, 0), (1.0, .165, .115, 0), (.93, .195, .135, 0), (.84, .165, .13, 0), (.76, .155, .13, 0)], robe, 40, 7, .02, .0, 3, .05)
    # sash and front panel with runes
    tube('ss', (0, 0, .8), [(-.035, .15), (-.028, .168), (.028, .17), (.035, .152)], gold, seg=28, axis='Z', smooth=50).data.transform(Matrix.Scale(.86, 4, (0, 1, 0)))
    limb_of(6, 0, .82)
    P = []
    for k in range(8):
        t = k / 7
        z = .79 - .66 * t
        y = -(.14 + .05 * t + .1 * t * t) - .012
        P.append(((-.052 - .012 * t, y - .012, z), (.052 + .012 * t, y - .012, z)))
    strip(P, violet, .02)
    for k in range(4):
        t = .16 + k * .21
        y, z = -(.14 + .05 * t + .1 * t * t) - .026, .79 - .66 * t
        plate('rn', [(0, .03), (.02, 0), (0, -.03), (-.02, 0)], 0, .012, soul).data.transform(Matrix.Translation((0, y, z)) @ Matrix.Rotation(math.radians(98), 4, 'X'))
    limb_of()
    # bone mantle: overlapping scapular plates round the shoulders
    for k in range(11):
        a = PI * 2 * k / 11 - PI / 2
        if abs(k - 0) < 1: continue
        o = plate('mn', [(-.05, 0), (.05, 0), (.045, -.075), (0, -.125), (-.045, -.075)], 0, .02, bone, bevel=.006)
        o.data.transform(Matrix.Translation((C(a) * .185, S(a) * .13, .985)) @ Matrix.Rotation(a + PI / 2, 4, 'Z') @ Matrix.Rotation(math.radians(62), 4, 'X'))
    tube('col', (0, 0, .985), [(-.02, .175), (.0, .2), (.05, .19), (.1, .205), (.105, .19), (.05, .165)], gold, seg=30, axis='Z', cap=False, smooth=50).data.transform(Matrix.Scale(.78, 4, (0, 1, 0)))
    tube('cl', (0, -.158, .985), [(-.022, .02), (-.016, .042), (.0, .042), (.006, .03)], gold, seg=18, smooth=50)
    ball('gm', (0, -.18, .985), .026, soul, 12, 1, 7)
    # hood with real depth; the skull sits inside with room around it
    limb_of(5, 0, 1.05)
    n, rows = 32, smooth_rows([(-.185, 1.235, .16, .19), (-.2, 1.245, .19, .225), (-.13, 1.265, .215, .245), (-.02, 1.275, .222, .245), (.09, 1.255, .195, .215), (.18, 1.2, .13, .15), (.26, 1.1, .06, .075), (.3, .99, .012, .015)])
    inner = [(-.175, 1.235, .15, .18), (-.08, 1.24, .168, .19), (.03, 1.24, .13, .15)]
    V, F = [], []
    for y, z, w, h in rows + inner:
        for i in range(n):
            a = 2 * PI * i / n
            peak = max(0, S(a)) ** 6 * .05 if y < -.05 else 0
            V.append((C(a) * w, y - (.05 * S(a) if y < -.12 else 0), z + S(a) * h * (1 if S(a) > 0 else .9) + peak))
    q = lambda r0, r1: [(r0 * n + i, r0 * n + (i + 1) % n, r1 * n + (i + 1) % n, r1 * n + i) for i in range(n)]
    m = len(rows)
    for r in range(m - 1):
        F += q(r, r + 1)
    F += q(0, m) + q(m, m + 1) + q(m + 1, m + 2) + [tuple(range((m - 1) * n, m * n)), tuple(range((m + 2) * n, (m + 3) * n))]
    obj('hd', V, F, robe, smooth=70)
    A = [2 * PI * i / 32 for i in range(33)]
    spike('hem', [(C(a) * .176, -.197 - .05 * S(a), 1.24 + S(a) * .208 * (1 if S(a) > 0 else .9) + max(0, S(a)) ** 6 * .05, .012) for a in A], gold, 7, smooth=60)
    skull(1.225, -.065, .74, bone, dark, soul, lb=(5, 0, 1.05))
    limb_of(5, 0, 1.05)
    mirror(spike('hr', bend([(.13, -.03, 1.43, .052), (.235, .0, 1.5, .046), (.3, -.03, 1.62, .035), (.275, -.1, 1.75, .02), (.21, -.15, 1.83, .003)], 4), bone, 12, smooth=60))
    # sleeves: wide mouths, hands that belong to them
    for sx, kind in ((1, 3), (-1, 4)):
        limb_of(kind, 0, .94)
        n2 = 24
        P = [(sx * .11, .0, .93, .08, .08, 0), (sx * .2, .0, .9, .082, .09, 0), (sx * .3, -.06, .835, .08, .095, .05), (sx * .345, -.17, .82, .09, .125, .4), (sx * .355, -.245, .825, .105, .17, .8)]
        P2 = P + [(sx * .355, -.235, .825, .09, .145, .8), (sx * .35, -.15, .83, .055, .06, .1)]
        V, F = [], []
        for x, y, z, w, h, sag in P2:
            for i in range(n2):
                a = 2 * PI * i / n2
                V.append((x + C(a) * w, y, z + (S(a) * h * .6 if S(a) > 0 else S(a) * h * (1 + sag * .8))))
        for r in range(len(P2) - 1):
            F += [(r * n2 + i, r * n2 + (i + 1) % n2, (r + 1) * n2 + (i + 1) % n2, (r + 1) * n2 + i) for i in range(n2)]
        F += [tuple(range(n2)), tuple(range((len(P2) - 1) * n2, len(P2) * n2))]
        obj('sl', V, F, robe, smooth=75)
        spike('sh', [(sx * .355 + C(a) * .105, -.247, .825 + (S(a) * .17 * .6 if S(a) > 0 else S(a) * .17 * 1.64), .011) for a in [2 * PI * i / 24 for i in range(25)]], gold, 6, smooth=60)
        knee_of(-.08, .84)
        bone_('wr', (sx * .352, -.14, .835), (sx * .365, -.29, .845), .02, bone)
        if sx > 0:
            # free hand raised, fingers spread
            ball('pm', (.368, -.31, .86), .034, bone, 10, 1, 6)
            for k in range(4):
                u = (k - 1.5) * .02
                spike('fg', bend([(.368 + u, -.32, .875, .013), (.368 + u * 1.9, -.36, .935, .012), (.368 + u * 2.2, -.385, .99, .009), (.368 + u * 2.0, -.41, 1.02, .002)], 3), bone, 7, smooth=60)
            spike('th', bend([(.338, -.315, .86, .012), (.3, -.35, .885, .011), (.285, -.37, .925, .003)], 3), bone, 6, smooth=60)
        else:
            fist((-.37, -.31, .85), 1.05, bone, (0, 0, 1), -1)
    limb_of(4, 0, .94)
    knee_of(-.08, .84)
    X, Y = -.37, -.345
    spike('stf', bend([(X, Y, .03, .014), (X, Y, .3, .021), (X + .008, Y, .7, .019), (X - .006, Y, 1.1, .021), (X, Y, 1.42, .024)], 3), wood, 10, smooth=60)
    for z in (.12, .62, 1.05, 1.36):
        tube('sr', (X, Y, z), [(-.018, .022), (-.01, .031), (.01, .031), (.018, .022)], gold, seg=14, axis='Z', smooth=50)
    ball('orb', (X, Y, 1.6), .078, soul, 18, 1, 10)
    for k in range(5):
        a = k * PI * 2 / 5 + .4
        spike('cw', bend([(X + C(a) * .012, Y + S(a) * .012, 1.4, .02), (X + C(a) * .1, Y + S(a) * .1, 1.5, .019), (X + C(a) * .118, Y + S(a) * .118, 1.63, .015), (X + C(a) * .06, Y + S(a) * .06, 1.77, .003)], 4), bone, 9, smooth=60)
    limb_of()
    return 1024, 2.2


def king():
    """The dead king: seen big and often, so every part is finished on all sides."""
    bone, gold, iron, steel, dark, soul, crim, wood, fur = mats('bone', 'gold', 'iron', 'steel', 'dark', 'soul', 'crimson', 'dwood', 'rag')
    blade = material('blade', '#8d97a5', '#5f6875', metal=.85, rough=.4, wear=.35, wear_col='#dfe7f0', edge=.004, bump=.04, bump_scale=8, grime=.5)
    ember = glow('ember', '#8dff5a', '#0a2005', 6)
    furm = material('fur', '#b9b2a6', '#7d766c', rough=.95, bump=.9, bump_scale=30, grime=.9)
    pelvis(.56, 1.1, bone)
    spine((0, .045, .59), (0, .05, 1.0), 8, .036, bone)
    cage(.72, .965, .185, .135, bone, 5, .0, .055, .021)
    collar(1.005, 1.1, .22, bone)
    ball('heart', (0, .0, .83), .078, ember, 18, 1.1, 10)
    # the same light bleeds along the ribs' inner side
    o = leg(bone, 1.1, .51, .105, .036, iron)
    L = [o]
    limb_of(1, 0, .56)
    knee_of(-.05, .3)
    L += [tube('grv', (.136, .0, 0), [(.285, .055), (.27, .073), (.18, .078), (.1, .064), (.085, .05)], iron, seg=20, axis='Z', smooth=60), spike('gk', bend([(.136, -.06, .22, .02), (.136, -.085, .3, .028), (.136, -.09, .37, .004)], 3), gold, 9, smooth=60),
          tube('gb', (.136, 0, .265), [(-.01, .072), (0, .08), (.01, .072)], gold, seg=20, axis='Z', smooth=60), tube('gb2', (.136, 0, .11), [(-.01, .066), (0, .074), (.01, .066)], gold, seg=20, axis='Z', smooth=60)]
    mirror(fuse(L), 2)
    limb_of(5, .04, 1.03)
    spine((0, .045, 1.02), (0, .01, 1.12), 3, .034, bone, False)
    skull(1.25, -.03, 1.03, bone, dark, soul, lb=(5, .04, 1.03))
    limb_of(5, .04, 1.03)
    # crown: solid band, nine points, set stones
    cy = -.03
    q = Matrix.Translation((0, cy + .01, 1.36)) @ Matrix.Rotation(math.radians(-6), 4, 'X') @ Matrix.Scale(.87, 4)
    tube('crb', (0, 0, 0), [(-.035, .222), (-.03, .247), (-.018, .25), (-.012, .242), (.03, .246), (.036, .255), (.048, .255), (.052, .243), (.045, .222)], gold, seg=36, axis='Z', cap=False, smooth=40).data.transform(q)
    tube('crv', (0, 0, 0), [(.0, .22), (.05, .2), (.085, .12), (.095, .001)], crim, seg=28, axis='Z', cap=False, smooth=70).data.transform(q)
    for k in range(9):
        a = 2 * PI * k / 9 - PI / 2
        h = .27 if k == 0 else .2 if k in (2, 7, 4, 5) else .15
        R = lambda r, z: tuple(q @ Vector((C(a) * r, S(a) * r, z)))
        w = Matrix.Rotation(a + PI / 2, 4, 'Z')
        P = [(-.05, 0), (.05, 0), (.03, h * .42), (.0, h), (-.03, h * .42)]
        o = plate('cp', P, 0, .024, gold, bevel=.006)
        o.data.transform(q @ Matrix.Translation((C(a) * .243, S(a) * .243, .04)) @ w @ Matrix.Rotation(math.radians(90 + 9), 4, 'X'))
        ball('ct', R(.243 + h * .156, .04 + h * .988), .016 if k else .022, gold, 9, 1, 6)
        ball('gm', R(.25, .009), .019 if k else .027, soul if k % 2 == 0 else ember, 10, 1, 6)
    # long hair of a corpse behind the crown
    rnd = random.Random(4)
    for k in range(34):
        a = math.radians(8 + 164 * k / 33)
        row = k % 2
        x, y = C(a) * (.17 + .02 * row), -.015 + S(a) * (.17 + .02 * row)
        w, l = rnd.uniform(-.03, .03), rnd.uniform(-.05, .09)
        spike('ha', bend([(x, y, 1.33, .014), (x * 1.16 + w * .3, y * 1.14 + .01, 1.22, .019), (x * 1.2 + w, y * 1.1 + .03, 1.1, .015), (x * 1.22 + w * .4, y * 1.1 + .06, 1.0 + l, .003)], 3), furm, 6, smooth=70)
    # cape
    limb_of(6, .1, 1.02)
    n, m = 23, 15
    V, F = [], []
    rnd = random.Random(9)
    tear = [rnd.uniform(-.02, .07) * (1 if i % 2 else .3) for i in range(n)]
    for t in range(m):
        q_ = t / (m - 1)
        for i in range(n):
            u = (i / (n - 1) - .5) * 2
            w = .285 + .2 * q_ ** .8
            fold = S(i * 1.45) * .03 * q_ + S(i * .7 + 1) * .02 * q_
            V.append((u * w, .15 + .075 * (1 - u * u) - .06 * abs(u) ** 3 * (1 - q_) + .24 * q_ ** 1.3 + fold, 1.04 - .98 * q_ + (tear[i] if t == m - 1 else 0)))
    N = len(V)
    V += [(x, y - .022, z) for x, y, z in V]
    for t in range(m - 1):
        for i in range(n - 1):
            f = (t * n + i, t * n + i + 1, (t + 1) * n + i + 1, (t + 1) * n + i)
            F += [f, tuple(N + j for j in f[::-1])]
    ed = list(range(n)) + [(r + 1) * n - 1 for r in range(1, m)] + [N - 1 - i for i in range(1, n)] + [r * n for r in range(m - 2, 0, -1)]
    F += [(ed[k], N + ed[k], N + ed[(k + 1) % len(ed)], ed[(k + 1) % len(ed)]) for k in range(len(ed))]
    obj('cape', V, F, crim, smooth=75)
    for sgn in (0,):
        spike('hemc', [(V[(m - 2) * n + i][0], V[(m - 2) * n + i][1] + .004, V[(m - 2) * n + i][2], .012) for i in range(n)], gold, 6, smooth=70)
    limb_of()
    # fur mantle: overlapping tufts on a solid roll
    A = [math.radians(-28 + 236 * k / 26) for k in range(27)]
    ring = [Vector((C(a) * .255, .03 + S(a) * .155, 1.05 + .012 * S(a))) for a in A]
    spike('fr', [(*p, .062) for p in ring], furm, 12, smooth=80)
    for row, (dr, dz, ln) in enumerate(((.035, -.02, .1), (.03, .035, .075))):
        for k in range(0, 27):
            a = A[k] + row * .06
            p = Vector((C(a) * .255, .03 + S(a) * .155, 1.05))
            o_ = Vector((C(a), S(a), 0))
            spike('tf', [(*(p + o_ * .02 + Vector((0, 0, dz))), .04), (*(p + o_ * (.062 + dr) + Vector((0, 0, dz - ln * .45))), .028), (*(p + o_ * (.07 + dr) + Vector((rnd.uniform(-.03, .03), 0, dz - ln * rnd.uniform(.7, 1.25)))), .003)], furm, 6, smooth=80)
    # breastplate harness: two chains to a round brooch
    tube('brc', (0, -.17, .985), [(-.03, .02), (-.022, .05), (-.008, .054), (.0, .04)], gold, seg=20, smooth=50)
    ball('bg', (0, -.196, .985), .028, soul, 12, 1, 7)
    for sx in (-1, 1):
        chain([(sx * .05, -.172, .99), (sx * .13, -.165, .965), (sx * .22, -.1, 1.02)], gold, .02, .006)
    # belt, tassets, loin cloth
    limb_of(6, 0, .62)
    gown([(.635, .165, .13, .01), (.56, .19, .155, .0), (.46, .215, .185, -.01), (.36, .24, .21, -.01), (.27, .255, .225, .0)], crim, 48, 8, .11, .12, 12, .05)
    limb_of()
    tube('blt', (0, .01, .63), [(-.035, .16), (-.028, .18), (.028, .178), (.035, .158)], gold, seg=30, axis='Z', smooth=50).data.transform(Matrix.Translation((0, .01, 0)) @ Matrix.Scale(.8, 4, (0, 1, 0)) @ Matrix.Translation((0, -.01, 0)))
    skull(.625, -.115, .28, bone, dark, soul, False)
    for sx in (-1, 1):
        for k in range(2):
            a = -PI / 2 + sx * (.75 + k * .55)
            o = plate('ts', [(-.06, .02), (.06, .02), (.055, -.11), (0, -.17), (-.055, -.11)], 0, .018, iron, bevel=.006)
            o.data.transform(Matrix.Translation((C(a) * .185, .01 + S(a) * .152, .61)) @ Matrix.Rotation(a + PI / 2, 4, 'Z') @ Matrix.Rotation(math.radians(78), 4, 'X'))
    for sx, kind in ((1, 3), (-1, 4)):
        limb_of(kind, 0, .985)
        for t in range(3):
            prof = [(-.05, .15), (-.04, .162), (.012, .154), (.05, .135), (.082, .1), (.103, .055), (.111, .001)] if t == 0 else [(-.062, .135 - t * .006), (-.05, .147 - t * .006), (-.01, .138 - t * .006)]
            M0 = Matrix.Translation((sx * (.3 + t * .03), 0, 1.02 - t * .052)) @ Matrix.Rotation(math.radians(sx * (26 + t * 7)), 4, 'Y')
            tube('pa', (0, 0, 0), prof, iron, seg=24, axis='Z', cap=False, smooth=60).data.transform(M0)
            z, r = prof[1]
            tube('pg', (0, 0, z), [(-.008, r - .002), (0, r + .008), (.008, r - .002)], gold, seg=24, axis='Z', cap=False, smooth=60).data.transform(M0)
            if t == 0:
                for k, (px, py, ln) in enumerate(((.02, -.06, .15), (.05, .01, .2), (.02, .075, .15))):
                    b0 = M0 @ Vector((sx * px, py, .055))
                    spike('ps', bend([(*b0, .035), (*(b0 + Vector((sx * ln * .3, 0, ln * .45))), .022), (*(b0 + Vector((sx * ln * .45, 0, ln))), .002)], 3), gold, 9, smooth=60)
    ax = Vector((-.26, -.5, .85))
    h = arm(-1, bone, 1.1, .885, (-.355, -.22, .6), .03, .25, ax)
    sword(h, .98, blade, wood, gold, 1.2, ax, .082, notch=(4,), fuller=ember)
    knee_of(.05, .8)
    h = arm(1, bone, 1.1, .885, (.36, -.22, .66), .03, .25, (0, 0, 1))
    for sx, hh in ((1, (.36, -.22, .66)), (-1, (-.355, -.22, .6))):
        a, b = Vector((sx * .25, 0, .885)) * 1.1, Vector(hh) * 1.1
        e = (a + b) / 2 + Vector((sx * .077, .088, -.05))
        limb_of(3 if sx > 0 else 4, 0, .985)
        knee_of(e.y, e.z)
        K = Matrix.Translation(e.lerp(b, .55)) @ (b - e).to_track_quat('Z', 'Y').to_matrix().to_4x4()
        tube('vb', (0, 0, 0), [(-.075, .035), (-.07, .052), (.05, .044), (.06, .054), (.07, .036)], iron, seg=18, axis='Z', smooth=50).data.transform(K)
        tube('vg', (0, 0, -.068), [(-.008, .05), (0, .058), (.008, .05)], gold, seg=18, axis='Z', cap=False, smooth=60).data.transform(K)
    # chains that bind towers hang wound round the left fist
    limb_of(3, 0, .985)
    a, b = Vector((.275, 0, .9735)), Vector((.396, -.242, .726))
    knee_of(((a + b) / 2).y + .088, ((a + b) / 2).z - .05)
    chain([(.35, -.24, .74), (.396, -.295, .735), (.445, -.24, .73), (.396, -.205, .705), (.352, -.25, .69), (.385, -.285, .6), (.39, -.28, .42), (.4, -.27, .28)], iron, .033, .01)
    limb_of()
    return 2048, 2.1


def archer():
    """The living: warm face, blue hood, so they never read as the enemy. Kinds: 3 bow arm, 4 string arm, 5 head, 6 cloak."""
    blue, leather, wood, steel, gold = mats('blue', 'wood', 'dwood', 'steel', 'gold')
    skin = material('skin', '#d9a27c', '#c48864', rough=.6, grime=.35)
    hair = material('hair', '#5a3a22', '#40281a', rough=.85, grime=.5)
    dark = mats('dark')[0]
    glove = material('glove', '#5d3d28', '#46301f', rough=.75, grime=.6, bump=.15)
    scarf = mats('crimson')[0]
    limb_of()
    gown([(.8, .085, .07, 0), (.765, .15, .1, 0), (.68, .155, .115, 0), (.55, .13, .105, 0), (.47, .14, .115, 0), (.4, .155, .13, 0), (.32, .17, .145, 0)], blue, 36, 8, .05, .015, 2, .06)
    tube('blt', (0, 0, .505), [(-.024, .128), (-.018, .144), (.018, .143), (.024, .126)], glove, seg=24, axis='Z', smooth=50).data.transform(Matrix.Scale(.84, 4, (0, 1, 0)))
    box('bk', (0, -.12, .505), (.045, .016, .045), gold, bevel=.006)
    box('pch', (.115, -.055, .465), (.055, .05, .07), glove, rot=(0, 0, .9), bevel=.012)
    mirror(fuse([tube('lg', (.068, 0, 0), [(.36, .066), (.2, .056), (.14, .05)], leather, seg=14, axis='Z', smooth=60),
                 tube('bt', (.068, 0, 0), [(.03, .045), (.12, .054), (.19, .064), (.2, .072), (.215, .07), (.215, .055)], glove, seg=16, axis='Z', smooth=50),
                 loft('sh', [(.062, .068, .035, .015, .02, .02, 2), (.052, .068, .035, .036, .04, .035, 2.3), (.0, .068, .04, .052, .05, .04, 2.4), (-.08, .072, .03, .048, .03, .03, 2.5), (-.13, .075, .025, .025, .014, .025, 2.1)], glove, seg=16, smooth=60)]))
    # strap across the chest and a quiver that lies flat on the back
    spike('stp', bend([(.13, .02, .755, .013), (.08, -.095, .72, .014), (-.02, -.12, .62, .014), (-.11, -.085, .53, .013), (-.13, .02, .52, .012)], 3), glove, 7, .5, smooth=60)
    Q = Matrix.Translation((.03, .155, .64)) @ Matrix.Rotation(math.radians(20), 4, 'Y')
    tube('qv', (0, 0, 0), [(-.17, .035), (-.165, .044), (.13, .052), (.14, .058), (.155, .058), (.155, .045), (.1, .04)], glove, seg=16, axis='Z', cap=False, smooth=50).data.transform(Q)
    tube('qb', (0, 0, 0), [(-.172, .036), (-.165, .0)], glove, seg=16, axis='Z', cap=False).data.transform(Q)
    for k in range(5):
        a = k * 1.257
        x, y = C(a) * .024, S(a) * .024
        spike('qs', [(*(Q @ Vector((x, y, .08))), .005), (*(Q @ Vector((x * 1.3, y * 1.3, .25))), .005)], wood, 5)
        for t in range(3):
            plate('qf', [(0, .0), (.018, .012), (.018, .055), (0, .045)], 0, .003, scarf if k % 2 else skin).data.transform(Q @ Matrix.Translation((x * 1.25, y * 1.25, .185)) @ Matrix.Rotation(t * 2.094, 4, 'Z') @ Matrix.Rotation(PI / 2, 4, 'X'))
    # head: a real small face under the hood
    limb_of(5, 0, .82)
    tube('nk', (0, 0, 0), [(.77, .045), (.86, .045)], skin, seg=14, axis='Z')
    loft('hd', [(-.108, 0, .92, .03, .05, .05, 2.2), (-.1, 0, .92, .066, .078, .082, 2.3), (-.05, 0, .925, .098, .1, .1, 2.3), (.02, 0, .93, .1, .105, .09, 2.2), (.08, 0, .93, .07, .08, .06, 2.1)], skin, seg=26, smooth=70)
    spike('ns', [(0, -.105, .935, .008), (0, -.128, .905, .016), (0, -.105, .89, .012)], skin, 8, smooth=70)
    mirror(ball('ey', (.04, -.1, .935), .0135, dark, 10, 1.25, 6))
    mirror(spike('bw', bend([(.018, -.108, .962, .006), (.045, -.104, .968, .008), (.07, -.088, .958, .005)], 3), hair, 6, smooth=60))
    spike('fr', bend([(-.075, -.085, .99, .018), (-.03, -.112, .985, .022), (.02, -.112, .99, .022), (.07, -.088, .992, .016)], 3), hair, 8, smooth=70)
    n = 28
    rows = [(-.092, .935, .105, .115), (-.105, .94, .122, .13), (-.06, .948, .135, .14), (.0, .95, .138, .142), (.06, .94, .122, .125), (.115, .915, .085, .09), (.165, .87, .04, .045), (.19, .82, .008, .01)]
    rows = smooth_rows(rows)
    inner = [(-.088, .935, .1, .108), (-.04, .938, .115, .12), (.01, .94, .11, .115)]
    V, F = [], []
    for y, z, w, h in rows + inner:
        for i in range(n):
            a = 2 * PI * i / n
            V.append((C(a) * w, y - (.022 * S(a) if y < -.05 else 0), z + S(a) * h * (1 if S(a) > 0 else .92)))
    q = lambda r0, r1: [(r0 * n + i, r0 * n + (i + 1) % n, r1 * n + (i + 1) % n, r1 * n + i) for i in range(n)]
    m = len(rows)
    for r in range(m - 1):
        F += q(r, r + 1)
    F += q(0, m) + q(m, m + 1) + q(m + 1, m + 2) + [tuple(range((m - 1) * n, m * n)), tuple(range((m + 2) * n, (m + 3) * n))]
    obj('hood', V, F, blue, smooth=75)
    limb_of()
    # scarf hides the joint between hood and shoulders
    spike('sc', bend([(C(a) * .108, S(a) * .092 - .008, .815 + .012 * S(a * 2 + k), .034) for k in (0,) for a in [2 * PI * i / 10 for i in range(11)]], 2), scarf, 10, .85, smooth=80)
    limb_of(6, .1, .8)
    strip([((-.03, .1, .81), (.05, .1, .81)), ((-.05, .15, .72), (.04, .15, .73)), ((-.075, .185, .62), (.02, .185, .63)), ((-.07, .2, .53), (-.0, .2, .56))], scarf, .014, 'tl', .006)
    # bow arm straight out, string arm drawn back; both end in gloved fists
    limb_of(3, 0, .73)
    spike('la', bend([(.13, 0, .735, .056), (.165, -.12, .75, .05), (.15, -.25, .76, .043)], 3), blue, 12, smooth=70)
    knee_of(-.13, .75)
    spike('lg', [(.152, -.23, .76, .046), (.15, -.25, .76, .052), (.14, -.33, .762, .04)], glove, 12, smooth=60)
    fist((.135, -.375, .764), .85, glove, (0, 0, 1), -1)
    B = bend([(.135, -.375 - .1 * C(a) + .1, .764 + .4 * S(a), .0165 * (1.25 - abs(a) * .42)) for a in [-1.3 + .325 * k for k in range(9)]], 2)
    spike('bow', B, wood, 9, smooth=60)
    for z in (-.055, .055):
        tube('bg', (.135, -.375, .764 + z), [(-.008, .02), (0, .026), (.008, .02)], gold, seg=12, axis='Z', cap=False, smooth=60)
    limb_of(4, 0, .73)
    spike('ra', bend([(-.13, 0, .735, .056), (-.225, .07, .765, .048), (-.235, .055, .775, .045)], 3), blue, 12, smooth=70)
    ball('eb', (-.235, .058, .773), .049, blue, 14, 1, 8)
    knee_of(.06, .77)
    spike('rb', bend([(-.235, .06, .772, .046), (-.16, -.02, .782, .042), (-.08, -.085, .775, .036)], 3), blue, 12, smooth=70)
    spike('rg', [(-.095, -.075, .777, .04), (-.055, -.105, .772, .034)], glove, 12, smooth=60)
    fist((-.03, -.125, .768), .8, glove, (0, 0, 1), 1)
    tip = lambda i: (B[i][0], B[i][1], B[i][2], .004)
    limb_of(3, 0, .73)
    knee_of(-.13, .75)
    spike('st1', [tip(0), (-.01, -.13, .764, .004)], steel, 5); spike('st2', [(-.01, -.13, .764, .004), tip(-1)], steel, 5)
    spike('arw', [(-.02, -.125, .766, .0065), (.15, -.5, .768, .0065)], leather, 7)
    spike('arh', [(.15, -.5, .768, .018), (.177, -.56, .768, .001)], steel, 5)
    limb_of()
    return 1024, 1.4


# ---------------------------------------------------------------- the people of the frozen lake
def skin_(name, a, b, wet=.35):
    return material(name, a, b, rough=wet, bump=.25, bump_scale=10, grime=.9, wear=.25, wear_col='#d6e6e2', wear_metal=0.)


def limb_arm(side, mat, sh, el, ha, r, z0, claws=None, web=None, spreadf=1.):
    """A fleshy arm with an open hand: shoulder, elbow, wrist."""
    limb_of(3 if side > 0 else 4, 0, z0)
    a, e, h = [Vector((side * p[0], p[1], p[2])) for p in (sh, el, ha)]
    ball('sj', a, r * 1.08, mat, 14, 1, 8)
    spike('ua', bend([(*a, r * 1.05), (*a.lerp(e, .5), r * 1.1), (*e, r * .84)], 3), mat, 14, smooth=70)
    ball('ej', e, r * .86, mat, 12, 1, 7)
    knee_of(e.y, e.z)
    spike('fa', bend([(*e, r * .84), (*e.lerp(h, .35), r * .95), (*h, r * .55)], 3), mat, 14, smooth=70)
    d = (h - e).normalized(); s = Vector((1, 0, 0)); s = (s - d * s.dot(d)).normalized(); n = d.cross(s)
    p = h + d * r * .7
    ball('pm', p, r * .82, mat, 12, .8, 7)
    tips = []
    for k in range(4):
        u = (k - 1.5)
        q0 = p + d * r * .5 + s * u * r * .42
        q1 = q0 + d * r * 1.15 + s * u * r * .28 * spreadf - n * r * .12
        q2 = q1 + d * r * .95 + s * u * r * .22 * spreadf + n * r * .25 * (1 if n.z < 0 else -1)
        spike('fg', bend([(*q0, r * .3), (*q1, r * .27), (*q2, r * .13)], 3), mat, 8, smooth=70)
        if claws: spike('cw', [(*q2.lerp(q1, .2), r * .17), (*(q2 + (q2 - q1).normalized() * r * .6), .002)], claws, 6)
        tips.append((q0, q1))
    if web:
        for (a0, a1), (b0, b1) in zip(tips, tips[1:]):
            strip([(a0, b0), (a0.lerp(a1, .5), b0.lerp(b1, .5)), (a1, b1)], web, .006)
    spike('th', bend([(*(p - s * side * r * .6), r * .32), (*(p - s * side * r * 1.25 + d * r * .5), r * .28), (*(p - s * side * r * 1.2 + d * r * 1.2), r * .1)], 3), mat, 8, smooth=70)
    return h, d


def flesh_leg(mat, hip, knee, ankle, r, cloth=None, claws=None, big=1.):
    limb_of(1, 0, hip[2])
    H, K, A = Vector(hip), Vector(knee), Vector(ankle)
    L = [spike('tg', bend([(*H, r * 1.25), (*H.lerp(K, .5), r * 1.15), (*K, r * .85)], 3), cloth or mat, 16, smooth=70), ball('kn', K, r * .87, cloth or mat, 14, 1, 8)]
    knee_of(K.y, K.z)
    L.append(spike('ca', bend([(*K, r * .84), (*(K.lerp(A, .35) + Vector((0, .02, 0))), r * .9), (*A, r * .55)], 3), mat, 14, smooth=70))
    if cloth: L.append(tube('hm', (0, 0, 0), [(-.05, r * .9), (-.045, r * 1.12), (.04, r * 1.1), (.075, r * .95), (.08, r * .8)], cloth, seg=16, axis='Z', cap=False, smooth=60)); L[-1].data.transform(Matrix.Translation(K.lerp(A, .28) + Vector((0, .012, 0))))
    x, y = A.x, A.y
    L.append(loft('ft', [(y + .055, x, .04, .03, .035, .035, 2.2), (y, x, .05, .045 * big, .05, .045, 2.4), (y - .09, x + .006, .035, .056 * big, .032, .032, 2.5), (y - .15, x + .01, .025, .05 * big, .018, .022, 2.4)], mat, seg=16, smooth=70))
    for t in range(4):
        u = (t - 1.5) * .026 * big
        L.append(spike('to', [(x + .01 + u, y - .135, .026, .015 * big), (x + .012 + u * 1.15, y - .18 + abs(u) * .4, .02, .012 * big)] + ([(x + .012 + u * 1.3, y - .23, .008, .002)] if claws else [(x + .012 + u * 1.2, y - .195, .014, .004)]), claws or mat, 7, smooth=60))
    mirror(fuse(L), 2)
    limb_of()


def weed(P, mat, w=.02, seed=0):
    """A ribbon of water weed hanging along a path; it narrows and curls."""
    P = [Vector(p) for p in bend([(*p, .01) for p in P], 4)] if len(P[0]) == 3 else P
    P = [Vector(p[:3]) for p in P]
    n = len(P)
    strip([(p + Vector((-w * (1 - k / n) - .003, .004 * S(k + seed), 0)), p + Vector((w * (1 - k / n) + .003, -.004 * S(k * 1.3 + seed), 0))) for k, p in enumerate(P)], mat, .008, 'wd', .003)


def aged(name, a, b, rough, crack='#e6f6ff', scale=5., deep='#17364e', **kw):
    """Old ice: white cracks run through it and the thick places are dark."""
    def paint(g, co, c, f, ao):
        e = g.voronoi(g.vm('ADD', co, g.vm('SCALE', g.noise(co, 5, 3, out='Color'), scale=.3)), scale, 'DISTANCE_TO_EDGE')
        line = g.m('SUBTRACT', 1, g.step(e, .002, .02))
        line = g.m('MULTIPLY', line, g.step(g.noise(co, 2.5, 2), .4, .6))
        c = g.mix(g.m('MULTIPLY', g.step(g.noise(co, 3, 4, .6), .42, .68), .6), c, (*srgb(deep), 1))
        c = g.mix(g.m('MULTIPLY', g.step(g.noise(co, 14, 5, .7), .56, .7), .45), c, (*srgb(crack), 1))
        return g.mix(g.m('MULTIPLY', line, .85), c, (*srgb(crack), 1)), g.m('MULTIPLY', line, -.4)
    return material(name, a, b, rough=rough, bump=.3, bump_scale=9, grime=.9, wear=.6, wear_col='#eefaff', wear_metal=0., edge=.02, paint=paint, **kw)


def spotted(name, a, b, spot, scale=16., wet=.45):
    """Hide with pale spots that fade towards the belly, as on a pike or on drowned skin."""
    def paint(g, co, c, f, ao):
        q = g.vm('ADD', co, g.vm('SCALE', g.noise(co, 7, 3, out='Color'), scale=.06))
        m = g.m('SUBTRACT', 1, g.step(g.voronoi(q, scale), .22, .36))
        c = g.mix(g.m('MULTIPLY', g.step(g.noise(co, 4, 4, .6), .45, .7), .5), c, (*srgb(b), 1))
        return g.mix(g.m('MULTIPLY', m, .7), c, (*srgb(spot), 1)), None
    return material(name, a, b, rough=wet, bump=.25, bump_scale=10, grime=1., wear=.2, wear_col='#d6e6e2', wear_metal=0., paint=paint)


def on(o, a, z, y=0., far=1.):
    """The point of a garment seen from outside at this angle and height."""
    d = Vector((C(a), S(a), 0)); ok, q, nn, _ = o.ray_cast(Vector((0, y, z)) + d * far, -d)
    return (q, d) if ok else (Vector((0, y, z)) + d * .2, d)


def zigzag(o, z0, z1, n, mat, r=.007, y=0., lift=.003, wave=False):
    """An embroidered band that follows every fold of a garment; `wave` rounds the points."""
    P = []
    for k in range(n * 4 + 1):
        t = k / 4 % 2; t = t if t < 1 else 2 - t
        if wave: t = .5 - .5 * C(PI * t)
        q, d = on(o, 2 * PI * k / (n * 4), z1 + (z0 - z1) * t, y); P.append((*(q + d * lift), r))
    return spike('zz', P, mat, 5, smooth=70)


def face(z, y, s, mat, dark, eye, mouth=.03, jaw=.0, big=1.):
    """A dead human face: sockets, nose, open mouth."""
    o = loft('hd', [(y - .118 * s, 0, z - .01 * s, .03 * s, .05 * s, .06 * s, 2.1), (y - .1 * s, 0, z, .072 * s, .1 * s, .1 * s, 2.2), (y - .05 * s, 0, z + .01 * s, .1 * s, .13 * s, .13 * s, 2.3), (y + .03 * s, 0, z + .03 * s, .112 * s, .125 * s, .1 * s, 2.2), (y + .1 * s, 0, z + .035 * s, .085 * s, .09 * s, .06 * s, 2.1), (y + .13 * s, 0, z + .035 * s, .03 * s, .035 * s, .03 * s, 2)], mat, seg=28, smooth=70)
    carve(o, *[loft('c', [(y - .16 * s, sx * .04 * s, z + .022 * s, .026 * s * big, .021 * s * big, .017 * s * big, 2), (y - .068 * s, sx * .04 * s, z + .022 * s, .022 * s * big, .018 * s * big, .014 * s * big, 2)], dark, seg=14) for sx in (-1, 1)],
          loft('m', [(y - .17 * s, 0, z - .062 * s - jaw, .03 * s, mouth * s, mouth * s * 1.1, 2), (y - .055 * s, 0, z - .062 * s - jaw, .022 * s, mouth * .8 * s, mouth * .8 * s, 2)], dark, seg=14))
    mirror(ball('ey', (.04 * s, y - .082 * s, z + .022 * s), .0135 * s * big ** 1.4, eye, 12, 1, 7))
    spike('ns', bend([(0, y - .108 * s, z + .04 * s, .009 * s), (0, y - .13 * s, z + .0 * s, .016 * s), (0, y - .118 * s, z - .02 * s, .012 * s)], 3), mat, 8, smooth=70)
    mirror(spike('br', bend([(.012 * s, y - .108 * s, z + .05 * s, .01 * s), (.045 * s, y - .108 * s, z + .054 * s, .013 * s), (.08 * s, y - .07 * s, z + .04 * s, .008 * s)], 3), mat, 7, smooth=70))
    return o


def drowned():
    """A fisherman the lake gave back: swollen, dripping, still wrapped in his own net."""
    sk = spotted('sk', '#9cc0b4', '#54807e', '#6d8f7c', 9., .5)
    def stripes(g, co, c, f, ao):
        z = g.m('ADD', g.sep(co)[2], g.m('MULTIPLY', g.noise(co, 5, 2), .02))
        band = g.step(g.m('SINE', g.m('MULTIPLY', z, 82.)), -.12, .12)
        dirt = g.step(g.noise(co, 5, 4, .6), .45, .7)
        low = g.m('SUBTRACT', 1, g.step(g.sep(co)[2], .58, .84))
        c = g.mix(g.m('MULTIPLY', band, .92), c, (*srgb('#26405e'), 1))
        c = g.mix(g.m('MULTIPLY', dirt, .5), c, (*srgb('#3c4a3a'), 1))
        return g.mix(g.m('MULTIPLY', low, .6), c, (*srgb('#24332f'), 1)), None
    shirt = material('shirt', '#c6cec8', '#9aa8a6', rough=.55, bump=.35, bump_scale=18, grime=1., paint=stripes)
    shell = material('shell', '#a89a86', '#6d6458', rough=.5, bump=.5, bump_scale=22, grime=1., wear=.5, wear_col='#fff6e6', wear_metal=0.)
    star = material('star', '#d8703a', '#a8452a', rough=.6, bump=.6, bump_scale=40, grime=.6)
    steel = mats('steel')[0]
    trous, dark, rope, wood, iron = mats('rag', 'dark', 'dwood', 'wood', 'iron')
    eye = glow('eye', '#8ff4ff', '#04181c')
    green = material('weed', '#4f7a3c', '#2c4a2c', rough=.35, bump=.2)
    hair = material('hair', '#1f2a2c', '#121a1c', rough=.3, bump=.4, bump_scale=30)
    # swollen belly shows where the shirt has torn open
    body = loft('bd', [(-.2, 0, .74, .06, .09, .1, 2.1), (-.175, 0, .74, .13, .18, .15, 2.2), (-.1, 0, .77, .185, .23, .2, 2.4), (.0, 0, .79, .2, .235, .22, 2.5), (.09, 0, .8, .165, .21, .2, 2.4), (.14, 0, .8, .08, .12, .12, 2.1)], sk, seg=32, smooth=70)
    gown([(1.015, .1, .085, 0), (.98, .19, .12, 0), (.9, .218, .165, -.005), (.78, .222, .2, -.02), (.67, .23, .215, -.02), (.6, .24, .215, -.01)], shirt, 44, 7, .05, .09, 3, .05)
    limb_of(5, 0, 1.03)
    spike('nk', [(0, .01, .96, .075), (0, -.01, 1.05, .062), (0, -.02, 1.12, .06)], sk, 14, smooth=70)
    face(1.2, -.03, 1.12, sk, dark, eye, .034, .008, 1.4)
    rnd = random.Random(8)
    # wet hair clings to the skull and hangs in ropes
    # an uneven parting: locks start from a line over the crown and fall to both sides and back
    for k in range(40):
        a = math.radians(-34 + 248 * (k % 20) / 19 + rnd.uniform(-4, 4))
        lay, x, y = k // 20, C(a), S(a)
        l = rnd.uniform(.16, .34) if S(a) > -.2 else rnd.uniform(.06, .15)
        top = 1.372 + lay * .008
        spike('hr', bend([(.02 - x * .015, .02 - y * .02, top, .022), (x * .07, .0 + y * .08, top - .012, .026), (x * (.118 + lay * .012), y * (.13 + lay * .012), 1.28, .026), (x * (.13 + lay * .014), y * (.15 + lay * .012), 1.24 - l * .45, .02), (x * .14 + rnd.uniform(-.03, .03), y * .16 + rnd.uniform(-.02, .02), 1.24 - l, .003)], 3), hair, 7, .7, smooth=80)
    weed([(.05, -.07, 1.385), (.1, -.1, 1.33), (.128, -.1, 1.22), (.13, -.1, 1.08)], green, .014, 2)
    weed([(-.08, .02, 1.385), (-.135, .02, 1.3), (-.15, .0, 1.14)], green, .014, 5)
    limb_of()
    flesh_leg(sk, (.095, 0, .6), (.11, -.04, .33), (.115, .02, .08), .072, trous)
    # both arms reach forward
    limb_arm(1, sk, (.21, 0, .95), (.27, -.12, .83), (.24, -.33, .86), .05, .95)
    limb_arm(-1, sk, (.21, 0, .95), (.29, -.1, .8), (.26, -.31, .76), .05, .95)
    for sx, kind in ((1, 3), (-1, 4)):
        limb_of(kind, 0, .95)
        spike('sl', bend([(sx * .16, 0, .965, .085), (sx * .215, -.005, .95, .088), (sx * .25, -.055, .895, .082), (sx * .272, -.115, .838, .074), (sx * .27, -.15, .84, .066)], 3), shirt, 14, smooth=70)
    limb_of()
    # the net: a real mesh of cord thrown over one shoulder and round the body
    from mathutils.bvhtree import BVHTree
    bpy.context.view_layer.update()
    G = PARTS[1]
    def skin(a, z):
        o_ = Vector((C(a), S(a), 0)); ok, q, nn, _ = G.ray_cast(Vector((0, -.01, z)) + o_ * .7, -o_)
        return (q + o_ * .012) if ok else Vector((C(a) * .2, S(a) * .17, z))
    U, W_ = 13, 5
    P = [[skin(math.radians(-150 + 215 * u / (U - 1)), .93 - .22 * (u / (U - 1)) - .062 * w + .03 * S(u * .9)) for w in range(W_)] for u in range(U)]
    for u in range(U - 1):
        for w in range(W_ - 1):
            if (u + w) % 2 == 0: spike('n1', [(*P[u][w], .0065), (*P[u + 1][w + 1], .0065)], rope, 5)
            else: spike('n2', [(*P[u][w + 1], .0065), (*P[u + 1][w], .0065)], rope, 5)
    for w in (0, W_ - 1): spike('nr', bend([(*P[u][w], .011) for u in range(U)], 2), rope, 7, smooth=70)
    # weed clings to the shirt
    for a0, z0_, l in ((-62, .93, .27), (-118, .9, .24), (95, .94, .33), (20, .9, .25)):
        o_ = Vector((C(math.radians(a0)), S(math.radians(a0)), 0)); W = [skin(math.radians(a0 + 5 * S(j)), z0_ - l * j / 5) + o_ * .006 for j in range(6)]
        sd = Vector((-o_.y, o_.x, 0)); strip([(p - sd * .017 * (1 - j / 6.5), p + sd * .017 * (1 - j / 6.5)) for j, p in enumerate(W)], green, .008, 'wd', .002)
    for u in range(1, U, 3): ball('fl', P[u][W_ - 1] + Vector((0, 0, -.014)), .026, wood, 12, .8, 7)
    # a rope for a belt, knotted in front, with an iron hook still on it
    for dz in (0, .024): spike('rb', [(*(skin(2 * PI * k / 28, .695 + dz + .006 * S(k)) + Vector((C(2 * PI * k / 28), S(2 * PI * k / 28), 0)) * .004), .014) for k in range(29)], rope, 7, smooth=70)
    kn = skin(math.radians(-78), .707); ball('kn', kn, .032, rope, 12, .9, 7)
    for sx, l in ((-1, .13), (1, .1)): spike('re', bend([(kn.x, kn.y - .01, kn.z, .014), (kn.x + sx * .03, kn.y - .028, kn.z - l * .5, .013), (kn.x + sx * .035, kn.y - .024, kn.z - l, .015)], 3), rope, 7, smooth=70)
    hk = skin(math.radians(-40), .69)
    spike('hk', bend([(hk.x, hk.y - .012, hk.z + .01, .009), (hk.x + .004, hk.y - .024, hk.z - .07, .01), (hk.x + .03, hk.y - .03, hk.z - .115, .011), (hk.x + .062, hk.y - .026, hk.z - .09, .009), (hk.x + .066, hk.y - .024, hk.z - .055, .002)], 4), steel, 8, smooth=70)
    # shells have settled on him, and a starfish
    for a0, z_, n_ in ((150, .92, 5), (38, .74, 4), (-150, .72, 4)):
        for j in range(n_):
            a = math.radians(a0 + 9 * C(j * 2.4) * (j > 0)); p = skin(a, z_ + .035 * S(j * 2.4) * (j > 0)); o_ = Vector((C(a), S(a), 0)); h = .034 - .004 * j
            spike('br', [(*(p - o_ * .016), h * .95), (*(p + o_ * h * .3), h * .7), (*(p + o_ * h * .85), h * .1)], shell, 9, smooth=20)
    a = math.radians(-128); p = skin(a, .8); o_ = Vector((C(a), S(a), 0)); sd = Vector((-o_.y, o_.x, 0))
    ball('sc', p + o_ * .004, .024, star, 12, .8, 7)
    for j in range(5):
        b = j * 1.257 + .4; d = sd * C(b) + Vector((0, 0, 1)) * S(b)
        spike('sa', [(*(p + o_ * .006), .02), (*(p + d * .035 + o_ * .007), .015), (*(p + d * .066 + o_ * .003), .004)], star, 8, .7, smooth=70)
    return 1024, 1.7


def warden():
    """A keeper of the ice: fur, iron mask, a whaling harpoon, frost growing out of the shoulders."""
    def frosty(g, co, c, f, ao):
        t = g.step(g.noise(g.vm('MULTIPLY', co, (60, 60, 14)), 2, 3), .4, .6)
        rime = g.m('MULTIPLY', g.step(g.noise(co, 9, 5, .7), .52, .7), g.m('SUBTRACT', 1, g.step(g.sep(co)[2], .3, .75)))
        c = g.mix(g.m('MULTIPLY', t, .3), c, (*srgb('#142436'), 1))
        c = g.mix(g.m('MULTIPLY', g.step(g.noise(co, 4, 4, .6), .5, .72), .5), c, (*srgb('#162a40'), 1))
        return g.mix(g.m('MULTIPLY', rime, .75), c, (*srgb('#cfe4f2'), 1)), g.m('MULTIPLY', t, .3)
    coat = material('coat', '#3a5c80', '#223a54', rough=.85, bump=.35, bump_scale=14, grime=.9, paint=frosty)
    gold = mats('bronze')[0]
    fur = material('fur', '#c9ced2', '#8c979f', rough=.95, bump=.9, bump_scale=30, grime=.9)
    iron, steel, wood, leather, ice, dark, bone = mats('iron', 'steel', 'dwood', 'rag', 'ice', 'dark', 'bone')
    eye = glow('eye', '#8ff4ff', '#04181c')
    limb_of()
    loft('bd', [(-.2, 0, .82, .08, .12, .12, 2.2), (-.17, 0, .82, .19, .19, .18, 2.4), (-.05, 0, .82, .255, .235, .21, 2.5), (.08, 0, .82, .245, .23, .2, 2.5), (.17, 0, .82, .14, .16, .15, 2.2)], coat, seg=30, smooth=70)
    limb_of(6, 0, .66)
    gown([(.72, .245, .2, 0), (.6, .262, .222, 0), (.44, .29, .25, .005), (.3, .31, .27, .01)], coat, 44, 8, .07, .03, 5)
    rnd = random.Random(3)
    # fur hem and mantle are made of thick tufts, not of a smooth ring
    def furring(z, a, b, n, l, r, y=0., out=.5, kind=None):
        for k in range(n):
            t = 2 * PI * k / n + rnd.uniform(-.08, .08)
            x, yy = C(t) * a, S(t) * b + y
            spike('fu', bend([(x * .93, yy * .93, z + l * .3, r * .8), (x * 1.05, yy * 1.05, z, r), (x * (1 + out * .25), yy * (1 + out * .25), z - l * .7, r * .55), (x * (1 + out * .2), yy * (1 + out * .2), z - l, .003)], 2), fur, 7, smooth=80)
    SK = PARTS[-1]
    zigzag(SK, .395, .445, 44, gold, .0075)
    for z_ in (.375, .465): zigzag(SK, z_, z_, 22, gold, .0065)
    furring(.32, .3, .262, 34, .11, .042, .01)
    limb_of()
    for z, a, b, n in ((1.0, .27, .185, 24), (1.06, .22, .155, 20), (1.1, .15, .115, 14)): furring(z, a, b, n, .15, .05)
    tube('blt', (0, 0, .68), [(-.04, .245), (-.03, .262), (.03, .26), (.04, .24)], leather, seg=30, axis='Z', smooth=60).data.transform(Matrix.Scale(.86, 4, (0, 1, 0)))
    tube('bk', (0, -.235, .68), [(-.012, .035), (-.01, .055), (.01, .055), (.012, .035)], steel, seg=18, smooth=50)
    # a coat of iron scales shows between the mantle and the belt
    BD = PARTS[0]
    for row in range(4):
        n_ = 9
        for k in range(n_):
            a = math.radians(-90 + (k - (n_ - 1) / 2 + (row % 2) * .5) * 15.5); z_ = .915 - row * .052
            ok, q, nn, _ = BD.closest_point_on_mesh(Vector((C(a) * .5, S(a) * .5, z_))); sd = Vector((0, 0, 1)).cross(nn).normalized(); up = nn.cross(sd).normalized()
            q = q + nn * (.012 + .003 * row)
            o = plate('sl', [(-.032, .03), (.032, .03), (.034, -.02), (0, -.046), (-.034, -.02)], 0, .012, iron if (k + row) % 5 else steel, bevel=.003)
            o.data.transform(Matrix((( sd.x, up.x, nn.x, q.x), (sd.y, up.y, nn.y, q.y), (sd.z, up.z, nn.z, q.z), (0, 0, 0, 1))) @ Matrix.Rotation(-.12, 4, 'X'))
            ball('rv', q + up * .014 + nn * .013, .0065, gold, 7, 1, 5)
    # a pouch and a coil of line hang from the belt
    box('po', (.2, -.2, .6), (.11, .07, .12), leather, (0, 0, math.radians(38)), bevel=.018, seg=2); box('pf', (.207, -.209, .635), (.12, .075, .05), leather, (0, 0, math.radians(38)), bevel=.014, seg=2); ball('pb', (.231, -.24, .612), .013, gold, 9, 1, 6)
    for j in range(4):
        spike('cl', [(-.215 - .012 * j + C(2 * PI * k / 18) * .012, -.165 + C(2 * PI * k / 18) * (.05 - .004 * j) - .012 * j, .585 + S(2 * PI * k / 18) * (.075 - .004 * j), .0105) for k in range(19)], bone, 7, smooth=70)
    limb_of(5, 0, 1.08)
    # fur hood round an iron mask with breathing slots
    loft('hd', [(-.1, 0, 1.2, .1, .13, .13, 2.2), (-.02, 0, 1.23, .15, .17, .16, 2.3), (.08, 0, 1.23, .15, .16, .16, 2.3), (.16, 0, 1.2, .08, .09, .1, 2.1)], coat, seg=26, smooth=70)
    for k in range(22):
        t = 2 * PI * k / 22
        x, z = C(t) * .135, 1.215 + S(t) * .155
        spike('fh', bend([(x * .85, -.07, 1.215 + (z - 1.215) * .85, .03), (x * 1.08, -.115, 1.215 + (z - 1.215) * 1.08, .04), (x * 1.38, -.09, 1.215 + (z - 1.215) * 1.36, .02), (x * 1.5, -.06, 1.215 + (z - 1.215) * 1.48, .003)], 2), fur, 7, smooth=80)
    mk = loft('mk', [(-.185, 0, 1.19, .03, .07, .09, 2.1), (-.165, 0, 1.195, .075, .11, .125, 2.3), (-.12, 0, 1.2, .108, .13, .145, 2.4), (-.08, 0, 1.2, .1, .12, .13, 2.3)], iron, seg=26, smooth=55)
    carve(mk, *[box('s', (sx * .045, -.18, 1.225), (.074, .1, .036), dark, (0, sx * .24, 0)) for sx in (-1, 1)], *[box('v', (sx * .022 * k, -.18, 1.115), (.009, .1, .05), dark) for sx in (-1, 1) for k in (.5, 1.5)])
    mirror(ball('ey', (.048, -.15, 1.228), .03, eye, 14, .8, 8))
    spike('rg', bend([(0, -.15, 1.32, .008), (0, -.186, 1.24, .012), (0, -.196, 1.16, .012), (0, -.18, 1.09, .006)], 3), steel, 7, smooth=60)
    # beard of icicles
    for k, (x, l) in enumerate(((-.06, .1), (-.03, .16), (0, .2), (.032, .15), (.062, .09))): spike('ic', [(x, -.15 + abs(x) * .3, 1.085, .021), (x * 1.05, -.165 + abs(x) * .3, 1.085 - l * .5, .015), (x * 1.1, -.17 + abs(x) * .3, 1.085 - l, .002)], ice, 7)
    limb_of()
    # boots under the coat
    limb_of(1, 0, .52)
    L = [spike('tg', [(.115, 0, .54, .095), (.12, -.02, .32, .082)], leather, 14, smooth=70), ball('kn', (.12, -.02, .32), .083, leather, 14, 1, 8)]
    knee_of(-.02, .32)
    L += [tube('bt', (.12, .01, 0), [(.33, .078), (.28, .098), (.12, .088), (.06, .09)], leather, seg=18, axis='Z', smooth=70),
          loft('bf', [(.1, .12, .05, .05, .05, .05, 2.4), (.03, .12, .06, .082, .07, .06, 2.5), (-.09, .124, .05, .086, .045, .05, 2.6), (-.19, .13, .04, .055, .025, .035, 2.4)], leather, seg=18, smooth=70),
          tube('bs', (.12, .01, .2), [(-.015, .094), (-.01, .104), (.01, .104), (.015, .094)], iron, seg=18, axis='Z', smooth=50)]
    mirror(fuse(L), 2)
    for side, kind in ((1, 3), (-1, 4)):
        limb_of(kind, 0, 1.0)
        a, e, h = Vector((side * .275, 0, .97)), Vector((side * .36, .02, .77)), Vector((side * .3, -.2, .7))
        ball('sh', a, .125, coat, 16, 1, 9)
        spike('ua', bend([(*a, .115), (*a.lerp(e, .5), .108), (*e, .09)], 3), coat, 16, smooth=70)
        knee_of(e.y, e.z)
        ball('ej', e, .09, coat, 14, 1, 8)
        spike('fa', bend([(*e, .088), (*e.lerp(h, .5), .09), (*e.lerp(h, .8), .078)], 3), coat, 16, smooth=70)
        for k in range(11):
            t = 2 * PI * k / 11; d = (h - e).normalized(); u = d.cross(Vector((0, 0, 1))).normalized(); v = d.cross(u); c = e.lerp(h, .72)
            spike('fc', [(*(c + (u * C(t) + v * S(t)) * .066), .028), (*(c + d * .045 + (u * C(t) + v * S(t)) * .09), .026), (*(c + d * .1 + (u * C(t) + v * S(t)) * .098), .003)], fur, 6, smooth=80)
        fist(h + (h - e).normalized() * .035, 1.5, leather, (0, .12, 1), side)
        limb_of(kind, 0, 1.0)
        # an iron shoulder in two plates; the frost grows out of the top one
        for j, rr in ((1, .132), (0, .15)):
            c_ = a.lerp(e, j * .44) + Vector((side * .012, 0, .012))
            o = tube('pd', (0, 0, 0), [(-.05, rr), (-.055, rr + .008), (-.02, rr * .985), (.03, rr * .86), (.07, rr * .6), (.09, rr * .22), (.08, rr * .2), (.02, rr * .83), (-.045, rr * .95)], iron, seg=22, axis='Z', cap=False, smooth=50)
            o.data.transform(Matrix.Translation(c_) @ Matrix.Rotation(side * math.radians(24 + j * 10), 4, 'Y'))
            sp = spike('pt', [(C(2 * PI * k / 24) * (rr + .004), S(2 * PI * k / 24) * (rr + .004), -.05, .009) for k in range(25)], gold, 6, smooth=70)
            sp.data.transform(Matrix.Translation(c_) @ Matrix.Rotation(side * math.radians(24 + j * 10), 4, 'Y'))
        for k, (dx, dy, r, l, lx, ly) in enumerate(((.0, .0, .05, .22, .06, 0), (.07, -.05, .036, .14, .08, -.04), (.05, .07, .038, .15, .06, .05), (-.05, .03, .03, .11, .0, .03))):
            spike('gm', [(a.x + side * (dx - .02), a.y + dy, a.z + .04, r * 1.05), (a.x + side * (dx + lx * .25), a.y + dy + ly * .3, a.z + .04 + l * .55, r), (a.x + side * (dx + lx * 1.1), a.y + dy + ly, a.z + .06 + l * 1.25, .003)], ice, 6)
    # harpoon: barbed head, wrapped shaft, coil of rope
    limb_of(4, 0, 1.0); knee_of(.02, .77)
    X, Y, Z = -.3 - .008, -.235, .69
    ax = Vector((0, .12, 1)).normalized(); O_ = Vector((X, Y, Z)); pt = lambda t: O_ + ax * t
    spike('sf', [(*pt(-.6), .015), (*pt(-.58), .022), (*pt(.6), .02), (*pt(.72), .024)], wood, 10, smooth=60)
    tube('fr', (0, 0, 0), [(-.06, .024), (-.05, .034), (.05, .028), (.06, .02)], iron, seg=14, axis='Z', smooth=50).data.transform(Matrix.Translation(pt(.72)) @ ax.to_track_quat('Z', 'Y').to_matrix().to_4x4())
    spike('ir', [(*pt(.74), .014), (*pt(.92), .013)], steel, 8)
    o = plate('hp', [(0, .2), (.05, .03), (.062, -.075), (.022, -.02), (.014, -.03), (-.014, -.03), (-.022, -.02), (-.062, -.075), (-.05, .03)], 0, .02, steel, bevel=.004)
    o.data.transform(Matrix.Translation(pt(.93)) @ ax.to_track_quat('Z', 'Y').to_matrix().to_4x4() @ Matrix.Rotation(PI / 2, 4, 'X'))
    for k in range(7): tube('wr', (0, 0, 0), [(-.01, .02), (0, .03), (.01, .02)], bone, seg=12, axis='Z', cap=False, smooth=70).data.transform(Matrix.Translation(pt(.3 + k * .018)) @ ax.to_track_quat('Z', 'Y').to_matrix().to_4x4())
    limb_of()
    return 1024, 2.


def diver():
    """Half man, half pike: runs bent low, sail of spines along the back."""
    sk = spotted('sk', '#3f8a84', '#1a4152', '#a8c878', 15., .42)
    belly = skin_('bl', '#a9c9b4', '#7da396', .5)
    fin = material('fin', '#c4623a', '#7c3040', rough=.35, bump=.3, bump_scale=20, grime=.4, emit='#ff6a30', emit_fn=lambda g, co, f, ao: .06)
    bone, dark, rag, rust = mats('bone', 'dark', 'rag', 'rust')
    eye = glow('eye', '#ffc84a', '#201002')
    # body leans forward: one flowing back from the nape to the tail
    S_ = [(.2, 0, .52, .1, .1, .1, 2.1), (.13, 0, .56, .15, .13, .13, 2.2), (.02, 0, .66, .165, .16, .15, 2.3), (-.1, 0, .79, .19, .17, .16, 2.3), (-.2, 0, .89, .17, .14, .15, 2.2), (-.28, 0, .94, .1, .1, .1, 2.1)]
    loft('bd', S_, sk, seg=28, smooth=70)
    loft('bl', [(y - .035, x, z - .045, w * .8, u * .8, d * .92, n) for y, x, z, w, u, d, n in S_[1:5]], belly, seg=24, smooth=70)
    # scales along the spine and flanks catch the light
    BD = PARTS[-2]
    for k in range(3):
        for sx in (-1, 1): sew(BD, [(sx * .2, -.12 + k * .035, .97 - k * .035), (sx * .24, -.13 + k * .035, .89 - k * .035), (sx * .2, -.18 + k * .035, .8 - k * .03)], dark, .009, .0, 4)
    for row in range(7):
        for sx in (-1, 1):
            for j in range(3):
                ok, q, nn, _ = BD.closest_point_on_mesh(Vector((sx * (.07 + j * .055), .24 - row * .062 + .05 * j * .3, .72 + row * .055 - j * .04 + .05)))
                d = Vector((0, .5, -.8)); d = (d - nn * d.dot(nn)).normalized()
                spike('sc', [(*(q - d * .02), .012), (*(q + nn * .004), .026), (*(q + d * .035 + nn * .006), .003)], fin if row % 3 == 0 and j == 0 else sk, 6, .4, smooth=60)
    # tail
    limb_of(6, .15, .55)
    spike('tl', bend([(0, .15, .54, .095), (0, .3, .47, .062), (0, .43, .48, .034), (0, .52, .54, .014)], 4), sk, 14, smooth=70)
    def sail(P, H, mat, th=.012):
        """A fin between spines: P are the roots, H the tips."""
        for a, b in zip(P, H): spike('ry', bend([(*a, .011), (*a.lerp(b, .6), .008), (*b, .0025)], 2), bone, 6, smooth=60)
        rows = []
        for k in range(len(P) - 1):
            m0, m1 = P[k].lerp(P[k + 1], .5), H[k].lerp(H[k + 1], .5).lerp(P[k].lerp(P[k + 1], .5), .22)
            rows += [(P[k], H[k].lerp(P[k], .06)), (m0, m1)]
        rows.append((P[-1], H[-1].lerp(P[-1], .06)))
        V = [p for a, b in rows for p in (a, b)]; V = [p + Vector((s * th / 2, 0, 0)) for s in (-1, 1) for p in V]
        n = len(rows) * 2; F = []
        for r in range(len(rows) - 1):
            f = (r * 2, r * 2 + 1, r * 2 + 3, r * 2 + 2); F += [f, tuple(n + j for j in f[::-1])]
        ed = [i * 2 for i in range(len(rows))] + [i * 2 + 1 for i in range(len(rows) - 1, -1, -1)]
        F += [(ed[k], n + ed[k], n + ed[(k + 1) % n], ed[(k + 1) % n]) for k in range(n)]
        obj('fn', V, F, mat, smooth=60)
    sail([Vector((0, .44, .46)), Vector((0, .5, .52)), Vector((0, .52, .56))], [Vector((0, .6, .36)), Vector((0, .7, .56)), Vector((0, .6, .74))], fin)
    limb_of()
    B = [(-.2, 1.02), (-.13, .985), (-.05, .925), (.03, .845), (.11, .72), (.18, .62)]
    L_ = [.13, .24, .28, .25, .19, .1]
    sail([Vector((0, y, z - .02)) for y, z in B], [Vector((0, y + l * .75, z + l * .8)) for (y, z), l in zip(B, L_)], fin)
    # pike's head: long jaws full of needles
    limb_of(5, -.22, .96)
    up = loft('uj', [(-.17, 0, .97, .09, .08, .08, 2.1), (-.26, 0, 1.0, .118, .105, .07, 2.3), (-.36, 0, .995, .105, .085, .035, 2.4), (-.47, 0, .97, .072, .055, .022, 2.5), (-.57, 0, .95, .055, .035, .02, 2.5), (-.62, 0, .945, .03, .018, .014, 2.2)], sk, seg=26, smooth=70)
    loft('lj', [(-.2, 0, .93, .07, .03, .06, 2.1), (-.29, 0, .9, .092, .025, .05, 2.3), (-.42, 0, .865, .068, .02, .035, 2.4), (-.55, 0, .85, .048, .018, .028, 2.4), (-.61, 0, .855, .022, .014, .016, 2.2)], belly, seg=24, smooth=70)
    loft('mt', [(-.22, 0, .945, .07, .03, .04, 2), (-.4, 0, .925, .058, .035, .045, 2), (-.5, 0, .905, .035, .025, .03, 2)], dark, seg=16, smooth=70)
    for sx in (-1, 1):
        for k in range(7):
            y = -.36 - k * .037; w = .088 - k * .008
            spike('tu', [(sx * w, y, .965 - k * .004, .009), (sx * w * .96, y - .006, .915 - k * .002, .0015)], bone, 5)
            spike('td', [(sx * (w - .016), y + .012, .873 - k * .003, .009), (sx * (w - .014), y + .004, .93 - k * .004, .0015)], bone, 5)
        ball('es', (sx * .092, -.325, 1.045), .034, sk, 14, 1, 8); ball('ey', (sx * .108, -.338, 1.05), .025, eye, 12, 1, 7); ball('pu', (sx * .126, -.349, 1.053), .0095, dark, 8, 1, 5)
    for sx in (-1, 1): sail([Vector((sx * .1, -.22, 1.02)), Vector((sx * .112, -.2, .97)), Vector((sx * .1, -.19, .92))], [Vector((sx * .22, -.08, 1.1)), Vector((sx * .27, -.06, .97)), Vector((sx * .2, -.07, .86))], fin)
    limb_of()
    # legs folded like a runner's, webbed feet
    limb_of(1, .1, .56)
    H, K, A = Vector((.11, .1, .55)), Vector((.17, -.07, .36)), Vector((.17, .1, .13))
    L = [spike('tg', bend([(*H, .1), (*H.lerp(K, .5), .092), (*K, .062)], 3), sk, 16, smooth=70), ball('kn', K, .064, sk, 14, 1, 8)]
    knee_of(K.y, K.z)
    L += [spike('ca', bend([(*K, .062), (*K.lerp(A, .4), .06), (*A, .036)], 3), sk, 14, smooth=70), spike('mt', [(*A, .038), (.172, .03, .05, .034), (.175, -.03, .03, .03)], sk, 12, smooth=70), ball('an', A, .043, sk, 14, 1, 8)]
    for j in range(4): L.append(spike('sh', [(*(K.lerp(A, .12 + j * .19) + Vector((0, -.052 + j * .003, .012))), .016), (*(K.lerp(A, .2 + j * .19) + Vector((0, -.064 + j * .003, -.0))), .026), (*(K.lerp(A, .33 + j * .19) + Vector((0, -.05 + j * .004, -.004))), .003)], fin if j == 0 else sk, 7, .6, smooth=60))
    T_ = [Vector((.175 + u, -.17 + abs(u) * .5, .012)) for u in (-.085, -.03, .03, .085)]
    for t in T_: L.append(spike('to', [(.175 + (t.x - .175) * .3, -.02, .028, .017), (*t.lerp(Vector((.175, 0, .03)), .4), .013), (*t, .003)], sk, 7, smooth=60))
    V = [Vector((.175, -.0, .034))] + [q for a, b in zip(T_, T_[1:]) for q in (a.lerp(Vector((.175, 0, .03)), .1), a.lerp(b, .5).lerp(Vector((.175, 0, .03)), .28))] + [T_[-1].lerp(Vector((.175, 0, .03)), .1)]
    n = len(V); V = V + [v - Vector((0, 0, .01)) for v in V]
    L.append(obj('wb', V, [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)], fin, smooth=60))
    mirror(fuse(L), 2)
    for s in (1, -1): limb_arm(s, sk, (.18, -.14, .88), (.3, -.1, .7), (.25, -.32, .6), .046, .88, bone, fin, 1.7)
    for sx, kind in ((1, 3), (-1, 4)):
        limb_of(kind, -.14, .88); knee_of(-.1, .7)
        sail([Vector((sx * .3, -.09, .74)), Vector((sx * .3, -.14, .68)), Vector((sx * .285, -.21, .65))], [Vector((sx * .4, .06, .82)), Vector((sx * .42, .02, .7)), Vector((sx * .36, -.05, .6))], fin)
    limb_of(6, .02, .6)
    gown([(.655, .168, .16, .05), (.61, .2, .188, .045), (.56, .245, .232, .04), (.45, .262, .25, .035)], rag, 40, 7, .06, .09, 4, .05)
    GN = PARTS[-1]
    for dz in (0, .022): zigzag(GN, .612 + dz, .612 + dz, 18, bone if dz else dark, .011, .045, .004)
    limb_of()
    # a string of teeth and shells round the neck
    NK = [(C(math.radians(a)) * .165, -.17 + S(math.radians(a)) * .12 - .02, .845 + .06 * abs(C(math.radians(a))) ** 2) for a in range(180, 361, 12)]
    BL = PARTS[1]; NN = []
    for q0 in NK:
        ok, q, nn, _ = BL.closest_point_on_mesh(Vector(q0)); NN.append(q + nn * .012)
    spike('ns', [(*q, .007) for q in NN], dark, 6, smooth=70)
    for k, q in enumerate(NN[2:-2]):
        d = Vector((0, -.35, -1)).normalized(); l = .055 if k % 2 else .085
        spike('nt', [(*q, .013), (*(q + d * l * .4), .014), (*(q + d * l), .002)], bone if k % 3 else rust, 7, smooth=60)
    return 1024, 1.7


def singer():
    """A drowned girl who sings: hair and dress float as if she were still under water."""
    def watery(g, co, c, f, ao):
        z = g.m('ADD', g.sep(co)[2], g.m('MULTIPLY', g.noise(co, 6, 4, .6), .22))
        low = g.m('SUBTRACT', 1, g.step(z, .16, .72))
        weave = g.step(g.noise(g.vm('MULTIPLY', co, (50, 50, 10)), 2, 3), .42, .6)
        c = g.mix(g.m('MULTIPLY', low, .88), c, (*srgb('#1f6a78'), 1))
        return g.mix(g.m('MULTIPLY', weave, .14), c, (*srgb('#4a8c98'), 1)), g.m('MULTIPLY', weave, .2)
    dress = material('dress', '#dbe8ea', '#a4c6cc', rough=.7, paint=watery, grime=.5, bump=.2, bump_scale=18, emit='#9ff5dc', emit_fn=lambda g, co, f, ao: g.m('MULTIPLY', g.m('MULTIPLY_ADD', g.step(g.sep(co)[2], .9, .1), .2, .03), ao))
    sk = skin_('sk', '#cfe2dc', '#9cc0be', .45)
    hair = material('hair', '#2f6f62', '#173e40', rough=.35, bump=.5, bump_scale=34, grime=.4)
    ice, gold, dark, jade = mats('ice', 'gold', 'dark', 'jade')
    pearl = material('pearl', '#f4f1e6', '#cfd8dc', rough=.18, grime=.3)
    eye = glow('eye', '#b8ffe4', '#04181c')
    green = material('weed', '#6f8a3c', '#3c5a2c', rough=.4, bump=.2)
    limb_of(6, 0, .74)
    gown([(.78, .115, .095, 0), (.66, .15, .13, 0), (.5, .19, .17, .02), (.32, .235, .215, .05), (.16, .27, .25, .1), (.05, .25, .24, .16)], dress, 60, 9, .16, .16, 11, .05)
    GN = PARTS[-1]
    # gold thread along the skirt, a pearl in every arch
    for z0_, z1_, y_ in ((.225, .285, .08), (.47, .51, .03)):
        zigzag(GN, z0_, z1_, 24, gold, .007, y_, .004, True); zigzag(GN, z1_ + .022, z1_ + .022, 24, gold, .005, y_)
        for k in range(12):
            q, d = on(GN, 2 * PI * (k * 2 + 1) / 24, z0_ + (z1_ - z0_) * .75, y_); ball('pe', q + d * .006, .0125, pearl, 8, 1, 5)
    limb_of()
    loft('bs', [(-.105, 0, .88, .05, .07, .09, 2.1), (-.085, 0, .88, .105, .12, .12, 2.3), (0, 0, .88, .14, .14, .13, 2.4), (.07, 0, .88, .11, .13, .12, 2.3), (.095, 0, .88, .05, .08, .08, 2.1)], dress, seg=26, smooth=70)
    tube('ss', (0, 0, .77), [(-.025, .118), (-.018, .132), (.018, .132), (.025, .118)], gold, seg=28, axis='Z', smooth=60).data.transform(Matrix.Scale(.85, 4, (0, 1, 0)))
    mirror(loft('ch', [(-.06, .055, .995, .05, .025, .04, 2.2), (.0, .075, 1.0, .07, .03, .05, 2.3), (.05, .06, .99, .045, .025, .04, 2.2)], sk, seg=16, smooth=70))
    ball('brc', (0, -.112, .965), .027, jade, 14, 1, 8); tube('brr', (0, -.108, .965), [(-.006, .026), (-.004, .037), (.006, .037), (.01, .026)], gold, seg=18, cap=False, smooth=60)
    BS = [o for o in PARTS if o.name.startswith('bs')][-1]
    # the bodice is laced, two strings of pearls lie on the breast
    for j in range(4):
        for sg in (-1, 1): sew(BS, [(sg * .036, -.3, .915 - j * .032), (-sg * .036, -.3, .885 - j * .032)], gold, .0055, .003, 3)
    for r_, z_ in ((.085, .985), (.115, .955)):
        for k in range(13):
            a = math.radians(200 + 140 * k / 12); x = C(a) * r_; ok, q, nn, _ = BS.closest_point_on_mesh(Vector((x, -.3, z_ + .06 * (abs(x) / r_) ** 2)))
            ball('pn', q + nn * .007, .0105, pearl, 8, 1, 5)
    limb_of(5, 0, 1.02)
    spike('nk', [(0, .0, .98, .05), (0, -.005, 1.05, .043), (0, -.015, 1.12, .045)], sk, 14, smooth=70)
    face(1.2, -.03, .96, sk, dark, eye, .036, .008, 1.4)
    # heavy hair: a cap of locks that streams back and to the sides
    rnd = random.Random(2)
    for k in range(34):
        a = math.radians(-14 + 208 * (k % 17) / 16)
        lay = k // 17
        x, y = C(a), S(a)
        l = rnd.uniform(.42, .72) + lay * .12
        sw = rnd.uniform(-.06, .06)
        spike('hr', bend([(x * .02, .0, 1.335 + lay * .008, .026), (x * .088, y * .09 - .0, 1.31, .032), (x * .118, .012 + y * .125, 1.21, .032), (x * .15 + sw * .4, .06 + y * .17, 1.21 - l * .42, .028), (x * .2 + sw, .13 + y * .21, 1.21 - l * .72, .019), (x * .23 + sw * 1.6, .22 + y * .23, 1.21 - l * .9, .003)], 3), hair, 7, .75, smooth=80)
    # crown of ice and water flowers
    q = Matrix.Translation((0, -.005, 1.3)) @ Matrix.Rotation(math.radians(-10), 4, 'X')
    spike('cr', [(*(q @ Vector((C(a) * .118, S(a) * .125, .0))), .011) for a in [2 * PI * k / 24 for k in range(25)]], green, 7, smooth=70)
    for k in range(9):
        a = 2 * PI * k / 9 - PI / 2; h = .2 if k == 0 else .15 if k in (1, 8, 4, 5) else .11
        p = q @ Vector((C(a) * .12, S(a) * .127, .0)); d = (q.to_3x3() @ Vector((C(a) * .35, S(a) * .35, 1))).normalized()
        spike('ci', [(*(p - d * .01), .013), (*(p + d * h * .35), .02), (*(p + d * h), .002)], ice, 6)
    for a in (.2, 1.4, 2.7, 3.6, 5.6):
        p = q @ Vector((C(a) * .128, S(a) * .135, .01))
        for j in range(5):
            b = j * 1.257
            ball('pt', p + Vector((C(b) * .018, S(b) * .018, .006)), .013, dress, 7, .7, 5)
        ball('pc', p + Vector((0, 0, .014)), .01, gold, 7, 1, 5)
    # arms opened as if holding the note
    for s in (1, -1):
        limb_arm(s, sk, (.135, 0, .97), (.27, -.06, .87), (.36, -.24, .98), .031, .96, None, None, 1.5)
        kind = 3 if s > 0 else 4
        limb_of(kind, 0, .96)
        # long sleeve hangs from the elbow
        n2 = 22; P = [(s * .13, .0, .97, .055, .055, 0), (s * .2, -.03, .915, .056, .062, 0), (s * .275, -.07, .885, .06, .085, .5), (s * .315, -.15, .92, .066, .12, 1.), (s * .335, -.19, .945, .075, .15, 1.7)]
        P2 = P + [(s * .333, -.185, .943, .063, .13, 1.7), (s * .31, -.14, .915, .04, .05, .2)]
        V, F = [], []
        for x, y, z, w, h, sag in P2:
            for i in range(n2):
                a = 2 * PI * i / n2
                V.append((x + C(a) * w, y + (.03 * S(a * 3) * sag * .5 if S(a) < 0 else 0), z + (S(a) * h * .6 if S(a) > 0 else S(a) * h * (1 + sag * (1 + .22 * S(i * 2.4))))))
        for r in range(len(P2) - 1): F += [(r * n2 + i, r * n2 + (i + 1) % n2, (r + 1) * n2 + (i + 1) % n2, (r + 1) * n2 + i) for i in range(n2)]
        F += [tuple(range(n2)), tuple(range((len(P2) - 1) * n2, len(P2) * n2))]
        sv = obj('sv', V, F, dress, smooth=75)
        x, y, z, w, h, sag = P[-1]
        spike('se', [(*(Vector(V[4 * n2 + i % n2]) + Vector((s * .002, -.002, 0))), .0065) for i in range(n2 + 1)], gold, 6, smooth=70)
    limb_of(6, 0, .74)
    for x, y in ((.09, -.14), (-.1, -.13), (.13, .06)): weed([(x, y, .77), (x * 1.25, y * 1.45, .55), (x * 1.5, y * 1.65 + .0, .34)], green, .017, x * 7)
    limb_of()
    return 1024, 1.9


def golem():
    """Winter that stood up: a hill of old ice with stones and a whole rowing boat frozen into its back."""
    ice, stone, wood, dark, iron = mats('ice', 'dstone', 'dwood', 'dark', 'iron')
    old = aged('oldice', '#5788a8', '#274c6c', .32, scale=4.5)
    pale = aged('paleice', '#93bfd6', '#5486a8', .28, scale=5.5, deep='#2f5f80')
    snow = material('snow', '#e2ebf5', '#b0c2d8', rough=.95, bump=.7, bump_scale=22, grime=.5)
    eye = glow('eye', '#8ff4ff', '#04181c')
    rnd = random.Random(6)
    def lump(c, s, mat, seed): return rock(c, [v * .56 for v in s], mat, seed, 9)
    lump((0, .02, .84), (.92, .74, .72), old, 3); lump((0, -.06, .62), (.66, .58, .46), pale, 8)
    lump((.24, .04, 1.08), (.46, .5, .42), old, 12); lump((-.26, .04, 1.08), (.5, .52, .44), old, 15); lump((0, .16, 1.12), (.6, .46, .4), stone, 21)
    BODY = list(PARTS)
    from mathutils.bvhtree import BVHTree
    def trees(objs):
        bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
        return [BVHTree.FromObject(o, dg) for o in objs]
    def settle(objs, cx, cy, a_, b_, n, thick=.075, seed=0):
        """Snow lies where it can: soft heaps on whatever is below, icicles along the lower edge."""
        T_, R_, out = trees(objs), random.Random(seed), []
        def top(x, y):
            H_ = [t.ray_cast(Vector((x, y, 3)), Vector((0, 0, -1)))[0] for t in T_]; H_ = [h for h in H_ if h]
            return max(H_, key=lambda h: h.z) if H_ else None
        for k in range(n):
            q = math.sqrt((k + .5) / n); t = k * 2.4; p = top(cx + C(t) * a_ * q, cy + S(t) * b_ * q)
            if p is None: continue
            r_ = thick * (1.45 - .6 * q) * R_.uniform(.92, 1.12)
            out.append(ball('sn', p + Vector((0, 0, r_ * .12)), r_ * 1.3, snow, 16, .6, 8))
        for k in range(9):
            t = 2 * PI * k / 9 + R_.uniform(-.2, .2); p = top(cx + C(t) * a_ * 1.08, cy + S(t) * b_ * 1.08)
            if p is None: continue
            l = R_.uniform(.06, .14); o_ = Vector((C(t), S(t), 0)) * .02
            spike('id', [(*(p + Vector((0, 0, .02))), .02), (*(p + o_ - Vector((0, 0, l * .4))), .014), (*(p + o_ - Vector((0, 0, l))), .002)], ice, 6)
        return out
    settle([BODY[2]], .27, .1, .17, .17, 16, .08, 1); settle([BODY[3]], -.29, .1, .18, .18, 17, .085, 2); settle([BODY[4]], 0, .24, .2, .1, 12, .07, 3)
    for x, y, z, r, h, lx, ly in ((.2, .26, 1.18, .07, .34, .12, .16), (-.22, .24, 1.2, .08, .4, -.12, .16), (.03, .32, 1.2, .06, .3, .02, .2), (.36, .1, 1.16, .05, .22, .16, .05), (-.4, .12, 1.18, .055, .26, -.16, .06)): spike('gm', [(x, y, z - .06, r * .8), (x + lx * .3, y + ly * .3, z + h * .4, r), (x + lx * 1.2, y + ly * 1.2, z + h * 1.05, .003)], ice, 6)
    # head sunk between the shoulders
    limb_of(5, -.2, 1.1)
    hd = lump((0, -.32, 1.22), (.44, .4, .42), pale, 31)
    carve(hd, *[loft('c', [(-.62, sx * .09, 1.235, .07, .052, .05, 2.2), (-.44, sx * .085, 1.23, .055, .042, .04, 2.1)], dark, seg=14) for sx in (-1, 1)])
    mirror(ball('ey', (.088, -.485, 1.235), .043, eye, 16, 1, 9))
    # a heavy frown of stone, a broken nose, cheeks
    mirror(spike('bw', bend([(.012, -.525, 1.262, .034), (.09, -.535, 1.305, .05), (.175, -.47, 1.35, .044), (.215, -.38, 1.36, .02)], 3), stone, 8, .8, smooth=35))
    lump((0, -.52, 1.175), (.13, .15, .2), pale, 35)
    # a crown of shards grows out of the skull, moustache and beard hang from it
    for x, y, h, rr in ((0, -.3, .3, .05), (.09, -.28, .23, .042), (-.09, -.28, .25, .042), (.165, -.24, .16, .034), (-.165, -.24, .14, .034), (.05, -.2, .2, .036), (-.06, -.2, .17, .036)):
        spike('cr', [(x * .9, y, 1.34 - abs(x) * .3, rr * .9), (x * 1.15, y + .015, 1.38 - abs(x) * .3 + h * .3, rr), (x * 1.7, y + .06, 1.38 - abs(x) * .3 + h, .003)], ice, 6)
    mirror(spike('ms', bend([(.01, -.53, 1.115, .03), (.09, -.535, 1.09, .032), (.17, -.5, 1.02, .02), (.2, -.48, .95, .003)], 3), ice, 7))
    for k, (x, l) in enumerate(((-.1, .15), (-.055, .23), (0, .28), (.05, .21), (.1, .16))): spike('bd', [(x, -.47 + abs(x) * .3, 1.1, .034), (x * 1.05, -.5 + abs(x) * .3, 1.08 - l * .5, .025), (x * 1.1, -.5 + abs(x) * .3, 1.07 - l * 1.05, .002)], ice, 7)
    limb_of(1, 0, .56)
    L = [lump((.22, 0, .47), (.34, .36, .32), old, 41)]
    knee_of(-.03, .33)
    L += [lump((.235, -.01, .22), (.3, .32, .3), pale, 44), lump((.24, -.05, .07), (.38, .46, .17), stone, 47)]
    mirror(fuse(L), 2)
    for side, kind in ((1, 3), (-1, 4)):
        limb_of(kind, 0, 1.06)
        k = 1 if side > 0 else 1.12
        lump((side * .47, -.02, .98), (.38 * k, .4 * k, .44 * k), pale, 51 + side)
        lump((side * .56, -.03, .77), (.27 * k, .28 * k, .28 * k), stone, 55 + side)
        knee_of(-.03, .74)
        lump((side * .57, -.13, .57), (.33 * k, .36 * k, .36 * k), old, 59 + side); lump((side * .55, -.24, .38), (.42 * k, .44 * k, .36 * k), pale, 63 + side)
        for j in range(4): lump((side * (.55 + (j - 1.5) * .09), -.4 + abs(j - 1.5) * .02, .33), (.095, .16, .17), old, 70 + j)
        for j in range(3): spike('ga', [(side * (.66 + .01 * j), -.06 - j * .1, .62 - j * .07, .04), (side * (.72 + .01 * j), -.06 - j * .1, .7 - j * .07, .035), (side * (.8 + .01 * j), -.04 - j * .1, .8 - j * .07, .002)], ice, 6)
    limb_of()
    # the boat: broken ribs and planks stick out of the back
    q = Matrix.Translation((.06, .27, .92)) @ Matrix.Rotation(math.radians(24), 4, 'Y') @ Matrix.Rotation(math.radians(-14), 4, 'X')
    for sx in (-1, 1):
        for j in range(4):
            w = [.02, .12, .17, .185][j]
            spike('pl', bend([(*(q @ Vector((sx * w * .2, .1 - j * .035, .52 - j * .02))), .02), (*(q @ Vector((sx * w, .12 - j * .045, .24))), .034), (*(q @ Vector((sx * w * 1.05, .1 - j * .045, -.1))), .034), (*(q @ Vector((sx * w * .9, .06 - j * .04, -.34 - .05 * (j % 2)))), .02)], 3), wood, 5, .5, smooth=40)
    spike('kl', bend([(*(q @ Vector((0, .04, .66))), .018), (*(q @ Vector((0, .12, .5))), .03), (*(q @ Vector((0, .16, .1))), .032), (*(q @ Vector((0, .12, -.36))), .024)], 3), wood, 8, smooth=60)
    # the anchor chain lies on the ice of the chest
    TB = trees(BODY)
    W = []
    for k in range(25):
        a = math.radians(-20 - 150 * k / 24); z = 1.02 - .3 * k / 24 - .06 * S(PI * k / 24); o_ = Vector((C(a), S(a), 0))
        hits = [t.ray_cast(Vector((0, 0, z)) + o_ * 1.2, -o_)[0] for t in TB]; hits = [h for h in hits if h]
        W.append(max(hits, key=lambda h: h.length_squared) + o_ * .02)
    for _ in range(4): W = [W[0]] + [b.lerp((a + c) / 2, .5) for a, b, c in zip(W, W[1:], W[2:])] + [W[-1]]
    chain([w + Vector((w.x, w.y, 0)).normalized() * .012 for w in W], iron, .036, .0105)
    return 1024, 2.3


def morena():
    """The winter herself: seen big, so every side is finished. Ice for a crown, a sickle for the living."""
    dress = material('dress', '#23385e', '#142340', rough=.6, bump=.25, bump_scale=16, grime=.6)
    under = material('under', '#b8cfe2', '#7b9cc0', rough=.55, bump=.2, bump_scale=16, grime=.4)
    fur = material('fur', '#eef3f8', '#b9c8d8', rough=.95, bump=.8, bump_scale=30, grime=.6)
    sk = skin_('sk', '#d9e8f0', '#a9c4d6', .4)
    hair = material('hair', '#f0f5fa', '#a8bccf', rough=.4, bump=.6, bump_scale=36, grime=.5)
    ice, silver, dark, wood = mats('ice', 'steel', 'dark', 'dwood')
    eye = glow('eye', '#7fe8ff', '#04202c'); core = glow('core', '#7fe4ff', '#062230', 5)
    rnd = random.Random(12)
    limb_of(6, 0, .8)
    gown([(.86, .125, .1, 0), (.74, .155, .13, 0), (.56, .2, .18, .01), (.36, .27, .25, .04), (.18, .34, .33, .09), (.04, .39, .4, .14)], dress, 72, 11, .1, .04, 5, .04)
    # frost climbs from the hem: a ring of crystals sewn to the cloth
    for k in range(26):
        a = 2 * PI * k / 26; r = 1 + .05 * S(k * 2.3); h = .1 + .09 * abs(S(k * 1.7))
        x, y = C(a) * .385 * r, .135 + S(a) * .395 * r
        spike('fz', [(x, y, .02, .03), (x * .97, y * .97 + .004, .02 + h * .4, .026), (x * .9, .135 + (y - .135) * .9, .02 + h, .002)], ice, 6)
    strip([((-.05 - .05 * t, -(.108 + .14 * t + .0 * t) - .02, .8 - .76 * t), (.05 + .05 * t, -(.108 + .14 * t) - .02, .8 - .76 * t)) for t in [k / 9 for k in range(10)]], under, .02)
    for k in range(4):
        t = .14 + k * .22; y, z = -(.108 + .14 * t) - .036, .8 - .76 * t
        for j in range(3): spike('sn', [(-.03 * C(j * 1.047) * (1 + t * .5), y, z - .03 * S(j * 1.047) * (1 + t * .5), .005), (.03 * C(j * 1.047) * (1 + t * .5), y, z + .03 * S(j * 1.047) * (1 + t * .5), .005)], silver, 5)
    limb_of()
    loft('bs', [(-.12, 0, .98, .05, .08, .1, 2.1), (-.095, 0, .98, .115, .13, .14, 2.3), (0, 0, .98, .155, .155, .15, 2.4), (.08, 0, .98, .12, .14, .14, 2.3), (.11, 0, .98, .05, .08, .1, 2.1)], dress, seg=30, smooth=70)
    tube('ss', (0, 0, .855), [(-.03, .126), (-.022, .142), (.022, .144), (.03, .13)], silver, seg=32, axis='Z', smooth=50).data.transform(Matrix.Scale(.84, 4, (0, 1, 0)))
    for sx in (-1, 0, 1): spike('cs', bend([(sx * .06, -.118 + abs(sx) * .014, .88, .007), (sx * .085, -.125 + abs(sx) * .02, .98, .009), (sx * .05, -.108 + abs(sx) * .01, 1.08, .006)], 3), silver, 6, smooth=60)
    ball('gm', (0, -.125, 1.06), .034, core, 14, 1, 8)
    # fur mantle over the shoulders
    for z, a, b, n, l in ((1.08, .25, .16, 26, .17), (1.13, .2, .135, 22, .14), (1.165, .13, .1, 16, .1)):
        for k in range(n):
            t = 2 * PI * k / n + rnd.uniform(-.07, .07)
            if abs(math.degrees(t) - 270) < 24 and z > 1.1: continue
            x, y = C(t) * a, S(t) * b
            spike('fu', bend([(x * .9, y * .9, z + l * .25, .036), (x * 1.06, y * 1.06, z, .046), (x * 1.18, y * 1.2, z - l * .7, .027), (x * 1.16, y * 1.18, z - l, .003)], 2), fur, 7, smooth=80)
    # standing collar of ice blades
    for k in range(13):
        a = math.radians(-20 + 220 * k / 12); h = .34 + .16 * S((a - math.radians(-20)) / math.radians(220) * PI) - (.07 if k % 2 else 0)
        p = Vector((C(a) * .16, .02 + S(a) * .12, 1.12)); d = Vector((C(a) * .62, .1 + S(a) * .5, 1)).normalized()
        spike('co', [(*p, .024), (*(p + d * h * .4), .04), (*(p + d * h), .002)], ice, 6, .45)
    limb_of(5, 0, 1.15)
    spike('nk', [(0, 0, 1.1, .055), (0, -.01, 1.19, .045), (0, -.02, 1.27, .047)], sk, 14, smooth=70)
    face(1.35, -.055, 1.08, sk, dark, eye, .014, .0)
    mirror(spike('mk', bend([(.085, -.115, 1.36, .004), (.05, -.142, 1.325, .007), (.02, -.146, 1.3, .003)], 3), silver, 5, smooth=60))
    # hair drawn back, two braids to the waist
    for k in range(26):
        a = math.radians(-6 + 192 * (k % 13) / 12); lay = k // 13; x, y = C(a), S(a)
        spike('hr', bend([(x * .03, -.03, 1.482 + lay * .008, .028), (x * .092, -.02 + y * .085, 1.46, .032), (x * .125, y * .13, 1.36, .032), (x * .125, .05 + y * .14, 1.2, .03), (x * .12, .1 + y * .15, .98 - rnd.uniform(0, .1), .02), (x * .1, .13 + y * .16, .82 - rnd.uniform(0, .16), .003)], 3), hair, 7, .8, smooth=80)
    for sx in (-1, 1):
        P = bend([(sx * .115, -.03, 1.33, .03), (sx * .145, -.09, 1.2, .034), (sx * .135, -.19, 1.07, .034), (sx * .12, -.185, .92, .032), (sx * .125, -.18, .78, .026), (sx * .125, -.19, .7, .012)], 5)
        for k, (x, y, z, r) in enumerate(P[:-2]): ball('bn', (x + (.009 if k % 2 else -.009), y, z), r, hair, 10, .8, 6)
        tube('bt', (sx * .125, -.182, .79), [(-.016, .024), (-.01, .034), (.01, .034), (.016, .024)], silver, seg=14, axis='Z', smooth=60); gem((sx * .125, -.188, .705), .02, -.09, ice, 6)
    # crown: tall blades, the middle one highest
    q = Matrix.Translation((0, -.02, 1.455)) @ Matrix.Rotation(math.radians(-8), 4, 'X')
    tube('cb', (0, 0, 0), [(-.02, .108), (-.016, .124), (.016, .128), (.022, .112)], silver, seg=32, axis='Z', cap=False, smooth=50).data.transform(q)
    for k in range(13):
        a = 2 * PI * k / 13 - PI / 2; f = max(0, -S(a)); h = .15 + .26 * f ** 2 + (.05 if k % 2 else 0)
        p = q @ Vector((C(a) * .118, S(a) * .118, .0)); d = (q.to_3x3() @ Vector((C(a) * .28, S(a) * .28, 1))).normalized()
        spike('cw', [(*p, .018), (*(p + d * h * .3), .029), (*(p + d * h), .002)], ice, 6, .6)
    ball('cg', q @ Vector((0, -.13, .005)), .022, core, 12, 1, 7)
    # sleeves wide as bells; the left hand carries a star of frost, the right one the sickle
    for s, kind in ((1, 3), (-1, 4)):
        limb_of(kind, 0, 1.06)
        up = .16 if s > 0 else .0
        n2 = 24; P = [(s * .12, .0, 1.06, .075, .075, 0), (s * .21, -.01, 1.01, .076, .085, 0), (s * .3, -.07, .94 + up * .3, .078, .11, .3), (s * .34, -.17, .92 + up * .8, .092, .16, .9), (s * .355, -.23, .925 + up, .108, .21, 1.5)]
        P2 = P + [(s * .355, -.222, .925 + up, .093, .185, 1.5), (s * .33, -.14, .925 + up * .6, .05, .06, .1)]
        V, F = [], []
        for x, y, z, w, h, sag in P2:
            for i in range(n2):
                a = 2 * PI * i / n2; V.append((x + C(a) * w, y, z + (S(a) * h * .55 if S(a) > 0 else S(a) * h * (1 + sag * .75))))
        for r in range(len(P2) - 1): F += [(r * n2 + i, r * n2 + (i + 1) % n2, (r + 1) * n2 + (i + 1) % n2, (r + 1) * n2 + i) for i in range(n2)]
        F += [tuple(range(n2)), tuple(range((len(P2) - 1) * n2, len(P2) * n2))]
        obj('sv', V, F, dress, smooth=75)
        for i in range(46):
            a = 2 * PI * i / 46; x, z = s * .355 + C(a) * .106, .925 + up + (S(a) * .21 * .55 if S(a) > 0 else S(a) * .21 * 2.1)
            spike('fe', [(x, -.205, z, .02), (x + C(a) * .012, -.235, z + S(a) * .012, .026), (x + C(a) * .02, -.265, z + S(a) * .02, .004)], fur, 6, smooth=80)
        knee_of(-.09, .95)
        spike('wr', [(s * .345, -.15, .93 + up * .9, .024), (s * .36, -.31, .945 + up, .02)], sk, 10, smooth=70)
        if s > 0:
            c = Vector((.365, -.345, .955 + up)); ball('pm', c, .032, sk, 12, .8, 7)
            for k in range(4):
                u = (k - 1.5) * .02; spike('fg', bend([(c.x + u, c.y - .008, c.z + .012, .011), (c.x + u * 1.9, c.y - .04, c.z + .055, .01), (c.x + u * 2.1, c.y - .045, c.z + .1, .002)], 3), sk, 7, smooth=60)
            spike('tb', bend([(c.x - .025, c.y, c.z + .01, .011), (c.x - .06, c.y - .02, c.z + .03, .01), (c.x - .07, c.y - .03, c.z + .065, .002)], 3), sk, 7, smooth=60)
            o = Vector((c.x, c.y - .02, c.z + .2)); ball('or', o, .05, core, 16, 1, 9)
            for k in range(12):
                a, b = k * 2.4, math.acos(1 - 2 * (k + .5) / 12); d = Vector((S(b) * C(a), S(b) * S(a), C(b))); l = .16 if k % 2 else .12
                spike('os', [(*(o + d * .03), .014), (*(o + d * .07), .016), (*(o + d * l), .0015)], ice, 6)
        else:
            c = Vector((-.365, -.335, .945)); fist(c, 1.05, sk, (0, -.1, 1), -1)
            ax = Vector((0, -.1, 1)).normalized(); pt = lambda t: c + Vector((0, -.004, 0)) + ax * t
            spike('hd', [(*pt(-.72), .014), (*pt(-.7), .021), (*pt(.1), .018), (*pt(.62), .021)], wood, 10, smooth=60)
            for t in (-.68, -.2, .14, .58): tube('hb', (0, 0, 0), [(-.022, .02), (-.014, .03), (.014, .03), (.022, .02)], silver, seg=14, axis='Z', smooth=50).data.transform(Matrix.Translation(pt(t)) @ ax.to_track_quat('Z', 'Y').to_matrix().to_4x4())
            # the blade: a long crescent of ice with a steel spine, reaching forward
            top = pt(.62); A = [math.radians(v) for v in range(118, -50, -8)]
            R0 = .3; cen = top - Vector((0, -C(A[0]) * R0, S(A[0]) * R0))
            V, F, m = [], [], len(A)
            for sg in (-1, 1):
                for i, a in enumerate(A):
                    t = i / (m - 1); w = .085 * S(PI * min(1, .12 + t * .55)) * (1 - t ** 4) + .003
                    e = Vector((0, S(a - PI / 2) * -1, 0)); dr = Vector((0, -C(a - PI / 2) * 0, 0))
                    p = cen + Vector((0, -C(a) * R0, S(a) * R0)); n_ = Vector((0, -C(a), S(a)))
                    V += [p + n_ * w * .15 + Vector((sg * .012 * (1 - t), 0, 0)), p - n_ * w * .85 + Vector((sg * .0015, 0, 0))]
            N = m * 2
            for i in range(m - 1):
                f = (i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); F += [f, tuple(N + j for j in f[::-1])]
            ed = [i * 2 for i in range(m)] + [i * 2 + 1 for i in range(m - 1, -1, -1)]
            F += [(ed[k], N + ed[k], N + ed[(k + 1) % N], ed[(k + 1) % N]) for k in range(N)]
            obj('bl', V, F, ice, smooth=30)
            spike('sp', [(*(cen + Vector((0, -C(a) * R0 * 1.03, S(a) * R0 * 1.03))), .016 * (1 - i / m) + .003) for i, a in enumerate(A)], silver, 7, smooth=60)
            ball('sk', top + Vector((0, -.005, .015)), .036, silver, 12, 1, 7)
    limb_of()
    return 2048, 2.3


res, size = globals()[which]()
o = join(which)
studio(size, elev=24, az=28, look=(0, 0, size * .42))
bake(o, res)
shot(os.path.join(OUT, which + '.png'))
export(o, which, limbs=True)
