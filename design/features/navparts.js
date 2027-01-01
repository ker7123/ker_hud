'use strict';
// Navigation signs, the user's choice (glass, white inside, coloured rim). Box: x 12-81, y 12-88 of the HUD's visible part. On top of scene4base.js, scene4.js.
// One tone for the whole HUD (the user's choice): only the navigation arrows carry the mode's colour; everything else is white and grey, red only for speeding.
const GREY = '#c2c8d0', TRACK = '#474c55', TICK = '#0c0e12', FILL = ['#8d929a', '#d4d8de', '#ffffff'], WGLOW = '#ffffff';
const whiteFill = (g, F) => { (F || FILL).forEach((q, i) => g.addColorStop([0, .6, 1][i], q)); return g; };
const NAVBLUE = { rim: '#58b4ff', foot: '#8accff', glow: '#3f9dff' };
const NAVRED = { rim: '#ff7a5c', foot: '#ffb3a1', glow: '#ff5136' };      // SPORT and SPORT+
const NAVCYAN = { rim: '#45ddff', foot: '#8beaff', glow: '#1fcfff' };      // ECO PRO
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
  exitleft: { name: '왼쪽 출구', flip: 'exit' },
  exit: { name: '오른쪽 출구', path: 'M30 88V70Q30 60 37 53L65 25', tip: [78, 12], dir: 45, side: [27, 14] },
  round: { name: '회전교차로', path: 'M46.5 88V82C46.5 72 64 70 64 54C64 39 46.5 41 46.5 31V29', tip: [MX, 12], dir: 90, lw: 13, hw: 19, len: 21, ring: [46, 55, 17.5, Math.PI * .25, Math.PI * 1.62] },
  roundleft: { name: '회전교차로 왼쪽', path: 'M64 88V54A17.5 17.5 0 0 0 46.5 36.5H31', tip: [12, 36.5], dir: 180, lw: 13, hw: 19, len: 21, ring: [46.5, 54, 17.5, 0, Math.PI * 1.5] },
  under: { name: '지하차도', path: 'M46.5 88V37', tip: [MX, 12], dir: 90, bar: 'over' },
  above: { name: '고가도로', path: 'M46.5 88V37', tip: [MX, 12], dir: 90, bar: 'under' },
  split: { name: '분기 (어느 쪽이든)', path: 'M46.5 88V80Q46.5 70 37 64Q28.5 58 28.5 47V31', tip: [28.5, 12], dir: 90, lw: 13, hw: 16.5, len: 21, twin: 1 },
  tunnel: { name: '터널', path: 'M46.5 88V56', tip: [MX, 33], dir: 90, lw: 16, hw: 20, len: 23, arch: 1 },
  goal: { name: '목적지', pin: 1 },
  forkright: { name: '갈림길 오른쪽', path: 'M30 88V74C30 56 59 58 59 40V37', tip: [59, 12], dir: 90, side: [28, 14] },
};
/** Squared distance of every pixel to the nearest one with on[i] = 1 (Felzenszwalb and Huttenlocher). */
function dist2(on, w, h) {
  const INF = 1e12, f = new Float64Array(w * h), n = Math.max(w, h), v = new Int32Array(n), z = new Float64Array(n + 1), a = new Float64Array(n), d = new Float64Array(n);
  for (let i = 0; i < f.length; i++) f[i] = on[i] ? 0 : INF;
  const line = (m) => { let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < m; q++) { let s; while ((s = (a[q] + q * q - a[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k])) <= z[k]) k--; k++; v[k] = q; z[k] = s; z[k + 1] = INF; } k = 0; for (let q = 0; q < m; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + a[v[k]]; } };
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) a[y] = f[y * w + x]; line(h); for (let y = 0; y < h; y++) f[y * w + x] = d[y]; }
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) a[x] = f[y * w + x]; line(w); for (let x = 0; x < w; x++) f[y * w + x] = d[x]; }
  return f;
}
let RUN = 3.5, FOOT = .45;      // how far the rim's colour goes in (HUD px), how strongly the foot is tinted
const RX = -4, RW = 100, RH = 100, SOFT = {};
/** A shape whose rim colour fades into its inside by the distance from the edge alone, so no line shows anywhere, corners included.
 *  fill(ctx, col): the whole outline; base: colours from foot to head as [x0, y0, x1, y1]; run: how far the colour goes (HUD px);
 *  neck: [x, y, r, round] where the inner corners are rounded (the U-turn only at its neck, or its head would grow onto the way beside it). Kept by key. */
