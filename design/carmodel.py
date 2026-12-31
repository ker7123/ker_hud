"""Cars for the HUD road, drawn from a solid shape with the road's own camera (same vanishing point).
The X4's shape comes from the outlines of a three-view drawing (side, rear, top); lamps, glass, bumper and exhausts are
placed after a photo of an M40i from behind. Metres: x forward from the rear bumper, y left, z up."""
import numpy as np
from scipy.ndimage import distance_transform_edt as edt, map_coordinates as mc, gaussian_filter as gf
from PIL import Image
P = 0.01   # 2D distance maps: 1 cm
def sdf2(mask): return ((edt(~mask) - edt(mask)) * P).astype(np.float32)
class Map:
    """The signed distance to a polygon (exact, so its corners stay sharp), looked up over [a0, a1] x [b0, b1]."""
    def __init__(s, pts, a, b, soft=0):
        s.a0, s.b0 = a[0], b[0]; A, B = np.meshgrid(np.arange(a[0], a[1], P), np.arange(b[0], b[1], P), indexing='ij'); p = np.array(pts, float); d = np.full(A.shape, 1e9); ins = np.zeros(A.shape, bool)
        for (x0, y0), (x1, y1) in zip(p, np.roll(p, -1, 0)):
            ex, ey = x1 - x0, y1 - y0; t = np.clip(((A - x0) * ex + (B - y0) * ey) / (ex * ex + ey * ey + 1e-12), 0, 1); d = np.minimum(d, np.hypot(A - x0 - t * ex, B - y0 - t * ey))
            ins ^= ((y0 > B) != (y1 > B)) & (A < ex * (B - y0) / (ey or 1e-9) + x0)
        s.m = np.where(ins, -d, d).astype(np.float32)
    def __call__(s, a, b): return mc(s.m, [(a - s.a0) / P, (b - s.b0) / P], order=1, mode='nearest')
def inpoly(pts): return pts
def rnd(p, n=2):      # rounded corners
    p = np.array(p, float)
    for _ in range(n): q = np.roll(p, -1, 0); p = np.stack([p * .8 + q * .2, p * .2 + q * .8], 1).reshape(-1, 2)
    return p
def both(half): return [(y, z) for y, z in half] + [(-y, z) for y, z in half[::-1]]          # half widths, bottom to top -> the whole outline
def step(d, w=.006): return np.clip(.5 - d / (2 * w), 0, 1)                                      # 1 inside, 0 outside
def smax(a, b, k): h = np.clip(.5 + .5 * (a - b) / k, 0, 1); return b + (a - b) * h + k * h * (1 - h)
def smin(a, b, k): return -smax(-a, -b, k)
def rbox(x, y, z, c, h, r): q = [np.abs(v - m) - (e - r) for v, m, e in zip((x, y, z), c, h)]; o = np.sqrt(sum(np.maximum(v, 0) ** 2 for v in q)); return o + np.minimum(np.maximum.reduce(q), 0) - r

class Car:
    H = 1.75
    k1, k2, crown, bend = .035, .05, .10, .16
    def relief(s, x, ay, z): return 0.
    def d(s, x, y, z):
        ay = np.abs(y); q = (ay / .9) ** 2
        body = smax(s.side(x - s.bend * q * np.clip(1.2 - x, 0, 1), z + s.crown * q * np.clip((z - .9) * 3, 0, 1)), smax(s.rear(ay, z), s.top(x, ay), s.k2), s.k1)
        for ax in s.axles: body = np.maximum(body, -np.maximum(np.hypot(x - ax, z - s.wr) - s.wr - .045, .60 - ay))          # arches
        fl = np.minimum(np.hypot(x - s.axles[0], z - s.wr), np.hypot(x - s.axles[1], z - s.wr)); body = body + s.relief(x, ay, z) - .016 * step(fl - .50, .012) * np.clip((ay - .75) * 12, 0, 1)
        w = np.full(np.shape(x), 9., np.float32)
        for ax in s.axles: rr = np.hypot(x - ax, z - s.wr); w = np.minimum(w, smax(rr - s.wr, np.abs(ay - s.wy) - .125, .03))
        m = smin((np.sqrt(((x - s.mx) / .085) ** 2 + ((ay - s.my) / .125) ** 2 + ((z - s.mz) / .085) ** 2) - 1) * .08, rbox(x, ay, z, (s.mx, s.my - .13, s.mz - .06), (.04, .09, .02), .015), .03)
        return np.minimum(np.minimum(body, w), m), w, m

