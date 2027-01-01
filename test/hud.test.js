// Runs the real service (native/ker-hud) and the app's control code against a stand-in cluster-render and a stand-in car.
//   KER_HUD_CR=<idrive-apps>/native/cluster-render/js node test/hud.test.js        (the car has Node 8.16.2: npx node@8.16.2 ...)
'use strict';
const assert = require('assert'), net = require('net'), fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..'), HUD = path.join(ROOT, 'native', 'ker-hud'), APP = path.join(ROOT, 'app', 'ker_hud_toggle'), json = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'ker-hud-')), sock = (n) => (process.platform === 'win32' ? '\\\\.\\pipe\\' + path.basename(TMP) + '-' + n : path.join(TMP, n));
const wait = (ms) => new Promise((f) => setTimeout(f, ms));
async function until(what, fn, ms) { const end = Date.now() + (ms || 5000); for (;;) { if (fn()) return; if (Date.now() > end) throw new Error('waited in vain: ' + what); await wait(20); } }

/* ---- what has to agree before anything runs */
function files() {
    const c = json(path.join(HUD, 'component.json')), repo = json(path.join(ROOT, 'mgu-repo.json')), app = json(path.join(APP, 'mgu-app.json')), tree = path.join(APP, app.tree), of = (id) => repo.components.filter((x) => x.id === id)[0];
    const v = /VERSION = '([^']+)'/.exec(fs.readFileSync(path.join(HUD, 'hud.js'), 'utf8'))[1];
    assert.strictEqual(c.version, v); assert.strictEqual(of('ker-hud').version, v); assert.deepStrictEqual(of('ker-hud').requires, c.requires); assert(fs.readFileSync(path.join(HUD, 'ker-hud.service'), 'utf8').indexOf('ker-hud ' + v + ':') > 0);
    c.files.forEach((f) => assert(fs.existsSync(path.join(HUD, f.path)), f.path)); fs.readdirSync(HUD).filter((n) => !/^(component\.json|ker-hud\.service)$/.test(n)).forEach((n) => assert(c.files.some((f) => f.path === n), n + ' is not in component.json'));
    assert.strictEqual(of('ker_hud_toggle').version, app.version); assert.strictEqual(json(path.join(tree, 'package.json')).version, app.version); assert.strictEqual(json(path.join(tree, 'rhmiData', 'application.json')).application.version, app.version);
    // every button and line the app's code names is in the page, and every page it asks for is one the service has
    const src = fs.readFileSync(path.join(APP, 'src', 'app.js'), 'utf8'), ui = json(path.join(tree, 'rhmiData', 'uiDescriptions', 'ID7', 'uiDescription.json')).containers['1'], names = Object.keys(ui.components).map((k) => ui.components[k].name), xml = fs.readFileSync(path.join(tree, 'rhmiData', 'uiDescriptions', 'ID7', 'application.xml'), 'utf8');
    const buttons = JSON.parse(/BUTTONS = (\{[^}]+\})/.exec(src)[1].replace(/(\w+): '(\w+)'/g, '"$1": "$2"')); Object.keys(buttons).forEach((b) => { assert(names.indexOf(b) >= 0, b); assert(require(path.join(HUD, 'view.js')).PAGES.indexOf(buttons[b]) >= 0, buttons[b]); });
    assert(src.indexOf("'" + ui.name + "'") > 0); Object.keys(ui.components).forEach((id) => assert(xml.indexOf('id="' + id + '"') > 0, 'component ' + id + ' in application.xml'));
}

