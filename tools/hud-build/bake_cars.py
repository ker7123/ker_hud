# Bakes the cars once per lane and distance into one sheet (ETC2), so the car's display only moves pictures.
#   python tools/hud-build/bake_cars.py OUT_DIR ETC2_ENCODE.py      (needs design/ref; numpy scipy pillow; about a minute)
# OUT_DIR gets cars.etc2, cars.png (what the display sees: decoded), cars.json (cells). Same look as design/phototex.py scene().
import json, os, sys, importlib.util
from multiprocessing import Pool
os.environ.setdefault('OMP_NUM_THREADS', '1')
HERE = os.path.dirname(os.path.abspath(__file__)); DESIGN = os.path.join(HERE, '..', '..', 'design')
OUT, ENC = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else '', os.path.abspath(sys.argv[2]) if len(sys.argv) > 2 else ''
os.chdir(DESIGN); sys.path.insert(0, DESIGN)
import numpy as np
from PIL import Image, ImageFilter
from scipy.ndimage import distance_transform_edt

Q = 1.2                 # sheet pixels per pixel of CAM at each cell's own distance; the screen shows CAM at 0.76 (COMFORT) or 0.63 (SPORT)
# kind, lane x (m, right +), nearest z, cells, size ratio from cell to cell, cell w h, where the point (lane x, ground, z) is in the cell
SETS = {
    'lead':  dict(kind='x4s',   X=0.0, z0=6.0, n=12, r=1.15, w=112, h=92,  ax=56, ay=78),
    'side':  dict(kind='x4s',   X=3.3, z0=1.5, n=16, r=1.13, w=148, h=124, ax=90, ay=106),
    'truck': dict(kind='truck', X=3.3, z0=4.0, n=12, r=1.17, w=136, h=168, ax=87, ay=154),
}
D = 12.3
def z_of(s, i): return (D + s['z0']) * s['r'] ** i - D      # the size falls by r each cell

def cell(job):
    import hashlib, phototex as p, carmodel as m
    name, i = job; s = SETS[name]; z = z_of(s, i); C = m.CAM
    src = b''.join(open(f, 'rb').read() for f in ('phototex.py', 'carmodel.py', p.SRC, m.DRAW)); key = hashlib.sha1(src + repr((name, i, sorted(s.items()), Q)).encode()).hexdigest()[:16]
    keep = os.path.join(OUT, 'cells', key + '.png')          # drawn before with the same shape, picture and numbers
    if os.path.exists(keep): return name, i, np.asarray(Image.open(keep))
    px, py = m.proj(s['X'], 0, z); W, H = s['w'] / Q, s['h'] / Q
    cam = dict(C, X=s['X'], Z=z, ox=px - s['ax'] / Q, oy=py - s['ay'] / Q, k=Q)
    tex = p.tex(None, p.satin(False)) if s['kind'] == 'x4s' else None
    im = m.render(m.car(s['kind']), cam, W, H, 'white', ss=4, tex=tex)
    im = im.resize((s['w'], s['h'])) if im.size != (s['w'], s['h']) else im
    a = im.getchannel('A'); im = im.filter(ImageFilter.UnsharpMask(.7, 60, 0)); im.putalpha(a); im.save(keep)
    return name, i, np.asarray(im)

def etc2():
    spec = importlib.util.spec_from_file_location('etc2', ENC); e = importlib.util.module_from_spec(spec); spec.loader.exec_module(e); return e
def band(a):            # 4 x 4 blocks stand alone, so the sheet is encoded in bands, the clear blocks as zeros
    e = etc2(); h, w, _ = a.shape; b = e.blocks_of(a); on = b[..., 3].any(1); out = np.zeros((len(b), 16), np.uint8)
    if on.any(): n = int(on.sum()); strip = e.unblock(b[on], n * 4, 4); out[on] = np.frombuffer(e.encode(strip.astype(np.uint8)), np.uint8).reshape(-1, 16)
    return out.tobytes()
def encode(a, pool): return b''.join(pool.map(band, [a[y:y + 32] for y in range(0, a.shape[0], 32)], chunksize=1))

def bleed(a):           # colour under the clear pixels taken from the nearest painted one: no dark rim when sampled smooth
    i = distance_transform_edt(a[..., 3] < 8, return_distances=False, return_indices=True); b = a.copy(); b[..., :3] = a[..., :3][i[0], i[1]]; return b

def main():
    import phototex; phototex.fit(); os.makedirs(os.path.join(OUT, 'cells'), exist_ok=True)
    pool = Pool(min(10, max(1, (os.cpu_count() or 2) - 4)))
    if len(sys.argv) > 3:                                    # one picture: IN.png -> NAME.etc2 and NAME.png (decoded)
        a = np.asarray(Image.open(sys.argv[3]).convert('RGBA')); name = os.path.splitext(os.path.basename(sys.argv[3]))[0].replace('-src', ''); return save(bleed(a), name, pool)
    jobs = [(n, i) for n in SETS for i in range(SETS[n]['n'])]
    done = pool.map(cell, jobs, chunksize=1)
    meta = {}; W = 1024; y = 0; parts = []
    for n, s in SETS.items():
        cols = W // s['w']; meta[n] = dict(x=0, y=y, cols=cols, z0=s['z0'], r=s['r'], n=s['n'], w=s['w'], h=s['h'], ax=s['ax'], ay=s['ay'], q=Q, X=s['X'])
        for nm, i, a in done:
            if nm == n: parts.append((i % cols * s['w'], y + i // cols * s['h'], a)); edge = max(a[0, :, 3].max(), a[-1, :, 3].max(), a[:, 0, 3].max(), a[:, -1, 3].max()); print(n, i, 'z %.1f' % z_of(s, i), 'EDGE TOUCHED %d' % edge if edge > 3 else '')
        y += -(-s['n'] // cols) * s['h']
    H = -(-y // 4) * 4; sheet = np.zeros((H, W, 4), np.uint8)
    for x0, y0, a in parts: sheet[y0:y0 + a.shape[0], x0:x0 + a.shape[1]] = bleed(a)
    meta['sheet'] = dict(w=W, h=H)
    json.dump(meta, open(os.path.join(OUT, 'cars.json'), 'w'), indent=1); Image.fromarray(sheet, 'RGBA').save(os.path.join(OUT, 'cars-src.png')); save(sheet, 'cars', pool)
def save(a, name, pool):
    h, w, _ = a.shape; data = encode(a, pool); open(os.path.join(OUT, name + '.etc2'), 'wb').write(data); d = etc2().decode(data, w, h); Image.fromarray(d.astype(np.uint8), 'RGBA').save(os.path.join(OUT, name + '.png'))
    on = a[..., 3] > 128; print('%s %dx%d, %d bytes, colour error %.2f of 255' % (name, w, h, len(data), np.abs(d[on].astype(int) - a[on]).mean()))
if __name__ == '__main__': main()
