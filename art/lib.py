"""Shared helpers: mesh building, procedural PBR materials, baking and glTF export.
Convention: -Y is the front, +Z is up. glTF turns that into +Z forward, +Y up."""
import bpy, math, os, random
from mathutils import Vector, Matrix, noise

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'art', 'out')


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    p = bpy.context.preferences.addons['cycles'].preferences
    p.compute_device_type = 'OPTIX'
    p.get_devices()
    for d in p.devices:
        d.use = d.type == 'OPTIX'
    s.cycles.device = 'GPU'
    s.view_settings.view_transform = 'Standard'
    return s


# ---------------------------------------------------------------- shader graph
class G:
    """Tiny wrapper that makes node graphs readable in code."""

    def __init__(self, tree):
        self.t = tree

    def new(self, kind, **props):
        n = self.t.nodes.new('ShaderNode' + kind)
        for k, v in props.items():
            setattr(n, k, v)
        return n

    def put(self, sock, v):
        if isinstance(v, bpy.types.NodeSocket):
            self.t.links.new(v, sock)
        elif v is not None:
            if sock.type == 'RGBA' and len(v) == 3:
                v = (*v, 1)
            sock.default_value = v

    def m(self, op, a, b=None, c=None, clamp=False):
        n = self.new('Math', operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b, c)):
            if v is not None:
                self.put(n.inputs[i], v)
        return n.outputs[0]

    def vm(self, op, a, b=None, scale=None):
        n = self.new('VectorMath', operation=op)
        self.put(n.inputs[0], a)
        if b is not None:
            self.put(n.inputs[1], b)
        if scale is not None:
            self.put(n.inputs['Scale'], scale)
        return n.outputs['Value'] if op in ('LENGTH', 'DOT_PRODUCT') else n.outputs[0]

    def mix(self, f, a, b, blend='MIX'):
        n = self.new('Mix', data_type='RGBA', blend_type=blend)
        self.put(n.inputs[0], f)
        self.put(n.inputs[6], a)
        self.put(n.inputs[7], b)
        return n.outputs[2]

    def noise(self, vec, scale=5, detail=4, rough=.5, dist=0, out='Fac'):
        n = self.new('TexNoise')
        self.put(n.inputs['Vector'], vec)
        for k, v in (('Scale', scale), ('Detail', detail), ('Roughness', rough), ('Distortion', dist)):
            self.put(n.inputs[k], v)
        return n.outputs[0] if out == 'Fac' else n.outputs[1]

    def voronoi(self, vec, scale=5, feature='F1', out='Distance'):
        n = self.new('TexVoronoi', feature=feature)
        self.put(n.inputs['Vector'], vec)
        self.put(n.inputs['Scale'], scale)
        return n.outputs[out]

    def ramp(self, f, stops, interp='LINEAR'):
        n = self.new('ValToRGB')
        cr = n.color_ramp
        cr.interpolation = interp
        while len(cr.elements) < len(stops):
            cr.elements.new(.5)
        for e, (p, c) in zip(cr.elements, stops):
            e.position = p
            e.color = (c, c, c, 1) if isinstance(c, (int, float)) else (*c, 1)
        self.put(n.inputs[0], f)
        return n.outputs[0]

    def step(self, v, lo, hi):
        n = self.new('MapRange', interpolation_type='SMOOTHSTEP')
        self.put(n.inputs[0], v)
        self.put(n.inputs[1], lo)
        self.put(n.inputs[2], hi)
        return n.outputs[0]

    def sep(self, v):
        n = self.new('SeparateXYZ')
        self.put(n.inputs[0], v)
        return n.outputs

    def comb(self, x, y, z):
        n = self.new('CombineXYZ')
        for i, v in enumerate((x, y, z)):
            self.put(n.inputs[i], v)
        return n.outputs[0]

    def bump(self, h, strength, dist, normal=None):
        n = self.new('Bump')
        self.put(n.inputs['Height'], h)
        self.put(n.inputs['Strength'], strength)
        self.put(n.inputs['Distance'], dist)
        if normal is not None:
            self.put(n.inputs['Normal'], normal)
        return n.outputs[0]


