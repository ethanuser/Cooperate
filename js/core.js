// Core: canvas, helpers, scene manager with a circle-iris transition, effects and the main loop.
(() => {
  const BM = window.BM = {};
  BM.W = 640;
  BM.H = 360;

  // The working title. Each player owns one half.
  BM.TITLE = ['CO', 'OP'];

  BM.C = {
    ink: '#1B1B2F',
    p1: '#F2423C',
    p2: '#2E5BFF',
    white: '#FFFFFF',
    gold: '#FFD23F'
  };
  BM.FONT = '"Lilita One", "Arial Rounded MT Bold", "Trebuchet MS", sans-serif';

  const cv = document.getElementById('game');
  const ctx = cv.getContext('2d');
  BM.canvas = cv;
  BM.ctx = ctx;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const scale = Math.min(innerWidth / BM.W, innerHeight / BM.H);
    const cw = Math.floor(BM.W * scale), ch = Math.floor(BM.H * scale);
    cv.style.width = cw + 'px';
    cv.style.height = ch + 'px';
    cv.width = Math.round(cw * dpr);
    cv.height = Math.round(ch * dpr);
    BM.scale = cv.width / BM.W;
  }
  addEventListener('resize', resize);
  resize();

  // ---------- math ----------
  BM.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  BM.lerp = (a, b, t) => a + (b - a) * t;
  BM.easeOut = t => 1 - (1 - t) * (1 - t);
  BM.easeIn = t => t * t;
  BM.easeInOut = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  BM.easeOutBack = t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
  BM.perf = () => performance.now() / 1000;

  // ---------- drawing helpers ----------
  BM.rr = (c, x, y, w, h, r) => {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  };

  BM.text = (c, s, x, y, o = {}) => {
    c.font = `${o.size || 24}px ${BM.FONT}`;
    c.textAlign = o.align || 'center';
    c.textBaseline = o.base || 'middle';
    if (o.stroke) {
      c.lineJoin = 'round';
      c.lineWidth = o.strokeW || 6;
      c.strokeStyle = o.stroke;
      c.strokeText(s, x, y);
    }
    c.fillStyle = o.color || BM.C.ink;
    c.fillText(s, x, y);
  };

  // A short line of instruction text.
  BM.caption = (c, s, x, y, o = {}) => BM.text(c, s, x, y, { size: o.size || 15, color: o.color || 'rgba(27,27,47,0.78)' });

  // A single keycap icon.
  BM.drawKey = (c, label, x, y, size, o = {}) => {
    const down = o.down ? 2 : 0;
    c.fillStyle = o.edge || 'rgba(27,27,47,0.35)';
    BM.rr(c, x - size / 2, y - size / 2 + 2, size, size, size * 0.22);
    c.fill();
    c.fillStyle = o.fill || '#FFFFFF';
    BM.rr(c, x - size / 2, y - size / 2 + down, size, size - 2, size * 0.22);
    c.fill();
    if (label === 'up' || label === 'down' || label === 'left' || label === 'right') {
      const a = { up: -Math.PI / 2, down: Math.PI / 2, left: Math.PI, right: 0 }[label];
      c.save();
      c.translate(x, y - 1 + down);
      c.rotate(a);
      c.fillStyle = o.color || BM.C.ink;
      const s = size * 0.22;
      c.beginPath();
      c.moveTo(s * 1.3, 0);
      c.lineTo(-s * 0.7, -s * 1.1);
      c.lineTo(-s * 0.7, s * 1.1);
      c.closePath();
      c.fill();
      c.restore();
    } else {
      BM.text(c, label, x, y + down, { size: size * 0.58, color: o.color || BM.C.ink });
    }
  };

  // A player's key cluster, drawn as arrows for both (P1's are W A S D, shown in red). `hi` highlights one direction.
  BM.drawCluster = (c, p, x, y, size, o = {}) => {
    const g = size + 3;
    const labels = { up: 'up', left: 'left', down: 'down', right: 'right' };
    const col = p === 0 ? BM.C.p1 : BM.C.p2;
    const pos = { up: [0, -g / 2], left: [-g, g / 2], down: [0, g / 2], right: [g, g / 2] };
    for (const d of ['up', 'left', 'down', 'right']) {
      const on = o.hi === 'all' || o.hi === d;
      BM.drawKey(c, labels[d], x + pos[d][0], y + pos[d][1], size, {
        fill: on ? col : '#FFFFFF',
        color: on ? '#FFFFFF' : BM.C.ink,
        down: on && o.pressed
      });
    }
  };

  // Striped background used by menus.
  BM.stripes = (c, a, b, t, w = 34) => {
    c.fillStyle = a;
    c.fillRect(0, 0, BM.W, BM.H);
    c.save();
    c.translate(-((t * 18) % (w * 2)), 0);
    c.fillStyle = b;
    for (let x = -BM.H; x < BM.W + BM.H + w * 2; x += w * 2) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x + w, 0);
      c.lineTo(x + w - BM.H * 0.6, BM.H);
      c.lineTo(x - BM.H * 0.6, BM.H);
      c.closePath();
      c.fill();
    }
    c.restore();
  };

  // ---------- two-player confirm ----------
  // Both players press within `win` seconds of each other.
  BM.HighFive = class {
    constructor(win = 0.16) { this.win = win; this.t = [-9, -9]; }
    press(p, t) {
      this.t[p] = t;
      if (Math.abs(this.t[0] - this.t[1]) <= this.win) { this.t = [-9, -9]; return true; }
      return false;
    }
    waiting(p, t) { return t - this.t[p] < 0.6; }
  };

  // ---------- effects (performance-clock based) ----------
  const fx = [];
  BM.fx = {
    add(e) { e.t0 = BM.perf(); fx.push(e); },
    clear() { fx.length = 0; },
    draw(c) {
      const now = BM.perf();
      for (let i = fx.length - 1; i >= 0; i--) {
        const e = fx[i], k = Math.max(0, (now - e.t0) / e.dur);
        if (k >= 1) { fx.splice(i, 1); continue; }
        c.save();
        if (e.type === 'ring') {
          c.globalAlpha = 1 - k;
          c.strokeStyle = e.color || '#FFFFFF';
          c.lineWidth = (e.w || 6) * (1 - k * 0.5);
          c.beginPath();
          c.arc(e.x, e.y, e.r0 + (e.r1 - e.r0) * BM.easeOut(k), 0, Math.PI * 2);
          c.stroke();
        } else if (e.type === 'bubble') {
          c.globalAlpha = 1 - k;
          c.fillStyle = e.color;
          c.beginPath();
          c.arc(e.x + Math.sin(k * 6) * 4, e.y - k * 50, e.r * (1 - k * 0.3), 0, Math.PI * 2);
          c.fill();
        } else if (e.type === 'spark') {
          c.globalAlpha = 1 - k;
          c.fillStyle = e.color || '#FFFFFF';
          const r = e.r * (0.6 + BM.easeOut(Math.min(1, k * 3)) * 0.6);
          c.translate(e.x, e.y);
          c.rotate(k * 0.8);
          c.beginPath();
          for (let a = 0; a < 8; a++) {
            const rad = a % 2 ? r * 0.36 : r, ang = (a * Math.PI) / 4 - Math.PI / 2;
            c.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
          }
          c.closePath();
          c.fill();
        } else if (e.type === 'dust') {
          c.globalAlpha = (1 - k) * 0.8;
          c.fillStyle = e.color;
          for (const s of [-1, 1]) {
            c.beginPath();
            c.arc(e.x + s * (8 + k * 26), e.y - k * 6, 5 * (1 - k), 0, Math.PI * 2);
            c.fill();
          }
        }
        c.restore();
      }
    }
  };

  // ---------- scenes ----------
  BM.scene = null;
  let trans = null;
  const IRIS = 0.26;
  BM.go = (scene, arg) => {
    if (!BM.scene) { BM.scene = scene; scene.enter && scene.enter(arg); return; }
    if (trans) return;
    trans = { t: 0, scene, arg, switched: false };
  };
  BM.transitioning = () => !!trans;

  function drawIris(c) {
    if (!trans) return;
    const max = 380;
    const r = trans.switched
      ? BM.easeOut(BM.clamp((trans.t - IRIS) / IRIS, 0, 1)) * max
      : (1 - BM.easeIn(BM.clamp(trans.t / IRIS, 0, 1))) * max;
    c.fillStyle = BM.C.ink;
    c.beginPath();
    c.rect(0, 0, BM.W, BM.H);
    c.arc(BM.W / 2, BM.H / 2, Math.max(0.1, r), 0, Math.PI * 2, true);
    c.fill();
  }

  let last = BM.perf();
  function frame() {
    const now = BM.perf();
    const dt = Math.min(0.05, now - last);
    last = now;
    if (trans) {
      trans.t += dt;
      if (!trans.switched && trans.t >= IRIS) {
        BM.scene.exit && BM.scene.exit();
        BM.fx.clear();
        BM.scene = trans.scene;
        trans.switched = true;
        BM.input.take();
        BM.scene.enter && BM.scene.enter(trans.arg);
      }
      if (trans.t >= IRIS * 2) trans = null;
    }
    const events = BM.input.take();
    for (const e of events) {
      if (e.type === 'mute') BM.audio.setMuted(!BM.audio.muted);
    }
    const scene = BM.scene;
    if (scene) {
      if (!trans) scene.update && scene.update(dt, events.filter(e => e.type !== 'mute'));
      ctx.setTransform(BM.scale, 0, 0, BM.scale, 0, 0);
      scene.draw(ctx);
      BM.fx.draw(ctx);
      if (BM.audio.muted) drawMuted(ctx);
      drawIris(ctx);
    }
    requestAnimationFrame(frame);
  }

  function drawMuted(c) {
    c.save();
    c.globalAlpha = 0.75;
    c.fillStyle = BM.C.ink;
    c.translate(BM.W - 26, 22);
    c.beginPath();
    c.moveTo(-9, -4); c.lineTo(-4, -4); c.lineTo(2, -10); c.lineTo(2, 10); c.lineTo(-4, 4); c.lineTo(-9, 4);
    c.closePath();
    c.fill();
    c.strokeStyle = BM.C.ink;
    c.lineWidth = 2.5;
    c.lineCap = 'round';
    c.beginPath(); c.moveTo(6, -5); c.lineTo(14, 5); c.moveTo(14, -5); c.lineTo(6, 5); c.stroke();
    c.restore();
  }

  BM.start = scene => {
    BM.go(scene);
    requestAnimationFrame(frame);
  };

  // ---------- saved progress ----------
  BM.save = {
    get(key, fallback) {
      try { const v = localStorage.getItem('beatmates.' + key); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem('beatmates.' + key, JSON.stringify(value)); } catch (e) { /* storage unavailable */ }
    }
  };
})();
