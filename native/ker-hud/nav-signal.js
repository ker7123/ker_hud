// SPDX-License-Identifier: MPL-2.0
// The next turn as BMW's own cluster and HUD are given it (GuidanceEventList.viewsChanged), Android Auto's (Naver's) too: it goes on
// when a call or a menu covers the map. Only listens: the views are BMW's own. Kind, distance and road name; Android Auto sends no
// lanes, no turn after the next, no cameras and no speed limit (those: naver.js, off the screen).
// Names from the car's catalog. That the list comes while Naver guides was seen on this car (2027-01-02); its content not yet.
'use strict';
const VIEWS = ['IC.RB.Main', 'HUD.RB.Main', 'CID.WidgetRB.Big'], GAP = 3000, OLD = 12000;      // ms: an empty list between two turns; no message while the car rolls
const DIR = { 1: 'STRAIGHT_ON', 2: 'LEFT', 3: 'SLIGHT_LEFT', 4: 'HARD_LEFT', 5: 'RIGHT', 6: 'SLIGHT_RIGHT', 7: 'HARD_RIGHT', 8: 'UTURN_RIGHT', 9: 'UTURN_LEFT' };
const TURN = { STRAIGHT_ON: 'up', LEFT: 'left', SLIGHT_LEFT: 'slightleft', HARD_LEFT: 'left', RIGHT: 'right', SLIGHT_RIGHT: 'slightright', HARD_RIGHT: 'right', UTURN_LEFT: 'uturn', UTURN_RIGHT: 'uturn' };
const BR = { 1: 'BRANCH_LEFT', 2: 'BRANCH_RIGHT', 3: 'HIGHWAY_IN_LEFT', 4: 'HIGHWAY_IN_RIGHT', 5: 'HIGHWAY_IN_STRAIGHT', 6: 'HIGHWAY_OUT_LEFT', 7: 'HIGHWAY_OUT_RIGHT', 8: 'HIGHWAY_OUT_STRAIGHT', 9: 'FORK_LEFT', 10: 'FORK_RIGHT', 11: 'TRIPLE_FORK_LEFT', 12: 'TRIPLE_FORK_RIGHT', 13: 'TRIPLE_FORK_STRAIGHT', 14: 'OVERPASS', 15: 'UNDERPASS' };
const BRANCH = { BRANCH_LEFT: 'exitleft', BRANCH_RIGHT: 'exit', HIGHWAY_IN_LEFT: 'slightleft', HIGHWAY_IN_RIGHT: 'slightright', HIGHWAY_IN_STRAIGHT: 'up', HIGHWAY_OUT_LEFT: 'exitleft', HIGHWAY_OUT_RIGHT: 'exit', HIGHWAY_OUT_STRAIGHT: 'up', FORK_LEFT: 'forkleft', FORK_RIGHT: 'forkright', TRIPLE_FORK_LEFT: 'forkleft', TRIPLE_FORK_RIGHT: 'forkright', TRIPLE_FORK_STRAIGHT: 'up', OVERPASS: 'above', UNDERPASS: 'under' };
const NOTURN = /^(passiveManeuver|trafficEvent|trafficFlowItem|routeSegmentItem|laneGuiding|speedCamera|speedSectionCamera|speedLimitAssist|schoolZone|dangerousCurve|alongMainRoad|pointOfInterest|placeholderElement|border)$/;
const isNum = (x) => typeof x === 'number' && isFinite(x), name = (x, t) => (typeof x === 'number' ? t[x] : x);
/** The car's maps come as Map; anything else as a plain object. */
function get(m, k) { if (!m || typeof m !== 'object') return undefined; return typeof m.get === 'function' ? m.get(k) : m[k]; }

