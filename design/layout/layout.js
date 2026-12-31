'use strict';
// The parts every mode's layout is put together from (HUD px of the visible part, 562 x 280). On top of scene4base.js, scene4.js, scene5.js.
// the road of this layout: vanishing point above the glass, our lane in the middle
const C0 = 336, V = -100, B0 = 216, LW = 92, rx = (l, y) => C0 + l * LW * (y - V) / (B0 - V);      // l: lanes from the middle
const Q = new URLSearchParams(location.search), NAV_ROAD = Q.get('road') || '강남대로', NAV_DIST = Q.get('dist') || '300 m';
const M = 12, R = VW - 10;
/** What a mode colours: accent = navigation cells and the lane to take, fill = economy gauge from its start to its end, num = scale, unit = km/L. ECO PRO has ker_cluster's cyan. */
const BLUE = { accent: COL.blue, fill: ['#a8a8a8', '#ffffff'], num: '#a9bccb', unit: '#a9bccb' }, CYAN = { accent: '#00a6cc', fill: ['#00a6cc', '#45ddff', '#d6fcff'], num: '#a5dcec', unit: '#45ddff' };
let TH = BLUE;
const ARROWS = ['left', 'up', 'up', 'right'];
/** The road between y top and bot, our car cw wide at its foot. The lines are the same in every mode; only the ends differ. */
function roadCar(c, car, top, bot, cw) {
  // road
  const rd = (l0, l1, y0, y1, f) => poly(c, [[rx(l0, y0), y0], [rx(l1, y0), y0], [rx(l1, y1), y1], [rx(l0, y1), y1]], f);
  const fade = (col) => { const g = c.createLinearGradient(0, top, 0, bot); g.addColorStop(0, col + '00'); g.addColorStop(.3, col + 'cc'); g.addColorStop(.9, col + 'ff'); g.addColorStop(1, col + '00'); return g; };
  rd(-1.5, 1.5, top, bot, fade('#1a2438'));
  [-1.5, 1.5].forEach((l) => rd(l - .02, l + .02, top, bot, fade('#eef4fc')));
  [-.5, .5].forEach((l) => { for (let y = top + 10, h = 13; y < bot - 20; h *= 1.34) { rd(l - .02, l + .02, y, Math.min(bot, y + h), fade('#eef4fc')); y += h * 2.1; } });
  c.imageSmoothingQuality = 'high'; c.drawImage(car, C0 - cw / 2, bot - 8 - cw * 1.0125 - .2, cw, cw * 1.0125);
}
function light(c) {
  // traffic light over the road, in line with the car and the lanes (red, amber, left arrow, green)
  c.fillStyle = '#131a26'; c.strokeStyle = '#7d8ca3'; c.lineWidth = 1.2; c.beginPath(); c.roundRect(C0 - 52, 12, 104, 28, 14); c.fill(); c.stroke();
  ['#ff3b30', '#33302a', '#26332c', '#26332c'].forEach((f, i) => { c.fillStyle = f; c.beginPath(); c.arc(C0 - 36 + i * 24, 26, 9.5, 0, 7); c.fill(); }); arrow(c, 'left', C0 + 12 - 5.6, 26 - 7, 13, '#4d5f55');
}
function left(c, cam, warn) {
  // navigation: big arrow, upright gauge of the metres left (drains downwards), road name at its head, metres at its foot
  const n0 = 12, n1 = 88, cells = 7, lit = 4, ch = (n1 - n0 + 3) / cells;
  arrow(c, 'left', M - 3.5, n0 - 8.8, 88.4, COL.white);
  for (let i = 0; i < cells; i++) { c.fillStyle = i >= cells - lit ? TH.accent : '#2f3d52'; c.fillRect(91, n0 + i * ch, 12, ch - 3); }
  txt(c, NAV_ROAD, 114, n0 + 23, 27, COL.white, { ko: 1 }); txt(c, NAV_DIST, 113, n1, 30, COL.white, { b: 1 });
  // outside temperature, clock
  txt(c, '10:42', M, 218, 20, '#c9d5e4'); txt(c, '24.5°C', 172, 218, 20, '#c9d5e4', { a: 'right' });
  // speed camera under the navigation: metres left; average-speed zone: average, then what is left of it
  if (cam) { camIcon(c, M, cam.avg ? 107 : 106, cam.avg ? .84 : 1, COL.amber);
    if (cam.avg) { txt(c, '평균', 44, 125, 14, '#c9d5e4', { ko: 1 }); txt(c, cam.avg, 73, 125, 26, COL.white, { b: 1 }); txt(c, cam.dist, 226, 125, 21, COL.amber, { b: 1, a: 'right' }); }
    else txt(c, cam.dist, 50, 125, 28, COL.amber, { b: 1 }); }
  // speed limit where BMW's own sign stands; danger warning in the free place over the clock
  sign(c, 61.5, 248, 21, '80', false);
  if (warn) { triangle(c, 32, 146, 34, COL.amber); txt(c, warn, 62, 175, 25, COL.white, { ko: 1 }); }
}
function lanes(c) {
  // lanes
  ARROWS.forEach((k, i) => { const w = 44, x = C0 - 88 + i * w; c.fillStyle = i ? '#1a2436' : TH.accent; c.fillRect(x + 1.5, 228, w - 3, 40); arrow(c, k, x + 7, 233, 30, i ? '#8c9cb6' : '#ffffff'); });
}
function economy(c) {
  // economy gauge of ker_cluster's COMFORT, leaning the other way: filled downwards, the last cell is recuperation
  const y0 = 14, y1 = 262, w = 13, gx = (y) => rx(1.5, y) + 34, Y = (f) => y0 + (y1 - y0) * f, st = (a, b, o, ww, f) => poly(c, [[gx(a) + o, a], [gx(a) + o + ww, a], [gx(b) + o + ww, b], [gx(b) + o, b]], f), v = 12.3, yv = Y(v / 75);
  st(y0, Y(.8) - 1, 0, w, '#5b6068'); const g = c.createLinearGradient(0, y0, 0, yv); TH.fill.forEach((q, i) => g.addColorStop(i / (TH.fill.length - 1), q)); st(y0, yv, 0, w, g); st(y0, Y(.8) - 1, w + 1.5, 4, '#e4e4e4');
  st(Y(.8) + 1, y1, 0, w, '#5b6068'); st(Y(.8) + 1, y1, w + 1.5, 4, '#00c8ff');
  [0, 15, 30, 45].forEach((n) => { const y = Y(n / 75); if (n) st(y - .75, y + .75, 0, w, '#0a0f18'); txt(c, String(n), gx(y) - 5, n ? y + 5 : y + 10, 13, TH.num, { a: 'right' }); });
  c.fillStyle = '#fff'; c.fillRect(gx(yv) - 3, yv - 1, w + 16, 2);
  txt(c, '12.3', R, 40, 28, COL.white, { b: 1, a: 'right' }); txt(c, 'km/L', R, 57, 13, TH.unit, { a: 'right' });
  txt(c, 'Ø 12.5', R, 86, 16, TH.num, { a: 'right' });
}
function speed(c) { txt(c, '87', 218, 269, 36, '#5d6878', { b: 1, a: 'right' }); txt(c, '순정 속도', 109, 266, 13, '#5d6878', { ko: 1 }); }
const CAM = { dist: Q.get('cam') || '420 m' }, ZONE = { avg: Q.get('avg') || '97', dist: Q.get('zone') || '3.2 km' };
/** The names of the places over a darkened screen; own(box, sl) adds the mode's. */
function names(c, own) {
  c.fillStyle = '#000000c4'; c.fillRect(0, 0, VW, VH);
  const box = (x, y, w, h, col, t, tx, ty, dash) => { c.save(); c.strokeStyle = col; c.lineWidth = 1.3; if (dash) c.setLineDash([4, 3]); c.strokeRect(x, y, w, h); c.restore(); if (t) txt(c, t, tx, ty, 13, col, { ko: 1 }); };
  const sl = (a, b, y0, y1, col) => { c.strokeStyle = col; c.lineWidth = 1.3; c.beginPath(); c.moveTo(a(y0), y0); c.lineTo(b(y0), y0); c.lineTo(b(y1), y1); c.lineTo(a(y1), y1); c.closePath(); c.stroke(); };
  box(109, 73, 112, 155, '#3ddc84', '', 0, 0, 1); box(34, 225, 55, 54, '#ffb21f', '', 0, 0, 1); txt(c, '제한속도', 38, 253, 13, '#ffb21f', { ko: 1 }); box(9, 137, 172, 45, '#ff5ad1', '위험 경고', 32, 164); box(103, 228, 124, 51, '#4aa3ff');
  box(9, 9, 229, 82, '#ffe14d', '', 0, 0); txt(c, '길안내', 114, 54, 13, '#ffe14d', { ko: 1 }); box(9, 200, 167, 22, '#ffe14d', '시간 · 온도', 12, 196); box(9, 98, 220, 34, '#ff6b6b', '단속 카메라', 154, 120);
  own(box, sl);
}
/** COMFORT and ECO PRO: one layout, two colour sets. */
function calm(c, car, cam, warn, theme) { TH = theme || BLUE; roadCar(c, car, 50, 216, 64); light(c); left(c, cam, warn); lanes(c); economy(c); speed(c); TH = BLUE; }
/** panels: [canvas id, draw(c, car)] */
async function show(panels) { await Promise.all(['900 20px SE', '800 20px SE', '700 20px Pre'].map((f) => document.fonts.load(f, '가A1'))); const car = await load('../parts/own.png');
  for (const [id, draw] of panels) { const c = document.getElementById(id).getContext('2d'); c.scale(4, 4); c.fillStyle = '#000'; c.fillRect(0, 0, VW, VH); draw(c, car); } }
