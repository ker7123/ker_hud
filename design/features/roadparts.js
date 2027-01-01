'use strict';
// What shows on the road (Tesla view): the cars around, and the three warnings drawn on the road itself. On top of layout.js, which calls roadState from roadCar.
// Quiet normally (white cars, no marks); yellow = take care, red = act now, the same two colours as the rev gauge.
const CARE = '#ffc400', ACT = '#ff3b3b', CARS = {}, laneW = (y) => rx(.5, y) - rx(-.5, y);
/** Every car picture with the distance Z (m) it was rendered at and its box in the camera of carmodel.py. The road has that same camera (layout.js setRoad), so a car stands on it exactly as it was seen. */
const SEEN = {"lead-big": {"Z": 8, "box": [372.57, 128.34, 50.85, 45.1]}, "right-big": {"Z": 2.6, "box": [458.9, 158.36, 78.61, 63.51]}, "left-big": {"Z": 9, "box": [299.58, 124.33, 53.65, 42.67]}, "truck": {"Z": 34, "box": [346.0, 54.0, 33.0, 44.0]}, "farright": {"Z": 38, "box": [416.0, 71.0, 27.0, 22.0]}, "lead": {"Z": 20, "box": [379.0, 94.5, 38.0, 32.5]}, "left": {"Z": 9, "box": [294.0, 121.0, 62.0, 54.0]}, "lead-far": {"Z": 26, "box": [382.0, 84.5, 32.0, 26.5]}};
async function loadCars() { for (const n of [...Object.keys(SEEN), 'own-blink-r', 'hands', 'hands-gap']) CARS[n] = await load(`../parts/${n}.png`); }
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
/** Cruise control on our lane, before the car: the set speed over our roof, then the four distance steps lying on the road (set ones filled, the others outlines). a: { set, gap: 1-4, on, over: 1 = the driver accelerates } */
let ACCBIG = 1;
function accRoad(c, a) {
  const col = accCol(a), f = CAMF / .762, lit = (P, on) => { if (on) { c.save(); c.shadowColor = col; c.shadowBlur = 1.6 * c.getTransform().d; poly(c, P, col); c.restore(); } else { c.strokeStyle = col + 'a0'; c.lineWidth = .8; c.beginPath(); P.forEach((v, k) => (k ? c.lineTo(...v) : c.moveTo(...v))); c.closePath(); c.stroke(); } };
  if (ACCBIG) { const y0 = yAt(10.2) + 1.5; for (let i = 0; i < 4; i++) { const y = y0 - (18.8 + i * 7.3) * f, h = (4.1 - i * .15) * f, w = .4 - i * .01; lit([[rx(-w, y), y], [rx(w, y), y], [rx(w, y - h), y - h], [rx(-w, y - h), y - h]], a.on && i < a.gap); } txt(c, a.set, C0, y0, 20.5 * f, col, { b: 1, a: 'center' }); return; }
  const q = (l, z) => [rx(l, yAt(z)), yAt(z)]; [14.6, 17.1, 20.2, 24].forEach((z, i) => { const z1 = z + 1.35 + i * .3; lit([q(-.36, z), q(.36, z), q(.36, z1), q(-.36, z1)], a.on && i < a.gap); });
  c.save(); c.translate(C0, yAt(10.2)); c.scale(1, .82); txt(c, a.set, 0, 0, 17 * f, col, { b: 1, a: 'center' }); c.restore();
}
/** Our own road sunk into the dark round what draw(c) paints, so it stands clear of cars and lines behind it. */
function sunk(c, blur, n, draw) { const m = c.getTransform(), q = cv(c.canvas.width, c.canvas.height).getContext('2d'); q.setTransform(m); draw(q); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.shadowColor = '#000'; c.shadowBlur = blur * m.d; c.shadowOffsetX = 9999; for (let i = 0; i < n; i++) c.drawImage(q.canvas, -9999, 0); c.restore(); }
/** The car cruise control follows: green corners round it (the user's choice); grey while we accelerate over it. */
function locked(c, n, z, col) {
  const v = SEEN[n], r = CAMF * (D + v.Z) / (D + z), [bx, by, bw, bh] = v.box, m = 2.5 + 2 * r, x = C0 + (bx - CX) * r - m, y = V + (by - HY) * r - m, w = bw * r + 2 * m, h = bh * r + 2 * m;
  sunk(c, 4, 3, (q) => bracket(q, x - .5, y - .5, w + 1, h + 1, '#000', 2.8)); c.save(); c.shadowColor = col; c.shadowBlur = 2.5 * c.getTransform().d; bracket(c, x, y, w, h, col, 1.8); c.restore(); return y;
}
/** The car ahead stands where the steps lie: set speed and steps go above it, small, so they never vanish while we follow. y: the corners' top. */
const ACCNEAR = 27.5;
function accAbove(c, a, y) {
  const f = CAMF / .762, col = accCol(a), w = 8.5 * f, g = 2 * f, x0 = C0 - 2 * w - 1.5 * g, yb = y - 7.5 * f, num = (q) => txt(q, a.set, C0, yb - 3 * f, 16.5 * f, col, { b: 1, a: 'center' }); sunk(c, 7, 4, (q) => { num(q); q.fillRect(x0 - 1, yb - 1, 4 * w + 3 * g + 2, 3 * f + 2); }); num(c);
  for (let i = 0; i < 4; i++) { const x = x0 + i * (w + g), on = a.on && i < a.gap; c.fillStyle = on ? col : col + '30'; c.fillRect(x, yb, w, 3 * f); if (!on) { c.strokeStyle = col + 'a0'; c.lineWidth = .7; c.strokeRect(x + .35, yb + .35, w - .7, 3 * f - .7); } }
}
/** Cruise control's colour: white; grey while waiting (steps empty) or while we accelerate over it (steps filled) (the user's choice). */
const accCol = (a) => (a.on && !a.over ? '#ffffff' : '#8b919a');
/** DRAFT, not approved: hands on the wheel, after the user's two pictures, without words: over our car their wheel, hands and triangle (parts/hands.png, the shape cut from the user's own picture), with waves;
 *  beside our lane an amber line. Urgent: all red, arrows outwards, and red hatching beside the lane. */
