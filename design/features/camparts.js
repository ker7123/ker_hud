'use strict';
// Speed camera and average-speed zone, the row under the navigation: x 12-226, y 98-132. On top of navparts.js.
const CAMOK = { rim: '#f4f7fb', glow: '#ffffff', text: '#f4f7fb', fill: FILL }, CAMOVER = { rim: '#ff3b3b', glow: '#ff2020', text: '#ff6b6b', fill: ['#7a0010', '#ff2a2a', '#ffd0d0'] };      // white, and red only over the limit
/** The camera in flat colour, no gradient (the user's choice), with the glow. x, y: its left top (34 x 22). */
function camSign(c, x, y, P) {
  const T = c.getTransform(), k = Math.hypot(T.a, T.b), body = (g) => { c.beginPath(); c.roundRect(g, 1 + g, 23.5 - 2 * g, 20 - 2 * g, 4.5 - g * .6); c.fill(); c.lineJoin = 'round'; c.lineWidth = 3 - g; c.beginPath(); c.moveTo(22, 8.8 + g * .5); c.lineTo(32.5 - g * .6, 3.4 + g * 1.4); c.lineTo(32.5 - g * .6, 18.6 - g * 1.4); c.lineTo(22, 13.2 - g * .5); c.closePath(); c.fill(); c.stroke(); };
  c.save(); c.translate(x, y); c.fillStyle = c.strokeStyle = P.rim; c.save(); c.shadowColor = P.glow; c.shadowBlur = 7 * k; body(0); c.restore(); body(0);
  c.fillStyle = '#000000'; c.beginPath(); c.arc(9, 11, 4, 0, 7); c.fill(); c.restore();
}
const unit = (c, v, u, x, y, sz, col, ucol, right) => { c.font = `900 ${sz}px SE`; const w = c.measureText(v).width; c.font = `900 ${Math.round(sz * .64)}px SE`; const uw = c.measureText(u).width, x0 = right ? x - w - sz * .17 - uw : x; txt(c, v, x0, y, sz, col, { b: 1 }); txt(c, u, x0 + w + sz * .17, y, Math.round(sz * .64), ucol, { b: 1 }); };
/** The gauge of the way left, under the figures: a band on the road's plane, its ends, ticks and needle pointing to the vanishing point (the user's choice). They lie far over there, so their width is set across the line, not along x. */
function camBar(c, o, P) {
  const [vx, vy] = vanish(), y0 = 122, h = 7.5, x0 = 82, w = 140, X = (f, y) => vx + (x0 + w * f - vx) * (y - vy) / (y0 - vy), b = (a, e, y, hh, col) => poly(c, [[X(a, y), y], [X(e, y), y], [X(e, y + hh), y + hh], [X(a, y + hh), y + hh]], col);
  const across = (f, t) => t / 2 * Math.hypot(1, (x0 + w * f - vx) / (y0 - vy)) / w;      // half a line's width as a part of the gauge, for t px across it
  b(0, 1, y0, h, TRACK); b(0, o.f, y0, h, whiteFill(c.createLinearGradient(X(0, y0), 0, X(o.f, y0), 0), P.fill)); [.25, .5, .75].forEach((q) => b(q - across(q, 1.3), q + across(q, 1.3), y0, h, TICK)); b(0, 1, y0 + h + 1, 2, '#e4e4e4');
  const a = y0 - 2, e = y0 + h + 2, k = across(o.f, 2); needle(c, [[X(o.f - k, a), a], [X(o.f + k, a), a], [X(o.f + k, e), e], [X(o.f - k, e), e]], P.glow);
}
/** o: { d, u, avg, f, over }. bar: with the gauge of the way left under the figures. */
function camRow(c, o, bar) {
  const P = o.over ? CAMOVER : CAMOK, y = bar ? 117 : 126, sz = bar ? 24 : 29;
  camSign(c, 12, bar ? 104 : 105, P);
  if (o.avg) { txt(c, '평균', 54, y - .5, 14, GREY, { ko: 1 }); txt(c, o.avg, 84, y, sz - 1, o.over ? P.text : COL.white, { b: 1 }); unit(c, o.d, o.u, 217, y, bar ? 21 : 22, P.text, o.over ? P.text : GREY, 1); } else unit(c, o.d, o.u, 54, y, sz, o.over ? P.text : COL.white, o.over ? P.text : GREY);
  if (bar) camBar(c, o, P);
}
