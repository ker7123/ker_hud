"""Puts the screens of all modes on one sheet (modes.png). Run after shot.js comfort, sport, eco."""
import os
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__))
def panel(n, y=192): return Image.open(f'{D}/{n}.png').convert('RGB').crop((100, y, 2348, y + 1120)).resize((1500, 747), Image.LANCZOS)
W = Image.new('RGB', (1540, 3088), (32, 36, 43))
for i, a in enumerate([('comfort',), ('sport',), ('sport', 1434), ('eco',)]): W.paste(panel(*a), (20, 20 + i * 767))
W.save(f'{D}/modes.png')
