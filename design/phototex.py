"""The user's picture of the X4 from behind and above: the own car as it is; its look laid on the solid for the other cars."""
import numpy as np, json, sys, os
from PIL import Image, ImageFilter
from scipy.ndimage import map_coordinates as mc, gaussian_filter as gf, binary_erosion
import carmodel as m
SRC = 'ref/6-x4-own-car.webp'
im = Image.open(SRC).convert('RGBA'); A = np.asarray(im).astype(np.float32) / 255; al = A[..., 3]; fg = al > .8
D, F = 12.3, 503 * 12.3; H, HY = 5.93, -1681.        # the picture's own camera, from the car's known sizes (rear width, mirrors, roof)
# the lamps' and the reflectors' outlines, read off the picture (px from the middle, px down)
LAMP = [(x - 627, y) for x, y in [(778, 801), (792, 787), (806, 780), (822, 776), (880, 771), (965, 761), (1000, 752), (1015, 745), (1024, 732), (1030, 715), (1038, 700), (1046, 692), (1054, 697), (1065, 712), (1072, 730), (1075, 748), (1075, 770), (1072, 785), (1062, 797), (1045, 806), (1015, 814), (970, 819), (900, 820), (793, 820), (786, 814)]]
REFL = [(x - 627, y) for x, y in [(903, 954), (910, 950), (960, 948), (1005, 945), (1025, 945), (1040, 954), (1037, 960), (1005, 963), (960, 966), (917, 969), (910, 964)]]
def proj(x, y, z): k = F / (D + x); return 627 - y * k, HY + (H - z) * k
def fit():
    """Rows and widths of the solid seen by that camera, matched to the picture's outline."""
    fn = 'fit.npz'
    if os.path.exists(fn): q = np.load(fn); return q['dep'], q['vm'], q['vi'], q['ws']
    c = m.car('x4'); dep = m.render(c, dict(cx=0, hy=0, f=F, h=H, D=D, X=0, Z=0, k=.5, ox=-627, oy=-HY), 1254, 1254, ss=1, depth=True); sil = np.isfinite(dep); rm = np.where(sil.any(1))[0] * 2.; ri = np.where(fg.any(1))[0]
    body = lambda M, y: (lambda c_: (np.ptp(c_) / 2 if c_.size else 0))(np.where(M[int(y)])[0])
    vm = np.array([rm[0], proj(1.62, 0, 1.50)[1], proj(.72, 0, 1.455)[1], proj(.22, 0, 1.23)[1], proj(.045, 0, 1.18)[1], proj(.045, 0, 1.03)[1], proj(.0, 0, .73)[1], proj(.02, 0, .48)[1], rm[-1]]); vi = np.array([ri[0], 345, 455, 650, 692, 795, 935, 1040, ri[-1]], float)
    ys = np.arange(0, 1254, 4); ws = []
    for y in ys:      # how much wider the picture is than the solid at that row (not at the mirrors)
        yi = np.interp(y, vm, vi); a, b = body(sil, min(y / 2, 626)) * 2, body(fg, yi); ws.append(b / a if a > 60 and b > 60 else np.nan)
    ws = np.array(ws); mir = (np.interp(ys, vm, vi) < 310) & (np.interp(ys, vm, vi) > 215); ws[mir] = np.nan; ok = np.isfinite(ws); ws = gf(np.interp(ys, ys[ok], ws[ok]), 3); print('model rows', vm.round(), 'picture', vi, 'width ratio', ws[ok].min().round(2), ws[ok].max().round(2)); np.savez(fn, dep=dep, vm=vm, vi=vi, ws=ws); return dep, vm, vi, ws
def recolour(rgb, tint):
    """The red paint in another colour; its light and shade stay, lamps, glass and black trim too."""
    from PIL import ImageDraw
    a = rgb.copy(); mx, mn = a.max(-1), a.min(-1); M = Image.new('L', (1254, 1254)); d = ImageDraw.Draw(M)      # the lamps' own outlines
    for p in (LAMP, REFL):
        for sg in (1, -1): d.polygon([(627 + sg * u, v) for u, v in p], fill=255)
    lamp = np.asarray(M) / 255.; k = gf(np.clip((a[..., 0] - np.maximum(a[..., 1], a[..., 2]) - .02) / .05, 0, 1), .8) * (1 - gf(lamp, .6)); k = k[..., None]
    v = np.clip((mx ** .85) * 1.12, 0, 1)[..., None] * np.array(tint); hi = np.clip(mn * 1.1, 0, 1)[..., None]; return a * (1 - k) + np.clip(v + hi * .5, 0, 1) * k
