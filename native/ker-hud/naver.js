// SPDX-License-Identifier: MPL-2.0
// Reads Naver Map's guidance off the centre screen (Android Auto, 1920 x 720, 4 bytes a pixel): the turn card top left and the
// speed sign column. Pure code, no drawing and no car access. Node 8.
//   read(buf, { bgr: true }) -> null (no Naver guidance or sign to see) or
//   { turn: { icon, dist, road, pic }, next: { icon, dist, pic }, lanes: [{ go, color, main, also }], lanesDist, limit, camera: { kind, dist }, zone: { avg, left, sec } }
// Distances in metres. What cannot be read for sure is null: never a guess. road = where the road name's pixels are (Korean is not read), pic = where the arrow is.
// Shapes are compared with naver-glyphs.json, made from real screens by tools/naver/learn.js.
'use strict';
const W = 1920, H = 720, GX = 10, GY = 14, CARD_X = 572, TXT_X0 = 236, TXT_X1 = 575, ICON_X0 = 158, ICON_X1 = 228;
let T = null, signAt = [1127, 216];
function glyphs() { if (!T) T = require('./naver-glyphs.json'); return T; }

/* connected groups of mask pixels in a box -> [{ x0, y0, x1, y1, n, px }] sorted by x */
function groups(box, on, min) {
    const w = box.x1 - box.x0, h = box.y1 - box.y0, m = new Uint8Array(w * h), out = [], st = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(box.x0 + x, box.y0 + y)) m[y * w + x] = 1;
    for (let s = 0; s < m.length; s++) {
        if (m[s] !== 1) continue;
        const g = { x0: 1e9, y0: 1e9, x1: -1, y1: -1, n: 0, px: [] }; st.push(s); m[s] = 2;
        while (st.length) {
            const k = st.pop(), x = k % w, y = (k / w) | 0; g.n++; g.px.push(k);
            if (x < g.x0) g.x0 = x; if (x > g.x1) g.x1 = x; if (y < g.y0) g.y0 = y; if (y > g.y1) g.y1 = y;
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
                const q = Y * w + X; if (m[q] === 1) { m[q] = 2; st.push(q); }
            }
        }
        if (g.n >= (min || 4)) out.push({ x0: g.x0 + box.x0, y0: g.y0 + box.y0, x1: g.x1 + box.x0 + 1, y1: g.y1 + box.y0 + 1, n: g.n, px: g.px.map((k) => [k % w + box.x0, ((k / w) | 0) + box.y0]) });
    }
    return out.sort((a, b) => a.x0 - b.x0);
}
function join(gs) { const o = { x0: 1e9, y0: 1e9, x1: -1, y1: -1, n: 0, px: [] }; gs.forEach((g) => { o.x0 = Math.min(o.x0, g.x0); o.y0 = Math.min(o.y0, g.y0); o.x1 = Math.max(o.x1, g.x1); o.y1 = Math.max(o.y1, g.y1); o.n += g.n; o.px = o.px.concat(g.px); }); return o; }
/* a group's shape: how full each cell of a GX x GY grid over its box is (0-9), then width / height (x 10) */
function shape(g) {
    const w = g.x1 - g.x0, h = g.y1 - g.y0, c = new Float32Array(GX * GY), fx = GX / w, fy = GY / h;
    g.px.forEach((p) => {   // each pixel spread over the cells it covers
        const ax = (p[0] - g.x0) * fx, bx = ax + fx, ay = (p[1] - g.y0) * fy, by = ay + fy;
        for (let j = Math.floor(ay); j < by && j < GY; j++) for (let i = Math.floor(ax); i < bx && i < GX; i++)
            c[j * GX + i] += Math.max(0, Math.min(bx, i + 1) - Math.max(ax, i)) * Math.max(0, Math.min(by, j + 1) - Math.max(ay, j));
    });
    let s = ''; for (let i = 0; i < c.length; i++) s += Math.min(9, Math.round(c[i] * 9));
    return { s: s, r: Math.round(10 * w / h) };
}
const FAR = 0.085, CLEAR = 1.25;      // mean square difference allowed; how much worse the second best name has to be
function name(set, g) {
    const a = shape(g), best = {}; let b1 = null, d1 = 1e9, d2 = 1e9;
    (glyphs()[set] || []).forEach((t) => {
        let d = 0; for (let i = 0; i < a.s.length; i++) { const e = (a.s.charCodeAt(i) - t.s.charCodeAt(i)) / 9; d += e * e; }
        d /= a.s.length; const q = Math.abs(Math.log((a.r + 1) / (t.r + 1))); d += 0.15 * q * q;
        if (!(t.c in best) || d < best[t.c]) best[t.c] = d;
    });
    Object.keys(best).forEach((c) => { const d = best[c]; if (d < d1) { d2 = d1; d1 = d; b1 = c; } else if (d < d2) d2 = d; });
    return d1 < FAR && d2 > d1 * CLEAR ? b1 : null;
}
/* the characters of one line; `log` collects [set, group] for learn.js */
function text(set, gs, log) {
    if (!gs.length) return null;
    const h = Math.max.apply(null, gs.map((g) => g.y1 - g.y0)); let s = '', bad = false;
    gs.forEach((g) => {
        if (g.y1 - g.y0 < h * 0.3) { s += '.'; return; }
        if (log) log.push({ set: set, g: shape(g) });
        const c = name(set, g); if (c === null) bad = true; s += c === null ? '?' : c;
    });
    return bad && !log ? null : s;
}
function metres(s) { const m = s && /^(\d{1,3}(?:\.\d)?)(km|m)$/.exec(s); return !m || (m[2] === 'm' && m[1].indexOf('.') >= 0) ? null : Math.round(+m[1] * (m[2] === 'km' ? 1000 : 1)); }

