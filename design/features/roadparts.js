'use strict';
// What shows on the road (Tesla view): the cars around, and the three warnings drawn on the road itself. On top of layout.js, which calls roadState from roadCar.
// Quiet normally (white cars, no marks); yellow = take care, red = act now, the same two colours as the rev gauge.
const CARE = '#ffc400', ACT = '#ff3b3b', CARS = {}, laneW = (y) => rx(.5, y) - rx(-.5, y);
async function loadCars() { for (const n of ['lead-big', 'left-big', 'right-big', 'truck', 'own-blink-r']) CARS[n] = await load(`../parts/${n}.png`); }
/** Another car: l = lanes from ours, y = where its wheels stand, glow = its warning colour. */
function other(c, n, l, y, glow) {
  const i = CARS[n], body = { 'lead-big': 420, 'left-big': 432, 'right-big': 432, truck: 60 }[n], w = laneW(y) * (n === 'truck' ? .72 : .7) * i.width / body, h = w * i.height / i.width, side = { 'left-big': .08, 'right-big': -.08 }[n] || 0, x = rx(l, y) - w / 2 + side * w;
  c.save(); c.imageSmoothingQuality = 'high'; if (glow) { c.shadowColor = glow; c.shadowBlur = 11 * c.getTransform().d; c.drawImage(i, x, y - h, w, h); } c.drawImage(i, x, y - h, w, h); c.restore();
}
/** st: { lead: {y, warn}, cars: [[name, lane, y]], cross: -1 | 1 (the line we run over), blind: {side, warn} }; warn: 1 yellow, 2 red. */
function roadState(c, st, top, bot, cw) {
  const strip = (l0, l1, y0, y1, f) => poly(c, [[rx(l0, y0), y0], [rx(l1, y0), y0], [rx(l1, y1), y1], [rx(l0, y1), y1]], f), tone = (w) => (w > 1 ? ACT : CARE), end = bot - 8;
  if (st.lead && st.lead.warn) { const y0 = st.lead.y - 6, k = tone(st.lead.warn), m = c.getTransform(), l = cv(c.canvas.width, c.canvas.height), q = l.getContext('2d'); q.setTransform(m);      // our lane lit between the car ahead and us, soft on every side
    for (let y = y0; y < end; y += .5) { const u = (y - y0) / (end - y0), a = Math.pow(1 - u, 1.5) * smooth(u / .08), g = q.createLinearGradient(rx(-.5, y), 0, rx(.5, y), 0), h = (v) => k + Math.round(215 * a * v).toString(16).padStart(2, '0'); for (let i = 0; i <= 10; i++) { const x = i / 10; g.addColorStop(x, h(smooth(Math.min(x, 1 - x) / .32))); } q.fillStyle = g; q.fillRect(rx(-.5, y), y, laneW(y), .5); }
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(l, 0, 0); c.restore(); }
  if (st.cross) { const s = st.cross, k = ACT, y0 = top + 22; for (let i = 0; i < 24; i++) { const a = Math.round(120 * Math.pow(1 - i / 24, 1.6)).toString(16).padStart(2, '0'), p = s * (.5 - i * .02), q = s * (.5 - (i + 1.05) * .02), g = c.createLinearGradient(0, y0, 0, bot); g.addColorStop(0, k + '00'); g.addColorStop(.35, k + a); g.addColorStop(.9, k + a); g.addColorStop(1, k + '00'); strip(Math.min(p, q), Math.max(p, q), y0, bot, g); }
    const g = c.createLinearGradient(0, y0, 0, bot); g.addColorStop(0, k + '00'); g.addColorStop(.25, k); g.addColorStop(.9, k); g.addColorStop(1, k + '00'); c.save(); c.shadowColor = k; c.shadowBlur = 8 * c.getTransform().d; strip(s * .5 - .035, s * .5 + .035, y0, bot, g); c.restore(); }
  if (st.blind) { const s = st.blind.side, k = tone(st.blind.warn), y = bot - 24, r = laneW(y) * .6, g = c.createRadialGradient(0, 0, 0, 0, 0, r); [[0, 'c8'], [.45, '90'], [.75, '38'], [1, '00']].forEach(([a, h]) => g.addColorStop(a, k + h)); c.save(); c.translate(rx(s, y), y); c.scale(1, .34); c.fillStyle = g; c.fillRect(-r, -r, 2 * r, 2 * r); c.restore(); }      // light on the ground under it
  const all = (st.cars || []).map((v) => v.concat([null])); if (st.lead) all.push(['lead-big', 0, st.lead.y, st.lead.warn ? tone(st.lead.warn) : null]); if (st.blind) all.push([st.blind.side > 0 ? 'right-big' : 'left-big', st.blind.side, bot - 16, tone(st.blind.warn)]);
  all.sort((a, b) => a[2] - b[2]).forEach((v) => other(c, ...v));
}