def srgb(hexs):
    c = [int(hexs[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)


MATS = {}


def material(name, base='#cccccc', base2=None, metal=0., rough=.5, panels=0., wear=0., wear_col='#a9adb0',
             grime=.6, emit=None, emit_fn=None, bump=.0, bump_scale=14, edge=.02, tint=.3, paint=None, wear_metal=.95):
    """Procedural PBR surface. Every channel is kept as a socket so it can be baked on its own.
    paint(g, co, colour, fine, ao) may return (colour, height or None) to draw patterns and relief on top of the base."""
    mat = bpy.data.materials.new(name)
    t = mat.node_tree
    t.nodes.clear()
    g = G(t)
    co = g.new('TexCoord').outputs['Object']
    out = g.new('OutputMaterial')
    bs = g.new('BsdfPrincipled')
    bevel = g.new('Bevel', samples=8)
    bevel.inputs['Radius'].default_value = edge
    nrm = bevel.outputs[0]
    geo = g.new('NewGeometry')
    # edge mask: where the rounded normal departs from the true one
    edge_m = g.m('SUBTRACT', 1, g.vm('DOT_PRODUCT', nrm, geo.outputs['Normal']))
    ao = g.new('AmbientOcclusion', samples=16)
    ao.inputs['Distance'].default_value = .5
    aof = ao.outputs['AO']

    col = (*srgb(base), 1)
    big = g.noise(co, 2.2, 5, .6)
    fine = g.noise(co, bump_scale, 6, .65)
    c = g.mix(g.step(big, .35, .7), col, (*srgb(base2 or base), 1))
    r = g.m('ADD', rough, g.m('MULTIPLY', g.m('SUBTRACT', fine, .5), .35))
    me = metal
    if panels:
        def bricks(scale, w, h, mortar, off):
            b = g.new('TexBrick', offset=off, squash=1.)
            mp = g.new('Mapping')
            g.put(mp.inputs[0], co)
            mp.inputs['Rotation'].default_value = (0, 0, math.pi / 2)
            g.put(b.inputs['Vector'], mp.outputs[0])
            g.put(b.inputs['Color1'], (0, 0, 0, 1))
            g.put(b.inputs['Color2'], (1, 1, 1, 1))
            g.put(b.inputs['Mortar'], (.5, .5, .5, 1))
            for k, v in (('Scale', scale), ('Mortar Size', mortar), ('Mortar Smooth', .15), ('Brick Width', w), ('Row Height', h)):
                b.inputs[k].default_value = v
            return b.outputs['Color'], b.outputs['Fac']
        c1, l1 = bricks(panels * .62, .95, .34, .005, .29)
        c2, l2 = bricks(panels * 1.5, .8, .2, .005, .43)
        pick = g.step(g.noise(co, 2.4, 1), .6, .62)
        l2 = g.m('MULTIPLY', l2, pick)
        # a third, finest layer only on some panels, and rivets that follow the big seams
        c3, l3 = bricks(panels * 3.4, .62, .3, .006, .5)
        l3 = g.m('MULTIPLY', l3, g.step(g.noise(co, 3.1, 1), .56, .58))
        _, wide = bricks(panels * .62, .95, .34, .03, .29)
        dots = g.new('TexVoronoi', feature='F1')
        g.put(dots.inputs['Vector'], co)
        g.put(dots.inputs['Scale'], panels * 13)
        dots.inputs['Randomness'].default_value = 0
        rivet = g.m('MULTIPLY', g.m('MULTIPLY', g.step(dots.outputs['Distance'], .3, .2), wide), g.m('SUBTRACT', 1, l1))
        line = g.m('MAXIMUM', g.m('MAXIMUM', l1, l2), g.m('MULTIPLY', l3, .7))
        c = g.mix(g.m('MULTIPLY', c1, tint), c, g.mix(1, c, (.42, .45, .5, 1), 'MULTIPLY'))
        c = g.mix(g.m('MULTIPLY', g.step(c3, .7, .72), g.m('MULTIPLY', pick, .3)), c, g.mix(1, c, (.5, .52, .56, 1), 'MULTIPLY'))
        # soot and dust stream backwards along the hull
        streak = g.step(g.noise(g.vm('MULTIPLY', co, (9, .9, 9)), 1.6, 5, .6), .52, .74)
        c = g.mix(g.m('MULTIPLY', streak, .3), c, g.mix(1, c, (.36, .33, .31, 1), 'MULTIPLY'))
        c = g.mix(g.m('MULTIPLY', rivet, .5), c, (.03, .03, .035, 1))
        c = g.mix(g.m('MULTIPLY', line, .55), c, (.02, .022, .026, 1))
        r = g.m('ADD', r, g.m('MULTIPLY', g.m('SUBTRACT', c1, .5), .16))
        nrm = g.bump(g.m('SUBTRACT', 1, line), .9, .012, nrm)
    if paint:
        c, relief = paint(g, co, c, fine, aof)
        if relief is not None:
            nrm = g.bump(relief, 1, .03, nrm)
    if bump:
        nrm = g.bump(fine, bump, .05, nrm)
    # grime gathers in cavities
    cav = g.m('SUBTRACT', 1, g.step(aof, .25, .95))
    gm = g.m('MULTIPLY', g.m('MULTIPLY', cav, g.step(fine, .2, .75)), grime, clamp=True)
    c = g.mix(gm, c, (.012, .011, .012, 1))
    r = g.m('ADD', r, g.m('MULTIPLY', gm, .3))
    if wear:
        w = g.m('MULTIPLY', g.step(edge_m, .015, .12), g.step(g.noise(co, 9, 6, .7), .5 - .22 * wear, .62), clamp=True)
        scr = g.m('MULTIPLY', g.step(g.noise(g.vm('MULTIPLY', co, (22, 3, 9)), 2.2, 5, .7), .69, .73), wear * .6)
        w = g.m('MAXIMUM', w, scr)
        c = g.mix(w, c, (*srgb(wear_col), 1))
        me = g.m('MAXIMUM', me, g.m('MULTIPLY', w, wear_metal))
        r = g.m('ADD', g.m('MULTIPLY', r, g.m('SUBTRACT', 1, w)), g.m('MULTIPLY', w, .32))
    r = g.m('MINIMUM', g.m('MAXIMUM', r, .08), 1.)
    em = (0, 0, 0, 1)
    if emit:
        em = (*srgb(emit), 1)
        if emit_fn:
            em = g.mix(emit_fn(g, co, fine, aof), (0, 0, 0, 1), em)
    mat['_x'] = 1
    MATS[name] = dict(g=g, out=out, bsdf=bs, base=c, orm=g.comb(aof, r, me), emit=em)
    g.put(bs.inputs['Base Color'], c)
    g.put(bs.inputs['Roughness'], r)
    g.put(bs.inputs['Metallic'], me)
    g.put(bs.inputs['Normal'], nrm)
    g.put(bs.inputs['Emission Color'], em)
    bs.inputs['Emission Strength'].default_value = 3 if emit else 0
    t.links.new(bs.outputs[0], out.inputs[0])
    return mat


# ---------------------------------------------------------------- geometry
PARTS = []
# What the shader may swing: (kind, joint y, joint z). Kinds: 0 body, 1 left leg, 2 right leg, 3 left arm, 4 right arm, 5 head, 6 loose cloth.
LIMB = [0, 0, 0]
# Second joint of the same limb, a knee or an elbow: (on, joint y, joint z).
KNEE = [0, 0, 0]


def limb_of(kind=0, y=0, z=0):
    LIMB[:] = [kind, y, z]
    KNEE[:] = [0, 0, 0]


def knee_of(y, z):
    """Everything made from here on hangs below this joint."""
    KNEE[:] = [1, y, z]


def tag(o, kind, y, z, knee=None):
    for name, v in (('_LIMB', (kind, y, z)), ('_KNEE', KNEE if knee is None else knee)):
        a = o.data.attributes.get(name) or o.data.attributes.new(name, 'FLOAT_VECTOR', 'POINT')
        a.data.foreach_set('vector', [float(c) for c in v] * len(o.data.vertices))
    return o


def obj(name, verts, faces, mat, smooth=35, bevel=0, seg=1):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.validate()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    me.materials.append(mat)
    import bmesh
    b = bmesh.new()
    b.from_mesh(me)
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    if bevel:
        es = [e for e in b.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(28)]
        bmesh.ops.bevel(b, geom=es, offset=bevel, segments=seg, profile=.5, affect='EDGES', clamp_overlap=True)
    b.to_mesh(me)
    b.free()
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(smooth))
    tag(o, *LIMB)
    PARTS.append(o)
    return o


def loft(name, secs, mat, seg=20, **kw):
    """secs: (y, x, z, half_width, height_up, height_down, exponent). Superellipse rings joined along Y."""
    V, F = [], []
    for y, x, z, w, hu, hd, n in secs:
        for i in range(seg):
            a = 2 * math.pi * i / seg
            ca, sa = math.cos(a), math.sin(a)
            px = math.copysign(abs(ca) ** (2 / n), ca) * w
            pz = math.copysign(abs(sa) ** (2 / n), sa) * (hu if sa > 0 else hd)
            V.append((x + px, y, z + pz))
    for s in range(len(secs) - 1):
        for i in range(seg):
            j = (i + 1) % seg
            F.append((s * seg + i, s * seg + j, (s + 1) * seg + j, (s + 1) * seg + i))
    F.append(tuple(range(seg)))
    F.append(tuple(range((len(secs) - 1) * seg, len(secs) * seg)))
    return obj(name, V, F, mat, **kw)


def plate(name, pts, z, th, mat, inset=.0, tip=None, **kw):
    """Extruded outline. pts: (x, y[, dz, thickness_scale])."""
    n = len(pts)
    cx = sum(p[0] for p in pts) / n
    cy = sum(p[1] for p in pts) / n
    V = []
    for side in (-1, 1):
        for p in pts:
            dz = p[2] if len(p) > 2 else 0
            ts = p[3] if len(p) > 3 else 1
            x, y = p[0], p[1]
            if side > 0 and inset:
                d = Vector((cx - x, cy - y))
                d.normalize()
                x += d.x * inset
                y += d.y * inset
            V.append((x, y, z + dz + side * th * ts / 2))
    F = [tuple(range(n))[::-1], tuple(range(n, 2 * n))]
    F += [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    return obj(name, V, F, mat, **kw)


def box(name, c, s, mat, rot=(0, 0, 0), **kw):
    from mathutils import Euler
    R = Euler(rot).to_matrix()
    V = [Vector(c) + R @ Vector((x * s[0] / 2, y * s[1] / 2, z * s[2] / 2)) for z in (-1, 1) for y in (-1, 1) for x in (-1, 1)]
    F = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]
    return obj(name, V, F, mat, **kw)


def tube(name, c, rings, mat, seg=20, axis='Y', cap=True, **kw):
    """Surface of revolution. rings: (offset along axis, radius)."""
    V, F = [], []
    for d, r in rings:
        for i in range(seg):
            a = 2 * math.pi * i / seg
            p = {'Y': (r * math.cos(a), d, r * math.sin(a)), 'Z': (r * math.cos(a), r * math.sin(a), d), 'X': (d, r * math.cos(a), r * math.sin(a))}[axis]
            V.append(Vector(c) + Vector(p))
    for s in range(len(rings) - 1):
        for i in range(seg):
            j = (i + 1) % seg
            F.append((s * seg + i, s * seg + j, (s + 1) * seg + j, (s + 1) * seg + i))
    if cap:
        F.append(tuple(range(seg)))
        F.append(tuple(range((len(rings) - 1) * seg, len(rings) * seg)))
    return obj(name, V, F, mat, **kw)


def spike(name, path, mat, seg=6, flat=1., **kw):
    """Tapered horn along a path of (x, y, z, radius). The frame is carried along the path, so bends never pinch."""
    V, F = [], []
    P = [Vector(p[:3]) for p in path]
    s = None
    for k, p in enumerate(path):
        a, b = P[k] - P[max(k - 1, 0)], P[min(k + 1, len(P) - 1)] - P[k]
        d = (a.normalized() + b.normalized()).normalized()
        if s is None:
            up = Vector((0, 0, 1)) if abs(d.z) < .9 else Vector((1, 0, 0))
            s = d.cross(up).normalized()
        else:
            s = (s - d * s.dot(d)).normalized()
        u = s.cross(d)
        # a mitred joint keeps its full thickness round the bend
        wide = 1 / max(.6, math.cos(a.angle(b) / 2)) if a.length and b.length else 1
        for i in range(seg):
            t = 2 * math.pi * i / seg
            V.append(P[k] + s * math.cos(t) * p[3] * wide ** .5 + u * math.sin(t) * p[3] * flat * wide ** .5)
    for r in range(len(path) - 1):
        for i in range(seg):
            j = (i + 1) % seg
            F.append((r * seg + i, r * seg + j, (r + 1) * seg + j, (r + 1) * seg + i))
    F.append(tuple(range(seg)))
    F.append(tuple(range((len(path) - 1) * seg, len(path) * seg)))
    return obj(name, V, F, mat, **kw)


def bend(path, n=4):
    """The same path with rounded bends."""
    out = []
    for i in range(len(path) - 1):
        a, b, c, d = path[max(0, i - 1)], path[i], path[i + 1], path[min(len(path) - 1, i + 2)]
        for k in range(n):
            t = k / n
            q = [.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3) for j in range(4)]
            q[3] = max(q[3], .002)
            out.append(tuple(q))
    return out + [tuple(path[-1])]


