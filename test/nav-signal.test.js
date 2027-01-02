// SPDX-License-Identifier: MPL-2.0
// Decoding of the stock views' list (native/ker-hud/nav-signal.js): names and numbers of the car's catalog, maps and plain objects.
//   node test/nav-signal.test.js
'use strict';
const assert = require('assert'), { decode } = require('../native/ker-hud/nav-signal.js');
const msg = (ev, view, plain) => { const c = { configSequenceId: 1, eventsInView: ev }, k = view || 'IC.RB.Main'; return { content: { viewsContent: plain ? { [k]: c } : new Map([[k, c]]) } }; };
const e = (kind, body, d, u, road) => ({ [kind]: Object.assign({ formattedDistance: { distance: d, unit: u, rawDistance: 0 }, description: { elements: road ? [{ text: road }, { spacer: 'SMALL' }, { text: '방면' }] : [] } }, body) });
assert.deepStrictEqual(decode(msg([e('intersection', { direction: 'RIGHT' }, '300', 'METER', '도봉로')])), { kind: 'right', dist: 300, text: '300', unit: 'm', road: '도봉로 방면' });
assert.deepStrictEqual(decode(msg([e('intersection', { direction: 9 }, '1,2', 1)], 'HUD.RB.Main', true)), { kind: 'uturn', dist: 1200, text: '1.2', unit: 'km', road: '' });
assert.strictEqual(decode(msg([{ passiveManeuver: {} }, e('branch', { branchType: 10 }, '90', 4)])).kind, 'forkright'); assert.strictEqual(decode(msg([e('roundabout', { exitNumber: 2, exitAngle: 90 }, '90', 4)])).kind, 'round'); assert.strictEqual(decode(msg([e('destinationManeuver', {}, '20', 'METER')])).kind, 'goal');
{ const t = decode(msg([e('intersection', { direction: 'LEFT' }, '', 'NONE')])); assert.deepStrictEqual([t.kind, t.dist], ['left', null], 'a turn without a distance is still a turn'); }
{ const t = decode(msg([e('somethingNew', {}, '90', 'METER', '도봉로')])); assert.deepStrictEqual([t.kind, t.dist, t.road], [null, 90, '도봉로 방면'], 'an unknown kind: no arrow made up'); }
assert.strictEqual(decode(msg([])), null); assert.strictEqual(decode(msg([], 'CID.WidgetTraffic.Segments')), undefined); [undefined, null, {}, { content: {} }, 5].forEach((x) => assert.strictEqual(decode(x), undefined));
console.log('nav-signal test: all OK');
