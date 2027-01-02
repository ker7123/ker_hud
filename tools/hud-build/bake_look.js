// Draws everything that does not move (one picture a mode), the signs that change and the glyphs of the changing numbers, all
// with the approved mock-up's own functions (design/layout, design/features), and the edge test.
//   node tools/hud-build/bake_look.js OUT_DIR        (Playwright; NODE_PATH=$(npm root -g) when it is installed globally)
// OUT_DIR gets look.json (places, glyphs), look.rgba (the page with real values), demo.rgba (only the made-up pages), grid-src.png (bake_cars.py turns it into grid.etc2).
'use strict';
const fs = require('fs'), path = require('path'), url = require('url'), { chromium } = require('playwright');
const OUT = path.resolve(process.argv[2]), DESIGN = path.join(__dirname, '..', '..', 'design');
const SCRIPTS = ['../parts/parts.js', '../scene4base.js', '../scene4.js', '../scene5.js', 'navparts.js', 'camparts.js', 'lightparts.js', 'laneparts.js', 'signparts.js', '../layout/layout.js', 'ecoparts.js', 'roadparts.js', 'rpmparts.js', 'forceparts.js'];
(async () => {
    fs.mkdirSync(OUT, { recursive: true });
    const b = await chromium.launch({ args: ['--allow-file-access-from-files'] }), p = await b.newPage(); p.on('pageerror', (e) => { console.log('ERR', e.message); process.exitCode = 1; });
    const html = '<!doctype html><meta charset="utf-8"><base href="' + url.pathToFileURL(path.join(DESIGN, 'features') + path.sep) + '"><style>@font-face{font-family:SE;font-weight:900;src:url(../fonts/se-Black.woff2)}@font-face{font-family:SE;font-weight:800;src:url(../fonts/se-ExtraBold.woff2)}@font-face{font-family:Pre;font-weight:700;src:url(../fonts/Pretendard-Bold.woff2)}</style>' + SCRIPTS.map((s) => '<script src="' + s + '"></script>').join('');
    fs.writeFileSync(path.join(OUT, 'look.html'), html); await p.goto(url.pathToFileURL(path.join(OUT, 'look.html')).href);
    const r = await p.evaluate(async () => {
        await Promise.all(['900 20px SE', '800 20px SE', '700 20px Pre'].map((f) => document.fonts.load(f, '가A1'))); await document.fonts.ready;
        const own = await load('../parts/own.png'); await loadCars(); const K = 8, b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
        /** draw(c) at K times the size, each HUD pixel the mean of its K x K: straight alpha RGBA */
        const box = (w, h, draw) => {
            const q = cv(w * K, h * K), c = q.getContext('2d', { willReadFrequently: true }); c.scale(K, K); draw(c); const d = c.getImageData(0, 0, w * K, h * K).data, o = new Uint8Array(w * h * 4);
            for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let R = 0, G = 0, B = 0, A = 0; for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const n = ((y * K + j) * w * K + x * K + i) * 4, a = d[n + 3]; R += d[n] * a; G += d[n + 1] * a; B += d[n + 2] * a; A += a; } const n = (y * w + x) * 4; if (A) { o[n] = R / A; o[n + 1] = G / A; o[n + 2] = B / A; o[n + 3] = A / K / K; } }
            return o;
        };
        const MODE = { c: { cw: 64, top: 50, bot: 216, nav: NAVBLUE }, s: { cw: 53, top: 12, bot: 176, nav: NAVRED } }, road = (m) => setRoad(MODE[m].cw, MODE[m].bot - 8);
        const both = (c, m) => { road(m); navSign(c, 'left', MODE[m].nav); txt(c, NAV_ROAD, 114, 35, 27, COL.white, { ko: 1 }); clockRow(c); };
        // a still's name: [x, y, w, h (HUD px of the visible part), draw]
        const ecoTicks = (c) => { const E = ECOBAR, Y = (v) => E.y0 + (E.y1 - E.y0) * v / 75; [0, 15, 30, 45].forEach((n) => txt(c, String(n), rx(E.line[1], Y(n)) + 15, Y(n) + 5, 13, GREY)); txt(c, 'km/L', R, 57, 13, GREY, { a: 'right' }); };
        const forceTicks = (c) => { const X = (f, y) => C0 + (287 + 172 * f - C0) * (y - V) / (192 - V);
            [[60, '토크', 192], [400, '마력', 234]].forEach(([max, k, y]) => { [.25, .5, .75, 1].forEach((q) => txt(c, String(max * q), X(q, y + 26), y + 31, 13, GREY, { a: 'center' })); txt(c, k, 234, y + 14, 15.5, COL.white, { ko: 1 }); }); };
        const part = {
            c: [0, 0, 562, 280, (c) => { both(c, 'c'); laneGuide(c, LANES); ecoTicks(c); const E = ECOBAR;
                { const y = E.y0 + (E.y1 - E.y0) * 12.5 / 75, x = rx(E.line[1], y) + 3; poly(c, [[x, y], [x + 9, y - 5], [x + 9, y + 5]], GREY); } txt(c, 'Ø 12.5', R, 86, 16, GREY, { a: 'right' }); }],
            s: [0, 0, 562, 280, (c) => { both(c, 's'); txt(c, 'SPORT', R, 66, 15, GREY, { a: 'right' }); forceTicks(c); }],
        };
        ['c', 's'].forEach((m) => { const { cw, bot } = MODE[m]; part['own_' + m] = [C0 - 34, bot - 75, 68, 70, (c) => { c.imageSmoothingQuality = 'high'; c.drawImage(own, C0 - cw / 2, bot - 8 - cw * 1.0125 - .2, cw, cw * 1.0125); }]; });
        // our indicators: only the strip that is lit in the mock-up (own-blink-r.png against own.png, mirrored for the left), a touch more amber, and its light: the strip's own shape blurred, lying on the paint and weaker beyond the car
        const strip = (() => {
            const W = 168, H = 170, px = (im) => { const q = cv(W, H).getContext('2d', { willReadFrequently: true }); q.drawImage(im, 0, 0); return q.getImageData(0, 0, W, H); }, a = px(own), b = px(CARS['own-blink-r']), on = cv(W, H), o = on.getContext('2d'), d = o.createImageData(W, H);
            for (let y = 90; y < 118; y++) for (let x = 108; x < 156; x++) { const n = (y * W + x) * 4, far = Math.max(Math.abs(a.data[n] - b.data[n]), Math.abs(a.data[n + 1] - b.data[n + 1]), Math.abs(a.data[n + 2] - b.data[n + 2])), k = Math.max(0, Math.min(1, (far - 10) / 50)); d.data[n] = b.data[n]; d.data[n + 1] = b.data[n + 1] * .84; d.data[n + 2] = b.data[n + 2]; d.data[n + 3] = 255 * k; }
            o.putImageData(d, 0, 0); const tint = cv(W, H), t = tint.getContext('2d'); t.drawImage(on, 0, 0); t.globalCompositeOperation = 'source-in'; t.fillStyle = '#ff9416'; t.fillRect(0, 0, W, H);
            const glow = cv(W + 40, H), g = glow.getContext('2d'); [[2.6, .85], [7.5, .9]].forEach(([r, al]) => { g.filter = 'blur(' + r + 'px)'; g.globalAlpha = al; g.drawImage(tint, 20, 0); }); g.filter = 'none'; g.globalAlpha = 1;
            const lit = cv(W + 40, H), l = lit.getContext('2d'); l.drawImage(glow, 0, 0); l.globalCompositeOperation = 'destination-in'; l.drawImage(own, 20, 0); l.globalCompositeOperation = 'destination-over'; l.globalAlpha = .55; l.drawImage(glow, 0, 0); l.globalAlpha = 1; l.globalCompositeOperation = 'source-over'; l.drawImage(on, 20, 0); return lit;
        })();
        ['c', 's'].forEach((m) => { const { cw, bot } = MODE[m], k = cw / 168, x0 = C0 - cw / 2, y0 = bot - 8 - cw * 1.0125 - .2, lamp = (c, dir) => { c.save(); c.translate(C0, y0); c.scale(dir * k, k); c.imageSmoothingQuality = 'high'; c.drawImage(strip, -104, 0); c.restore(); };
            [['l', [-1]], ['r', [1]], ['lr', [-1, 1]]].forEach(([n, dirs]) => { part[`turn_${n}_${m}`] = [Math.floor(x0) - 7, Math.floor(y0 + 66 * k), cw + 15, Math.ceil(76 * k), (c) => dirs.forEach((d) => lamp(c, d))]; }); });
        // cruise control on the road, and the same above a near car (its cell's bottom is 2 px under the corners' top): working, driver accelerates, waiting
        ['c', 's'].forEach((m) => [['on', { on: 1 }], ['over', { on: 1, over: 1 }], ['wait', { on: 0 }]].forEach(([n, a]) => { const o = { set: '110', gap: 3, ...a }, y = m === 'c' ? 92 : 70; part[`acc_${n}_${m}`] = [300, y, 72, 54, (c) => { road(m); accRoad(c, o); }]; if (n !== 'wait') part[`top_${n}_${m}`] = [C0 - 50, 50, 100, 52, (c) => { road(m); accAbove(c, o, 100); }]; }));
        // hands on the wheel: over our car, and beside our lane
        [1, 2].forEach((n) => { part['hands_' + n] = [C0 - 122, 114, 244, 112, (c) => { road('c'); handsOn(c, n, 216, 64); }]; part['lane_' + n] = [214, 54, 244, 124, (c) => { road('c'); handsLane(c, n, 50, 216); }]; });
        ['r', 'rl', 'a', 'g', 'gl'].forEach((st) => { part['light_' + st] = [276, 1, 120, 50, (c) => lightSign(c, st)]; });
        ['r', 'g'].forEach((st) => { part['lit_' + st] = [276, 1, 120, 50, (c) => lightSign(c, st)]; });      // the page with real values: the two colours the car's camera tells apart
        part.cam_0 = [4, 94, 50, 40, (c) => camSign(c, 12, 104, CAMOK)]; part.cam_1 = [4, 94, 50, 40, (c) => camSign(c, 12, 104, CAMOVER)];
        part.sign_0 = [38, 224, 48, 48, (c) => limitSign(c, '100', false)]; part.sign_1 = [38, 224, 48, 48, (c) => limitSign(c, '100', true)];
        part.bat_0 = [522, 221, 32, 26, (c) => batSign(c, R, 223, 28, 0)]; part.bat_1 = [522, 221, 32, 26, (c) => batSign(c, R, 223, 28, 1)];
        part.um = [0, 0, 24, 20, (c) => txt(c, 'm', 1, 18, 22, GREY, { b: 1 })]; part.ucam_0 = [0, 0, 16, 14, (c) => txt(c, 'm', 1, 12, 15, GREY, { b: 1 })]; part.ucam_1 = [0, 0, 16, 14, (c) => txt(c, 'm', 1, 12, 15, CAMOVER.text, { b: 1 })];
        // the rev gauge's figures: grey, and large in white (the gauge's colour tints it) when the revs are near
        road('s'); for (let n = 0; n <= 7; n++) { const E = REVBAR, y = E.y1 - (E.y1 - E.y0) * n / 7.5, at = (on) => (n ? [rx(E.line[1], y) + (on ? 15 : 8), y + (on ? 6 : 5)] : [rx(E.bar[1], y) + 4, y + 14]), x0 = Math.floor(at(0)[0]) - 1, y0 = Math.floor(y) - 9 + (n ? 0 : 9), draw = (on) => (c) => { road('s'); txt(c, String(n), ...at(on), on ? 17 : 13, on ? '#ffffff' : GREY, { b: on }); }; part['n0_' + n] = [x0, y0, 24, 18, draw(0)]; part['n1_' + n] = [x0, y0, 24, 18, draw(1)]; }
        part.a = [10, 140, 110, 22, (c) => { txt(c, 'A', 12, 157, 20, COL.white, { b: 1 }); txt(c, '렌더러', 34, 156, 15, GREY, { ko: 1 }); }];
        part.b = [10, 140, 110, 22, (c) => { txt(c, 'B', 12, 157, 20, COL.white, { b: 1 }); txt(c, '25ms', 34, 156, 15, GREY, { ko: 1 }); }];
        part.moving = [400, 10, 152, 24, (c) => txt(c, 'HUD 시험 (주행 중)', R, 27, 15, GREY, { ko: 1, a: 'right' })];
        // the page with real values: only what is known is drawn, so its stills come one by one
        part.real_c = [396, 44, 166, 172, (c) => { road('c'); ecoTicks(c); }]; part.real_s = [226, 184, 300, 90, (c) => { road('s'); forceTicks(c); }];
        part.mode_s = [452, 50, 104, 22, (c) => txt(c, 'SPORT', R, 66, 15, GREY, { a: 'right' })]; part.mode_p = [452, 50, 104, 22, (c) => txt(c, 'SPORT+', R, 66, 15, GREY, { a: 'right' })];
        part.degc = [148, 202, 28, 20, (c) => txt(c, '°C', 172, 218, 13, GREY, { a: 'right' })]; part.tri = [0, 0, 11, 12, (c) => poly(c, [[1, 6], [10, 1], [10, 11]], GREY)];
        ['c', 's'].forEach((m) => [['on', { on: 1 }, 4], ['over', { on: 1, over: 1 }, 4], ['wait', { on: 0 }, 1]].forEach(([n, a, top]) => { for (let g = 1; g <= top; g++) part[`gap_${n}${g}_${m}`] = [300, m === 'c' ? 92 : 70, 72, 54, (c) => { road(m); accRoad(c, { set: '', gap: g, ...a }); }]; }));
        // two sheets: what the page with real values needs (small: cluster-render's 16 MB are shared by all apps, and it counts these twice), and what only the made-up pages do
        const sheetOf = (names, W) => { const at = {}, shelves = []; let x = 0, y = 0, row = 0;
        names.forEach((k) => { const q = part[k]; if (x + q[2] > W) { x = 0; y += row + 2; row = 0; } at[k] = { x, y, w: q[2], h: q[3], to: [q[0], q[1]] }; shelves.push([k, box(q[2], q[3], (c) => { c.translate(-q[0], -q[1]); q[4](c); })]); x += q[2] + 2; row = Math.max(row, q[3]); });
        const H = y + row, all = new Uint8Array(W * H * 4); shelves.forEach(([k, d]) => { const a = at[k]; for (let j = 0; j < a.h; j++) all.set(d.subarray(j * a.w * 4, (j + 1) * a.w * 4), ((a.y + j) * W + a.x) * 4); });
        return { W, H, at, all }; }, REAL = /^(own_|turn_|lit_|real_|mode_|gap_|bat_|n[01]_|degc$|tri$|moving$)/, tall = (a, b) => part[b][3] - part[a][3];
        const one = sheetOf(Object.keys(part).filter((k) => REAL.test(k)).sort(tall), 480), two = sheetOf(Object.keys(part).filter((k) => !REAL.test(k)), 1128); Object.keys(two.at).forEach((k) => { two.at[k].demo = 1; });
        // the numbers that change: coverage glyphs at the size they are drawn
        const fonts = {};
        [['nav', 35, '0123456789'], ['cam', 24, '0123456789'], ['eco', 28, '0123456789.—'], ['gear', 44, 'SMDPRN123456789'], ['clock', 21, '0123456789:'], ['out', 20, '0123456789.-', 800], ['avg', 16, 'Ø0123456789.', 800], ['acc', 20.5, '0123456789']].forEach(([k, sz, chars, thin]) => {
            const m = cv(8, 8).getContext('2d'), P = 4, asc = Math.ceil(sz * .95), line = asc + Math.ceil(sz * .35); m.font = `${thin || 900} ${sz * 16}px SE`;
            fonts[k] = { line, ascent: asc, glyphs: Array.from(chars).map((ch) => {
                const adv = m.measureText(ch).width / 16 + (ch === 'Ø' ? 4 : 0), w = Math.ceil(adv) + 2 * P, d = box(w, line, (c) => txt(c, ch, P, asc, sz, '#fff', { b: !thin })); let a = w, b = line, e = -1, f = -1;
                for (let j = 0; j < line; j++) for (let i = 0; i < w; i++) if (d[(j * w + i) * 4 + 3]) { a = Math.min(a, i); e = Math.max(e, i); b = Math.min(b, j); f = Math.max(f, j); }
                const gw = e - a + 1, gh = f - b + 1, px = new Uint8Array(gw * gh); for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) px[j * gw + i] = d[((b + j) * w + a + i) * 4 + 3];
                return { code: ch.codePointAt(0), w: gw, h: gh, left: a - P, top: b, advance: Math.round(adv), px: b64(px) }; }) };
        });
        // the edge test: rectangles 10 px apart round the 562 x 280 the windscreen should show
        const g = cv(800, 480), c = g.getContext('2d'), E = [[-20, '#ff4d4d', '빨강'], [-10, '#ff9a1f', '주황'], [0, '#ffffff', '흰색'], [10, '#3fd6ff', '하늘'], [20, '#3ddc84', '초록'], [30, '#ff6bd6', '분홍']];
        E.forEach(([d, col]) => { c.strokeStyle = col; c.lineWidth = 2; c.strokeRect(119 + d + 1, 100 + d + 1, 562 - 2 * d - 2, 280 - 2 * d - 2); });
        c.translate(119, 100); c.strokeStyle = '#8fa3bf'; c.lineWidth = 2; c.beginPath(); c.arc(398, 140, 46, 0, 7); c.moveTo(398, 86); c.lineTo(398, 194); c.moveTo(344, 140); c.lineTo(452, 140); c.stroke();
        txt(c, '가장 바깥에 보이는 색은?', 398, 62, 17, COL.white, { ko: 1, a: 'center' });
        E.forEach(([d, col, n], i) => { const x = 262 + (i % 3) * 90, y = 214 + (i / 3 | 0) * 22; c.fillStyle = col; c.fillRect(x, y - 11, 12, 12); txt(c, n + (d ? (d < 0 ? ' 밖 ' : ' 안 ') + Math.abs(d) : ' 0'), x + 17, y, 14, COL.white, { ko: 1 }); });
        const cams = {}; ['c', 's'].forEach((m) => { road(m); cams[m] = { V, F: CAMF, top: Math.max(MODE[m].top, V + 6), bot: MODE[m].bot }; });
        return { W: one.W, H: one.H, demo: { w: two.W, h: two.H }, at: Object.assign({}, one.at, two.at), fonts, cams, px: b64(one.all), px2: b64(two.all), grid: g.toDataURL('image/png') };
    });
    const png = (s) => Buffer.from(s.split(',')[1], 'base64');
    fs.writeFileSync(path.join(OUT, 'look.json'), JSON.stringify({ w: r.W, h: r.H, demo: r.demo, at: r.at, cams: r.cams, fonts: r.fonts })); fs.writeFileSync(path.join(OUT, 'look.rgba'), Buffer.from(r.px, 'base64')); fs.writeFileSync(path.join(OUT, 'demo.rgba'), Buffer.from(r.px2, 'base64')); fs.writeFileSync(path.join(OUT, 'grid-src.png'), png(r.grid));
    fs.unlinkSync(path.join(OUT, 'look.html')); console.log('look ' + r.W + 'x' + r.H, JSON.stringify(r.cams)); await b.close();
})();
