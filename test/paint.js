// SPDX-License-Identifier: MPL-2.0
// A centre screen with a Naver turn card (and a speed sign), painted from the learned shapes: no real screen is needed.
'use strict';
const G = require('../native/ker-hud/naver-glyphs.json'), W = 1920, H = 720, S = 249;   // S: top of the card's dark strip, with a lane row above
const b = Buffer.alloc(W * H * 4);
const px = (x, y, c) => { const i = (y * W + x) * 4; b[i] = c[2]; b[i + 1] = c[1]; b[i + 2] = c[0]; b[i + 3] = 255; };
const fill = (x0, y0, x1, y1, c) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) px(x, y, c); };
const draw = (set, c, x, y, h, col) => { const t = G[set].find((q) => q.c === c), w = Math.round(h * t.r / 10); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (+t.s[Math.floor(j * 14 / h) * 10 + Math.floor(i * 10 / w)] >= 5) px(x + i, y + j, col); return x + w; };
const WHITE = [255, 255, 255], DIM = [80, 125, 200];
const write = (s, x, y, h) => s.split('').forEach((c) => { const m = c === 'm'; x = draw('thin', c, x, m ? y + Math.round(h * 0.28) : y, m ? Math.round(h * 0.72) : h, WHITE) + 4; });

function map() { fill(0, 0, W, H, [50, 51, 58]); return b; }
/** o: { icon, dist, next, nextDist, cam, limit } as Naver writes them */
function card(o) {
    fill(145, 36, 583, S, [3, 75, 170]); fill(145, S, 583, S + 75, [1, 48, 107]);
    draw('icon', o.icon, 168, S - 106, 42, WHITE); write(o.dist, 245, S - 101, 36); draw('icon', o.next, 172, S + 24, 30, WHITE); write(o.nextDist, 228, S + 26, 26);
    draw('lane', 'S', 300, S - 185, 36, DIM); draw('lane', 'S', 340, S - 185, 36, WHITE); write('456m', 378, S - 178, 23); return b;
}
/** the plain speed sign: a red ring 80 across, its figures black */
function sign(v) { const X = 1127, Y = 256; for (let y = -40; y <= 40; y++) for (let x = -40; x <= 40; x++) { const d = Math.hypot(x, y); if (d <= 40) px(X + x, Y + y, d > 33 ? [235, 20, 40] : WHITE); } let x = X - 21; String(v).split('').forEach((c) => { x = draw('bold', c, x, Y - 13, 26, [10, 10, 10]) + 3; }); return b; }
/** a call over everything */
function cover() { fill(0, 0, W, H, [12, 14, 18]); return b; }
module.exports = { cover: cover, sign: sign, map: map, card: card, fill: fill, WHITE: WHITE, S: S, empty: b };
