'use strict';
// Torque and power of SPORT and SPORT+, and the whole screen of these modes. On top of layout.js, navparts.js, rpmparts.js.
/** Torque and power under the car: two bands across the road's plane, no live figures and no units (the user's choice); ker_cluster's scales (60 kg.m, 400 PS). Ends, ticks and needles point to the vanishing point; the lower bar is the wider one, being nearer (the user's choice). */
function force(c, o) {
  const Y0 = 192, X = (f, y) => C0 + (287 + 172 * f - C0) * (y - V) / (Y0 - V);
  [[o.tq, 60, '토크', 192], [o.ps, 400, '마력', 234]].forEach(([v, max, k, y]) => { const h = 14, f = v / max, bar = (a, b, yy, hh, col) => poly(c, [[X(a, yy), yy], [X(b, yy), yy], [X(b, yy + hh), yy + hh], [X(a, yy + hh), yy + hh]], col), g = whiteFill(c.createLinearGradient(X(0, y), 0, X(f, y), 0));
    bar(0, 1, y, h, TRACK); bar(0, f, y, h, g); [.25, .5, .75].forEach((q) => bar(q - .004, q + .004, y, h, TICK)); bar(0, 1, y + h + 1.5, 3, '#e4e4e4');
    needle(c, [[X(f, y - 3) - 1.1, y - 3], [X(f, y - 3) + 1.1, y - 3], [X(f, y + h + 3) + 1.1, y + h + 3], [X(f, y + h + 3) - 1.1, y + h + 3]], WGLOW);
    [.25, .5, .75, 1].forEach((q) => txt(c, String(max * q), X(q, y + 26), y + 31, 13, GREY, { a: 'center' }));
    txt(c, k, 234, y + 14, 15.5, COL.white, { ko: 1 }); });
}
function screenOf(c, car, o, cam, next) { const st = o.road || ROAD; roadCar(c, car, 12, 176, 53, st); behind(c, st, (q) => { left(q, cam, next, NAVRED); rpm(q, o); force(q, o); }); speed(c); }