function kindOf(key, e) {
    if (key === 'intersection') return TURN[name(e.direction, DIR)] || null; if (key === 'branch') return BRANCH[name(e.branchType, BR)] || null;
    if (key === 'roundabout') { const a = e.exitAngle; return isNum(a) && a > 0 && a < 360 && Math.abs(a - 270) < 45 ? 'roundleft' : 'round'; }
    return key === 'tunnel' ? 'tunnel' : key === 'destinationManeuver' ? 'goal' : key === 'laneChange' ? (name(e.changeSide, { 1: 'LEFT', 2: 'RIGHT' }) === 'LEFT' ? 'forkleft' : 'forkright') : null;
}
/** metres and how the car writes them: [90, '90', 'm']; null without a distance */
function distance(f) {
    if (!f) return null; const u = name(f.unit, { 1: 'KM', 4: 'METER' }), t = String(f.distance === undefined ? '' : f.distance).replace(',', '.').trim(); if (!/^\d+(\.\d+)?$/.test(t) || (u !== 'KM' && u !== 'METER')) return null;
    const m = Math.round(+t * (u === 'KM' ? 1000 : 1)); return [isNum(f.rawDistance) && f.rawDistance > 0 && Math.abs(f.rawDistance - m) <= Math.max(60, m * 0.2) ? Math.round(f.rawDistance) : m, t, u === 'KM' ? 'km' : 'm'];
}
function words(d) { const s = (d && Array.isArray(d.elements) ? d.elements : []).map((e) => (typeof e === 'string' ? e : e && typeof e.text === 'string' ? e.text : e && e.icon && typeof e.icon.text === 'string' ? e.icon.text : ' ')).join('').replace(/\s+/g, ' ').trim(); return s.slice(0, 24); }
/** One message -> undefined (not about the turn), null (no turn), or { kind, dist, text, unit, road } */
function decode(raw) {
    const c = raw && raw.content ? raw.content : raw, v = c && c.viewsContent; if (!v) return undefined;
    let list; VIEWS.some((k) => { const q = get(v, k); if (q && Array.isArray(q.eventsInView)) { list = q.eventsInView; return true; } return false; }); if (!list) return undefined;
    for (let i = 0; i < list.length; i++) {
        const u = list[i], key = u && typeof u === 'object' ? Object.keys(u).filter((k) => u[k] && typeof u[k] === 'object')[0] : null; if (!key || NOTURN.test(key)) continue;
        const e = u[key], d = distance(e.formattedDistance), road = words(e.description); if (!d && !road && !kindOf(key, e)) continue; return { kind: kindOf(key, e), dist: d ? d[0] : null, text: d ? d[1] : '', unit: d ? d[2] : '', road: road };
    }
    return null;
}

function build(log) {
    let turn = null, at = 0, heard = 0, emptyAt = 0, active = null, provider = null, n = 0; const kept = {}; let keptN = 0;
    /** The first messages of each shape go to the log, without places: to check the decoding against the real thing. */
    const sample = (raw, t) => { let j; try { j = JSON.stringify(raw, (k, v) => (/^(roadlinks|poi|poiId|sourceId|uid|chargingInfo|trafficSegmentsInfo)$/.test(k) ? undefined : Object.prototype.toString.call(v) === '[object Map]' ? Array.from(v.entries()).reduce((o, e) => { o[String(e[0])] = e[1]; return o; }, {}) : v)).slice(0, 1500); } catch (e) { j = String(e); } const key = t ? t.kind + t.unit : String(t); if (keptN < 24 && (kept[key] = (kept[key] || 0) + 1) <= 3) { keptN++; log('sample turn ' + JSON.stringify(t) + ' ' + j); } };
    const flag = (v, k) => { const x = v && typeof v === 'object' ? v[k] : v; return x === true || x === 1 || x === 'true'; };
    const over = () => { turn = null; emptyAt = 0; };
    return {
        want: [
            { id: 'de.bmw.infotainment.navigation.guiding.GuidanceEventList', tag: 'Turns', names: { viewsChanged: (v) => {
                const t = decode(v); n++; heard = Date.now(); if (t !== undefined || n < 4) sample(v, t); if (t === undefined) return; if (t) { turn = t; at = heard; emptyAt = 0; } else if (turn && !emptyAt) emptyAt = heard; } } },
            { id: 'de.bmw.infotainment.sdi.aap.androidautoprojectedmanager.AndroidAutoProjectedManager', tag: 'AA', names: { projectedGuidanceActive: (v) => { active = flag(v, 'projectedGuidanceActive'); if (!active && provider !== 'OTHER' && provider !== 'CAR_PLAY') over(); } } },
            { id: 'de.bmw.infotainment.navigation.guiding.Guidance', tag: 'Guide', names: { guidingProvider: (v) => { provider = name(v && typeof v === 'object' ? v.guidingProvider : v, { 0: 'NONE', 1: 'CAR_PLAY', 2: 'ANDROID_AUTO', 3: 'CAR_LIFE', 4: 'OTHER' }) || null; } } }
        ],
        /** v: km/h. The turn now, or null. */
        now: (v) => { const t = Date.now(); if (!turn) return null; if ((emptyAt && t - emptyAt > GAP) || (v > 5 && t - heard > OLD)) { over(); return null; } return Object.assign({ at: at }, turn); },
        seen: () => n
    };
}
module.exports = { build: build, decode: decode };
