'use strict';
// Navigation signs, the user's choice (glass, white inside, coloured rim). Box: x 12-81, y 12-88 of the HUD's visible part. On top of scene4base.js, scene4.js.
const NAVBLUE = { rim: '#58b4ff', foot: '#8accff', glow: '#3f9dff', text: '#8accff', fill: ['#0b3f8f', '#1f86ff', '#bfe6ff'] };
const NAVRED = { rim: '#ff7a5c', foot: '#ffb3a1', glow: '#ff5136', text: '#ffa08c', fill: ['#7a1420', '#ff5a2a', '#ffd9a0'] };      // SPORT and SPORT+
const NAVCYAN = { rim: '#45ddff', foot: '#8beaff', glow: '#1fcfff', text: '#7fe6ff', fill: ['#006a85', '#1cc4e8', '#d6fcff'] };      // ECO PRO
const DIM = '#46566e', MX = 46.5;
/** path: SVG path of the way's middle, ending inside the head; tip, dir (degrees, 0 = right, 90 = up); under/over: drawn before/after; hw, lw: half head, way width. */
const SIGNS = {
  left: { name: '좌회전', path: 'M72 88V56Q72 38 54 38H37', tip: [12, 38], dir: 180 },
  right: { name: '우회전', flip: 'left' },
  up: { name: '직진', path: 'M46.5 88V37', tip: [MX, 12], dir: 90 },
  uturn: { name: '유턴', path: 'M72 88V40A18.75 18.75 0 0 0 34.5 40V54', tip: [34.5, 78], dir: 270 },
  slightleft: { name: '왼쪽 방향', path: 'M66 88V66Q66 56 59 49L35 25', tip: [22, 12], dir: 135 },
  slightright: { name: '오른쪽 방향', flip: 'slightleft' },
  forkleft: { name: '갈림길 왼쪽', flip: 'forkright' },
  exit: { name: '오른쪽 출구', path: 'M30 88V70Q30 60 37 53L65 25', tip: [78, 12], dir: 45, side: [27, 14] },
  round: { name: '회전교차로', path: 'M46.5 88V82C46.5 72 64 70 64 54C64 39 46.5 41 46.5 31V29', tip: [MX, 12], dir: 90, lw: 13, hw: 19, len: 21, ring: [46, 55, 17.5, Math.PI * .25, Math.PI * 1.62] },
  roundleft: { name: '회전교차로 왼쪽', path: 'M64 88V54A17.5 17.5 0 0 0 46.5 36.5H31', tip: [12, 36.5], dir: 180, lw: 13, hw: 19, len: 21, ring: [46.5, 54, 17.5, 0, Math.PI * 1.5] },
  under: { name: '지하차도', path: 'M46.5 88V37', tip: [MX, 12], dir: 90, bar: 'over' },
  above: { name: '고가도로', path: 'M46.5 88V37', tip: [MX, 12], dir: 90, bar: 'under' },
  goal: { name: '목적지', pin: 1 },
  forkright: { name: '갈림길 오른쪽', path: 'M30 88V74C30 56 59 58 59 40V37', tip: [59, 12], dir: 90, side: [28, 14] },
};
/** The rim's colour running softly into a shape: fill(ctx) paints the inside, sg = how far it runs (HUD px). */
function rimInside(c, fill, col, sg) {
  const W = c.canvas.width, H = c.canvas.height, m = c.getTransform(), k = Math.hypot(m.a, m.b), layer = () => cv(W, H).getContext('2d'), mask = layer(), out = layer(), res = layer();
  mask.setTransform(m); fill(mask);      // the whole shape as one picture
  out.fillStyle = col; out.fillRect(0, 0, W, H); out.globalCompositeOperation = 'destination-out'; out.drawImage(mask.canvas, 0, 0);      // everything but the shape
  res.filter = `blur(${sg * k}px)`; res.drawImage(out.canvas, 0, 0); res.globalAlpha = .6; res.drawImage(out.canvas, 0, 0); res.filter = 'none'; res.globalAlpha = 1; res.globalCompositeOperation = 'destination-in'; res.drawImage(mask.canvas, 0, 0);      // blurred, and kept to the inside
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.shadowColor = 'transparent'; c.drawImage(res.canvas, 0, 0); c.restore();
}
/** Every sign glows, always the same (the user's choice); only the metres and the gauge tell how near the turn is. */
function navSign(c, kind, P, no) {
  const ctx = c;
  const blur = 9 * c.getTransform().d;
  let s = SIGNS[kind]; c.save(); if (s.flip) { c.translate(2 * MX, 0); c.scale(-1, 1); s = SIGNS[s.flip]; }
  const lw = s.lw || 18, rim = P.rim, white = '#ffffff';
  if (s.pin) {
    const pin = (r, y, k, c2) => { const c = c2 || ctx; c.beginPath(); c.arc(MX, 37, r, Math.PI * .86, Math.PI * 2.14); c.quadraticCurveTo(MX + r * .62, 37 + r * 1.1, MX, y); c.quadraticCurveTo(MX - r * .62, 37 + r * 1.1, MX - r * Math.cos(Math.PI * .14), 37 + r * Math.sin(Math.PI * .14)); c.closePath(); c.fillStyle = k; c.fill(); }, g = c.createLinearGradient(0, 88, 0, 14); g.addColorStop(0, P.foot); g.addColorStop(.5, white); g.addColorStop(1, white);
    c.save(); c.shadowColor = P.glow; c.shadowBlur = blur; pin(25, 88, rim); c.restore(); pin(23, 83.5, g); rimInside(c, (q) => pin(23, 83.5, '#000', q), P.rim, 3.2); c.fillStyle = rim; c.beginPath(); c.arc(MX, 37, 9.5, 0, 7); c.fill(); c.restore(); return;
  }
  if (s.side) { c.strokeStyle = DIM; c.lineWidth = 11; c.lineCap = 'butt'; c.beginPath(); c.moveTo(s.side[0], 80); c.lineTo(s.side[0], s.side[1]); c.stroke(); }
  if (s.ring) { c.strokeStyle = DIM; c.lineWidth = lw; c.beginPath(); c.arc(...s.ring); c.stroke(); }
  const bar = () => { c.fillStyle = '#000'; c.fillRect(12, 52, 69, 21); c.fillStyle = DIM; c.fillRect(12, 55, 69, 15); c.fillStyle = '#8fa3bf'; c.fillRect(12, 55, 69, 1.8); c.fillRect(12, 68.2, 69, 1.8); };
  if (s.bar === 'under') { bar(); c.fillStyle = '#000'; c.fillRect(MX - 13, 50, 26, 25); }
  const a = s.dir * Math.PI / 180, ux = Math.cos(a), uy = -Math.sin(a), hw = s.hw || 25.5, len = s.len || 27, way = new Path2D(s.path);
  const shape = (col, w, r, c2) => { const c = c2 || ctx; c.fillStyle = c.strokeStyle = col; c.lineCap = 'butt'; c.lineWidth = w; c.stroke(way); const p = 3.6, b = len - 3, h = hw - 3, q = (t, n) => [s.tip[0] - ux * t - uy * n, s.tip[1] - uy * t + ux * n]; c.lineJoin = 'round'; c.lineWidth = r * 2; c.beginPath(); [q(p, 0), q(b, h), q(b, -h)].forEach((v, k) => (k ? c.lineTo(...v) : c.moveTo(...v))); c.closePath(); c.fill(); c.stroke(); };
  const x0 = +s.path.match(/M([\d.]+)/)[1], g = c.createLinearGradient(x0, 92, ...s.tip); g.addColorStop(0, P.foot); g.addColorStop(.45, white); g.addColorStop(1, white);
  c.save(); c.shadowColor = P.glow; c.shadowBlur = blur; shape(rim, lw, 3); c.restore(); shape(rim, lw, 3); shape(g, lw - 3.6, 1.2); rimInside(c, (q) => shape('#000', lw - 3.6, 1.2, q), P.rim, lw > 15 ? 3 : 2.1);
  c.fillStyle = rim; c.fillRect(x0 - lw / 2, 86.2, lw, 1.8);
  if (s.bar === 'over') bar();
  if (s.ring && no) txt(c, no, MX - 1.5, 60, 14, '#ffffff', { b: 1, a: 'center' });
  c.restore();
}
/** A white needle with the mode's glow, for every gauge. pts: its corners. */
function needle(c, pts, glow) { c.save(); c.shadowColor = glow; c.shadowBlur = 7 * c.getTransform().d; for (let i = 0; i < 3; i++) poly(c, pts, '#ffffff'); c.restore(); }
/** The whole block: sign, gauge of the way left (f 0..1, built like the RPM gauge, sinks as the turn comes near), road name, metres. */
function navBlock(c, o, P) {
  P = P || NAVBLUE; navSign(c, o.kind, P, o.no);
  const x = 91, w = 9, y0 = 12, y1 = 88, y = y1 - (y1 - y0) * o.f, g = c.createLinearGradient(0, y1, 0, y); P.fill.forEach((q, i) => g.addColorStop([0, .6, 1][i], q));
  c.fillStyle = '#4a4f58'; c.fillRect(x, y0, w, y1 - y0); c.fillStyle = g; c.fillRect(x, y, w, y1 - y); c.fillStyle = '#0a0f18'; [.25, .5, .75].forEach((q) => c.fillRect(x, y1 - (y1 - y0) * q - .75, w, 1.5));
  c.fillStyle = '#e4e4e4'; c.fillRect(x + w + 1.5, y0, 2.5, y1 - y0); needle(c, [[x - 2.5, y - 1], [x + w + 6, y - 1], [x + w + 6, y + 1], [x - 2.5, y + 1]], P.glow);
  const col = o.near ? P.text : null; txt(c, o.road, 114, 35, 27, COL.white, { ko: 1 }); txt(c, o.d, 113, 88, 35, col || COL.white, { b: 1 }); const tw = c.measureText(o.d).width; txt(c, o.u || 'm', 113 + tw + 6, 88, 22, col || '#c9d5e4', { b: 1 });
}
