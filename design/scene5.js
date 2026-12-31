'use strict';
// The other screens, on top of scene4.js: SPORT, ECO PRO, parking, speed limit and camera, danger. HUD px as there.
function sport(c, o) {
  stockSpeed(c, o.kmh);
  const p = gauge(c, { x0: 372, y0: 254, x1: 232, y1: 22, w: 34, f: o.rpm / 7, col: o.col, back: 26, red: 6.5 / 7 });
  for (let n = 0; n <= 7; n++) { const near = Math.abs(n - o.rpm) <= .5; txt(c, String(n), p.X(n / 7) + 76, p.Y(n / 7) + (n ? 6 : -3), near ? 19 : 14, near ? '#ffffff' : '#93a7b8', { b: near }); }
  const q = c.createLinearGradient(370, 0, 556, 0); q.addColorStop(0, '#ffffff'); q.addColorStop(1, '#8fb4c844'); c.strokeStyle = q; c.lineWidth = 2; c.beginPath(); c.moveTo(370, 255); c.lineTo(512, 255); c.lineTo(520, 249); c.lineTo(552, 249); c.stroke();
  txt(c, o.gear, 552, 72, 56, COL.white, { b: 1, a: 'right' }); txt(c, o.mode, 552, 93, 14, o.col.glow, { a: 'right' });
  [[o.ps, 'PS', o.ps / 387, 168], [o.nm, 'Nm', o.nm / 500, 212]].forEach(([v, u, f, y]) => { txt(c, String(v), 520, y, 24, COL.white, { b: 1, a: 'right' }); txt(c, u, 525, y, 14, '#a9bccb'); const x = 452, w = 100;
    c.fillStyle = '#3b5262'; c.fillRect(x, y + 8, w, 2); const b = c.createLinearGradient(x, 0, x + w * f, 0); b.addColorStop(0, o.col.mid); b.addColorStop(1, o.col.hi); c.fillStyle = b; c.fillRect(x, y + 7, w * f, 4); });
  if (o.shift) { for (let i = 0; i < 8; i++) { c.fillStyle = i < 3 ? '#ffd400' : i < 5 ? '#ff7a00' : '#ff1a1a'; c.fillRect(10 + i * 25, 12, 21, 12); } txt(c, o.rpm.toFixed(1), 10, 62, 34, COL.white, { b: 1 }); }
}
SHEETS.sport = { title: 'SPORT / SPORT+', draw() {
  const S = { kmh: '98', rpm: 4.2, col: WARM, gear: 'S4', mode: 'SPORT', ps: 245, nm: 410 }, one = screen((c) => sport(c, S));
  add(one, '① SPORT', '기울어진 유리 게이지, 오른쪽에 마력·토크');
  add(screen((c) => sport(c, { kmh: '132', rpm: 6.6, col: HOT, gear: 'M3', mode: 'SPORT+', ps: 372, nm: 396, shift: 1 })), '② SPORT+: 레드존', '빨강으로 바뀌고 왼쪽 위에 시프트 라이트');
  add(day(one), '③ ①을 낮 도로 위에서', '어두운 유리는 옅어지고 밝은 선과 채움이 남음 (대략 합성)'); add(asPixels(one), '④ ①을 실제 HUD 픽셀로', '562×280 그대로 확대');
} };

