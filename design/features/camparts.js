'use strict';
// Speed camera and average-speed zone, the row under the navigation: x 12-226, y 98-132. On top of navparts.js.
const CAMOK = { rim: '#ff9a1f', foot: '#ffc46b', glow: '#ff8a00', text: '#ffb84d', fill: ['#7a3d00', '#ff9a1f', '#ffe9c2'] }, CAMOVER = { rim: '#ff3b3b', foot: '#ff9a9a', glow: '#ff2020', text: '#ff6b6b', fill: ['#7a0010', '#ff2a2a', '#ffd0d0'] };
/** The camera in flat colour, no gradient (the user's choice), with the glow. x, y: its left top (34 x 22). line: white with a coloured rim instead of filled. */
let CAMLINE = 0;
function camSign(c, x, y, P) {
  const T = c.getTransform(), k = Math.hypot(T.a, T.b), body = (g) => { c.beginPath(); c.roundRect(g, 1 + g, 23.5 - 2 * g, 20 - 2 * g, 4.5 - g * .6); c.fill(); c.lineJoin = 'round'; c.lineWidth = 3 - g; c.beginPath(); c.moveTo(22, 8.8 + g * .5); c.lineTo(32.5 - g * .6, 3.4 + g * 1.4); c.lineTo(32.5 - g * .6, 18.6 - g * 1.4); c.lineTo(22, 13.2 - g * .5); c.closePath(); c.fill(); c.stroke(); };
  c.save(); c.translate(x, y); c.fillStyle = c.strokeStyle = P.rim; c.save(); c.shadowColor = P.glow; c.shadowBlur = 7 * k; body(0); c.restore(); body(0);
  if (CAMLINE) { c.fillStyle = c.strokeStyle = '#ffffff'; body(1.8); }
  c.fillStyle = CAMLINE ? P.rim : '#000000'; c.beginPath(); c.arc(9, 11, 4, 0, 7); c.fill(); c.restore();
}
const unit = (c, v, u, x, y, sz, col, ucol, right) => { c.font = `900 ${sz}px SE`; const w = c.measureText(v).width; c.font = `900 ${Math.round(sz * .64)}px SE`; const uw = c.measureText(u).width, x0 = right ? x - w - sz * .17 - uw : x; txt(c, v, x0, y, sz, col, { b: 1 }); txt(c, u, x0 + w + sz * .17, y, Math.round(sz * .64), ucol, { b: 1 }); };
/** o: { d, u, avg, f, over }. bar: with the gauge of the way left under the figures. */
function camRow(c, o, bar) {
  const P = o.over ? CAMOVER : CAMOK, y = bar ? 117 : 126, sz = bar ? 24 : 29;
  camSign(c, 12, bar ? 104 : 105, P);
  if (o.avg) { txt(c, '평균', 54, y - .5, 14, '#c9d5e4', { ko: 1 }); txt(c, o.avg, 84, y, sz - 1, o.over ? P.text : COL.white, { b: 1 }); unit(c, o.d, o.u, 217, y, bar ? 21 : 22, P.text, P.text, 1); } else unit(c, o.d, o.u, 54, y, sz, o.over ? P.text : COL.white, o.over ? P.text : '#c9d5e4');
  if (!bar) return;
  const x = 54, w = 160, y0 = 122, h = 6, b = (a, e, yy, hh, col) => { const s = (v) => (v - y0) * .436; poly(c, [[x + w * a + s(yy), yy], [x + w * e + s(yy), yy], [x + w * e + s(yy + hh), yy + hh], [x + w * a + s(yy + hh), yy + hh]], col); }, g = c.createLinearGradient(x, 0, x + w * o.f, 0); P.fill.forEach((q, i) => g.addColorStop([0, .6, 1][i], q));
  b(0, 1, y0, h, '#4a4f58'); b(0, o.f, y0, h, g); [.25, .5, .75].forEach((q) => b(q - .004, q + .004, y0, h, '#0a0f18')); b(0, 1, y0 + h + 1, 1.8, '#e4e4e4');
  const px = x + w * o.f; needle(c, [[px - 2.1, y0 - 2.5], [px - .1, y0 - 2.5], [px + 4.6, y0 + h + 2.5], [px + 2.6, y0 + h + 2.5]], P.glow);
}
