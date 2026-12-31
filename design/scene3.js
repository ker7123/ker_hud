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
function withRoad(c) {
  const st = Object.assign({}, SCENES[1], { acc: null }), T = picture(c, st, false).filter((t) => t.t !== '87');
  T.forEach((t) => { if (t.t === '순정 속도' || t.t === 'D4' || t.t === 'COMFORT') return; txt(c, t.t, t.r ? 552 : t.x + 3, t.y, Math.max(t.sz, 16) * .95, t.c, { ko: t.ko, b: t.b, a: t.r ? 'right' : 'left' }); });
  stockSpeed(c, '87');
  const m = (395 - 26 - 4.95 / 3.3 * 108 * 0 - 0, .648), xr = (y) => 395 - 169 * (y - HY) / (BY - HY) - 9;      // along the road's left edge
  const w = 15, y0 = 224, y1 = 72, p = gauge(c, { x0: xr(y0) - w, y0, x1: xr(y1) - w, y1, w, f: 2.1 / 7, col: COOL, red: 6.5 / 7 });
  [1, 3, 5, 7].forEach((n) => txt(c, String(n), p.X(n / 7) - 8, p.Y(n / 7) + 5, 12, '#a9bccb', { a: 'right' }));
  txt(c, 'D4', 10, 254, 30, COL.white, { b: 1 }); txt(c, 'COMFORT', 11, 271, 13, COL.cyan);
}
function sport(c, o) {
  stockSpeed(c, o.kmh);
  const p = gauge(c, { x0: 372, y0: 254, x1: 232, y1: 22, w: 34, f: o.rpm / 7, col: o.col, back: 26, red: 6.5 / 7 });
  for (let n = 0; n <= 7; n++) { const near = Math.abs(n - o.rpm) <= .5; txt(c, String(n), p.X(n / 7) + 76, p.Y(n / 7) + (n ? 6 : -3), near ? 19 : 14, near ? '#ffffff' : '#93a7b8', { b: near }); }
  const q = c.createLinearGradient(370, 0, 556, 0); q.addColorStop(0, '#ffffff'); q.addColorStop(1, '#8fb4c844'); c.strokeStyle = q; c.lineWidth = 2; c.beginPath(); c.moveTo(370, 255); c.lineTo(512, 255); c.lineTo(520, 249); c.lineTo(556, 249); c.stroke();
  txt(c, o.gear, 552, 72, 56, COL.white, { b: 1, a: 'right' }); txt(c, o.mode, 552, 93, 14, o.col.glow, { a: 'right' });
  [[o.ps, 'PS', o.ps / 387, 168], [o.nm, 'Nm', o.nm / 500, 212]].forEach(([v, u, f, y]) => { txt(c, String(v), 520, y, 24, COL.white, { b: 1, a: 'right' }); txt(c, u, 525, y, 14, '#a9bccb'); const x = 452, w = 100;
    c.fillStyle = '#3b5262'; c.fillRect(x, y + 8, w, 2); const b = c.createLinearGradient(x, 0, x + w * f, 0); b.addColorStop(0, o.col.mid); b.addColorStop(1, o.col.hi); c.fillStyle = b; c.fillRect(x, y + 7, w * f, 4); });
  if (o.shift) { for (let i = 0; i < 8; i++) { c.fillStyle = i < 3 ? '#ffd400' : i < 5 ? '#ff7a00' : '#ff1a1a'; c.fillRect(10 + i * 25, 12, 21, 12); } txt(c, o.rpm.toFixed(1), 10, 62, 34, COL.white, { b: 1 }); }
}
async function sheet3() {
  await Promise.all(['900 20px SE', '800 20px SE', '700 20px Pre'].map((f) => document.fonts.load(f, '가A1')));
  add(screen(withRoad), '① 테슬라모드에 얇게', '도로를 따라 RPM. 차선은 잡힌 선만, 멀수록 흐리게');
  const S = { kmh: '98', rpm: 4.2, col: WARM, gear: 'S4', mode: 'SPORT', ps: 245, nm: 410 };
  add(screen((c) => sport(c, S)), '② SPORT: 게이지를 크게', '보내 주신 화면과 같은 기울기 방향, 오른쪽에 마력·토크');
  add(screen((c) => sport(c, { kmh: '132', rpm: 6.6, col: HOT, gear: 'M3', mode: 'SPORT+', ps: 372, nm: 430, shift: 1 })), '③ SPORT+: 레드존', '빨강으로 바뀌고 왼쪽 위에 시프트 라이트');
  add(day(screen((c) => sport(c, S))), '④ ②를 낮 도로 위에서', '어두운 유리는 옅어지고 밝은 선과 채움이 남음 (대략 합성)');
}

/** The road as the camera gives it: every line only as far as it is seen (z, m), then faint; an outer line not seen is not drawn. */
function road(c) {
  const seen = [[-4.95, 26], [-1.65, 33], [1.65, 45], [4.95, 0]], fade = (z, col, a0) => { const g = c.createLinearGradient(0, BY, 0, PY(FAR)), at = (v) => (BY - PY(v)) / (BY - PY(FAR)); g.addColorStop(0, col + a0); g.addColorStop(at(z * .8), col + a0); g.addColorStop(Math.min(1, at(z * 1.5)), col + '30'); g.addColorStop(1, col + '18'); return g; };
  ground(c, -4.95, 1.65, 0, FAR, fade(45, '#1a2438', 'ff')); const n = 14;
  for (let i = 0; i < n; i++) { const a = Math.round(255 * (1 - (i + .5) / n)).toString(16).padStart(2, '0'); ground(c, 1.65 + i * 3.3 / n, 1.65 + (i + 1) * 3.3 / n, 0, 60, '#1a2438' + a); }
  seen.forEach(([x, z]) => { if (!z) return; const g = fade(z, '#eef4fc', 'ff'), lw = .12; if (Math.abs(x) > 2) ground(c, x - lw, x + lw, 0, FAR, g); else for (let a = 1.2; a < FAR; a += 9) ground(c, x - lw, x + lw, a, Math.min(FAR, a + 4.2), g); });
}