def plain(rgb):      # no badge on the others
    a = rgb.copy(); Y, X = np.mgrid[0:1254, 0:1254]; d = np.hypot(X - 627, Y - 775); k = np.clip((34 - d) / 5, 0, 1)[..., None]; row = (a[:, 575:585].mean(1) + a[:, 670:680].mean(1)) / 2; return a * (1 - k) + row[:, None] * k
def lift(rgb): return np.clip(.045 + .955 * np.clip(rgb, 0, 1) ** .80 * 1.06, 0, 1)      # black is see-through on the HUD: the darks a little up
def flat(tint=(.80, .095, .15), badge=True, soft=False, mask=False):
    """The picture as a plain drawing: each part one colour with soft light and shade, no reflections; edges and panel lines stay sharp."""
    from PIL import ImageDraw
    from scipy.ndimage import median_filter, grey_closing, grey_opening
    a = A[..., :3].copy(); a[~(A[..., 3] > .5)] = 0; mx, mn = a.max(-1), a.min(-1); R, G, B = a[..., 0], a[..., 1], a[..., 2]; Y, X = np.mgrid[0:1254, 0:1254]; u = np.abs(X - 627.)
    def area(*ps):      # mirrored outlines, smooth edges
        M = Image.new('L', (2508, 2508)); d = ImageDraw.Draw(M)
        for q in ps:
            for sg in (1, -1): d.polygon([((627 + sg * a_) * 2, b_ * 2) for a_, b_ in q], fill=255)
        return np.asarray(M.resize((1254, 1254), Image.LANCZOS)) / 255.
    lampA = area(LAMP); refl = area(REFL)
    dk_ = (mx < .36) & (R - np.maximum(G, B) < .07); black = median_filter(dk_.astype(np.float32), 11); black = np.clip((gf(black, 1.0) - .35) / .3, 0, 1); win = area([(276, 192), (299, 232), (335, 350), (377, 516), (375, 540), (360, 532), (324, 474), (292, 300)]); black = np.where((Y > 455) & (Y < 1000) & (u < 440), 0, black); black = np.where((Y > 420) & (Y < 760) & (u > 385), 0, black); black = np.where(area([(200, 120), (300, 120), (330, 420), (240, 420)]) > .5, 0, black); solid = area([(246, 136), (262, 138), (287, 416), (270, 418)], [(0, 1047), (212, 1035), (247, 1020), (384, 1016), (426, 1064), (402, 1100), (352, 1121), (0, 1121)], [(0, 451), (306, 463), (300, 480), (0, 480)], [(330, 233), (364, 236), (396, 262), (408, 291), (333, 292)]); black = np.maximum(np.maximum(black, win), solid); body = 1 - black
    if mask: return body * (1 - lampA), lampA
    # the paint in planes, light from above: [outline], tone, softness
    tone = np.full((1254, 1254), .80, np.float32); side_ = area([(262, 120), (292, 300), (330, 470), (372, 560), (440, 700), (470, 900), (470, 1131), (700, 1131), (700, 120)])
    def plane(q, t, soft):
        nonlocal tone
        k_ = gf(area(q), soft) if soft else area(q); tone = tone * (1 - k_) + t * k_
    plane([(0, 100), (300, 100), (320, 400), (0, 396)], .92, 3); plane([(0, 396), (290, 402), (318, 470), (0, 452)], 1.0, 1)                       # roof, its spoiler
    plane([(286, 415), (330, 500), (300, 640), (345, 700), (452, 700), (400, 560), (372, 500), (330, 400), (296, 300)], .88, 5)                      # the shoulders beside the glass
    plane([(0, 652), (300, 648), (345, 692), (0, 688)], .98, 1); plane([(0, 702), (345, 702), (330, 860), (0, 864)], .76, 1.5)                       # shelf, tailgate
    plane([(0, 864), (328, 860), (310, 884), (276, 905), (0, 914)], .62, 1.2); plane([(345, 700), (452, 700), (482, 820), (482, 920), (322, 868)], .72, 4)
    plane([(0, 914), (276, 908), (330, 868), (482, 880), (474, 950), (270, 944), (170, 930), (0, 932)], .80, 2.5)                                    # the bumper's shelf
    plane([(0, 934), (170, 932), (192, 946), (252, 1020), (236, 1034), (0, 1046)], .55, 1.2); plane([(194, 944), (270, 944), (474, 950), (450, 1050), (424, 1064), (396, 1016), (256, 1018)], .68, 2)
    plane([(256, 1018), (300, 984), (418, 988), (446, 1050), (424, 1064), (398, 1016)], .78, 1.5)
    k_ = gf(side_ * (Y > 180), 7); tone = tone * (1 - .26 * k_)
    def stroke(q, w, c):
        nonlocal tone
        M = Image.new('L', (2508, 2508)); d = ImageDraw.Draw(M)
        for sg in (1, -1): d.line([((627 + sg * a_) * 2, b_ * 2) for a_, b_ in q], fill=255, width=int(w * 2), joint='curve')
        m_ = np.asarray(M.resize((1254, 1254), Image.LANCZOS)) / 255.; tone = tone * (1 - m_ * (1 - c))
    stroke([(0, 396), (150, 397), (270, 402), (312, 446)], 3, .55); stroke([(314, 640), (347, 696), (337, 770), (324, 850), (309, 880), (277, 903), (200, 911), (0, 914)], 4, .38); stroke([(0, 864), (326, 860)], 2.5, .75)
    stroke([(170, 932), (192, 945), (254, 1020)], 3, .55); stroke([(447, 762), (478, 758)], 3, .6); out = tone[..., None] * np.array(tint) * 1.08
    ant = area([(0, 338), (6, 342), (22, 380), (18, 388), (0, 388)]); out = out * (1 - ant[..., None]) + (np.where(X < 627, .98, .62)[..., None] * np.array(tint)) * ant[..., None]
    if soft:      # the picture's own form: highlights filled from the paint round them, streaks evened, panel lines kept
        glare = np.clip((mn - .10) / .10, 0, 1); glare = np.clip(gf(np.maximum(glare, np.clip((R - .74) / .10, 0, 1)), 2.5) * 2.2, 0, 1); keep = body * (1 - glare) * (R > .10) + 1e-4; fill = gf(R * keep, 16) / gf(keep, 16); V = R * (1 - glare) + fill * glare; V = np.where(body > .5, V, fill)
        base_ = median_filter(V.astype(np.float32), 17); base_ = gf(base_, 3.5); t_ = np.clip((base_ - .28) / .48, 0, 1); t_ = t_ * t_ * (3 - 2 * t_); up_ = np.interp(Y, [120, 400, 640, 690, 710, 860, 1000, 1131], [.16, .16, .14, .12, 0, -.02, -.06, -.10])
        ln = np.clip((median_filter(R.astype(np.float32), 13) - R - .04) / .12, 0, 1) * (1 - np.clip(gf(glare, 5) * 3, 0, 1)); tone = np.clip(.50 + .42 * t_ + up_, .3, 1.02) * (1 - .45 * gf(ln, .7)); out = tone[..., None] * np.array(tint) * 1.05
    # dark parts, each its own grey
    dk = lambda c0, c1, y0, y1: (np.array(c0) + (np.array(c1) - np.array(c0)) * np.clip((Y - y0) / (y1 - y0), 0, 1)[..., None])
    dark = np.where((Y > 1000)[..., None], dk((.23, .245, .27), (.15, .16, .18), 1010, 1130), dk((.17, .19, .22), (.12, .13, .15), 120, 800))
    tyre = ((Y > 760) & (u > np.interp(Y, [760, 1000, 1060, 1131], [474, 440, 420, 340]))); dark[tyre] = (.115, .12, .13)
    out = out * body[..., None] + dark * (1 - body[..., None])
    put = lambda m_, c: out * (1 - m_[..., None]) + c * m_[..., None]
    glass = area([(0, 453), (303, 463), (314, 490), (324, 600), (318, 632), (296, 646), (0, 654)]); out = put(glass, dk((.10, .125, .16), (.20, .235, .28), 456, 654)); roof = area([(0, 126), (170, 130), (196, 150), (226, 330), (214, 345), (0, 346)]); out = put(roof, dk((.21, .24, .285), (.13, .155, .19), 126, 346)); out = put(roof * (np.abs(Y - 216 + (u / 200) ** 2 * -6) < 1.6), np.array((.05, .06, .07)))
    out = put(area([(0, 1064), (72, 1064), (98, 1092), (205, 1092), (222, 1112), (0, 1117)]), np.array((.13, .14, .155))); out = put(area([(0, 1064), (72, 1064), (98, 1092), (205, 1092), (204, 1096), (96, 1096), (70, 1069), (0, 1069)]), np.array((.34, .355, .38)))
    out = put(win, dk((.10, .12, .15), (.17, .195, .23), 200, 540))
    # lamps: a dark housing, a clean light bar
    out = put(lampA, np.array((.30, .025, .045))); led = np.clip((R - .74) / .10, 0, 1) * np.clip((R - B - .45) / .1, 0, 1) * lampA; led = np.clip((gf(led, 1.6) - .30) / .2, 0, 1); out = put(led, np.array((1., .20, .16))); out = put(refl, np.array((.55, .04, .06)))
    out = put(area([(0, 948), (140, 948), (144, 953), (144, 1012), (140, 1017), (0, 1017)]), np.array((.24, .25, .27))); out = put(area([(0, 684), (330, 688), (348, 696), (330, 702), (0, 690)]), np.array((.10, .105, .12)))
    for q, c in (([(252, 1068), (262, 1061), (338, 1061), (352, 1100), (352, 1112), (340, 1118), (262, 1118), (254, 1110)], (.50, .52, .55)), ([(258, 1071), (264, 1066), (334, 1066), (346, 1101), (346, 1109), (338, 1113), (265, 1113), (260, 1107)], (.03, .03, .035))): out = put(area(q), np.array(c))
    if badge:
        d = np.hypot(X - 627, Y - 775); an = ((X - 627) * (Y - 775) > 0); q = lambda r_: np.clip(r_ - d + .5, 0, 1); out = put(q(23), np.array((.78, .80, .83))); out = put(q(20.5), np.array((.06, .065, .08))); out = put(q(14), np.where(an[..., None], np.array((.16, .45, .85)), np.array((.95, .96, .98))))
    else: k = np.clip((30 - np.hypot(X - 627, Y - 775)) / 4, 0, 1); out = put(k, (tone[:, 575:585].mean(1)[:, None, None] * np.array(tint) * 1.08))
    return np.clip(out, 0, 1)
