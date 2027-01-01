// SPDX-License-Identifier: MPL-2.0
// Naver screen reader without real screens (they show where the owner drives): a turn card painted from the learned shapes.
//   node test/naver.test.js        real screens: node tools/naver/learn.js DIR --check
'use strict';
const assert = require('assert'), N = require('../native/ker-hud/naver.js');
const P = require('./paint.js'), b = P.empty, S = P.S;

assert.strictEqual(N.read(Buffer.alloc(10)), null, 'another size');
assert.strictEqual(N.read(b), null, 'a black screen');
P.map(); assert.strictEqual(N.read(b), null, 'a map without a card or a sign');
P.card({ icon: 'R', dist: '792m', next: 'L', nextDist: '341m' });
const r = N.read(b);
assert.deepStrictEqual([r.turn.icon, r.turn.dist, r.next.icon, r.next.dist], ['R', 792, 'L', 341]);
assert.deepStrictEqual(r.lanes.map((l) => [l.main, l.go]), [['S', false], ['S', true]]); assert.strictEqual(r.lanesDist, 456);
assert.deepStrictEqual([r.limit, r.camera, r.zone], [null, null, null], 'no sign: nothing made up');
P.sign(50); { const q = N.read(b); assert.deepStrictEqual([q.limit, q.camera, q.zone], [50, null, null], 'a plain sign'); } P.map(); P.card({ icon: 'R', dist: '792m', next: 'L', nextDist: '341m' });
P.fill(245, S - 101, 262, S - 65, P.WHITE);      // a character it does not know
assert.strictEqual(N.read(b), null, 'an unreadable distance is no distance');
assert.deepStrictEqual(['1.7km', '13m', '10km', '1.7m', 'km', '12345m', null].map(N.metres), [1700, 13, 10000, null, null, null, null]);
console.log('naver test: all OK');