def carve(o, *cutters):
    """Cut real hollows; the walls of a hollow take the cutter's material."""
    for c in cutters:
        PARTS.remove(c)
        m = o.modifiers.new('cut', 'BOOLEAN')
        m.object, m.operation, m.solver, m.material_mode = c, 'DIFFERENCE', 'EXACT', 'TRANSFER'
        bpy.context.view_layer.update()
        me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        o.modifiers.clear()
        o.data = me
        bpy.data.objects.remove(c)
    for name in ('_LIMB', '_KNEE'):
        if name in o.data.attributes:
            o.data.attributes.remove(o.data.attributes[name])
    o.data.shade_smooth()
    o.data.set_sharp_from_angle(angle=math.radians(40))
    tag(o, *LIMB)
    return o


def sew(o, pts, mat, r=.012, lift=.004, n=5):
    """A thin seam laid on the surface of a part, following it exactly."""
    out, P = [], [Vector(p) for p in pts]
    for a, b in zip(P, P[1:]):
        for k in range(n):
            ok, q, nn, _ = o.closest_point_on_mesh(a.lerp(b, k / n))
            out.append((*(q + nn * lift), r))
    ok, q, nn, _ = o.closest_point_on_mesh(P[-1])
    out.append((*(q + nn * lift), r))
    return spike('sew', out, mat, 5)


