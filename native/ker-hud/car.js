// SPDX-License-Identifier: MPL-2.0
// ker-hud: what the car says now, for the page with real values. Decoding as in ker-cluster (checked on this car unless marked). Only listens.
'use strict';
const isNum = (x) => typeof x === 'number' && isFinite(x), OLD = 3000;
const POS = { P: 1, R: 2, N: 3, D: 4 }, PROG = { DUNKELSCHALTUNG: 0, S_MINUS_PROGRAMM: 1, M_MINUS_PROGRAMM: 2 };
const MODES = { SPORT_DYNAMIC: 1, SPORT_EXPERT: 2, SPORT_INDIVIDUAL: 3, COMFORT: 4, COMFORT_PLUS: 5, COMFORT_INDIVIDUAL: 6, ECO_PRO_EFFICIENT: 7, ECO_PRO_PLUS: 8, ECO_PRO_INDIVIDUAL: 9, ADAPTIVE: 10 };
const UNIT = { VERBRAUCH_IN_L_S_100KM: 1, VERBRAUCH_IN_MPG_UK: 2, VERBRAUCH_IN_MPG_US: 3, VERBRAUCH_IN_KM_S_L: 4 };
const name = (x, table) => (typeof x === 'number' ? Object.keys(table).filter((k) => table[k] === x)[0] : x);      // enums come as names, or as numbers
const STEADY = 250, SEEN = 2500, LANE = 3.3, AHEAD = 1;      // ms, ms, m, m: the camera counts from the rear axle, the picture from our rear bumper
/** A lane line's kind for the road's shader: 0 not seen, 1 dashed, 2 solid, 3 and 4 the same in yellow, 5 double yellow, 6 double white */
function lineKind(b, p) {
    if (!b || !/^ELEMENT_(MEASURED|PREDICTED)$/.test(b.statusMeasurement) || !p || !p.typeInfo) return 0; const t = String(p.typeInfo.type), y = p.color === 'YELLOW';
    return /^DOUBLE/.test(t) ? (y ? 5 : 6) : /^DASHED/.test(t) ? (y ? 3 : 1) : /^(SOLID|CURB)/.test(t) ? (y ? 4 : 2) : 0;
}
/** c: comfort's screen (ECO PRO's too), s: sport, p: sport plus */
const screenOf = (m) => (m === 'SPORT_EXPERT' ? 'p' : /^SPORT_/.test(m) ? 's' : /^(COMFORT|ECO_PRO|ADAPTIVE)/.test(m) ? 'c' : null);

