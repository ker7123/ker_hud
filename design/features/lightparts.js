'use strict';
// Traffic light over the road: x 281-391, y 9-43 (110 x 34) of the HUD's visible part. On top of navparts.js, layout.js (C0).
// Korean order, left to right: red, amber, left arrow, green. st: the lamps that are lit, e.g. 'r', 'rl', 'a', 'g', 'gl'.
const LAMPS = ['r', 'a', 'l', 'g'], LAMPCOL = { r: ['#ff2020', '#ff5a50'], a: ['#ffa800', '#ffc64a'], l: ['#10d868', '#58ee9c'], g: ['#10d868', '#58ee9c'] };      // [edge and glow, middle]
const hex = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16));
/** One lit lamp: its colour, a little lighter in the middle, and the glow. n: 'l' is the arrow. r: half its size. */
function lamp(c, n, x, y, r) {
  const [col, mid] = LAMPCOL[n], k = c.getTransform().d, g = c.createRadialGradient(x, y, 0, x, y, r); const A = hex(mid), B = hex(col); for (let i = 0; i <= 12; i++) { const t = smooth(i / 12); g.addColorStop(i / 12, `rgb(${A.map((v, j) => Math.round(v + (B[j] - v) * t))})`); }      // no step to be seen
  const body = () => { c.beginPath(); if (n !== 'l') { c.arc(x, y, r, 0, 7); c.fill(); return; }
    const q = r * .12, h = r * .31, e = r - q; c.lineJoin = 'round'; c.lineWidth = 2 * q; c.moveTo(x - e, y); c.lineTo(x - r * .02, y - r * .98 + q); c.lineTo(x - r * .02, y - h + q); c.lineTo(x + e, y - h + q); c.lineTo(x + e, y + h - q); c.lineTo(x - r * .02, y + h - q); c.lineTo(x - r * .02, y + r * .98 - q); c.closePath(); c.fill(); c.stroke(); };
  c.save(); c.fillStyle = c.strokeStyle = g; c.save(); c.shadowColor = col; c.shadowBlur = 8 * k; body(); c.restore(); body(); c.restore();
}
/** The whole light, unlit lamps grey (the user's choice). Drawn only while a light is recognized; otherwise its place stays empty. */
function lightSign(c, st) {
  c.save(); c.fillStyle = '#16191e'; c.strokeStyle = '#8b919a'; c.lineWidth = 1.2; c.beginPath(); c.roundRect(C0 - 53, 11, 106, 30, 15); c.fill(); c.stroke();
  LAMPS.forEach((n, i) => { const x = C0 - 37.5 + i * 25; if (st.includes(n)) return; c.fillStyle = '#343941'; c.beginPath(); c.arc(x, 26, 9.5, 0, 7); c.fill(); });
  LAMPS.forEach((n, i) => { if (st.includes(n)) lamp(c, n, C0 - 37.5 + i * 25, 26, 10.5); }); c.restore();
}
