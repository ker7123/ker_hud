// ker-hud: the frame test on the head-up display, made-up values in the approved design (view.js), through cluster-render's `hud`.
// Page 'live' draws what the car says (car.js) and may stay while driving; the rest is made up:
// Starts switched off after every boot and goes off by itself after 30 minutes. The picture is on the HUD only while the car is known to
// stand: a fresh speed below 3 km/h, or P with no fresh speed. Otherwise a small note stays. Signals are only listened to; the one
// thing asked of the car is a warning sound of its own (gong.js), one for each press in the app and only while the car stands.
// The centre screen app "HUD test" (ker_hud_toggle) talks to it over /dev/shm/ker-hud/ctl.sock.
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), net = require('net');

const VERSION = '0.6.2';   // the same as component.json's: test/hud.test.js checks it
const HERE = __dirname, ENV = process.env;
const STATE = ENV.KER_HUD_STATE || '/var/opt/ker-hud', CR_DIR = ENV.KER_HUD_CR || '/var/opt/cluster-render/current', CTL = ENV.KER_HUD_CTL || '/dev/shm/ker-hud/ctl.sock';
const OFF_MS = +ENV.KER_HUD_OFF_MS || 30 * 60000, FRESH_MS = 3000, GO = 3, STAND = 1, STAND_MS = 2000;      // km/h

/* ------------------------------------------------------------------ log */
function mkdirs(d) { try { fs.mkdirSync(d); } catch (e) { if (e.code === 'ENOENT') { mkdirs(path.dirname(d)); fs.mkdirSync(d); } else if (e.code !== 'EEXIST') throw e; } }
const LOG = path.join(STATE, 'log', 'hud.log'), t0 = Date.now();
try { mkdirs(path.dirname(LOG)); } catch (e) {}
function log(s) {
    try {
        let size = 0; try { size = fs.statSync(LOG).size; } catch (e) {}
        if (size > 512 * 1024) { try { fs.renameSync(LOG, LOG + '.1'); } catch (e) {} }
        fs.appendFileSync(LOG, new Date().toISOString() + ' ' + s + '\n');
    } catch (e) {}
}
log('start ' + VERSION);
process.on('uncaughtException', (e) => { log('uncaught: ' + (e && e.stack || e)); });

/* ------------------------------------------------------------------ renderer */
let CR, textHelper = null;
try { CR = require(path.join(CR_DIR, 'cluster_render_client.js')); } catch (e) { log('needs cluster-render installed: ' + e.message); process.exit(1); }
try { textHelper = require(path.join(CR_DIR, 'cluster_render_text.js')); } catch (e) { log('no text helper: ' + e.message); }
const view = require('./view.js'), car = require('./car.js').build(log), json = (n) => JSON.parse(fs.readFileSync(path.join(HERE, n), 'utf8'));
const FILES = { cars: 'cars.etc2', look: 'look.rgba.gz', demo: 'demo.rgba.gz', grid: 'grid.etc2' };
const load = (n) => { const d = fs.readFileSync(path.join(HERE, FILES[n])); return /\.gz$/.test(FILES[n]) ? zlib.gunzipSync(d) : d; };
const cr = new CR.ClusterRender('ker_hud', ENV.KER_HUD_SOCKET || CR.DEFAULT_PATH || '/dev/shm/cluster-render/render.sock');
let ready = false, hud = null, page = 'off', offAt = 0, target = 'idle', why = '', refused = '', lost = '', again = null, tries = 0;      // lost: why a picture was not taken
/** Made on the first page asked for: until then nothing of ours goes to the display. */
function screen() {
    if (!hud && ready) {
        const text = cr.texts && textHelper ? { Font: textHelper.Font, Text: textHelper.Text, bytes: (b) => Buffer.from(b, 'base64') } : null;
        hud = view.build(cr, { cars: json('cars.json'), look: json('look.json') }, load, text, log, car.now); hud.moving(!standing());
    }
    return hud;
}
function setPage(p) {
    if (view.PAGES.indexOf(p) < 0) return;
    page = p; refused = ''; tries = 0; if (lost && p !== 'off') missing(lost.slice(7)); offAt = p === 'off' ? 0 : Date.now() + OFF_MS; late.max = late.sum = late.n = 0;
    if (p !== 'off') screen(); if (hud) hud.show(p); naver(p === 'live');
    log('asked for ' + p);
}
cr.on('ready', () => { ready = true; refused = lost = ''; log('cluster-render ready: backend ' + cr.backend + ', text ' + !!cr.texts); if (page !== 'off') setPage(page); tell(); });      // after a reconnect the client has made everything again by itself
cr.on('refused', (op, ref, r) => { if (op === 'asset') missing(r); if (!refused) refused = op + (r ? ': ' + r : ''); log('refused ' + op + ' ' + ref + (r ? ': ' + r : '')); });      // the first is the cause and stays, the rest follow from it
/** A picture refused (the renderer's memory is shared by all apps) never comes by itself: the connection is made anew, which sends everything again, in case another app has left some. */
function missing(r) {
    if (!lost) lost = 'asset' + (r ? ': ' + r : ''); if (again || tries >= 20) return;
    again = setTimeout(() => { again = null; if (!lost || page === 'off') return; tries++; log('sends its pictures again, try ' + tries); if (cr.sock) cr.sock.destroy(); }, +ENV.KER_HUD_AGAIN_MS || 15000);
}
cr.on('layer', (ref, st, r) => { if (st !== 'shown' && st !== 'hidden') log('layer ' + ref + ' ' + st + (r ? ': ' + r : '')); });
cr.on('target', (t, st, holder, r) => { if (t !== 'hud') return; log('hud ' + st + (holder ? ' by ' + holder : '') + (r ? ': ' + r : '')); target = st; why = r || ''; tell(); });
cr.on('error', (e) => log('error ' + (e && e.message || JSON.stringify(e))));
cr.on('quarantine', (r) => { refused = r ? 'quarantine: ' + r : ''; log('quarantine: ' + r); });
cr.connect();
const stop = () => { log('stop'); naver(false); try { if (hud) hud.close(); cr.close(); } catch (e) {} setTimeout(() => process.exit(0), 200); };
process.on('SIGTERM', stop); process.on('SIGINT', stop);

