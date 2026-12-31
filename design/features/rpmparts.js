'use strict';
// The rev gauge of SPORT and SPORT+. On top of layout.js (rx, R) and navparts.js.
/** The whole gauge in one colour by the revs (the user's choice): white, yellow from 4000, red from 6500. */
const REV = (n) => (n >= 6.5 ? { fill: ['#7a0010', '#ff2a2a', '#ffd0d0'], glow: '#ff2020', num: '#ff6b6b' } : n >= 4 ? { fill: ['#7a5600', '#ffc400', '#fff1b8'], glow: '#ffc400', num: '#ffd84d' } : { fill: FILL, glow: WGLOW, num: '#ffffff' });
/** RPM where COMFORT has its economy gauge, filled upwards; gear and mode beside its head. */
function rpm(c, o) {
  const y0 = 14, y1 = 262, w = 13, top = 7.5, gx = (y) => rx(1.5, y) + 34, Y = (n) => y1 - (y1 - y0) * n / top, st = (a, b, q, ww, f) => poly(c, [[gx(a) + q, a], [gx(a) + q + ww, a], [gx(b) + q + ww, b], [gx(b) + q, b]], f), yv = Y(o.rpm);
  st(y0, y1, 0, w, TRACK); const g = c.createLinearGradient(0, y1, 0, yv); whiteFill(g, REV(o.rpm).fill); st(yv, y1, 0, w, g);
  st(y0, y1, w + 1.5, 4, '#e4e4e4');
  for (let n = 0; n <= 7; n++) { const y = Y(n), on = Math.abs(n - o.rpm) <= .5; if (n) st(y - .75, y + .75, 0, w, TICK); txt(c, String(n), gx(y) - (on ? 9 : 6), n ? y + 5 : y, on ? 17 : 13, on ? REV(o.rpm).num : GREY, { a: 'right', b: on }); }
  { const x = gx(yv) - 3; needle(c, [[x, yv - 1], [x + w + 16, yv - 1], [x + w + 16, yv + 1], [x, yv + 1]], REV(o.rpm).glow); }
  txt(c, o.gear, R, 46, 44, COL.white, { b: 1, a: 'right' }); txt(c, o.mode, R, 66, 15, GREY, { a: 'right' });
}