function softShape(key, k, fill, P, base, run, neck) {
  key += '|' + k + P.rim + RUN; if (SOFT[key]) return SOFT[key];
  const S = k * 3, w = Math.ceil(RW * S), h = Math.ceil(RH * S), m = cv(w, h), q = m.getContext('2d'), rgb = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)); q.scale(S, S); q.translate(-RX, 0); fill(q, '#000');
  const px = q.getImageData(0, 0, w, h).data, on = new Uint8Array(w * h), off = new Uint8Array(w * h); for (let i = 0; i < on.length; i++) on[i] = px[i * 4 + 3] > 127 ? 1 : 0;
  if (neck) { const [nx, ny, nr, r] = neck, R2 = (r * S) ** 2, away = dist2(on, w, h), grown = new Uint8Array(w * h); for (let i = 0; i < grown.length; i++) grown[i] = away[i] <= R2 ? 0 : 1; const back = dist2(grown, w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (!on[i] && back[i] > R2 && (x / S + RX - nx) ** 2 + (y / S - ny) ** 2 < nr * nr) on[i] = 1; } }
  for (let i = 0; i < on.length; i++) off[i] = 1 - on[i];
  const d = dist2(off, w, h), out = q.createImageData(w, h), A = rgb(P.rim), F = rgb(P.foot), [x0, y0, x1, y1] = base, L = (x1 - x0) ** 2 + (y1 - y0) ** 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (!on[i]) continue; const u = Math.max(0, Math.min(1, ((x / S + RX - x0) * (x1 - x0) + (y / S - y0) * (y1 - y0)) / L / .5)), e = smooth((Math.sqrt(d[i]) / S - .5) / run);
    for (let j = 0; j < 3; j++) { const b = 255 - (255 - F[j]) * (1 - u) * FOOT; out.data[i * 4 + j] = A[j] + (b - A[j]) * e; } out.data[i * 4 + 3] = 255; }
  q.setTransform(1, 0, 0, 1, 0, 0); q.putImageData(out, 0, 0); return (SOFT[key] = m);
}
/** Every sign glows, always the same (the user's choice); only the metres and the gauge tell how near the turn is. */
function navSign(c, kind, P, no) {
  const T = c.getTransform(), k = Math.hypot(T.a, T.b); let s = SIGNS[kind], id = kind; c.save(); if (s.flip) { id = s.flip; c.translate(2 * MX, 0); c.scale(-1, 1); s = SIGNS[id]; }
  const lw = s.lw || 18, put = (img) => { c.save(); c.imageSmoothingQuality = 'high'; c.shadowColor = P.glow; c.shadowBlur = 9 * k; c.drawImage(img, RX, 0, RW, RH); c.restore(); };
  if (s.pin) {
    put(softShape(id, k, (q) => { const r = 25; q.beginPath(); q.arc(MX, 37, r, Math.PI * .86, Math.PI * 2.14); q.quadraticCurveTo(MX + r * .62, 37 + r * 1.1, MX, 88); q.quadraticCurveTo(MX - r * .62, 37 + r * 1.1, MX - r * Math.cos(Math.PI * .14), 37 + r * Math.sin(Math.PI * .14)); q.closePath(); q.fill(); }, P, [MX, 92, MX, 12], RUN));
    const g = c.createRadialGradient(MX, 37, 6, MX, 37, 11.5); g.addColorStop(0, P.rim); g.addColorStop(1, P.rim + '00'); c.fillStyle = g; c.fillRect(MX - 12, 25, 24, 24); c.restore(); return;
  }
  if (s.side) { c.strokeStyle = DIM; c.lineWidth = 11; c.lineCap = 'butt'; c.beginPath(); c.moveTo(s.side[0], 80); c.lineTo(s.side[0], s.side[1]); c.stroke(); }
  if (s.ring) { c.strokeStyle = DIM; c.lineWidth = lw; c.beginPath(); c.arc(...s.ring); c.stroke(); }
  if (s.arch) { c.strokeStyle = DIM; c.lineWidth = 9; c.lineCap = 'butt'; c.beginPath(); c.moveTo(16.5, 88); c.lineTo(16.5, 46.5); c.arc(MX, 46.5, 30, Math.PI, 0); c.lineTo(76.5, 88); c.stroke(); c.strokeStyle = '#8fa3bf'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(12.9, 88); c.lineTo(12.9, 46.5); c.arc(MX, 46.5, 33.6, Math.PI, 0); c.lineTo(80.1, 88); c.stroke(); }
  const bar = () => { c.fillStyle = '#000'; c.fillRect(12, 52, 69, 21); c.fillStyle = DIM; c.fillRect(12, 55, 69, 15); c.fillStyle = '#8fa3bf'; c.fillRect(12, 55, 69, 1.8); c.fillRect(12, 68.2, 69, 1.8); };
  if (s.bar === 'under') { bar(); c.fillStyle = '#000'; c.fillRect(MX - 13, 50, 26, 25); }
  const a = s.dir * Math.PI / 180, ux = Math.cos(a), uy = -Math.sin(a), hw = s.hw || 25.5, len = s.len || 27, at = (t, n) => [s.tip[0] - ux * t - uy * n, s.tip[1] - uy * t + ux * n], x0 = +s.path.match(/M([\d.]+)/)[1], round = lw > 15 ? 5 : 3.5;
  const one = (q) => { q.lineCap = 'butt'; q.lineWidth = lw; q.stroke(new Path2D(s.path)); q.lineJoin = 'round'; q.lineWidth = 6; q.beginPath(); [at(3.6, 0), at(len - 3, hw - 3), at(len - 3, 3 - hw)].forEach((v, i) => (i ? q.lineTo(...v) : q.moveTo(...v))); q.closePath(); q.fill(); q.stroke(); }, fill = s.twin ? (q) => { q.save(); one(q); q.translate(2 * MX, 0); q.scale(-1, 1); one(q); q.restore(); } : one;
  put(softShape(id, k, fill, P, [x0, 92, ...s.tip], RUN * (lw > 15 ? 1 : .85), [...at(len, 0), id === 'uturn' ? 15.5 : 99, round]));
  if (s.bar === 'over') bar();
  if (s.ring && no) txt(c, no, MX - 1.5, 60, 14, '#ffffff', { b: 1, a: 'center' });
  c.restore();
}
/** A white needle with its glow, for every gauge. pts: its corners. */
function needle(c, pts, glow) { c.save(); c.shadowColor = glow; c.shadowBlur = 6 * c.getTransform().d; for (let i = 0; i < 2; i++) poly(c, pts, '#ffffff'); c.restore(); }
/** The road's vanishing point; on a page without a road, COMFORT's. */
const vanish = () => (typeof C0 !== 'undefined' && V !== undefined ? [C0, V] : [336, 38.7]);
/** The gauge of the way left, as on a wall beside the road: its long edges stay upright, its ends, ticks and needle point to the vanishing point. */
function navWall(c, o) {
  const x = 91, w = 9, y0 = 12, y1 = 88, y = y1 - (y1 - y0) * o.f, [vx, vy] = vanish(), at = (X, Y) => [X, Y + (vy - Y) * (X - x) / (vx - x)], q = (a, b, u, v, f) => poly(c, [at(a, u), at(b, u), at(b, v), at(a, v)], f);
  q(x, x + w, y0, y1, TRACK); q(x, x + w, y, y1, whiteFill(c.createLinearGradient(0, y1, 0, y))); [.25, .5, .75].forEach((k) => { const Y = y1 - (y1 - y0) * k; q(x, x + w, Y - .75, Y + .75, TICK); });
  q(x + w + 1.5, x + w + 4, y0, y1, '#e4e4e4'); needle(c, [at(x - 2.5, y - 1), at(x + w + 6, y - 1), at(x + w + 6, y + 1), at(x - 2.5, y + 1)], WGLOW);
}
/** The whole block: sign, gauge of the way left (f 0..1, built like the RPM gauge, sinks as the turn comes near), road name, metres. */
function navBlock(c, o, P) {
  P = P || NAVBLUE; navSign(c, o.kind, P, o.no);
  navWall(c, o);
  txt(c, o.road, 114, 35, 27, COL.white, { ko: 1 }); txt(c, o.d, 113, 88, 35, COL.white, { b: 1 }); const tw = c.measureText(o.d).width; txt(c, o.u || 'm', 113 + tw + 6, 88, 22, GREY, { b: 1 });
}
/** The turn after the next, under the camera row: x 12-205, y 138-182. Quieter than the turn itself: small sign, no gauge. o: { kind, d, u, road }. two: with the road's name, on two lines. */
function navNext(c, o, P, two) {
  const k = .47, sx = two ? 12 : 63; c.save(); c.translate(sx - 12 * k, 160 - 50 * k); c.scale(k, k); navSign(c, o.kind, P, o.no); c.restore();
  const x = two ? 56 : 107, y = two ? 179 : 170, sz = two ? 22 : 27; txt(c, two ? '이어서 ' + o.road : '이어서', two ? 56 : 12, two ? 156 : 166, two ? 15 : 16, GREY, { ko: 1 });
  txt(c, o.d, x, y, sz, COL.white, { b: 1 }); const w = c.measureText(o.d).width; txt(c, o.u || 'm', x + w + 5, y, Math.round(sz * .64), GREY, { b: 1 });
}