function read(buf, o) {
    o = o || {}; if (!buf || buf.length !== W * H * 4) return null;
    const ri = o.bgr === false ? 0 : 2, bi = 2 - ri, log = o.log;
    const R = (x, y) => buf[(y * W + x) * 4 + ri], G = (x, y) => buf[(y * W + x) * 4 + 1], B = (x, y) => buf[(y * W + x) * 4 + bi];
    const near = (x, y, r, g, b, t) => Math.abs(R(x, y) - r) < t && Math.abs(G(x, y) - g) < t && Math.abs(B(x, y) - b) < t;
    const out = { turn: null, next: null, lanes: null, lanesDist: null, limit: null, camera: null, zone: null }, seen = log ? (log.texts = {}) : null;
    const say = (k, v) => { if (seen) seen[k] = v; };

    /* ---- turn card: bright blue, and under it a dark blue strip with the turn after the next. All is placed from the strip's top. */
    // Looked for by its look, not by fixed colours and places: a blue field, a darker blue one right under it, as wide as the card.
    let top = -1, strip = -1, DX = 0, M = [3, 75, 170]; const at = (x, y) => [R(x, y), G(x, y), B(x, y)], like = (x, y, c, t) => near(x, y, c[0], c[1], c[2], t), blue = (c) => c[2] > 90 && c[2] - c[0] > 65 && c[2] - c[1] > 35;
    card: for (let y = 110; y < 640; y++) for (let x = 200; x < 1900; x += 90) {
        if (G(x, y + 4) + 8 > G(x, y - 4) || B(x, y - 4) < 90) continue; const m = at(x, y - 4), d = at(x, y + 5), q = d[2] / m[2]; if (!blue(m) || !like(x, y - 7, m, 12) || !like(x, y + 8, d, 12) || q < 0.5 || q > 0.78 || Math.abs(d[1] / m[1] - q) > 0.12 || d[0] > m[0] + 6) continue;
        let a = x, b = x; while (a > 0 && like(a - 1, y - 4, m, 22)) a--; while (b < W - 1 && like(b + 1, y - 4, m, 22)) b++; if (b - a < 420 || b - a > 450) continue;
        M = m; DX = Math.round((a + b) / 2) - 364; if (DX + 145 < 0 || DX + 585 > W) continue; strip = y; while (like(x, strip - 1, d, 14)) strip--; while (like(x, strip, m, 14)) strip++;
        top = strip; while (top > 1 && like(CARD_X + DX, top - 1, M, 22)) top--; break card;
    }
    if (strip > 0) {
        const white = (x, y) => R(x, y) > 130, line = (y, h, x0, x1) => ({ x0: x0 + DX, x1: x1 + DX, y0: Math.max(0, strip + y - h), y1: Math.min(H, strip + y + h) });
        const icon = (box, k) => { const gs = groups(box, white, 12); if (!gs.length) return null; const g = join(gs); if (log) { log.push({ set: 'icon', g: shape(g) }); say(k, 1); } return name('icon', g) || '?'; };
        if (log) log.length = 0;
        const mark = (k, set, gs) => { const a = log ? log.length : 0, s = text(set, gs, log); if (log) say(k, { s: s, from: a, to: log.length }); return s; };
        const d = metres(mark('dist', 'thin', groups(line(-83, 27, TXT_X0, TXT_X1), white, 6)));
        const nd = metres(mark('next', 'thin', groups({ x0: 218 + DX, x1: TXT_X1 + DX, y0: strip + 16, y1: strip + 62 }, white, 5)));
        const ia = log ? log.length : 0, i1 = icon(line(-83, 30, ICON_X0, ICON_X1), 'icon1'); if (log) say('icon', { from: ia, to: log.length });
        const ib = log ? log.length : 0, i2 = icon({ x0: ICON_X0 + DX, x1: 214 + DX, y0: strip + 14, y1: strip + 64 }, 'icon2'); if (log) say('nicon', { from: ib, to: log.length });
        if (d !== null || log) {
            const rg = groups(line(-31, 22, ICON_X0, TXT_X1), (x, y) => R(x, y) > 90, 3), r = rg.length ? join(rg) : null;
            out.turn = { icon: i1, dist: d, road: r ? { x: r.x0, y: r.y0, w: r.x1 - r.x0, h: r.y1 - r.y0 } : null, pic: i1 ? { x: 168 + DX, y: strip - 111, w: 60, h: 56 } : null };
            if (nd !== null) out.next = { icon: i2, dist: nd, pic: i2 ? { x: 170 + DX, y: strip + 17, w: 44, h: 40 } : null };
        }
        if (top < strip - 145) lanes();
        function lanes() {
            const box = line(-167, 26, 150, 578), ink = (x, y) => Math.abs(R(x, y) - M[0]) + Math.abs(G(x, y) - M[1]) + Math.abs(B(x, y) - M[2]) > 75;
            const mid = strip - 167, all = groups(box, ink, 6).filter((g) => !(g.y0 > mid + 6 && g.y1 - g.y0 < 16 && g.x1 - g.x0 < 16));      // the corner marks of a widening lane
            const cols = []; all.forEach((g) => { const c = cols[cols.length - 1]; if (c && g.x0 - c.x1 <= 2) { c.gs.push(g); c.x1 = Math.max(c.x1, g.x1); } else cols.push({ x0: g.x0, x1: g.x1, gs: [g] }); });
            let t = cols.length, prev = null;      // the distance is the last run of white characters standing close together
            while (t > 0) { const c = cols[t - 1]; if (prev && prev.x0 - c.x1 > 8) break; prev = c; t--; }
            if (!t || t === cols.length) return;
            const td = groups({ x0: cols[t].x0 - 1, x1: box.x1, y0: box.y0, y1: box.y1 }, white, 5), s = mark('lanesDist', 'thin', td);
            out.lanesDist = metres(s);
            const L = cols.slice(0, t).map((c, i) => {
                const b = { x0: c.x0, x1: c.x1, y0: box.y0, y1: box.y1 };
                const lit = (x, y) => { const r = R(x, y), g = G(x, y), u = B(x, y); return Math.max(r, g) > 165 && ink(x, y); };
                const br = groups(b, lit, 12).filter((g) => g.y0 < mid), dm = groups(b, (x, y) => ink(x, y) && !lit(x, y) && !(br.length && nearLit(lit, x, y)), 14).filter((g) => br.length ? g.n > 30 : true);
                const from = log ? log.length : 0; let col = null;
                if (br.length) { let r = 0, g = 0, u = 0, n = 0; br.forEach((q) => q.px.forEach((p) => { r += R(p[0], p[1]); g += G(p[0], p[1]); u += B(p[0], p[1]); n++; })); col = [r / n | 0, g / n | 0, u / n | 0]; }
                const nm = (set, gs) => { if (!gs.length) return null; const g = join(gs); if (log) log.push({ set: set, g: shape(g) }); return name(set, g) || '?'; };
                const a = nm('lane', br), z = nm(br.length ? 'rest' : 'lane', dm); if (log) say('lane' + i, { from: from, to: log.length });
                return br.length ? { go: true, color: Math.min.apply(null, col) > 190 ? 'white' : col, main: a, also: z } : { go: false, color: null, main: z, also: null };
            });
            say('lanes', L.length);
            out.lanes = L.length && L.length <= 12 && (out.lanesDist !== null || log) ? L : null;
        }
    } else if (log) log.length = 0;

    /* ---- speed limit sign: red ring, white inside; a large one with a picture on top when a camera is ahead. Looked for, since Naver moves it when its buttons come: first where it was last, then everywhere on the right */
    let ring = -1, SIGN_X = signAt[0]; const size = (x, y) => {      // 2 = large, 1 = plain, 0 = no sign with its top at (x, y)
        if (!red(x, y) || !red(x, y + 2) || !white3(x, y + 9) || red(x, y - 2)) return 0; const both = (f, dx, dy) => f(x - dx, y + dy) && f(x + dx, y + dy);
        return both(white3, 42, 45) && both(red, 52, 55) ? 2 : both(white3, 31, 40) && both(red, 37, 40) && !both(white3, 42, 40) ? 1 : 0; };
    const centred = (x, y) => { let a = x, b = x; while (red(a - 1, y + 1)) a--; while (red(b + 1, y + 1)) b++; return b - a < 60 ? Math.round((a + b) / 2) : x; };
    find: for (const wide of [false, true]) for (let y = wide ? 60 : signAt[1] - 3; y < (wide ? 500 : signAt[1] + 4); y++) for (let x = wide ? (strip > 0 ? Math.max(60, DX + 700) : 600) : signAt[0]; x <= (wide ? (strip > 0 ? Math.min(1860, DX + 1225) : 1860) : signAt[0]); x += 4) if (x > 55 && y > 2 && red(x, y)) { const c = centred(x, y); if (size(c, y)) { ring = y; SIGN_X = c; break find; } }
    if (ring > 0) signAt = [SIGN_X, ring];
    function red(x, y) { const a = R(x, y); return a > 150 && a - G(x, y) > 105 && a - B(x, y) > 90; }
    function white3(x, y) { const a = Math.min(R(x, y), G(x, y), B(x, y)); return a > 165 && Math.max(R(x, y), G(x, y), B(x, y)) - a < 30; }
    if (ring > 0) {
        const big = size(SIGN_X, ring) === 2, cy = ring + (big ? 58 : 40), hw = big ? 40 : 29, hh = big ? 22 : 17;
        const dark = (x, y) => Math.max(R(x, y), G(x, y), B(x, y)) < 120, put = (k, set, gs) => { const a = log ? log.length : 0, s = text(set, gs, log); if (log) say(k, { s: s, from: a, to: log.length }); return s; };
        const s = put('limit', 'bold', groups({ x0: SIGN_X - hw, x1: SIGN_X + hw, y0: cy - hh, y1: cy + hh }, dark, 12));
        if (/^(\d0|1[0-3]0)$/.test(s || '') || (log && s)) out.limit = +s;
        if (big) {
            const y = ring + 104, light = (a, b) => G(a, b) > 140;
            if (red(SIGN_X - 50, y) && red(SIGN_X + 50, y)) {
                const cd = metres(put('cam', 'bold', groups({ x0: SIGN_X - 54, x1: SIGN_X + 54, y0: ring + 97, y1: ring + 130 }, light, 6)));
                let green = 0; for (let b = ring + 12; b < ring + 34; b++) for (let a = SIGN_X - 18; a < SIGN_X + 18; a++) if (G(a, b) > 120 && R(a, b) < 90) green++;
                const g = groups({ x0: SIGN_X - 50, x1: SIGN_X + 50, y0: ring + 142, y1: ring + 170 }, dark, 3), from = log ? log.length : 0; let kind = null;
                if (g.length) { const j = join(g); if (log) { log.push({ set: 'label', g: shape(j) }); say('kind', { from: from, to: log.length }); } kind = name('label', j); }
                if (cd !== null) out.camera = { kind: kind || (green > 12 ? 'signal' : 'camera'), dist: cd };
            } else if (Math.max(R(SIGN_X - 50, y), G(SIGN_X - 50, y), B(SIGN_X - 50, y)) < 70) {
                const lit = (a, b) => R(a, b) > 125, v = put('avg', 'bold', groups({ x0: SIGN_X - 50, x1: SIGN_X + 50, y0: ring + 130, y1: ring + 176 }, lit, 12));
                const lf = metres(put('left', 'bold', groups({ x0: SIGN_X - 52, x1: SIGN_X + 52, y0: ring + 225, y1: ring + 253 }, lit, 5)));
                const tm = put('time', 'bold', groups({ x0: SIGN_X - 52, x1: SIGN_X + 52, y0: ring + 263, y1: ring + 293 }, lit, 5)), m = /^(\d\d)\.+(\d\d)$/.exec(tm || '');
                if (/^\d{1,3}$/.test(v || '') || lf !== null) out.zone = { avg: /^\d{1,3}$/.test(v || '') ? +v : null, left: lf, sec: m ? +m[1] * 60 + +m[2] : null };
            }
        }
    }
    return out.turn || out.limit !== null ? out : null;
}
function nearLit(lit, x, y) { return lit(x - 1, y) || lit(x + 1, y) || lit(x, y - 1) || lit(x, y + 1) || lit(x - 2, y) || lit(x + 2, y) || lit(x, y - 2) || lit(x, y + 2); }

module.exports = { read: read, metres: metres };
