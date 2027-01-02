"""Puts the frame test's own screen code, its pictures and the stand-in renderer into one page for the PC.
   python tools/hud-build/build_preview.py OUT_DIR      (after bake_cars.py and bake_look.js; pillow)  ->  preview/ker-hud-preview.html"""
import base64, io, json, os, sys
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..'); OUT = sys.argv[1]
read = lambda *p: open(os.path.join(*p), encoding='utf-8').read()
look = json.loads(read(OUT, 'look.json'))
def url(im): b = io.BytesIO(); im.save(b, 'PNG', optimize=True); return 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()
pics = {'cars': url(Image.open(os.path.join(OUT, 'cars.png'))), 'look': url(Image.frombytes('RGBA', (look['w'], look['h']), open(os.path.join(OUT, 'look.rgba'), 'rb').read())), 'demo': url(Image.frombytes('RGBA', (look['demo']['w'], look['demo']['h']), open(os.path.join(OUT, 'demo.rgba'), 'rb').read())), 'grid': url(Image.open(os.path.join(OUT, 'grid-src.png')))}
page = read(HERE, 'preview.html').replace('/*EMU*/', read(HERE, 'emu.js')).replace('/*VIEW*/', read(ROOT, 'native', 'ker-hud', 'view.js')).replace('/*DATA*/', 'const A = ' + json.dumps({'cars': json.loads(read(OUT, 'cars.json')), 'look': look}) + ', PICS = ' + json.dumps(pics) + ';')
os.makedirs(os.path.join(ROOT, 'preview'), exist_ok=True); p = os.path.join(ROOT, 'preview', 'ker-hud-preview.html'); open(p, 'w', encoding='utf-8', newline='\n').write(page); print('preview/ker-hud-preview.html', len(page) // 1024, 'KB')
