// SPDX-License-Identifier: GPL-3.0-or-later
// LineSocket: Copyright (C) 2026 Isaak (from carplay_map_toggle/src/control.js, unchanged)
/**
 * control - the "HUD test" app's client of ker-hud's control socket.
 *
 *   app     -> service  {"cmd":"status"} | {"cmd":"page","page":"off|live|grid|ca|cb|sa|sb|wa|wb"}
 *                       | {"cmd":"gong", "open":1 | "play":name | "stop":1 | "use":warning, "type":name or null}
 *   service -> app      {"ev":"gongs", list: [[number, name]]} (after open)
 *                       {"ev":"status", version, page, live, renderer, hud, reason, refused, parked, late, cpu, gong, offIn, upSec, seen (page live)}
 *                       (on connect, after each change and every second)
 *
 * HudControl turns the status into the page's three lines; its `sound` is the sound page.
 */
'use strict';

const EventEmitter = require('events');
const net = require('net');

const CTL_PATH = '/dev/shm/ker-hud/ctl.sock';
const RETRY_MS = 1000;

/* One newline-delimited-JSON stream socket, reconnecting while open.
 * link: 'down' | 'up' | 'absent' (ENOENT) | 'refused' (ECONNREFUSED) | 'failed'.
 * Emits 'connect' and 'close'; each parsed object goes to onMessage(msg). */
class LineSocket extends EventEmitter {
    constructor(options) {
        super();
        const o = options || {};
        this.path = o.path;
        this.retryMs = o.retryMs || RETRY_MS;
        this._log = o.log || { info() {}, warn() {} };
        this._onMessage = o.onMessage || function () {};
        this.link = 'down';
        this.linkCode = null;
        this._open = false;
        this._socket = null;
        this._buf = '';
        this._retryTimer = null;
    }

    open() {
        if (!this._open) {
            this._open = true;
            this._connect();
        }
    }

    close() {
        this._open = false;
        clearTimeout(this._retryTimer);
        this._retryTimer = null;
        if (this._socket) {
            /* forgotten here, so its late events cannot touch a new connection */
            this._socket.end();
            this._socket = null;
        }
        this.link = 'down';
    }

    connected() {
        return this.link === 'up';
    }

    send(obj) {
        if (this._socket && this.link === 'up') {
            this._socket.write(JSON.stringify(obj) + '\n');
        }
    }

    _connect() {
        if (!this._open || this._socket) {
            return;
        }
        const socket = net.connect(this.path);
        this._socket = socket;
        this._buf = '';
        socket.setEncoding('utf8');
        socket.on('connect', () => {
            if (this._socket === socket) {
                this._log.info(`connected to ${this.path}`);
                this.link = 'up';
                this.linkCode = null;
                this.emit('connect');
            }
        });
        socket.on('data', (chunk) => {
            if (this._socket === socket) {
                this._onData(chunk);
            }
        });
        socket.on('error', (err) => {
            if (this._socket !== socket) {
                return;
            }
            const code = (err && err.code) || 'ERROR';
            this.link = code === 'ENOENT' ? 'absent' : code === 'ECONNREFUSED' ? 'refused' : 'failed';
            this.linkCode = code;
            this._log.warn(`${this.path}: ${code}`);
        });
        socket.on('close', () => {
            if (this._socket !== socket) {
                return;
            }
            this._socket = null;
            if (this.link === 'up') {
                this._log.info(`${this.path}: connection closed`);
                this.link = 'refused';
            }
            this.emit('close');
            this._retryTimer = setTimeout(() => {
                this._retryTimer = null;
                this._connect();
            }, this.retryMs);
        });
    }

    _onData(chunk) {
        this._buf += chunk;
        let nl;
        while ((nl = this._buf.indexOf('\n')) >= 0) {
            const line = this._buf.slice(0, nl).trim();
            this._buf = this._buf.slice(nl + 1);
            if (!line) {
                continue;
            }
            let msg = null;
            try {
                msg = JSON.parse(line);
            } catch (e) {
                this._log.warn(`bad line from ${this.path}: ${line.slice(0, 80)}`);
            }
            if (msg) {
                this._onMessage(msg, line);
            }
        }
    }
}

const NAMES = { off: '꺼짐', live: '실제 신호', grid: '가장자리 시험', ca: '컴포트 A', cb: '컴포트 B', sa: '스포츠 A', sb: '스포츠 B', wa: '경고 A', wb: '경고 B' };

/* the signals of the page with real values, by ker-hud's names; recuperation comes only now and then */
const SIGNALS = { speed: '속도', rpm: 'RPM', gear: '기어', mode: '주행모드', torque: '토크', fuel: '연료', average: '평균연비', outside: '온도' };

/* the buttons' texts on the first page: the same as in uiDescription.json (test/hud.test.js checks it) */
const ROW_TEXT = { khOff: '끄기', khSound: '경고음 고르기 (정차 중)', khLive: '실제 신호 (주행 중에도 보임)', khComfortA: '컴포트 · A 렌더러가 움직임', khComfortB: '컴포트 · B 25ms마다 보냄',
    khSportA: '스포츠 · A 렌더러가 움직임', khSportB: '스포츠 · B 25ms마다 보냄', khWarnA: '경고 · A 렌더러가 움직임', khWarnB: '경고 · B 25ms마다 보냄', khGrid: '가장자리 시험' };

