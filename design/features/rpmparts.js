'use strict';
// The rev gauge of SPORT and SPORT+. On top of layout.js (rx, R) and navparts.js.
/** The whole gauge in one colour by the revs (the user's choice): white, yellow from 4000, red from 6500. */
const REV = (n) => (n >= 6.5 ? { fill: ['#7a0010', '#ff2a2a', '#ffd0d0'], glow: '#ff2020', num: '#ff6b6b' } : n >= 4 ? { fill: ['#7a5600', '#ffc400', '#fff1b8'], glow: '#ffc400', num: '#ffd84d' } : { fill: FILL, glow: WGLOW, num: '#ffffff' });
/** Where COMFORT has its economy gauge, filled upwards, on the road's plane like that one (the user's choice); it ends above the torque and power bars' right end. Gear and mode at the right top. */
const REVBAR = { ...LANEBAR, y0: 64, y1: 205 };
function rpm(c, o) {
  const E = REVBAR, top = 7.5, Y = (n) => E.y1 - (E.y1 - E.y0) * n / top, yv = Y(o.rpm), K = REV(o.rpm);
  roadStrip(c, E.bar, E.y0, E.y1, TRACK); roadStrip(c, E.bar, yv, E.y1, whiteFill(c.createLinearGradient(0, E.y1, 0, yv), K.fill)); roadStrip(c, E.line, E.y0, E.y1, '#e4e4e4');
  for (let n = 0; n <= 7; n++) { const y = Y(n), on = Math.abs(n - o.rpm) <= .5; if (n) roadStrip(c, E.bar, y - .75, y + .75, TICK); if (n) txt(c, String(n), rx(E.line[1], y) + (on ? 15 : 8), y + (on ? 6 : 5), on ? 17 : 13, on ? K.num : GREY, { b: on }); else txt(c, '0', rx(E.bar[1], y) + 4, y + 14, on ? 17 : 13, on ? K.num : GREY, { b: on }); }
  { const a = rx(E.bar[0], yv) - 3, b = rx(E.line[1], yv) + 5; needle(c, [[a, yv - 1], [b, yv - 1], [b, yv + 1], [a, yv + 1]], K.glow); }
  txt(c, o.gear, R, 46, 44, COL.white, { b: 1, a: 'right' }); txt(c, o.mode, R, 66, 15, GREY, { a: 'right' });
}
