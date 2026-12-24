"""The map of the frozen lake: a night model with every battlefield in its place.
Usage: blender -b --factory-startup -P art/map2.py -- map2 [samples]  ->  art/out/map2.png and src/ui/map2.json with the points."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from icons_util import load
from mathutils.kdtree import KDTree
from mathutils import noise as N
from bpy_extras.object_utils import world_to_camera_view

reset()
NODES = [(-17, -14), (-7.5, -11), (2, -15.5), (11.5, -13), (17.5, -3.5), (6.5, .5), (-6.5, 6.5)]
WAY = [(-58, -23.5), (-44, -20), (-30, -21), (-23, -17.5)] + NODES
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


def lake(x, y):
    n = N.fractal(Vector((x * .11, y * .11, 3.3)), 1, 2, 4)
    e = math.hypot((x + 1) / 21, (y - 3.2) / 10.5)
    k = 1 - smooth(e + n * .3, .84, 1.0)
    k = max(k, 1 - smooth(math.hypot(x - 2, (y + 14.5) * 1.25) + n * 2.5, 3.6, 5))  # the pool of the third field
    return k


def height(x, y):
    d = min(near(x, y), near(x, y + 3.2) + .6, near(x, y + 6.5) + 2.4)  # nothing tall may stand in front of the road
    n = N.fractal(Vector((x * .12, y * .12, 7.7)), 1, 2, 5)
    r = 1 - abs(N.fractal(Vector((x * .085 + 4, y * .085, 1.3)), .9, 2.1, 6))
    h = smooth(d, 2.4, 9) * (max(0, r) ** 2.2 * 6.5 + n * .8) + smooth(d, 1, 4) * (.35 + n * .5) + .5
    h += smooth(y, 14, 30) * 8 * smooth(d, 3, 9)
    h *= 1 - (1 - smooth(clear(x, y), 2.6, 4.6)) * .6
    k = lake(x, y)
    return h * (1 - k) - .06 * k


q = .2
X0, X1, Y0, Y1 = -54, 54, -36, 44
nx, ny = int((X1 - X0) / q) + 1, int((Y1 - Y0) / q) + 1
V = [(X0 + i * q, Y0 + j * q, height(X0 + i * q, Y0 + j * q)) for j in range(ny) for i in range(nx)]
F = [(j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i) for j in range(ny - 1) for i in range(nx - 1)]


def paint(g, co, c, f, ao):
    at = lambda n: g.new('Attribute', attribute_name=n).outputs['Fac']
    C_ = lambda h: (*srgb(h), 1)
    d, nd, lk = at('road'), at('node'), at('lake')
    up = g.sep(g.new('NewGeometry').outputs['Normal'])[2]
    warp = g.m('MULTIPLY', g.m('SUBTRACT', g.noise(co, 2.4, 4, .6), .5), .5)
    snow = g.mix(g.step(g.noise(co, .6, 5, .55, .6), .3, .7), C_('#8296b0'), C_('#c3d0e0'))
    rk = g.mix(g.noise(co, 1.6, 8, .72), C_('#272c38'), C_('#6a7484'))
    c = g.mix(g.step(g.m('ADD', up, g.m('MULTIPLY', g.noise(co, 2, 5, .7), .22)), .9, .74), snow, rk)
    w = g.vm('ADD', co, g.vm('SCALE', g.noise(co, 1.1, 4, out='Color'), scale=.7))
    crack = g.m('MULTIPLY', g.step(g.voronoi(w, .5, 'DISTANCE_TO_EDGE'), .016, 0), g.step(g.noise(co, .6, 3), .38, .55))
    fine = g.m('MULTIPLY', g.step(g.voronoi(w, 1.7, 'DISTANCE_TO_EDGE'), .02, 0), g.step(g.noise(co, .9, 3), .48, .62))
    ice = g.mix(g.step(g.noise(co, .8, 5, .6), .35, .7), C_('#0e2c3c'), C_('#2f6c86'))
    ice = g.mix(g.m('MAXIMUM', g.m('MULTIPLY', crack, .75), g.m('MULTIPLY', fine, .4)), ice, C_('#c0dcea'))
    ice = g.mix(g.m('MULTIPLY', g.step(g.noise(g.vm('MULTIPLY', co, (.6, 1.8, 1)), 1.2, 6, .62), .52, .68), .8), ice, C_('#97abc2'))
    on = g.step(g.m('ADD', lk, g.m('MULTIPLY', warp, .5)), .4, .6)
    c = g.mix(on, c, ice)
    way = g.mix(g.noise(co, 3, 5, .6), C_('#3b3a40'), C_('#77736f'))
    edge = g.m('MINIMUM', g.m('ADD', d, warp), g.m('ADD', g.m('SUBTRACT', nd, 1.25), warp))
    c = g.mix(g.m('MULTIPLY', g.step(edge, 1.0, .5), g.m('SUBTRACT', 1, g.m('MULTIPLY', on, .35))), c, way)
    return c, g.m('MULTIPLY', g.m('SUBTRACT', 1.1, on), g.m('ADD', g.m('MULTIPLY', g.noise(co, 2, 6, .6), .6), g.m('MULTIPLY', g.noise(co, 14, 3, .6), .15)))


m = material('land', '#4a4a40', rough=.9, grime=.2, bump=.35, bump_scale=6, edge=.0, paint=paint)
o = obj('land', V, F, m, smooth=180)
for name, fn in (('road', near), ('node', clear), ('lake', lake)):
    o.data.attributes.new(name, 'FLOAT', 'POINT').data.foreach_set('value', [fn(v[0], v[1]) for v in V])

rnd, kept = random.Random(5), {}


def place(name, x, y, s, yaw=None, dz=0.):
    """One import per model, then linked copies."""
    yaw = rnd.uniform(0, 360) if yaw is None else yaw
    if name not in ('hole', 'fort') and near(x, y) < (1.35 if name[:2] in ('gr', 'la', 'fe', 'sk') else 1.9): return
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
WARM, GREEN = (1, .56, .22), (.3, .85, 1)
put = lambda n, L, s, yaw=None: [place(name, NODES[n][0] + x, NODES[n][1] + y, s * k, a if a is not None else yaw) for name, x, y, k, a in L]
# every battlefield is recognised by what stands beside it
put(0, [('fort', -.2, 3.3, .3, -8), ('fence', 2.8, 1.6, .6, 20), ('lamp', 1.9, -1.7, .8, 0), ('spruce_b', -3.2, 1.8, .55, None)], 1)
put(1, [('hut', -2.3, 2.6, .62, 14), ('hut', .7, 3.2, .6, -10), ('hut', 3.3, 1.7, .55, -28), ('rack', -3.2, .2, .7, 40)], 1)
put(2, [('hole', 0, 3.0, .5, 0), ('boat', 3.3, 3.2, .75, 50), ('floe', -3, .8, .7, None), ('reed', -2.6, -1.4, 1, None), ('reed', 2.6, -1.5, 1.1, None)], 1)
put(3, [(('spruce_a', 'spruce_b')[k % 2], math.cos(.5 + k * .31) * 3.6, math.sin(.5 + k * .31) * 3.5, rnd.uniform(.5, .72), None) for k in range(8)], 1)
put(4, [('rock_b', math.cos(.35 + k * .5) * 3.0, math.sin(.35 + k * .5) * 2.9, rnd.uniform(.8, 1.15), None) for k in range(6)] + [('grave_c', 0, 3.1, 1.1, 0)], 1)
put(5, [('t_ice', .5, 3.4, .66, 0), ('t_fire', 2.9, 2.3, .66, 0), ('boat', -3.2, -2.3, .85, 62), ('floe', -3.4, .3, .7, None)], 1)
put(6, [('hole', 0, 3.6, .85, 0), ('floe', -3.6, 1.2, 1.1, None), ('floe', 3.6, 1.2, 1.1, None), ('floe', -3.0, 4.2, 1.2, None), ('floe', 3.1, 4.3, 1.2, None)], 1)
place('morena', NODES[6][0], NODES[6][1] + 2.1, 1.75, 0)
k = 0
while k < 330:
    x, y = rnd.uniform(-34, 34), rnd.uniform(-30, 26)
    if near(x, y) < 1.7 or clear(x, y) < 3.6 or lake(x, y) > .15 or height(x, y) > 5.5 or N.noise(Vector((x * .16, y * .16, 9))) < rnd.uniform(-.35, .3): continue
    place(rnd.choice(('spruce_a', 'spruce_b')), x, y, rnd.uniform(.42, .72)); k += 1
for _ in range(60):
    x, y = rnd.uniform(-32, 32), rnd.uniform(-28, 24)
    if near(x, y) > 1.6 and clear(x, y) > 3.2: place('floe' if lake(x, y) > .7 else rnd.choice(('rock_a', 'rock_b')), x, y, rnd.uniform(.5, 1.0))
for _ in range(160):
    x, y = rnd.uniform(-30, 30), rnd.uniform(-22, 20)
    if .1 < lake(x, y) < .9 and near(x, y) > 1.5 and clear(x, y) > 2.6: place('reed', x, y, rnd.uniform(.8, 1.2))
rnd = random.Random(22)  # the wings are seen on wide screens only
k = 0
while k < 190:
    x, y = rnd.uniform(27, 42) * rnd.choice((-1, 1)), rnd.uniform(-30, 26)
    if near(x, y) < 1.7 or lake(x, y) > .15 or height(x, y) > 5.5 or N.noise(Vector((x * .16, y * .16, 9))) < rnd.uniform(-.35, .3): continue
    place(rnd.choice(('spruce_a', 'spruce_b')), x, y, rnd.uniform(.42, .72)); k += 1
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
    light(x, y - 1.2, 2.2, 150 if i < 6 else 40, WARM if i < 6 else GREEN)
    light(x + .4, y + 1.2, 1.6, 90 if i < 6 else 260, WARM if i < 6 else GREEN)
PARTS.clear()

W, Hh = 3600, 1900  # the middle 2400 hold every level
studio(70.5, (W, Hh), elev=52, az=0, look=(0, -2.6, 0))
for o in bpy.data.objects:
    if o.type == 'LIGHT' and o.data.type == 'SUN': o.data.energy *= {'key': .62, 'warm': .1, 'rim': .35}[o.name.split('.')[0]]
bpy.data.worlds['w'].node_tree.nodes['Background'].inputs[1].default_value = .5
bpy.context.view_layer.update()
cam = bpy.context.scene.camera
P = [world_to_camera_view(bpy.context.scene, cam, Vector((x, y, height(x, y)))) for x, y in NODES]
json.dump([[round(p.x * 100, 2), round((1 - p.y) * 100, 2)] for p in P], open(os.path.join(ROOT, 'src', 'ui', 'map2.json'), 'w'))
shot(os.path.join(OUT, 'map2.png'), int(sys.argv[-1]) if sys.argv[-1].isdigit() else 40)
print('ASSET map', [tuple(round(v, 2) for v in p) for p in P])