def outline(*ps):
    from PIL import ImageDraw
    M = Image.new('L', (2508, 2508)); d = ImageDraw.Draw(M)
    for q in ps:
        for sg in (1, -1): d.polygon([((627 + sg * a_) * 2, b_ * 2) for a_, b_ in q], fill=255)
    return np.asarray(M.resize((1254, 1254), Image.LANCZOS)) / 255.
def matte(tint, knee=.42, floor=.34, gain=1.0):
    """The picture with its light pressed flat: every shape and line stays, the bright reflections end at one tone."""
    a = A[..., :3].copy(); a[~(A[..., 3] > .5)] = 0; body, lamp = flat(mask=True); trim = outline([(0, 452), (308, 462), (316, 490), (325, 600), (320, 632), (298, 647), (0, 655)], [(0, 120), (170, 128), (196, 148), (227, 330), (216, 346), (0, 347)], [(0, 948), (140, 948), (144, 953), (144, 1012), (140, 1017), (0, 1017)], [(0, 684), (330, 689), (350, 697), (330, 703), (0, 691)]); red_ = np.clip((a[..., 0] - a[..., 1:].max(-1) - .05) / .06, 0, 1) * (np.mgrid[0:1254, 0:1254][0] < 1000); win_ = outline([(276, 192), (299, 232), (335, 350), (377, 516), (375, 540), (360, 532), (324, 474), (292, 300)]); body = np.maximum(body, red_ * (1 - win_)) * (1 - gf(trim, .7)); body = body[..., None]; lamp = gf(np.maximum(lamp, outline(REFL)), .6)[..., None]
    V = gf(a[..., 0], .9); c = V / (1 + (V / knee) ** 4) ** .25 / knee; t = floor + (1 - floor) * np.clip(c, 0, 1) ** 1.15; Y = np.mgrid[0:1254, 0:1254][0]; up = np.interp(Y, [120, 640, 690, 720, 900, 1131], [1.10, 1.10, 1.08, .92, .86, .80])      # panels facing up a little brighter
    paint = np.clip(t * up * gain, 0, 1.12)[..., None] * np.array(tint); g = gf(a.mean(-1), .8); g = g / (1 + (g / .30) ** 4) ** .25; dark = (.10 + .62 * g)[..., None] * np.array((.92, 1., 1.12)); out = paint * body + dark * (1 - body); L = lift(a); out = out * (1 - lamp) + L * lamp
    X = np.mgrid[0:1254, 0:1254][1]; k = np.clip(25 - np.hypot(X - 627, Y - 775), 0, 1)[..., None]; return np.clip(out * (1 - k) + L * k, 0, 1)
