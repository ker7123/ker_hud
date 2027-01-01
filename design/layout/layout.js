'use strict';
// The parts every mode's layout is put together from (HUD px of the visible part, 562 x 280). On top of scene4base.js, scene4.js, scene5.js.
// The road has the camera the car pictures were rendered with (carmodel.py CAM = CX, HY, BY, D, LANE_PX of scene4base.js), only smaller (CAMF) and moved: its vanishing point is (C0, V).
const C0 = 336; let CAMF, V, B0;
/** cw: our car's width; foot: where its picture ends. */
function setRoad(cw, foot) { CAMF = cw / 84; V = foot - (255 - HY) * CAMF; B0 = V + (BY - HY) * CAMF; }
const rx = (l, y) => C0 + l * LANE_PX * (y - V) / (BY - HY), yAt = (z) => V + (B0 - V) * D / (D + z);      // l: lanes from the middle, z: metres ahead
/** A gauge on the road's plane, beside its right line: bar and white line in lanes from the middle. Every long edge runs to the vanishing point (C0, V) (the user's choice). */
const LANEBAR = { bar: [1.7, 1.985], line: [2.015, 2.085] }, roadStrip = (c, [a, b], y0, y1, f) => poly(c, [[rx(a, y0), y0], [rx(b, y0), y0], [rx(b, y1), y1], [rx(a, y1), y1]], f);
const Q = new URLSearchParams(location.search), NAV_ROAD = Q.get('road') || '강남대로', NAV_DIST = Q.get('dist') || '300', NAV_UNIT = Q.get('unit') || 'm';
const M = 12, R = VW - 10;
/** What a mode colours: the navigation arrows, nothing else. */
const BLUE = { nav: NAVBLUE }, CYAN = { nav: NAVCYAN };
let TH = BLUE;
const ECOVAL = { now: 21.8, avg: 12.5 };      // ecoparts.js
const LANES = [['l', 'l'], ['u', ''], ['u', ''], ['r', '']];      // laneparts.js
/** The road between y top and bot, our car cw wide at its foot. The lines are the same in every mode; only the ends differ. */
function roadCar(c, car, top, bot, cw, st) {
  setRoad(cw, bot - 8); top = Math.max(top, V + 6);
  const rd = (l0, l1, y0, y1, f) => poly(c, [[rx(l0, y0), y0], [rx(l1, y0), y0], [rx(l1, y1), y1], [rx(l0, y1), y1]], f);
  const fade = (col) => { const g = c.createLinearGradient(0, top, 0, bot); g.addColorStop(0, col + '00'); g.addColorStop(.3, col + 'cc'); g.addColorStop(.9, col + 'ff'); g.addColorStop(1, col + '00'); return g; };
  rd(-1.5, 1.5, top, bot, fade('#1f232a'));
  // the lines as the camera reads them, left to right: solid, dash, center (double yellow), or null; steering assist on: a glow, unbroken, under our lane's two: green, or grey while it does not see the lane (st.assist 2; the user's choice)
  const kinds = st && st.lines || ['solid', 'dash', 'dash', 'solid'], line = (l, w, z0, z1, col) => { const a = Math.max(top, yAt(z1)), b = Math.min(bot, yAt(z0)); if (b > a) rd(l - w, l + w, a, b, fade(col)); };
  if (st && st.assist) for (let y = top; y < bot; y += .25) { const u = (y - top) / (bot - top), a = Math.min(1, u / .3) * Math.min(1, (1 - u) / .1), w = .15 * laneW(y) + .6; [-.5, .5].forEach((l) => { const x = rx(l, y), g = c.createLinearGradient(x - w, 0, x + w, 0); for (let i = 0; i <= 12; i++) { const d = (i / 6 - 1) * 2.3, k = Math.exp(-d * d) - .005; g.addColorStop(i / 12, `rgba(${st.assist === 2 ? '150,157,168' : '47,224,127'},${Math.max(0, a * k * .92)})`); } c.fillStyle = g; c.fillRect(x - w, y, 2 * w, .25); }); }      // strongest in the middle, gone at its sides: no edge to be seen
  [-1.5, -.5, .5, 1.5].forEach((l, i) => { const k = kinds[i]; if (k === 'solid') line(l, .028, -4, 400, '#eef4fc'); if (k === 'center') line(l, .017, -4, 400, '#1f232a'); if (k === 'center') [-.034, .034].forEach((d) => line(l + d, .017, -4, 400, '#f0b429')); if (k === 'dash') for (let z = -.6; z < 130; z += 9) line(l, .028, z, z + 4.2, '#eef4fc'); });
  if (st) roadState(c, st, top, bot, cw);
  c.imageSmoothingQuality = 'high'; if (st && st.blink) car = CARS['own-blink-r']; c.drawImage(car, C0 + (st && st.shift || 0) * laneW(bot - 8) - cw / 2, bot - 8 - cw * 1.0125 - .2, cw, cw * 1.0125);
  if (st && st.hands) handsOn(c, st.hands, bot, cw);
}
/** Clock and outside temperature: the clock white, the temperature grey with a small unit (the user's choice). */
let CLOCK = ['10:42', '24.5'];
function clockRow(c) {
  txt(c, CLOCK[0], M, 218, 21, COL.white, { b: 1 }); txt(c, '°C', 172, 218, 13, GREY, { a: 'right' }); const w = c.measureText('°C').width; txt(c, CLOCK[1], 172 - w - 3, 218, 20, GREY, { a: 'right' });
}
function left(c, cam, next, P) {
  navBlock(c, { kind: 'left', road: NAV_ROAD, d: NAV_DIST, u: NAV_UNIT, f: .6 }, P);
  clockRow(c);
  // speed camera or average-speed zone under the navigation
  if (cam) camRow(c, cam, 1);
  // speed limit where BMW's own sign stands; the turn after the next in the place over the clock
  limitSign(c, '100', false);
  if (next) navNext(c, next, P, !!next.road);
}
function speed(c) { txt(c, '87', 218, 269, 36, '#62666d', { b: 1, a: 'right' }); txt(c, '순정 속도', 109, 266, 13, '#62666d', { ko: 1 }); }
const ROAD = { lead: { z: 19 }, cars: [['left-big', 10], ['truck', 34], ['farright', 30]], light: 'r' }, ROADACC = { lead: { z: 38 }, cars: [['left-big', 10], ['truck', 40], ['farright', 26]], acc: { set: '110', gap: 3, on: 1 }, assist: 1, light: 'g' };      // cars around, as an example: COMFORT and ECO PRO, SPORT
const NEXT = { kind: 'right', d: '200', u: 'm', road: '테헤란로' }, CAM = { d: Q.get('cam') || '420', u: Q.get('camu') || 'm', f: .7 }, ZONE = { avg: Q.get('avg') || '102', d: Q.get('zone') || '3.2', u: 'km', f: .55, over: 1 };
/** The names of the places over a darkened screen; own(box, sl) adds the mode's. */
function names(c, own) {
  c.fillStyle = '#000000c4'; c.fillRect(0, 0, VW, VH);
  const box = (x, y, w, h, col, t, tx, ty, dash) => { c.save(); c.strokeStyle = col; c.lineWidth = 1.3; if (dash) c.setLineDash([4, 3]); c.strokeRect(x, y, w, h); c.restore(); if (t) txt(c, t, tx, ty, 13, col, { ko: 1 }); };
  const sl = (a, b, y0, y1, col) => { c.strokeStyle = col; c.lineWidth = 1.3; c.beginPath(); c.moveTo(a(y0), y0); c.lineTo(b(y0), y0); c.lineTo(b(y1), y1); c.lineTo(a(y1), y1); c.closePath(); c.stroke(); };
  box(109, 73, 112, 155, '#3ddc84', '', 0, 0, 1); box(34, 225, 55, 54, '#ffb21f', '', 0, 0, 1); txt(c, '제한속도', 38, 253, 13, '#ffb21f', { ko: 1 }); box(9, 137, 172, 45, '#ff5ad1', '다음다음 안내', 32, 164); box(103, 228, 124, 51, '#4aa3ff');
  box(9, 9, 229, 82, '#ffe14d', '', 0, 0); txt(c, '길안내', 114, 54, 13, '#ffe14d', { ko: 1 }); box(9, 200, 167, 22, '#ffe14d', '시간 · 온도', 12, 196); box(9, 98, 220, 34, '#ff6b6b', '단속 카메라', 154, 120);
  own(box, sl);
}
/** Urgent (the wheel's red warning, or st.urgent): everything but the road, the speed limit and BMW's own speed steps back (the user's choice). */
const URGENT = .28, urgent = (st) => !!st && (st.hands === 2 || !!st.urgent);
function behind(c, st, draw) {
  if (!urgent(st)) { draw(c); return; } const m = c.getTransform(), q = cv(c.canvas.width, c.canvas.height).getContext('2d'); q.setTransform(m); draw(q);
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = URGENT; c.drawImage(q.canvas, 0, 0); c.restore(); limitSign(c, '100', false);
}
/** COMFORT and ECO PRO: one layout, two colour sets. st.light: the lamps lit (lightparts.js); without it no light is drawn: it shows only while one is recognized (the user's choice). */
function calm(c, car, cam, next, theme, st) { TH = theme || BLUE; roadCar(c, car, 50, 216, 64, st || ROAD); behind(c, st, (q) => { if ((st || ROAD).light) lightSign(q, st ? st.light : ROAD.light); left(q, cam, next, TH.nav); laneGuide(q, LANES); ecoGauge(q, ECOVAL, 1); }); speed(c); TH = BLUE; }
/** panels: [canvas id, draw(c, car)] */
async function show(panels) { await Promise.all(['900 20px SE', '800 20px SE', '700 20px Pre'].map((f) => document.fonts.load(f, '가A1'))); const car = await load('../parts/own.png'); await loadCars();
  for (const [id, draw] of panels) { const c = document.getElementById(id).getContext('2d'); c.scale(4, 4); c.fillStyle = '#000'; c.fillRect(0, 0, VW, VH); draw(c, car); } }
