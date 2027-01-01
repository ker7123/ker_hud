// SPDX-License-Identifier: MPL-2.0
// Puts what naver.js read into the approved guidance pictures, from the baked parts (nav.json, nav.rgba: tools/hud-build/bake_nav.js). Node 8.
//   block: 240 x 184 at (0, 0): the turn, the camera or the average speed zone, the turn after the next. lanes: 216 x 48 at (228, 224). sign: the speed limit, 48 x 48 at (38, 224).
// Gauges are not in here: view.js draws them, they move between two screens.
'use strict';
const BLOCK = { x: 0, y: 0, w: 240, h: 184 }, LANES = { x: 228, y: 224, w: 216, h: 48 }, SIGN = { x: 38, y: 224, w: 48, h: 48 }, C0 = 336;
// Naver's picture -> ours
const KIND = { R: 'right', L: 'left', SR: 'slightright', KL: 'forkleft', UND: 'under', UNDR: 'forkright', SPLIT: 'split', TUN: 'tunnel', D: 'goal' }, TINT = { c: [138, 204, 255], s: [255, 179, 161] };      // a picture we have none for: Naver's, in the mode's colour
const WAY = { S: 'u', R: 'r', L: 'l', UL: 'l', T: 'u', O: 'u', BUS: 'u', s: 'u', r: 'r', l: 'l' };

