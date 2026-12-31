// Draws the still parts (arrows, lanes, D4, the gauge's numbers), the changing numbers' glyphs and the edge test with the
// mock-up's own functions (design/scene4*.js) and fonts.   node tools/hud-build/bake_look.js OUT_DIR   (Playwright)
// OUT_DIR gets look.json (places, glyphs), look.rgba, grid-src.png (bake_cars.py turns it into grid.etc2).
'use strict';
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const OUT = path.resolve(process.argv[2]), DESIGN = path.join(__dirname, '..', '..', 'design');
(async () => {
    const b = await chromium.launch({ args: ['--allow-file-access-from-files'] }), p = await b.newPage(); p.on('pageerror', (e) => { console.log('ERR', e.message); process.exitCode = 1; });
    fs.writeFileSync(path.join(OUT, 'look.html'), fs.readFileSync(path.join(DESIGN, 'view.html'), 'utf8').replace('<script src="boxes.js"></script>', '<base href="' + require('url').pathToFileURL(DESIGN + path.sep) + '"><script>const BOX={}</script>').replace(/url\(fonts/g, 'url(' + require('url').pathToFileURL(path.join(DESIGN, 'fonts'))));
    await p.goto(require('url').pathToFileURL(path.join(OUT, 'look.html')).href);
    const r = await p.evaluate(async () => {
        await Promise.all(['900 20px SE', '800 20px SE', '700 20px Pre'].map((f) => document.fonts.load(f, '가A1'))); await document.fonts.ready;
        const K = 8, b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); };
        /** draw(c) at K times the size, each HUD pixel the mean of its K x K: straight alpha RGBA */
        const box = (w, h, draw) => {
            const q = cv(w * K, h * K), c = q.getContext('2d', { willReadFrequently: true }); c.scale(K, K); draw(c); const d = c.getImageData(0, 0, w * K, h * K).data, o = new Uint8Array(w * h * 4);
            for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let R = 0, G = 0, B = 0, A = 0; for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const n = ((y * K + j) * w * K + x * K + i) * 4, a = d[n + 3]; R += d[n] * a; G += d[n + 1] * a; B += d[n + 2] * a; A += a; } const n = (y * w + x) * 4; if (A) { o[n] = R / A; o[n + 1] = G / A; o[n + 2] = B / A; o[n + 3] = A / K / K; } }
            return o;
        };
        const part = {
            nav: [8, 6, 150, 60, (c) => { arrow(c, 'right', 10, 8, 50, COL.white); txt(c, '테헤란로', 71, 58, 16, COL.dim, { ko: 1 }); }],
            lanes: [313, 4, 170, 38, (c) => { const L = ['left', 'upl', 'up', 'up', 'upr', 'right'], w = 28, x0 = CX - 6 * w / 2; L.forEach((l, i) => { const on = i > 3; if (on) { c.fillStyle = COL.blue; c.fillRect(x0 + i * w + 1, 4, w - 2, 38); } arrow(c, l, x0 + i * w + 2, 11, 24, on ? '#fff' : '#6f819c'); }); }],
            gear: [8, 228, 92, 48, (c) => { txt(c, 'D4', 10, 254, 30, COL.white, { b: 1 }); txt(c, 'COMFORT', 11, 271, 13, COL.cyan); }],
            nums: [212, 96, 100, 116, (c) => { const xr = (y) => PX(-4.95, 0) + (CX - PX(-4.95, 0)) * (BY - y) / (BY - HY) - 27; [1, 3, 5, 7].forEach((n) => { const t = n / 7; txt(c, String(n), xr(214) + (xr(108) - xr(214)) * t - 8, 214 - 106 * t + 5, 12, '#a9bccb', { a: 'right' }); }); }],
            a: [10, 122, 96, 24, (c) => { txt(c, 'A', 10, 142, 22, COL.white, { b: 1 }); txt(c, '렌더러', 34, 141, 15, COL.dim, { ko: 1 }); }],
            b: [10, 122, 96, 24, (c) => { txt(c, 'B', 10, 142, 22, COL.white, { b: 1 }); txt(c, '25ms', 34, 141, 15, COL.dim, { ko: 1 }); }],
            moving: [400, 10, 152, 24, (c) => { txt(c, 'HUD 시험 (주행 중)', 552, 27, 15, COL.dim, { ko: 1, a: 'right' }); }],
        };
        const W = 256, at = {}, shelves = []; let x = 0, y = 0, row = 0;
        Object.keys(part).forEach((k) => { const q = part[k]; if (x + q[2] > W) { x = 0; y += row + 2; row = 0; } at[k] = { x, y, w: q[2], h: q[3], to: [q[0], q[1]] }; shelves.push([k, box(q[2], q[3], (c) => { c.translate(-q[0], -q[1]); q[4](c); })]); x += q[2] + 2; row = Math.max(row, q[3]); });
        const H = y + row, all = new Uint8Array(W * H * 4); shelves.forEach(([k, d]) => { const a = at[k]; for (let j = 0; j < a.h; j++) all.set(d.subarray(j * a.w * 4, (j + 1) * a.w * 4), ((a.y + j) * W + a.x) * 4); });
        // the numbers that change: coverage glyphs at the size they are drawn
        const fonts = {};
        [['gap', 24, 1, '0123456789 m'], ['turn', 28, 1, '0123456789 m'], ['rel', 15, 0, '+-0123456789 km/h']].forEach(([k, sz, heavy, chars]) => {
            const m = cv(8, 8).getContext('2d'), P = 4, asc = Math.ceil(sz * .95), line = asc + Math.ceil(sz * .35); m.font = `${heavy ? 900 : 800} ${sz * 16}px SE`; const seen = {};
            fonts[k] = { line, ascent: asc, glyphs: Array.from(chars).filter((c) => !seen[c] && (seen[c] = 1)).map((ch) => {
                const adv = m.measureText(ch).width / 16, w = Math.ceil(adv) + 2 * P, d = box(w, line, (c) => txt(c, ch, P, asc, sz, '#fff', { b: heavy })); let a = w, b = line, e = -1, f = -1;
                for (let j = 0; j < line; j++) for (let i = 0; i < w; i++) if (d[(j * w + i) * 4 + 3]) { a = Math.min(a, i); e = Math.max(e, i); b = Math.min(b, j); f = Math.max(f, j); }
                if (e < 0) return { code: ch.codePointAt(0), w: 0, h: 0, left: 0, top: 0, advance: Math.round(adv), px: '' };
                const gw = e - a + 1, gh = f - b + 1, px = new Uint8Array(gw * gh); for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) px[j * gw + i] = d[((b + j) * w + a + i) * 4 + 3];
                return { code: ch.codePointAt(0), w: gw, h: gh, left: a - P, top: b, advance: Math.round(adv), px: b64(px) }; }) };
        });
        // the edge test: rectangles 10 px apart round the 562 x 280 the windscreen should show
        const g = cv(800, 480), c = g.getContext('2d'), R = [[-20, '#ff4d4d', '빨강'], [-10, '#ff9a1f', '주황'], [0, '#ffffff', '흰색'], [10, '#3fd6ff', '하늘'], [20, '#3ddc84', '초록'], [30, '#ff6bd6', '분홍']];
        R.forEach(([d, col]) => { c.strokeStyle = col; c.lineWidth = 2; c.strokeRect(119 + d + 1, 100 + d + 1, 562 - 2 * d - 2, 280 - 2 * d - 2); });
        c.translate(119, 100); c.strokeStyle = '#8fa3bf'; c.lineWidth = 2; c.beginPath(); c.arc(398, 140, 46, 0, 7); c.moveTo(398, 86); c.lineTo(398, 194); c.moveTo(344, 140); c.lineTo(452, 140); c.stroke();
        txt(c, '가장 바깥에 보이는 색은?', 398, 62, 17, COL.white, { ko: 1, a: 'center' });
        R.forEach(([d, col, n], i) => { const x = 272 + (i % 3) * 92, y = 214 + (i / 3 | 0) * 22; c.fillStyle = col; c.fillRect(x, y - 11, 12, 12); txt(c, n + ' ' + (d > 0 ? '+' : '') + -d, x + 17, y, 14, COL.white, { ko: 1 }); });
        return { W, H, at, fonts, px: b64(all), grid: g.toDataURL('image/png') };
    });
    fs.writeFileSync(path.join(OUT, 'look.json'), JSON.stringify({ w: r.W, h: r.H, at: r.at, fonts: r.fonts })); fs.writeFileSync(path.join(OUT, 'look.rgba'), Buffer.from(r.px, 'base64')); fs.writeFileSync(path.join(OUT, 'grid-src.png'), Buffer.from(r.grid.split(',')[1], 'base64'));
    fs.unlinkSync(path.join(OUT, 'look.html')); console.log('look ' + r.W + 'x' + r.H); await b.close();
})();