/* ---- ECO PRO: the same glass, filled by km/L ---- */
const ECO = { lo: '#07504c', mid: '#14b8a2', hi: '#d2fff2', glow: '#35e6cc' };
function eco(c, o) {
  stockSpeed(c, o.kmh); const M = 25;
  const p = gauge(c, { x0: 372, y0: 254, x1: 232, y1: 22, w: 34, f: Math.min(o.kml, M) / M, col: ECO, back: 26 });
  for (let n = 0; n <= M; n += 5) { const near = Math.abs(n - o.kml) <= 2.5; txt(c, String(n), p.X(n / M) + 76, p.Y(n / M) + (n ? 6 : -3), near ? 19 : 14, near ? '#ffffff' : '#93a7b8', { b: near }); }
  const q = c.createLinearGradient(370, 0, 556, 0); q.addColorStop(0, '#ffffff'); q.addColorStop(1, '#8fb4c844'); c.strokeStyle = q; c.lineWidth = 2; c.beginPath(); c.moveTo(370, 255); c.lineTo(512, 255); c.lineTo(520, 249); c.lineTo(552, 249); c.stroke();
  txt(c, o.gear, 552, 72, 56, COL.white, { b: 1, a: 'right' }); txt(c, 'ECO PRO', 552, 93, 14, ECO.glow, { a: 'right' });
  txt(c, o.now, 10, 50, 38, COL.white, { b: 1 }); txt(c, 'km/L', 11, 70, 14, '#a9bccb');
  if (o.coast) { c.fillStyle = ECO.glow; c.beginPath(); c.roundRect(10, 82, 82, 25, 5); c.fill(); txt(c, '타력 주행', 51, 100, 16, '#04211d', { ko: 1, a: 'center' }); }
  [['평균', o.avg, 'km/L', 168], ['주행 가능', o.range, 'km', 218]].forEach(([k, v, u, y]) => { txt(c, k, 552, y - 25, 13, '#a9bccb', { ko: 1, a: 'right' }); txt(c, u, 552, y, 14, '#a9bccb', { a: 'right' }); txt(c, v, 552 - c.measureText(u).width - 6, y, 24, COL.white, { b: 1, a: 'right' }); });
}
SHEETS.eco = { title: 'ECO PRO', draw() {
  const E = { kmh: '87', kml: 16.4, now: '16.4', gear: 'D8', avg: '12.8', range: '540' }, one = screen((c) => eco(c, E));
  add(one, '① 정속 주행', '같은 유리 게이지. 채움 = 지금 연비(km/L)');
  add(screen((c) => eco(c, Object.assign({}, E, { kml: 25, now: '25+', coast: 1 }))), '② 타력 주행', '액셀을 떼고 굴러갈 때 게이지가 끝까지 참');
  add(day(one), '③ ①을 낮 도로 위에서', '대략 합성'); add(asPixels(one), '④ ①을 실제 HUD 픽셀로', '562×280 그대로 확대');
} };

/* ---- Parking: rings on the ground before and behind the car ---- */
const near = (d) => (d < .45 ? '#ff3b3b' : d < .9 ? '#ffb21f' : '#3ddc84');
function rings(c, cx, cy, rx, ry, dx, dy, side, dist) {      // side 1 = behind (below), -1 = before; dist: four sensors left to right, metres, null = nothing there
  const A0 = 24, A1 = 156, n = 4, gap = 2.6, st = (A1 - A0) / n, rad = Math.PI / 180;
  dist.forEach((d, i) => { const hi = A1 - i * st - gap / 2, lo = A1 - (i + 1) * st + gap / 2, on = d == null ? -1 : d < .45 ? 0 : d < .9 ? 1 : 2;
    for (let k = 0; k < 3; k++) { const a = rx + k * dx, b = ry + k * dy, a2 = a + dx * .68, b2 = b + dy * .68, P = []; for (let t = 0; t <= 12; t++) { const v = (hi + (lo - hi) * t / 12) * rad; P.push([cx + Math.cos(v) * a2, cy + side * Math.sin(v) * b2]); } for (let t = 12; t >= 0; t--) { const v = (hi + (lo - hi) * t / 12) * rad; P.push([cx + Math.cos(v) * a, cy + side * Math.sin(v) * b]); }
      poly(c, P, k === on ? near(d) : k > on && on >= 0 ? near(d) + '3c' : '#2a3a52'); } });
}
function parking(c, o) {
  const cx = 346; stockSpeed(c, o.kmh);
  const g = c.createRadialGradient(0, 0, 30, 0, 0, 150); g.addColorStop(0, '#1a2438'); g.addColorStop(1, '#1a243800'); c.save(); c.translate(cx, 146); c.scale(1, .82); c.fillStyle = g; c.fillRect(-150, -150, 300, 300); c.restore();
  rings(c, cx, 104, 38, 14, 14, 13, -1, o.front); rings(c, cx, 190, 52, 24, 19, 16, 1, o.back);
  drawPart(c, { n: 'own', x: cx - 48, y: 100, w: 96, h: 97.1 });
  txt(c, o.gear, 552, 72, 56, COL.white, { b: 1, a: 'right' }); txt(c, 'PARKING', 552, 93, 14, COL.cyan, { a: 'right' });
  const m = Math.min(...o.front.concat(o.back).filter((v) => v != null)), col = near(m);
  txt(c, m < .3 ? '정지' : m.toFixed(1) + ' m', 10, 50, 38, m < .3 ? '#ff3b3b' : COL.white, { b: 1, ko: m < .3 }); txt(c, o.where, 11, 74, 17, col, { ko: 1 });
}
SHEETS.parking = { title: '주차', draw() {
  const R = { kmh: '3', gear: 'R', front: [null, null, null, null], back: [.6, .8, 1.3, null], where: '뒤 왼쪽' }, one = screen((c) => parking(c, R));
  add(one, '① 후진', '가장 가까운 거리와 위치. 초록 → 주황 → 빨강');
  add(screen((c) => parking(c, { kmh: '2', gear: 'D1', front: [1.2, .7, .25, .4], back: [null, null, null, null], where: '앞 오른쪽' })), '② 앞이 0.3 m보다 가까울 때', '숫자 대신 "정지"');
  add(day(one), '③ ①을 낮 도로 위에서', '대략 합성'); add(asPixels(one), '④ ①을 실제 HUD 픽셀로', '562×280 그대로 확대');
} };