function build(A, px) {
    const at = A.at;
    const canvas = (b) => ({ b: b, d: Buffer.alloc(b.w * b.h * 4) });
    function blend(c, x, y, r, g, b, a) {      // straight alpha over straight alpha
        if (x < 0 || y < 0 || x >= c.b.w || y >= c.b.h || a <= 0) return; const i = (y * c.b.w + x) * 4, d = c.d, o = d[i + 3], k = o * (255 - a) / 255, t = a + k;
        d[i] = (r * a + d[i] * k) / t; d[i + 1] = (g * a + d[i + 1] * k) / t; d[i + 2] = (b * a + d[i + 2] * k) / t; d[i + 3] = t;
    }
    /** a part at the pen (x, y), in the mock-up's co-ordinates; returns how far the pen goes */
    function put(c, name, x, y, tint) {
        const p = at[name]; if (!p) return 0; const X = Math.round(x) + p[4] - c.b.x, Y = Math.round(y) + p[5] - c.b.y;
        for (let j = 0; j < p[3]; j++) for (let i = 0; i < p[2]; i++) { const s = ((p[1] + j) * A.w + p[0] + i) * 4; if (!px[s + 3]) continue; const k = tint && px[s] > 190 ? tint : null; blend(c, X + i, Y + j, k ? px[s] * k[0] / 255 : px[s], k ? px[s + 1] * k[1] / 255 : px[s + 1], k ? px[s + 2] * k[2] / 255 : px[s + 2], px[s + 3]); }      // tint: only what is lit
        return p[6] || 0;
    }
    const wide = (key, s) => s.split('').reduce((w, q) => w + at[key + q][6], 0), write = (c, key, s, x, y) => s.split('').forEach((q) => { x += put(c, key + q, x, y); });
    /** 1700 -> ['1.7', 'km'], as Naver writes it */
    const metres = (m) => (m < 1000 ? [String(m), 'm'] : [String(m / 1000), 'km']);
    /** a cut from the screen, w x h in at most W x H at (x, y): { w, h, rgba } */
    function cut(c, q, x, y, W, H, mid, tint) {
        const k = Math.min(W / q.w, H / q.h), w = Math.max(1, Math.round(q.w * k)), h = Math.max(1, Math.round(q.h * k)), d = q.rgba; x += mid ? Math.round((W - w) / 2) : 0; y += Math.round((H - h) / 2);
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {      // the mean of what each pixel covers, or between the four nearest when it is made larger
            let r = 0, g = 0, b = 0, a = 0, n = 0; const x0 = i / k, x1 = (i + 1) / k, y0 = j / k, y1 = (j + 1) / k;
            for (let v = Math.floor(y0); v < y1 && v < q.h; v++) for (let u = Math.floor(x0); u < x1 && u < q.w; u++) { const f = (Math.min(x1, u + 1) - Math.max(x0, u)) * (Math.min(y1, v + 1) - Math.max(y0, v)), s = (v * q.w + u) * 4, e = d[s + 3] * f; r += d[s] * e; g += d[s + 1] * e; b += d[s + 2] * e; a += e; n += f; }
            if (a) { const z = tint ? tint.map((v) => v / 244) : [1, 1, 1]; blend(c, x + i - c.b.x, y + j - c.b.y, r / a * z[0], g / a * z[1], b / a * z[2], a / n); }
        }
    }
    /** r: naver.read()'s answer with cuts { icon, next, road }; mode 'c' or 's'; over: faster than allowed (the average in a zone) */
    function block(r, mode, over) {
        const c = canvas(BLOCK), t = r.turn, n = r.next, o = over ? 1 : 0, cuts = r.cuts || {};
        if (t) {
            if (KIND[t.icon]) put(c, 'turn_' + mode + '_' + KIND[t.icon], 0, 0); else if (cuts.icon) cut(c, cuts.icon, 12, 14, 70, 72, 1, TINT[mode]);
            if (cuts.road) cut(c, cuts.road, 114, 12, 122, 27); const d = metres(t.dist); write(c, 'd', d[0], 113, 88); put(c, 'du' + d[1], 113 + wide('d', d[0]) + 6, 88);
        }
        if (r.zone && r.zone.left !== null) {
            put(c, 'cam_' + o, 0, 0); put(c, 'mean', 54, 116); if (r.zone.avg !== null) write(c, 'a' + o, String(r.zone.avg), 84, 117);
            const d = metres(r.zone.left), x = 217 - wide('z' + o, d[0]) - 3.6 - at['zu' + o + d[1]][6]; write(c, 'z' + o, d[0], x, 117); put(c, 'zu' + o + d[1], x + wide('z' + o, d[0]) + 3.6, 117);
        } else if (r.camera) { put(c, 'cam_' + o, 0, 0); const d = metres(r.camera.dist); write(c, 'k' + o, d[0], 54, 117); put(c, 'ku' + o + d[1], 54 + wide('k' + o, d[0]) + 4, 117); }
        if (t && n) { put(c, 'then', 12, 166); if (KIND[n.icon]) put(c, 'next_' + mode + '_' + KIND[n.icon], 0, 0); else if (cuts.next) cut(c, cuts.next, 62, 143, 34, 34, 1, TINT[mode]); const d = metres(n.dist); write(c, 'n', d[0], 107, 170); put(c, 'nu' + d[1], 107 + wide('n', d[0]) + 5, 170); }
        return c.d;
    }
    /** The line painted on Korean roads to follow, pink or green, as Naver colours the lane's arrow (the user's choice: only the lane takes it). Its light blue is no painted line: white. */
    const guideOf = (q) => (!Array.isArray(q) ? null : q[0] > 170 && q[0] - q[1] > 50 ? [255, 120, 175] : q[1] > 120 && q[1] - q[0] > 70 && q[1] - q[2] > 30 ? [47, 224, 127] : null);
    function lanes(L) {
        const c = canvas(LANES), n = Math.min(8, L.length), w = Math.min(44, Math.floor(208 / n)), sz = Math.min(30, w - 4), x0 = Math.round(C0 - n * w / 2);
        const order = (s) => 'lurb'.split('').filter((q) => s.indexOf(q) >= 0).join('').replace('urb', 'ur');
        for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) {
            const l = L[i], x = x0 + i * w; if (pass) { if (l.go) put(c, 'bar1_' + w, x, 0, guideOf(l.color)); continue; } put(c, 'bar0_' + w, x, 0);
            const m = WAY[l.main], a = WAY[l.also] || ''; if (!m) continue; const ways = order(m + a), lit = l.go ? m[0] : ''; put(c, 'lane' + sz + '_' + ways + '_' + lit, x + (w - sz) / 2, 243 - sz / 2, l.go ? guideOf(l.color) : null);
        }
        return c.d;
    }
    /** over: we are faster than it: its figures are red */
    function sign(limit, over) { const c = canvas(SIGN); put(c, 'sign' + (over ? 1 : 0) + '_' + limit, 0, 0); return c.d; }
    return { block: block, lanes: lanes, sign: sign, guideOf: guideOf };
}
/** Pictures cut off the screen for what we do not draw ourselves: the road's name, a turn picture without one of our own. Straight alpha, without the card's blue. */
function cuts(buf, r, box) {
    const W = 1920, white = (q, grey) => {      // light on blue: how far red is from the card's
        const o = Buffer.alloc(q.w * q.h * 4); for (let y = 0; y < q.h; y++) for (let x = 0; x < q.w; x++) { const s = ((q.y + y) * W + q.x + x) * 4, d = (y * q.w + x) * 4, a = Math.max(0, Math.min(255, (buf[s + 2] - 14) * 255 / (grey ? 190 : 225))); o[d] = o[d + 1] = o[d + 2] = 244; o[d + 3] = a; } return { w: q.w, h: q.h, rgba: o };
    }, out = {};
    if (r.turn && r.turn.road) { const q = r.turn.road; out.road = white({ x: q.x, y: q.y, w: Math.min(q.w, 420), h: q.h }, true); }
    if (r.turn && !KIND[r.turn.icon] && r.turn.pic) out.icon = white(r.turn.pic); if (r.next && !KIND[r.next.icon] && r.next.pic) out.next = white(r.next.pic);
    return out;
}
module.exports = { build: build, cuts: cuts, BLOCK: BLOCK, LANES: LANES };