WHITE = (.86, .885, .92); _s = {}
def satin(own_=True):
    """The chosen look (the user: satin, the others white): the picture's gloss at about half, over its matte version."""
    if own_ not in _s: g = A[..., :3] if own_ else recolour(plain(A[..., :3]), (.95, .97, 1.)); _s[own_] = np.clip(lift(g) * .42 + (matte((.80, .10, .19), floor=.28) if own_ else plain(matte(WHITE, floor=.26))) * .58, 0, 1)
    return _s[own_]
def choices():
    al_ = np.clip(gf(binary_erosion(fg, iterations=2).astype(np.float32), 1.1), 0, 1); red = matte((.80, .10, .19), floor=.28); half = lift(A[..., :3] * .5) * 0 + (lift(A[..., :3]) * .42 + red * .58)
    for n, q in (('o1', half), ('o2', red), ('o3', matte((.80, .83, .88), floor=.22))): Image.fromarray((np.dstack([np.clip(q, 0, 1), al_]) * 255).astype(np.uint8), 'RGBA').save(f'{n}.png')
def tex(tint, img=None):
    dep, vm, vi, ws = fit(); ws = np.clip(ws, .88, 1.12); rgb = img if img is not None else flat(tint, False); lampM = gf(outline(LAMP), 1.5).astype(np.float32); good = binary_erosion(fg, iterations=3).astype(np.float32); hole = np.where(np.isfinite(dep), dep, 99).astype(np.float32)
    def f(x, y, z, nx, ny, nz):
        u, v = proj(x, y, z); vx, vy, vz = -D - x, -y, H - z; n = np.sqrt(vx * vx + vy * vy + vz * vz); face = (nx * vx + ny * vy + nz * vz) / n; seen = np.clip((mc(hole, [v / 2, u / 2], order=1, mode='nearest') - x + .12) / .05, 0, 1)
        v2 = np.interp(v, vm, vi); u2 = 627 + (u - 627) * np.interp(v, np.arange(0, 1254, 4), ws); q = np.stack([mc(rgb[..., i], [v2, u2], order=1, mode='nearest') for i in range(3)], 1); w = np.clip((face - .16) / .22, 0, 1) * (1 - np.clip((np.abs(ny) - .42) / .30, 0, 1) * np.clip((x - .22) / .16, 0, 1)); w = w * w * (3 - 2 * w) * (1 - np.clip((x - 1.86) / .10, 0, 1)) * (1 - np.clip((x - .16) / .10, 0, 1) * np.clip((.62 - z) / .06, 0, 1)); w = np.maximum(w, np.clip(mc(lampM, [v2, u2], order=1) * 3, 0, 1) * (face > .0)); return q, w * seen * np.clip(mc(good, [v2, u2], order=1), 0, 1) * (np.abs(y) < .965)
    return f