/* ---- cluster-render's stand-in: PROTOCOL.md framing, and its limits */
const R = { layers: new Map(), assets: new Map(), fonts: 0, binds: {}, anims: new Map(), bad: [], bytes: 0, msgs: 0, conns: [], uniforms: 0 };
function op(m) {
    const l = R.layers.get(m.ref);
    if (m.op === 'asset') { if (m.target !== 'hud') R.bad.push('asset on ' + m.target); R.assets.set(m.ref, m); if (R.assets.size > 16) R.bad.push('over 16 assets'); if (/etc2/.test(m.format) && (m.w % 4 || m.h % 4)) R.bad.push('etc2 size ' + m.w + 'x' + m.h); }
    else if (m.op === 'layer') { const own = /\buniform\s[^;]*\bu_(mvp|mv|m|v|p|normal)\b/.exec(m.fs || ''); if (own) { R.bad.push('the renderer keeps this name for a matrix: ' + own[0]); return; } if (m.target !== 'hud') R.bad.push('layer on ' + m.target); if (m.x < 0 || m.y < 0 || m.x + m.w > 800 || m.y + m.h > 480) R.bad.push('layer outside the HUD: ' + [m.x, m.y, m.w, m.h]); m.has = m.kind === 'text' ? ['u_color'] : (m.fs.match(/uniform\s+(?:highp\s+)?\w+\s+[\w,]+/g) || []).join(',').replace(/uniform\s+(highp\s+)?\w+\s+/g, '').split(','); R.layers.set(m.ref, m); if (R.layers.size > 64) R.bad.push('over 64 layers'); }
    else if (m.op === 'set') { if (!l) R.bad.push('set of ' + m.ref); else Object.assign(l, m, { op: 'layer' }); }
    else if (m.op === 'text') { if (!l) R.bad.push('text of ' + m.ref); else if (m.text !== undefined) l.text = m.text; }
    else if (m.op === 'uniform') { R.uniforms++; if (l) (l.val = l.val || {})[m.name] = String(m.v); if (!l || l.has.indexOf(m.name) < 0) R.bad.push('uniform ' + m.name); if (JSON.stringify(m).indexOf('null') > 0) R.bad.push('uniform ' + m.name + ' without a number'); }
    else if (m.op === 'bind') { if (!l || l.has.indexOf(m.sampler) < 0 || !R.assets.has(m.asset)) R.bad.push('bind ' + m.sampler); }
    else if (m.op === 'animate') { if (!l || l.has.indexOf(m.name) < 0) R.bad.push('animate ' + m.name); const k = m.keys.split(' '); if (k[0].split(',').length === 2) R.bad.push('the renderer animates 1, 3 or 4 numbers: ' + m.name); if (k.length > 256) R.bad.push(k.length + ' keys'); if (/NaN|undefined|null/.test(m.keys)) R.bad.push('keys of ' + m.name); let t = -1; k.forEach((x) => { if (+x.split(':')[0] <= t) R.bad.push('keys not ascending'); t = +x.split(':')[0]; }); R.anims.set(m.ref + ':' + m.anim, m); }
    else if (m.op === 'stop') R.anims.delete(m.ref + ':' + m.anim);
}
function pixels(b) { const a = R.assets.get(b.readUInt32LE(0)), n = b.length - 14 - b.readUInt16LE(12) * 8; if (!a) return; const want = a.format === 'etc2rgba' ? a.w * a.h : a.format === 'r8' ? a.w * a.h : a.w * a.h * 4; if (n !== want) R.bad.push('asset ' + a.w + 'x' + a.h + ' ' + a.format + ': ' + n + ' bytes, wants ' + want); a.got = n; }
const server = net.createServer((c) => {
    R.conns.push(c); R.layers.clear(); R.assets.clear(); R.anims.clear(); let b = Buffer.alloc(0);
    const say = (o) => { const j = Buffer.from(JSON.stringify(o)), h = Buffer.alloc(5); h.writeUInt32LE(j.length + 1, 0); h[4] = 0x4A; c.write(Buffer.concat([h, j])); };
    c.on('error', () => {}); c.on('data', (d) => {
        b = Buffer.concat([b, d]); R.bytes += d.length;
        while (b.length >= 5) { const n = b.readUInt32LE(0); if (b.length < 4 + n) break; const type = b[4], body = b.slice(5, 4 + n); b = b.slice(4 + n); R.msgs++;
            if (type === 0x46) pixels(body); else if (type === 0x4A) { const m = JSON.parse(body.toString()); if (m.op === 'hello') { say({ ev: 'hello', proto: 1, backend: 'id7', targets: 'map:1088x480,panel:1920x720,hud:800x480', text: 1, cutout: 1, render_state: 1, curves: 1, values: 1 }); say({ ev: 'target', target: 'hud', state: 'shown' }); } else op(m); } }
    });
});
const shown = () => Array.from(R.layers.values()).filter((l) => l.visible === undefined || +l.visible === 1);

