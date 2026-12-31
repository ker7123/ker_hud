// ker-hud: the frame test's picture. The same file runs in the car (hud.js, Node 8) and in the PC preview (WebGL).
// Pictures go to the display once (ETC2 / a small RGBA sheet); after that only numbers: each moving thing is one uniform.
//   'a': the display's renderer plays the motion by itself (animations, nothing sent per frame)
//   'b': the service sends the numbers itself every 25 ms
// Co-ordinates are the mock-up's (0,0 = top left of what the windscreen shows, 562 x 280); OX, OY put them on the 800 x 480 HUD.
'use strict';
(function (root) {
const OX = 119, OY = 100, VW = 562, VH = 280, D = 12.3, CX = 398, HY = 32, KX = 136 / 3.3, KY = 244;   // the camera: docs/STATUS.md 2
const LOOP = 24000, SPEED = 24.75, STEP = 125, TICK = 25;                                             // 24.75 m/s x 24 s = 66 dashes: the loop has no seam

/* ------------------------------------------------------------------ made-up drive, 24 s and again (t in s) */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;
function pass(t, t0, t1, z0, z1) {   // a car in the next lane from z0 to z1 (m) between t0 and t1; it fades in and out
    if (t < t0 || t > t1) return [t < t0 ? z0 : z1, 0];
    const k = (t - t0) / (t1 - t0); return [mix(z0, z1, k * k * (3 - 2 * k)), clamp(Math.min(t - t0, t1 - t) / 0.6, 0, 1)];
}
function drive(t) {
    const w = 2 * Math.PI / 24, z = 21 + 8 * Math.sin(w * t) + 1.5 * Math.sin(3 * w * t), v = 8 * w * Math.cos(w * t) + 4.5 * w * Math.cos(3 * w * t);
    const r = t < 14.5 ? pass(t, 4, 14, 62, 2) : pass(t, 15, 23.5, 2, 62);
    return {
        lead: [z, 1, 0.12 * Math.sin(2 * w * t)], gap: z, rel: v * 3.6,
        left: pass(t, 1, 11.5, 2, 62).concat(0), truck: pass(t, 11, 23, 74, 4.2).concat(0), right: r.concat(0),
        rpm: 0.30 + 0.12 * Math.sin(w * t) + 0.05 * Math.sin(5 * w * t), turn: Math.max(10, Math.round((500 - 20 * t) / 10) * 10)
    };
}

/* ------------------------------------------------------------------ shaders (GLSL ES 1.00; all give premultiplied colour) */
const HEAD = 'precision highp float;varying vec2 v_uv;uniform vec4 u_r;\n#define P (u_r.xy+v_uv*u_r.zw)\n';
const F = (v) => { const s = String(+v.toFixed(5)); return /[.e]/.test(s) ? s : s + '.0'; };
const CAM = '#define S(z) (' + F(D) + '/(' + F(D) + '+(z)))\n#define GX(x,s) (' + F(CX) + '+(x)*' + F(KX) + '*(s))\n#define GY(s) (' + F(HY) + '+' + F(KY) + '*(s))\n';
const ROAD = HEAD + CAM + 'uniform float u_d;\n' +
    // strength along the road as the mock-up's: full to 0.8 z, 0.188 at 1.5 z, 0.094 at the far end (heights k = 1 at the bottom, 0 at the horizon)
    'float fade(float k,float z){float a=S(z*.8),b=S(z*1.5),e=S(160.);return k>a?1.:k>b?mix(.188,1.,(k-b)/(a-b)):mix(.094,.188,clamp((k-e)/(b-e),0.,1.));}\n' +
    'float line(float x,float at,float w){return clamp((.12-abs(x-at))/w+.5,0.,1.)*min(1.,.24/w);}\n' +
    'float sum(float t){return floor(t/9.)*4.2+min(mod(t,9.),4.2);}\n' +
    'void main(){vec2 p=P;float k=(p.y-' + F(HY) + ')/' + F(KY) + ';if(k<S(160.)||k>1.){gl_FragColor=vec4(0.);return;}\n' +
    'float x=(p.x-' + F(CX) + ')/(' + F(KX) + '*k),w=1./(' + F(KX) + '*k),z=' + F(D) + '*(1./k-1.),wz=' + F(D / KY) + '/(k*k);\n' +
    'float g=clamp((x+4.95)/w+.5,0.,1.)*(1.-clamp((x-1.65)/3.3,0.,1.))*fade(k,45.);\n' +
    'float t=mod(u_d,9.)+z+16.8,dash=clamp((sum(t+wz*.5)-sum(t-wz*.5))/wz,0.,1.);\n' +
    'float l=line(x,-4.95,w)*fade(k,30.)+dash*(line(x,-1.65,w)*fade(k,40.)+line(x,1.65,w)*fade(k,50.));\n' +
    'vec3 c=vec3(.102,.141,.220)*g;float a=g;c=c*(1.-l)+vec3(.933,.957,.988)*l;a=a*(1.-l)+l;\n' +
    // BMW's own speed stands at the bottom left: the road gives way
    'float o=1.-clamp((p.y-196.)/34.,0.,1.)*(1.-clamp((p.x-226.)/40.,0.,1.));gl_FragColor=vec4(c,a)*o;}';
const CAR = HEAD + CAM + 'uniform sampler2D u_s;uniform vec3 u_c;uniform vec4 u_a,u_g,u_k;uniform vec3 u_q;\n' +
    'vec4 cell(vec2 q,float i,float s){float si=' + F(D) + '/((' + F(D) + '+u_a.z)*exp(u_a.w*i));vec2 t=q*(si/s*u_q.x)+u_k.zw;\n' +
    'if(t.x<1.||t.y<1.||t.x>u_k.x-1.||t.y>u_k.y-1.)return vec4(0.);float r=floor(i/u_g.z+.001);\n' +
    'vec4 c=texture2D(u_s,(u_g.xy+vec2(i-r*u_g.z,r)*u_k.xy+t)/u_q.yz);return vec4(c.rgb*c.a,c.a);}\n' +
    'void main(){if(u_c.y<=0.){gl_FragColor=vec4(0.);return;}float s=S(u_c.x);vec2 q=P-vec2(GX(u_a.x+u_c.z,s),GY(s));q.x*=u_a.y;\n' +
    'float f=clamp(log((' + F(D) + '+u_c.x)/(' + F(D) + '+u_a.z))/u_a.w,0.,u_g.w-1.),i=floor(f),b=smoothstep(.3,.7,f-i);\n' +
    'vec4 c=cell(q,i,s);if(b>0.)c=mix(c,cell(q,min(i+1.,u_g.w-1.),s),b);gl_FragColor=c*u_c.y;}';
const BRACKET = HEAD + CAM + 'uniform vec3 u_c,u_col;\n' +
    'float box(vec2 p,vec2 a,vec2 b){vec2 e=clamp(min(p-a,b-p)+.5,0.,1.);return e.x*e.y;}\n' +
    'void main(){float s=S(u_c.x),e=S(u_c.x+1.6);vec2 a=vec2(GX(u_c.z-.97,s),' + F(HY) + '+(' + F(KY) + '-1.65*' + F(KX) + ')*e),b=vec2(GX(u_c.z+.97,e),GY(s)),d=b-a;\n' +
    'a-=vec2(d.x*.22,d.x*.12);b=a+vec2(d.x*1.44,d.y+d.x*.24);float n=(b.x-a.x)*.24;vec2 p=P,m=(a+b)*.5;vec2 q=m-abs(p-m);\n' +   // the four corners fold onto one
    'float c=max(box(q,a,a+vec2(n,1.8)),box(q,a,a+vec2(1.8,n)))*u_c.y;gl_FragColor=vec4(u_col*c,c);}';
const GX0 = 194.036 + 203.964 * 62 / 244 - 27, GSL = 203.964 / 244;   // the gauge's foot (y 214) and its lean, along the road's left edge
const GAUGE = HEAD + 'uniform float u_f;\n' +
    'vec4 over(vec4 d,vec3 c,float a){return vec4(d.rgb*(1.-a)+c*a,d.a*(1.-a)+a);}\n' +
    'void main(){vec2 p=P;float t=(214.-p.y)/106.,o=p.x-(' + F(GX0) + '+(214.-p.y)*' + F(GSL) + ');\n' +
    '#define IN(a,b) (clamp((o-(a))*.767+.5,0.,1.)*clamp(((b)-o)*.767+.5,0.,1.))\n' +
    'float v=clamp((214.-p.y)+.5,0.,1.)*clamp(p.y-108.+.5,0.,1.),g=IN(0.,12.)*v;vec4 c=vec4(0.);\n' +
    'c=over(c,mix(vec3(.063,.157,.227),vec3(.114,.290,.369),t),g);\n' +
    'float h=abs(mod(p.y,3.4)-1.7);c=over(c,vec3(.310,.549,.627),g*.333*step(u_f,t)*clamp(1.-h,0.,1.));\n' +
    'c=over(c,vec3(1.,.165,.165),IN(7.,11.)*v*clamp((t-.92857)*106.+.5,0.,1.));\n' +
    'float k=t/max(u_f,.01);c=over(c,k<.6?mix(vec3(.043,.247,.561),vec3(.122,.525,1.),k/.6):mix(vec3(.122,.525,1.),vec3(.749,.941,1.),(k-.6)/.4),g*clamp((u_f-t)*106.+.5,0.,1.));\n' +
    'vec3 e=t<u_f?vec3(1.):t<u_f+.04?mix(vec3(1.),vec3(.663,.737,.796),(t-u_f)/.04):mix(vec3(.663,.737,.796),vec3(.863,.902,.933),(t-u_f-.04)/max(.01,.96-u_f));c=over(c,e,IN(-2.5,.5)*v);\n' +
    'vec2 n=vec2(' + F(GX0) + '+u_f*106.*' + F(GSL) + ',214.-u_f*106.);float r=length((p-n-vec2(6.,0.))/vec2(25.5,11.22));\n' +
    'c=over(c,vec3(.247,.839,1.),r<.25?mix(.533,.333,r/.25):r<.55?mix(.333,.118,(r-.25)/.3):r<1.?mix(.118,0.,(r-.55)/.45):0.);\n' +
    'float x=p.x-n.x;c=over(c,vec3(1.),clamp(x+5.5,0.,1.)*clamp(1.-(x-9.6)/10.4,0.,1.)*step(x,15.)*clamp(2.-abs(p.y-n.y),0.,1.));\n' +
    'c=over(c,vec3(.863,.902,.933),IN(-2.,12.)*.64*clamp(1.-abs(p.y-107.7),0.,1.));gl_FragColor=c;}';
const PIC = HEAD + 'uniform sampler2D u_s;uniform vec4 u_uv;void main(){vec4 c=texture2D(u_s,u_uv.xy+v_uv*u_uv.zw);gl_FragColor=vec4(c.rgb*c.a,c.a);}';
// The cadence bars (test only): 12 cells, one a 60th of a second. Upper: the renderer's own clock. Lower: the method shown.
const BARS = HEAD + 'uniform highp float u_time;uniform float u_n;void main(){vec2 p=v_uv*u_r.zw;float i=floor(p.x/8.),up=step(p.y,10.),n=floor(mod(up>.5?u_time*60.:u_n,12.));\n' +
    'float in_=step(1.,mod(p.x,8.))*step(mod(p.y,12.),10.);vec3 c=abs(i-n)<.5?(up>.5?vec3(1.):vec3(.24,.84,1.)):vec3(.16,.20,.26);gl_FragColor=vec4(c*in_,in_);}';

/* ------------------------------------------------------------------ the layers */
/** cr: cluster-render's client (or the preview's stand-in). A: cars.json, look.json. load(name): an asset's data. text: { Font, Text, bytes }. */
function build(cr, A, load, text, log) {
    const T = 'hud', cars = A.cars, look = A.look;
    let page = 'off', live = 'off', t0 = 0, timer = null, slow = null, moving = false, anims = [];
    const asset = (name, format, w, h, sampling) => { const r = cr.asset({ target: T, format: format, w: w, h: h, sampling: sampling }); cr.pixels(r, null, load(name)); return r; };
    const layer = (fs, x, y, w, h, z, extra) => {
        const r = cr.effect(Object.assign({ target: T, klass: 'content', z: z, x: OX + x, y: OY + y, w: w, h: h, fs: fs, blend: 'premultiplied', visible: false }, extra || {}));
        cr.uniform(r, 'u_r', [x, y, w, h]); return r;
    };
    const sheet = asset('cars', 'etc2rgba', cars.sheet.w, cars.sheet.h, 'bilinear'), bits = asset('look', 'rgba8', look.w, look.h, 'nearest');
    const V = [], M = [];   // V: every layer of the view; M: what moves: { ref, name, v(t) }
    const add = (r) => { V.push(r); return r; };

    const road = add(layer(ROAD, 194, 48, 368, 228, 0)); M.push({ ref: road, name: 'u_d', v: (t) => [t * SPEED], keys: [[0, 0], [LOOP, LOOP / 1000 * SPEED]] });
    const gauge = add(layer(GAUGE, 205, 96, 135, 126, 1)); M.push({ ref: gauge, name: 'u_f', v: (t) => [drive(t).rpm] });
    const picture = (name, z) => { const b = look.at[name], r = add(layer(PIC, b.to[0], b.to[1], b.w, b.h, z)); cr.uniform(r, 'u_uv', [b.x / look.w, b.y / look.h, b.w / look.w, b.h / look.h]); cr.bind(r, 'u_s', bits); return r; };
    ['nums', 'nav', 'lanes', 'gear'].forEach((n) => picture(n, 1));
    const car = (set, key, flip, x, y, w, h, z) => {
        const c = cars[set], r = add(layer(CAR, x, y, w, h, z));
        cr.uniform(r, 'u_a', [flip ? -c.X : c.X, flip ? -1 : 1, c.z0, Math.log(c.r)]); cr.uniform(r, 'u_g', [c.x, c.y, c.cols, c.n]);
        cr.uniform(r, 'u_k', [c.w, c.h, c.ax, c.ay]); cr.uniform(r, 'u_q', [c.q, cars.sheet.w, cars.sheet.h]); cr.bind(r, 'u_s', sheet);
        M.push({ ref: r, name: 'u_c', v: (t) => drive(t)[key] }); return r;
    };
    car('truck', 'truck', true, 220, 40, 160, 240, 2); car('side', 'left', true, 220, 50, 160, 230, 3);
    car('side', 'right', false, 416, 50, 146, 230, 3); car('lead', 'lead', false, 346, 50, 104, 130, 4);
    const br = add(layer(BRACKET, 336, 50, 124, 136, 5)); cr.uniform(br, 'u_col', [0.247, 0.839, 1]); M.push({ ref: br, name: 'u_c', v: (t) => drive(t).lead });
    const o = cars.own, own = add(layer(PIC, o.at[0], o.at[1], o.at[2], o.at[3], 6)); cr.uniform(own, 'u_uv', [o.x / cars.sheet.w, o.y / cars.sheet.h, o.w / cars.sheet.w, o.h / cars.sheet.h]); cr.bind(own, 'u_s', sheet);
    const bars = add(layer(BARS, 10, 150, 96, 22, 7, { time: true })); M.push({ ref: bars, name: 'u_n', v: (t) => [t * 60 % 12], keys: [[0, 0], [200, 12]], own: 200 });
    const tag = { a: picture('a', 7), b: picture('b', 7) };

    // the letters that change
    const texts = {}, said = {};
    if (text) {
        const refs = {};
        Object.keys(look.fonts).forEach((k) => {
            const f = look.fonts[k], font = text.Font.fromGlyphs(f.line, f.glyphs.map((g) => Object.assign({}, g, { pixels: text.bytes(g.px) })));
            refs[k] = { font: font, ref: font.asset(cr, T), f: f };
        });
        const say = (k, font, x, base, w, align, color) => { const q = refs[font]; texts[k] = new text.Text(cr, q.font, q.ref, { target: T, klass: 'content', z: 8, x: OX + x, y: OY + base - q.f.ascent, w: w, h: q.f.line, size: q.f.line, align: align, color: color, visible: false }); };
        say('gap', 'gap', 452, 74, 100, 'right', [0.957, 0.969, 0.984, 1]); say('rel', 'rel', 452, 94, 100, 'right', [0.247, 0.839, 1, 1]); say('turn', 'turn', 70, 36, 130, 'left', [0.957, 0.969, 0.984, 1]);
    } else log('no text layers: the distances are not drawn');
    const put = (k, s) => { if (texts[k] && said[k] !== s) { said[k] = s; texts[k].set(s); } };

    // the edge test and what stays while the car moves
    const grid = cr.effect({ target: T, klass: 'content', z: 0, x: 0, y: 0, w: 800, h: 480, fs: PIC, blend: 'premultiplied', visible: false });
    cr.uniform(grid, 'u_r', [0, 0, 800, 480]); cr.uniform(grid, 'u_uv', [0, 0, 1, 1]); let gridSheet = 0;
    const note = picture('moving', 7); V.pop();

    const now = () => ((Date.now() - t0) % LOOP) / 1000;
    const send = () => { const t = now(), s = cr.sock; if (s && s.cork) s.cork(); M.forEach((m) => cr.uniform(m.ref, m.name, m.v(t).map((v) => +v.toFixed(4)))); if (s && s.uncork) s.uncork(); };
    const words = () => { const d = drive(now()), r = Math.round(d.rel); put('gap', Math.round(d.gap) + ' m'); put('rel', (r > 0 ? '+' : '') + r + ' km/h'); put('turn', d.turn + ' m'); };
    function halt() {
        clearInterval(timer); clearInterval(slow); timer = slow = null;
        anims.forEach((a) => cr.stop(a[0], a[1])); anims = [];
    }
    function start() {
        t0 = Date.now(); send(); words(); slow = setInterval(words, 200);
        if (live === 'b') { timer = setInterval(send, TICK); return; }
        M.forEach((m) => {
            let keys = m.keys;
            if (!keys) { keys = []; for (let t = 0; t <= LOOP; t += STEP) keys.push([t].concat(m.v(Math.min(t, LOOP - 1) / 1000).map((v) => +v.toFixed(4)))); }
            const n = cr.animate(m.ref, { property: 'uniform', name: m.name, keys: keys.map((k) => k[0] + ':' + k.slice(1).join(',')).join(' '), loop: true, interp: 'linear' });
            if (n) anims.push([m.ref, n]); else log('animation refused: ' + m.name);
        });
    }
    function apply() {
        // made-up cars never show while the car moves: only a small note stays (enough to see whether BMW's ACC display goes)
        const want = page === 'off' ? 'off' : moving ? 'moving' : page;
        if (want === live) return;
        halt(); live = want; const view = live === 'a' || live === 'b';
        if (live === 'grid' && !gridSheet) { gridSheet = asset('grid', 'etc2rgba', 800, 480, 'nearest'); cr.bind(grid, 'u_s', gridSheet); }
        V.forEach((r) => cr.set(r, { visible: view })); Object.keys(texts).forEach((k) => cr.set(texts[k].ref, { visible: view }));
        cr.set(tag.a, { visible: live === 'a' }); cr.set(tag.b, { visible: live === 'b' });
        cr.set(grid, { visible: live === 'grid' }); cr.set(note, { visible: live === 'moving' });
        if (view) start();
        log('page ' + live);
    }
    return { show: (p) => { page = p; apply(); }, moving: (m) => { if (moving !== m) { moving = m; apply(); } }, live: () => live, seek: (ms) => { t0 = Date.now() - ms; }, close: halt };
}
const api = { build: build, drive: drive, PAGES: ['off', 'grid', 'a', 'b'], LOOP: LOOP };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.KerHud = api;
})(typeof window !== 'undefined' ? window : this);
