'use strict';
// Danger warnings, the place between the camera and the clock: x 12-205, y 138-182. On top of camparts.js (CAMOK amber, CAMOVER red) and scene5.js (walker).
const WARN = { front: ['앞차 주의', 0], brake: ['브레이크', 1], person: ['보행자 주의', 1], lane: ['차선 이탈', 0], blind: ['사각지대', 0], ice: ['결빙 주의', 0] };
/** A car from behind in one colour; middle x, ground y, width w; the window and lamps are cut out. */
function carFlat(c, x, y, w, col) {
  const k = w / 30, X = (v) => x + v * k, Y = (v) => y - v * k, cut = (f) => { c.fillStyle = '#000'; c.beginPath(); f(); c.fill(); };
  c.fillStyle = c.strokeStyle = col; c.lineJoin = 'round'; c.lineWidth = 2 * k; c.beginPath(); c.moveTo(X(-10), Y(13)); c.lineTo(X(-7.4), Y(21)); c.lineTo(X(7.4), Y(21)); c.lineTo(X(10), Y(13)); c.closePath(); c.fill(); c.stroke();
  c.beginPath(); c.roundRect(X(-14), Y(14), 28 * k, 10.5 * k, 3 * k); c.fill(); [-12.5, 7].forEach((v) => { c.beginPath(); c.roundRect(X(v), Y(5), 5.5 * k, 5 * k, 1.2 * k); c.fill(); });
  return () => { cut(() => { c.moveTo(X(-7.6), Y(14.2)); c.lineTo(X(-5.8), Y(19.6)); c.lineTo(X(5.8), Y(19.6)); c.lineTo(X(7.6), Y(14.2)); c.closePath(); }); [-11.5, 7].forEach((v) => cut(() => c.roundRect(X(v), Y(10.8), 4.5 * k, 2.6 * k, .8 * k))); };
}
/** kind's own picture in one colour with the glow; box 44 x 36 at x, y. */
function warnSign(c, kind, x, y, P) {
  const k = Math.hypot(c.getTransform().a, c.getTransform().b), col = P.rim, line = (w, ...p) => { c.lineWidth = w; c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(...q) : c.moveTo(...q))); c.stroke(); };
  const draw = () => { c.fillStyle = c.strokeStyle = col; c.lineCap = c.lineJoin = 'round'; let after;
    if (kind === 'front') { after = carFlat(c, 22, 24, 30, col); c.strokeStyle = col; line(3, [13, 32.5], [22, 28.5], [31, 32.5]); }
    if (kind === 'brake') { c.lineWidth = 3.2; c.beginPath(); c.arc(22, 18, 11.5, 0, 7); c.stroke(); [[.72, 1.28], [-.28, .28]].forEach(([a, b]) => { c.beginPath(); c.arc(22, 18, 18, a * Math.PI, b * Math.PI); c.stroke(); }); line(3.8, [22, 11.5], [22, 18.5]); c.beginPath(); c.arc(22, 24.4, 2.2, 0, 7); c.fill(); }
    if (kind === 'person') { walker(c, 21, 36, 36, col); }
    if (kind === 'lane') { after = carFlat(c, 25, 33, 24, col); c.strokeStyle = col; line(4, [11, 34], [16, 3]); c.lineCap = 'butt'; c.setLineDash([7, 5]); line(3, [42, 34], [37, 3]); c.setLineDash([]); }
    if (kind === 'blind') { after = carFlat(c, 14, 30, 25, col); c.strokeStyle = col; c.lineCap = 'round'; [9, 15, 21].forEach((r) => { c.lineWidth = 3; c.beginPath(); c.arc(21, 21, r, -.62, .62); c.stroke(); }); }
    if (kind === 'ice') for (let i = 0; i < 6; i++) { c.save(); c.translate(22, 18); c.rotate(i * Math.PI / 3); line(3, [0, 0], [0, -16]); line(2.6, [-4.6, -14], [0, -9.4], [4.6, -14]); c.restore(); }
    return after; };
  c.save(); c.translate(x, y); const l = cv(c.canvas.width, c.canvas.height), q = l.getContext('2d'), m = c.getTransform(), o = c; q.setTransform(m); c = q; const a = draw(); if (a) { c.globalCompositeOperation = 'destination-out'; a(); } c = o;
  c.setTransform(1, 0, 0, 1, 0, 0); c.shadowColor = P.glow; c.shadowBlur = 7 * k; c.drawImage(l, 0, 0); c.restore();
}
/** The triangle with its mark, for every warning alike. */
function warnTriangle(c, x, y, P) {
  const k = Math.hypot(c.getTransform().a, c.getTransform().b); c.save(); c.translate(x, y); c.fillStyle = c.strokeStyle = P.rim; c.lineJoin = 'round'; c.lineWidth = 6; c.shadowColor = P.glow; c.shadowBlur = 7 * k; c.beginPath(); c.moveTo(20, 4); c.lineTo(36.5, 32); c.lineTo(3.5, 32); c.closePath(); c.stroke(); c.shadowColor = 'transparent'; c.fill(); c.stroke();
  c.fillStyle = '#000'; c.beginPath(); c.roundRect(17.8, 11.5, 4.4, 12, 2.2); c.fill(); c.beginPath(); c.arc(20, 28.5, 2.6, 0, 7); c.fill(); c.restore();
}
function warnRow(c, kind, own) { const [t, red] = WARN[kind], P = red ? CAMOVER : CAMOK; own ? warnSign(c, kind, 10, 142, P) : warnTriangle(c, 12, 142, P); txt(c, t, 62, 169.5, 26, red ? P.text : COL.white, { ko: 1 }); }