/* ---- the car: what it says now lies in a file the stand-in someip module reads */
const CAR = path.join(TMP, 'car.json'), car = (o) => fs.writeFileSync(CAR, JSON.stringify(o));
const svc = (id, names) => { const f = {}; names.forEach((n) => { f[n] = { notifier: 1 }; }); return { serviceId: id, instances: { 1: {} }, fields: f }; };
function makeCar() {
    car({}); fs.writeFileSync(path.join(TMP, 'catalog.json'), JSON.stringify({ interfaces: { 'de.bmw.chassis.SpeedAcceleration': { serviceId: 1, instances: { 1: {} }, fields: { vehicleSpeed: { notifier: 1 } } }, 'de.bmw.powertrain.Powertrain': { serviceId: 2, instances: { 1: {} }, fields: { dataDisplayGearboxSecure: { notifier: 1 } } },
        'de.bmw.infotainment.vehicle.CDS': svc(3, ['statusEngineSpeed2']), 'de.bmw.infotainment.drivingexcitement.FES': svc(4, ['statusFESVehicleDynamicSwitchHMI', 'statusActualValueTorque2']), 'de.bmw.infotainment.vehicle.CDS2': svc(5, ['statusInjectionVolume']), 'de.bmw.infotainment.KombiIF': svc(6, ['statusBordcomputerAverage']),
        'de.bmw.infrastructure.EnvironmentalInformation': svc(7, ['ExteriorTemperature']), 'de.bmw.infotainment.drivingexcitement.Efficiencytainment': svc(8, ['statusPowerRelativRecuperation']), 'de.bmw.environmentalmodel.ObjectRecognitionFrontCamera': svc(9, ['ObjectPosition', 'ObjectRecognition']), 'de.bmw.environmentalmodel.LaneBoundaries': svc(10, ['LaneBoundaries']), 'de.bmw.infotainment.displaydataserver.DisplayDataServer': svc(11, ['functionalLibraryData']) } }));
    fs.writeFileSync(path.join(TMP, 'someip.js'), "const fs=require('fs');const read=()=>{try{return JSON.parse(fs.readFileSync(" + JSON.stringify(CAR) + ",'utf8'))}catch(e){return {}}};exports.buildProxy=()=>Promise.resolve({init:()=>Promise.resolve(),subscribe:(o)=>{setInterval(()=>{const c=read();if(o.name==='vehicleSpeed'&&c.kmh!==undefined)o.onReceive({aliveSpeedVehicle:1,speedVehicleCentreOfGravity:Math.round(c.kmh*64)});if(o.name==='dataDisplayGearboxSecure'&&c.gear)o.onReceive({dummy4:c.gear,dummy1:c.n||'_4_P_GANG',dummy2:c.prog||'DUNKELSCHALTUNG'});if(o.name==='statusInjectionVolume'&&c.ul!==undefined)o.onReceive({injectionVolumeFuelEngine:Math.floor(Date.now()/1000*c.ul)%65536});else if(c.sig&&c.sig[o.name])o.onReceive(c.sig[o.name])},100);return Promise.resolve()},subscribeToAvailability:()=>null});");
}
function service(more) { const p = spawn(process.execPath, [path.join(HUD, 'hud.js')], { env: Object.assign({}, process.env, { KER_HUD_STATE: path.join(TMP, 'state'), KER_HUD_SOCKET: sock('cr'), KER_HUD_CTL: sock('ctl'), KER_HUD_SOMEIP: path.join(TMP, 'someip.js'), KER_HUD_CATALOG: path.join(TMP, 'catalog.json'), KER_HUD_GRABBER: GRAB, KER_HUD_SHM: TMP, KER_HUD_NAVER_EVERY: '200', KER_HUD_NAVER_HOLD: '1000' }, more || {}), stdio: 'inherit' }); return p; }
const SCREEN = path.join(TMP, 'screen.raw'), GRAB = path.join(TMP, 'grab.sh'); fs.writeFileSync(GRAB, '#!/bin/sh\ncp "' + SCREEN + '" "$5"\n', { mode: 0o755 });      // as: winston-grabber -s center -n 1 FILE
const logText = () => fs.readFileSync(path.join(TMP, 'state', 'log', 'hud.log'), 'utf8');