def own(k=2, blink=None, Z=.6, X=0.):
    """The picture itself, sized and placed by the road's camera."""
    C = m.CAM; a = np.dstack([satin(), np.clip(gf(binary_erosion(fg, iterations=2).astype(np.float32), 1.1), 0, 1)]); Yq, Xq = np.mgrid[0:1254, 0:1254]
    if blink:
        side = (Xq > 640) if blink == 'r' else (Xq < 614); led = gf(((a[..., 0] > .78) & (a[..., 0] - a[..., 2] > .42) & (outline(LAMP) > .5) & (Yq > 698) & (Yq < 815) & (np.abs(Xq - 627) > 165) & side).astype(np.float32), 2.0)[..., None]; a[..., :3] = a[..., :3] * (1 - np.clip(led * 1.4, 0, 1)) + np.array([1, .66, .10]) * np.clip(led * 1.4, 0, 1)
        g = np.clip(gf(led[..., 0], 12) * 1.1, 0, .5)[..., None]; a[..., :3] = np.clip(a[..., :3] + g * np.array([.9, .45, .02]), 0, 1)
    s = C['f'] / (C['D'] + Z) * k / 503.; w = int(round(1254 * s)); pm = a.copy(); pm[..., :3] *= pm[..., 3:]; ch = [Image.fromarray(pm[..., i]).resize((w, w), Image.LANCZOS) for i in range(4)]; q = np.stack([np.asarray(c) for c in ch], -1); q[..., :3] /= np.maximum(q[..., 3:], 1e-4)
    out = Image.fromarray((np.clip(q, 0, 1) * 255).astype(np.uint8), 'RGBA'); gx, gy = m.proj(X, 0, Z + .75); return out, (int(round(gx * k - w / 2)), int(round(gy * k - 1131 * s)))
