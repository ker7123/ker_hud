// Runs the centre screen app's own code (src/app.js) on a stand-in of BMW's SDK: what each row says and does on both pages.
//   node test/app.test.js
'use strict';
const assert = require('assert'), path = require('path'), Module = require('module'), EventEmitter = require('events');
const SRC = path.join(__dirname, '..', 'app', 'ker_hud_toggle', 'src'), control = require(path.join(SRC, 'control.js')), sent = [], rows = {};
class Row extends EventEmitter { constructor(n) { super(); this.n = n; this.text = null; this.enabled = null; } getId() { return this.n; } setValue(i, p, t) { this.text = t; return Promise.resolve(); } setEnabled(e) { this.enabled = e; return Promise.resolve(); } updateResources() {} }
const rhmi = new EventEmitter(); rhmi.getByName = (n) => rows[n] || (rows[n] = new Row(n));
let app = null; class OnlineApp extends EventEmitter { constructor() { super(); app = this; this.rhmiApplication = rhmi; } start() { return Promise.resolve(); } }
const load = Module._load; Module._load = function (n) { if (/OnlineApp\.js$/.test(n)) return OnlineApp; if (/logging$/.test(n)) return { getSDKLogger: () => ({ info() {}, warn(m) { throw new Error(m); }, error(m) { throw new Error(m); } }) }; return load.apply(this, arguments); };
require(path.join(SRC, 'app.js'));
app._setupRhmi().then(() => {
    const c = app._control, press = (n) => { app._lastPress = {}; rows[n].emit('action'); }, show = () => ['khState', 'khCar', 'khInfo'].concat(Object.keys(control.ROW_TEXT)).map((n) => rows[n].text + (rows[n].enabled === false ? '   [-]' : '')).join('\n');
    c.ctl.link = 'up'; c.ctl.send = (m) => sent.push(m); c.status = { page: 'off', version: 'x', renderer: 'ready', parked: 'yes' }; c.emit('change');
    Object.keys(control.ROW_TEXT).forEach((n) => { assert.strictEqual(rows[n].text, control.ROW_TEXT[n]); assert.strictEqual(rows[n].enabled, true); });
    press('khSportB'); assert.deepStrictEqual(sent.pop(), { cmd: 'page', page: 'sb' });
    press('khSound'); assert.deepStrictEqual(sent.pop(), { cmd: 'gong', open: 1 }); c.sound.list = [[0, 'ASILAGONG'], [12, 'POC']]; c.status.gong = { state: 'ready', why: '', last: null, uses: {}, off: [] }; c.emit('change');
    assert.strictEqual(rows.khWarnA.text, ' '); assert.strictEqual(rows.khWarnA.enabled, false); assert.strictEqual(rows.khSportB.enabled, false); press('khGrid'); press('khWarnB'); assert.strictEqual(sent.length, 0);
    press('khSound'); assert.deepStrictEqual(sent.pop(), { cmd: 'gong', play: 'ASILAGONG' }); press('khSound'); assert.deepStrictEqual(sent.pop(), { cmd: 'gong', play: 'POC' }); press('khLive'); assert.deepStrictEqual(sent.pop(), { cmd: 'gong', play: 'ASILAGONG' });
    press('khSportA'); press('khSportB'); assert.deepStrictEqual(sent.pop(), { cmd: 'gong', use: 'blind', type: 'ASILAGONG' }); c.status.gong.uses = { blind: 'ASILAGONG' }; c.status.gong.last = { type: 'ASILAGONG', result: 'sent', car: '' }; c.emit('change'); console.log(show());
    press('khOff'); assert.deepStrictEqual(sent, [{ cmd: 'gong', stop: 1 }]); Object.keys(control.ROW_TEXT).forEach((n) => { assert.strictEqual(rows[n].text, control.ROW_TEXT[n]); assert.strictEqual(rows[n].enabled, true); });
    console.log('ok  both pages on the same rows: texts, buttons, and back');
}).catch((e) => { console.log('FAIL ' + e.stack); process.exitCode = 1; });
