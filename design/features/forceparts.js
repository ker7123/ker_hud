'use strict';
// Torque and power of SPORT and SPORT+, and the whole screen of these modes. On top of layout.js, navparts.js, rpmparts.js.
/** Torque and power under the car: two bands across the road's plane, no live figures; ker_cluster's units and scales (60 kg.m, 400 PS). Ends, ticks and needles point to the vanishing point; the lower bar is the wider one, being nearer (the user's choice). */
function force(c, o) {
  const Y0 = 192, X = (f, y) => C0 + (287 + 172 * f - C0) * (y - V) / (Y0 - V);
  [[o.tq, 60, 'kg.m', '토크', 192], [o.ps, 400, 'PS', '마력', 234]].forEach(([v, max, u, k, y]) => { const h = 14, f = v / max, bar = (a, b, yy, hh, col) => poly(c, [[X(a, yy), yy], [X(b, yy), yy], [X(b, yy + hh), yy + hh], [X(a, yy + hh), yy + hh]], col), g = whiteFill(c.createLinearGradient(X(0, y), 0, X(f, y), 0));
    bar(0, 1, y, h, TRACK); bar(0, f, y, h, g); [.25, .5, .75].forEach((q) => bar(q - .004, q + .004, y, h, TICK)); bar(0, 1, y + h + 1.5, 3, '#e4e4e4');
    needle(c, [[X(f, y - 3) - 1.1, y - 3], [X(f, y - 3) + 1.1, y - 3], [X(f, y + h + 3) + 1.1, y + h + 3], [X(f, y + h + 3) - 1.1, y + h + 3]], WGLOW);
    [.25, .5, .75, 1].forEach((q) => txt(c, String(max * q), X(q, y + 26), y + 31, 13, GREY, { a: 'center' }));
    txt(c, k, 236, y + 12, 15, COL.white, { ko: 1 }); txt(c, u, 236, y + 30, 13, GREY); });
}
function screenOf(c, car, o, cam, next) { roadCar(c, car, 12, 176, 53, o.road || ROAD); left(c, cam, next, NAVRED); rpm(c, o); force(c, o); speed(c); }
