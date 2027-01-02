// SPDX-License-Identifier: MPL-2.0
// Its own process (so that the 25 ms of hud.js never wait): takes the centre screen, reads Naver's guidance, makes the pictures, tells hud.js.
// Runs only while the page with real values is on. One screen at a time lies in RAM (/dev/shm) and is removed after reading; nothing is kept.
//   hud.js -> here  { mode: 'c' | 's', v: km/h, turn: nav-signal.js now() }      here -> hud.js  { guide: null | { ... }, stats }
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), cp = require('child_process'), N = require('./naver.js'), D = require('./naver-draw.js');
const ENV = process.env, DIR = ENV.KER_HUD_SHM || '/dev/shm/ker-hud', GRABBER = ENV.KER_HUD_GRABBER || 'winston-grabber', RAW = path.join(DIR, 'centre.rgb');      // .rgb: the car's winston-grabber writes nothing we can read under another ending (seen with ker-drive-logger 0.6.0; centre.raw here until 0.5.2)
const EVERY = +ENV.KER_HUD_NAVER_EVERY || 500, IDLE = Math.max(EVERY, 2000), HOLD = +ENV.KER_HUD_NAVER_HOLD || 3000;      // ms between two screens; without guidance; how long the last reading stays when nothing can be read
const draw = D.build(JSON.parse(fs.readFileSync(path.join(__dirname, 'nav.json'), 'utf8')), zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'nav.rgba.gz'))), zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'road.ink.gz'))));
const st = { shots: 0, failed: 0, read: 0, grabMs: 0, readMs: 0, error: '' };
let car = { mode: 'c', v: 0 }, seenAt = 0, shown = false, last = null, doubt = '', keyA = '', keyB = '', keyC = '', zoneFull = 0;
process.on('message', (m) => { if (m && m.mode) { car = m; compose(); } }); process.on('disconnect', () => { drop(); process.exit(0); });
function drop() { try { fs.unlinkSync(RAW); } catch (e) {} }

