"""Paints our car's red body grey in design/parts/own.png (the user's choice, 2027-01-02: red stood out too much); lamps, glass and badge stay.
   python design/parts/own_grey.py RED.png OUT.png      (numpy, pillow; RED.png: own.png as it was before, git show bf6b35c:design/parts/own.png)"""
import sys
import numpy as np
from PIL import Image, ImageDraw
im = Image.open(sys.argv[1]).convert('RGBA'); W, H = im.size; a = np.asarray(im).astype(float); rgb = a[..., :3]
K = 4; m = Image.new('L', (W * K, H * K)); d = ImageDraw.Draw(m); s = W * K / 700      # the lamps, traced at 700 px width
for P in ([(64, 404), (78, 400), (102, 440), (140, 449), (246, 458), (250, 467), (236, 477), (92, 475), (66, 457)], [(76, 565), (172, 567), (172, 575), (80, 574)]):
    d.polygon([(x * s, y * s) for x, y in P], fill=255); d.polygon([((700 - x) * s, y * s) for x, y in P], fill=255)
lamp = np.asarray(m.resize((W, H), Image.LANCZOS)).astype(float) / 255
R, lo = rgb[..., 0], rgb[..., 1:].max(-1); red = np.clip(((R - lo) / np.maximum(R, 1) - .12) / .3, 0, 1) * (1 - lamp)
v = np.clip(.50 * R + .75 * rgb[..., 1:].min(-1), 0, 255)[..., None] * np.array([.97, 1.0, 1.05]); out = rgb + (v - rgb) * red[..., None]
# the red's rims, teal and pink, go too; not the badge
badge = Image.new('L', (W * K, H * K)); ImageDraw.Draw(badge).ellipse([331 * s, 431 * s, 369 * s, 469 * s], fill=255); keep = np.maximum(lamp, np.asarray(badge.resize((W, H), Image.LANCZOS)) / 255.)[..., None]
flat = out @ np.array([.3, .59, .11]); flat = flat[..., None] * np.array([.98, 1.0, 1.03]); out = out * keep + (out * .15 + flat * .85) * (1 - keep)
Image.fromarray(np.dstack([np.clip(out, 0, 255), a[..., 3]]).round().astype('uint8'), 'RGBA').save(sys.argv[2], optimize=True)
