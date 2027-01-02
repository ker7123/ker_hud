// Draws the guidance's parts (arrows, lanes, figures, camera) with the approved mock-up's own functions. naver-draw.js puts them together in the car.
//   node tools/hud-build/bake_nav.js        (Playwright)  ->  native/ker-hud/nav.json, nav.rgba.gz
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), url = require('url'), zlib = require('zlib'), { chromium } = require('playwright');
const DESIGN = path.join(__dirname, '..', '..', 'design'), TO = path.join(__dirname, '..', '..', 'native', 'ker-hud'), TMP = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'nav-')), 'nav.html');
const SCRIPTS = ['../parts/parts.js', '../scene4base.js', '../scene4.js', '../scene5.js', 'navparts.js', 'camparts.js', 'lightparts.js', 'laneparts.js', 'signparts.js', '../layout/layout.js'];
(async () => {
    const b = await chromium.launch({ args: ['--allow-file-access-from-files'] }), p = await b.newPage(); p.on('pageerror', (e) => { console.log('ERR', e.message); process.exitCode = 1; });
    fs.writeFileSync(TMP, '<!doctype html><meta charset="utf-8"><base href="' + url.pathToFileURL(path.join(DESIGN, 'features') + path.sep) + '"><style>@font-face{font-family:SE;font-weight:900;src:url(../fonts/se-Black.woff2)}@font-face{font-family:SE;font-weight:800;src:url(../fonts/se-ExtraBold.woff2)}@font-face{font-family:Pre;font-weight:700;src:url(../fonts/Pretendard-Bold.woff2)}</style>' + SCRIPTS.map((s) => '<script src="' + s + '"></script>').join(''));
    await p.goto(url.pathToFileURL(TMP).href);
    const r = await p.evaluate(async () => {
        await Promise.all(['900 20px SE', '800 20px SE', '700 20px Pre'].map((f) => document.fonts.load(f, '가A1'))); await document.fonts.ready; const K = 8;
        const box = (w, h, draw) => {      // as bake_look.js
            const q = cv(w * K, h * K), c = q.getContext('2d', { willReadFrequently: true }); c.scale(K, K); draw(c); const d = c.getImageData(0, 0, w * K, h * K).data, o = new Uint8Array(w * h * 4);
            for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let R = 0, G = 0, B = 0, A = 0; for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const n = ((y * K + j) * w * K + x * K + i) * 4, a = d[n + 3]; R += d[n] * a; G += d[n + 1] * a; B += d[n + 2] * a; A += a; } const n = (y * w + x) * 4; if (A) { o[n] = R / A; o[n + 1] = G / A; o[n + 2] = B / A; o[n + 3] = A / K / K; } }
            return o;
        };
        const at = {}, parts = []; let x = 0, y = 0, row = 0; const W = 1024;
        /** name: [x, y] where its left top stands from the point it is drawn at; adv: how far the next character is */
        const add = (name, ox, oy, w, h, draw, adv) => { if (x + w > W) { x = 0; y += row; row = 0; } at[name] = [x, y, w, h, ox, oy].concat(adv === undefined ? [] : [Math.round(adv * 10) / 10]); parts.push([name, box(w, h, (c) => { c.translate(-ox, -oy); draw(c); })]); x += w; row = Math.max(row, h); };
        [['c', NAVBLUE], ['s', NAVRED]].forEach(([m, P]) => ['left', 'right', 'up', 'uturn', 'slightleft', 'slightright', 'forkleft', 'forkright', 'under', 'above', 'exit', 'exitleft', 'round', 'roundleft', 'split', 'tunnel', 'goal'].forEach((k) => { add('turn_' + m + '_' + k, 0, 0, 94, 100, (c) => navSign(c, k, P)); add('next_' + m + '_' + k, 55, 134, 48, 52, (c) => { const q = .47; c.translate(63 - 12 * q, 160 - 50 * q); c.scale(q, q); navSign(c, k, P); }); }));
        add('cam_0', 4, 94, 50, 40, (c) => camSign(c, 12, 104, CAMOK)); add('cam_1', 4, 94, 50, 40, (c) => camSign(c, 12, 104, CAMOVER));
        for (let v = 10; v <= 130; v += 10) [0, 1].forEach((o) => add('sign' + o + '_' + v, 38, 224, 48, 48, (c) => limitSign(c, String(v), !!o)));
        // figures and units: drawn at (0, 0) = pen and baseline
        const figs = (key, sz, col, chars) => chars.forEach((s) => { const m = cv(8, 8).getContext('2d'); m.font = `900 ${sz * 16}px SE`; const w = m.measureText(s).width / 16; add(key + s, -3, -Math.ceil(sz * .9), Math.ceil(w) + 6, Math.ceil(sz * 1.05), (c) => txt(c, s, 0, 0, sz, col, { b: 1 }), w); });
        const N = '0123456789.'.split(''), U = ['m', 'km']; figs('d', 35, COL.white, N); figs('du', 22, GREY, U); figs('n', 27, COL.white, N); figs('nu', 17, GREY, U);
        [[0, COL.white, GREY], [1, CAMOVER.text, CAMOVER.text]].forEach(([o, a, u]) => { figs('k' + o, 24, a, N); figs('ku' + o, 15, u, U); figs('a' + o, 23, a, N); figs('z' + o, 21, a, N); figs('zu' + o, 13, u, U); });
        const word = (key, s, sz) => { const m = cv(8, 8).getContext('2d'); m.font = `700 ${sz}px Pre`; const w = m.measureText(s).width; add(key, -2, -sz, Math.ceil(w) + 5, sz + 6, (c) => txt(c, s, 0, 0, sz, GREY, { ko: 1 }), w); }; word('then', '이어서', 16); word('mean', '평균', 14);
        // lanes: every size a row of 1 to 8 lanes needs; arrows by their ways and the one to take
        const widths = {}; for (let n = 1; n <= 8; n++) widths[LANEW(n)] = 1;
        Object.keys(widths).map(Number).forEach((w) => { const sz = Math.min(30, w - 4); add('bar0_' + w, 0, 255, w, 20, (c) => { c.fillStyle = TRACK; c.fillRect(1, 263, w - 2, 4); }); add('bar1_' + w, -8, 255, w + 16, 20, (c) => glowing(c, () => { c.fillStyle = '#ffffff'; c.fillRect(1, 263, w - 2, 4); }));
            ['l', 'u', 'r', 'b', 'lu', 'ur', 'lr', 'lur'].forEach((ways) => [''].concat(ways.split('')).forEach((lit) => add('lane' + sz + '_' + ways + '_' + lit, -2, -2, sz + 4, sz + 4, (c) => laneArrow(c, ways, lit, 0, 0, sz, '#ffffff', OFF)))); });
        // road names as text, for the turn that comes as a signal: every Hangul syllable, half a byte a pixel, in cells of CW x CH
        const CW = 28, CH = 34, chars = []; for (let i = 32; i < 127; i++) chars.push(i); [0xb7, 0x2026, 0x2192, 0x3131].forEach((i) => chars.push(i)); for (let i = 0xac00; i <= 0xd7a3; i++) chars.push(i);
        const ink = new Uint8Array(chars.length * CW * CH / 2), adv = [], fc = cv(CW * 4, CH * 4), f = fc.getContext('2d', { willReadFrequently: true }); f.font = '700 104px Pre'; f.fillStyle = '#fff'; f.textBaseline = 'alphabetic';
        chars.forEach((u, n) => { const s = String.fromCharCode(u); f.clearRect(0, 0, CW * 4, CH * 4); f.fillText(s, 4, 104); adv.push(Math.round(f.measureText(s).width / 4 * 10)); const d = f.getImageData(0, 0, CW * 4, CH * 4).data;
            for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) { let a = 0; for (let v = 0; v < 4; v++) for (let w = 0; w < 4; w++) a += d[((j * 4 + v) * CW * 4 + i * 4 + w) * 4 + 3]; const q = Math.round(a / 16 / 17), k = n * CW * CH + j * CW + i; ink[k >> 1] |= k & 1 ? q : q << 4; } });
        let fs_ = ''; for (let i = 0; i < ink.length; i += 32768) fs_ += String.fromCharCode.apply(null, ink.subarray(i, i + 32768)); const same = adv.slice(99).every((a) => a === adv[99]);
        const H = y + row, all = new Uint8Array(W * H * 4); parts.forEach(([k, d]) => { const a = at[k]; for (let j = 0; j < a[3]; j++) all.set(d.subarray(j * a[2] * 4, (j + 1) * a[2] * 4), ((a[1] + j) * W + a[0]) * 4); });
        let s = ''; for (let i = 0; i < all.length; i += 32768) s += String.fromCharCode.apply(null, all.subarray(i, i + 32768)); return { w: W, h: H, at, px: btoa(s), ink: btoa(fs_), font: { w: CW, h: CH, chars: chars.slice(0, 99), adv: adv.slice(0, 99), hangul: same ? adv[99] : null } };
    });
    fs.writeFileSync(path.join(TO, 'nav.json'), JSON.stringify({ w: r.w, h: r.h, at: r.at, font: r.font })); const z = zlib.gzipSync(Buffer.from(r.px, 'base64'), { level: 9 }); fs.writeFileSync(path.join(TO, 'nav.rgba.gz'), z); const zf = zlib.gzipSync(Buffer.from(r.ink, 'base64'), { level: 9 }); fs.writeFileSync(path.join(TO, 'road.ink.gz'), zf); console.log('road names ' + (zf.length / 1024 | 0) + ' KB, Hangul advance ' + r.font.hangul); console.log('nav ' + r.w + 'x' + r.h + ', ' + Object.keys(r.at).length + ' parts, ' + (z.length / 1024 | 0) + ' KB'); await b.close();
})();
