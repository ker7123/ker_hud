// SPDX-License-Identifier: MPL-2.0
// ker-hud: the car's own warning sounds, through BMW's gong player (SOME/IP IGPCommand, service 45096). Nothing is opened or
// called until open() is asked for, and a sound is played only when allowed() says so. Which sounds there are comes from the
// car's catalog; some make no sound in some cars, so they have to be listened to. What was picked for which warning is kept in a file.
'use strict';
const fs = require('fs');
const IFACE = 'de.bmw.infotainment.gp.gongplayer.IGPCommand', INST = '1', METHODS = ['requestGong', 'stopGong'], EVENTS = ['gongStatusChangeAndConfirmation', 'reportGongAvailability'];
const USES = ['lane', 'blind', 'lead', 'camera', 'zone'], LONGEST_MS = 6000, CALL_MS = 3000, UP_MS = 8000, OURS = 0;      // OURS: the identifier; HUD Redline's 0 is known to sound

/** The binding's own form of a catalog type: enough for the numbers and enums the gong player takes. */
function schema(types, ref) {
    const d = types[ref]; if (!d) return { t: ref }; if (d.type === 'typedef') return schema(types, d.dataRef);
    if (d.type === 'enum') return { t: 'Enum', w: d.enumWidth || 1, e: d.items };
    throw new Error('type ' + d.type);
}
function configOwn(db) {
    const i = db.interfaces[IFACE], T = db.datatypes, struct = (a) => (a && a.length ? { t: 'Struct', e: a.map((m) => Object.assign({ n: m.name }, schema(T, m.dataRef))) } : {});
    const out = { name: i.name, serviceId: i.serviceId, version: i.version, instances: (db.instanceIDs || {})[IFACE] || { 1: 1 }, methods: {}, fields: {}, events: {} };
    METHODS.forEach((n) => { const m = i.methods[n]; out.methods[n] = { id: m.methodId, schema: struct(m.inputs), retSchema: struct(m.outputs) }; if (m.reliable) out.methods[n].reliable = true; });
    EVENTS.forEach((n) => { const e = i.events[n]; if (e) out.events[n] = { id: e.eventId, groups: e.eventgroups || [], schema: struct(e.outputs) }; });
    return out;
}
function configGenerated(db, generator) { const one = { proxies: {}, providers: {} }; one.proxies[IFACE] = { methods: METHODS, broadcasts: EVENTS, instances: INST }; const c = generator().generate(db, one); return c[IFACE] || c[Object.keys(c)[0]]; }