TINT = {'silver': (.74, .78, .85), 'blue': (.42, .54, .78), 'white': (.95, .97, 1.), 'dark': (.46, .50, .57)}
m.MATTE = True
def scene(name, cars, blink=None, k=2):
    full = Image.new('RGBA', (562 * k, 280 * k)); box = []
    for v in sorted(cars, key=lambda v: -v['Z']):
        v = dict(v); lead = v.pop('lead', 0); t = tex(None, satin(False)) if v['kind'] == 'x4' else None; q, (x, y), b = m.place(k=k, ss=4, tex=t, **dict(v, paint='white', kind='x4s' if v['kind'] == 'x4' else v['kind'])); L, T = max(0, -x * k), max(0, -y * k)
        full.alpha_composite(q.crop((L, T, min(q.width, full.width - x * k), min(q.height, full.height - y * k))), (max(0, x * k), max(0, y * k))); box.append(dict(v, box=b, lead=lead))
    q, (x, y) = own(k, blink); full.alpha_composite(q.crop((0, 0, q.width, min(q.height, full.height - y))), (x, y)); a = full.getchannel('A'); full = full.filter(ImageFilter.UnsharpMask(.9, 60, 0)); full.putalpha(a); full.save(f'cars-{name}.png'); json.dump(box, open(f'cars-{name}.json', 'w'))
def rest(k=2):      # the other cars alone, in the matte look
    global flat; flat0 = flat; full = Image.new('RGBA', (562 * k, 280 * k)); box = []
    for v in (dict(kind='x4', paint='white', X=0, Z=20, lead=1), dict(kind='x4', paint='white', X=-3.3, Z=9)):
        q, (x, y), b = m.place(k=k, ss=3, tex=tex(TINT[v['paint']], matte(TINT[v['paint']], floor=.28)), kind='x4', paint=v['paint'], X=v['X'], Z=v['Z']); full.alpha_composite(q, (x * k, y * k)); box.append(dict(v, box=b))
    full.save('cars-r.png'); json.dump(box, open('cars-r.json', 'w'))
def close(name, tint, X, Z):
    C = m.CAM; f = 205 * D; cam = dict(cx=0, hy=0, f=f, h=5.9, D=D + Z, X=X, Z=0, k=1); k = f / (D + Z); cam['ox'] = X * k - 330; cam['oy'] = (5.9 - .80) * k - 330; cam['f'] = f * (D + Z) / D; k = cam['f'] / (D + Z); cam['ox'] = X * k - 330; cam['oy'] = (5.9 - .80) * k - 330
    m.render(m.car('x4s'), cam, 660, 500, 'white', ss=3, tex=tex(None, satin(False))).save(f'close-{name}.png')
JOBS = {'fit': fit, 'r': lambda: rest(), 'o': choices,
 'a': lambda: scene('a', [dict(kind='x4', paint='white', X=0, Z=20, lead=1), dict(kind='x4', paint='white', X=-3.3, Z=9), dict(kind='truck', paint='white', X=-3.3, Z=34), dict(kind='x4', paint='white', X=3.3, Z=38)]),
 'b': lambda: scene('b', [dict(kind='x4', paint='white', X=0, Z=26, lead=1), dict(kind='x4', paint='white', X=3.3, Z=2.6), dict(kind='x4', paint='white', X=-3.3, Z=13)], blink='r'),
 'e': lambda: Image.alpha_composite(Image.new('RGBA', (660, 500)), (lambda q: (lambda c: (c.alpha_composite(q, (105, 20)), c)[1])(Image.new('RGBA', (660, 500))))(Image.fromarray((np.dstack([satin(), np.clip(gf(binary_erosion(fg, iterations=2).astype(np.float32), 1.1), 0, 1)]) * 255).astype(np.uint8), 'RGBA').resize((450, 450), Image.LANCZOS))).save('close-1.png'),
 '2': lambda: close('2', 'silver', 0, 8), '3': lambda: close('3', 'silver', 3.3, 2.6), '4': lambda: close('4', 'blue', -3.3, 9)}
if __name__ == '__main__': [JOBS[j]() for j in sys.argv[1].split(',')]
