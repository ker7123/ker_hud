// SPDX-License-Identifier: MPL-2.0
// Naver screen reader without real screens (they show where the owner drives): a turn card painted from the learned shapes.
//   node test/naver.test.js        real screens: node tools/naver/learn.js DIR --check
'use strict';
const assert = require('assert'), N = require('../native/ker-hud/naver.js'), G = require('../native/ker-hud/naver-glyphs.json'), W = 1920, H = 720;
const b = Buffer.alloc(W * H * 4);
const px = (x, y, c) => { const i = (y * W + x) * 4; b[i] = c[2]; b[i + 1] = c[1]; b[i + 2] = c[0]; b[i + 3] = 255; };
const fill = (x0, y0, x1, y1, c) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) px(x, y, c); };
const draw = (set, c, x, y, h, col) => { const t = G[set].find((q) => q.c === c), w = Math.round(h * t.r / 10); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (+t.s[Math.floor(j * 14 / h) * 10 + Math.floor(i * 10 / w)] >= 5) px(x + i, y + j, col); return x + w; };
const WHITE = [255, 255, 255], DIM = [80, 125, 200];
const write = (s, x, y, h) => s.split('').forEach((c) => { const m = c === 'm'; x = draw('thin', c, x, m ? y + Math.round(h * 0.28) : y, m ? Math.round(h * 0.72) : h, WHITE) + 4; });

assert.strictEqual(N.read(Buffer.alloc(10)), null, 'another size');
assert.strictEqual(N.read(b), null, 'a black screen');
fill(0, 0, W, H, [50, 51, 58]); assert.strictEqual(N.read(b), null, 'a map without a card or a sign');
const S = 249;   // top of the dark strip, with a lane row above
fill(145, 36, 583, S, [3, 75, 170]); fill(145, S, 583, S + 75, [1, 48, 107]);
draw('icon', 'R', 168, S - 106, 42, WHITE); write('792m', 245, S - 101, 36); draw('icon', 'L', 172, S + 24, 30, WHITE); write('341m', 228, S + 26, 26);
draw('lane', 'S', 300, S - 185, 36, DIM); draw('lane', 'S', 340, S - 185, 36, WHITE); write('456m', 378, S - 178, 23);
const r = N.read(b);
assert.deepStrictEqual([r.turn.icon, r.turn.dist, r.next], ['R', 792, { icon: 'L', dist: 341 }]);
assert.deepStrictEqual(r.lanes.map((l) => [l.main, l.go]), [['S', false], ['S', true]]); assert.strictEqual(r.lanesDist, 456);
assert.deepStrictEqual([r.limit, r.camera, r.zone], [null, null, null], 'no sign: nothing made up');
fill(245, S - 101, 262, S - 65, WHITE);      // a character it does not know
assert.strictEqual(N.read(b), null, 'an unreadable distance is no distance');
assert.deepStrictEqual(['1.7km', '13m', '10km', '1.7m', 'km', '12345m', null].map(N.metres), [1700, 13, 10000, null, null, null, null]);
console.log('naver test: all OK');