/* the warnings a sound can be picked for, by ker-hud's names */
const WARNINGS = [['lane', '차선 이탈'], ['blind', '사각지대'], ['lead', '앞차 주의'], ['camera', '과속카메라'], ['zone', '구간단속']];

/* The sound page: steps through the car's own warning sounds, one a press, and keeps one for each warning. */
class SoundPage {
    constructor(control) {
        this._c = control;
        this.on = false;
        this.list = [];
        this._at = -1;
        this._warning = 0;
    }

    _gong() { return (this._c.connected() && this._c.status.gong) || null; }
    _ready() { const g = this._gong(); return !!g && g.state === 'ready' && this.list.length > 0; }
    _parked() { return this._c.connected() && this._c.status.parked === 'yes'; }
    _name(type) { const e = this.list.filter((x) => x[1] === type)[0]; return e ? `${e[0]}번` : type; }
    _now() { return this.list[this._at] || null; }
    _picked() { const g = this._gong(); return (g && g.uses && g.uses[WARNINGS[this._warning][0]]) || null; }

    enter() {
        this.on = true;
        this.ask();
        this._c.emit('change');
    }

    ask() { this._c.send({ cmd: 'gong', open: 1 }); }

    leave() {
        if (this.on) {
            this._c.send({ cmd: 'gong', stop: 1 });
        }
        this.on = false;
        this._at = -1;
    }

    press(what) {
        if (!this.can(what)) {
            return;
        }
        const n = this.list.length, play = () => this._c.send({ cmd: 'gong', play: this._now()[1] });
        if (what === 'back') {
            this.leave();
        } else if (what === 'next') {
            if (!this._ready()) {
                this.ask();
            } else {
                this._at = (this._at + 1) % n;
                play();
            }
        } else if (what === 'prev') {
            this._at = this._at < 0 ? n - 1 : (this._at + n - 1) % n;
            play();
        } else if (what === 'again') {
            play();
        } else if (what === 'stop') {
            this._c.send({ cmd: 'gong', stop: 1 });
        } else if (what === 'warning') {
            this._warning = (this._warning + 1) % WARNINGS.length;
        } else if (what === 'pick') {
            const now = this._now()[1];
            this._c.send({ cmd: 'gong', use: WARNINGS[this._warning][0], type: this._picked() === now ? null : now });
        }
        this._c.emit('change');
    }

    can(what) {
        const g = this._gong();
        switch (what) {
            case 'back': return true;
            case 'next': return this._ready() ? this._parked() : !!g && g.state === 'failed';
            case 'prev': return this._ready() && this._parked();
            case 'again': return this._ready() && this._parked() && !!this._now();
            case 'stop': case 'warning': return this._ready();
            case 'pick': return this._ready() && !!this._now();
            default: return false;
        }
    }

    rowText(what) {
        const now = this._now(), warning = WARNINGS[this._warning][1], g = this._gong();
        switch (what) {
            case 'back': return '← HUD 시험으로 돌아가기';
            case 'next': return g && g.state === 'failed' ? '다시 연결' : now ? '다음 소리 듣기' : '첫 소리 듣기';
            case 'prev': return '이전 소리 듣기';
            case 'again': return now ? `${now[0]}번 다시 듣기` : '다시 듣기';
            case 'stop': return '소리 멈추기';
            case 'warning': return `고를 경고: ${warning} (누르면 다음 경고)`;
            case 'pick': return !now ? '이 소리로 정하기' : this._picked() === now[1] ? `${warning}에서 ${now[0]}번 빼기` : `${warning} 소리를 ${now[0]}번으로 정하기`;
            default: return ' ';
        }
    }

    lines() {
        const g = this._gong(), now = this._now();
        if (!g || g.state === 'opening') {
            return ['경고음: 차의 소리 기능에 연결 중…', ' ', ' '];
        }
        if (!this._ready()) {
            return ['경고음: 차의 소리 기능에 연결하지 못함', g.why || ' ', '이 화면을 사진으로 남겨 주세요'];
        }
        const picked = WARNINGS.filter((w) => g.uses[w[0]]).map((w) => `${w[1]} ${this._name(g.uses[w[0]])}`);
        const l = g.last && now && g.last.type === now[1] ? g.last : null;
        let said = '정차 중에만 소리가 납니다';
        if (!this._parked()) {
            said = '정차가 확인되지 않아 소리를 낼 수 없음 (P단으로)';
        } else if (l) {
            said = /^failed/.test(l.result) ? `차가 받지 않음: ${l.result.slice(8)}` : l.car === 'ERROR' || l.car === 'INTERRUPTED' ? '차가 이 소리를 내지 않음' : l.car ? '차가 소리를 냄 (안 들리면 다음 소리로)' :
                l.result === 'sent' ? '차에 요청함 (안 들리면 다음 소리로)' : '요청하는 중…';
            if (g.off.indexOf(now[1]) >= 0) {
                said += ' · 차가 못 쓴다고 알린 소리';
            }
        }
        return [now ? `경고음 ${now[0]}번 · ${now[1]} (${this._at + 1}/${this.list.length})` : `경고음 ${this.list.length}가지`, /^save/.test(g.why) ? `저장하지 못함: ${g.why.slice(6)}` : said,
            picked.length ? `정한 소리: ${picked.join(', ')}` : '아직 정한 소리 없음'];
    }
}

