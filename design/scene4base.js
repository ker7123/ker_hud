'use strict';
// HUD mock-up: the part of the HUD the windscreen shows, 562 x 280 (HUD px x 119-681, y 100-380). Black = see-through.
const VW = 562, VH = 280, CX = 398, HY = 32, BY = 276, D = 12.3, LANE_PX = 136, LANE_M = 3.3, FAR = 160;   // the same camera as carmodel.py CAM
const s = (z) => 1 / (1 + z / D), PX = (x, z) => CX + x / LANE_M * LANE_PX * s(z), PY = (z) => HY + (BY - HY) * s(z);
const zAt = (y) => D * ((BY - HY) / (y - HY) - 1);
const COL = { blue: '#1f86ff', cyan: '#3fd6ff', amber: '#ff9a1f', red: '#ff3b3b', white: '#f4f7fb', dim: '#8fa3bf', green: '#3ddc84' };
const PAL = {
  own: { top: '#ffffff', body: '#dfe6ef', mid: '#aab6c6', low: '#6d7b90', glass: '#26344a', glint: '#6f8bb0' },
  car: { top: '#c3cde2', body: '#8f9dbd', mid: '#66749a', low: '#434f70', glass: '#17202f', glint: '#4a6088' },
  lead: { top: '#dbe9ff', body: '#a3b8dc', mid: '#7389b4', low: '#4a5b82', glass: '#17202f', glint: '#5c79a8' },
};
function poly(c, pts, fill) { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fillStyle = fill; c.fill(); }
/** A coupe-SUV from behind (own drawing). x: middle, yb: ground, w: width. */
function car(c, x, yb, w, pal, o) {
  o = o || {}; const k = w / 100, X = (v) => x + (v - 50) * k, Y = (v) => yb - v * k, P = pal;
  const both = (f) => { f((v) => v); f((v) => 100 - v); };
  if (o.glow) { const r = w * .95, g = c.createRadialGradient(x, yb - w * .3, w * .2, x, yb - w * .3, r); g.addColorStop(0, o.glow + 'cc'); g.addColorStop(.55, o.glow + '55'); g.addColorStop(1, o.glow + '00'); c.save(); c.translate(0, (yb - w * .3) * .35); c.scale(1, .65); c.fillStyle = g; c.fillRect(x - r, yb - w * .3 - r, r * 2, r * 2); c.restore(); }
  both((m) => poly(c, [[X(m(7)), Y(0)], [X(m(23)), Y(0)], [X(m(23)), Y(20)], [X(m(6)), Y(20)]], '#0d1119'));
  both((m) => poly(c, [[X(m(-4)), Y(60)], [X(m(9)), Y(61)], [X(m(10)), Y(54)], [X(m(-1)), Y(53)]], P.mid));
  poly(c, [[X(14), Y(54)], [X(24), Y(75)], [X(32), Y(82)], [X(68), Y(82)], [X(76), Y(75)], [X(86), Y(54)]], P.body);          // roof and pillars
  poly(c, [[X(32), Y(82)], [X(68), Y(82)], [X(73), Y(78)], [X(27), Y(78)]], P.top);
  poly(c, [[X(21), Y(57)], [X(30), Y(75)], [X(70), Y(75)], [X(79), Y(57)]], P.glass);
  poly(c, [[X(30), Y(59)], [X(37), Y(74)], [X(46), Y(74)], [X(39), Y(59)]], P.glint);
  const g = c.createLinearGradient(0, Y(58), 0, Y(16)); g.addColorStop(0, P.body); g.addColorStop(.45, P.body); g.addColorStop(.6, P.mid); g.addColorStop(1, P.low);
  poly(c, [[X(5), Y(16)], [X(0), Y(34)], [X(1), Y(46)], [X(9), Y(56)], [X(91), Y(56)], [X(99), Y(46)], [X(100), Y(34)], [X(95), Y(16)]], g);   // hips
  poly(c, [[X(9), Y(56)], [X(17), Y(59)], [X(83), Y(59)], [X(91), Y(56)], [X(88), Y(53)], [X(12), Y(53)]], P.top);                         // lip
  poly(c, [[X(33), Y(43)], [X(67), Y(43)], [X(63), Y(29)], [X(37), Y(29)]], P.low);
  poly(c, [[X(39), Y(40)], [X(61), Y(40)], [X(61), Y(33)], [X(39), Y(33)]], '#eef3f8');
  poly(c, [[X(10), Y(22)], [X(90), Y(22)], [X(86), Y(7)], [X(14), Y(7)]], '#141b28');
  both((m) => poly(c, [[X(m(17)), Y(16)], [X(m(31)), Y(16)], [X(m(29)), Y(9)], [X(m(19)), Y(9)]], P.mid));
  const lamp = (m, col, hi) => { poly(c, [[X(m(2)), Y(49)], [X(m(29)), Y(49)], [X(m(26)), Y(44)], [X(m(13)), Y(43)], [X(m(11)), Y(37)], [X(m(2)), Y(38)]], col);
    poly(c, [[X(m(4)), Y(47.5)], [X(m(27)), Y(47.5)], [X(m(26)), Y(45.7)], [X(m(4)), Y(45.7)]], hi); };
  lamp((v) => v, o.left ? COL.amber : '#e0212f', o.left ? '#ffe2a8' : '#ff7a7a'); lamp((v) => 100 - v, o.right ? COL.amber : '#e0212f', o.right ? '#ffe2a8' : '#ff7a7a');
  if (o.left || o.right) { const lx = X(o.left ? 6 : 94), ly = Y(44), r = w * .3, q = c.createRadialGradient(lx, ly, 0, lx, ly, r); q.addColorStop(0, '#ffb03faa'); q.addColorStop(.35, '#ff9a1f66'); q.addColorStop(1, '#ff9a1f00'); c.fillStyle = q; c.fillRect(lx - r, ly - r, 2 * r, 2 * r); }
}
function truck(c, x, yb, w, P) {
  const k = w / 100, X = (v) => x + (v - 50) * k, Y = (v) => yb - v * k;
  poly(c, [[X(6), Y(0)], [X(26), Y(0)], [X(26), Y(20)], [X(6), Y(20)]], '#0d1119'); poly(c, [[X(74), Y(0)], [X(94), Y(0)], [X(94), Y(20)], [X(74), Y(20)]], '#0d1119');
  poly(c, [[X(0), Y(14)], [X(100), Y(14)], [X(100), Y(130)], [X(0), Y(130)]], P.mid);
  poly(c, [[X(5), Y(28)], [X(48.5), Y(28)], [X(48.5), Y(124)], [X(5), Y(124)]], P.body); poly(c, [[X(51.5), Y(28)], [X(95), Y(28)], [X(95), Y(124)], [X(51.5), Y(124)]], P.body);
  poly(c, [[X(0), Y(130)], [X(100), Y(130)], [X(100), Y(124)], [X(0), Y(124)]], P.top);
  poly(c, [[X(3), Y(24)], [X(22), Y(24)], [X(22), Y(17)], [X(3), Y(17)]], '#e0212f'); poly(c, [[X(78), Y(24)], [X(97), Y(24)], [X(97), Y(17)], [X(78), Y(17)]], '#e0212f');
}
/** A strip of road between two x (metres, may be functions of z). */
function ground(c, xl, xr, z0, z1, fill) { const L = [], R = [], n = 40; for (let i = 0; i <= n; i++) { const y = PY(z0) + (PY(z1) - PY(z0)) * i / n, z = zAt(y); L.push([PX(typeof xl === 'function' ? xl(z) : xl, z), y]); R.unshift([PX(typeof xr === 'function' ? xr(z) : xr, z), y]); } poly(c, L.concat(R), fill); }
function road(c, st, dot) {
  const g = c.createLinearGradient(0, PY(FAR), 0, BY); g.addColorStop(0, '#0b1220'); g.addColorStop(1, dot ? '#1c2638' : '#1a2438');
  ground(c, -4.95, 4.95, 0, FAR, dot ? '#162033' : g);
  if (st.laneFill) { const q = c.createLinearGradient(0, PY(FAR), 0, BY); q.addColorStop(0, st.laneFill.c + '10'); q.addColorStop(1, st.laneFill.c + (st.laneFill.a || '55')); ground(c, st.laneFill.x - 1.65, st.laneFill.x + 1.65, 0, FAR, dot ? '#12386f' : q); }
  if (st.warnHalf) { const q = c.createLinearGradient(PX(0, 0), 0, PX(1.65, 0), 0); q.addColorStop(0, '#ff9a1f00'); q.addColorStop(1, '#ff9a1f88'); ground(c, 0, 1.65, 0, FAR, q); }
  const lw = dot ? .17 : .12, edge = '#dfe8f5';
  ground(c, -4.95 - lw, -4.95 + lw, 0, FAR, edge); ground(c, 4.95 - lw, 4.95 + lw, 0, FAR, edge);
  [-1.65, 1.65].forEach((x) => { if (st.warnHalf && x > 0) { ground(c, x - lw * 1.7, x + lw * 1.7, 0, FAR, COL.amber); return; } for (let z = 1.2; z < FAR; z += 9) ground(c, x - lw, x + lw, z, Math.min(FAR, z + 4.2), '#eef4fc'); });
}
const GREEN_FILL = (c) => { const g = c.createLinearGradient(0, PY(22), 0, BY); g.addColorStop(0, '#22b86c55'); g.addColorStop(1, '#22b86c22'); return g; };
/** The speedometer with a mark on it: the cruise control's sign. */
function accIcon(c, x, y, sz, col) { const k = sz / 100; c.save(); c.strokeStyle = c.fillStyle = col; c.lineWidth = 9 * k; c.beginPath(); c.arc(x + 50 * k, y + 56 * k, 40 * k, Math.PI * .8, Math.PI * 2.2); c.stroke(); c.lineWidth = 8 * k; c.beginPath(); c.moveTo(x + 50 * k, y + 58 * k); c.lineTo(x + 68 * k, y + 34 * k); c.stroke(); c.beginPath(); c.arc(x + 50 * k, y + 58 * k, 8 * k, 0, 7); c.fill(); poly(c, [[x + 78 * k, y + 2 * k], [x + 100 * k, y + 8 * k], [x + 84 * k, y + 24 * k]], col); c.restore(); }
const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
/** The AR way: a lit ribbon with chevrons flowing along it. */
function way(c, p, dot) {
  const xc = (z) => p.to * smooth((z - p.z0) / (p.z1 - p.z0)), h = .95, end = p.end || FAR, col = p.col || COL.blue, hi = p.hi || COL.cyan;
  const g = c.createLinearGradient(0, PY(end), 0, PY(4)); g.addColorStop(0, col + (p.stop ? 'ee' : '55')); g.addColorStop(.5, col + 'cc'); g.addColorStop(1, col + '66');
  ground(c, (z) => xc(z) - h, (z) => xc(z) + h, 5, end, g);
  if (!dot) { ground(c, (z) => xc(z) - h - .05, (z) => xc(z) - h + .06, 5, end, hi + 'cc'); ground(c, (z) => xc(z) + h - .06, (z) => xc(z) + h + .05, 5, end, hi + 'cc'); }
  for (let z = 7; z < end - 3; z *= 1.33) { const L = 1.2 + z * .1, tip = z + L * 1.25, pt = (dx, zz) => [PX(xc(zz) + dx, zz), PY(zz)];
    poly(c, [pt(-h * .8, z), pt(0, tip), pt(h * .8, z), pt(h * .8, z + L * .62), pt(0, tip + L * .7), pt(-h * .8, z + L * .62)], dot ? hi : '#e9f8ff'); }
}
function bracket(c, x, y, w, h, col, t) { const n = w * .24; c.fillStyle = col; [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([a, b]) => { const px = x + a * w, py = y + b * h; c.fillRect(a ? px - n : px, b ? py - t : py, n, t); c.fillRect(a ? px - t : px, b ? py - n : py, t, n); }); }
/** Arrow heads and shafts for the turn and the lanes, in a 100 x 100 box. */
function arrow(c, kind, x, y, sz, col, off) {
  const k = sz / 100, T = (a, b) => [x + a * k, y + b * k]; c.save(); c.lineJoin = 'miter'; c.lineWidth = 17 * k;
  const head = (pts) => poly(c, pts.map((p) => T(p[0], p[1])), col), line = (pts, cc) => { c.strokeStyle = cc || col; c.beginPath(); pts.forEach((p, i) => { const q = T(p[0], p[1]); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); c.stroke(); };
  if (kind === 'up') { line([[50, 96], [50, 34]]); head([[50, 2], [80, 40], [20, 40]]); }
  if (kind === 'right') { line([[26, 96], [26, 40], [62, 40]]); head([[96, 40], [60, 10], [60, 70]]); }
  if (kind === 'upr' || kind === 'upl') { const m = (v) => kind === 'upr' ? v : 100 - v; line([[m(30), 98], [m(30), 34]]); head([[m(30), 0], [m(56), 34], [m(4), 34]]); line([[m(30), 72], [m(66), 72]]); head([[m(98), 72], [m(66), 46], [m(66), 98]]); }
  if (kind === 'left') { line([[74, 96], [74, 40], [38, 40]]); head([[4, 40], [40, 10], [40, 70]]); }
  c.restore();
}
/** Everything but the letters; the texts come back for the look to write. */
function picture(c, st, dot) {
  const T = [];
  road(c, st, dot);
  if (st.acc && st.acc.on) { const n = st.acc.gap; ground(c, -1.5, 1.5, 0, st.acc.to, GREEN_FILL(c));   // ACC: our lane lit, the distance step as bars before the car
    [6, 8.6, 11.8, 15.8].forEach((z, i) => { if (z > st.acc.to - 1) return; ground(c, -1.05, 1.05, z, z * 1.13 + .25, i < n ? '#4be38f' : '#2c5a49'); }); }
  (st.cars || []).slice().sort((a, b) => b.z - a.z).forEach((v) => { const w = 1.95 / LANE_M * LANE_PX * s(v.z) * 1.12, x = PX(v.x, v.z), y = PY(v.z);
    if (v.truck) truck(c, x, y, w * 1.18, PAL.car); else car(c, x, y, w, v.lead ? PAL.lead : PAL.car, v);
    if (v.lead) bracket(c, x - w * .72, y - w * 1.02, w * 1.44, w * 1.16, st.acc && st.acc.on ? COL.green : COL.cyan, 2); });
  car(c, PX(0, 0), BY - 6, 76, PAL.own, { left: st.blink === 'l', right: st.blink === 'r' });
  if (st.turn) { arrow(c, st.turn.kind, 6, 8, 52, COL.white); T.push({ t: st.turn.dist, x: 68, y: 38, sz: 30, b: 1 }, { t: st.turn.road, x: 69, y: 59, sz: 15, c: COL.dim, ko: 1 }); }
  if (st.note) T.push({ t: st.note.t, x: dot ? 176 : 160, y: 59, sz: 15, c: st.note.c, ko: 1 });
  T.push({ t: 'D4', x: 8, y: 258, sz: 32, b: 1 }, { t: 'COMFORT', x: 9, y: 274, sz: 11, c: COL.cyan }, { t: '87', x: 160, y: 268, sz: 40, b: 1, c: '#5d6878' }, { t: '순정 속도', x: 108, y: 276, sz: 10, c: '#5d6878', ko: 1 });
  if (st.acc) { const col = st.acc.on ? COL.green : '#8b98aa'; accIcon(c, 112, 178, 34, col); T.push({ t: st.acc.set, x: 154, y: 206, sz: 32, b: 1, c: col }); if (!st.acc.on) T.push({ t: '대기', x: 113, y: 172, sz: 13, c: col, ko: 1 }); }
  if (st.gap) T.push({ t: st.gap[0], x: 556, y: 66, sz: 25, b: 1, r: 1 }, { t: st.gap[1], x: 556, y: 86, sz: 14, c: COL.cyan, r: 1 });
  if (st.lanes) { const n = st.lanes.length, w = n > 5 ? 28 : 32, x0 = CX - n * w / 2; st.lanes.forEach((l, i) => { const on = st.best.includes(i); if (on) { c.fillStyle = COL.blue; c.fillRect(x0 + i * w + 1, 4, w - 2, 40); } arrow(c, l, x0 + i * w + (w - 24) / 2, 12, 24, on ? '#ffffff' : '#6f819c'); if (i && !st.best.includes(i) && !st.best.includes(i - 1)) { c.fillStyle = '#5b6b85'; c.fillRect(x0 + i * w - 1, 8, 2, 32); } }); }
  return T;
}
const turn = (dist) => ({ kind: 'right', dist, road: '테헤란로' });
const NEAR = [{ x: 0, z: 22, lead: 1 }, { x: -3.3, z: 13 }, { x: -3.3, z: 46, truck: 1 }, { x: 3.3, z: 58 }];
const SIX = ['left', 'upl', 'up', 'up', 'upr', 'right'];
const SCENES = [
  { title: '① ACC로 앞차를 따라갈 때', sub: '설정 속도 110, 거리 3단계. 막대가 거리 단계', acc: { on: 1, set: '110', gap: 3, to: 26 }, cars: [{ x: 0, z: 28, lead: 1 }, { x: -3.3, z: 13 }, { x: -3.3, z: 46, truck: 1 }, { x: 3.3, z: 58 }], gap: ['28 m', '0 km/h'] },
  { title: '② 차로가 많은 길에서 차선안내', sub: '6차로 중 5·6차로 추천. 도로에는 길을 그리지 않음', acc: { on: 1, set: '80', gap: 2, to: 20 }, turn: turn('300 m'), lanes: SIX, best: [4, 5], cars: NEAR, gap: ['22 m', '-3 km/h'] },
  { title: '③ ACC 대기, 오른쪽 사각지대에 차', sub: '회색 = 대기. 옆 차와 차선은 주황', acc: { on: 0, set: '110' }, turn: turn('300 m'), lanes: ['left', 'up', 'up', 'right'], best: [3], blink: 'r', warnHalf: 1, cars: [{ x: 0, z: 34, lead: 1 }, { x: 3.3, z: 0.6, glow: COL.amber }, { x: -3.3, z: 13 }], gap: ['34 m', '-1 km/h'] },
  { title: '④ ACC 꺼짐, 길안내 없음', sub: '평소 화면', cars: NEAR, gap: ['22 m', '-3 km/h'] },
];
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function smoothLook(st) {
  const k = 2, c = cv(VW * k, VH * k), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.scale(k, k);
  picture(g, st, false).forEach((t) => { g.font = t.ko ? `700 ${t.sz}px Pre` : `${t.b ? 900 : 800} ${t.sz * (t.sz > 20 ? .9 : .92)}px SE`; g.textAlign = t.r ? 'right' : 'left'; g.fillStyle = t.c || COL.white; g.fillText(t.t, t.x, t.y); });
  return c;
}
/** Large dots: drawn at half size, each colour stepped, hard edges, dot letters. */
function dotLook(st) {
  const SS = 4, W = VW / 2, H = VH / 2, big = cv(W * SS, H * SS), b = big.getContext('2d'); b.fillStyle = '#000'; b.fillRect(0, 0, big.width, big.height); b.scale(SS / 2, SS / 2);
  const T = picture(b, st, true), src = b.getImageData(0, 0, big.width, big.height).data, sm = cv(W, H), g = sm.getContext('2d'), out = g.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { // the colour most of the dot has, not a mix: crisp edges
    const n = {}; let best = 0, bc = 0; for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) { const o = ((y * SS + j) * W * SS + x * SS + i) * 4, key = (src[o] >> 3) << 10 | (src[o + 1] >> 3) << 5 | src[o + 2] >> 3; n[key] = (n[key] || 0) + 1; if (n[key] > best) { best = n[key]; bc = key; } }
    const o = (y * W + x) * 4; out.data[o] = (bc >> 10) * 8.2; out.data[o + 1] = (bc >> 5 & 31) * 8.2; out.data[o + 2] = (bc & 31) * 8.2; out.data[o + 3] = 255; }
  g.putImageData(out, 0, 0);
  T.forEach((t) => { const big1 = t.sz >= 25, tc = cv(160, 24), q = tc.getContext('2d', { willReadFrequently: true });   // numbers: 14 dots, struck twice for weight
    q.font = big1 ? '15px Gal14' : t.ko || t.sz > 12 ? '12px Gal11' : '10px Gal9'; q.fillStyle = '#fff'; q.fillText(t.t, 0, 18); const w = Math.ceil(q.measureText(t.t).width), d = q.getImageData(0, 0, 160, 24).data, x0 = Math.round(t.x / 2) - (t.r ? w + 1 : 0), y0 = Math.round(t.y / 2) - 18 + (big1 ? -3 : 1);
    g.fillStyle = t.c || COL.white; for (let y = 0; y < 24; y++) for (let x = 0; x < 160; x++) if (d[(y * 160 + x) * 4 + 3] > 127) g.fillRect(x0 + x, y0 + y, big1 ? 2 : 1, 1); });
  const c = cv(VW * 2, VH * 2), z = c.getContext('2d'); z.imageSmoothingEnabled = false; z.drawImage(sm, 0, 0, c.width, c.height); return c;
}
/** The car's own displays (another ID7 car's measures), dimmed. */
function stock(c) { const g = c.getContext('2d'); g.save(); g.setTransform(2, 0, 0, 2, 0, 0); g.setLineDash([4, 3]); g.lineWidth = 1; g.strokeStyle = '#66788f'; g.fillStyle = '#8b9bb0'; g.font = '700 11px Pre'; g.textAlign = 'center';
  [[34, 225, 55, 54, '표지'], [103, 228, 124, 51, '순정 속도'], [109, 73, 112, 151, '순정 ACC']].forEach(([x, y, w, h, t]) => { g.strokeRect(x, y, w, h); g.fillText(t, x + w / 2, y + h / 2 + 4); }); g.restore(); return c; }
