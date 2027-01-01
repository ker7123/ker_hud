// SPDX-License-Identifier: MPL-2.0
// ker-hud: what the car says now, for the page with real values. Decoding as in ker-cluster (checked on this car unless marked). Only listens.
'use strict';
const isNum = (x) => typeof x === 'number' && isFinite(x), OLD = 3000;
const POS = { P: 1, R: 2, N: 3, D: 4 }, PROG = { DUNKELSCHALTUNG: 0, S_MINUS_PROGRAMM: 1, M_MINUS_PROGRAMM: 2 };
const MODES = { SPORT_DYNAMIC: 1, SPORT_EXPERT: 2, SPORT_INDIVIDUAL: 3, COMFORT: 4, COMFORT_PLUS: 5, COMFORT_INDIVIDUAL: 6, ECO_PRO_EFFICIENT: 7, ECO_PRO_PLUS: 8, ECO_PRO_INDIVIDUAL: 9, ADAPTIVE: 10 };
const UNIT = { VERBRAUCH_IN_L_S_100KM: 1, VERBRAUCH_IN_MPG_UK: 2, VERBRAUCH_IN_MPG_US: 3, VERBRAUCH_IN_KM_S_L: 4 };
const name = (x, table) => (typeof x === 'number' ? Object.keys(table).filter((k) => table[k] === x)[0] : x);      // enums come as names, or as numbers
/** c: comfort's screen (ECO PRO's too), s: sport, p: sport plus */
const screenOf = (m) => (m === 'SPORT_EXPERT' ? 'p' : /^SPORT_/.test(m) ? 's' : /^(COMFORT|ECO_PRO|ADAPTIVE)/.test(m) ? 'c' : null);

function build(log) {
    const at = {}, n = {}, x = { v: 0, rpm: 0, nm: 0, pos: null, gear: 0, prog: null, mode: 'c', avg: null, out: null, recup: 0, objects: 0, hz: 0 }, inj = [];
    const samples = {}, got = (k, raw) => {      // the first different values of each signal go to the log: to check their shape later
        at[k] = Date.now(); n[k] = (n[k] || 0) + 1; const s = samples[k] || (samples[k] = []); if (s.length >= 8) return;
        let j; try { j = JSON.stringify(raw).slice(0, 700); } catch (e) { j = String(raw); } if (s.indexOf(j) < 0) { s.push(j); log('sample ' + k + ' ' + j); }
    };
    const fresh = (k) => Date.now() - (at[k] || 0) < OLD;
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
            const r = v && v.consumptionAverage1BC1; if (!isNum(r) || r <= 0 || r === 4095 || r >= 65535) return; const q = v.statusUnitOfMeasurementConsumptionBC, u = typeof q === 'string' ? UNIT[q] : q, a = r / 10;
            const k = u === 1 ? 100 / a : u === 2 ? a * 0.354006 : u === 3 ? a * 0.425144 : u === 4 ? a : null; if (k === null) return; x.avg = k; got('average', v); } } },
        { id: 'de.bmw.infrastructure.EnvironmentalInformation', tag: 'Env', names: { ExteriorTemperature: (v) => { const r = v && v.temperatureExterior; if (!isNum(r) || r < 0 || r >= 255) return; x.out = r / 2 - 40; got('outside', v); } } },
        { id: 'de.bmw.infotainment.drivingexcitement.Efficiencytainment', tag: 'Eff', names: { statusPowerRelativRecuperation: (v) => {      // 0 on the accelerator, 10 off it, 15 none
            const k = v && typeof v === 'object' ? Object.keys(v).filter((q) => /recup/i.test(q) && isNum(v[q]))[0] : null, r = isNum(v) ? v : k ? v[k] : null; if (!isNum(r)) return; x.recup = r > 0 && r < 15 ? 1 : 0; got('recuperation', v); } } },
        // not drawn yet: how many things the camera sees and how often it says so, for the next step
        { id: 'de.bmw.environmentalmodel.ObjectRecognitionFrontCamera', tag: 'Obj', names: { ObjectPosition: (v) => { const k = v && v.numberOfObjects; if (!isNum(k)) return; x.objects = k; got('camera', k ? { n: k, at: (v.objectPositionInfo || []).slice(0, Math.min(k, 4)) } : { n: 0 }); } } }
    ];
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
            return { mode: x.mode, v: v, rpm: rpm, tq: nm / 9.80665, ps: nm * rpm / 7023.5, kml: fresh('speed') ? e.kml : null, cut: e.cut, regen: x.recup && v >= 3 ? 1 : 0, avg: x.avg, out: x.out, gear: x.pos === 'D' ? D + (x.gear || '') : x.pos || '', clock: clock() };
        },
        seen: () => { const o = {}; ['speed', 'rpm', 'gear', 'mode', 'torque', 'fuel', 'average', 'outside', 'recuperation', 'camera'].forEach((k) => { o[k] = n[k] || 0; }); o.objects = fresh('camera') ? x.objects : 0; o.hz = x.hz; return o; }
    };
}
module.exports = { build: build };
