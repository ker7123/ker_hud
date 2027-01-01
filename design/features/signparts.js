'use strict';
// Speed limit sign in BMW's own sign's place: middle (61.5, 248), 46 px across (y 225-271). On top of navparts.js.
const SX = 61.5, SY = 248, SR = 23, SRED = '#ff2a2a';
/** As on the road: a red ring, white inside, black figures; faster than the limit: only the figures turn red (the user's choice). n: the limit as text. */
function limitSign(c, n, over) {
  const disc = (r, f) => { c.fillStyle = f; c.beginPath(); c.arc(SX, SY, r, 0, 7); c.fill(); }, z = SR * (n.length > 2 ? .7 : .88);
  disc(SR, SRED); disc(SR * .81, '#f4f7fb'); txt(c, n, SX, SY + z * .36, z, over ? '#f01420' : '#0c0e12', { b: 1, a: 'center' });
}
