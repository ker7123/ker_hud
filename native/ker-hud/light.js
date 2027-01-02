// SPDX-License-Identifier: MPL-2.0
// ker-hud: which colour the traffic light ahead has, out of what the front camera reports: 'r', 'g' or '' (nothing sure).
// A message is ONE lamp of those in view, about 14 a second: ID, place, colour. Learned from the night drives of 2027-01-02 (docs/STATUS.md):
//   colour 0 red, 2 green. 1 and 3 come and go with 0 on one and the same red light; 1 without any 0 was mostly no light at all, so it counts only beside a 0.
//   3 (amber elsewhere) says nothing sure here and is left out; an arrow never came. Any other number is left out too.
//   x falls as the light comes nearer; y (middle about 122) and z (up) act like angles: both grow away from the middle as it comes nearer.
// tools/light/replay.js plays a KER Log file through this.
'use strict';
const NONE = 63, KEEP = 1500, WINDOW = 1500, SAMPLES = 60;      // ms: a lamp not reported for KEEP is gone; what the last WINDOW said decides
const MIDDLE = 122, ASIDE = 22, FAR = 135, FAST = 90;      // FAST (km/h): no traffic lights are looked for
const SHARE = 0.6, LEAST = 400, HOLD = 2000, HOLD_STILL = 4000;      // a colour is sure with this share and this much time; it then stays for HOLD without news
const num = (x) => typeof x === 'number' && isFinite(x);

function build() {
    let lamps = {}, shown = '', at = 0;
    /** One message of the camera. */
    function add(v, t) {
        if (!v || !num(v.trafficLightID) || v.trafficLightID === NONE) return; const id = v.trafficLightID, x = v.trafficLightPositionX, y = v.trafficLightPositionY, z = v.trafficLightPositionZ, c = v.trafficLightColor;
        if (![x, y, z, c].every(num)) return; let h = lamps[id] || (lamps[id] = []); const l = h[h.length - 1];
        if (l && (Math.abs(l.y - y) > 25 || t - l.t > KEEP)) h = lamps[id] = [];      // the camera gives its IDs to other lamps
        h.push({ t: t, x: x, y: y, z: z, c: c }); if (h.length > SAMPLES) h.shift();
    }
    /** Could this be the light of our road? Not beside it, not too far, not low as a car's lamps, not high as a street light. */
    const ours = (l) => l.x <= FAR && Math.abs(l.y - MIDDLE) <= ASIDE && l.z >= (l.x < 70 ? 30 : 17) && l.z <= (l.x < 45 ? 80 : 62);
    function sure(t) {
        const near = []; Object.keys(lamps).forEach((id) => { const h = lamps[id], l = h[h.length - 1]; if (!l || t - l.t > KEEP) { delete lamps[id]; return; } if (ours(l)) near.push([Math.abs(l.y - MIDDLE) * 0.5 + Math.abs(l.x - 60) * 0.1, h]); });
        let r = 0, g = 0; near.sort((a, b) => a[0] - b[0]).slice(0, 3).forEach((q) => {
            const h = q[1], red = h.slice(-8).some((l) => l.c === 0);
            h.forEach((l, i) => { const ms = Math.min(i + 1 < h.length ? h[i + 1].t : t, t) - Math.max(l.t, t - WINDOW); if (ms <= 0) return; if (l.c === 2) g += ms; else if (l.c === 0 || (l.c === 1 && red)) r += ms; });
        });
        const all = r + g; return all < LEAST ? '' : r / all >= SHARE ? 'r' : g / all >= SHARE ? 'g' : '';
    }
    return {
        add: add,
        /** The colour to show now. v: our speed, km/h */
        now: (v, t) => {
            const s = v > FAST ? '' : sure(t); if (s) { shown = s; at = t; } else if (v > FAST || t - at > (v < 3 ? HOLD_STILL : HOLD)) shown = '';
            return shown;
        }
    };
}
module.exports = { build: build };
