"""The map of a location: a night model of the pass with every battlefield in its place.
Usage: blender -b --factory-startup -P art/map.py -- map   ->  art/out/map1.png and src/ui/map1.json with the points."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from icons_util import load
from mathutils.kdtree import KDTree
from mathutils import noise as N
from bpy_extras.object_utils import world_to_camera_view

reset()
NODES = [(-17, -14), (-7.5, -16.5), (1.5, -12), (10.5, -15), (17, -7), (8.5, -.5), (-3, 1.5), (-13, 8.5)]
WAY = [(-58, -23.5), (-44, -20), (-30, -21), (-23, -17.5)] + NODES + [(-20, 13), (-26, 22)]
road = []
for i in range(len(WAY) - 1):
    a, b, c, d = (WAY[max(0, min(len(WAY) - 1, i + k))] for k in (-1, 0, 1, 2))
    for k in range(30):
        t = k / 30
        road.append([.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3) + (.5 * math.sin((i - 2) * 2.1 + t * 6.3) * math.sin(t * 3.14) if j else 0) for j in (0, 1)])
kd = KDTree(len(road))
for i, p in enumerate(road): kd.insert((*p, 0), i)
kd.balance()
smooth = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(max(0, min(1, (v - a) / (b - a))))
near = lambda x, y: kd.find((x, y, 0))[2]
clear = lambda x, y: min(math.hypot(x - a, y - b) for a, b in NODES)


def height(x, y):
    d = min(near(x, y), near(x, y + 3.2) + .6, near(x, y + 6.5) + 2.4)  # nothing tall may stand in front of the road
    n = N.fractal(Vector((x * .12, y * .12, 7.7)), 1, 2, 5)
    r = 1 - abs(N.fractal(Vector((x * .085 + 4, y * .085, 1.3)), .9, 2.1, 6))
    h = smooth(d, 2.4, 9) * (max(0, r) ** 2.2 * 8.5 + n * .8) + smooth(d, 1, 4) * (.35 + n * .5)
    h += smooth(y, 12, 30) * 6 * smooth(d, 3, 9)
    k = 1 - smooth(clear(x, y), 2.6, 4.6)
    if math.hypot(x - NODES[7][0], y - NODES[7][1]) < 6: h += 1.7 * (1 - smooth(math.hypot(x - NODES[7][0], y - NODES[7][1]), 1.6, 5))
    return h * (1 - k * .85)


q = .2
X0, X1, Y0, Y1 = -54, 54, -36, 44
nx, ny = int((X1 - X0) / q) + 1, int((Y1 - Y0) / q) + 1
V = [(X0 + i * q, Y0 + j * q, height(X0 + i * q, Y0 + j * q)) for j in range(ny) for i in range(nx)]
F = [(j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i) for j in range(ny - 1) for i in range(nx - 1)]


def paint(g, co, c, f, ao):
    at = lambda n: g.new('Attribute', attribute_name=n).outputs['Fac']
    d, nd = at('road'), at('node')
    z = g.sep(co)[2]
    up = g.sep(g.new('NewGeometry').outputs['Normal'])[2]
    gr = g.mix(g.step(g.noise(co, .5, 6, .62), .36, .64), (*srgb('#26382b'), 1), (*srgb('#56603a'), 1))
    gr = g.mix(g.step(g.noise(co, 1.1, 5, .6), .56, .72), gr, (*srgb('#6e6440'), 1))
    rk = g.mix(g.noise(co, 1.6, 8, .72), (*srgb('#2a2e38'), 1), (*srgb('#747b88'), 1))
    c = g.mix(g.step(g.m('ADD', up, g.m('MULTIPLY', g.noise(co, 2, 5, .7), .22)), .93, .8), gr, rk)
    snow = g.m('MULTIPLY', g.step(g.m('ADD', z, g.m('MULTIPLY', g.noise(co, .9, 6, .7), 4)), 5.8, 7.2), g.step(up, .45, .72))
    c = g.mix(snow, c, (*srgb('#c4d2e4'), 1))
    w2 = g.vm('ADD', co, g.vm('SCALE', g.noise(co, 3, 3, out='Color'), scale=.1))
    cob = g.mix(g.step(g.voronoi(w2, 5.5, 'DISTANCE_TO_EDGE'), .02, .16), (*srgb('#2a241e'), 1), g.mix(g.noise(co, 9, 3), (*srgb('#6a675f'), 1), (*srgb('#a59c88'), 1)))
    warp = g.m('MULTIPLY', g.m('SUBTRACT', g.noise(co, 2.4, 4, .6), .5), .5)
    dirt = g.mix(g.noise(co, 3, 5, .6), (*srgb('#3a2f24'), 1), (*srgb('#6a5843'), 1))
    edge = g.m('MINIMUM', g.m('ADD', d, warp), g.m('ADD', g.m('SUBTRACT', nd, 1.25), warp))
    c = g.mix(g.step(edge, 1.05, .62), c, dirt)
    c = g.mix(g.step(edge, .6, .5), c, cob)
    return c, g.m('ADD', g.m('MULTIPLY', g.noise(co, 3, 8, .75), .9), g.m('MULTIPLY', g.noise(co, 14, 3, .6), .2))


m = material('land', '#4a4a40', rough=.9, grime=.2, bump=.35, bump_scale=6, edge=.0, paint=paint)
o = obj('land', V, F, m, smooth=180)
for name, fn in (('road', near), ('node', clear)):
    o.data.attributes.new(name, 'FLOAT', 'POINT').data.foreach_set('value', [fn(v[0], v[1]) for v in V])

rnd, kept = random.Random(5), {}


def place(name, x, y, s, yaw=None, dz=0.):
    """One import per model, then linked copies."""
    yaw = rnd.uniform(0, 360) if yaw is None else yaw
    if name not in ('crypt', 'fort') and near(x, y) < (1.35 if name[:2] in ('gr', 'la', 'fe', 'sk') else 1.9): return
    if name not in kept:
        old = set(bpy.data.objects)
        load(name, (0, 0, -400))
        kept[name] = [o for o in set(bpy.data.objects) - old if o.type == 'MESH']
        bpy.context.view_layer.update()
    for o in kept[name]:
        w = o.matrix_world.copy(); w.translation.z += 400
        c = bpy.data.objects.new(name, o.data)
        bpy.context.scene.collection.objects.link(c)
        c.matrix_world = Matrix.Translation((x, y, height(x, y) + dz)) @ Matrix.Rotation(math.radians(yaw), 4, 'Z') @ Matrix.Scale(s, 4) @ w


def light(x, y, z, e, col, r=.25):
    l = bpy.data.lights.new('fire', 'POINT'); l.energy, l.color, l.shadow_soft_size = e, col, r
    o = bpy.data.objects.new('fire', l); o.location = (x, y, height(x, y) + z); bpy.context.scene.collection.objects.link(o)


from mathutils import Matrix
WARM, GREEN = (1, .56, .22), (.35, 1, .3)
put = lambda n, L, s, yaw=None: [place(name, NODES[n][0] + x, NODES[n][1] + y, s * k, a if a is not None else yaw) for name, x, y, k, a in L]
# every battlefield is recognised by what stands beside it
put(0, [('fort', -.2, 3.3, .3, -8), ('fence', 2.8, 1.6, .6, 20), ('lamp', 1.9, -1.7, .8, 0)], 1)
put(1, [('rock_b', -2.2, 2.6, 1, None), ('rock_b', 2.3, 2.7, .9, None), ('rock_a', 0, 2.6, 1.1, None), ('skulls', 2, -1.5, .9, None), ('skulls', -2, -1.5, .8, None)], 1)
put(2, [('t_bolt', 2.7, 1.6, .62, 0), ('lamp', -2, 1.8, .8, 0), ('fence', -2.8, .7, .6, 70)], 1)
put(3, [(n, x, y, .8, rnd.uniform(-15, 15)) for n, x, y in (('grave_a', -2.7, 2.1), ('grave_b', -1.5, 2.5), ('grave_c', -.2, 2.2), ('grave_a', 1, 2.7), ('grave_b', 2.2, 2.), ('grave_c', 3.1, 2.6))], 1)
put(4, [('ruin', 2.6, 1.6, .75, 70), ('ruin', -2.9, -.4, .7, 95), ('skulls', 2.1, -1.2, 1, None), ('skulls', 2.6, .1, 1, None), ('tree_a', 1.2, 3.2, .55, None)], 1)
put(5, [(('tree_a', 'tree_b')[k % 2], math.cos(.85 + k * .29) * 3.7, math.sin(.85 + k * .29) * 3.5, rnd.uniform(.5, .72), None) for k in range(6)], 1)
put(6, [('t_arrow', -1.5, 2.9, .62, 0), ('t_fire', 1.6, 2.9, .62, 0), ('lamp', 0, 2.5, .8, 0)], 1)
put(7, [('crypt', 0, 2.7, .72, 0), ('grave_c', -2.9, .8, .85, 8), ('grave_c', 2.9, .8, .85, -8), ('gate', 0, 5, .5, 0)], 1)
k = 0
while k < 330:
    x, y = rnd.uniform(-34, 34), rnd.uniform(-30, 26)
    if near(x, y) < 1.7 or clear(x, y) < 3.6 or height(x, y) > 4.4 or N.noise(Vector((x * .16, y * .16, 9))) < rnd.uniform(-.35, .3): continue
    place(rnd.choice(('tree_a', 'tree_b')), x, y, rnd.uniform(.4, .66)); k += 1
for _ in range(70):
    x, y = rnd.uniform(-32, 32), rnd.uniform(-28, 24)
    if near(x, y) > 1.6 and clear(x, y) > 3.2: place(rnd.choice(('rock_a', 'rock_b')), x, y, rnd.uniform(.5, 1.1))
rnd = random.Random(21)  # the wings are seen on wide screens only
k = 0
while k < 190:
    x, y = rnd.uniform(27, 42) * rnd.choice((-1, 1)), rnd.uniform(-30, 26)
    if near(x, y) < 1.7 or height(x, y) > 4.4 or N.noise(Vector((x * .16, y * .16, 9))) < rnd.uniform(-.35, .3): continue
    place(rnd.choice(('tree_a', 'tree_b')), x, y, rnd.uniform(.4, .66)); k += 1
for _ in range(44):
    x, y = rnd.uniform(29, 42) * rnd.choice((-1, 1)), rnd.uniform(-28, 24)
    if near(x, y) > 1.6: place(rnd.choice(('rock_a', 'rock_b')), x, y, rnd.uniform(.5, 1.1))
run = 0
for a, b in zip(road, road[1:]):
    run += math.hypot(b[0] - a[0], b[1] - a[1])
    if run > 5.4 and clear(*b) > 2.6:
        run = 0
        place('lamp', b[0] + .3, b[1] + 1.05, .62, 0); light(b[0] + .5, b[1] + .9, 1.5, 34, WARM)
for i, (x, y) in enumerate(NODES):
    light(x, y - 1.2, 2.2, 150 if i < 7 else 40, WARM if i < 7 else GREEN)
    light(x + .4, y + 1.2, 1.6, 90 if i < 7 else 260, WARM if i < 7 else GREEN)
PARTS.clear()

W, Hh = 3600, 1900  # the middle 2400 hold every level
studio(70.5, (W, Hh), elev=52, az=0, look=(0, -2.6, 0))
for o in bpy.data.objects:
    if o.type == 'LIGHT' and o.data.type == 'SUN': o.data.energy *= {'key': .62, 'warm': .1, 'rim': .35}[o.name.split('.')[0]]
bpy.data.worlds['w'].node_tree.nodes['Background'].inputs[1].default_value = .5
bpy.context.view_layer.update()
cam = bpy.context.scene.camera
P = [world_to_camera_view(bpy.context.scene, cam, Vector((x, y, height(x, y)))) for x, y in NODES]
json.dump([[round(p.x * 100, 2), round((1 - p.y) * 100, 2)] for p in P], open(os.path.join(ROOT, 'src', 'ui', 'map1.json'), 'w'))
shot(os.path.join(OUT, 'map1.png'), 56)
print('ASSET map', [tuple(round(v, 2) for v in p) for p in P])
