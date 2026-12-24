"""Close inspection of finished models: three sides in one picture. Writes art/out/c_<name>.png
Usage: blender -b --factory-startup -P art/look.py -- <model, tower id or enemy ...>"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from icons_util import load, frame
KITS = json.load(open(os.path.join(ROOT, 'src', 'gfx', 'kits.json')))
for name in sys.argv[sys.argv.index('--') + 1:]:
    reset()
    k = KITS.get(name, {'body': name})
    load(k['body'])
    w = max(max(o.dimensions.x, o.dimensions.y) for o in bpy.data.objects if o.type == 'MESH')
    reset()
    for i, yaw in enumerate((28, 118, 208)):
        x = (i - 1) * w * 1.12
        load(k['body'], (x, 0, 0), yaw)
        for p in ('float', 'head'):
            if p in k: load(k[p][0], (x, 0, k[p][1]), yaw)
        if 'archers' in k:
            z, r = k['archers']
            for j in range(3):
                a = j * math.tau / 3 + 2.2
                load('archer', (x + math.cos(a) * r, math.sin(a) * r, z), yaw)
    studio(3, (1500, 640), elev=20, az=0, clear=False)
    frame(1.03)
    shot(os.path.join(OUT, 'c_' + name + '.png'), 24)
    print('ASSET look', name)
