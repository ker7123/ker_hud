// Plays a KER Log file (1.10.0 or later) through native/ker-hud/light.js and prints, for each stop, what the HUD would have shown, and each red while driving.
//   node tools/light/replay.js drive-....jsonl
// The log has a lamp only when something about it changed, the car sends it all the time: here the last one is said again every 0.3 s, for 12 s while the car stands, 1 s while it moves.
'use strict';
const fs = require('fs'), L = require('../../native/ker-hud/light.js').build(), E = [], V = [];
fs.readFileSync(process.argv[2], 'utf8').split('\n').forEach((l) => { let o; try { o = JSON.parse(l); } catch (e) { return; } if (o.k !== 'v') return; if (o.s === 'TLight.light' && o.v) E.push([o.t, o.v]); if (o.s === 'Speed.vehicleSpeed') V.push([o.t, o.v.speedVehicleCentreOfGravity / 64]); });
if (!E.length) { console.log('no traffic light in this file'); process.exit(0); }
const out = [], last = {}; let e = 0, s = 0;
for (let t = E[0][0]; t < E[E.length - 1][0] + 15000; t += 50) {
    while (s + 1 < V.length && V[s + 1][0] <= t) s++; const v = V.length ? V[s][1] : 0;
    while (e < E.length && E[e][0] <= t) { last[E[e][1].id] = { v: E[e][1], at: E[e][0], said: 0 }; e++; }
    Object.keys(last).forEach((id) => { const q = last[id]; if (t - q.at > (v < 1 ? 12000 : 1000)) { delete last[id]; return; } if (t - q.said < 300) return; q.said = t; L.add({ trafficLightID: +id, trafficLightPositionX: q.v.x, trafficLightPositionY: q.v.y, trafficLightPositionZ: q.v.z, trafficLightColor: q.v.color }, t); });
    if (t % 200 < 50) out.push([t / 1000, v, L.now(v, t)]);
}
const runs = (a) => a.reduce((r, q) => { if (!r.length || r[r.length - 1][1] !== q[2]) r.push([q[0], q[2]]); return r; }, []).map((q) => q[0].toFixed(0) + (q[1] || '-')).join(' ');
for (let i = 0; i < out.length; i++) { if (out[i][1] >= 1) continue; let j = i; while (j < out.length && out[j][1] < 1) j++; if (j - i > 20 && j < out.length) console.log('stood ' + out[i][0].toFixed(0) + '-' + out[j][0].toFixed(0) + ': ' + runs(out.slice(Math.max(0, i - 15), j + 20))); i = j; }
let n = 0, changes = 0; for (let i = 0; i < out.length; i++) { if (i && out[i][2] !== out[i - 1][2]) changes++; if (out[i][2] !== 'r' || out[i][1] <= 25) continue; let j = i; while (j < out.length && out[j][2] === 'r' && out[j][1] > 25) j++; const low = Math.min.apply(null, out.slice(i, i + 60).map((q) => q[1])); n++; console.log('red at ' + out[i][0].toFixed(0) + ' s, ' + out[i][1].toFixed(0) + ' km/h, for ' + ((j - i) * 0.2).toFixed(1) + ' s' + (low < 12 ? ', then slow or standing' : ', NOT followed by a stop (' + low.toFixed(0) + ' km/h)')); i = j; }
console.log(changes + ' changes of the picture in ' + ((out.length * 0.2) / 60).toFixed(0) + ' min');
