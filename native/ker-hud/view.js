// ker-hud: the frame test's picture, the approved design with made-up values. The same file runs in the car (hud.js, Node 8) and
// in the PC preview (WebGL). Pictures go to the display once; after that only numbers: each moving thing is one uniform.
//   'a': the display's renderer plays the motion by itself (animations, nothing sent per frame)
//   'b': the service sends the numbers itself every 25 ms
// Co-ordinates are the mock-up's (0,0 = top left of what the windscreen shows, 562 x 280); OX, OY put them on the 800 x 480 HUD.
'use strict';
(function (root) {
const OX = 119, OY = 100, D = 12.3, D0 = D, C0 = 336, KX = 136 / 3.3, KY = 244;        // the camera: docs/STATUS.md 2; each mode's V (horizon) and F (size): look.json cams
const LOOP = 24000, SPEED = 24.75, STEP = 125, TICK = 25;                     // 24.75 m/s x 24 s = 66 dashes: the loop has no seam
const MODES = { c: 'COMFORT', s: 'SPORT', w: 'COMFORT, warnings' }, NEAR = 27.5, DIM = 0.28;        // a car ahead nearer than NEAR (m): set speed and steps go above it

/* ------------------------------------------------------------------ made-up drive, 24 s and again (t in s) */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, soft = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
function pass(t, t0, t1, z0, z1) {   // a car in the next lane from z0 to z1 (m) between t0 and t1; it fades in and out
    if (t < t0 || t > t1) return [t < t0 ? z0 : z1, 0];
    return [mix(z0, z1, soft((t - t0) / (t1 - t0))), clamp(Math.min(t - t0, t1 - t) / 0.6, 0, 1)];
}
/** Value at t of [[t, v], ...], eased from point to point. */
function along(P, t) { for (let i = 1; i < P.length; i++) if (t <= P[i][0]) return mix(P[i - 1][1], P[i][1], soft((t - P[i - 1][0]) / (P[i][0] - P[i - 1][0]))); return P[P.length - 1][1]; }
const ECO = [[0, 11], [3, 6.2], [6, 14], [9, 21.8], [12, 17], [15, 38], [17, 52], [18, 0], [21, 0], [22.5, 9], [24, 11]];
const RPM = [[0, 1.4], [3.2, 6.7], [3.5, 4.5], [6.4, 6.8], [6.7, 4.9], [10, 6.6], [10.3, 5.1], [13, 5.6], [17, 3.2], [20, 2.1], [24, 1.4]];
const PULL = [[0, 0.1], [0.5, 1], [3.1, 1], [3.25, 0.3], [3.6, 1], [6.3, 1], [6.45, 0.3], [6.8, 1], [9.9, 1], [10.05, 0.3], [10.4, 1], [12.5, 1], [14, 0.3], [20, 0.1], [24, 0.1]];
const GEAR = [[3.35, 'S2'], [6.55, 'S3'], [10.15, 'S4'], [16, 'S5'], [19, 'S4'], [21.5, 'S3'], [24, 'S2']];
const LIGHT = [[6, 'r'], [9, 'rl'], [15, 'g'], [18, 'gl'], [20, 'a'], [24, '']];        // '' = none recognized: the sign goes
const at = (L, t) => { for (let i = 0; i < L.length; i++) if (t < L[i][0]) return L[i][1]; return L[L.length - 1][1]; };
// the warnings' page: cruise control waits, works; steering assist loses the lane; we accelerate; the car ahead comes near; hands on the wheel, then urgent
const W_LEAD = [[0, 36], [9.5, 36], [11.5, 14], [14.5, 14], [16, 36], [24, 36]], W_ACC = [[1.5, 'wait'], [6.5, 'on'], [9, 'over'], [24, 'on']], W_STEER = [[1.5, 0], [3.5, 1], [6, 2], [24, 1]];
const span = (t, a, b) => clamp(Math.min(t - a, b - t) / 0.15, 0, 1);
function drive(t, scene) {
    const warn = scene === 'w';
    const w = 2 * Math.PI / 24, r = t < 14.5 ? pass(t, 4, 14, 62, 2) : pass(t, 15, 23.5, 2, 62), rpm = along(RPM, t), pull = along(PULL, t);
    const tq = pull * clamp(20 + 12 * rpm, 0, 51) * (rpm > 5.2 ? 1 - (rpm - 5.2) * 0.12 : 1);      // kg.m, the shape of a turbo engine
    return {
        lead: [warn ? along(W_LEAD, t) : 37 + 6 * Math.sin(w * t) + 1.5 * Math.sin(3 * w * t), 1, 0.12 * Math.sin(2 * w * t)],
        acc: warn ? at(W_ACC, t) : 'on', steer: warn ? at(W_STEER, t) : 1, lock: warn && t < 1.5 ? 0 : 1,
        hands1: warn ? span(t, 16.5, 19.6) : 0, hands2: warn ? span(t, 19.5, 23.2) * (0.72 + 0.28 * Math.cos((t - 19.5) * 2 * Math.PI * 1.5)) : 0, urgent: warn && t > 19.5 && t < 23.2 ? 1 : 0,      // urgent: it pulses
        left: pass(t, 1, 11.5, 2, 62).concat(0), truck: pass(t, 11, 23, 74, 4.2).concat(0), right: r.concat(0),
        nav: clamp(1 - t / 23.5, 0, 1), cam: clamp(1 - t / 23.5, 0, 1), over: t > 7 && t < 14 ? 1 : 0,
        eco: along(ECO, t), regen: clamp(Math.min(t - 18, 21 - t) / 0.3, 0, 1), rpm: rpm, gear: at(GEAR, t), light: at(LIGHT, t),
        tq: tq, ps: clamp(tq * 9.80665 * rpm * 1000 / 7023.5, 0, 400)
    };
}

/* ------------------------------------------------------------------ shaders (GLSL ES 1.00; all give premultiplied colour) */
const F = (v) => { const s = String(+v.toFixed(5)); return /[.e]/.test(s) ? s : s + '.0'; }, RGB = (h) => 'vec3(' + [1, 3, 5].map((i) => F(parseInt(h.slice(i, i + 2), 16) / 255)).join(',') + ')';
// u_r: the layer's box in mock-up co-ordinates; u_cam: the horizon's y, the camera's size; u_al: how strong the layer is. Never u_v: cluster-render keeps u_mvp, u_mv, u_m, u_v, u_p and u_normal for its matrices
const HEAD = 'precision highp float;varying vec2 v_uv;uniform vec4 u_r;uniform vec2 u_cam;uniform float u_al;\n#define P (u_r.xy+v_uv*u_r.zw)\n#define C0 ' + F(C0) + '\n#define LW (' + F(136 / KY) + '*(p.y-u_cam.x))\n' +
    'vec4 over(vec4 d,vec3 c,float a){return vec4(d.rgb*(1.-a)+c*a,d.a*(1.-a)+a);}\n' +
    'float box(float x,float a,float b,float w){return clamp((x-a)/w+.5,0.,1.)*clamp((b-x)/w+.5,0.,1.);}\n';      // w: one pixel in x's unit
const RAMP = 'vec3 ramp(vec3 a,vec3 b,vec3 c,float t){return t<.6?mix(a,b,t/.6):mix(b,c,(t-.6)/.4);}\n' +
    '#define WHITE(t) ramp(' + ['#8d929a', '#d4d8de', '#ffffff'].map(RGB).join(',') + ',t)\n#define YELLOW(t) ramp(' + ['#7a5600', '#ffc400', '#fff1b8'].map(RGB).join(',') + ',t)\n#define RED(t) ramp(' + ['#7a0010', '#ff2a2a', '#ffd0d0'].map(RGB).join(',') + ',t)\n' +
    // a needle's glow: d across it, e along it past its ends (negative inside), both in pixels; as the mock-up's blur of 6, drawn twice
    'float glow(float d,float e){float g=.266*exp(-d*d/18.7)/(1.+exp(.57*e));return 1.-(1.-g)*(1.-g);}\n';
const TRACK = RGB('#474c55'), NOTCH = RGB('#0c0e12'), LINE = RGB('#e4e4e4');

const ROAD = HEAD + 'uniform float u_d;uniform vec2 u_y;uniform vec4 u_g,u_n;\n' +      // u_g: the glow under our lane's lines, its colour and strength; u_n: our left and right line, the left and right one beyond: 0 not seen, 1 dashed, 2 solid, 3, 4 the same in yellow, 5 double yellow, 6 double white
    'float sum(float t){return floor(t/9.)*4.2+min(mod(t,9.),4.2);}\n' +
    'float line(float l,float at,float k,float w){float d=abs(l-at);return k>4.5?box(abs(d-.055),-1.,.022,w):box(d,-1.,.028,w);}\n' +
    'void main(){vec2 p=P;float h=p.y-u_cam.x;if(p.y<u_y.x||p.y>u_y.y){gl_FragColor=vec4(0.);return;}\n' +
    'float u=(p.y-u_y.x)/(u_y.y-u_y.x),f=u<.3?u/.3*.8:u<.9?.8+(u-.3)/3.:(1.-u)*10.,w=1./LW,l=(p.x-C0)*w;vec4 c=vec4(0.);\n' +
    'c=over(c,' + RGB('#1f232a') + ',box(l,-1.5,1.5,w)*f);\n' +
    // steering assist: a glow without an edge under our lane's two lines
    'float q=(abs(abs(l)-.5)/w)/(.15/w+.6)*2.3;c=over(c,u_g.rgb,q<2.3?u_g.w*max(0.,(exp(-q*q)-.005)*.92*min(1.,u/.3)*min(1.,(1.-u)*10.)):0.);\n' +
    'float k=' + F(D * KY) + '*u_cam.y,z=k/h-' + F(D) + ',wz=k/(h*h),t=mod(u_d,9.)+z+18.6,dash=clamp((sum(t+wz*.5)-sum(t-wz*.5))/wz,0.,1.)*step(z,132.);\n' +
    'float at=(floor(clamp(l+2.,0.,3.999)))-1.5,kn=at<-1.?u_n.z:at<0.?u_n.x:at<1.?u_n.y:u_n.w,yel=step(2.5,kn)*step(kn,5.5),gaps=step(abs(kn-2.),1.5)*step(.5,abs(kn-2.))*step(kn,3.5);\n' +
    'c=over(c,mix(' + RGB('#eef4fc') + ',' + RGB('#ffc61a') + ',yel),step(.5,kn)*line(l,at,kn,w)*mix(1.,dash,gaps)*min(1.,.056/w+.35)*f);gl_FragColor=c*u_al;}';
const CAR = HEAD + 'uniform sampler2D u_s;uniform vec3 u_c;uniform vec4 u_a,u_g,u_k;uniform vec3 u_q;\n' +
    'vec4 cell(vec2 q,float i,float s){float si=' + F(D) + '/((' + F(D) + '+u_a.z)*exp(u_a.w*i));vec2 t=q*(si/s*u_q.x)+u_k.zw;\n' +
    'if(t.x<1.||t.y<1.||t.x>u_k.x-1.||t.y>u_k.y-1.)return vec4(0.);float r=floor(i/u_g.z+.001);\n' +
    'vec4 c=texture2D(u_s,(u_g.xy+vec2(i-r*u_g.z,r)*u_k.xy+t)/u_q.yz);return vec4(c.rgb*c.a,c.a);}\n' +
    'void main(){if(u_c.y<=0.){gl_FragColor=vec4(0.);return;}float s=u_cam.y*' + F(D) + '/(' + F(D) + '+u_c.x);vec2 q=P-vec2(C0+(u_a.x+u_c.z)*' + F(KX) + '*s,u_cam.x+' + F(KY) + '*s);q.x*=u_a.y;\n' +
    'float f=clamp(log((' + F(D) + '+u_c.x)/(' + F(D) + '+u_a.z))/u_a.w,0.,u_g.w-1.),i=floor(f),b=smoothstep(.3,.7,f-i);\n' +
    'vec4 c=cell(q,i,s);if(b>0.)c=mix(c,cell(q,min(i+1.,u_g.w-1.),s),b);gl_FragColor=c*u_c.y*u_al;}';
// Round the car ahead: corners while cruise control follows it, and above it, when it is near, the set speed and the steps (a picture).
// u_c: its distance, -, its place across; u_n: the corners' colour, shown or not; u_w: the picture's place in the sheet; u_z: the sheet's size
const LOCK = HEAD + 'uniform sampler2D u_s;uniform vec3 u_c;uniform vec4 u_n,u_w;uniform vec2 u_z;\n' +
    'void main(){vec2 p=P;float s=u_cam.y*20.3/(12.3+u_c.x),m=2.5+2.*s,w=50.85*s+2.*m,h=45.1*s+2.*m,x=C0+u_c.z*' + F(KX) + '*s*' + F(12.3 / 20.3) + '-25.43*s-m,y=u_cam.x+96.34*s-m,n=w*.24;vec4 c=vec4(0.);\n' +
    'vec2 e=vec2(w,h)*.5-abs(p-vec2(x+w*.5,y+h*.5));float g=max(box(e.y,0.,1.8,1.)*box(e.x,0.,n,1.),box(e.x,0.,1.8,1.)*box(e.y,0.,n,1.));\n' +
    'float d=min(length(max(abs(e-vec2(n*.5,.9))-vec2(n*.5,.9),0.)),length(max(abs(e-vec2(.9,n*.5))-vec2(.9,n*.5),0.)));\n' +
    'c=over(c,vec3(0.),.82*exp(-d*d/11.));c=over(c,u_n.rgb,.42*exp(-d*d/3.5));c=over(c,u_n.rgb,g);c*=u_n.w;\n' +
    'if(u_c.x<' + F(NEAR) + '){vec2 t=p-vec2(C0-u_w.z*.5,floor(y+.5)-50.);if(t.x>0.&&t.y>0.&&t.x<u_w.z&&t.y<u_w.w){vec4 k=texture2D(u_s,(u_w.xy+t)/u_z);c=vec4(k.rgb*k.a,k.a)+c*(1.-k.a);}}gl_FragColor=c*u_al;}';
// The gauge beside the road's right line. u_e: y from, to, where recuperation begins (0: the rev gauge, filled upwards). u_f: the needle's y, how far recuperation's cell is filled, 0 (the renderer animates 1, 3 or 4 numbers, never 2)
const GAUGE = HEAD + RAMP + 'uniform vec3 u_e,u_f;\n' +
    'void main(){vec2 p=P;float w=1./LW,l=(p.x-C0)*w,b=box(l,1.7,1.985,w),e=box(l,2.015,2.085,w),v=box(p.y,u_e.x,u_e.y,1.),eco=step(1.,u_e.z),H=u_e.y-u_e.x;vec4 c=vec4(0.);\n' +
    'float gap=eco*box(p.y,u_e.z-1.,u_e.z+1.,1.);c=over(c,' + TRACK + ',b*v*(1.-gap));\n' +
    'float n=7.5*(u_e.y-u_f.x)/H,t=eco>.5?(p.y-u_e.x)/max(1.,u_f.x-u_e.x):(u_e.y-p.y)/max(1.,u_e.y-u_f.x),on=u_f.y>0.?0.:eco>.5?box(p.y,u_e.x,u_f.x,1.):box(p.y,u_f.x,u_e.y,1.);t=clamp(t,0.,1.);\n' +
    'c=over(c,eco>.5||n<4.?WHITE(t):n<6.5?YELLOW(t):RED(t),b*on);\n' +
    'float r=u_e.z+1.+(u_e.y-u_e.z-1.)*u_f.y;if(u_f.y>0.)c=over(c,mix(' + RGB('#0084a8') + ',' + RGB('#00c9ff') + ',clamp((p.y-u_e.z)/max(1.,r-u_e.z),0.,1.)),b*box(p.y,u_e.z+1.,r,1.));\n' +
    'float s=eco>.5?H/5.:H/7.5,y=eco>.5?p.y-u_e.x:u_e.y-p.y,i=floor(y/s+.5);if(i>.5&&i<(eco>.5?3.5:7.5))c=over(c,' + NOTCH + ',b*clamp(1.25-abs(y-i*s),0.,1.));\n' +
    'c=over(c,eco>.5&&p.y>u_e.z?' + RGB('#00c9ff') + ':' + LINE + ',e*v*(1.-gap));\n' +
    'if(u_f.y<=0.){float L=' + F(136 / KY) + '*(u_f.x-u_cam.x),x0=C0+1.7*L-3.,x1=C0+2.085*L+5.,d=p.y-u_f.x;\n' +
    'c=over(c,eco>.5||n<4.?vec3(1.):n<6.5?' + RGB('#ffc400') + ':' + RGB('#ff2020') + ',glow(d,max(x0-p.x,p.x-x1)));c=over(c,vec3(1.),box(p.x,x0,x1,1.)*box(d,-1.,1.,1.));}gl_FragColor=c*u_al;}';
// A bar across the road's plane. u_b: y, height, x from and to at that y. u_l: the white line's gap and height, a tick's width, half the needle's. u_f: value 0..1, 1 = red
const BAND = HEAD + RAMP + 'uniform vec4 u_b,u_l;uniform vec3 u_f;\n' +
    'void main(){vec2 p=P;float k=(u_b.x-u_cam.x)/(p.y-u_cam.x),W=u_b.w-u_b.z,f=(C0+(p.x-C0)*k-u_b.z)/W,w=k/W,b=box(f,0.,1.,w),v=box(p.y,u_b.x,u_b.x+u_b.y,1.);vec4 c=vec4(0.);\n' +
    'c=over(c,' + TRACK + ',b*v);float t=clamp((p.x-u_b.z)/max(1.,W*u_f.x),0.,1.);c=over(c,u_f.y>.5?RED(t):WHITE(t),v*box(f,0.,u_f.x,w));\n' +
    'float i=floor(f*4.+.5),m=length(vec2(1.,(p.x-C0)/(p.y-u_cam.x)));if(i>.5&&i<3.5)c=over(c,' + NOTCH + ',v*clamp((u_l.z*.5+.5)-abs(f-i*.25)/w/m,0.,1.));\n' +
    'float y=u_b.x+u_b.y+u_l.x;c=over(c,' + LINE + ',b*box(p.y,y,y+u_l.y,1.));\n' +
    'float d=abs(f-u_f.x)/w/m,e=max(u_b.x-2.5-p.y,p.y-u_b.x-u_b.y-2.5)*m;c=over(c,u_f.y>.5?' + RGB('#ff2020') + ':vec3(1.),glow(d,e));\n' +
    'c=over(c,vec3(1.),clamp(u_l.w+.5-d,0.,1.)*box(p.y,u_b.x-2.5,u_b.x+u_b.y+2.5,1.));gl_FragColor=c*u_al;}';
// The navigation's gauge, as on a wall beside the road: uprights upright, the rest towards the vanishing point
const WALL = HEAD + RAMP + 'uniform float u_f;\n' +
    'void main(){vec2 p=P;float q=(p.x-91.)/(C0-91.),y=(p.y-u_cam.x*q)/(1.-q),n=88.-76.*u_f,b=box(p.x,91.,100.,1.),v=box(y,12.,88.,1.);vec4 c=vec4(0.);\n' +
    'c=over(c,' + TRACK + ',b*v);c=over(c,WHITE(clamp((88.-y)/max(1.,88.-n),0.,1.)),b*box(y,n,88.,1.));float i=floor((88.-y)/19.+.5);if(i>.5&&i<3.5)c=over(c,' + NOTCH + ',b*clamp(1.25-abs(88.-y-i*19.),0.,1.));\n' +
    'c=over(c,' + LINE + ',box(p.x,101.5,104.,1.)*v);c=over(c,vec3(1.),glow(y-n,max(88.5-p.x,p.x-106.)));c=over(c,vec3(1.),box(p.x,88.5,106.,1.)*box(y,n-1.,n+1.,1.));gl_FragColor=c*u_al;}';
const PIC = HEAD + 'uniform sampler2D u_s;uniform vec4 u_uv;uniform vec3 u_t;void main(){vec4 c=texture2D(u_s,u_uv.xy+v_uv*u_uv.zw);gl_FragColor=vec4(c.rgb*u_t*c.a,c.a)*u_al;}';
// The cadence bars (test only): 12 cells, one a 60th of a second. Upper: the renderer's own clock. Lower: the method shown.
const BARS = HEAD + 'uniform highp float u_time;uniform float u_n;void main(){vec2 p=v_uv*u_r.zw;float i=floor(p.x/8.),up=step(p.y,10.),n=floor(mod(up>.5?u_time*60.:u_n,12.));\n' +
    'float in_=step(1.,mod(p.x,8.))*step(mod(p.y,12.),10.);vec3 c=abs(i-n)<.5?(up>.5?vec3(1.):vec3(.24,.84,1.)):vec3(.16,.20,.26);gl_FragColor=vec4(c*in_,in_)*u_al;}';

/* ------------------------------------------------------------------ the layers */
/** cr: cluster-render's client (or the preview's stand-in). A: { cars, look } (cars.json, look.json). load(name): an asset's data. text: { Font, Text, bytes }. says(): what the car says now (car.js), for the page 'live'. */
function build(cr, A, load, text, log, says) {
    const T = 'hud', cars = A.cars, look = A.look, AT = look.at;
    let page = 'off', live = 'off', mode = '', scene = '', t0 = 0, timer = null, slow = null, moving = false, anims = [];
    const asset = (name, format, w, h, sampling) => { const r = cr.asset({ target: T, format: format, w: w, h: h, sampling: sampling }); cr.pixels(r, null, load(name)); return r; };
    const layer = (fs, x, y, w, h, z, extra) => {
        const r = cr.effect(Object.assign({ target: T, klass: 'content', z: z, x: OX + x, y: OY + y, w: w, h: h, fs: fs, blend: 'premultiplied', visible: false }, extra || {}));
        cr.uniform(r, 'u_r', [x, y, w, h]); cr.uniform(r, 'u_cam', [38, 0.76]); cr.uniform(r, 'u_al', [1]); return r;
    };
    const sheet = asset('cars', 'etc2rgba', cars.sheet.w, cars.sheet.h, 'bilinear'), bits = asset('look', 'rgba8', look.w, look.h, 'nearest'), later = []; let demo = 0;
    /** The made-up pages' pictures, sent when the first of those pages is asked for: the real page never needs their memory. */
    const needDemo = () => { if (demo) return; demo = asset('demo', 'rgba8', look.demo.w, look.demo.h, 'nearest'); later.forEach((r) => cr.bind(r, 'u_s', demo)); };
    const L = [], M = [], S = {};   // L: every layer { ref, in: 'c' (COMFORT, warnings too) | 's' | 'w' (warnings only), on, back: steps back when it is urgent }; M: what moves { ref, in, name, v(t) }; S: signs that change their picture
    const add = (modes, r) => { const l = { ref: r, in: modes, on: true }; L.push(l); return l; };
    const move = (modes, l, name, v, more) => M.push(Object.assign({ ref: l.ref, in: modes, name: name, v: v }, more || {}));
    const cam = (m) => look.cams[m], unit = (b) => { const q = b.demo ? look.demo : look; return [b.x / q.w, b.y / q.h, b.w / q.w, b.h / q.h]; };
    /** A still picture, or a sign with several (key: '' = its own name): swap(key) changes it, '' hides it. */
    function picture(modes, names, z) {
        const keys = Object.keys(names), b = AT[names[keys[0]]], l = add(modes, layer(PIC, b.to[0], b.to[1], b.w, b.h, z)); let now = null;
        cr.uniform(l.ref, 'u_t', [1, 1, 1]); if (b.demo) later.push(l.ref); else cr.bind(l.ref, 'u_s', bits);
        l.swap = (k) => { if (k === now) return; now = k; l.on = !!names[k]; if (l.on) cr.uniform(l.ref, 'u_uv', unit(AT[names[k]])); if (scene) show(l); };
        l.swap(keys[0]); return l;
    }
    const has = (l) => (scene === 'l' ? !!l.live && l.in.indexOf(mode) >= 0 : !!scene && !l.only && (l.in.indexOf(scene) >= 0 || l.in.indexOf(mode) >= 0)), show = (l) => cr.set(l.ref, { visible: has(l) && l.on });
    const back = (l) => { l.back = true; return l; }, real = (l) => { l.live = true; return l; }, only = (l) => { l.live = l.only = true; return l; }, D = (t) => drive(t, scene);

    const road = real(add('cs', layer(ROAD, 180, 30, 312, 188, 0))); move('cs', road, 'u_d', (t) => [t * SPEED], { keys: [[0, 0], [LOOP, LOOP / 1000 * SPEED]] });
    back(picture('c', { k: 'c' }, 1)); back(picture('s', { k: 's' }, 1));
    const accs = (m) => { const l = picture(m, { on: 'acc_on_' + m, over: 'acc_over_' + m, wait: 'acc_wait_' + m }, 1); move(m, l, 'u_al', (t) => [D(t).lead[0] < NEAR ? 0 : 1]); return l; }; S.acc = { c: accs('c'), s: accs('s') };
    const side = (n) => { const l = picture('w', { k: 'lane_' + n }, 1); move('w', l, 'u_al', (t) => [D(t)['hands' + n]]); }; side(1); side(2);
    const car = (set, key, flip, x, y, w, h, z) => {
        const c = cars[set], l = add('cs', layer(CAR, x, y, w, h, z)), r = l.ref;
        cr.uniform(r, 'u_a', [flip ? -c.X : c.X, flip ? -1 : 1, c.z0, Math.log(c.r)]); cr.uniform(r, 'u_g', [c.x, c.y, c.cols, c.n]);
        cr.uniform(r, 'u_k', [c.w, c.h, c.ax, c.ay]); cr.uniform(r, 'u_q', [c.q, cars.sheet.w, cars.sheet.h]); cr.bind(r, 'u_s', sheet); l.live = true; if (key) move('cs', l, 'u_c', (t) => D(t)[key]); else l.only = true; return l;
    };
    const SPOT = { leftT: car('truck', 'truck', true, 200, 24, 140, 192, 2), rightT: car('truck', '', false, 332, 24, 140, 192, 2), left: car('side', 'left', true, 190, 24, 150, 192, 3), right: car('side', 'right', false, 332, 24, 150, 192, 3), lead: car('lead', 'lead', false, 296, 24, 80, 120, 4) };
    const lock = real(add('cs', layer(LOCK, 266, 24, 140, 130, 5))); cr.bind(lock.ref, 'u_s', bits); cr.uniform(lock.ref, 'u_z', [look.demo.w, look.demo.h]); later.push(lock.ref); move('cs', lock, 'u_c', (t) => D(t).lead);
    real(picture('c', { k: 'own_c' }, 6)); real(picture('s', { k: 'own_s' }, 6));
    S.turn = {}; ['c', 's'].forEach((m) => { S.turn[m] = only(picture(m, { l: 'turn_l_' + m, r: 'turn_r_' + m, lr: 'turn_lr_' + m }, 7)); S.turn[m].swap(''); });      // our indicators' lit lamps
    const hands = (n) => { const l = picture('w', { k: 'hands_' + n }, 7); move('w', l, 'u_al', (t) => [D(t)['hands' + n]]); }; hands(1); hands(2);

    const ecoY = (v) => 82 + 134 * Math.min(v, 59) / 75, rpmY = (n) => 205 - 141 * n / 7.5;
    const gauge = real(back(add('cs', layer(GAUGE, 350, 50, 212, 172, 2)))); move('c', gauge, 'u_f', (t) => { const d = D(t); return [ecoY(d.eco), d.regen, 0]; }); move('s', gauge, 'u_f', (t) => [rpmY(D(t).rpm), 0, 0]);
    const wall = real(back(add('cs', layer(WALL, 78, 2, 40, 94, 2)))); move('cs', wall, 'u_f', (t) => [D(t).nav]);
    const band = (modes, x, y, w, h, b, l, v) => { const r = back(add(modes, layer(BAND, x, y, w, h, 2))); cr.uniform(r.ref, 'u_b', b); cr.uniform(r.ref, 'u_l', l); move(modes, r, 'u_f', v); return r; };
    const camBand = real(band('cs', 36, 110, 202, 32, [122, 7.5, 82, 222], [1, 2, 1.3, 1], (t) => { const d = D(t); return [d.cam, d.over, 0]; }));
    const tq = real(band('s', 256, 180, 236, 40, [192, 14, 287, 459], [1.5, 3, 1.4, 1.1], (t) => [D(t).tq / 60, 0, 0]));
    const k2 = (x) => C0 + (x - C0) * (234 - cam('s').V) / (192 - cam('s').V); const ps = real(band('s', 244, 222, 274, 40, [234, 14, k2(287), k2(459)], [1.5, 3, 1.7, 1.1], (t) => [D(t).ps / 400, 0, 0]));

    S.light = back(picture('c', { r: 'light_r', rl: 'light_rl', a: 'light_a', g: 'light_g', gl: 'light_gl' }, 2)); S.cam = back(picture('cs', { 0: 'cam_0', 1: 'cam_1' }, 2)); S.sign = picture('cs', { 0: 'sign_0', 1: 'sign_1' }, 2); S.bat = real(back(picture('c', { 0: 'bat_0', 1: 'bat_1' }, 2)));
    only(picture('c', { k: 'real_c' }, 1)); only(picture('s', { k: 'real_s' }, 1)); S.name = only(picture('s', { s: 'mode_s', p: 'mode_p' }, 2)); S.degc = only(picture('cs', { k: 'degc' }, 2)); S.tri = only(picture('c', { k: 'tri' }, 2));
    const gaps = (m) => { const o = { off: '', wait: 'gap_wait1_' + m }; [1, 2, 3, 4].forEach((g) => { o['on' + g] = 'gap_on' + g + '_' + m; o['over' + g] = 'gap_over' + g + '_' + m; }); const l = only(picture(m, Object.assign({ wait: o.wait }, o), 1)); l.swap('off'); return l; }; S.gap = { c: gaps('c'), s: gaps('s') };
    S.lit = back(only(picture('c', { r: 'lit_r', g: 'lit_g' }, 2))); S.lit.swap('');      // the light ahead as the car's camera has it (light.js)
    S.um = back(picture('cs', { k: 'um' }, 2)); S.ucam = back(picture('cs', { 0: 'ucam_0', 1: 'ucam_1' }, 2));
    S.rev = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => real(picture('s', { 0: 'n0_' + n, 1: 'n1_' + n }, 3)));
    const bars = add('cs', layer(BARS, 12, 166, 96, 22, 7, { time: true })); move('cs', bars, 'u_n', (t) => [t * 60 % 12], { keys: [[0, 0], [200, 12]] });
    S.tag = picture('cs', { a: 'a', b: 'b' }, 7);

    // the letters that change
    const texts = {}, said = {}, fonts = {}, white = [0.957, 0.969, 0.984, 1], red = [1, 0.42, 0.42, 1];
    if (text) {
        Object.keys(look.fonts).forEach((k) => { const f = look.fonts[k], font = text.Font.fromGlyphs(f.line, f.glyphs.map((g) => Object.assign({}, g, { pixels: text.bytes(g.px) }))); fonts[k] = { font: font, ref: font.asset(cr, T), f: f }; });
        const say = (k, modes, font, x, base, w, align, size) => { const q = fonts[font], z = size || 1, o = new text.Text(cr, q.font, q.ref, { target: T, klass: 'content', z: 8, x: OX + x, y: OY + Math.round(base - q.f.ascent * z), w: w, h: Math.round(q.f.line * z), size: Math.round(q.f.line * z), align: align, color: white, visible: false }); texts[k] = o; return add(modes, o.ref); };
        say('nav', 'cs', 'nav', 113, 88, 110, 'left'); say('cam', 'cs', 'cam', 54, 117, 80, 'left'); real(say('eco', 'c', 'eco', 462, 40, 90, 'right')); real(say('gear', 's', 'gear', 452, 46, 100, 'right'));
        only(say('clock', 'cs', 'clock', 9, 218, 100, 'left')); only(say('out', 'cs', 'out', 79, 218, 76, 'right')); only(say('avg', 'c', 'avg', 462, 86, 90, 'right')); ['c', 's'].forEach((m) => { const c = cam(m), base = c.V + KY * c.F * D0 / (D0 + 10.2) + 1.5; S['acc' + m] = only(say('acc' + m, m, 'acc', C0 - 50, base, 100, 'center', m === 's' ? c.F / cam('c').F : 1)); S['acc' + m].y = OY + Math.round(base - fonts.acc.f.ascent * (m === 's' ? c.F / cam('c').F : 1)); S['acc' + m].base = base; }); ['out', 'avg'].forEach((k) => texts[k].color([0.761, 0.784, 0.816, 1]));
    } else log('no text layers: the numbers are not drawn');
    const put = (k, s) => { if (texts[k] && said[k] !== s) { said[k] = s; texts[k].set(s); return true; } return false; };
    const wide = (font, s) => { const g = look.fonts[font].glyphs; let w = 0; for (let i = 0; i < s.length; i++) w += g.filter((q) => q.code === s.charCodeAt(i))[0].advance; return w; };

    // the edge test and what stays while the car moves
    const grid = cr.effect({ target: T, klass: 'content', z: 0, x: 0, y: 0, w: 800, h: 480, fs: PIC, blend: 'premultiplied', visible: false });
    cr.uniform(grid, 'u_r', [0, 0, 800, 480]); cr.uniform(grid, 'u_uv', [0, 0, 1, 1]); cr.uniform(grid, 'u_t', [1, 1, 1]); cr.uniform(grid, 'u_al', [1]); let gridSheet = 0;
    const nb = AT.moving, note = layer(PIC, nb.to[0], nb.to[1], nb.w, nb.h, 7); cr.uniform(note, 'u_t', [1, 1, 1]); cr.uniform(note, 'u_uv', unit(nb)); cr.bind(note, 'u_s', bits);

    const now = () => ((Date.now() - t0) % LOOP) / 1000, mine = () => M.filter(has);
    const send = () => { const t = now(), s = cr.sock; if (s && s.cork) s.cork(); mine().forEach((m) => cr.uniform(m.ref, m.name, m.v(t).map((v) => +v.toFixed(4)))); if (s && s.uncork) s.uncork(); };
    let camRed = -1, was = '';
    function words() {      // what changes now and then: five times a second, and only what is new
        const d = D(now()), nav = String(Math.max(10, Math.round(d.nav * 50) * 10)), far = String(Math.max(10, Math.round(d.cam * 60) * 10));
        if (put('nav', nav)) cr.set(S.um.ref, { x: OX + 113 + wide('nav', nav) + 5, y: OY + 88 - 18 });
        if (put('cam', far)) cr.set(S.ucam.ref, { x: OX + 54 + wide('cam', far) + 3, y: OY + 117 - 12 });
        const k = d.urgent ? DIM : 1, ink = (c) => [c[0], c[1], c[2], k], state = [d.acc, d.steer, d.lock, k].join();
        if (camRed !== d.over + k) { camRed = d.over + k; if (texts.cam) texts.cam.color(ink(d.over ? red : white)); }
        if (was !== state) {
            was = state; const over = d.acc === 'over', grey = [0.545, 0.569, 0.604], green = [0.184, 0.878, 0.498]; S.acc[mode].swap(d.acc);
            cr.uniform(road.ref, 'u_g', d.steer === 1 ? green.concat(1) : d.steer === 2 ? [0.588, 0.616, 0.659, 1] : [0, 0, 0, 0]); cr.uniform(road.ref, 'u_n', d.steer === 2 ? [0, 0, 2, 2] : [1, 1, 2, 2]);
            cr.uniform(lock.ref, 'u_n', (over ? grey : green).concat(d.lock)); const q = AT['top_' + (over ? 'over' : 'on') + '_' + mode]; cr.uniform(lock.ref, 'u_w', [q.x, q.y, q.w, q.h]);
            L.forEach((l) => { if (l.back) cr.uniform(l.ref, 'u_al', [k]); }); ['nav', 'eco', 'gear'].forEach((n) => { if (texts[n]) texts[n].color(ink(white)); });      // urgent: all but the road, the limit and BMW's own speed step back
        }
        S.cam.swap(String(d.over)); S.ucam.swap(String(d.over)); S.sign.swap(String(d.over));
        if (mode === 'c') { put('eco', d.regen > 0 ? '\u2014' : d.eco.toFixed(1)); S.bat.swap(d.regen > 0 ? '1' : '0'); S.light.swap(d.light); return; }
        put('gear', d.gear); revs(d.rpm);
    }
    function revs(rpm) {      // the figure the needle is at: large, in the gauge's colour
        const tint = rpm >= 6.5 ? [1, 0.42, 0.42] : rpm >= 4 ? [1, 0.847, 0.302] : [1, 1, 1], near = Math.min(7, Math.round(rpm)), key = near + ':' + tint[2];
        if (S.near !== key) { S.near = key; S.rev.forEach((l, n) => { l.swap(n === near ? '1' : '0'); cr.uniform(l.ref, 'u_t', n === near ? tint : [1, 1, 1]); }); }
    }
    /* ---- the page with real values: every 25 ms the needles go on towards what the car said last, the road goes on by the speed */
    const F = { at: 0, road: 0, v: 0, rpm: 0, tq: 0, ps: 0, kml: 0, regen: 0 }, sent = {}, LAG = 0.12;      // LAG (s): the signals come 7 to 10 times a second
    const give = (l, name, v) => { const s = v.map((q) => +q.toFixed(3)), k = l.ref + name, j = s.join(); if (sent[k] !== j) { sent[k] = j; cr.uniform(l.ref, name, s); } };
    function sendReal() {
        const d = says(), t = Date.now(), dt = clamp((t - F.at) / 1000, 0, 0.25), k = 1 - Math.exp(-dt / LAG), slow = 1 - Math.exp(-dt / 0.5), s = cr.sock; F.at = t;
        ['v', 'rpm', 'tq', 'ps', 'regen'].forEach((n) => { F[n] += (d[n] - F[n]) * k; }); F.kml += ((d.cut ? 59 : d.kml || 0) - F.kml) * slow;      // economy comes once a second
        F.road = (F.road + F.v / 3.6 * dt) % 9; const m = d.mode === 'c' ? 'c' : 's'; if (m !== mode) { setMode('l', m); dress(); } if (s && s.cork) s.cork();
        S.turn[m].swap(d.turn || ''); give(road, 'u_d', [F.road]); give(road, 'u_n', d.lines); give(road, 'u_g', d.assist.steer === 1 ? [0.184, 0.878, 0.498, 1] : d.assist.steer === 2 ? [0.588, 0.616, 0.659, 1] : [0, 0, 0, 0]); traffic(d, dt);
        if (m === 'c') give(gauge, 'u_f', [ecoY(F.kml), F.regen > 0.02 ? F.regen : 0, 0]);
        else { give(gauge, 'u_f', [rpmY(clamp(F.rpm / 1000, 0, 7.5)), 0, 0]); give(tq, 'u_f', [clamp(F.tq / 60, 0, 1), 0, 0]); give(ps, 'u_f', [clamp(F.ps / 400, 0, 1), 0, 0]); revs(F.rpm / 1000); }
        gauges(dt); if (s && s.uncork) s.uncork();
    }
    /* ---- guidance read off the centre screen (naver-feed.js): its pictures come ready made, one for the turn, camera and next turn, one for the lanes, one for the speed limit (Naver's, not BMW's: the user's choice); only the gauges are drawn here */
    const G = { now: null, at: 0, a: null, b: null, c: null }, NAVFULL = 500, CAMFULL = 600;      // m: the gauges' full length, as in the mock-up
    function guide(n) {      // n: null = nothing to show; { block, lanes, sign: pixels, '' = none, undefined = as before; turn, cam, zone: metres left; zoneFull; over }
        const place = (k, px, box) => {
            if (px === undefined) return; if (!px) { if (G[k]) seenIf(G[k].l, false); return; }
            if (!G[k]) { const t = cr.asset({ target: T, format: 'rgba8', w: box.w, h: box.h, sampling: 'nearest' }), l = only(add(k === 'b' ? 'c' : 'cs', layer(PIC, box.x, box.y, box.w, box.h, 1))); cr.pixels(t, null, px); cr.uniform(l.ref, 'u_t', [1, 1, 1]); cr.uniform(l.ref, 'u_uv', [0, 0, 1, 1]); cr.bind(l.ref, 'u_s', t); l.on = false; G[k] = { l: l, t: t }; } else cr.pixels(G[k].t, null, px);
            seenIf(G[k].l, true);
        };
        if (!n) { if (G.now) { G.now = null; place('a', ''); place('b', ''); place('c', ''); gauges(0); } return; }
        place('a', n.block, { x: 0, y: 0, w: 240, h: 184 }); place('b', n.lanes, { x: 228, y: 224, w: 216, h: 48 }); place('c', n.sign, { x: 38, y: 224, w: 48, h: 48 }); const o = G.now; const way = (t) => (t ? F.v / 3.6 * clamp((Date.now() - t) / 1000, 0, 1) : 0); if (!o || o.turn !== n.turn) G.goneT = way(n.t0); if (!o || o.cam !== n.cam || o.zone !== n.zone) G.goneF = way(n.t1);      // the way driven since that screen was taken
        G.now = n; gauges(0);      // the same figures again: the gauge has gone on meanwhile and stays there
    }
    /** The gauges go on by the speed between two screens, at most 2 s. */
    function gauges(dt) {
        const n = G.now; if (scene !== 'l') return; ['goneT', 'goneF'].forEach((k) => { G[k] = Math.min(2 * Math.max(5, F.v / 3.6), (G[k] || 0) + F.v / 3.6 * dt); }); const far = n && (n.zone !== null ? n.zone : n.cam);
        seenIf(wall, !!n && n.turn !== null); seenIf(camBand, !!n && far !== null); if (!n) return;
        if (n.turn !== null) give(wall, 'u_f', [clamp((n.turn - G.goneT) / NAVFULL, 0, 1)]); if (far !== null) give(camBand, 'u_f', [clamp((far - G.goneF) / (n.zone !== null ? Math.max(1, n.zoneFull) : CAMFULL), 0, 1), n.over ? 1 : 0, 0]);
    }
    /** The cars the camera sees. A place whose car changes fades out first, then in again at the new one's distance. */
    const T3 = { lead: null, left: null, right: null };
    function traffic(d, dt) {
        const near = 1 - Math.exp(-dt / 0.15), c = cam(mode), acc = d.assist.acc;
        Object.keys(T3).forEach((k) => {
            const s = T3[k] || (T3[k] = { a: 0, z: 40, x: 0, truck: 0, id: null }), n = d.cars[k], other = n && (n.id !== s.id || n.truck !== s.truck) && Math.abs(n.z - s.z) > 3;
            if (n && (s.a < 0.02 || !other)) { if (s.a < 0.02) { s.z = n.z; s.x = n.x; } s.id = n.id; s.truck = n.truck; s.z += (n.z - s.z) * near; s.x += (n.x - s.x) * near; s.a = Math.min(1, s.a + dt / 0.25); } else s.a = Math.max(0, s.a - dt / 0.25);
            const at = [s.z, s.a, s.x], none = [s.z, 0, s.x]; if (k === 'lead') give(SPOT.lead, 'u_c', at); else { give(SPOT[k], 'u_c', s.truck ? none : at); give(SPOT[k + 'T'], 'u_c', s.truck ? at : none); }
        });
        // cruise control: corners round the car it follows; its speed on the road, or above that car when it is near
        const L0 = T3.lead, close = L0.a > 0.5 && L0.z < (S.close ? NEAR + 1.5 : NEAR), text = texts['acc' + mode], tl = S['acc' + mode], grey = acc && acc.state !== 'on'; S.close = close;
        give(lock, 'u_c', [L0.z, 0, L0.x]); give(lock, 'u_n', (grey ? [0.545, 0.569, 0.604] : [0.184, 0.878, 0.498]).concat(acc && acc.lock ? L0.a : 0));
        S.gap[mode].swap(!acc || close ? 'off' : acc.state === 'wait' ? 'wait' : acc.gap ? acc.state + acc.gap : 'off'); if (!text) return;
        put('acc' + mode, acc ? acc.set : ''); const ink = grey ? 'g' : 'w'; if (acc && tl.ink !== ink) { tl.ink = ink; text.color(grey ? [0.545, 0.569, 0.604, 1] : white); }
        const s = c.F * (D0 + 8) / (D0 + L0.z), y = close ? tl.y + Math.round(c.V + 96.34 * s - 2.5 - 2 * s - 5 - tl.base) : tl.y; if (tl.now !== y) { tl.now = y; cr.set(tl.ref, { y: y }); }
    }
    const seenIf = (l, on) => { if (l.on !== on) { l.on = on; show(l); } };
    function wordsReal() {
        const d = says(); put('clock', d.clock); put('out', d.out === null ? '' : d.out.toFixed(1)); seenIf(S.degc, d.out !== null);
        if (mode === 's') { put('gear', d.gear); S.name.swap(d.mode === 'p' ? 'p' : 's'); return; }
        S.lit.swap(d.light || '');
        put('eco', d.regen || d.kml === null ? '\u2014' : d.kml.toFixed(1)); S.bat.swap(d.regen ? '1' : '0'); put('avg', d.avg === null ? '' : '\u00d8' + d.avg.toFixed(1)); seenIf(S.tri, d.avg !== null);
        if (d.avg !== null) { const y = ecoY(d.avg), x = C0 + 2.085 * 136 / KY * (y - cam('c').V) + 2; if (S.triAt !== y) { S.triAt = y; cr.set(S.tri.ref, { x: OX + Math.round(x), y: OY + Math.round(y) - 6 }); } }
    }
    function dress() {      // nothing of the made-up page's state stays: no steering glow, nothing dimmed
        cr.uniform(lock.ref, 'u_w', [0, 0, 0, 0]); L.forEach((l) => { if (l.live && l.back) cr.uniform(l.ref, 'u_al', [1]); }); ['eco', 'gear'].forEach((n) => { if (texts[n]) texts[n].color(white); });
        Object.keys(sent).forEach((k) => delete sent[k]);
    }
    function startReal() { guide(null); G.now = null; seenIf(wall, false); seenIf(camBand, false); F.at = Date.now(); F.v = says().v; dress(); sendReal(); wordsReal(); timer = setInterval(sendReal, TICK); slow = setInterval(wordsReal, 200); }
    function halt() {
        clearInterval(timer); clearInterval(slow); timer = slow = null;
        anims.forEach((a) => cr.stop(a[0], a[1])); anims = [];
    }
    function start(how) {
        t0 = Date.now(); send(); words(); slow = setInterval(words, 200);
        if (how === 'b') { timer = setInterval(send, TICK); return; }
        mine().forEach((m) => {
            let keys = m.keys;
            if (!keys) { keys = []; for (let t = 0; t <= LOOP; t += STEP) keys.push([t].concat(m.v(Math.min(t, LOOP - 1) / 1000).map((v) => +v.toFixed(4)))); }
            const n = cr.animate(m.ref, { property: 'uniform', name: m.name, keys: keys.map((k) => k[0] + ':' + k.slice(1).join(',')).join(' '), loop: true, interp: 'linear' });
            if (n) anims.push([m.ref, n]); else log('animation refused: ' + m.name);
        });
    }
    function setMode(p, m) {
        if (m === undefined) m = p === 'w' ? 'c' : p; scene = p; mode = m; was = ''; camRed = -1; if (!m) { L.forEach(show); return; }
        const c = cam(m); L.forEach((l) => { if (has(l)) cr.uniform(l.ref, 'u_cam', [c.V, c.F]); }); cr.uniform(road.ref, 'u_y', [c.top, c.bot]); cr.uniform(gauge.ref, 'u_e', m === 'c' ? [82, 216, 82 + 134 * 0.8] : [64, 205, 0]);
        L.forEach(show);
    }
    function apply() {
        // made-up cars never show while the car moves: only a small note stays (enough to see whether BMW's ACC display goes)
        const want = page === 'off' ? 'off' : page === 'live' ? 'live' : moving ? 'moving' : page;      // the real values may stay
        if (want === live) return;
        if (live === 'live') { wall.on = camBand.on = true; } halt(); live = want; const view = /^[csw][ab]$/.test(live);
        if (live === 'grid' && !gridSheet) { gridSheet = asset('grid', 'etc2rgba', 800, 480, 'nearest'); cr.bind(grid, 'u_s', gridSheet); }
        cr.set(grid, { visible: live === 'grid' }); cr.set(note, { visible: live === 'moving' });
        if (view) needDemo();
        if (live === 'live') { setMode('l', says().mode === 'c' ? 'c' : 's'); startReal(); } else setMode(view ? live[0] : ''); if (view) { S.tag.swap(live[1]); start(live[1]); }
        log('page ' + live);
    }
    return { show: (p) => { page = p; apply(); }, moving: (m) => { if (moving !== m) { moving = m; apply(); } }, live: () => live, mode: () => mode, guide: (n) => { if (live === 'live') guide(n); }, seek: (ms) => { if (scene === 'l') return; t0 = Date.now() - ms; if (timer) { send(); } words(); }, close: halt, layers: () => L.length + 2 };
}
const api = { build: build, drive: drive, PAGES: ['off', 'live', 'grid', 'ca', 'cb', 'sa', 'sb', 'wa', 'wb'], MODES: MODES, LOOP: LOOP };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.KerHud = api;
})(typeof window !== 'undefined' ? window : this);
