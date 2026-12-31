'use strict';
// Slanted glass gauge (own drawing, after the idea of a leaning gauge), on top of scene2.js. HUD px as there.
const WARM = { lo: '#7a1420', mid: '#ff5a2a', hi: '#ffd9a0', glow: '#ff8a4a', edge: '#ffe9d6' }, COOL = { lo: '#0b3f8f', mid: '#1f86ff', hi: '#bff0ff', glow: '#3fd6ff', edge: '#e3f4ff' }, HOT = { lo: '#8f0010', mid: '#ff2020', hi: '#ffd0c0', glow: '#ff3b3b', edge: '#ffe0dc' };
/** g: { x0, y0 (foot), x1, y1 (top), w, f 0..1, col, back (second glass, px), ticks: n, red } */
function gauge(c, g) {
  const X = (t) => g.x0 + (g.x1 - g.x0) * t, Y = (t) => g.y0 + (g.y1 - g.y0) * t, C = g.col, w = g.w;
  const strip = (a, b, off, ww, fill) => poly(c, [[X(a) + off, Y(a)], [X(b) + off, Y(b)], [X(b) + off + ww, Y(b)], [X(a) + off + ww, Y(a)]], fill);
  const lg = (stops) => { const q = c.createLinearGradient(0, g.y0, 0, g.y1); stops.forEach(([p, col]) => q.addColorStop(Math.max(0, Math.min(1, p)), col)); return q; };
  if (g.back) { strip(0, 1, w + 2, g.back, lg([[0, C.lo + '66'], [g.f - .16, C.mid + '55'], [g.f, C.hi + 'dd'], [g.f + .1, '#3a5f8a66'], [1, '#23405f55']])); strip(0, 1, w + 1 + g.back, 1, '#9fb6cc99'); }
  strip(0, 1, 0, w, lg([[0, '#10283a'], [1, '#1d4a5e']]));
  c.save(); c.beginPath(); [[0, 0], [1, 0], [1, w], [0, w]].forEach(([t, o], i) => (i ? c.lineTo(X(t) + o, Y(t)) : c.moveTo(X(t) + o, Y(t)))); c.clip();      // hatching of the empty part
  c.strokeStyle = '#4f8ca055'; c.lineWidth = 1; for (let t = g.f; t < 1; t += 3.4 / Math.abs(g.y1 - g.y0)) { c.beginPath(); c.moveTo(X(t) - 4, Y(t)); c.lineTo(X(t) + w + 4, Y(t)); c.stroke(); } c.restore();
  if (g.red) strip(g.red, 1, w - 5, 4, '#ff2a2a');
  strip(0, g.f, 0, w, lg([[0, C.lo], [g.f * .6, C.mid], [g.f, C.hi]]));
  strip(0, 1, -2.5, 3, lg([[0, '#ffffff'], [g.f, '#ffffff'], [g.f + .04, '#a9bccb'], [1, '#dce6ee']]));
  const nx = X(g.f), ny = Y(g.f), r = w * 1.7, q = c.createRadialGradient(0, 0, 0, 0, 0, r); [[0, '88'], [.25, '55'], [.55, '1e'], [1, '00']].forEach(([a, h]) => q.addColorStop(a, C.glow + h)); c.save(); c.translate(nx + w / 2, ny); c.scale(1.25, .55); c.fillStyle = q; c.fillRect(-r, -r, 2 * r, 2 * r); c.restore();   // flat, along the needle
  const nw = w + (g.back || 0) + 8, nl = c.createLinearGradient(nx - 6, 0, nx + nw, 0); nl.addColorStop(0, '#fff'); nl.addColorStop(.6, '#fff'); nl.addColorStop(1, '#ffffff00'); c.fillStyle = nl; c.fillRect(nx - 5, ny - 1.5, nw, 3);
  strip(1, 1.006, -2, w + 2, '#dce6ee');
  return { X, Y };
}
const txt = (c, t, x, y, sz, col, o) => { o = o || {}; c.font = `${o.ko ? 700 : o.b ? 900 : 800} ${sz}px ${o.ko ? 'Pre' : 'SE'}`; c.textAlign = o.a || 'left'; c.fillStyle = col || COL.white; c.fillText(t, x, y); };
function screen(draw) { const c = cv(VW * 2, VH * 2), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.scale(2, 2); draw(g); return c; }
const stockSpeed = (c, v) => { txt(c, v, 224, 268, 36, '#5d6878', { b: 1, a: 'right' }); txt(c, '순정 속도', 106, 276, 10, '#5d6878', { ko: 1 }); };
/** The road as the camera gives it: every line only as far as it is seen (z, m), then faint; an outer line not seen is not drawn. */
function road(c) {
  const seen = LINES, fade = (z, col, a0) => { const g = c.createLinearGradient(0, BY, 0, PY(FAR)), at = (v) => (BY - PY(v)) / (BY - PY(FAR)); g.addColorStop(0, col + a0); g.addColorStop(at(z * .8), col + a0); g.addColorStop(Math.min(1, at(z * 1.5)), col + '30'); g.addColorStop(1, col + '18'); return g; };
  ground(c, -4.95, 1.65, 0, FAR, fade(45, '#1a2438', 'ff')); const n = 14;
  for (let i = 0; i < n; i++) { const a = Math.round(255 * (1 - (i + .5) / n)).toString(16).padStart(2, '0'); ground(c, 1.65 + i * 3.3 / n, 1.65 + (i + 1) * 3.3 / n, 0, 60, '#1a2438' + a); }
  seen.forEach(([x, z]) => { if (!z) return; const g = fade(z, '#eef4fc', 'ff'), lw = .12; if (Math.abs(x) > 2) ground(c, x - lw, x + lw, 0, FAR, g); else for (let a = 1.2; a < FAR; a += 9) ground(c, x - lw, x + lw, a, Math.min(FAR, a + 4.2), g); });
}

