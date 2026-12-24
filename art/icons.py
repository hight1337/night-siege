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