/* ------------------------------------------------------------------ Naver's guidance off the centre screen: another process, only while the page with real values is on */
const turns = require('./nav-signal.js').build(log);      // the next turn by the car's own signal: first choice, the screen for the rest
let by = '', feed = null, feedAt = 0, wantFeed = false, guideStats = null, guiding = false, told = '';
function naver(on) {
    wantFeed = on; if (!on) { if (feed) { const f = feed; feed = null; try { f.kill(); } catch (e) {} } guiding = false; return; } if (feed) return;
    feedAt = Date.now(); let f; try { f = feed = require('child_process').fork(path.join(HERE, 'naver-feed.js'), [], { env: Object.assign({}, ENV, { KER_HUD_SHM: ENV.KER_HUD_SHM || path.dirname(CTL) }) }); } catch (e) { log('naver: ' + e.message); feed = null; return; }
    f.on('error', (e) => log('naver: ' + (e && e.message || e)));
    f.on('message', (m) => {
        if (feed !== f) return; if (m.stats) { const s = guideStats = m.stats; if (s.error !== told) { told = s.error; log('naver: ' + (told || 'screens come again')); } if (s.shots === 1 || s.shots % 100 === 0) log('naver: ' + JSON.stringify(s)); }
        if (m.guide === undefined || !hud) return; const g = m.guide, was = guiding + by; guiding = !!g; by = g ? g.by : ''; if (was !== guiding + by) log('naver: guidance ' + (guiding ? 'on, the turn by ' + (by || 'nothing') : 'gone'));
        if (g) ['block', 'lanes', 'sign'].forEach((k) => { if (g[k]) g[k] = Buffer.from(g[k], 'base64'); }); hud.guide(g);
    });
    f.on('exit', (c) => { if (feed !== f) return; feed = null; guiding = false; if (hud) hud.guide(null); log('naver: ended (' + c + ')'); });
}
setInterval(() => { if (!wantFeed) return; if (!feed) { if (Date.now() - feedAt > 10000) naver(true); return; } try { feed.send({ mode: car.now().mode === 'c' ? 'c' : 's', v: fresh(sp.at) ? sp.v : 0, turn: turns.now(fresh(sp.at) ? sp.v : 0) }); } catch (e) {} }, 250);

/* ------------------------------------------------------------------ does the car stand? */
const sp = { v: 0, at: 0, n: 0 }, gear = { p: false, at: 0 }; let moved = Date.now() - STAND_MS, stands = false;
const fresh = (at) => Date.now() - at < FRESH_MS;
function standing() {
    if (fresh(sp.at)) { if (sp.v >= GO || (!stands && sp.v >= STAND)) moved = Date.now(); stands = Date.now() - moved >= STAND_MS; } else stands = gear.p && fresh(gear.at);
    return stands;
}
const parked = () => (standing() ? 'yes' : fresh(sp.at) ? 'moving' : 'unknown');
const isNum = (x) => typeof x === 'number' && isFinite(x);
const signals = require('./signals.js');
const gong = require('./gong.js').build({ file: path.join(STATE, 'sounds.json'), log: log, allowed: () => standing(), changed: () => tell(), catalog: signals.CATALOG, module: signals.SOMEIP_NODE, generator: signals.loadGenerator, longestMs: +ENV.KER_HUD_GONG_MS || 0, upMs: +ENV.KER_HUD_GONG_UP_MS || 0 });
signals.start([
    { id: 'de.bmw.chassis.SpeedAcceleration', tag: 'Speed', names: { vehicleSpeed: (v) => {      // x 64, checked on the car (ker_cluster)
        const r = v && v.speedVehicleCentreOfGravity; if (!isNum(r) || r >= 65535) return;
        sp.v = r / 64; sp.at = Date.now(); car.speed(sp.v); if (!sp.n++) log('first speed ' + sp.v); if (sp.v >= GO) guard(); } } },
    { id: 'de.bmw.powertrain.Powertrain', tag: 'PT', names: { dataDisplayGearboxSecure: (v) => { if (!v) return; gear.p = v.dummy4 === 'P' || v.dummy4 === 1; gear.at = Date.now(); car.gearbox(v); } } }
].concat(car.want, turns.want), log);
let was = '';
function guard() {
    const p = parked(); if (hud) hud.moving(p !== 'yes'); if (p !== 'yes') gong.moving();
    if (p !== was) { was = p; log('standing: ' + p); tell(); }
}
setInterval(() => { guard(); if (offAt && Date.now() > offAt) { log('30 minutes are over'); setPage('off'); tell(); } }, 250);

