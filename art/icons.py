"""Cut-out pictures of the finished game models for the interface.
Usage: blender -b --factory-startup -P art/icons.py -- <tower or enemy id ...>"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from icons_util import load, frame

KITS = json.load(open(os.path.join(ROOT, 'src', 'gfx', 'kits.json')))
ENEMIES = ['bones', 'hound', 'knight', 'ghost', 'brute', 'necro', 'king', 'drowned', 'warden', 'diver', 'singer', 'golem', 'morena']

for name in sys.argv[sys.argv.index('--') + 1:]:
    reset()
    if name.startswith('foe_'):
        # The whole figure for the book, on a round of old paving.
        who = name[4:]; tone = {'maw': (1.25, .66, .6), 'jotun': (.66, .82, 1.15)}.get(who); who = {'maw': 'brute', 'jotun': 'golem'}.get(who, who)
        load(who, yaw={'hound': 48, 'morena': -18}.get(who, 26))
        if tone:  # the bosses wear another skin, as in the game
            for m in {s.material for o in bpy.data.objects for s in o.material_slots if s.material}:
                t = m.node_tree; q = next((n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'), None)
                if not q or not q.inputs['Base Color'].links: continue
                x = t.nodes.new('ShaderNodeVectorMath'); x.operation = 'MULTIPLY'; x.inputs[1].default_value = tone
                t.links.new(q.inputs['Base Color'].links[0].from_socket, x.inputs[0]); t.links.new(x.outputs[0], q.inputs['Base Color'])
        bpy.context.view_layer.update()
        P = [o.matrix_world @ v.co for o in bpy.data.objects if o.type == 'MESH' for v in o.data.vertices]
        low = min(p.z for p in P); feet = [p for p in P if p.z < low + .35 * (max(p.z for p in P) - low)]
        x0, x1, y0, y1 = min(p.x for p in feet), max(p.x for p in feet), min(p.y for p in feet), max(p.y for p in feet)
        from kit import mats
        st, mt = mats('stone', 'mortar'); r = max(x1 - x0, y1 - y0) * .5 + .18; cx, cy = (x0 + x1) / 2, (y0 + y1) / 2; z = min(low, 0) - .02
        tube('base', (cx, cy, z - .2), [(0, r * 1.02), (.05, r * 1.05), (.17, r * 1.02), (.19, r * .98), (.19, .005)], mt, seg=48, axis='Z')
        rnd = __import__('random').Random(7)
        for ring, n in ((.86, 16), (.55, 10), (.22, 5)):
            for k in range(n):
                a = (k + rnd.uniform(-.12, .12)) * math.tau / n + ring; w = ring * r * math.tau / n
                turn(box('s', (0, 0, 0), (w * .9, r * .29, .1), st, bevel=.03), math.degrees(a) + 90, at=(0, 0, 0)); PARTS[-1].location = (cx + math.cos(a) * ring * r, cy + math.sin(a) * ring * r, z - .03 + rnd.uniform(-.01, .012))
        studio(3, (640, 640), elev=14, az=0, clear=True)
        frame(1.03)
        for o in bpy.data.objects:
            if o.type == 'LIGHT': o.data.energy *= 1.4
        shot(os.path.join(OUT, 'i_' + name + '.png'), 40); PARTS.clear()
        print('ASSET icon', name)
        continue
    if name in ENEMIES:
        load(name, yaw={'hound': 62, 'golem': 8, 'morena': -24}.get(name, 28))
        studio(3, (512, 512) if name == 'golem' else (256, 256), elev=10, az=0, clear=True)
    else:
        k = KITS[name]
        load(k['body'], yaw=20)
        if 'float' in k: load(k['float'][0], (0, 0, k['float'][1]), 20)
        if 'head' in k: load(k['head'][0], (0, 0, k['head'][1]), 32)
        if 'archers' in k:
            z, r = k['archers']
            for i in range(2 if name == 'arrow' else 3):
                a = i * math.tau / (2 if name == 'arrow' else 3) + 2.2
                load('archer', (math.cos(a) * r, math.sin(a) * r, z), 24 + i * 14)
        studio(3, (256, 256), elev=26, az=0, clear=True)
    # Creatures are recognised by their faces: head and shoulders fill the picture.
    frame(1.04, {'hound': (.5, .15), 'brute': (.42, 9), 'king': (.5, 9), 'ghost': (.42, 9), 'golem': (.62, 9), 'morena': (.5, 9), 'singer': (.45, 9), 'diver': (.5, 9)}.get(name, (.52, 9)) if name in ENEMIES else None)
    for o in bpy.data.objects:
        if o.type == 'LIGHT': o.data.energy *= 1.35
    f = os.path.join(OUT, 'i_' + name + '.png')
    shot(f, 32)
    print('ASSET icon', name)