const HANDSC = [null, ['#ffe79a', '#fdc24a', '#f3a01c', '#ffae00'], ['#ffa39c', '#fb5550', '#f5262a', '#ff2020']];      // light, middle, deep, glow
const HANDSBOX = { k: 10, x: 51.8, y: 44.2, r: 36 };      // in the picture: pixels to one of the user's, the wheel's middle and radius
/** Beside our lane, on the road: amber lines, or red hatching. They go out just above the wheel, clear of its waves. */
function handsLane(c, level, top, bot) {
  const col = HANDSC[level][1], glow = HANDSC[level][3], y0 = top + 6, f = CAMF / .762, ye = bot - 8 - 42 * f, a = (y) => smooth((y - y0) / (bot - y0) / .35) * smooth((ye - y) / (20 * f)), hex = (v) => Math.round(255 * Math.max(0, Math.min(1, v))).toString(16).padStart(2, '0');
  const edge = (l, w) => { const g = c.createLinearGradient(0, y0, 0, bot); for (let i = 0; i <= 24; i++) g.addColorStop(i / 24, col + hex(a(y0 + (bot - y0) * i / 24))); c.save(); c.shadowColor = glow; c.shadowBlur = 6 * c.getTransform().d; for (let n = 0; n < 2; n++) poly(c, [[rx(l - w, y0), y0], [rx(l + w, y0), y0], [rx(l + w, bot), bot], [rx(l - w, bot), bot]], g); c.restore(); };
  [-1, 1].forEach((s) => { if (level === 1) { edge(s * .7, .022); return; } const l0 = .6, l1 = .84; edge(s * .87, .014);
    c.save(); c.beginPath(); [[l0, y0], [l1, y0], [l1, bot], [l0, bot]].forEach(([l, y], i) => (i ? c.lineTo(rx(s * l, y), y) : c.moveTo(rx(s * l, y), y))); c.clip();
    for (let z = -6.5; z < 60; z += 2.5) { const q = (l, v) => { const y = yAt(Math.max(v, -7.5)); return [rx(s * l, y), y]; }, ym = yAt(Math.max(-5, z + .6)); if (ym > y0 && ym < bot + 20) poly(c, [q(l0, z), q(l0, z + 1.25), q(l1, z + 2.5), q(l1, z + 1.25)], col + hex(a(Math.min(ym, bot - 1)))); } c.restore(); });
}
function handsOn(c, level, bot, cw) {
  const f = CAMF / .762, [light, mid, deep, glow] = HANDSC[level], R = 32.5 * f, x = C0, y = bot - 8 - 31 * f, far = level > 1 ? 3.5 : 2.7, T = c.getTransform().d, B = HANDSBOX, img = CARS.hands, k = R / B.r, w = img.width / B.k * k, h = img.height / B.k * k;
  const tone = (q, y0, y1) => { const g = q.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, light); g.addColorStop(.5, mid); g.addColorStop(1, deep); return g; };
  { c.save(); c.translate(x, y + R * .22); c.scale(R * far, R * 1.48); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); [[0, .94], [.5, .9], [.75, .5], [1, 0]].forEach(([a, v]) => g.addColorStop(a, `rgba(0,0,0,${v})`)); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); }      // what lies behind sinks
  c.save(); c.translate(x, y);
  // waves either side, thick in the middle and pointed; urgent: three arrows beyond them
  [1, -1].forEach((s) => { c.save(); c.scale(s, 1); [[1.66, .42, 1], [1.9, .47, .72], [2.14, .51, .45]].forEach(([r, a, v]) => { const q = R * r, t = R * .085; c.save(); c.globalAlpha = v; c.fillStyle = mid; c.shadowColor = glow; c.shadowBlur = 4 * T; c.beginPath(); c.arc(0, 0, q, -a, a); const X = q * Math.cos(a), Y = q * Math.sin(a), sag = q - X - t, r2 = (Y * Y + sag * sag) / (2 * sag), b = Math.asin(Math.min(1, Y / r2)); c.arc(X + sag - r2, 0, r2, b, -b, true); c.closePath(); c.fill(); c.restore(); });
    if (level > 1) [0, 1, 2].forEach((i) => { c.save(); c.globalAlpha = [1, .8, .55][i]; c.fillStyle = tone(c, -R * .42, R * .42); c.shadowColor = glow; c.shadowBlur = 4 * T; const X = R * (2.3 + i * .3); c.beginPath(); [[0, -.37], [.19, -.37], [.4, 0], [.19, .37], [0, .37], [.21, 0]].forEach(([a, b], n) => (n ? c.lineTo(X + R * a, R * b) : c.moveTo(X + R * a, R * b))); c.closePath(); c.fill(); c.restore(); }); c.restore(); });
  // the user's wheel, hands and triangle, in the warning's colour
  const q = cv(Math.ceil(w * T * 2), Math.ceil(h * T * 2)), g = q.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, q.width, q.height); g.globalCompositeOperation = 'source-in'; g.fillStyle = tone(g, 0, q.height); g.fillRect(0, 0, q.width, q.height);
  c.imageSmoothingQuality = 'high'; c.shadowColor = glow; c.shadowBlur = 7 * T; c.drawImage(q, -B.x * k, -B.y * k, w, h); c.shadowColor = 'transparent'; c.globalAlpha = .88; c.drawImage(CARS['hands-gap'], -B.x * k, -B.y * k, w, h); c.globalAlpha = 1; c.drawImage(q, -B.x * k, -B.y * k, w, h); c.restore();      // the gaps stay dark in the glow
}
/** st: { lead: {z, warn, lock}, cars: [[name, z]], cross: -1 | 1 (the line we run over), blind: {side, warn} }; warn: 1 yellow, 2 red. */
function roadState(c, st, top, bot, cw) {
  const strip = (l0, l1, y0, y1, f) => poly(c, [[rx(l0, y0), y0], [rx(l1, y0), y0], [rx(l1, y1), y1], [rx(l0, y1), y1]], f), tone = (w) => (w > 1 ? ACT : CARE), end = bot - 8;
  if (st.lead && st.lead.warn) { const y0 = yAt(st.lead.z + 2.6), k = tone(st.lead.warn), m = c.getTransform(), l = cv(c.canvas.width, c.canvas.height), q = l.getContext('2d'); q.setTransform(m);      // our lane lit between the car ahead and us, soft on every side
    for (let y = y0; y < end; y += .5) { const u = (y - y0) / (end - y0), a = Math.pow(1 - u, 1.5) * smooth(u / .05), g = q.createLinearGradient(rx(-.5, y), 0, rx(.5, y), 0), h = (v) => k + Math.round(215 * a * v).toString(16).padStart(2, '0'); for (let i = 0; i <= 10; i++) { const x = i / 10; g.addColorStop(x, h(smooth(Math.min(x, 1 - x) / .32))); } q.fillStyle = g; q.fillRect(rx(-.5, y), y, laneW(y), .5); }
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(l, 0, 0); c.restore(); }
  if (st.cross) { const s = st.cross, k = ACT, y0 = top + 12; for (let i = 0; i < 24; i++) { const a = Math.round(120 * Math.pow(1 - i / 24, 1.6)).toString(16).padStart(2, '0'), p = s * (.5 - i * .02), q = s * (.5 - (i + 1.05) * .02), g = c.createLinearGradient(0, y0, 0, bot); g.addColorStop(0, k + '00'); g.addColorStop(.35, k + a); g.addColorStop(.9, k + a); g.addColorStop(1, k + '00'); strip(Math.min(p, q), Math.max(p, q), y0, bot, g); }
    const g = c.createLinearGradient(0, y0, 0, bot); g.addColorStop(0, k + '00'); g.addColorStop(.25, k); g.addColorStop(.9, k); g.addColorStop(1, k + '00'); c.save(); c.shadowColor = k; c.shadowBlur = 8 * c.getTransform().d; strip(s * .5 - .035, s * .5 + .035, y0, bot, g); c.restore(); }
  if (st.hands) handsLane(c, st.hands, top, bot);
  const near = st.acc && st.lead && st.lead.z < ACCNEAR; if (st.acc && !near) accRoad(c, st.acc);
  const all = (st.cars || []).slice(); if (st.lead) all.push(['lead-big', st.lead.z, st.lead.warn ? tone(st.lead.warn) : null]);
  all.sort((a, b) => b[1] - a[1]).forEach((v) => other(c, ...v));
  if (st.lead && (st.lead.lock || near)) { const y = st.lead.lock ? locked(c, 'lead-big', st.lead.z, st.acc && st.acc.over ? '#8b919a' : '#2fe07f') : V + (SEEN['lead-big'].box[1] - HY) * CAMF * (D + 8) / (D + st.lead.z) - 3; if (near) accAbove(c, st.acc, y); }
  if (st.blind) blindCar(c, st.blind, bot, tone(st.blind.warn));
}
