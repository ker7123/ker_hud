'use strict';
// Speed camera and average-speed zone, the row under the navigation: x 12-226, y 98-132. On top of navparts.js.
const CAMOK = { rim: '#ff9a1f', foot: '#ffc46b', glow: '#ff8a00', text: '#ffb84d', fill: ['#7a3d00', '#ff9a1f', '#ffe9c2'] }, CAMOVER = { rim: '#ff3b3b', foot: '#ff9a9a', glow: '#ff2020', text: '#ff6b6b', fill: ['#7a0010', '#ff2a2a', '#ffd0d0'] };
/** The camera in glass like the arrows: body and lens. x, y: its left top; k: scale (1 = 34 x 24). */
function camSign(c, x, y, k, P) {
  const p = (g) => { const q = new Path2D(); q.roundRect(1.5 - g, 2.5 - g, 21.5 + 2 * g, 17 + 2 * g, 3.5 + g / 2); return q; }, lens = (g) => { const q = new Path2D(); q.moveTo(22, 9 - g * 1.3); q.lineTo(32.5 + g, 3.5 - g * 1.6); q.lineTo(32.5 + g, 18.5 + g * 1.6); q.lineTo(22, 13 + g * 1.3); q.closePath(); return q; };
  c.save(); c.translate(x, y); c.scale(k, k); const g = c.createLinearGradient(0, 18, 0, 2); g.addColorStop(0, P.foot); g.addColorStop(.6, '#ffffff'); g.addColorStop(1, '#ffffff');
  const all = (col, q) => { c.fillStyle = col; c.fill(p(q)); c.fill(lens(q)); };
  c.save(); c.shadowColor = P.glow; c.shadowBlur = 7 * c.getTransform().d; all(P.rim, 1.5); c.restore(); all(P.rim, 1.5); all(g, 0); c.fillStyle = P.rim; c.beginPath(); c.arc(8.8, 11, 3.6, 0, 7); c.fill(); c.restore();
}
const unit = (c, v, u, x, y, sz, col, ucol, right) => { c.font = `900 ${sz}px SE`; const w = c.measureText(v).width; c.font = `900 ${Math.round(sz * .64)}px SE`; const uw = c.measureText(u).width, x0 = right ? x - w - sz * .17 - uw : x; txt(c, v, x0, y, sz, col, { b: 1 }); txt(c, u, x0 + w + sz * .17, y, Math.round(sz * .64), ucol, { b: 1 }); };
/** o: { d, u, avg, f, over }. bar: with the gauge of the way left under the figures. */
function camRow(c, o, bar) {
  const P = o.over ? CAMOVER : CAMOK, y = bar ? 117 : 126, sz = bar ? 24 : 29;
  camSign(c, 12, bar ? 104.5 : 105, 1, P);
  if (o.avg) { txt(c, '평균', 54, y - .5, 14, '#c9d5e4', { ko: 1 }); txt(c, o.avg, 84, y, sz - 1, o.over ? P.text : COL.white, { b: 1 }); unit(c, o.d, o.u, 226, y, bar ? 21 : 22, P.text, P.text, 1); } else unit(c, o.d, o.u, 54, y, sz, o.over ? P.text : COL.white, o.over ? P.text : '#c9d5e4');
  if (!bar) return;
  const x = 54, w = 169, y0 = 122, h = 6, b = (a, e, yy, hh, col) => { const s = (v) => (v - y0) * .436; poly(c, [[x + w * a + s(yy), yy], [x + w * e + s(yy), yy], [x + w * e + s(yy + hh), yy + hh], [x + w * a + s(yy + hh), yy + hh]], col); }, g = c.createLinearGradient(x, 0, x + w * o.f, 0); P.fill.forEach((q, i) => g.addColorStop([0, .6, 1][i], q));
  b(0, 1, y0, h, '#4a4f58'); b(0, o.f, y0, h, g); [.25, .5, .75].forEach((q) => b(q - .004, q + .004, y0, h, '#0a0f18')); b(0, 1, y0 + h + 1, 1.8, '#e4e4e4');
  const px = x + w * o.f; needle(c, [[px - 2.1, y0 - 2.5], [px - .1, y0 - 2.5], [px + 4.6, y0 + h + 2.5], [px + 2.6, y0 + h + 2.5]], P.glow);
}
