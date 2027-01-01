'use strict';
// Lane guidance, the one row under our car: y 226-270, in the middle under the road (C0), up to 208 px wide. On top of navparts.js, layout.js.
// A lane: [ways, lit]: the ways its arrows show and the one to take, of l (left), u (ahead), r (right), b (back: U-turn); lit '' = not our lane.
const LANEW = (n) => Math.min(44, Math.floor(208 / n)), OFF = '#6b727c';
/** The arrows of one lane in a 100 x 100 box at x, y, sz large. on, off: colours of the way to take and of the others ('' = leave out). */
function laneArrow(c, ways, lit, x, y, sz, on, off) {
  const k = sz / 100, one = ways.length === 1, both = ways.includes('l') && ways.includes('r'), s0 = both || ways === 'u' ? 50 : ways.includes('l') ? (one ? 72 : 68) : ways.includes('r') ? (one ? 28 : 32) : 50, up = ways.includes('u'), lw = one ? 17 : 14;
  const way = (w, col) => { c.save(); c.translate(x, y); c.scale(k, k); let s = s0; if (w === 'r') { c.translate(100, 0); c.scale(-1, 1); s = 100 - s0; } c.strokeStyle = c.fillStyle = col; c.lineWidth = lw; c.lineCap = 'butt'; c.lineJoin = 'round';
    const head = (tx, ty, dx, dy, len, hw) => { const q = 3, P = (t, n) => [tx - dx * t - dy * n, ty - dy * t + dx * n]; c.lineWidth = 2 * q; c.beginPath(); [P(q * 1.4, 0), P(len - q, hw - q), P(len - q, q - hw)].forEach((v, i) => (i ? c.lineTo(...v) : c.moveTo(...v))); c.closePath(); c.fill(); c.stroke(); };
    if (w === 'u') { const hw = one ? 27 : 21, len = one ? 38 : 32; c.beginPath(); c.moveTo(s, 100); c.lineTo(s, len - 2); c.stroke(); head(s, 0, 0, -1, len, hw); }
    else if (w === 'b') { c.beginPath(); c.moveTo(73, 100); c.lineTo(73, 32); c.arc(52, 32, 21, 0, Math.PI, true); c.lineTo(31, 54); c.stroke(); head(31, 90, 0, 1, 38, 27); }
    else { const yy = up ? 64 : 34, hw = one ? 29 : 21, len = one ? 38 : 29, r = one ? 16 : 12; c.beginPath(); c.moveTo(s, 100); c.lineTo(s, yy + r); c.quadraticCurveTo(s, yy, s - r, yy); c.lineTo(len - 2, yy); c.stroke(); head(0, yy, -1, 0, len, hw); }
    c.restore(); };
  if (off) [...ways].filter((w) => w !== lit).forEach((w) => way(w, off)); if (lit && on) way(lit, on);
}
const laneRow = (L, f) => { const w = LANEW(L.length), x0 = C0 - L.length * w / 2, sz = Math.min(30, w - 4); L.forEach(([ways, lit], i) => f(ways, lit, x0 + i * w, w, sz, i)); };
/** A white thing with the needle's soft glow. */
const glowing = (c, f) => { c.save(); c.shadowColor = WGLOW; c.shadowBlur = 6 * c.getTransform().d; f(); c.restore(); };
/** The arrows over a bar, white and glowing under the lanes to take (the user's choice). L: the lanes, left to right. */
function laneGuide(c, L) {
  laneRow(L, (ways, lit, x, w, sz) => { laneArrow(c, ways, lit, x + (w - sz) / 2, 243 - sz / 2, sz, '#ffffff', OFF); c.fillStyle = TRACK; c.fillRect(x + 1, 263, w - 2, 4); });
  laneRow(L, (ways, lit, x, w) => { if (lit) glowing(c, () => { c.fillStyle = '#ffffff'; c.fillRect(x + 1, 263, w - 2, 4); }); });
}