/** A distance that jumps is believed only when the next screen says the same: null = wait for it. */
function sure(r) {
    const t = Date.now(), dt = last ? (t - last.t) / 1000 : 0, way = car.v / 3.6 * dt, far = (r.zone && r.zone.left) || (r.camera && r.camera.dist) || null, sane = (was, now, same) => was === null || now === null ? was === now : same && now <= was + 30 && now >= was - 2 * way - (was >= 1000 ? 150 : 60);
    const x = { t: t, icon: r.turn && r.turn.icon, limit: r.limit, turn: r.turn ? r.turn.dist : null, far: far }, ok = last && dt < 5 && last.limit === x.limit && sane(last.turn, x.turn, last.icon === x.icon) && sane(last.far, x.far, true), id = [x.icon, x.turn === null ? '' : Math.round(x.turn / 100), far === null ? '' : Math.round(far / 100), r.limit].join();
    const near = (a, b) => { const p = a.split(','), q = b.split(','); return p[0] === q[0] && p[3] === q[3] && [1, 2].every((i) => (p[i] === '') === (q[i] === '') && Math.abs(p[i] - q[i]) <= 1); };
    if (ok || (doubt && near(doubt, id))) { last = x; doubt = ''; return true; } doubt = id; return false;
}
/** What the last screens said, for HOLD at most: covered by a call or a menu, nothing of it stays. */
let cap = null;
function tell(r, buf, t0) {
    if (!r) return; st.read++; if (!sure(r)) return; seenAt = Date.now();
    r.cuts = D.cuts(buf, r); const sum = (q) => { let h = 0; if (q) for (let i = 3; i < q.rgba.length; i += 28) h = (h * 31 + q.rgba[i]) | 0; return h; };
    cap = { r: r, t0: t0, sum: [sum(r.cuts.road), sum(r.cuts.icon), sum(r.cuts.next)] };
}
/** The turn: the car's own signal whenever it comes (the user's rule), else the screen's. All the signal does not bring: the screen. */
let sentG = '';
function compose() {
    if (cap && Date.now() - seenAt > HOLD) { cap = null; last = null; doubt = ''; zoneFull = 0; }
    const s = car.turn || null, r = cap ? cap.r : {}, t = s ? { kind: s.kind, icon: !s.kind && r.turn ? r.turn.icon : null, dist: s.dist, text: s.text, unit: s.unit, road: s.road || (r.turn && r.turn.road) || null } : r.turn || null;
    if (!t && !cap) { if (shown) { shown = false; keyA = keyB = keyC = sentG = ''; process.send({ guide: null, stats: st }); } return; }
    shown = true; const zone = r.zone || null, left = zone ? zone.left : null; if (left === null) zoneFull = 0; else zoneFull = Math.max(zoneFull, left);
    const limit = cap ? r.limit : null, over = limit !== null && (zone ? zone.avg !== null && zone.avg > limit : !!r.camera && car.v > limit), show = { turn: t, next: r.next || null, camera: r.camera || null, zone: zone, cuts: r.cuts || {} };
    const g = { turn: t ? t.dist : null, cam: show.camera ? show.camera.dist : null, zone: left, zoneFull: zoneFull, over: over, limit: limit, by: s ? 'signal' : t ? 'screen' : '', t0: s ? s.at : cap ? cap.t0 : 0, t1: cap ? cap.t0 : 0 };      // t0, t1: when the turn and what is off the screen were true
    const a = JSON.stringify([car.mode, over, t && [t.kind, t.icon, t.dist === null ? null : t.text || t.dist, t.unit, typeof t.road === 'string' ? t.road : 0], show.next && [show.next.icon, show.next.dist], show.camera, zone && [zone.avg, left], cap && cap.sum]), b = car.mode === 'c' && r.lanes ? JSON.stringify(r.lanes.map((l) => [l.main, l.also, l.go, draw.guideOf(l.color)])) : '';
    if (a !== keyA) { keyA = a; g.block = t || show.camera || zone ? draw.block(show, car.mode, over).toString('base64') : ''; } if (b !== keyB) { keyB = b; g.lanes = b ? draw.lanes(r.lanes).toString('base64') : ''; }
    const fast = limit !== null && car.v > limit, c = limit === null ? '' : limit + ',' + fast; if (c !== keyC) { keyC = c; g.sign = c ? draw.sign(limit, fast).toString('base64') : ''; }
    const k = JSON.stringify([g.turn, g.cam, g.zone, g.zoneFull, g.over, g.by]); if (k === sentG && g.block === undefined && g.lanes === undefined && g.sign === undefined) return; sentG = k; process.send({ guide: g, stats: st });
}
function shot() {
    const t0 = Date.now(), next = () => setTimeout(shot, Math.max(50, (cap || doubt ? EVERY : IDLE) - (Date.now() - t0)));
    cp.execFile(GRABBER, ['-s', 'center', '-n', '1', RAW], { timeout: 8000, env: Object.assign({}, ENV, { WAYLAND_DISPLAY: ENV.WAYLAND_DISPLAY || 'wayland-0', XDG_RUNTIME_DIR: ENV.XDG_RUNTIME_DIR || '/run/wayland' }) }, (err, so, se) => {
        let buf = null, r = null; const t1 = Date.now(); try { buf = fs.readFileSync(RAW); } catch (e) {} drop(); st.shots++; st.grabMs = t1 - t0;
        if (!buf || buf.length !== 1920 * 720 * 4) { st.failed++; st.error = buf ? 'size ' + buf.length : String(se || (err && err.message) || 'no picture').trim().split('\n')[0].slice(0, 160); buf = null; } else st.error = '';
        try { r = buf && N.read(buf); tell(r, buf, t0); compose(); } catch (e) { st.error = 'reading: ' + (e && e.message); } st.readMs = Date.now() - t1; if (st.shots === 1 || st.shots % 20 === 0) try { process.send({ stats: st }); } catch (e) {} next();
    });
}
try { require('os').setPriority(process.pid, 10); } catch (e) {}      // not in Node 8: hud.js starts it as it is
shot();