(async () => {
    const done = (s) => console.log('ok  ' + s), kids = [];
    try {
        files(); done('versions, file lists, buttons and pages agree');
        makeCar(); await new Promise((f) => server.listen(sock('cr'), f)); let p = service(); kids.push(p);
        const { HudControl } = require(path.join(APP, 'src', 'control.js')), app = new HudControl({ ctlPath: sock('ctl'), retryMs: 200 }); app.open();
        await until('the app to connect', () => app.connected() && app.status.renderer === 'ready', 10000);
        assert.strictEqual(app.status.page, 'off'); assert.strictEqual(R.layers.size, 0); assert.strictEqual(app.stateText(), 'HUD 시험: 꺼짐'); done('starts switched off, nothing sent to the display');

        app.ask('ca'); await until('page ca', () => app.status.page === 'ca'); await wait(400);
        assert.strictEqual(app.status.parked, 'unknown'); assert.strictEqual(shown().length, 1); assert.strictEqual(R.anims.size, 0); assert(/숨김/.test(app.carText())); done('no speed signal: only the note, no made-up picture');
        car({ kmh: 0 }); await until('the picture', () => shown().length > 10); const first = R.bytes; await until('the app to say so', () => app.status.parked === 'yes', 2000); assert.strictEqual(R.anims.size, 11); done('standing: ' + shown().length + ' layers, ' + R.anims.size + ' animations, ' + (first / 1048576).toFixed(1) + ' MB sent so far');
        car({ kmh: 2.5 }); await wait(700); assert(shown().length > 10); done('rolling at 2.5 km/h keeps it');
        car({ kmh: 30 }); const t = Date.now(); await until('the picture to go', () => shown().length === 1, 2000); const gone = Date.now() - t; assert(gone < 600, gone + ' ms'); assert.strictEqual(R.anims.size, 0); await until('the app to say so', () => /주행 중/.test(app.carText()), 2000); done('driving: gone after ' + gone + ' ms, the note stays');
        car({ kmh: 2 }); await wait(2600); assert.strictEqual(shown().length, 1); car({ kmh: 0 }); await wait(1000); assert.strictEqual(shown().length, 1); await until('the picture again', () => shown().length > 10, 3000); done('back only after standing for 2 s');
        car({}); await wait(2000); assert(shown().length > 10); await until('hidden without signals', () => shown().length === 1, 2500); done('speed signal lost: hidden after 3 s');
        car({ gear: 'D' }); await wait(600); assert.strictEqual(shown().length, 1); car({ gear: 'P' }); await until('P', () => shown().length > 10); car({ gear: 'P', kmh: 20 }); await until('speed beats P', () => shown().length === 1); car({ kmh: 0 }); await until('standing', () => shown().length > 10); done('P alone is enough, D is not, a speed beats P');

        for (const pg of ['cb', 'sb', 'wb']) { app.ask(pg); await until(pg, () => app.status.live === pg); await wait(300); assert.strictEqual(R.anims.size, 0); const u = R.uniforms, b = R.bytes; await wait(3000); const n = (R.uniforms - u) / 3; assert(n > 200, n + ' a second'); done(pg + ': ' + Math.round(n) + ' values, ' + ((R.bytes - b) / 3072).toFixed(1) + ' KB a second; late at most ' + app.status.late + ' ms'); }
        app.ask('sa'); await until('sa', () => app.status.live === 'sa'); await wait(300); assert.strictEqual(R.anims.size, 13); const b = R.bytes; await wait(3000); done('sa: 13 animations, ' + ((R.bytes - b) / 3072).toFixed(1) + ' KB a second');
        app.ask('wa'); await until('wa', () => app.status.live === 'wa'); await wait(300); assert.strictEqual(R.anims.size, 15); car({ kmh: 30 }); await until('the warnings to go too', () => shown().length === 1, 2000); car({ kmh: 0 }); await until('wa again', () => app.status.live === 'wa', 4000); done('wa: 15 animations; made-up warnings are hidden while driving as well');
        app.ask('grid'); await until('grid', () => app.status.live === 'grid'); await wait(300); assert.strictEqual(shown().length, 1); assert.strictEqual(shown()[0].w, 800); done('edge test');
        // the page with real values: 90 km/h, 3000 rpm, 400 Nm, 2500 microlitres a second = 9 l/h -> 10 km/L
        const near = (a, b, d, what) => assert(Math.abs(a - b) <= d, what + ': ' + a + ', wants ' + b), sig = (o) => Object.assign({ statusEngineSpeed2: { actualValueRPMEngineCrankshaft: 12000 }, statusFESVehicleDynamicSwitchHMI: { actualValueModeDrivingExperience: 'COMFORT' }, statusActualValueTorque2: { actualValueTorqueCrankshaft: 2847 }, statusBordcomputerAverage: { consumptionAverage1BC1: 108, statusUnitOfMeasurementConsumptionBC: 'VERBRAUCH_IN_KM_S_L' },
            ExteriorTemperature: { temperatureExterior: 75 }, statusPowerRelativRecuperation: { displayECOActualValuePowerRelativeRecuperation: 0 }, ObjectRecognition: { numberOfObjects: 4, objectRecognitionInfo: [['CAR_WITH_OR_WITHOUT_TRAILER', 'SAME_AS_EGOVEHICLE', 1], ['TRUCK_BUS_VAN', 'SAME_AS_EGOVEHICLE', 2], ['CAR_WITH_OR_WITHOUT_TRAILER', 'STATIONARY_OR_PARKING_OBJECT', 3], ['PEDESTRIAN', 'SAME_AS_EGOVEHICLE', 4]].map((q) => ({ classificationType: q[0], statusMovement: q[1], drivingTubeMapping: 'INITIALIZATION_UNKNOWN', objectID: q[2] })) },
            ObjectPosition: { numberOfObjects: 4, objectPositionInfo: [[30, 0.1], [18, -3.4], [12, 3.2], [9, 0]].map((q) => ({ positionX: q[0], positionY: q[1] })), objectDimensionInfo: [] },
            LaneBoundaries: { laneBoundaryFront: [1, 1, 1, 0].map((q) => ({ statusMeasurement: q ? 'ELEMENT_MEASURED' : 'SIGNAL_UNFILLED' })), laneBoundaryPropertiesFront: [['DASHED', 'WHITE'], ['SOLID', 'WHITE'], ['DOUBLE_LINE_UNCROSSABLE', 'YELLOW'], ['SIGNAL_UNFILLED', '']].map((q) => ({ typeInfo: { type: q[0] }, color: q[1] })) },
            functionalLibraryData: dds() }, o), dds = (o) => Object.assign({ activeCruiseControl: { symbolACC: 'LDM_CAR_OFF', accBarsHUD: 0 }, trafficJamAssist: { steeringWheel: 'LDM_STW_OFF', ldmHandsSymbol: 'LDM_HANDS_OFF' }, ldmSymColor: 'LDM_OFF', cruiseCtrlSpeedHUD: 65535 }, o);
        const texts = () => shown().filter((l) => l.kind === 'text').map((l) => l.text).sort(), moving = (n) => shown().filter((l) => l.has.indexOf(n) >= 0 && l.val && l.val[n]).map((l) => l.val[n].split(' ').map(Number));
        app.ask('live'); car({ kmh: 90, gear: 'D', ul: 2500, sig: sig() }); await until('live', () => app.status.live === 'live'); await wait(2600);
        let w = texts(); assert(w.indexOf('\u00d810.8') >= 0 && w.indexOf('-2.5') >= 0 && w.some((q) => /^\d\d:\d\d$/.test(q)), w.join()); near(+w.filter((q) => /^\d+\.\d$/.test(q))[0], 10, 0.6, 'km/L'); assert.strictEqual(R.anims.size, 0); assert.strictEqual(app.carText(), '신호 모두 들어옴'); assert(/카메라 4개/.test(app.infoText()), app.infoText());
        { const a = moving('u_d')[0][0], t = Date.now(); await wait(100); const b = moving('u_d')[0][0], m = (b - a + 9) % 9, q = (Date.now() - t) / 1000 * 25; near(m, q, 1.2, 'metres of road'); } done('real values, comfort: economy, average, time and temperature, the road by the speed, while driving');
        { const u = moving('u_c').filter((c) => c[1] > 0.9).map((c) => Math.round(c[0])).sort(); assert.deepStrictEqual(u, [19, 31], 'cars ' + u); assert.deepStrictEqual(moving('u_n').filter((q) => q.length === 4)[0], [1, 2, 5, 0]); const g = moving('u_g'); assert(g.some((q) => q.join() === '0,0,0,0')); } done('the car ahead, the lorry beside, no parked car and nobody on foot; lines as the camera sees them; no cruise control');
        car({ kmh: 90, gear: 'D', ul: 2500, sig: sig({ functionalLibraryData: dds({ activeCruiseControl: { symbolACC: 'LDM_CAR_NORMAL', accBarsHUD: 3 }, trafficJamAssist: { steeringWheel: 'LDM_STW_GREEN' }, ldmSymColor: 'LDM_ACTIVE', cruiseCtrlSpeedHUD: 100 }) }) }); await wait(700); assert(texts().indexOf('100') >= 0, texts().join()); assert(moving('u_g').some((q) => q.join() === '0.184,0.878,0.498,1')); done('cruise control and steering assist working: set speed, green');
        car({ kmh: 90, gear: 'D', prog: 'S_MINUS_PROGRAMM', ul: 2500, sig: sig({ statusFESVehicleDynamicSwitchHMI: { actualValueModeDrivingExperience: 'SPORT_EXPERT' } }) }); await wait(1300); w = texts(); assert(w.indexOf('S4') >= 0, w.join());
        { const f = moving('u_f').map((v) => v[0]).sort((a, b) => a - b); near(f[0], 400 * 3000 / 7023.5 / 400, 0.01, 'power'); near(f[1], 400 / 9.80665 / 60, 0.01, 'torque'); near(f[2], 205 - 141 * 3 / 7.5, 1, 'revs'); } done('real values, sport plus: gear, revs, torque and power');
        car({ kmh: 60, gear: 'D', ul: 0, sig: sig({ statusPowerRelativRecuperation: { x: 1, displayECOActualValuePowerRelativeRecuperation: 10 } }) }); await wait(2600); assert(texts().indexOf('\u2014') >= 0, texts().join()); done('no fuel, off the pedal: a dash');
        car({}); await wait(4600); assert(texts().indexOf('\u2014') >= 0); { const a = moving('u_d')[0][0]; await wait(300); near(moving('u_d')[0][0], a, 0.01, 'the road stands'); } done('signals gone: the road stands, a dash');
        // Naver on the centre screen: a painted card through the real reader
        { const P = require('./paint.js'), pic = (k) => shown().filter((l) => l.has.indexOf('u_uv') >= 0 && l.w === k).length, wall = () => moving('u_f').filter((v) => v.length === 1).map((v) => v[0]);
            assert.strictEqual(pic(240), 0); assert.strictEqual(wall().length, 0); assert.strictEqual(pic(48), 0); car({ kmh: 36, gear: 'D', sig: sig() }); P.map(); P.sign(50); fs.writeFileSync(SCREEN, P.card({ icon: 'R', dist: '400m', next: 'L', nextDist: '341m' }));
            await until('the guidance', () => pic(240) === 1 && pic(216) === 1 && pic(48) === 1, 6000); near(wall()[0], 0.8, 0.12, 'gauge'); const g = wall()[0]; await wait(600); assert(wall()[0] < g, 'the gauge goes on by the speed'); done('Naver card on the centre screen: turn and lanes on the HUD, the gauge moves');
            fs.writeFileSync(SCREEN, P.card({ icon: 'R', dist: '350m', next: 'L', nextDist: '341m' })); await wait(700); near(wall()[0], 0.7, 0.12, 'gauge again'); assert.strictEqual(fs.readdirSync(TMP).filter((n) => /\.raw$/.test(n) && n !== 'screen.raw').length <= 1, true);
            car({ kmh: 36, gear: 'D', sig: sig({ statusFESVehicleDynamicSwitchHMI: { actualValueModeDrivingExperience: 'SPORT_EXPERT' } }) }); await until('no lanes in sport', () => pic(216) === 0 && pic(240) === 1, 3000);
            fs.writeFileSync(SCREEN, P.map()); await until('the guidance to go', () => pic(240) === 0 && pic(48) === 0 && wall().length === 0, 5000); done('another mode: no lanes; card gone: nothing stays'); }
        car({ kmh: 0, gear: 'P' }); app.ask('wa'); await until('made-up after real', () => app.status.live === 'wa', 4000); await wait(200); assert.strictEqual(R.anims.size, 15); car({ kmh: 40 }); await until('made-up hidden again', () => shown().length === 1, 2000); car({ kmh: 0 }); app.ask('grid'); await until('grid', () => app.status.live === 'grid', 4000); done('back to a made-up page: hidden while driving as before');
        app.ask('nonsense'); await wait(200); assert.strictEqual(app.status.page, 'grid'); app.ask('ca'); await until('ca', () => app.status.live === 'ca');
        R.conns[R.conns.length - 1].destroy(); await until('a new connection', () => R.conns.length > 1 && shown().length > 10 && R.anims.size === 11, 8000); await wait(300); assert(Array.from(R.assets.values()).filter((a) => a.format !== 'r8').every((a) => a.got)); done('cluster-render restarted: everything is made again');
        app.ask('off'); await until('off', () => app.status.page === 'off'); await wait(300); assert.strictEqual(shown().length, 0); assert.strictEqual(R.anims.size, 0); done('off: nothing shown, nothing moving');
        p.kill(); await wait(600); await until('the app to notice', () => !app.connected()); assert(/꺼져 있음/.test(app.stateText())); done('service gone: the app says so');
        p = service({ KER_HUD_OFF_MS: '1500' }); kids.push(p); await until('the app again', () => app.connected() && app.status.renderer === 'ready', 10000); assert.strictEqual(app.status.page, 'off'); app.ask('sa'); await until('sa', () => shown().length > 10); await until('off by itself', () => app.status.page === 'off' && shown().length === 0, 4000); done('off after a restart, and off by itself when the time is over');
        app.close(); assert.deepStrictEqual(R.bad, []); assert(!/uncaught|refused|handler/.test(logText()), logText().split('\n').filter((l) => /uncaught|refused|handler/.test(l)).join('\n')); done('no message outside the protocol\'s limits, no error in the log');
        console.log('layers ' + R.layers.size + ', assets ' + R.assets.size + ', node ' + process.version);
    } catch (e) { console.log('FAIL ' + (e && e.stack || e)); R.bad.slice(0, 8).forEach((x) => console.log('  ' + x)); try { console.log(logText().split('\n').slice(-25).join('\n')); } catch (x) {} process.exitCode = 1; }
    kids.forEach((k) => { try { k.kill(); } catch (e) {} }); server.close(); setTimeout(() => process.exit(), 300);
})();