def table(pts): p = np.array(pts); return lambda v: np.interp(v, p[:, 0], p[:, 1])
class X4(Car):
    def relief(s, x, ay, z):     # grooves, recesses and steps of the rear (metres deep)
        k = np.clip((.62 - x) / .06, 0, 1); q = lambda m: m(ay, z)
        return k * (.012 * np.exp(-(q(s.gate) / .006) ** 2) * (z < 1.16) + .024 * step(q(s.rec), .010) + .012 * step(q(s.dark)) + .022 * step(q(s.mesh)) + .030 * step(q(s.slot)) + .045 * step(q(s.ex)) - .010 * step(np.abs(q(s.ex) - .008) - .010, .004) + .007 * np.exp(-(q(s.lamp) / .006) ** 2)
                    - .012 * np.clip(1 - np.abs(z - .905) / .028, 0, 1) * (ay < .80))
def label(txt):
    from PIL import ImageDraw, ImageFont
    f = ImageFont.truetype('fonts/se-Black.woff2', 80); w = int(f.getlength(txt)) + 8; im = Image.new('L', (w, 80)); ImageDraw.Draw(im).text((4, -14), txt, 255, f); a = np.asarray(im) / 255.; return a[np.where(a.any(1))[0][0]:np.where(a.any(1))[0][-1] + 1]