/** o: { file, log, allowed(), changed(), catalog, module, generator() } */
function build(o) {
    const log = o.log, g = { state: 'closed', why: '', last: null }, off = {}; let types = {}, list = [], proxy = null, handle = 0, stopAt = null, uses = {}, chain = Promise.resolve();
    try { const u = JSON.parse(fs.readFileSync(o.file, 'utf8')); USES.forEach((k) => { if (typeof u[k] === 'string') uses[k] = u[k]; }); } catch (e) { if (e.code !== 'ENOENT') log('sounds: ' + e.message); }
    const tick = (fn) => { const r = chain.then(() => new Promise((res, rej) => setImmediate(() => { try { Promise.resolve(fn()).then(res, rej); } catch (e) { rej(e); } }))); chain = r.catch(() => {}); return r; };      // the binding wants a fresh turn, one at a time
    const limit = (p, ms, what) => { let t; return Promise.race([p, new Promise((res, rej) => { t = setTimeout(() => rej(new Error(what + ' timeout')), ms); })]).then((v) => { clearTimeout(t); return v; }, (e) => { clearTimeout(t); throw e; }); };
    const nameOf = (v, k) => { if (typeof v !== 'number') return v; const e = k || types; return Object.keys(e).filter((n) => e[n] === v)[0]; }, text = (e) => String(e && e.message || e).slice(0, 120);
    const to = (s, why) => { g.state = s; g.why = why || ''; log('sounds: ' + s + (why ? ': ' + why : '')); o.changed(); };
    const STATUS = { INTERRUPTED: 0, NOT_PLAYING: 1, PLAYING: 2, ERROR: 3 }, AVAIL = { AVAILABLE: 0, UNAVAILABLE: 1, SYSTEM_DEFECT: 2, UNKNOWN: 3 };
    const heard = {
        gongStatusChangeAndConfirmation: (v) => { const l = g.last; if (!v || !l || v.identifier !== OURS || v.gongHandle !== l.handle) return; l.car = nameOf(v.gongStatus, STATUS); log('sounds: the car says ' + l.car + ' for ' + l.type); if (l.car !== 'PLAYING') { clearTimeout(stopAt); stopAt = null; } o.changed(); },
        reportGongAvailability: (v) => { const n = v && nameOf(v.gongType), a = v && nameOf(v.gongAvailability, AVAIL); if (!n) return; if (a === 'UNAVAILABLE' || a === 'SYSTEM_DEFECT') off[n] = a; else delete off[n]; o.changed(); }
    };
    function connect(ways, i) {
        if (i >= ways.length) return Promise.reject(new Error(g.why || 'no way in')); let p = null;
        return Promise.resolve().then(() => { const c = ways[i][1](); if (!c || !c.methods || !c.methods.requestGong) throw new Error('no requestGong in the config');
            return tick(() => limit(ways[i][2].buildProxy(c, INST).then((q) => q.init().then(() => q)), 20000, 'init')); })
            .then((q) => { p = q; let up; const there = new Promise((res) => { up = res; }); return tick(() => p.subscribeToAvailability((a) => { if (a) up(); else if (proxy === p) log('sounds: the gong player went away'); })).then(() => { if (p.isAvailable && p.isAvailable()) up(); return limit(there, o.upMs || UP_MS, 'gong player'); }); })
            .then(() => { log('sounds: in by ' + ways[i][0]); return p; }, (e) => { g.why = ways[i][0] + ': ' + text(e); log('sounds: ' + g.why); if (p && p.shutdown) tick(() => p.shutdown()).catch(() => {}); return connect(ways, i + 1); });
    }
    /** Connects to the gong player; asked again after a failure it tries again. */
    function open() {
        if (g.state === 'opening' || g.state === 'ready') return; to('opening'); let db, someip;
        try { someip = require(o.module); db = JSON.parse(fs.readFileSync(o.catalog, 'utf8')); } catch (e) { return to('failed', text(e)); }
        const i = db.interfaces && db.interfaces[IFACE], t = db.datatypes || {}, arg = i && i.methods && i.methods.requestGong && i.methods.requestGong.inputs.filter((m) => m.name === 'type')[0];
        if (!arg || !t[arg.dataRef] || !t[arg.dataRef].items) return to('failed', 'no gong player in the catalog');
        types = t[arg.dataRef].items; list = Object.keys(types).sort((a, b) => types[a] - types[b]).map((n) => [types[n], n]);
        connect([['generator', () => configGenerated(db, o.generator), someip], ['own', () => configOwn(db), someip]], 0).then((p) => {
            proxy = p; EVENTS.forEach((n) => tick(() => p.subscribe({ name: n, onReceive: (v) => { try { heard[n](v); } catch (e) { log('sounds: ' + n + ': ' + text(e)); } } })).catch((e) => log('sounds: no ' + n + ': ' + text(e))));      // they only tell more
            to('ready');
        }).catch((e) => to('failed', text(e)));
    }
    function stop() { clearTimeout(stopAt); stopAt = null; const l = g.last; if (!proxy || !l || l.stopped) return; l.stopped = true; tick(() => proxy.callMethod('stopGong', { identifier: OURS, handle: l.handle }, CALL_MS)).catch((e) => log('sounds: stop: ' + text(e))); }
    function play(type) {
        if (g.state !== 'ready' || !Object.prototype.hasOwnProperty.call(types, type)) return false; if (!o.allowed()) { log('sounds: not while driving'); return false; }
        if (stopAt) stop(); handle = handle % 255 + 1; const l = g.last = { type: type, handle: handle, result: 'asked', car: '', stopped: false };
        log('sounds: ' + types[type] + ' ' + type + ', handle ' + handle); stopAt = setTimeout(stop, o.longestMs || LONGEST_MS);      // one that does not end by itself is ended
        tick(() => { if (!o.allowed()) throw new Error('not while driving'); return proxy.callMethod('requestGong', { location: 0, identifier: OURS, handle: l.handle, duration: 'SINGLE', type: type, distance: 0, angle: 0 }, CALL_MS); })
            .then(() => { l.result = 'sent'; }, (e) => { l.result = 'failed: ' + text(e); log('sounds: ' + l.result); }).then(() => o.changed());
        return true;
    }
    function use(what, type) {
        if (USES.indexOf(what) < 0 || (type !== null && !Object.prototype.hasOwnProperty.call(types, type))) return false; const u = Object.assign({}, uses); if (type === null) delete u[what]; else u[what] = type;
        try { fs.writeFileSync(o.file + '.new', JSON.stringify(u) + '\n'); fs.renameSync(o.file + '.new', o.file); } catch (e) { g.why = 'save: ' + text(e); log('sounds: ' + g.why); return false; }
        uses = u; g.why = ''; log('sounds: ' + what + ' = ' + type); return true;
    }
    return { open: open, play: play, stop: stop, use: use, moving: () => { if (stopAt) stop(); }, list: () => list,
        status: () => (g.state === 'closed' ? undefined : { state: g.state, why: g.why, last: g.last ? { type: g.last.type, result: g.last.result, car: g.last.car } : null, uses: uses, off: Object.keys(off) }) };
}
module.exports = { build: build, configOwn: configOwn, IFACE: IFACE, USES: USES };