/* ---- Speed limit and speed camera ---- */
function sign(c, x, y, r, n, over) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = over ? '#ff2a2a' : '#000'; c.fill(); c.lineWidth = r * .19; c.strokeStyle = '#ff2a2a'; c.beginPath(); c.arc(x, y, r * .905, 0, 7); c.stroke(); const z = r * (n.length > 2 ? .7 : .86); txt(c, n, x, y + z * .36, z, '#ffffff', { b: 1, a: 'center' }); }
function camIcon(c, x, y, k, col) { c.save(); c.translate(x, y); c.scale(k, k); c.fillStyle = col; c.beginPath(); c.roundRect(0, 4, 21, 13, 2.5); c.fill(); poly(c, [[22.5, 9], [30, 4.5], [30, 16.5], [22.5, 12]], col); c.fillStyle = '#000'; c.beginPath(); c.arc(7, 10.5, 3.2, 0, 7); c.fill(); c.restore(); }
function limit(c, o) {
  const y = 122; sign(c, 40, y, 30, o.limit, o.over);
  if (o.cam) { const col = o.over ? '#ff5a4a' : COL.amber; txt(c, o.cam, 82, y - 1, 27, COL.white, { b: 1 }); camIcon(c, 82, y + 7, .62, col); txt(c, o.what, 106, y + 20, 15, col, { ko: 1 }); c.fillStyle = '#3b5262'; c.fillRect(10, y + 44, 180, 3); c.fillStyle = col; c.fillRect(10, y + 43, 180 * o.f, 5); if (o.sub) txt(c, o.sub, 10, y + 66, 15, '#a9bccb', { ko: 1 }); }
  else if (o.over) { txt(c, o.over, 82, y + 3, 27, '#ff5a4a', { b: 1 }); txt(c, 'km/h 초과', 83, y + 22, 15, '#ff5a4a', { ko: 1 }); }
}
SHEETS.limit = { title: '제한속도 · 과속카메라', draw() {
  const v = (o, l) => screen((c) => { view(c, Object.assign({}, A, { rpm: 2.1, gap: ['20 m', '-3 km/h'] }, o)); limit(c, l); });
  add(v(Object.assign({ kmh: '78' }, NAV), { limit: '80' }), '① 평소', '길안내 아래에 제한속도 표지만');
  add(v({ kmh: '92' }, { limit: '80', over: '+12' }), '② 넘었을 때', '표지가 빨강으로 채워지고 넘은 만큼 표시');
  add(v(Object.assign({ kmh: '78' }, NAV), { limit: '80', cam: '420 m', what: '과속카메라', f: .7 }), '③ 과속카메라 앞', '남은 거리와 줄어드는 막대');
  add(v({ kmh: '104', gap: ['20 m', '0 km/h'] }, { limit: '100', over: 1, cam: '3.2 km', what: '구간단속', f: .55, sub: '평균 102 km/h' }), '④ 구간단속', '구간 평균속도. 평균이 넘으면 빨강');
} };