def x4(png):
    a = np.asarray(Image.open(png).convert('RGBA'))[..., 3] > 128
    def crop(x0, y0, x1, y1): m = a[y0:y1, x0:x1]; ys, xs = np.where(m); return m[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    sd, tp = crop(830, 400, 1549, 665), crop(5, 5, 345, 718); c = X4(); L = 4.752; H = 1.621; kz, ks = H / sd.shape[0], L / sd.shape[1]
    X = (sd.shape[1] - 1 - np.arange(sd.shape[1])) * ks; tz = gf((sd.shape[0] - np.argmax(sd, 0)) * kz, 7)
    roof = [(x, float(np.interp(x, X[::-1], tz[::-1]))) for x in np.arange(4.60, 1.55, -.03)]                      # nose to the top of the roof: smooth
    k = .001406; q = lambda u, v: ((922 - u) * k, (1248 - v) * k)
    tail = [q(*t) for t in [(-60, 122), (60, 136), (125, 149), (280, 178), (405, 208), (408, 218), (430, 229), (600, 299), (765, 371), (883, 391), (897, 418), (888, 470), (890, 530), (897, 575), (918, 612), (918, 680), (908, 720), (924, 740), (905, 800), (895, 825), (915, 852), (918, 940), (890, 990), (845, 1018), (710, 1024), (500, 1040)]]
    c.side = Map(roof + tail + [(4.45, .27), (4.68, .36), (4.74, .55), (4.70, .85)], (-.6, 5.4), (-.4, 2.2))
    c.rear = Map(both([(.78, .24), (.86, .30), (.915, .47), (.945, .70), (.955, .82), (.948, .92), (.925, 1.02), (.885, 1.085), (.825, 1.13), (.77, 1.22), (.735, 1.30), (.69, 1.40), (.645, 1.505), (.60, 1.560), (.53, 1.592), (.35, 1.612), (.12, 1.621)]), (-1.6, 1.6), (-.4, 2.2))
    wpx = np.minimum(gf(tp.sum(1) * (L / tp.shape[0]) / 2, 6), .957); xs = np.arange(tp.shape[0]) * L / tp.shape[0]
    c.top = Map([(x, float(np.interp(x, xs, wpx))) for x in np.arange(0.0, L, .06)] + [(x, -float(np.interp(x, xs, wpx))) for x in np.arange(0.0, L, .06)[::-1]], (-.6, 5.4), (-1.6, 1.6))
    cx = lambda u: (1656 - u) * L / 1636; c.axles = [cx(1320), cx(333)]; c.wr, c.wy = .362, .815; c.mx, c.my, c.mz = cx(660), 1.03, 1.17; c.L = L; c.kind = 'x4'
    sp = lambda pts: Map([(cx(u), (592 - v) * 2.914e-3) for u, v in pts], (-.6, 5.4), (-.4, 2.2)); rp = lambda pts: Map([(u * 1.537e-3, (1030 - v) * 1.55e-3) for u, v in pts], (-.3, 1.3), (-.4, 2.2))
    c.win = sp(rnd([(590, 208), (640, 165), (700, 125), (800, 82), (880, 68), (990, 64), (1100, 72), (1200, 85), (1300, 105), (1370, 130), (1395, 155), (1380, 175), (1330, 190), (1200, 197), (950, 208), (700, 222)], 1))
    c.pil = sp([(918, 230), (965, 60), (1018, 60), (998, 230)]); c.slamp = sp([(1500, 215), (1570, 215), (1600, 226), (1660, 230), (1660, 270), (1545, 268), (1515, 245)])
    c.lamp = rp([(222, 385), (246, 360), (330, 334), (450, 326), (532, 326), (546, 314), (572, 320), (640, 405), (560, 412), (252, 405)])
    c.red = rp([(262, 384), (285, 364), (528, 361), (538, 322), (580, 322), (640, 404), (300, 397)]); c.led = rp([(282, 380), (290, 367), (534, 364), (543, 326), (566, 324), (640, 384)])
    c.glass = Map(rnd([(-.4, 1.232), (.57, 1.232), (.645, 1.26), (.655, 1.33), (.605, 1.44), (-.4, 1.446)]), (-.3, 1.3), (-.4, 2.2))
    c.gate = rp([(-60, 255), (440, 255), (452, 300), (452, 470), (436, 508), (380, 526), (250, 545), (-60, 552)])
    c.dark = rp([(-60, 700), (268, 700), (343, 662), (560, 662), (577, 763), (556, 862), (-60, 862)]); c.gray = rp([(292, 702), (346, 672), (552, 672), (568, 763), (548, 832), (498, 738), (462, 712)])
    c.mesh = rp([(-60, 732), (445, 732), (455, 752), (258, 757), (205, 792), (-60, 792)]); c.slot = rp([(300, 688), (343, 641), (562, 631), (562, 662), (343, 664)]); c.refl = rp([(428, 660), (430, 645), (550, 640), (550, 660)])
    c.ex = rp(rnd([(338, 768), (358, 742), (456, 742), (476, 770), (476, 815), (346, 815)])); c.rec = rp([(-60, 588), (205, 588), (246, 640), (228, 696), (-60, 696)]); c.plate = rp([(-60, 620), (132, 620), (132, 688), (-60, 688)])
    c.labels = [(label('M40i'), -.425, .845, .036), (label('X4'), .60, .845, .036)]; return c
class Sedan(Car):
    def relief(s, x, ay, z):
        k = np.clip((.62 - x) / .06, 0, 1); q = lambda m: m(ay, z); return k * (.012 * np.exp(-(q(s.gate) / .006) ** 2) + .02 * step(q(s.rec), .01) + .02 * step(q(s.dark)) + .06 * step(q(s.ex)) + .007 * np.exp(-(q(s.lamp) / .006) ** 2) - .012 * np.clip(1 - np.abs(z - .70) / .03, 0, 1))
def x4s():
    """The X4 to carry the picture: the bare shape. Everything drawn in the picture (lamps, exhausts, trim) comes from it alone."""
    c = x4(DRAW); c.relief = lambda x, ay, z: 0.; c.kind = 'x4s'; N = Map([(5, 5), (5, 5.1), (5.1, 5)], (-.3, .3), (-.3, .3))
    for n in 'lamp red led slamp gate mesh gray slot refl ex rec plate dark'.split(): setattr(c, n, N)
    return c
def sedan():
    c = Sedan(); L = 4.7; H = 1.44; c.crown, c.bend = .08, .14
    prof = [(0, .30), (0, .62), (.03, .80), (.05, .98), (.10, 1.03), (.55, 1.05), (.80, 1.10), (1.35, 1.33), (1.75, 1.42), (2.2, 1.44), (2.6, 1.41), (3.0, 1.28), (3.55, 1.00), (4.2, .90), (4.55, .78), (4.7, .60), (4.68, .25), (.1, .22)]
    c.side = Map(inpoly(prof), (-.6, 5.4), (-.4, 2.2)); hw = both([(w, z) for z, w in [(.2, .80), (.45, .90), (.75, .925), (.95, .90), (1.02, .83), (1.1, .74), (1.25, .67), (1.38, .58), (1.42, .45), (1.44, .02)]])
    c.rear = Map(hw, (-1.6, 1.6), (-.4, 2.2)); tw = table([(0, .70), (.12, .82), (.4, .91), (1, .925), (3.6, .925), (4.3, .86), (4.6, .70), (4.7, .5)])
    c.top = Map([(x, float(tw(x))) for x in np.arange(0, L, .06)] + [(x, -float(tw(x))) for x in np.arange(0, L, .06)[::-1]], (-.6, 5.4), (-1.6, 1.6)); c.axles = [.98, 3.80]; c.wr, c.wy = .33, .79; c.mx, c.my, c.mz = 3.0, .99, 1.02; c.L = L; c.kind = 'sedan'
    S = lambda p: Map(inpoly(p), (-.6, 5.4), (-.4, 2.2)); R = lambda p: Map(inpoly(p), (-.3, 1.3), (-.4, 2.2))
    c.win = S([(3.25, 1.0), (2.75, 1.27), (2.3, 1.36), (1.75, 1.34), (1.25, 1.2), (.95, 1.05), (1.1, 1.0)]); c.pil = S([(2.05, .9), (2.12, 1.5), (2.2, 1.5), (2.16, .9)]); c.slamp = S([(-.1, .74), (.32, .80), (.30, .92), (-.1, .93)])
    c.lamp = R([(.40, .82), (.44, .92), (1.1, .93), (1.1, .74), (.62, .75)]); c.red = R([(.46, .83), (.48, .89), (1.1, .90), (1.1, .77), (.64, .78)]); c.glass = R([(-.1, 1.075), (.60, 1.075), (.62, 1.12), (.53, 1.33), (-.1, 1.35)])
    c.gate = R([(-.1, 1.02), (.66, 1.02), (.62, .72), (.5, .66), (-.1, .66)]); c.dark = R([(-.1, .40), (.75, .40), (.80, .2), (-.1, .2)]); N = R([(5, 5), (5, 5.1), (5.1, 5)]); c.mesh = c.slot = c.refl = N
    c.ex = R([(.52, .30), (.54, .35), (.68, .35), (.70, .27), (.54, .27)]); c.rec = R([(-.1, .66), (.36, .66), (.34, .48), (-.1, .48)]); c.plate = R([(-.1, .63), (.24, .63), (.24, .52), (-.1, .52)]); return c

class Truck(Car):
    H = 3.45; mz = 0.
    def d(s, x, y, z):
        ay = np.abs(y); b = np.minimum(rbox(x, y, z, (3.1, 0, 2.15), (3.1, 1.2, 1.15), .05), rbox(x, y, z, (7.0, 0, 1.6), (.75, 1.1, 1.15), .15)); b = np.minimum(b, rbox(x, y, z, (3.6, 0, .82), (3.5, .95, .16), .04))
        w = np.full(np.shape(x), 9., np.float32)
        for ax in s.axles: rr = np.hypot(x - ax, z - s.wr); w = np.minimum(w, smax(rr - s.wr, np.abs(ay - s.wy) - .2, .03))
        return np.minimum(b, w), w, np.full(np.shape(x), 9., np.float32)
def truck():
    c = Truck(); c.L = 7.8; c.kind = 'truck'; c.axles = [1.7, 6.8]; c.wr, c.wy = .46, .92; R = lambda p: Map(inpoly(p), (-.3, 1.5), (-.4, 3.6)); N = Map(inpoly([(5, 5), (5, 5.1), (5.1, 5)]), (-.3, .3), (-.3, .3)); c.win = c.pil = c.slamp = c.glass = c.mesh = c.slot = c.refl = c.ex = c.rec = N
    c.gate = R([(-.2, 3.2), (1.1, 3.2), (1.1, 1.1), (-.2, 1.1)]); c.dark = R([(-.2, .98), (1.3, .98), (1.3, .3), (-.2, .3)]); c.lamp = R([(.62, .92), (1.0, .92), (1.0, .72), (.62, .72)]); c.red = R([(.64, .90), (.98, .90), (.98, .74), (.64, .74)]); c.plate = R([(-.2, .88), (.24, .88), (.24, .76), (-.2, .76)]); return c

MATTE = False      # True: light and shade only, no reflections
PAINT = {'red': ((.46, .008, .022), .75), 'white': ((.40, .425, .465), .55), 'silver': ((.24, .28, .36), .6), 'blue': ((.12, .18, .32), .65), 'box': ((.34, .38, .46), .12)}
def ss_(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def env(rx, ry, rz):      # a studio with edges: a long box overhead, a bright strip at the horizon, dark between
    box = ss_(rz, .50, .53) * (1 - ss_(rz, .80, .84)) * (1 - ss_(np.abs(ry), .55, .62)); strip = ss_(rz, .04, .06) * (1 - ss_(rz, .20, .24)); sides = ss_(np.abs(ry), .66, .70) * ss_(rz, .10, .14) * (1 - ss_(rz, .52, .60))
    return np.where(rz < 0, .03 + .05 * np.clip(-rz, 0, 1), .05 + .16 * rz) + 1.15 * box + .75 * strip * (rz > 0) + .9 * sides
def render(c, cam, W, Hh, paint='red', left=False, right=False, ss=3, tex=None, depth=False):
    """cam: dict(cx, hy, f, h, D, X, Z): the road's camera; X, Z the car's place (m, its rear). Returns RGBA for the W x Hh window at (ox, oy)."""
    ox, oy = cam['ox'], cam['oy']; k = cam['k'] * ss; u, v = np.meshgrid((np.arange(int(W * k)) + .5) / k + ox, (np.arange(int(Hh * k)) + .5) / k + oy)
    dx = np.ones(u.size); dy = -((u - cam['cx']) / cam['f']).ravel(); dz = -((v - cam['hy']) / cam['f']).ravel(); n = np.sqrt(dx * dx + dy * dy + dz * dz); dx, dy, dz = dx / n, dy / n, dz / n
    o = (-cam['D'] - cam['Z'], cam['X'], cam['h'])
    # start at the box round the car
    lo, hi = np.array([-.15, -1.25, 0]), np.array([c.L + .1, 1.35, c.H]); t0, t1 = np.zeros(u.size), np.full(u.size, 1e9)
    for a, d in enumerate((dx, dy, dz)):
        d = np.where(np.abs(d) < 1e-9, 1e-9, d); p, q = (lo[a] - o[a]) / d, (hi[a] - o[a]) / d; t0 = np.maximum(t0, np.minimum(p, q)); t1 = np.minimum(t1, np.maximum(p, q))
    out = np.zeros((u.size, 4)); I = np.where(t1 > t0)[0]; t = t0[I].copy(); live = np.arange(I.size); hit = np.zeros(I.size, bool)
    for _ in range(150):
        j = I[live]; d = c.d(o[0] + dx[j] * t[live], o[1] + dy[j] * t[live], o[2] + dz[j] * t[live])[0]; h = d < .0018; hit[live[h]] = True; t[live] += np.where(h, 0, d * .66); live = live[~h & (t[live] < t1[j])]
        if not live.size: break
    # contact shadow on the road
    g = -o[2] / dz; gx, gy = o[0] + dx * g, o[1] + dy * g; out[:, 3] = .75 * np.clip(1 - np.maximum(np.maximum(-.05 - gx, gx - c.L), np.abs(gy) - .85) / .18, 0, 1) ** 1.6
    J = I[hit]; t = t[hit]; x, y, z = o[0] + dx[J] * t, o[1] + dy[J] * t, o[2] + dz[J] * t; e = .006; f = lambda a, b, q: c.d(a, b, q)[0]
    if depth: b = np.full(u.size, np.inf); b[J] = x; return b.reshape(int(Hh * k), int(W * k))
    nx, ny, nz = f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e); m = np.sqrt(nx ** 2 + ny ** 2 + nz ** 2) + 1e-9; nx, ny, nz = nx / m, ny / m, nz / m
    ao = np.clip(.15 + .5 * f(x + nx * .16, y + ny * .16, z + nz * .16) / .16 + .35 * f(x + nx * .03, y + ny * .03, z + nz * .03) / .03, .12, 1); _, w, mi = c.d(x, y, z); ay = np.abs(y); back = (x < 1.9) & (nx < .35)
    col, gl = PAINT[paint]; C = np.tile(np.array(col), (J.size, 1)); G = np.full(J.size, gl); E = np.zeros((J.size, 3)); F0 = np.full(J.size, .05)
    def put(mask, rgb, gloss, emit=None): C[mask] = rgb; G[mask] = gloss; E[mask] = 0 if emit is None else emit
    wheel = w < .006; body = ~wheel & (mi > .006); put(~body & ~wheel & ((nx < -.72) | (z < c.mz - .05)), (.02, .02, .025), .8)
    face = body & back & (nx < -.25) & (z < (1.2 if c.kind != 'truck' else 9)); side = body & (np.abs(ny) > .45) & ~((nx < -.6) & (x < .35))
    line = lambda mp, a, b, ww: np.abs(mp(a, b)) < ww
    put(side & (c.win(x, z) < 0), (.012, .016, .022), 1.0); put(side & (c.win(x, z) < 0) & (c.pil(x, z) < 0), (.015, .015, .017), .4); put(side & (np.abs(c.win(x, z) - .012) < .010), (.05, .05, .055), .8)
    put(body & (x < 2.0) & (nz > .2) & (c.glass(ay, z) < 0) & (nx < .1), (.006, .010, .018), .75); put(body & (x < 2.0) & (nz > .2) & (nx < .1) & (np.abs(c.glass(ay, z) - .008) < .016) & (z > 1.3), (.004, .004, .005), .08)
    if c.kind == 'truck': put(face & (np.abs(y) < .012) & (z > 1.1), (.02, .02, .025), .1)
    elif c.kind.startswith('x4'): put(body & (nz > .8) & (x > 1.72) & (x < (2.62 if c.kind == 'x4' else 3.05)) & (ay < (.45 if c.kind == 'x4' else .56 - .02 * (x - 1.72))), (.012, .015, .02) if c.kind == 'x4' else (.052, .062, .078), 1.0)
    else: put(body & (nz > .8) & (x > 2.0) & (x < 2.5) & (ay < .40), (.015, .018, .022), .9)
    put(face & line(c.gate, ay, z, .0055) & (z < (1.16 if c.kind == 'x4' else 9)), (.006, .006, .006), .1)
    if c.kind == 'x4': put(body & (nz > .7) & (x > 1.25) & (x < 3.3) & (np.abs(ay - .555) < .007), (.01, .01, .01), .2)
    for xx in (1.52, 2.66): put(side & (np.abs(x - xx) < .014) & (z > .42) & (z < 1.02), np.array(col) * .42, .1)
    put(face & (c.rec(ay, z) < 0), np.array(col) * .45, gl * .5); put(face & (c.dark(ay, z) < 0), (.012, .013, .016), 1.0)
    if c.kind == 'x4': put(face & (c.gray(ay, z) < 0), (.075, .080, .088), .4); put(face & (c.mesh(ay, z) < 0), (.008, .009, .010), .15)
    put(face & (c.slot(ay, z) < 0), (.01, .01, .012), .3); put(face & (c.refl(ay, z) < 0), (.30, .01, .015), .6, (.16, .0, .005)); put(body & ((z < .30) & (nz < .3) | (z < .40) & (nz < -.45)), (.014, .015, .017), .2)
    put(face & (np.abs(c.ex(ay, z)) < .013), (.42, .44, .48), 1.0); tp = (.05 - o[0]) / dx[J]; hole = ~wheel & (x > .02) & (x < 4) & (c.ex(np.abs(o[1] + dy[J] * tp), o[2] + dz[J] * tp) < -.005); put(hole, (.004, .004, .005), 0); put(face & (c.plate(ay, z) < .012), (.02, .02, .02), .2); put(face & (c.plate(ay, z) < -.004), (.78, .81, .85), .1, (.12, .13, .14))
    lamp = (body & (nx < -.12) & (x < .7) & (c.lamp(ay, z) < 0)) | (side & (x < .75) & (c.slamp(x, z) < 0)); red = (body & (nx < -.12) & (x < .7) & (c.red(ay, z) < 0)) | (side & (x < .75) & (c.slamp(x, z) < -.004) & (z < c.lz))
    put(lamp, (.035, .010, .014), 1.0); on = red & lamp; put(on, (.22, .004, .008), .9, (.24, .004, .010))
    if c.kind == 'x4': led = on & (((c.led(ay, z) < 0) & (nx < -.12)) | (side & (z > .985) & (z < 1.02))); put(led, (.5, .02, .03), .5, (1.9, .10, .14))
    else: led = on & (np.abs(c.red(ay, z) + .022) < .012); put(led, (.5, .02, .03), .5, (1.7, .08, .12))
    blink = on & (((y > 0) & left) | ((y < 0) & right)); E[blink] = (1.7, .52, .03); C[blink] = (.6, .3, .02)
    if c.kind == 'x4':
        r = np.hypot(y, z - (1030 - 352) * 1.55e-3); a = np.arctan2(z - 1.051, y); b = face & (r < .062); put(b, (.6, .62, .65), 1.0); put(b & (r < .053), (.01, .01, .012), .6); q = ((a > 0) & (a < np.pi / 2)) | (a < -np.pi / 2); put(b & (r < .034), (.85, .87, .9), .4); put(b & (r < .034) & q, (.03, .22, .60), .5)
        for i, cc in enumerate([(.05, .35, .85), (.03, .06, .35), (.75, .02, .05)]): put(face & (np.abs(z - .845) < .016) & (np.abs(y + .372 + i * .017) < .0085), cc, .3, np.array(cc) * .3)
        for m, y0, z0, hh in c.labels:
            w_ = hh * m.shape[1] / m.shape[0]; i_, j_ = ((z0 + hh / 2 - z) / hh * m.shape[0]).astype(int), ((y0 - y) / w_ * m.shape[1]).astype(int); ok = face & (i_ >= 0) & (i_ < m.shape[0]) & (j_ >= 0) & (j_ < m.shape[1]); ok[ok] = m[i_[ok], j_[ok]] > .5; put(ok, (.62, .64, .68), .8, (.10, .10, .11))
    if wheel.any():
        ax = np.where(np.abs(x - c.axles[0]) < np.abs(x - c.axles[1]), *c.axles); rr = np.hypot(x - ax, z - c.wr); put(wheel, (.022, .023, .026), .12); put(wheel & (np.abs(ny) < .3) & ((ay * 45 % 1) < .16), (.004, .004, .004), .05)
        th = np.arctan2(z - c.wr, x - ax); rim = wheel & (ay > c.wy + .08) & (rr < c.wr * .72); put(rim, (.02, .02, .022), .3); put(rim & (np.abs(((th / (2 * np.pi) * 5) % 1) - .5) < .22), (.30, .32, .35), 1.0)
    if MATTE:
        t_ = np.clip((.72 if c.kind == 'truck' else .60) + (.28 if c.kind == 'truck' else .37) * np.clip(nz, 0, 1) + .08 * np.clip(-nx, 0, 1) - .06 * np.abs(ny), .3, 1.) * (.55 + .45 * ao); base = np.where(E.max(1) > .5, 1, 0)[:, None]; lum = np.clip(C, 0, 1) ** (1 / 2.2); lum = np.where((C.max(1) < .05)[:, None], np.clip(lum, .13, .2), lum * {'silver': 1.22, 'blue': 1.22, 'white': 1.27}.get(paint, 1.)); out[J, :3] = np.clip(lum * (t_[:, None] * (1 - base) + base) + E * .3, 0, 1); out[J, 3] = 1
        if tex: q, w_ = tex(x, y, z, nx, ny, nz); out[J, :3] = out[J, :3] * (1 - w_[:, None]) + q * w_[:, None]
        return finish(out, W, Hh, k, ss)
    vx, vy, vz = dx[J], dy[J], dz[J]; dn = vx * nx + vy * ny + vz * nz; rx, ry, rz = vx - 2 * dn * nx, vy - 2 * dn * ny, vz - 2 * dn * nz; fr = F0 + (1 - F0) * np.clip(1 + dn, 0, 1) ** 5
    dif = (.10 + .35 * np.clip(nz, 0, 1) + 1.05 * np.clip(-.46 * nx + .34 * ny + .82 * nz, 0, 1) ** 1.6 + .10 * np.clip(-nx, 0, 1)) * ao; spec = env(rx, ry, rz) * G * ao
    rim = np.clip(1 + dn, 0, 1) ** 3 * .16 * np.where(wheel, .3, 1); lin = rim[:, None] * np.array([.8, .9, 1.]) + C * dif[:, None] * 1.7 + (spec * (fr * .62))[:, None] * np.array([.93, .97, 1.05]) + C * (spec * .30)[:, None] + E; lin[hole] *= .06; out[J, :3] = np.clip(lin / (1 + lin * .22), 0, 1) ** (1 / 2.2); out[J, 3] = 1
    if tex: q, w_ = tex(x, y, z, nx, ny, nz); out[J, :3] = out[J, :3] * (1 - w_[:, None]) + q * w_[:, None]
    return finish(out, W, Hh, k, ss)
def finish(out, W, Hh, k, ss):
    a = out.reshape(int(Hh * k), int(W * k), 4); a[..., :3] *= a[..., 3:]; hh, ww = a.shape[0] // ss * ss, a.shape[1] // ss * ss; a = a[:hh, :ww].reshape(hh // ss, ss, ww // ss, ss, 4).mean((1, 3)); a[..., :3] /= np.maximum(a[..., 3:], 1e-6)
    return Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA')
Car.lz = 9.

CAM = dict(cx=398., hy=32., by=276., lane=136., D=12.3)            # HUD px; the road uses the same numbers (scene4.js)
CAM['f'] = CAM['lane'] * CAM['D'] / 3.3; CAM['h'] = (CAM['by'] - CAM['hy']) / CAM['f'] * CAM['D']
DRAW = 'ref/5-x4-drawing.png'; _c = {}
def car(kind):
    if kind not in _c: _c[kind] = {'x4': lambda: x4(DRAW), 'sedan': sedan, 'truck': truck, 'x4s': x4s}[kind]()
    return _c[kind]
def proj(X, Y, Z): s = CAM['f'] / (CAM['D'] + Z); return CAM['cx'] + X * s, CAM['hy'] + (CAM['h'] - Y) * s
def place(kind, paint, X, Z, k=2, ss=4, **kw):
    """One car as the road's camera sees it, and where it goes (HUD px)."""
    c = car(kind); w = 1.35; pts = [proj(X + a, y, Z + z) for a in (-w, w) for y in (0, c.H) for z in (-.15, c.L)]; x0, y0 = np.floor(np.min(pts, 0)); x1, y1 = np.ceil(np.max(pts, 0)) + 1
    im = render(c, dict(CAM, X=X, Z=Z, ox=x0, oy=y0, k=k), x1 - x0, y1 - y0, paint, ss=ss, **kw); a, b = proj(X - .97, 0, Z), proj(X + .97, c.H - .1, Z + 1.6); return im, (int(x0), int(y0)), (a[0], b[1], b[0], a[1])
def scene(name, cars, k=2):
    import json; full = Image.new('RGBA', (562 * k, 280 * k)); box = []
    for v in sorted(cars, key=lambda v: -v['Z']):
        v = dict(v); lead = v.pop('lead', 0); im, (x, y), b = place(k=k, **v); full.alpha_composite(im.crop((0, 0, min(im.width, full.width - x * k), min(im.height, full.height - y * k))), (max(0, x * k), max(0, y * k))); box.append(dict(v, box=b, lead=lead))
    from PIL import ImageFilter; a = full.getchannel('A'); full = full.filter(ImageFilter.UnsharpMask(1.2, 80, 0)); full.putalpha(a); full.save(f'cars-{name}.png'); open(f'cars-{name}.json', 'w').write(json.dumps(box))
def closeup(name, kind, paint, D, h, X, **kw):
    f = 205 * D; cam = dict(cx=0, hy=0, f=f, h=h, D=D, X=X, Z=0, k=1, ox=X / D * f - 330, oy=(h - .80) / D * f - (260 if h < 3 else 330)); render(car(kind), cam, 660, 500, paint, ss=2, **kw).save(f'close-{name}.png')