/* ------------------------------------------------------------------ is this process on time? (method B depends on it) */
const late = { max: 0, sum: 0, n: 0 }; let due = Date.now() + 25;
setInterval(() => { const d = Math.max(0, Date.now() - due); due = Date.now() + 25; if (page === 'off') return; late.max = Math.max(late.max, d); late.sum += d; late.n++; }, 25);
let cpu = process.cpuUsage(), cpuAt = Date.now(), load1 = 0;
setInterval(() => {
    const c = process.cpuUsage(cpu), ms = Date.now() - cpuAt; cpu = process.cpuUsage(); cpuAt = Date.now(); load1 = Math.round((c.user + c.system) / 10 / ms);
    if (page !== 'off') log('page ' + page + ', hud ' + target + ', standing ' + parked() + ', late max ' + late.max + ' ms mean ' + (late.sum / Math.max(1, late.n)).toFixed(1) + ' ms, cpu ' + load1 + ' %');
}, 10000);

/* ------------------------------------------------------------------ the app's socket: {"cmd":"status"} | {"cmd":"page","page":"ca"} | {"cmd":"gong","open":1 | "play":name | "stop":1 | "use":warning,"type":name or null} */
const clients = new Set();
const status = () => JSON.stringify({ ev: 'status', version: VERSION, page: page, live: hud ? hud.live() : 'off', renderer: ready ? 'ready' : 'waiting', hud: target, reason: why, refused: lost || refused,
    parked: parked(), late: late.max, cpu: load1, seen: page === 'live' ? car.seen() : undefined, naver: page === 'live' ? Object.assign({ on: guiding, by: by, turns: turns.seen() }, guideStats) : undefined, gong: gong.status(), offIn: offAt ? Math.max(0, Math.round((offAt - Date.now()) / 1000)) : 0, upSec: Math.round((Date.now() - t0) / 1000) }) + '\n';
function tell() { const s = clients.size ? status() : ''; clients.forEach((c) => { try { c.write(s); } catch (e) {} }); }
if (CTL.indexOf('pipe') < 0) { try { mkdirs(path.dirname(CTL)); } catch (e) {} try { fs.unlinkSync(CTL); } catch (e) {} }
/** The list of sounds goes only to the one who opened the page: it is long. */
function sound(c, m) {
    if (m.open) { gong.open(); try { c.write(JSON.stringify({ ev: 'gongs', list: gong.list() }) + '\n'); } catch (e) {} }
    if (typeof m.play === 'string') gong.play(m.play); if (m.stop) gong.stop(); if (typeof m.use === 'string') gong.use(m.use, typeof m.type === 'string' ? m.type : null);
}
const srv = net.createServer((c) => {
    clients.add(c); c.on('error', () => {}); c.on('close', () => clients.delete(c)); let b = '';
    c.on('data', (d) => {
        b += d.toString('utf8'); if (b.length > 4096) b = ''; let i;
        while ((i = b.indexOf('\n')) >= 0) { const l = b.slice(0, i); b = b.slice(i + 1); let m = null; try { m = JSON.parse(l); } catch (e) {} if (m && m.cmd === 'page') setPage(String(m.page)); if (m && m.cmd === 'gong') sound(c, m); if (m) tell(); }
    });
    try { c.write(status()); } catch (e) {}
});
srv.on('error', (e) => log('control: ' + (e && e.message || e)));
srv.listen(CTL, () => {
    try {
        const g = fs.readFileSync('/etc/group', 'utf8').split('\n').find((x) => x.indexOf('tm_oap_app:') === 0);
        if (g) fs.chownSync(CTL, 0, parseInt(g.split(':')[2], 10));
        fs.chmodSync(CTL, parseInt('660', 8));
    } catch (e) { log('control perm: ' + (e && e.message || e)); }
    log('control socket ' + CTL);
});
setInterval(tell, 1000);
