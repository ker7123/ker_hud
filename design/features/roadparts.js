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
/** A bow through three points, thick in the middle and pointed at its ends, with a glow. */
function bow(c, [p0, p1, p2], wide, col) {
  const L = [], O = [], n = 28; for (let i = 0; i <= n; i++) { const u = i / n, v = 1 - u, q = (a) => v * v * p0[a] + 2 * v * u * p1[a] + u * u * p2[a], dx = 2 * v * (p1[0] - p0[0]) + 2 * u * (p2[0] - p1[0]), dy = 2 * v * (p1[1] - p0[1]) + 2 * u * (p2[1] - p1[1]), m = Math.hypot(dx, dy), w = wide / 2 * Math.pow(Math.sin(Math.PI * (.04 + .92 * u)), .6); L.push([q(0) - dy / m * w, q(1) + dx / m * w]); O.unshift([q(0) + dy / m * w, q(1) - dx / m * w]); }
  c.save(); c.shadowColor = col; c.shadowBlur = 8 * c.getTransform().d; poly(c, L.concat(O), col); c.shadowColor = 'transparent'; poly(c, L.concat(O), col); c.restore();
}
/** The car in the blind spot: beside and behind us (its rear BZ metres from our rear), so only its front part shows and goes out downwards with the lane lines.
 *  Its warning: waves from our corner, and its own outline glowing, but only round the corner towards us. */
