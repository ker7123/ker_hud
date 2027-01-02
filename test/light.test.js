// native/ker-hud/light.js: which colour the traffic light ahead has. Patterns as the car's camera sent them on 2027-01-02.
//   node test/light.test.js        (the car has Node 8.16.2)
'use strict';
const assert = require('assert'), build = require('../native/ker-hud/light.js').build;
/** Sends the lamps [id, x, y, z, colour(k)] in turn, one every 70 ms, and returns what shows at the end. */
function play(L, t0, ms, v, lamps) { let s = '', k = 0; for (let t = t0; t < t0 + ms; t += 70, k++) { const l = lamps[k % lamps.length]; if (l) L.add({ trafficLightID: l[0], trafficLightPositionX: l[1], trafficLightPositionY: l[2], trafficLightPositionZ: l[3], trafficLightColor: typeof l[4] === 'function' ? l[4](Math.floor(k / lamps.length)) : l[4] }, t); s = L.now(v, t); } return s; }
const is = (what, got, want) => { assert.strictEqual(got, want, what); console.log('ok  ' + what); };
let L = build(); is('red', play(L, 0, 2000, 30, [[0, 96, 120, 40, 0]]), 'r'); is('then green', play(L, 2000, 2000, 0, [[0, 96, 120, 40, 2]]), 'g'); is('gone after a while', play(L, 4000, 4000, 30, [null]), '');
is('one short flash is not enough', play(build(), 0, 210, 30, [[0, 96, 120, 40, 0]]), '');
is('1 and 3 that come and go with 0 are red', play(build(), 0, 3000, 0, [[5, 64, 118, 52, (k) => [0, 1, 0, 3][k % 4]]]), 'r');
is('1 without any 0 is nothing', play(build(), 0, 3000, 40, [[0, 96, 117, 50, 1]]), '');
is('a car\'s lamps, low and near', play(build(), 0, 3000, 30, [[2, 44, 127, 16, 0]]), '');
is('a lamp far to the side', play(build(), 0, 3000, 30, [[2, 90, 170, 40, 0]]), '');
is('a high one, as a street light', play(build(), 0, 3000, 40, [[0, 96, 106, 97, 0]]), '');
is('none on the motorway', play(build(), 0, 3000, 110, [[0, 96, 120, 40, 0]]), '');
is('ours counts, not the side road\'s', play(build(), 0, 3000, 0, [[0, 80, 122, 45, 0], [1, 60, 165, 45, 2]]), 'r');
is('63 is no lamp', play(build(), 0, 3000, 0, [[63, 96, 120, 40, 0]]), '');
L = build(); play(L, 0, 2000, 0, [[0, 96, 120, 40, 0]]); is('standing: a gap of 3 s keeps it', play(L, 2000, 3000, 0, [null]), 'r');