let LINES = [[-4.95, 30], [-1.65, 40], [1.65, 50], [4.95, 0]];
const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
/** The whole Tesla view: road, cars (carmodel.py's picture), marks and letters. */
function view(c, o) {
  road(c);
  for (let y = 196; y < 280; y++) { const k = Math.min(1, (y - 196) / 34), g = c.createLinearGradient(226, 0, 266, 0), h = Math.round(255 * k).toString(16).padStart(2, '0'); g.addColorStop(0, '#000000' + h); g.addColorStop(1, '#00000000'); c.fillStyle = g; c.fillRect(150, y, 116, 1); }      // BMW's own speed stands here: the road gives way
  if (o.warn) { const q = c.createLinearGradient(PX(0, 0), 0, PX(1.65, 0), 0); q.addColorStop(0, '#ff9a1f00'); q.addColorStop(1, '#ff9a1f77'); ground(c, 0, 1.65, 0, 50, q); ground(c, 1.45, 1.85, 0, 70, COL.amber); const x = PX(3.3, 3.6), y = PY(3.6), r = 92, g = c.createRadialGradient(0, 0, 8, 0, 0, r); g.addColorStop(0, '#ff9a1fcc'); g.addColorStop(.55, '#ff9a1f77'); g.addColorStop(1, '#ff9a1f00'); c.save(); c.translate(x, y - 4); c.scale(1, .5); c.fillStyle = g; c.fillRect(-r, -r, 2 * r, 2 * r); c.restore(); }
  if (o.acc) { ground(c, -1.5, 1.5, 1, 19.5, GREEN_FILL(c)); [9.6, 11.6, 14, 16.9].forEach((z, i) => ground(c, -1.05, 1.05, z, z * 1.1 + .3, i < o.acc.gap ? '#4be38f' : '#2c5a49')); }
  if (o.rpm) { const xr = (y) => PX(-4.95, 0) + (CX - PX(-4.95, 0)) * (BY - y) / (BY - HY) - 27, p = gauge(c, { x0: xr(214), y0: 214, x1: xr(108), y1: 108, w: 12, f: o.rpm / 7, col: COOL, red: 6.5 / 7 }); [1, 3, 5, 7].forEach((n) => txt(c, String(n), p.X(n / 7) - 8, p.Y(n / 7) + 5, 12, '#a9bccb', { a: 'right' })); }
  c.drawImage(o.img, 0, 0, VW, VH);
  const L = o.box.find((b) => b.lead); if (L) { const [x0, y0, x1, y1] = L.box, w = x1 - x0; bracket(c, x0 - w * .22, y0 - w * .12, w * 1.44, y1 - y0 + w * .24, o.acc ? COL.green : COL.cyan, 1.8); }
  if (o.turn) { arrow(c, 'right', 10, 8, 50, COL.white); txt(c, o.turn, 70, 36, 28, COL.white, { b: 1 }); txt(c, '테헤란로', 71, 58, 16, COL.dim, { ko: 1 }); }
  if (o.lanes) { const n = o.lanes.length, w = 28, x0 = CX - n * w / 2; o.lanes.forEach((l, i) => { const on = o.best.includes(i); if (on) { c.fillStyle = COL.blue; c.fillRect(x0 + i * w + 1, 4, w - 2, 38); } arrow(c, l, x0 + i * w + 2, 11, 24, on ? '#fff' : '#6f819c'); }); }
  txt(c, o.gap[0], 552, 74, 24, COL.white, { b: 1, a: 'right' }); txt(c, o.gap[1], 552, 94, 15, COL.cyan, { a: 'right' });
  stockSpeed(c, o.kmh || '87'); txt(c, 'D4', 10, 254, 30, COL.white, { b: 1 }); txt(c, 'COMFORT', 11, 271, 13, COL.cyan);
  if (o.acc) { accIcon(c, 112, 178, 34, COL.green); txt(c, o.acc.set, 154, 206, 29, COL.green, { b: 1 }); }
}
/** Lines through the road's and the cars' edges: they all meet at one point. */
function check(c, o) {
  c.globalAlpha = .55; view(c, o); c.globalAlpha = 1; c.lineWidth = .8; const run = (X, Y, z0, col) => { const s0 = (z) => 1 / (1 + z / D), H = (BY - HY) / (LANE_PX / LANE_M), k = LANE_PX / LANE_M; c.strokeStyle = col; c.beginPath(); c.moveTo(CX + X * k * s0(z0), HY + (H - Y) * k * s0(z0)); c.lineTo(CX, HY); c.stroke(); };
  [-4.95, -1.65, 1.65, 4.95].forEach((x) => run(x, 0, 0, '#ffffffaa'));
  o.box.forEach((b) => { if (b.kind === 'truck') [[-1.2, 3.3], [1.2, 3.3], [1.2, 1]].forEach(([x, y]) => run(b.X + x, y, b.Z, '#ffd400')); else [[-.94, 0], [.94, 0], [-.6, b.kind === 'x4' ? 1.58 : 1.4], [.6, b.kind === 'x4' ? 1.58 : 1.4]].forEach(([x, y]) => run(b.X + x, y, b.Z + (y ? 1.9 : 0), '#ffd400')); });
  c.fillStyle = '#ff3b3b'; c.beginPath(); c.arc(CX, HY, 4, 0, 7); c.fill(); c.strokeStyle = '#ff3b3b88'; c.beginPath(); c.moveTo(180, HY); c.lineTo(562, HY); c.stroke(); txt(c, '소실점', CX + 9, HY - 7, 14, '#ff6b6b', { ko: 1 });
}
async function sheet4(which) {
  await Promise.all(['900 20px SE', '800 20px SE', '700 20px Pre'].map((f) => document.fonts.load(f, '가A1')));
  if (which === 'close') { for (const [n, t, x] of [['1', '내 차', '반광'], ['2', '앞차', '반광 흰색, 멀리서 본 각도'], ['3', '오른쪽 차로', '반광 흰색, 왼쪽 옆면이 보임'], ['4', '왼쪽 차로', '반광 흰색, 오른쪽 옆면이 보임']]) { const i = await load(`close-${n}.png`), c = cv(1124, 560), g = c.getContext('2d'); g.fillStyle = '#0b0f17'; g.fillRect(0, 0, 1124, 560); g.drawImage(i, 562 - 370, 0, 740, 560); add(c, t, x); } return; }
  const I = {}; for (const n of ['a', 'b']) I[n] = { img: await load(`cars-${n}.png`), box: BOX[n] };
  const nav = Object.assign({}, I.a, { gap: ['20 m', '-3 km/h'], rpm: 2.1, turn: '300 m', lanes: ['left', 'upl', 'up', 'up', 'upr', 'right'], best: [4, 5] }), full = screen((c) => view(c, nav));
  add(full, '① 길안내 + 테슬라뷰', '내 차, 앞차, 옆 차로 차, 트럭');
  add(screen((c) => view(c, Object.assign({}, I.a, { gap: ['20 m', '0 km/h'], acc: { set: '110', gap: 3 } }))), '② ACC로 따라갈 때', '초록 = ACC 켜짐, 막대 = 거리 단계');
  add(screen((c) => view(c, Object.assign({}, I.b, { gap: ['26 m', '-1 km/h'], rpm: 1.8, warn: 1 }))), '③ 사각지대 + 오른쪽 깜빡이', '오른쪽 램프가 주황으로 켜짐');
  const one = cv(562, 280), g1 = one.getContext('2d'), up = cv(1124, 560); g1.imageSmoothingQuality = 'high'; g1.drawImage(full, 0, 0, 562, 280); up.getContext('2d').imageSmoothingEnabled = false; up.getContext('2d').drawImage(one, 0, 0, 1124, 560); add(up, '④ ①을 실제 HUD 픽셀로', '562×280 그대로 확대. 차에서 보일 선명도에 가까움');
}
