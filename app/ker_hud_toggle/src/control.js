// SPDX-License-Identifier: GPL-3.0-or-later
// LineSocket: Copyright (C) 2026 Isaak (from carplay_map_toggle/src/control.js, unchanged)
/**
 * control - the "HUD test" app's client of ker-hud's control socket.
 *
 *   app     -> service  {"cmd":"status"} | {"cmd":"page","page":"off|live|grid|ca|cb|sa|sb|wa|wb"}
 *   service -> app      {"ev":"status", version, page, live, renderer, hud, reason, refused, parked, late, cpu, offIn, upSec, seen (page live)}
 *                       (on connect, after each change and every second)
 *
 * HudControl turns the status into the page's three lines.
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

class HudControl extends EventEmitter {
    /* options: ctlPath, retryMs, log ({info, warn}). Emits 'change'. */
    constructor(options) {
        super();
        const o = options || {};
        this._log = o.log || { info() {}, warn() {} };
        this.status = null;
        this.ctl = new LineSocket({
            path: o.ctlPath || CTL_PATH,
            retryMs: o.retryMs,
            log: this._log,
            onMessage: (msg) => {
                if (msg && msg.ev === 'status') {
                    this.status = msg;
                    this.emit('change');
                }
            }
        });
        this.ctl.on('connect', () => { this.status = null; this.emit('change'); });
        this.ctl.on('close', () => { this.status = null; this.emit('change'); });
    }

    open() { this.ctl.open(); }

    close() {
        this.ctl.close();
        this.status = null;
        this.emit('change');
    }

    connected() { return this.ctl.connected() && !!this.status; }

    ask(page) {
        if (this.connected()) {
            this.ctl.send({ cmd: 'page', page: page });
        }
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
            return none.length ? `아직 안 들어온 신호: ${none.join(', ')}` : '신호 모두 들어옴';
        }
        if (s.page !== 'off' && s.live === 'moving') {
            return s.parked === 'moving' ? '주행 중: 시험 화면을 숨김 (정차하면 다시 나옴)' : '속도 신호가 없어 시험 화면을 숨김 (시동을 걸거나 P단으로)';
        }
        return s.parked === 'yes' ? '정차 확인됨' : s.parked === 'moving' ? '주행 중' : '속도 신호 없음';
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

module.exports = { HudControl, LineSocket, CTL_PATH, NAMES };