class HudControl extends EventEmitter {
    /* options: ctlPath, retryMs, log ({info, warn}). Emits 'change'. */
    constructor(options) {
        super();
        const o = options || {};
        this._log = o.log || { info() {}, warn() {} };
        this.status = null;
        this.sound = new SoundPage(this);
        this.ctl = new LineSocket({
            path: o.ctlPath || CTL_PATH,
            retryMs: o.retryMs,
            log: this._log,
            onMessage: (msg) => {
                if (msg && msg.ev === 'gongs' && Array.isArray(msg.list)) {
                    this.sound.list = msg.list;
                    this.emit('change');
                }
                if (msg && msg.ev === 'status') {
                    this.status = msg;
                    this.emit('change');
                }
            }
        });
        this.ctl.on('connect', () => { this.status = null; if (this.sound.on) { this.sound.ask(); } this.emit('change'); });
        this.ctl.on('close', () => { this.status = null; this.emit('change'); });
    }

    open() { this.ctl.open(); }

    close() {
        this.sound.leave();
        this.ctl.close();
        this.status = null;
        this.emit('change');
    }

    connected() { return this.ctl.connected() && !!this.status; }

    send(msg) { this.ctl.send(msg); }

    ask(page) {
        if (this.connected()) {
            this.send({ cmd: 'page', page: page });
        }
    }

    /* the page's three lines */
    lines() {
        return this.sound.on && this.connected() ? this.sound.lines() : [this.stateText(), this.carText(), this.infoText()];
    }

    stateText() {
        if (this.ctl.link === 'down' || (this.ctl.connected() && !this.status)) {
            return '연결 중…';
        }
        if (!this.ctl.connected()) {
            return 'HUD 시험 서비스가 꺼져 있음 (Store에서 HUD test 설치)';
        }
        const s = this.status, name = NAMES[s.page] || s.page;
        return s.page === 'off' ? 'HUD 시험: 꺼짐' : `HUD 시험: ${name} · ${Math.ceil(s.offIn / 60)}분 뒤 자동으로 꺼짐`;
    }

    carText() {
        if (!this.connected()) {
            return ' ';
        }
        const s = this.status;
        if (s.page === 'live' && s.seen) {
            const none = Object.keys(SIGNALS).filter((k) => !s.seen[k]).map((k) => SIGNALS[k]);
            return `${this.guideText()} · ${none.length ? `아직 안 들어온 신호: ${none.join(', ')}` : '신호 모두 들어옴'}`;
        }
        if (s.page !== 'off' && s.live === 'moving') {
            return s.parked === 'moving' ? '주행 중: 시험 화면을 숨김 (정차하면 다시 나옴)' : '속도 신호가 없어 시험 화면을 숨김 (시동을 걸거나 P단으로)';
        }
        return s.parked === 'yes' ? '정차 확인됨' : s.parked === 'moving' ? '주행 중' : '속도 신호 없음';
    }

    /* What became of Naver's guidance (ker-hud's naver-feed.js): shown, not found on the centre screen, or why no screen came. */
    guideText() {
        const n = this.status.naver || {};
        if (n.on) {
            /* by: who tells the next turn: the car's own signal, or Naver's card on the centre screen */
            return n.by === 'signal' ? '길안내 나오는 중 (순정 신호)' : n.by === 'screen' ? '길안내 나오는 중 (화면에서 읽음)' : '네이버 화면 읽는 중 (회전 안내 없음)';
        }
        if (n.error) {
            return `길안내 안 됨: 화면 캡처 실패 (${String(n.error).slice(0, 60)})`;
        }
        return n.shots ? '길안내: 센터 화면에 네이버 안내 없음' : '길안내 준비 중';
    }

    infoText() {
        if (!this.connected()) {
            return ' ';
        }
        const s = this.status;
        if (s.renderer !== 'ready') {
            return `v${s.version} · 화면 장치(cluster-render) 기다리는 중`;
        }
        if (s.refused) {
            return `v${s.version} · 거부됨: ${s.refused}`;
        }
        const hud = s.page === 'off' ? '' : s.hud === 'shown' ? ' · HUD에 나오는 중' : ` · HUD ${s.hud}${s.reason ? ` (${s.reason})` : ''}`;
        return `v${s.version}${hud}${s.page === 'off' ? '' : ` · 최대 지연 ${s.late}ms · CPU ${s.cpu}%`}${s.seen ? ` · 카메라 ${s.seen.objects}개, 초당 ${s.seen.hz}번` : ''}`;
    }
}

module.exports = { HudControl, LineSocket, CTL_PATH, NAMES, ROW_TEXT, WARNINGS };