async function sheet(look) {
  await Promise.all(['900 20px SE', '800 20px SE', '700 20px Pre', '15px Gal14', '10px Gal9', '12px Gal11'].map((f) => document.fonts.load(f, '가A1')));
  const make = look === 'dot' ? dotLook : smoothLook;
  if (look === 'layout') { [['A. 도트', dotLook], ['B. 매끈함', smoothLook]].forEach(([t, f]) => { add(stock(f(SCENES[1])), t, '점선 = 차의 순정 표시 자리(비워 둠)'); add(day(f(SCENES[1])), t + ' · 낮 도로 위', '검은색은 투명해져서 어두운 도로 바닥이 옅어짐 (대략 합성)'); }); return; }
  SCENES.forEach((st) => add(make(st), st.title, st.sub));
}
function day(c) { const o = cv(c.width, c.height), g = o.getContext('2d'), q = g.createLinearGradient(0, 0, 0, o.height); q.addColorStop(0, '#8d949b'); q.addColorStop(.35, '#6f7479'); q.addColorStop(1, '#55585c'); g.fillStyle = q; g.fillRect(0, 0, o.width, o.height); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .85; g.drawImage(c, 0, 0); return o; }
function add(c, t, sub) { const d = document.createElement('figure'); d.innerHTML = `<figcaption><b>${t}</b><span>${sub}</span></figcaption>`; d.append(c); document.getElementById('g').append(d); }