def ball(name, c, r, mat, seg=20, sq=1.0, n=10):
    return tube(name, c, [(-r * sq * math.cos(math.pi * i / n), max(.001, r * math.sin(math.pi * i / n))) for i in range(n + 1)], mat, seg=seg, axis='Z', cap=False)


def limb(name, pts, mat, joint, seg=6, knob=1.25):
    """Jointed leg: (x, y, z, radius) per joint. Every bone swells towards its middle, a ball sits in each joint."""
    out = []
    for i, (a, b) in enumerate(zip(pts, pts[1:])):
        A, B = Vector(a[:3]), Vector(b[:3])
        q = lambda t, k: (*(A.lerp(B, t)), (a[3] * (1 - t) + b[3] * t) * k)
        out.append(spike(name, [q(0, .6), q(.18, 1), q(.55, 1.15), q(1, .75 if i < len(pts) - 2 else 1)], mat, seg))
        if i:
            out.append(ball(name + 'j', a[:3], a[3] * knob, joint, 8, n=5))
    return out


def fuse(objs):
    """Several parts as one, for mirror() and spin()."""
    for o in objs[1:]:
        PARTS.remove(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    return objs[0]


def decal(text, at, size, mat, deg=0, th=.012):
    """Painted lettering, a hair above the surface. `at` is its middle."""
    cu = bpy.data.curves.new('t', 'FONT')
    cu.body, cu.size, cu.extrude, cu.align_x, cu.align_y, cu.resolution_u = text, size, th / 2, 'CENTER', 'CENTER', 3
    o = bpy.data.objects.new('t', cu)
    bpy.context.collection.objects.link(o)
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    me.materials.clear()
    me.materials.append(mat)
    me.transform(Matrix.Translation(at) @ Matrix.Rotation(math.radians(deg), 4, 'Z'))
    q = bpy.data.objects.new('decal', me)
    bpy.context.collection.objects.link(q)
    PARTS.append(q)
    return q


def around(make, n, at, axis='Y', start=0):
    """make(k) builds a part around the origin; copies are spread in a circle and moved to `at`."""
    out = []
    for k in range(n):
        o = turn(make(k), start + 360 * k / n, axis)
        o.data.transform(Matrix.Translation(at))
        out.append(o)
    return fuse(out)


def turn(o, deg, axis='Z', at=(0, 0, 0)):
    M = Matrix.Translation(at) @ Matrix.Rotation(math.radians(deg), 4, axis) @ Matrix.Translation([-x for x in at])
    o.data.transform(M)
    return o


def mirror(o, kind=None):
    """Copy to the other side. `kind` renames the limb: a left leg becomes a right one."""
    me = o.data.copy()
    me.transform(Matrix.Scale(-1, 4, (1, 0, 0)))
    me.flip_normals()
    q = bpy.data.objects.new(o.name + '_m', me)
    bpy.context.collection.objects.link(q)
    if kind is not None:
        for c in me.attributes['_LIMB'].data:
            c.vector = (kind, c.vector[1], c.vector[2])
    PARTS.append(q)
    return q


def spin(o, n, axis=(0, 0, 1)):
    for k in range(1, n):
        me = o.data.copy()
        me.transform(Matrix.Rotation(2 * math.pi * k / n, 4, axis))
        q = bpy.data.objects.new(o.name + str(k), me)
        bpy.context.collection.objects.link(q)
        PARTS.append(q)


def greeble(region, z, n, mat, seed=1, size=(.05, .16), h=(.02, .07)):
    rnd = random.Random(seed)
    x0, x1, y0, y1 = region
    for i in range(n):
        box('gr', (rnd.uniform(x0, x1), rnd.uniform(y0, y1), z), (rnd.uniform(*size), rnd.uniform(*size), rnd.uniform(*h) * 2), mat)


def join(name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in PARTS:
        o.select_set(True)
    bpy.context.view_layer.objects.active = PARTS[0]
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = name
    PARTS.clear()
    return o


# ---------------------------------------------------------------- baking and export
def bake(o, res=1024, samples=24, unwrap=True, ratio=1.):
    """`unwrap=False` keeps the UV map the mesh came with; `ratio` is height over width of the pictures."""
    s = bpy.context.scene
    s.cycles.samples = samples
    s.cycles.use_denoising = False
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    if unwrap:
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=.004)
        bpy.ops.object.mode_set(mode='OBJECT')
    imgs = {}
    infos = [MATS[m.name] for m in o.data.materials]
    for ch in ('base', 'orm', 'emit', 'normal'):
        img = bpy.data.images.new(o.name + '_' + ch, res, int(res * ratio), alpha=False)
        img.colorspace_settings.name = 'sRGB' if ch in ('base', 'emit') else 'Non-Color'
        imgs[ch] = img
        for x in infos:
            g = x['g']
            tn = g.new('TexImage', image=img)
            g.t.nodes.active = tn
            for n in g.t.nodes:
                n.select = n == tn
            if ch == 'normal':
                g.t.links.new(x['bsdf'].outputs[0], x['out'].inputs[0])
            else:
                e = g.new('Emission')
                g.put(e.inputs[0], x[ch])
                g.t.links.new(e.outputs[0], x['out'].inputs[0])
        bpy.ops.object.bake(type='NORMAL' if ch == 'normal' else 'EMIT', margin=6)
    # Roughness and glow hold no fine detail: half size saves over a third of the video memory.
    for ch in ('orm', 'emit'):
        imgs[ch].scale(res // 2, int(res * ratio) // 2)
    m = bpy.data.materials.new(o.name)
    t = m.node_tree
    t.nodes.clear()
    g = G(t)
    b, out = g.new('BsdfPrincipled'), g.new('OutputMaterial')
    t.links.new(b.outputs[0], out.inputs[0])
    tx = {k: g.new('TexImage', image=i).outputs[0] for k, i in imgs.items()}
    g.put(b.inputs['Base Color'], tx['base'])
    sp = g.new('SeparateColor')
    g.put(sp.inputs[0], tx['orm'])
    g.put(b.inputs['Roughness'], sp.outputs[1])
    g.put(b.inputs['Metallic'], sp.outputs[2])
    nm = g.new('NormalMap')
    g.put(nm.inputs['Color'], tx['normal'])
    g.put(b.inputs['Normal'], nm.outputs[0])
    g.put(b.inputs['Emission Color'], tx['emit'])
    b.inputs['Emission Strength'].default_value = 1
    o.data.materials.clear()
    o.data.materials.append(m)
    for p in o.data.polygons:
        p.material_index = 0
    return b


def export(o, name, limbs=False):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_add(type='TRIANGULATE')
    path = os.path.join(ROOT, 'public', 'models', name + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True,
                              export_image_format='WEBP', export_image_quality=86, export_tangents=False, export_attributes=limbs)
    o.data.calc_loop_triangles()
    print('ASSET', name, len(o.data.loop_triangles), 'tris', os.path.getsize(path) // 1024, 'KB')


def studio(size, res=(640, 640), elev=40, az=25, look=(0, 0, 1), clear=False):
    """Moonlit preview; `clear` gives a cut-out for icons."""
    s = bpy.context.scene
    w = bpy.data.worlds.new('w')
    s.world = w
    g = G(w.node_tree)
    w.node_tree.nodes.clear()
    z = g.sep(g.new('TexCoord').outputs['Generated'])[2]
    b = g.new('Background')
    g.put(b.inputs[0], g.ramp(g.m('MULTIPLY_ADD', z, .5, .5), [(0, (.05, .05, .07)), (.6, (.16, .2, .3)), (1, (.5, .6, .8))]))
    w.node_tree.links.new(b.outputs[0], g.new('OutputWorld').inputs[0])
    s.render.film_transparent = clear
    for kind, energy, col, rot in (('key', 3.4, (.82, .9, 1), (48, 0, 40)), ('warm', 2.2, (1, .62, .3), (62, 0, -70)), ('rim', 2.6, (.5, .75, 1), (-55, 0, 20))):
        l = bpy.data.lights.new(kind, 'SUN')
        l.energy, l.color, l.angle = energy, col, .08
        o = bpy.data.objects.new(kind, l)
        o.rotation_euler = [math.radians(a) for a in rot]
        s.collection.objects.link(o)
    cam = bpy.data.cameras.new('c')
    cam.type, cam.ortho_scale = 'ORTHO', size
    c = bpy.data.objects.new('c', cam)
    e, a = math.radians(elev), math.radians(az)
    d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    c.location = Vector(look) + d * 60
    c.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    s.collection.objects.link(c)
    s.camera = c
    s.render.resolution_x, s.render.resolution_y = res


def shot(path, samples=40):
    s = bpy.context.scene
    s.cycles.samples = samples
    s.cycles.use_denoising = True
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)
