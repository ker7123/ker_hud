'use strict';
// The economy gauge of COMFORT and ECO PRO. It lies on the road's plane: every long edge runs to the road's vanishing point (C0, V), like the lane lines (the user's choice). On top of layout.js and navparts.js.
// Filled downwards, 0 at the top, 60 at 4/5; the last cell is recuperation. o: { now, avg (km/L), regen (0..1: how far its cell is filled, 1 while recuperating) }.
// ECOBAR: y from and to. The figures stand at its right, the average's mark between.
const ECOBAR = { ...LANEBAR, y0: 82, y1: 216 };
/** Recuperation as ker_cluster's COMFORT shows it (the user's choice): its battery sign (design/cluster/layout.svg, avg_battery_icon), grey, cyan while recuperating; the last cell fills cyan from above, without a needle, and the live figure is a dash. */
const RECUP = { on: '#00c9ff', fill: ['#0084a8', '#00c9ff'], off: '#7d848e' }, BATSIGN = 'M265.697,480.403c-0.493,0-0.986,0-1.479,0c0-0.517,0-1.034,0-1.551c0-0.124-0.099-0.223-0.222-0.223c-1.232,0-2.464,0-3.697,0c-0.123,0-0.222,0.099-0.222,0.223c0,0.517,0,1.034,0,1.551c-2.81,0-5.619,0-8.427,0c0-0.517,0-1.034,0-1.551c0-0.124-0.101-0.223-0.223-0.223c-1.232,0-2.464,0-3.696,0c-0.123,0-0.222,0.099-0.222,0.223c0,0.517,0,1.034,0,1.551c-0.494,0-0.986,0-1.479,0c-1.348,0-2.44,1.094-2.44,2.44c0,3.845,0,7.688,0,11.533c0,1.348,1.092,2.439,2.44,2.439c6.555,0,13.11,0,19.666,0c1.348,0,2.44-1.092,2.44-2.439c0-3.845,0-7.688,0-11.533C268.137,481.497,267.045,480.403,265.697,480.403zM266.324,494.377c0,0.347-0.281,0.628-0.627,0.628c-6.555,0-13.11,0-19.666,0c-0.346,0-0.626-0.281-0.626-0.628c0-3.845,0-7.688,0-11.533c0-0.346,0.281-0.626,0.626-0.626c6.555,0,13.11,0,19.666,0c0.346,0,0.627,0.28,0.627,0.626C266.324,486.688,266.324,490.532,266.324,494.377zM261.639,488.92L263.856,488.92L263.856,489.66L261.639,489.66L261.639,491.877L260.899,491.877L260.899,489.66L258.682,489.66L258.682,488.92L260.899,488.92L260.899,486.703L261.639,486.703zM248.464 488.92h3.992v0.74h-3.992z';
/** xr: right end, y: top, w: width (24.52 x 18.18 in the cluster's drawing). */
function batSign(c, xr, y, w, on) { const k = w / 24.52; c.save(); c.translate(xr - w, y); c.scale(k, k); c.translate(-243.617, -478.63); c.fillStyle = on ? RECUP.on : RECUP.off; c.fill(new Path2D(BATSIGN), 'evenodd'); c.restore(); }
/** mark: the average on the gauge. */
function ecoGauge(c, o, mark) {
  const E = ECOBAR, Y = (f) => E.y0 + (E.y1 - E.y0) * f, at = (v) => Y(Math.min(v, 59) / 75), cut = Y(.8), yr = cut + 1 + (E.y1 - cut - 1) * (o.regen || 0), yv = at(o.now), ya = at(o.avg);
  const strip = (w, y0, y1, f) => roadStrip(c, w, y0, y1, f);
  strip(E.bar, E.y0, cut - 1, TRACK); strip(E.bar, cut + 1, E.y1, TRACK);
  if (o.regen) { const g = c.createLinearGradient(0, cut, 0, yr); RECUP.fill.forEach((q, i) => g.addColorStop(i, q)); strip(E.bar, cut + 1, yr, g); } else strip(E.bar, E.y0, yv, whiteFill(c.createLinearGradient(0, E.y0, 0, yv)));
  strip(E.line, E.y0, cut - 1, '#e4e4e4'); strip(E.line, cut + 1, E.y1, RECUP.on);
  [0, 15, 30, 45].forEach((n) => { const y = Y(n / 75); if (n) strip(E.bar, y - .75, y + .75, TICK); txt(c, String(n), rx(E.line[1], y) + 15, y + 5, 13, GREY); });
  if (mark) { const x = rx(E.line[1], ya) + 3; poly(c, [[x, ya], [x + 9, ya - 5], [x + 9, ya + 5]], GREY); }
  if (!o.regen) { const y = yv, a = rx(E.bar[0], y) - 3, b = rx(E.line[1], y) + 5; needle(c, [[a, y - 1], [b, y - 1], [b, y + 1], [a, y + 1]], WGLOW); }
  batSign(c, R, E.y1 + 7, 28, o.regen);
  txt(c, o.regen ? '—' : o.now.toFixed(1), R, 40, 28, COL.white, { b: 1, a: 'right' }); txt(c, 'km/L', R, 57, 13, GREY, { a: 'right' });
  txt(c, 'Ø ' + o.avg.toFixed(1), R, 86, 16, GREY, { a: 'right' });
}
