// SPDX-License-Identifier: MPL-2.0
// Makes native/ker-hud/naver-glyphs.json from real centre screens and what they say (truth.json: turn | next | lanes and distance | sign).
//   node tools/naver/learn.js DIR            all screens -> naver-glyphs.json, then checks every screen
//   node tools/naver/learn.js DIR --half     learns from every other screen, checks the rest (writes nothing)
//   node tools/naver/learn.js DIR --check    checks with the glyphs as they are
// DIR holds ker-drive-log's scr-*-<seconds>.raw.gz. They show where the owner drives: never put them in the repository.
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), N = require('../../native/ker-hud/naver.js');
const DIR = process.argv[2], MODE = process.argv[3] || '', OUT = path.join(__dirname, '../../native/ker-hud/naver-glyphs.json');
const truth = JSON.parse(fs.readFileSync(path.join(__dirname, 'truth.json'), 'utf8')), file = {};
fs.readdirSync(DIR).forEach((f) => { const m = /-(\d+)\.raw\.gz$/.exec(f); if (m) file[+m[1]] = path.join(DIR, f); });
const keys = Object.keys(truth).filter((k) => file[+k]), pix = (k) => zlib.gunzipSync(fs.readFileSync(file[+k]));
const say = (m) => (m < 1000 ? m + 'm' : m / 1000 + 'km');
function parse(t) {
    const p = t.split('|'), two = (s) => { const q = s.split(' '); return s === '-' ? null : { icon: q[0], dist: +q[1] }; }, l = p[2] === '-' ? null : p[2].split(' '), s = p[3].split(' '), o = { turn: two(p[0]), next: two(p[1]), lanes: null, lanesDist: null, limit: p[3] === '-' ? null : +s[0], camera: null, zone: null };
    if (l) { const d = l.pop(); o.lanesDist = d === '-' ? null : +d; o.lanes = l.map((x) => { const q = x.split('+'); return { go: /\*/.test(x), main: q[0].replace('*', ''), also: q[1] || null }; }); }
    if (s[1] === 'avg') o.zone = { avg: +s[2], left: s[3] ? +s[3] : undefined, sec: s[4] ? +s[4] : undefined }; else if (s[1]) o.camera = { kind: s[1], dist: +s[2] };
    return o;
}
function learn(list) {
    const G = { thin: [], bold: [], icon: [], lane: [], rest: [], label: [] }, add = (set, c, g) => { if (!G[set].some((t) => t.c === c && t.r === g.r && diff(t.s, g.s) < 0.006)) G[set].push({ c: c, r: g.r, s: g.s }); };
    const diff = (a, b) => { let d = 0; for (let i = 0; i < a.length; i++) { const e = (a.charCodeAt(i) - b.charCodeAt(i)) / 9; d += e * e; } return d / a.length; };
    list.forEach((k) => {
        const w = parse(truth[k]), log = []; N.read(pix(k), { log: log }); const t = log.texts || {};
        const chars = (key, str) => { const s = t[key]; if (!s || !str) return; const c = str.replace(/[.:]/g, ''); if (s.to - s.from !== c.length) { console.log(k, key, 'has', s.to - s.from, 'characters, not', str); return; } for (let i = 0; i < c.length; i++) add(log[s.from + i].set, c[i], log[s.from + i].g); };
        const one = (key, name) => { const s = t[key]; if (s && name) add(log[s.from].set, name, log[s.from].g); };
        if (w.turn) { chars('dist', say(w.turn.dist)); one('icon', w.turn.icon); } if (w.next) { chars('next', say(w.next.dist)); one('nicon', w.next.icon); }
        if (w.lanes && w.lanesDist !== null) {
            chars('lanesDist', say(w.lanesDist)); if (t.lanes !== w.lanes.length) console.log(k, 'lanes', t.lanes, 'not', w.lanes.length);
            else w.lanes.forEach((l, i) => { const s = t['lane' + i], n = s.to - s.from; if (n !== (l.also ? 2 : 1)) { console.log(k, 'lane', i, 'parts', n); return; } add(log[s.from].set, l.main, log[s.from].g); if (l.also) add(log[s.from + 1].set, l.also, log[s.from + 1].g); });
        }
        if (w.limit !== null) chars('limit', String(w.limit));
        if (w.camera) { chars('cam', say(w.camera.dist)); one('kind', w.camera.kind); }
        if (w.zone) { chars('avg', String(w.zone.avg)); if (w.zone.left) chars('left', say(w.zone.left)); if (w.zone.sec) { const p = (n) => (n < 10 ? '0' : '') + n; chars('time', p(Math.floor(w.zone.sec / 60)) + p(w.zone.sec % 60)); } }
    });
    return G;
}
function check(list) {
    const c = {}; let ms = 0;
    const put = (f, k, want, got) => { const q = c[f] || (c[f] = { right: 0, blank: 0, wrong: 0 }), a = JSON.stringify(want), b = JSON.stringify(got); if (a === b) q.right++; else { const blank = got === null || got === undefined || got === '?' || b.indexOf('"?"') >= 0; q[blank ? 'blank' : 'wrong']++; console.log((blank ? 'blank ' : 'WRONG ') + k, f, 'says', a, 'read', b); } };
    list.forEach((k) => {
        const w = parse(truth[k]), b = pix(k), t0 = process.hrtime(), r = N.read(b) || {}, d = process.hrtime(t0); ms += d[0] * 1e3 + d[1] / 1e6;
        const at = (o, x) => (o ? o[x] : null);
        put('turn distance', k, at(w.turn, 'dist'), at(r.turn, 'dist')); put('turn arrow', k, at(w.turn, 'icon'), at(r.turn, 'icon')); put('next distance', k, at(w.next, 'dist'), at(r.next, 'dist')); put('next arrow', k, at(w.next, 'icon'), at(r.next, 'icon'));
        put('lanes', k, w.lanes, r.lanes ? r.lanes.map((l) => ({ go: l.go, main: l.main, also: l.also })) : null); put('lanes distance', k, w.lanesDist, r.lanesDist === undefined ? null : r.lanesDist);
        put('limit', k, w.limit, r.limit === undefined ? null : r.limit); put('camera', k, w.camera, r.camera || null); put('zone average', k, at(w.zone, 'avg'), at(r.zone, 'avg'));
        if (!w.zone || w.zone.left !== undefined) put('zone left', k, at(w.zone, 'left'), at(r.zone, 'left')); if (!w.zone || w.zone.sec !== undefined) put('zone time', k, at(w.zone, 'sec'), at(r.zone, 'sec'));
    });
    console.log(list.length + ' screens, ' + (ms / list.length).toFixed(1) + ' ms each'); console.log(c);
}
const use = (G) => { const m = require('../../native/ker-hud/naver-glyphs.json'); Object.keys(m).forEach((k) => delete m[k]); Object.assign(m, G); };
if (MODE === '--check') check(keys);
else if (MODE === '--half') { use(learn(keys.filter((k, i) => i % 2 === 0))); check(keys.filter((k, i) => i % 2)); }
else {
    const G = learn(keys); use(G);
    fs.writeFileSync(OUT, '{\n' + Object.keys(G).map((s) => ' "' + s + '": [\n' + G[s].map((t) => '  ' + JSON.stringify(t)).join(',\n') + '\n ]').join(',\n') + '\n}\n'); check(keys);
}
