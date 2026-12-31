'use strict';
// What shows on the road (Tesla view): the cars around, and the three warnings drawn on the road itself. On top of layout.js, which calls roadState from roadCar.
// Quiet normally (white cars, no marks); yellow = take care, red = act now, the same two colours as the rev gauge.
const CARE = '#ffc400', ACT = '#ff3b3b', CARS = {}, laneW = (y) => rx(.5, y) - rx(-.5, y);
/** Every car picture with the distance Z (m) it was rendered at and its box in the camera of carmodel.py. The road has that same camera (layout.js setRoad), so a car stands on it exactly as it was seen. */
const SEEN = {"lead-big": {"Z": 8, "box": [372.57, 128.34, 50.85, 45.1]}, "right-big": {"Z": 2.6, "box": [458.9, 158.36, 78.61, 63.51]}, "left-big": {"Z": 9, "box": [299.58, 124.33, 53.65, 42.67]}, "truck": {"Z": 34, "box": [346.0, 54.0, 33.0, 44.0]}, "farright": {"Z": 38, "box": [416.0, 71.0, 27.0, 22.0]}, "lead": {"Z": 20, "box": [379.0, 94.5, 38.0, 32.5]}, "left": {"Z": 9, "box": [294.0, 121.0, 62.0, 54.0]}, "lead-far": {"Z": 26, "box": [382.0, 84.5, 32.0, 26.5]}};
async function loadCars() { for (const n of [...Object.keys(SEEN), 'own-blink-r']) CARS[n] = await load(`../parts/${n}.png`); }
/** Another car z metres ahead (its lane is the picture's own); mirror: on the other side; glow: its warning colour. */
function other(c, n, z, glow, mirror) {
  const v = SEEN[n], r = CAMF * (D + v.Z) / (D + z), [bx, by, bw, bh] = v.box, x = (bx - CX) * r, y = V + (by - HY) * r, w = bw * r, h = bh * r;
  c.save(); c.translate(C0, 0); if (mirror) c.scale(-1, 1); c.imageSmoothingQuality = 'high'; if (glow) { c.shadowColor = glow; c.shadowBlur = 9 * c.getTransform().d; c.drawImage(CARS[n], x, y, w, h); } c.shadowColor = 'transparent'; c.drawImage(CARS[n], x, y, w, h); c.restore();
}
/** st: { lead: {z, warn}, cars: [[name, z]], cross: -1 | 1 (the line we run over), blind: {side, warn} }; warn: 1 yellow, 2 red. */
function roadState(c, st, top, bot, cw) {
  const strip = (l0, l1, y0, y1, f) => poly(c, [[rx(l0, y0), y0], [rx(l1, y0), y0], [rx(l1, y1), y1], [rx(l0, y1), y1]], f), tone = (w) => (w > 1 ? ACT : CARE), end = bot - 8;
  if (st.lead && st.lead.warn) { const y0 = yAt(st.lead.z + 2.6), k = tone(st.lead.warn), m = c.getTransform(), l = cv(c.canvas.width, c.canvas.height), q = l.getContext('2d'); q.setTransform(m);      // our lane lit between the car ahead and us, soft on every side
    for (let y = y0; y < end; y += .5) { const u = (y - y0) / (end - y0), a = Math.pow(1 - u, 1.5) * smooth(u / .05), g = q.createLinearGradient(rx(-.5, y), 0, rx(.5, y), 0), h = (v) => k + Math.round(215 * a * v).toString(16).padStart(2, '0'); for (let i = 0; i <= 10; i++) { const x = i / 10; g.addColorStop(x, h(smooth(Math.min(x, 1 - x) / .32))); } q.fillStyle = g; q.fillRect(rx(-.5, y), y, laneW(y), .5); }
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(l, 0, 0); c.restore(); }
  if (st.cross) { const s = st.cross, k = ACT, y0 = top + 12; for (let i = 0; i < 24; i++) { const a = Math.round(120 * Math.pow(1 - i / 24, 1.6)).toString(16).padStart(2, '0'), p = s * (.5 - i * .02), q = s * (.5 - (i + 1.05) * .02), g = c.createLinearGradient(0, y0, 0, bot); g.addColorStop(0, k + '00'); g.addColorStop(.35, k + a); g.addColorStop(.9, k + a); g.addColorStop(1, k + '00'); strip(Math.min(p, q), Math.max(p, q), y0, bot, g); }
    const g = c.createLinearGradient(0, y0, 0, bot); g.addColorStop(0, k + '00'); g.addColorStop(.25, k); g.addColorStop(.9, k); g.addColorStop(1, k + '00'); c.save(); c.shadowColor = k; c.shadowBlur = 8 * c.getTransform().d; strip(s * .5 - .035, s * .5 + .035, y0, bot, g); c.restore(); }
  if (st.blind) { const s = st.blind.side, k = tone(st.blind.warn), y = yAt(3.9), r = laneW(y) * .55, g = c.createRadialGradient(0, 0, 0, 0, 0, r); [[0, 'c8'], [.45, '90'], [.75, '38'], [1, '00']].forEach(([a, h]) => g.addColorStop(a, k + h)); c.save(); c.translate(rx(s, y), y); c.scale(1, .34); c.fillStyle = g; c.fillRect(-r, -r, 2 * r, 2 * r); c.restore(); }      // light on the ground under it
  const all = (st.cars || []).slice(); if (st.lead) all.push(['lead-big', st.lead.z, st.lead.warn ? tone(st.lead.warn) : null]); if (st.blind) all.push(['right-big', 2.6, tone(st.blind.warn), st.blind.side < 0]);
  all.sort((a, b) => b[1] - a[1]).forEach((v) => other(c, ...v));
}