function build(log) {
    const at = {}, n = {}, x = { v: 0, rpm: 0, nm: 0, pos: null, gear: 0, prog: null, mode: 'c', avg: null, out: null, recup: 0, objects: 0, hz: 0, lines: [0, 0, 0, 0], next: [null, null, null, null], dds: null, kinds: null, kindsAt: 0, aheadAt: 0 }, inj = [];
    const samples = {}, got = (k, raw) => {      // the first different values of each signal go to the log: to check their shape later
        at[k] = Date.now(); n[k] = (n[k] || 0) + 1; const s = samples[k] || (samples[k] = []); if (s.length >= 8) return;
        let j; try { j = JSON.stringify(raw).slice(0, 700); } catch (e) { j = String(raw); } if (s.indexOf(j) < 0) { s.push(j); log('sample ' + k + ' ' + j); }
    };
    const light = require('./light.js').build();
    const fresh = (k) => Date.now() - (at[k] || 0) < OLD;
    /** Our indicators, lit or dark now: '', l, r or lr. The car says when a beat starts, once more a beat later (SYNCHRONISATION) and when it is over; a beat is 640 ms, lit first (190 uses measured on this car). */
    const BEAT = 640, turn = { on: '', t: 0 };
    function indicators(v) {
        const d = String(v.statusIndicateDirection), on = /LINKS_EIN$/.test(d) ? 'l' : /RECHTS_EIN$/.test(d) ? 'r' : /^BEIDE_BLINKER_EIN$/.test(d) ? 'lr' : '', s = String(v.statusIndicateDirectionStop);
        if (on && (on !== turn.on || /^(NEUEN|SYNCHRON)/.test(s))) turn.t = Date.now(); turn.on = on; got('indicators', v);
    }
    const lamps = () => (turn.on && (Date.now() - turn.t) % BEAT < BEAT / 2 ? turn.on : '');
    // The lane lines on the road: a line the camera loses stays as it was last seen (the user's wish, 2027-01-03; it loses one of ours for a quarter of a drive, up to 50 s). Another kind is believed once it has lasted STEADY.
    function line(i, k, t) {
        if (!k || k === x.lines[i]) { if (k) x.next[i] = null; return; } const q = x.next[i];
        if (!x.lines[i] || (q && q.k === k && t - q.t >= STEADY)) { x.lines[i] = k; x.next[i] = null; } else if (!q || q.k !== k) x.next[i] = { k: k, t: t };
    }
    /** Over a line into the next lane: the remembered ones move along, so none of them stays on the wrong side. Past a solid line beyond, nothing is known. */
    function crossed(left) {
        const l = x.lines, far = (k) => (k === 1 || k === 3 ? k : 0); x.lines = left ? [l[2] || l[0], l[0], far(l[2]), l[1]] : [l[1], l[3] || l[1], l[0], far(l[3])]; x.next = [null, null, null, null];
    }
    const WANT = [
        { id: 'de.bmw.infotainment.vehicle.CDS', tag: 'CDS', names: { statusEngineSpeed2: (v) => { const r = v && v.actualValueRPMEngineCrankshaft; if (!isNum(r) || r === 65535) return; x.rpm = r / 4; got('rpm', v); } } },
        { id: 'de.bmw.infotainment.drivingexcitement.FES', tag: 'FES', names: {
            statusFESVehicleDynamicSwitchHMI: (v) => { const m = v && (screenOf(name(v.actualValueModeDrivingExperience, MODES)) || screenOf(name(v.displayModeDrivingExperience, MODES))); if (!m) return; x.mode = m; got('mode', v); },
            statusActualValueTorque2: (v) => { const r = v && v.actualValueTorqueCrankshaft; if (!isNum(r) || r >= 4094) return; x.nm = Math.max(0, (r - 2047) / 2); got('torque', v); } } },      // 2047 = 0 Nm, half a Nm a step: from notes, not checked on this car
        { id: 'de.bmw.infotainment.vehicle.CDS2', tag: 'CDS2', names: { statusInjectionVolume: (v) => {      // a counter of injected fuel, microlitres, from 0 again at 65536, about once a second
            let c = v && typeof v === 'object' && !Buffer.isBuffer(v) ? v.injectionVolumeFuelEngine : v;
            if (c && c.type === 'Buffer') c = Buffer.from(c.data); if (Buffer.isBuffer(c)) c = c.length >= 2 ? c.readUInt16BE(0) : null; if (typeof c === 'string' && /^[0-9a-f]{4}/i.test(c)) c = parseInt(c.slice(0, 4), 16);
            if (!isNum(c) || c < 0 || c >= 65535) return; const t = Date.now(); if (inj.length && t - inj[inj.length - 1].t > OLD) inj.length = 0;
            inj.push({ t: t, c: c }); while (inj.length > 2 && inj[1].t <= t - 1200) inj.shift(); got('fuel', v); } } },
        { id: 'de.bmw.infotainment.KombiIF', tag: 'KombiIF', names: { statusBordcomputerAverage: (v) => {
            const r = v && v.consumptionAverage1BC1; if (!isNum(r) || r <= 0) return; if (r >= 999) { x.avg = null; return; } const q = v.statusUnitOfMeasurementConsumptionBC, u = typeof q === 'string' ? UNIT[q] : q, a = r / 10;
            const k = u === 1 ? 100 / a : u === 2 ? a * 0.354006 : u === 3 ? a * 0.425144 : u === 4 ? a : null; if (k === null) return; x.avg = k; got('average', v); } } },
        { id: 'de.bmw.infrastructure.EnvironmentalInformation', tag: 'Env', names: { ExteriorTemperature: (v) => { const r = v && v.temperatureExterior; if (!isNum(r) || r < 0 || r >= 255) return; x.out = r / 2 - 40; got('outside', v); } } },
        { id: 'de.bmw.infotainment.drivingexcitement.Efficiencytainment', tag: 'Eff', names: { statusPowerRelativRecuperation: (v) => {      // 0 on the accelerator, 10 off it, 15 none
            const k = v && typeof v === 'object' ? Object.keys(v).filter((q) => /recup/i.test(q) && isNum(v[q]))[0] : null, r = isNum(v) ? v : k ? v[k] : null; if (!isNum(r)) return; x.recup = r > 0 && r < 15 ? 1 : 0; got('recuperation', v); } } },
        { id: 'de.bmw.environmentalmodel.ObjectRecognitionFrontCamera', tag: 'Obj', names: {
            ObjectRecognition: (v) => { if (!v || !Array.isArray(v.objectRecognitionInfo)) return; x.kinds = v.objectRecognitionInfo.slice(0, v.numberOfObjects); x.kindsAt = Date.now(); },
            ObjectPosition: (v) => { const k = v && v.numberOfObjects; if (!isNum(k)) return; x.objects = k; got('camera', k ? { n: k, at: (v.objectPositionInfo || []).slice(0, Math.min(k, 4)) } : { n: 0 }); place(v); } } },
        { id: 'de.bmw.body.Light', tag: 'Turn', names: { Indicators: (v) => { if (v && v.statusIndicateDirection) indicators(v); } } },
        { id: 'de.bmw.dass.GapVehicleAhead', tag: 'Gap', names: { GapVehicleDrivingAhead: (v) => { if (v && /^ELEMENT_+GEMESSEN/.test(v.statusMeasurementVehicleDrivingAhead) && v.vehicleTypeVehicleDrivingAhead === 'ZWEISPURIGES_FAHRZEUG') x.aheadAt = Date.now(); } } },
        { id: 'de.bmw.environmentalmodel.LaneBoundaries', tag: 'Lane', names: {
            LaneChange: (v) => { const c = v && v.laneChangeInfo && v.laneChangeInfo.laneChange; if (/CHANGE_(LEFT|RIGHT)$/.test(c)) { crossed(/LEFT$/.test(c)); got('lanechange', c); } },
            LaneBoundaries: (v) => {      // our lane's left and right line, then the next ones out
            if (!v || !Array.isArray(v.laneBoundaryFront)) return; const t = Date.now(), p = v.laneBoundaryPropertiesFront || []; for (let i = 0; i < 4; i++) line(i, lineKind(v.laneBoundaryFront[i], p[i]), t); got('lanes', x.lines.slice()); } } },
        { id: 'de.bmw.environmentalmodel.TrafficLightRecognitionFrontCameraLegacy', tag: 'TLight', names: { RecognitionTrafficLightCamera: (v) => { if (!v || !isNum(v.trafficLightID)) return; light.add(v, Date.now()); got('light', v); } } },      // one lamp a message, about 14 a second
        // what BMW's own HUD shows of cruise control and steering assist. Names from the car's catalog; seen only switched off (2027-01-01): to be compared with BMW's display while driving
        { id: 'de.bmw.infotainment.displaydataserver.DisplayDataServer', tag: 'DDS', names: { functionalLibraryData: (v) => {
            if (!v || !v.activeCruiseControl || !v.trafficJamAssist) return; const a = v.activeCruiseControl, s = v.trafficJamAssist, q = { set: v.cruiseCtrlSpeedHUD, color: v.ldmSymColor, bars: a.accBarsHUD, car: a.symbolACC, wheel: s.steeringWheel, left: s.laneMarkingLeft, right: s.laneMarkingRight, hands: s.ldmHandsSymbol }; x.dds = q; got('assist', q); } } }
    ];
    /* ---- the cars ahead: one place in our lane, one on each side, lorries with their own picture. A place keeps its car between two messages by the speed it had. */
    const places = { lead: null, left: null, right: null };
    const sizeOf = (d) => (d && (d.length > 6.5 || d.heigth > 2.4 || d.height > 2.4) ? 1 : 0);      // the car's catalog spells it heigth
    function place(v) {
        const t = Date.now(), P = v.objectPositionInfo || [], R = x.kinds && t - x.kindsAt < 1000 && x.kinds.length === v.numberOfObjects ? x.kinds : null, best = { lead: null, left: null, right: null };
        for (let i = 0; i < Math.min(P.length, v.numberOfObjects); i++) {
            const p = P[i], r = R && R[i]; if (!p || !isNum(p.positionX) || !isNum(p.positionY)) continue; const z = p.positionX + AHEAD, y = p.positionY; if (z < 2 || z > 95) continue;
            if (!r) { if (Math.abs(y) < 1.3 && t - x.aheadAt < 1500 && (!best.lead || z < best.lead.z)) best.lead = { z: z, y: y, truck: sizeOf((v.objectDimensionInfo || [])[i]), id: null }; continue; }      // its kind has not come with it: taken when the car itself measures one ahead
            if (!/^(CAR|TRUCK)/.test(r.classificationType) || /ONCOMMING|CROSSING/.test(r.statusMovement)) continue; const tube = String(r.drivingTubeMapping);
            const where = tube === 'OBJECT_IN_EGO_LANE' ? 'lead' : tube === 'OBJECT_IN_NEXT_LANE_LEFT' ? 'left' : tube === 'OBJECT_IN_NEXT_LANE_RIGHT' ? 'right' : /NEXT_BUT_ONE/.test(tube) ? null : Math.abs(y) < 1.6 ? 'lead' : Math.abs(y) > 2 && Math.abs(y) < 4.8 ? (y > 0 ? 'left' : 'right') : null;
            if (!where || (where !== 'lead' && !/^OBJECT_IN/.test(tube) && !/SAME_AS_EGO/.test(r.statusMovement))) continue;      // beside us only what moves our way, or what the car itself puts in that lane: not the parked ones
            if (!best[where] || z < best[where].z) best[where] = { z: z, y: y, truck: /^TRUCK/.test(r.classificationType) || sizeOf((v.objectDimensionInfo || [])[i]) ? 1 : 0, id: r.objectID };
        }
        Object.keys(best).forEach((k) => {
            const b = best[k], o = places[k]; if (!b) return; const dt = o ? (t - o.at) / 1000 : 9, same = o && (o.id === b.id || o.id === null || b.id === null) && dt < 2.5 && Math.abs(b.z - o.z) < 4 + 15 * dt;
            if (same && b.id === null) { b.id = o.id; b.truck = o.truck; } b.at = t; b.v = same && dt > 0.01 ? o.v + ((b.z - o.z) / dt - o.v) * Math.min(1, dt / 0.6) : 0; b.v = Math.max(-40, Math.min(40, b.v)); places[k] = b;
        });
    }
    /** [distance, strength, metres beside its lane's middle, lorry, which one] of each place now; strength 0: nobody */
    function cars() {
        const t = Date.now(), o = {}; Object.keys(places).forEach((k) => {
            const p = places[k], age = p ? (t - p.at) / 1000 : 9, hold = Math.max(0.6, Math.min(SEEN / 1000, x.hz ? 3 / x.hz : 2.5)); if (!p || age > hold) { o[k] = null; return; }
            const mid = k === 'lead' ? 0 : k === 'left' ? LANE : -LANE, most = k === 'lead' ? 0.9 : 0.6; o[k] = { z: Math.max(2, p.z + p.v * Math.min(age, 1)), x: Math.max(-most, Math.min(most, mid - p.y)), truck: p.truck, id: p.id };
        }); return o;
    }
    const COLOR = { LDM_OFF: 0, LDM_ACTIVE: 1, LDM_UEBERTRETEN: 2, LDM_STANDBY: 3, LDM_CRITICAL: 4, LDM_BRAKE_ONLY: 5 }, CAR = { LDM_CAR_OFF: 0, LDM_CAR_NORMAL: 1, LDM_CAR_CRITICAL: 2, LDM_CAR_ANIMATION: 3, LDM_CAR_FLASH_OFF: 4 }, WHEEL = { LDM_STW_OFF: 0, LDM_STW_GREY: 1, LDM_STW_GREEN: 2, LDM_STW_YELLOW: 4, LDM_STW_RED: 8 };
    /** cruise control: null, or { state: on | over | wait, set, gap 0..4, lock }; assist: 0 off, 1 working, 2 no lane */
    function assist() {
        const d = x.dds; if (!d) return { acc: null, steer: 0 }; const c = name(d.color, COLOR), w = name(d.wheel, WHEEL), on = c && c !== 'LDM_OFF' && isNum(d.set) && d.set >= 10 && d.set <= 260;
        return { acc: on ? { state: c === 'LDM_STANDBY' ? 'wait' : c === 'LDM_UEBERTRETEN' ? 'over' : 'on', set: String(Math.round(d.set)), gap: d.bars >= 1 && d.bars <= 4 ? d.bars : 0, lock: name(d.car, CAR) !== 'LDM_CAR_OFF' && c !== 'LDM_STANDBY' } : null, steer: !w || w === 'LDM_STW_OFF' ? 0 : w === 'LDM_STW_GREY' ? 2 : 1 };
    }
    let seen = 0; setInterval(() => { const c = n.camera || 0; x.hz = c - seen; seen = c; }, 1000);
    function economy(rpm) {      // km/L now; cut: no fuel while it rolls
        const a = inj[0], b = inj[inj.length - 1]; if (!b || Date.now() - b.t > OLD || b.t - a.t < 900) return { kml: null, cut: 0 };
        let u = 0; for (let i = 1; i < inj.length; i++) u += (inj[i].c - inj[i - 1].c + 65536) % 65536; const lph = u / ((b.t - a.t) / 1000) * 0.0036;
        if (!(x.v >= 3)) return { kml: null, cut: 0 }; return rpm < 200 || lph < 0.3 ? { kml: null, cut: 1 } : { kml: Math.min(99.9, x.v / lph), cut: 0 };
    }
    function clock() {      // Korean time when the head unit has no time zone
        const d = new Date(), utc = d.getTimezoneOffset() === 0, t = utc ? new Date(d.getTime() + 9 * 3600000) : d, two = (q) => (q < 10 ? '0' : '') + q; if (t.getFullYear() < 2025) return '';
        return utc ? two(t.getUTCHours()) + ':' + two(t.getUTCMinutes()) : two(t.getHours()) + ':' + two(t.getMinutes());
    }
    return {
        want: WANT,
        speed: (v) => { x.v = v; got('speed', v); },
        gearbox: (v) => { const p = name(v.dummy4, POS), g = name(v.dummy2, PROG), m = /^_(\d)_/.exec(String(v.dummy1)); if (p in POS) x.pos = p; x.gear = m ? +m[1] : isNum(v.dummy1) && v.dummy1 >= 1 && v.dummy1 <= 9 ? v.dummy1 : 0; if (g in PROG) x.prog = g; got('gear', v); },
        /** What the page shows. A signal gone quiet: 0, or null = a dash. Mode, gear, average and temperature come only when they change: the last one stays. */
        now: () => {
            const rpm = fresh('rpm') ? x.rpm : 0, nm = fresh('torque') ? x.nm : 0, v = fresh('speed') ? x.v : 0, e = economy(rpm), D = x.prog === 'M_MINUS_PROGRAMM' ? 'M' : x.prog === 'S_MINUS_PROGRAMM' ? 'S' : 'D';
            return { mode: x.mode, v: v, rpm: rpm, tq: nm / 9.80665, ps: nm * rpm / 7023.5, kml: fresh('speed') ? e.kml : null, cut: e.cut, regen: x.recup && v >= 3 ? 1 : 0, avg: x.avg, out: x.out, gear: x.pos === 'D' ? D + (x.gear || '') : x.pos || '', clock: clock(), cars: cars(), lines: x.lines.slice(), turn: lamps(), assist: assist(), light: fresh('speed') ? light.now(v, Date.now()) : '' };
        },
        seen: () => { const o = {}; ['speed', 'rpm', 'gear', 'mode', 'torque', 'fuel', 'average', 'outside', 'recuperation', 'camera', 'lanes', 'assist', 'light'].forEach((k) => { o[k] = n[k] || 0; }); o.objects = fresh('camera') ? x.objects : 0; o.hz = x.hz; return o; }
    };
}
module.exports = { build: build };