const BZ = -2.1;
function blindCar(c, o, bot, col) {
  const v = SEEN['right-big'], r = CAMF * (D + v.Z) / (D + BZ), [bx, by, bw, bh] = v.box, x = (bx - CX) * r - 7 * CAMF / .762, y = V + (by - HY) * r, w = bw * r * .94, h = bh * r * .94, m = c.getTransform(), layer = () => { const q = cv(c.canvas.width, c.canvas.height).getContext('2d'); q.setTransform(m); q.translate(C0, 0); if (o.side < 0) q.scale(-1, 1); q.imageSmoothingQuality = 'high'; return q; }, put = (q) => { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(q.canvas, 0, 0); c.restore(); };
  if (o.warn) { const q = layer(); q.shadowColor = col; [13, 8, 4].forEach((b) => { q.shadowBlur = b * m.d; q.drawImage(CARS['right-big'], x, y, w, h); }); q.shadowColor = 'transparent';
    const R = w * .5, g = q.createRadialGradient(0, 0, 0, 0, 0, R); [[0, 1], [.5, 1], [.78, .45], [1, 0]].forEach(([a, k]) => g.addColorStop(a, `rgba(0,0,0,${k})`)); q.globalCompositeOperation = 'destination-in'; q.translate(x + w * .1, y + h * .06); q.fillStyle = g; q.fillRect(-VW, -VH, 2 * VW, 2 * VH); q.translate(-x - w * .1, -y - h * .06); const f = q.createLinearGradient(0, y + h * .2, 0, bot - 6); f.addColorStop(0, '#000'); f.addColorStop(1, '#0000'); q.fillStyle = f; q.fillRect(-VW, -VH, 2 * VW, 3 * VH); put(q); }
  const q = layer(); q.drawImage(CARS['right-big'], x, y, w, h); q.globalCompositeOperation = 'source-atop'; const g = q.createLinearGradient(0, y + h * .12, 0, bot - 3); [[0, 0], [.4, .22], [.72, .7], [1, 1]].forEach(([a, k]) => g.addColorStop(a, `rgba(0,0,0,${k})`)); q.fillStyle = g; q.fillRect(-VW, 0, 2 * VW, VH); put(q);      // into the dark, not see-through: the lines stay hidden behind it
  if (!o.warn) return;
  c.save(); c.translate(C0, 0); if (o.side < 0) c.scale(-1, 1); const cx = 25 * CAMF / .762, cy = bot - 26, a = .75, e = 1 / Math.cos(a);
  [9, 15, 21].forEach((R) => bow(c, [[cx + R * Math.cos(a), cy - R * Math.sin(a)], [cx + R * e, cy], [cx + R * Math.cos(a), cy + R * Math.sin(a)]], 2.8, col)); c.restore();
}
/** Cruise control on our lane, before the car: the set speed over our roof, then the four distance steps lying on the road (set ones filled, the others outlines). a: { set, gap: 1-4, on, col } */
let ACCBIG = 1;
function accRoad(c, a) {
  const col = a.on ? a.col || '#ffffff' : '#8b919a', f = CAMF / .762, lit = (P, on) => { if (on) { c.save(); c.shadowColor = col; c.shadowBlur = 1.6 * c.getTransform().d; poly(c, P, col); c.restore(); } else { c.strokeStyle = col + 'a0'; c.lineWidth = .8; c.beginPath(); P.forEach((v, k) => (k ? c.lineTo(...v) : c.moveTo(...v))); c.closePath(); c.stroke(); } };
  if (ACCBIG) { const y0 = yAt(10.2) + 1.5; for (let i = 0; i < 4; i++) { const y = y0 - (18.8 + i * 7.3) * f, h = (4.1 - i * .15) * f, w = .4 - i * .01; lit([[rx(-w, y), y], [rx(w, y), y], [rx(w, y - h), y - h], [rx(-w, y - h), y - h]], a.on && i < a.gap); } txt(c, a.set, C0, y0, 20.5 * f, col, { b: 1, a: 'center' }); return; }
  const q = (l, z) => [rx(l, yAt(z)), yAt(z)]; [14.6, 17.1, 20.2, 24].forEach((z, i) => { const z1 = z + 1.35 + i * .3; lit([q(-.36, z), q(.36, z), q(.36, z1), q(-.36, z1)], a.on && i < a.gap); });
  c.save(); c.translate(C0, yAt(10.2)); c.scale(1, .82); txt(c, a.set, 0, 0, 17 * f, col, { b: 1, a: 'center' }); c.restore();
}
/** st: { lead: {z, warn}, cars: [[name, z]], cross: -1 | 1 (the line we run over), blind: {side, warn} }; warn: 1 yellow, 2 red. */
function roadState(c, st, top, bot, cw) {
  const strip = (l0, l1, y0, y1, f) => poly(c, [[rx(l0, y0), y0], [rx(l1, y0), y0], [rx(l1, y1), y1], [rx(l0, y1), y1]], f), tone = (w) => (w > 1 ? ACT : CARE), end = bot - 8;
  if (st.lead && st.lead.warn) { const y0 = yAt(st.lead.z + 2.6), k = tone(st.lead.warn), m = c.getTransform(), l = cv(c.canvas.width, c.canvas.height), q = l.getContext('2d'); q.setTransform(m);      // our lane lit between the car ahead and us, soft on every side
    for (let y = y0; y < end; y += .5) { const u = (y - y0) / (end - y0), a = Math.pow(1 - u, 1.5) * smooth(u / .05), g = q.createLinearGradient(rx(-.5, y), 0, rx(.5, y), 0), h = (v) => k + Math.round(215 * a * v).toString(16).padStart(2, '0'); for (let i = 0; i <= 10; i++) { const x = i / 10; g.addColorStop(x, h(smooth(Math.min(x, 1 - x) / .32))); } q.fillStyle = g; q.fillRect(rx(-.5, y), y, laneW(y), .5); }
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(l, 0, 0); c.restore(); }
  if (st.cross) { const s = st.cross, k = ACT, y0 = top + 12; for (let i = 0; i < 24; i++) { const a = Math.round(120 * Math.pow(1 - i / 24, 1.6)).toString(16).padStart(2, '0'), p = s * (.5 - i * .02), q = s * (.5 - (i + 1.05) * .02), g = c.createLinearGradient(0, y0, 0, bot); g.addColorStop(0, k + '00'); g.addColorStop(.35, k + a); g.addColorStop(.9, k + a); g.addColorStop(1, k + '00'); strip(Math.min(p, q), Math.max(p, q), y0, bot, g); }
    const g = c.createLinearGradient(0, y0, 0, bot); g.addColorStop(0, k + '00'); g.addColorStop(.25, k); g.addColorStop(.9, k); g.addColorStop(1, k + '00'); c.save(); c.shadowColor = k; c.shadowBlur = 8 * c.getTransform().d; strip(s * .5 - .035, s * .5 + .035, y0, bot, g); c.restore(); }
  if (st.acc) accRoad(c, st.acc);
  const all = (st.cars || []).slice(); if (st.lead) all.push(['lead-big', st.lead.z, st.lead.warn ? tone(st.lead.warn) : null]);
  all.sort((a, b) => b[1] - a[1]).forEach((v) => other(c, ...v)); if (st.blind) blindCar(c, st.blind, bot, tone(st.blind.warn));
}
