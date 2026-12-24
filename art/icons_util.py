"""Loading finished models back into Blender and framing them."""
from lib import *


def load(name, at=(0, 0, 0), yaw=0, s=1.):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, 'public', 'models', name + '.glb'))
    root = bpy.data.objects.new('r', None)
    bpy.context.scene.collection.objects.link(root)
    for o in set(bpy.data.objects) - before - {root}:
        if o.parent is None:
            o.parent = root
    root.location, root.scale = at, (s,) * 3
    root.rotation_euler = (0, 0, math.radians(yaw))


def frame(pad=1.06, bust=None):
    """Bounds of everything on screen, so each icon fills its picture. bust: (share of the height to start from, furthest y before turning)."""
    bpy.context.view_layer.update()
    c, inv = bpy.context.scene.camera, bpy.context.scene.camera.matrix_world.inverted()
    O = [o for o in bpy.data.objects if o.type == 'MESH']
    if bust:
        top = max(v.co.z for o in O for v in o.data.vertices)
        P = [inv @ o.matrix_world @ v.co for o in O for v in o.data.vertices if v.co.z > top * bust[0] and v.co.y < bust[1] and abs(v.co.x) < top * .3]
    else:
        P = [inv @ o.matrix_world @ v.co for o in O for v in o.data.vertices]
    x0, x1 = min(p.x for p in P), max(p.x for p in P)
    y0, y1 = min(p.y for p in P), max(p.y for p in P)
    c.location = c.matrix_world @ Vector(((x0 + x1) / 2, (y0 + y1) / 2, 0))
    r = bpy.context.scene.render
    c.data.ortho_scale = max(x1 - x0, (y1 - y0) * r.resolution_x / r.resolution_y) * pad
