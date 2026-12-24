"""The whole battlefield as one baked surface, plus where every tree and grave stands.
Reads src/game/maps.json, so the road in the picture is the road in the rules.
Usage: blender -b --factory-startup -P art/ground.py -- ground_<number of the map>"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from mathutils.kdtree import KDTree
from mathutils import noise as N

reset()
ID = int(sys.argv[-1].split('_')[1])
L = json.load(open(os.path.join(ROOT, 'src', 'game', 'maps.json'), encoding='utf8'))[ID - 1]
# How each place differs: colours of the grass, and how much of everything grows or lies there.
LOOK = {
    1: dict(grass=('#34462c', '#6a6b3c', '#7d7046'), graves=1, wood=.8, ruin=7, fence=16, rock=.8, skulls=5, bush=1.4),
    2: dict(grass=('#2c3b33', '#4c5a44', '#5f6250'), graves=0, wood=1.1, ruin=1, fence=2, rock=2.2, skulls=20, bush=1.),
    3: dict(grass=('#33432a', '#66663a', '#80703f'), graves=2, wood=1., ruin=3, fence=18, rock=.9, skulls=6, bush=1.3),
    4: dict(grass=('#2b3a34', '#4a5a4c', '#5c6456'), graves=9, wood=.7, ruin=3, fence=12, rock=.6, skulls=8, bush=.7),
    5: dict(grass=('#3b3a28', '#5e5134', '#6b5236'), graves=2, wood=.9, ruin=9, fence=8, rock=1.2, skulls=34, bush=.6),
    6: dict(grass=('#26382c', '#3f5236', '#4f5a38'), graves=1, wood=2.4, ruin=2, fence=3, rock=1.3, skulls=9, bush=2.2),
    7: dict(grass=('#363d31', '#5a5a42', '#6e6448'), graves=5, wood=.8, ruin=6, fence=9, rock=1.2, skulls=12, bush=.8),
    # the frozen lake: `lake` is how much of the field lies on ice
    9: dict(snow=1, lake=.02, graves=0, wood=1., hut=1, boat=2, rack=2, floe=5, reed=16, rock=.8, fence=6, skulls=2),
    10: dict(snow=1, lake=.0, graves=0, wood=.7, hut=4, boat=3, rack=6, floe=3, reed=10, rock=.4, fence=14, skulls=2),
    11: dict(snow=1, lake=.16, graves=0, wood=.7, hut=1, boat=3, rack=2, floe=12, reed=20, rock=.6, fence=2, skulls=6),
    12: dict(snow=1, lake=-.12, graves=1, wood=2.6, hut=1, boat=1, rack=1, floe=3, reed=8, rock=1.2, fence=3, skulls=6),
    13: dict(snow=1, lake=.0, graves=2, wood=.9, hut=0, boat=1, rack=0, floe=6, reed=12, rock=2.6, fence=1, skulls=12),
    14: dict(snow=1, lake=.1, graves=0, wood=1., hut=2, boat=3, rack=2, floe=9, reed=22, rock=.7, fence=4, skulls=6),
    15: dict(snow=1, lake=.3, graves=0, wood=.6, hut=0, boat=4, rack=0, floe=20, reed=8, rock=.6, fence=0, skulls=22),
}[ID]
SNOW, ICE = 'snow' in LOOK, L.get('ice') or []
W, H = L['size']
FORT, YAW = L['fort']['at'], L['fort']['yaw']


def spline(P):
    out, n = [], len(P)
    for i in range(n - 1):
        a, b, c, d = P[max(0, i - 1)], P[i], P[i + 1], P[min(n - 1, i + 2)]
        for k in range(40):
            t = k / 40
            out.append([.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3) for j in (0, 1)])
    return out + [P[-1]]


road = [p for P in L['paths'] for p in spline(P)]
kd = KDTree(len(road))
for i, p in enumerate(road):
    kd.insert((p[0], p[1], 0), i)
kd.balance()
smooth = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(max(0, min(1, (v - a) / (b - a))))


def fort_d(x, z):
    """Signed distance to the paved court of the fortress."""
    dx, dz = x - FORT[0], z - FORT[1]
    c, s = math.cos(YAW), math.sin(YAW)
    u, v = dx * c - dz * s, dx * s + dz * c
    return max(abs(u) - 6.4, abs(v) - 6.2)


def field(x, z):
    d = kd.find((x, z, 0))[2]
    ds = min(math.hypot(x - q[0], z - q[1]) for q in L['spots'])
    return d, ds, fort_d(x, z)


def patch_d(x, z):
    """Distance to the rim of the nearest thin ice, negative on it."""
    return min((math.hypot(x - a, z - b) - r for a, b, r in ICE), default=99)


def lake(x, z, f):
    """0 on the shore, 1 on the ice of the lake."""
    if not SNOW:
        return 0.
    d, ds, df = f
    n = N.fractal(Vector((x * .075, z * .075, ID * 7.3)), 1, 2, 4)
    k = max(smooth(n + LOOK['lake'], .02, .2), 1 - smooth(patch_d(x, z) + n * 1.2, .5, 2.6))
    return k * smooth(ds, 1.4, 2.3) * smooth(df, .6, 2.6) * (1 - smooth(-z, 11.5, 14.5)) if patch_d(x, z) > .4 else 1.


def height(x, z, f=None):
    f = f or field(x, z)
    d, ds, df = f
    if SNOW:
        k, p = lake(x, z, f), patch_d(x, z)
        # under thin ice the bed falls away, the sheet itself is a mesh of the game
        flat = -.1 - .5 * (1 - smooth(p, -.75, -.2))
        if k > .999:
            return flat + .015 * N.noise(Vector((x * .8, z * .8, 0)))
        return land(x, z, d, ds, df) * (1 - k) + flat * k
    return land(x, z, d, ds, df)


def land(x, z, d, ds, df):
    wild = smooth(d, 1.7, 5.5) * smooth(ds, 1.5, 3.6) * smooth(df, .3, 4)
    n = N.fractal(Vector((x * .11, z * .11, 3.1)), 1, 2, 5) * .8 + .35
    h = wild * (n * 1.25 + .25)
    # hills close the view at the back, the front falls away towards the camera
    h += smooth(-z, 13.5, 24) * 4.2 * (1 + .5 * N.noise(Vector((x * .13, 1, 0)))) * smooth(d, 2, 7)
    h += smooth(abs(x), 25, 36) * 2.2 * smooth(d, 2, 6) - smooth(z, 13, 25) * 2.4
    h -= .07 * (1 - smooth(d, .9, 1.7))
    # wheel ruts
    h -= .035 * math.exp(-((d - .55) / .16) ** 2)
    return h + wild * .05 * N.noise(Vector((x * 1.7, z * 1.7, 0)))


q = .25
nx, nz = int(W / q) + 1, int(H / q) + 1
V, F, R, S, D, K = [], [], [], [], [], []
for j in range(nz):
    for i in range(nx):
        x, z = -W / 2 + i * q, -H / 2 + j * q
        f = field(x, z)
        V.append((x, -z, height(x, z, f)))
        R.append(f[0]); S.append(min(f[1], 9)); D.append(f[2]); K.append(lake(x, z, f))
for j in range(nz - 1):
    for i in range(nx - 1):
        a = j * nx + i
        F.append((a, a + nx, a + nx + 1, a + 1))


def paint(g, co, c, f, ao):
    at = lambda n: g.new('Attribute', attribute_name=n).outputs['Fac']
    d, spot, fd = at('road'), at('spot'), at('fort')
    warp = g.m('MULTIPLY', g.m('SUBTRACT', g.noise(co, .9, 5, .6), .5), 1.5)
    # cobbles, worn away towards the verge
    w2 = g.vm('ADD', co, g.vm('SCALE', g.noise(co, 1.5, 3, out='Color'), scale=.18))
    edge = g.voronoi(w2, 2.7, 'DISTANCE_TO_EDGE')
    tone = g.sep(g.voronoi(w2, 2.7, out='Color'))[0]
    dome = g.step(edge, .015, .17)
    keep = g.step(g.m('ADD', g.m('ADD', d, g.m('MULTIPLY', warp, 1.5)), g.m('MULTIPLY', tone, .5)), 1.75, 1.35)
    court = g.step(g.m('ADD', fd, g.m('MULTIPLY', warp, .8)), .7, .1)
    pave = g.m('MAXIMUM', keep, court)
    stone = g.mix(tone, (*srgb('#42434b'), 1), (*srgb('#6d6b6c'), 1))
    stone = g.mix(g.m('MULTIPLY', g.step(g.noise(co, 14, 4, .65), .45, .65), .5), stone, (*srgb('#35363d'), 1))
    joint = g.mix(g.step(g.noise(co, 2, 4), .45, .6), (*srgb('#241f1a'), 1), (*srgb('#37402a'), 1))
    cob = g.mix(dome, joint, stone)
    # earth with pebbles
    peb = g.step(g.voronoi(co, 7), .27, .16)
    peb = g.m('MULTIPLY', peb, g.step(g.noise(co, 1.3, 3), .47, .6))
    dirt = g.mix(g.noise(co, 1.1, 6, .65), (*srgb('#2f2720'), 1), (*srgb('#5d4d3b'), 1))
    dirt = g.mix(peb, dirt, (*srgb('#77766f'), 1))
    if SNOW:
        return winter(g, co, d, spot, fd, warp, cob, court)
    # grass: tired, with yellow and bare patches, blades drawn by stretched noise
    bl = g.noise(g.vm('MULTIPLY', co, (26, 9, 9)), 1.5, 4, .7, 1.4)
    gr = g.mix(g.step(g.noise(co, .42, 5, .6), .36, .64), (*srgb(LOOK['grass'][0]), 1), (*srgb(LOOK['grass'][1]), 1))
    gr = g.mix(g.step(g.noise(co, .9, 4, .6), .56, .72), gr, (*srgb(LOOK['grass'][2]), 1))
    gr = g.mix(g.step(bl, .35, .7), g.mix(1, gr, (.42, .45, .42, 1), 'MULTIPLY'), gr)
    bare = g.m('MAXIMUM', g.step(g.m('ADD', d, g.m('MULTIPLY', warp, 1.5)), 2.5, 1.55), g.m('MAXIMUM', g.step(g.m('ADD', spot, warp), 2.1, 1.4), g.step(g.noise(co, .55, 6, .62), .6, .68)))
    c = g.mix(bare, gr, dirt)
    # bare rock on steep ground
    nz_ = g.sep(g.new('NewGeometry').outputs['Normal'])[2]
    cliff = g.step(g.m('ADD', nz_, g.m('MULTIPLY', warp, .05)), .86, .72)
    rk = g.mix(g.noise(co, 2.2, 6, .7), (*srgb('#33363f'), 1), (*srgb('#6b6f7a'), 1))
    c = g.mix(cliff, c, rk)
    c = g.mix(pave, c, cob)
    relief = g.m('ADD', g.m('MULTIPLY', g.m('MULTIPLY', dome, pave), 1.6), g.m('MULTIPLY', g.m('SUBTRACT', 1, pave), g.m('ADD', g.m('MULTIPLY', bl, .7), g.m('ADD', g.m('MULTIPLY', peb, .8), g.m('MULTIPLY', g.noise(co, 5, 5, .7), .8)))))
    return c, relief


def winter(g, co, d, spot, fd, warp, cob, court):
    """Snow over the shore, a trodden road, and lake ice with cracks running through its depth."""
    C_ = lambda h: (*srgb(h), 1)
    nz_ = g.sep(g.new('NewGeometry').outputs['Normal'])[2]
    drift = g.noise(g.vm('MULTIPLY', co, (1, 1.7, 1)), .34, 4, .5, .5)
    snow = g.mix(g.step(drift, .28, .72), C_('#7f93ac'), C_('#a9b9cb'))
    snow = g.mix(g.m('MULTIPLY', g.step(g.noise(co, 2.6, 5, .6), .45, .7), .3), snow, C_('#8a9db4'))
    # stones and dry grass show where the wind has swept the snow off
    swept = g.m('MULTIPLY', g.step(g.noise(co, .7, 6, .66), .6, .7), g.step(g.noise(co, 9, 4, .7), .42, .6))
    snow = g.mix(g.m('MULTIPLY', swept, .75), snow, g.mix(g.noise(co, 3, 4), C_('#3b3f45'), C_('#5e5a4c')))
    cliff = g.step(g.m('ADD', nz_, g.m('MULTIPLY', warp, .05)), .84, .7)
    snow = g.mix(cliff, snow, g.mix(g.noise(co, 2.2, 6, .7), C_('#2d333e'), C_('#5f6876')))
    # the road: packed, dirty, full of footprints
    trod = g.step(g.m('ADD', d, g.m('MULTIPLY', warp, .9)), 1.95, 1.2)
    foot = g.step(g.voronoi(g.vm('MULTIPLY', co, (1, 1.5, 1)), 3.4), .3, .16)
    way = g.mix(g.noise(co, 1.4, 6, .65), C_('#3c4049'), C_('#6c7786'))
    way = g.mix(g.m('MULTIPLY', foot, .55), way, C_('#30343c'))
    way = g.mix(g.step(g.noise(co, 2.3, 5, .6), .58, .7), way, C_('#8b9bad'))
    pad = g.step(g.m('ADD', spot, g.m('MULTIPLY', warp, .6)), 2.0, 1.4)
    c = g.mix(g.m('MAXIMUM', trod, g.m('MULTIPLY', pad, .8)), snow, way)
    # lake ice: dark and deep, long white cracks, snow blown across it
    w = g.vm('ADD', co, g.vm('SCALE', g.noise(co, .7, 4, out='Color'), scale=1.1))
    big = g.m('MULTIPLY', g.step(g.voronoi(w, .27, 'DISTANCE_TO_EDGE'), .011, .0), g.step(g.noise(co, .35, 3), .36, .56))
    small = g.m('MULTIPLY', g.step(g.voronoi(w, .85, 'DISTANCE_TO_EDGE'), .014, .0), g.step(g.noise(co, .5, 3), .5, .64))
    deep = g.mix(g.step(g.noise(co, .55, 5, .6), .35, .7), C_('#0f2c3b'), C_('#2b5f75'))
    deep = g.mix(g.m('MULTIPLY', g.step(g.noise(co, 3.4, 5, .6), .5, .75), .4), deep, C_('#4f8a9c'))
    ice = g.mix(g.m('MAXIMUM', g.m('MULTIPLY', big, .6), g.m('MULTIPLY', small, .3)), deep, C_('#b9d6e2'))
    dust = g.m('MULTIPLY', g.step(g.noise(g.vm('MULTIPLY', co, (.6, 1.7, 1)), .8, 6, .62), .5, .66), .8)
    ice = g.mix(dust, ice, C_('#8ea4ba'))
    ice = g.mix(g.m('MULTIPLY', trod, .42), ice, C_('#6d8796'))
    on = lake_mask(g, warp)
    c = g.mix(on, c, ice)
    c = g.mix(court, c, g.mix(g.step(g.m('ADD', g.noise(co, .8, 5, .6), g.m('MULTIPLY', g.step(fd, -3.5, .6), .3)), .5, .68), cob, C_('#8b9db2')))
    relief = g.mix(on, g.m('ADD', g.m('MULTIPLY', drift, .5), g.m('ADD', g.m('MULTIPLY', g.m('MULTIPLY', foot, trod), -.7), g.m('MULTIPLY', g.noise(co, 6, 5, .7), .35))), g.m('SUBTRACT', g.m('MULTIPLY', dust, .5), g.m('MULTIPLY', big, .5)))
    return c, relief


def lake_mask(g, warp):
    return g.step(g.m('ADD', g.new('Attribute', attribute_name='lake').outputs['Fac'], g.m('MULTIPLY', warp, .22)), .4, .6)


def wet(g, co, r):
    """Puddles lie in the ruts and hollows of the road."""
    d = g.new('Attribute', attribute_name='road').outputs['Fac']
    if SNOW:
        k = g.m('MULTIPLY', lake_mask(g, 0.), g.step(g.noise(g.vm('MULTIPLY', co, (.6, 1.7, 1)), .8, 6, .62), .64, .5))
        return g.m('ADD', g.m('MULTIPLY', r, g.m('SUBTRACT', 1, k)), g.m('MULTIPLY', k, .2))
    p = g.m('MULTIPLY', g.step(g.noise(co, .8, 3, .5), .56, .62), g.step(d, 1.5, .8))
    return g.m('ADD', g.m('MULTIPLY', r, g.m('SUBTRACT', 1, p)), g.m('MULTIPLY', p, .07))


m = material('ground', '#4a4a40', rough=.88, grime=.35, bump=.12, bump_scale=9, edge=.0, paint=paint)
x = MATS['ground']
g = x['g']
co = [n for n in g.t.nodes if n.type == 'TEX_COORD'][0].outputs['Object']
r = g.sep(x['orm'])
x['orm'] = g.comb(r[0], wet(g, co, r[1]), r[2])
o = obj('ground', V, F, m, smooth=180)
if o.data.polygons[0].normal.z < 0:
    o.data.flip_normals()  # an open sheet has no outside, so say which way is up
for name, data in (('road', R), ('spot', S), ('fort', D), ('lake', K)):
    a = o.data.attributes.new(name, 'FLOAT', 'POINT')
    a.data.foreach_set('value', data)
uv = o.data.uv_layers.new(name='UVMap')
idx = [0] * len(o.data.loops)
o.data.loops.foreach_get('vertex_index', idx)
co_ = []
for i in idx:
    v = o.data.vertices[i].co
    co_ += [(v.x + W / 2) / W, (v.y + H / 2) / H]
uv.data.foreach_set('uv', co_)
PARTS.clear()

# ---------------------------------------------------------------- scenery
rnd = random.Random(40 + ID)
taken, out = [], []


def put(name, x, z, yaw=None, s=1., r=.6, sink=0.):
    taken.append((x, z, r))
    out.append([name, round(x, 2), round(height(x, z) - sink, 2), round(z, 2), round(rnd.uniform(0, 6.28) if yaw is None else yaw, 2), round(s, 2)])


def free(x, z, r, road_=1.9, spot_=1.9, fort_=.9):
    d, ds, df = field(x, z)
    return patch_d(x, z) > r + .35 and d > road_ + r and ds > spot_ + r and df > fort_ + r and all(math.hypot(x - a, z - b) > r + c for a, b, c in taken)


for P in L['paths']:
    (x, z) = P[0]
    if abs(x) > 24:
        k = 1 if x < 0 else -1
        put('hole' if SNOW else 'crypt', x - .2 * k, z, k * (math.pi / 2 + .05), 1.15, 3.4)
    elif SNOW:
        put('hole', x, z + 1.0, .0, 1.05, 3.2)
    else:
        put('gate', x - .1, z + 1.4, .0, .95, 3.2)
# lamps stand along the road, now on one side and now on the other, so it reads at night
for P in L['paths']:
    pts, run, side = spline(P), 5., 1
    for a, b in zip(pts, pts[1:]):
        l = math.hypot(b[0] - a[0], b[1] - a[1])
        run += l
        if run < 8.5 or l < 1e-6 or abs(b[0]) > 22 or b[1] < -13:
            continue
        for sd in (side, -side):
            x, z = b[0] - (b[1] - a[1]) / l * 2.15 * sd, b[1] + (b[0] - a[0]) / l * 2.15 * sd
            d, ds, df = field(x, z)
            if d > 1.8 and ds > 2.8 and df > 1 and patch_d(x, z) > .5 and all(math.hypot(x - q, z - w) > 5 for q, w, _ in taken):
                near = kd.find((x, z, 0))[0]
                put('lamp', x, z, math.atan2(-(near[1] - z), near[0] - x), 1.05, .5)
                run, side = 0., -sd
                break
# graves stand in rows
k = 0
for _ in range(400):
    if k >= LOOK['graves']:
        break
    cx, cz = rnd.uniform(-23, 23), rnd.uniform(-14.5, 9)
    if field(cx, cz)[0] < 3.4 or field(cx, cz)[2] < 3 or any(math.hypot(cx - a, cz - b) < 4 for a, b, _ in taken):
        continue
    k += 1
    for i in range(rnd.choice((6, 9))):
        for _ in range(6):
            x, z = cx + (i % 3 - 1) * 2.1 + rnd.uniform(-.4, .4), cz + (i // 3 - 1) * 2.7 + rnd.uniform(-.4, .4)
            if free(x, z, .9):
                put(rnd.choice(('grave_a', 'grave_a', 'grave_b', 'grave_c')), x, z, rnd.uniform(-.35, .35), rnd.uniform(.9, 1.1), .9)
                break


def scatter(name, n, r, smin, smax, zone=lambda x, z: True, road_=1.9, sink=0.):
    k = 0
    for _ in range(n * 60):
        x, z = rnd.uniform(-33, 33), rnd.uniform(-23, 17)
        s = rnd.uniform(smin, smax)
        if zone(x, z) and free(x, z, r * s, road_):
            put(name, x, z, None, s, r * s, sink)
            k += 1
            if k == n:
                break


back = lambda x, z: z < -9 or abs(x) > 23
q = lambda n, key: max(1, round(n * LOOK[key]))
ice_at = lambda x, z: lake(x, z, field(x, z))
if SNOW:
    shore, out_ = lambda x, z: ice_at(x, z) < .15, lambda x, z: ice_at(x, z) > .8
    face = lambda x, z: (lambda n: math.atan2(n[0] - x, n[1] - z))(kd.find((x, z, 0))[0])
    def stand(name, n, r, s0, s1, zone, road_, turn=0.):
        """Things people made look towards the road."""
        k = 0
        for _ in range(n * 120):
            x, z = rnd.uniform(-24, 24), rnd.uniform(-12, 12)
            if zone(x, z) and free(x, z, r, road_, 2.2, 2.5):
                put(name, x, z, face(x, z) + turn + rnd.uniform(-.3, .3), rnd.uniform(s0, s1), r)
                k += 1
                if k == n:
                    break
    stand('hut', LOOK['hut'], 2.1, .95, 1.1, shore, 1.7)
    stand('rack', LOOK['rack'], 1.2, .95, 1.1, lambda x, z: True, 1.5)
    stand('boat', LOOK['boat'], 1.5, .95, 1.15, lambda x, z: ice_at(x, z) > .3, 1.7, 1.2)
    scatter('spruce_a', q(26, 'wood'), 1.05, .95, 1.5, lambda x, z: back(x, z) and shore(x, z)); scatter('spruce_b', q(20, 'wood'), .9, .9, 1.5, lambda x, z: back(x, z) and shore(x, z))
    scatter('spruce_b', q(9, 'wood'), .85, .8, 1.15, shore, 2.1); scatter('spruce_a', q(5, 'wood'), 1, .75, 1., shore, 2.5)
    scatter('floe', LOOK['floe'], 1.1, .7, 1.35, out_, 1.8); scatter('floe', 5, 1.1, 1., 1.6, back, 1.8, .1)
    scatter('tree_b', 3, 1, .8, 1.1, shore, 2.4)
    scatter('rock_b', q(9, 'rock'), 1, .8, 1.6, back, sink=.2); scatter('rock_a', q(13, 'rock'), .9, .5, 1.3, shore, sink=.1)
    if LOOK['fence']: scatter('fence', LOOK['fence'], 1.2, .9, 1.05, shore, 1.5)
    scatter('skulls', LOOK['skulls'], .5, .7, 1., road_=1.4)
    scatter('reed', LOOK['reed'] * 3, .35, .8, 1.25, lambda x, z: .15 < ice_at(x, z) < .97, 1.5)
else:
    scatter('tree_a', q(16, 'wood'), 1.1, 1.0, 1.5, back)
    scatter('tree_b', q(16, 'wood'), 1.1, 1.0, 1.6, back)
    scatter('tree_a', q(5, 'wood'), 1, .8, 1.05, road_=2.4); scatter('tree_b', q(4, 'wood'), 1, .75, 1., road_=2.4)
    scatter('ruin', LOOK['ruin'], 1.6, .9, 1.1, road_=2.2)
    scatter('fence', LOOK['fence'], 1.2, .9, 1.05, road_=1.5)
    scatter('rock_b', q(12, 'rock'), 1, .8, 1.8, back, sink=.2); scatter('rock_a', q(17, 'rock'), .9, .5, 1.4, sink=.1)
    scatter('skulls', LOOK['skulls'], .5, .7, 1., road_=1.4)
    scatter('bush', q(34, 'bush'), .4, .8, 1.5, road_=1.5)
    for _ in range(2600):
        x, z = rnd.uniform(-31, 31), rnd.uniform(-18, 16)
        if N.noise(Vector((x * .35, z * .35, 5))) + .25 > rnd.random() * .9:
            d, ds, df = field(x, z)
            if d > 1.75 and ds > 1.7 and df > .3 and all(math.hypot(x - a, z - b) > c * .55 for a, b, c in taken):
                out.append(['tuft', round(x, 2), round(height(x, z), 2), round(z, 2), round(rnd.uniform(0, 6.28), 2), round(rnd.uniform(.65, 1.4), 2)])
by = {}
for n, *v in out:
    by.setdefault(n, []).append(v)
json.dump(by, open(os.path.join(ROOT, 'public', 'maps', f'{ID}.json'), 'w'), separators=(',', ':'))
print('SCENERY', {k: len(v) for k, v in by.items()})

bake(o, 4096, 12, False, H / W)
bpy.data.images['ground_emit'].scale(8, 8)
studio(56, (1400, 900), elev=52, az=0)
shot(os.path.join(OUT, f'ground_{ID}.png'), 16)
export(o, f'ground_{ID}')
