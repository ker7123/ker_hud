# SPDX-License-Identifier: GPL-3.0-or-later
# 140x140 tile icon: a road with a car's lane running to its vanishing point, white on blue. Needs Pillow.
#   python tools/make_icon.py <out.png>
import sys
from PIL import Image, ImageDraw
S = 4; N = 140 * S; img = Image.new("RGBA", (N, N), (0, 0, 0, 0)); d = ImageDraw.Draw(img); P = lambda *v: [(x * S, y * S) for x, y in v]
d.rounded_rectangle([8 * S, 8 * S, N - 8 * S, N - 8 * S], radius=28 * S, fill=(31, 110, 200, 255)); white = (240, 242, 245, 255)
for side in (-1, 1): d.polygon(P((70 + side * 7, 40), (70 + side * 9, 40), (70 + side * 46, 108), (70 + side * 36, 108)), fill=white)
for a, b, w0, w1 in ((48, 58, 1.3, 2), (66, 80, 2.4, 3.4), (90, 108, 4, 5.4)): d.polygon(P((70 - w0, a), (70 + w0, a), (70 + w1, b), (70 - w1, b)), fill=white)
d.rounded_rectangle([44 * S, 24 * S, 96 * S, 31 * S], radius=3 * S, fill=white)
img.resize((140, 140), Image.LANCZOS).save(sys.argv[1] if len(sys.argv) > 1 else "ker_hud_toggle_icon.png")