/* ---- Danger ---- */
const DANGER = '#ff2f2f';
function triangle(c, x, y, h, col) { c.save(); c.lineJoin = 'round'; c.lineWidth = h * .13; c.strokeStyle = col; c.beginPath(); c.moveTo(x, y); c.lineTo(x + h * .56, y + h); c.lineTo(x - h * .56, y + h); c.closePath(); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.roundRect(x - h * .055, y + h * .32, h * .11, h * .34, h * .05); c.fill(); c.beginPath(); c.arc(x, y + h * .79, h * .07, 0, 7); c.fill(); c.restore(); }
function alarm(c, big, small, col) { triangle(c, 43, 16, 52, col); txt(c, big, 88, 48, 34, '#ffffff', { ko: 1 }); txt(c, small, 89, 71, 17, col, { ko: 1 }); }
/** The front car, drawn from the large picture at its place z metres ahead. */
function leadAt(z) { const k = s(z) / .371, w = 33 * k, h = w * 415 / 468, y = PY(z); return { n: 'lead-big', x: CX - w / 2, y: y - h, w, h }; }
const shade = (c, v) => { const g = c.createLinearGradient(0, v.y + v.h - 4, 0, v.y + v.h + 7); g.addColorStop(0, '#000000dd'); g.addColorStop(1, '#00000000'); poly(c, [[v.x + v.w * .06, v.y + v.h - 4], [v.x + v.w * .94, v.y + v.h - 4], [v.x + v.w * .98, v.y + v.h + 7], [v.x + v.w * .02, v.y + v.h + 7]], g); };
function corridor(c, z1, hot) { const g = c.createLinearGradient(0, PY(z1), 0, BY); g.addColorStop(0, DANGER + (hot ? 'dd' : '99')); g.addColorStop(1, DANGER + '22'); ground(c, -1.5, 1.5, 0, z1, g); }
function walker(c, x, y, h, col) { const k = h / 100, P = (a, b) => [x + a * k, y - b * k]; c.save(); c.strokeStyle = c.fillStyle = col; c.lineCap = c.lineJoin = 'round'; const l = (w, ...p) => { c.lineWidth = w * k; c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(...P(...q)) : c.moveTo(...P(...q)))); c.stroke(); };
  c.beginPath(); c.arc(...P(3, 91), 8.5 * k, 0, 7); c.fill(); l(17, [1, 70], [-1, 50]); l(9, [0, 46], [10, 27], [8, 4]); l(9, [-2, 46], [-8, 26], [-20, 6]); l(6.5, [3, 73], [15, 60], [22, 47]); l(6.5, [-1, 73], [-13, 62], [-14, 46]); c.restore(); }
SHEETS.danger = { title: '위험 경고', draw() {
  const side = ['farright', 'truck', 'left'], far = leadAt(15), close = leadAt(11), box = (v) => [v.x - v.w * .16, v.y - v.w * .1, v.w * 1.32, v.h + v.w * .2];
  const one = screen((c) => view(c, { kmh: '87', cars: side.concat([close, 'own']), gap: ['11 m', '-38 km/h', '#ff5a4a'], under: (q) => { corridor(q, 9.6, 1); shade(q, close); }, over: (q) => { bracket(q, ...box(close), DANGER, 3); alarm(q, '브레이크', '앞차와 충돌 위험', '#ff5a4a'); } }));
  add(screen((c) => view(c, { kmh: '87', rpm: 2.1, cars: side.concat([far, 'own']), gap: ['15 m', '-14 km/h', COL.amber], under: (q) => { ground(q, -1.5, 1.5, 0, 13.4, (() => { const g = q.createLinearGradient(0, PY(13.4), 0, BY); g.addColorStop(0, '#ff9a1faa'); g.addColorStop(1, '#ff9a1f1c'); return g; })()); shade(q, far); }, over: (q) => { bracket(q, ...box(far), COL.amber, 2.4); alarm(q, '앞차 주의', '거리가 줄고 있음', COL.amber); } })), '① 1단계: 앞차가 가까워짐', '주황. 게이지는 그대로');
  add(one, '② 2단계: 충돌 위험', '빨강. RPM과 길안내를 지우고 "브레이크"만');
  add(screen((c) => view(c, { kmh: '64', cars: ['farright', 'truck', 'own'], gap: ['16 m', '보행자', '#ff5a4a'], under: (q) => corridor(q, 13.2, 1), over: (q) => { const x = PX(.55, 16), y = PY(16); q.save(); q.fillStyle = '#ff2f2f'; q.beginPath(); q.ellipse(x, y, 15, 5, 0, 0, 7); q.fill(); q.restore(); walker(q, x, y, 40, '#ffffff'); bracket(q, x - 19, y - 48, 38, 56, DANGER, 2.6); alarm(q, '브레이크', '앞에 보행자', '#ff5a4a'); } })), '③ 보행자', '사람은 단순한 흰색 표시로');
  add(screen((c) => view(c, { kmh: '96', rpm: 2.4, cars: ['farright', 'truck', 'lead', { n: 'own', x: 356 - 27, y: 170, w: 84, h: 85 }], mark: A.mark, gap: ['20 m', '-3 km/h'], under: (q) => { const g = q.createLinearGradient(PX(-1.65, 0), 0, PX(-.2, 0), 0); g.addColorStop(0, DANGER + '99'); g.addColorStop(1, DANGER + '00'); ground(q, -1.65, -.2, 0, 50, g); ground(q, -1.85, -1.45, 0, 70, DANGER); }, over: (q) => alarm(q, '차선 이탈', '왼쪽 선을 밟고 있음', '#ff5a4a') })), '④ 차선 이탈', '밟은 쪽 선이 빨강');
} };
