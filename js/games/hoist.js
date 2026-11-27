// Hoist: side on, like the fairground rail game. A bar hangs from two ropes; red winds the left rope
// (up/down) and blue the right. A ball rolls along the bar whichever way it tilts. Raise it up the
// board and drop it into the lit hole. Lift together to rise; one end higher rolls the ball the
// other way. Some boards are full of holes; on others the ball has to stay on a winding track the
// whole way up, and anything off the track drops it. Bumpers knock the ball along the bar, gusts
// blow it, and some holes slide about. Tall boards scroll as you climb.
(() => {
  const A = BM.audio;
  const COL = { wall: '#6C4A8E', wall2: '#5E3F7E', board: '#F3E3C3', board2: '#E8D3AC', hole: '#2B1E3A', plank: '#B86B2E', plank2: '#8E5424', rope: '#E2C28F', ball: '#FFFFFF', lit: '#FFD23F', dark: '#3A3150', track: '#F3E3C3' };
  const XL = 80, XR = 560, LEN = XR - XL, WIND = 130, MAXTILT = 170, BALL_R = 10, GRAV = 1700, ROLL = 0.32;

  // Levels: h is the board's height (taller boards scroll). holes [x, y, r, slide, period] (a sliding
  // hole moves `slide` px either way), targets index into holes and are lit one at a time. A board
  // with a track is dark except for the track [{ pts, w }]: the ball has to stay on it. bumpers
  // [x, y, r] knock the ball along the bar; gusts [x, y, w, h, push] blow it along.
  // A smooth curve through some points (for the winding tracks).
  const curve = (pts, n = 8) => {
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      for (let k = 0; k < n; k++) {
        const t = k / n, t2 = t * t, t3 = t2 * t;
        out.push([0, 1].map(d => Math.round(0.5 * (2 * p1[d] + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3))));
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  };
  const RED = [[320, 900], [320, 790], [220, 720], [160, 620], [230, 520], [380, 470], [460, 380], [400, 280], [260, 220], [200, 120]];
  const TEAL = [[320, 790], [440, 720], [490, 620], [420, 540], [380, 470]];
  const ORANGE = [[160, 620], [100, 540], [120, 440], [230, 390], [330, 330], [400, 280]];
  const TOUR = [[320, 880], [210, 830], [250, 750], [420, 710], [470, 640], [330, 580]];

  // Levels: h is the board's height (taller boards scroll). holes [x, y, r, slide, period] (a sliding
  // hole moves `slide` px either way), targets index into holes and are lit one at a time. A track
  // [{ pts, w }] is the only safe ground (within trackZone [top, bottom] if given; otherwise
  // everywhere above the start strip). bumpers [x, y, r] knock the ball along the bar; gusts
  // [x, y, w, h, push] blow it along. guides are the way round for each target (used by the test bot).
  const LEVELS = [
    { name: 'Carnival', par: 45, h: 380,
      holes: [[200, 220, 15], [440, 200, 15], [320, 110, 15], [320, 260, 13], [150, 130, 13], [500, 120, 13], [250, 310, 12], [400, 310, 12],
        [140, 270, 12], [500, 270, 12], [260, 170, 12], [380, 160, 12], [210, 80, 12], [440, 80, 12]], targets: [0, 1, 2] },
    { name: 'Hairpin pass', par: 70, h: 900,
      track: [{ pts: [[320, 880], [320, 800], [470, 730], [470, 650], [170, 560], [170, 480], [470, 390], [470, 310], [200, 220], [200, 150], [400, 80]], w: 70 }],
      holes: [[400, 80, 18]], targets: [0], guides: [[[320, 880], [320, 800], [470, 730], [470, 650], [170, 560], [170, 480], [470, 390], [470, 310], [200, 220], [200, 150], [400, 80]]] },
    { name: 'Pinball', par: 80, h: 760,
      holes: [[160, 640, 14], [480, 640, 14], [320, 560, 15, 130, 3.4], [220, 460, 14], [420, 460, 14], [320, 380, 15, 150, 2.6], [160, 290, 14], [480, 290, 14], [320, 200, 16], [200, 110, 16], [440, 110, 16], [320, 60, 14],
        [110, 560, 12], [530, 560, 12], [240, 690, 11], [400, 690, 11], [120, 380, 12], [520, 380, 12], [260, 250, 11], [380, 250, 11]],
      bumpers: [[320, 670, 16], [150, 520, 14], [490, 520, 14], [320, 300, 16], [260, 160, 14]],
      targets: [8, 9, 10] },
    { name: 'Metro map', par: 90, h: 920,
      track: [{ pts: curve(RED), w: 52, col: '#E63946' }, { pts: curve(TEAL), w: 50, col: '#2A9D8F' }, { pts: curve(ORANGE), w: 50, col: '#F4A261' }],
      holes: [[490, 620, 18], [120, 440, 18], [200, 120, 18]], targets: [0, 1, 2],
      guides: [curve(RED.slice(0, 2).concat(TEAL.slice(1, 3))), curve(RED.slice(0, 4).concat(ORANGE.slice(1, 3))), curve(RED)] },
    { name: 'Storm', par: 100, h: 980,
      holes: [[180, 860, 14], [460, 860, 14], [320, 780, 15, 150, 3.2], [200, 690, 14], [440, 690, 14], [320, 610, 16, 130, 2.4], [160, 520, 14], [480, 520, 14],
        [320, 440, 15, 170, 2.8], [220, 350, 14], [420, 350, 14], [320, 260, 16], [180, 170, 16], [460, 170, 16], [320, 80, 16, 120, 2],
        [110, 760, 12], [530, 760, 12], [260, 920, 11], [380, 920, 11], [100, 430, 12], [540, 430, 12]],
      gusts: [[90, 720, 460, 50, 300], [90, 560, 460, 50, -340], [90, 390, 460, 50, 360], [90, 210, 460, 50, -300]],
      bumpers: [[320, 900, 14], [320, 470, 14]],
      targets: [11, 12, 13] },
    { name: 'Grand tour', par: 120, h: 1180,
      // the climb: a field of holes, then a winding track, then bumpers and sliding holes, then the gusts
      holes: [[200, 1060, 13], [440, 1060, 13], [130, 1000, 12], [510, 1000, 12], [260, 990, 12], [380, 990, 12], [170, 930, 12], [470, 930, 12], [320, 940, 12, 70, 3],
        [210, 520, 14], [430, 520, 14], [320, 470, 15, 140, 2.6], [150, 420, 13], [490, 420, 13], [320, 380, 14],
        [180, 300, 13], [460, 300, 13], [320, 230, 14, 150, 2.8], [190, 140, 14], [450, 140, 14], [320, 70, 18]],
      track: [{ pts: curve(TOUR), w: 60 }], trackZone: [570, 900],
      bumpers: [[320, 430, 14], [140, 350, 12], [500, 350, 12]],
      gusts: [[90, 250, 460, 40, 320], [90, 170, 460, 40, -320]],
      targets: [20], guides: [[[320, 1150], [320, 900]].concat(curve(TOUR).slice(1), [[330, 560], [250, 480], [250, 350], [320, 320], [320, 70]])] }
  ];


  const segDist = (px, py, ax, ay, bx, by) => {
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
    const u = BM.clamp(((px - ax) * dx + (py - ay) * dy) / L2, 0, 1);
    return Math.hypot(px - (ax + dx * u), py - (ay + dy * u));
  };
  const top = lv => 40, bot = lv => lv.h - 30;

  // The bar's ends and the ball. Pure, so a bot can look ahead with it.
  function stepState(st, held, dt, lv, t) {
    const out = Object.assign({}, st);
    const dl = (held[0].has('down') ? 1 : 0) - (held[0].has('up') ? 1 : 0), dr = (held[1].has('down') ? 1 : 0) - (held[1].has('up') ? 1 : 0);
    out.yl = BM.clamp(st.yl + dl * WIND * dt, top(lv), bot(lv));
    out.yr = BM.clamp(st.yr + dr * WIND * dt, top(lv), bot(lv));
    // the ropes only give so much: one end can't get too far from the other
    if (out.yl - out.yr > MAXTILT) { if (dl) out.yl = out.yr + MAXTILT; else out.yr = out.yl - MAXTILT; }
    if (out.yr - out.yl > MAXTILT) { if (dr) out.yr = out.yl + MAXTILT; else out.yl = out.yr - MAXTILT; }
    const sin = (out.yr - out.yl) / Math.hypot(LEN, out.yr - out.yl);
    let v = (st.v + GRAV * sin * dt) * Math.pow(ROLL, dt);
    const b0 = ballAt(out);
    for (const [x, y, w, h, push] of lv.gusts || []) if (b0.x > x && b0.x < x + w && b0.y > y && b0.y < y + h) v += push * dt;
    out.v = v;
    out.s = st.s + out.v * dt;
    if (out.s < BALL_R) { out.s = BALL_R; out.v = -out.v * 0.3; }
    if (out.s > LEN - BALL_R) { out.s = LEN - BALL_R; out.v = -out.v * 0.3; }
    // bumpers knock the ball back the way it came
    const b = ballAt(out);
    out.bump = false;
    for (const [x, y, r] of lv.bumpers || []) {
      if (Math.hypot(b.x - x, b.y - y) < r + BALL_R && (st.bumpT == null || t - st.bumpT > 0.3)) {
        out.v = (b.x < x ? -1 : 1) * Math.max(Math.abs(out.v) * 1.1, 260);
        out.bumpT = t;
        out.bump = true;
      }
    }
    return out;
  }
  function ballAt(st) {
    const dx = LEN, dy = st.yr - st.yl, L = Math.hypot(dx, dy), u = st.s / LEN;
    const px = XL + dx * u, py = st.yl + dy * u, nx = dy / L, ny = -dx / L;
    return { x: px + nx * (BALL_R + 3), y: py + ny * (BALL_R + 3) };
  }
  function holeAt(h, t) { return h[3] ? h[0] + Math.sin((t * 2 * Math.PI) / h[4]) * h[3] : h[0]; }
  // Where the ball is now: 'ok', 'drop' (off the track or into a hole), or 'goal'.
  function judge(lv, b, t, lit) {
    for (let i = 0; i < lv.holes.length; i++) {
      const h = lv.holes[i], x = holeAt(h, t);
      if (Math.hypot(b.x - x, b.y - h[1]) < h[2] - 2) return i === lit ? 'goal' : 'drop';
    }
    const zone = lv.trackZone;
    if (lv.track && b.y < bot(lv) - 26 && (!zone || (b.y > zone[0] && b.y < zone[1]))) {
      const on = lv.track.some(tr => tr.pts.some((p, k) => k > 0 && segDist(b.x, b.y, tr.pts[k - 1][0], tr.pts[k - 1][1], p[0], p[1]) < tr.w / 2));
      if (!on) return 'drop';
    }
    return 'ok';
  }

  // ---------- drawing ----------
  function drawBoard(c, lv, lit, now, camY) {
    c.fillStyle = COL.wall;
    c.fillRect(0, 0, BM.W, BM.H);
    c.fillStyle = COL.wall2;
    for (let x = 0; x < BM.W; x += 32) c.fillRect(x, 0, 16, BM.H);
    c.save();
    c.translate(0, -camY);
    const bx = XL - 30, bw = LEN + 60;
    const zone = lv.trackZone;
    c.fillStyle = lv.track && !zone ? COL.dark : COL.board;
    BM.rr(c, bx, 30, bw, lv.h - 30, 14);
    c.fill();
    if (!lv.track || zone) { c.fillStyle = COL.board2; for (let y = 44; y < lv.h; y += 24) c.fillRect(bx, y, bw, 2); }
    if (zone) { c.fillStyle = COL.dark; c.fillRect(bx, zone[0], bw, zone[1] - zone[0]); }
    if (lv.track) {
      // the track, and the safe strip at the bottom where each ball starts
      c.fillStyle = COL.track;
      if (!zone) c.fillRect(bx, bot(lv) - 26, bw, lv.h - bot(lv) + 26);
      for (const tr of lv.track) {
        c.strokeStyle = tr.col ? tr.col : COL.track;
        c.lineWidth = tr.w;
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.beginPath();
        tr.pts.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y)));
        c.stroke();
        if (tr.col) {
          c.strokeStyle = 'rgba(255,255,255,0.35)';
          c.lineWidth = tr.w - 18;
          c.stroke();
        }
      }
    }
    for (const [x, y, w, h, push] of lv.gusts || []) {
      c.fillStyle = 'rgba(160,210,255,0.22)';
      c.fillRect(x, y, w, h);
      c.strokeStyle = 'rgba(255,255,255,0.6)';
      c.lineWidth = 2;
      for (let i = 0; i < 5; i++) {
        const k = ((now * Math.abs(push) * 0.6 + i * 97) % w), xx = push > 0 ? x + k : x + w - k;
        c.beginPath(); c.moveTo(xx, y + 10 + i * 8); c.lineTo(xx + Math.sign(push) * 22, y + 10 + i * 8); c.stroke();
      }
    }
    for (const [x, y, r] of lv.bumpers || []) {
      c.fillStyle = '#FF6FB5';
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#FFFFFF';
      c.beginPath(); c.arc(x, y, r * 0.45, 0, Math.PI * 2); c.fill();
    }
    lv.holes.forEach((h, i) => {
      const x = holeAt(h, now), y = h[1], r = h[2];
      if (h[3]) {
        c.strokeStyle = 'rgba(0,0,0,0.15)'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(h[0] - h[3], y); c.lineTo(h[0] + h[3], y); c.stroke();
      }
      if (i === lit) {
        c.fillStyle = `rgba(255,210,63,${0.35 + 0.2 * Math.sin(now * 6)})`;
        c.beginPath(); c.arc(x, y, r + 9, 0, Math.PI * 2); c.fill();
      }
      c.fillStyle = COL.hole;
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
      if (i === lit) { c.strokeStyle = COL.lit; c.lineWidth = 3; c.beginPath(); c.arc(x, y, r + 3, 0, Math.PI * 2); c.stroke(); }
    });
    c.restore();
  }
  function drawRig(c, st, ball, camY, o = {}) {
    c.save();
    c.translate(0, -camY);
    c.strokeStyle = COL.rope;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(XL, camY); c.lineTo(XL, st.yl);
    c.moveTo(XR, camY); c.lineTo(XR, st.yr);
    c.stroke();
    c.strokeStyle = COL.plank2;
    c.lineWidth = 12;
    c.lineCap = 'round';
    c.beginPath(); c.moveTo(XL, st.yl); c.lineTo(XR, st.yr); c.stroke();
    c.strokeStyle = COL.plank;
    c.lineWidth = 7;
    c.beginPath(); c.moveTo(XL, st.yl); c.lineTo(XR, st.yr); c.stroke();
    // the halves ride along at their ends of the bar
    BM.drawHalfMark(c, 0, XL - 26, st.yl, 14);
    BM.drawHalfMark(c, 1, XR + 26, st.yr, 14);
    if (ball && !o.noBall) {
      const k = o.ballK == null ? 1 : o.ballK;
      c.fillStyle = COL.ball;
      c.beginPath(); c.arc(ball.x, ball.y, BALL_R * k, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(27,27,47,0.12)';
      c.beginPath(); c.arc(ball.x + 3, ball.y + 3, BALL_R * 0.55 * k, 0, Math.PI * 2); c.fill();
    }
    c.restore();
  }

  // ---------- title card with levels ----------
  BM.scenes.hoistCard = BM.makeLevelCard({
    id: 'hoist', title: 'Hoist', light: true, names: LEVELS.map(l => l.name),
    game: () => BM.scenes.hoist,
    drawBg(c) { c.fillStyle = COL.wall; c.fillRect(0, 0, BM.W, BM.H); c.fillStyle = COL.wall2; for (let x = 0; x < BM.W; x += 32) c.fillRect(x, 0, 16, BM.H); },
    drawTeach(c, now) {
      const y = 60, lt = { color: 'rgba(255,255,255,0.85)', size: 14 };
      [150, 320, 490].forEach(x => { c.fillStyle = 'rgba(255,255,255,0.14)'; BM.rr(c, x - 75, y, 150, 140, 18); c.fill(); });
      const k = Math.sin(now * 1.4);
      const mini = (cx, yl, yr, bx) => {
        c.strokeStyle = COL.plank; c.lineWidth = 6; c.lineCap = 'round';
        c.beginPath(); c.moveTo(cx - 50, yl); c.lineTo(cx + 50, yr); c.stroke();
        c.strokeStyle = COL.rope; c.lineWidth = 2;
        c.beginPath(); c.moveTo(cx - 50, y + 16); c.lineTo(cx - 50, yl); c.moveTo(cx + 50, y + 16); c.lineTo(cx + 50, yr); c.stroke();
        if (bx != null) { const u = (bx + 50) / 100; c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(cx + bx, BM.lerp(yl, yr, u) - 8, 6, 0, Math.PI * 2); c.fill(); }
      };
      mini(150, y + 70 - k * 14, y + 70 + k * 14, -k * 30);
      BM.drawPlayerKey(c, 0, k > 0 ? 'up' : 'down', 100, y + 104, 20);
      BM.drawPlayerKey(c, 1, k > 0 ? 'down' : 'up', 200, y + 104, 20);
      BM.caption(c, 'Each winds one end', 150, y + 130, lt);
      const up = (now * 0.4) % 1;
      mini(320, y + 96 - up * 50, y + 96 - up * 50, 0);
      BM.drawPlayerKey(c, 0, 'up', 300, y + 112, 18, { down: true });
      BM.drawPlayerKey(c, 1, 'up', 340, y + 112, 18, { down: true });
      BM.caption(c, 'Together to rise', 320, y + 130, lt);
      // a winding track: stay on it
      c.strokeStyle = COL.track; c.lineWidth = 16; c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(490, y + 110); c.lineTo(520, y + 86); c.lineTo(460, y + 60); c.lineTo(510, y + 34); c.stroke();
      c.strokeStyle = COL.lit; c.lineWidth = 3;
      c.beginPath(); c.arc(510, y + 30, 9, 0, Math.PI * 2); c.stroke();
      BM.caption(c, 'Lit hole, or stay on track', 490, y + 130, lt);
      BM.caption(c, 'Tip one end up to roll the ball the other way.', 320, 214, { color: 'rgba(255,255,255,0.85)', size: 13 });
    }
  });

  // ---------- the game ----------
  BM.scenes.hoist = Object.assign({
    id: 'hoist', levelCount: LEVELS.length,
    get card() { return BM.scenes.hoistCard; },
    enter(arg) {
      this.handle = A.play(BM.songs.lake);
      this.initPause();
      this.startLevel(arg && arg.level != null ? arg.level : 0);
    },
    exit() { this.endPause(); A.stop(); },
    onAudio() { if (!this.handle) this.handle = A.play(BM.songs.lake); },

    loadLevel(i) {
      this.lv = LEVELS[i];
      this.ti = 0;
      this.drops = 0;
      this.clock = 0;
      this.camY = Math.max(0, this.lv.h - BM.H);
      this.newBall();
    },
    newBall() {
      this.st = { yl: bot(this.lv), yr: bot(this.lv), s: LEN / 2, v: 0 };
      this.lower = null;
      this.fall = null;
      this.ballT = BM.perf();
    },

    update(dt, events) {
      const now = BM.perf();
      if (this.updatePaused(events, now)) return;
      if (this.commonInput(events)) return;
      dt = Math.min(dt, 1 / 30);
      if (!this.stepFlow(dt)) return;
      this.clock += dt;
      const lv = this.lv;
      // the camera follows the bar up a tall board
      const want = BM.clamp((this.st.yl + this.st.yr) / 2 - 220, 0, Math.max(0, lv.h - BM.H));
      this.camY = BM.lerp(this.camY, want, 1 - Math.exp(-dt * 4));
      if (this.fall) {
        if (now - this.fall.t >= 0.5) {
          if (this.fall.good) {
            this.ti++;
            if (this.ti >= lv.targets.length) { this.clearLevel(); this.fall = null; return; }
          }
          this.lower = { t: now, yl: this.st.yl, yr: this.st.yr };
          this.fall = null;
        }
        return;
      }
      if (this.lower) {
        const k = BM.clamp((now - this.lower.t) / 0.9, 0, 1);
        this.st.yl = BM.lerp(this.lower.yl, bot(lv), BM.easeInOut(k));
        this.st.yr = BM.lerp(this.lower.yr, bot(lv), BM.easeInOut(k));
        if (k >= 1) this.newBall();
        return;
      }
      const prev = this.st;
      this.st = stepState(this.st, BM.input.held, dt, lv, this.clock);
      if (this.st.bump) A.tone(A.ctx.currentTime, 700, 0.12, { type: 'square', vol: 0.06, glide: 1100, bus: 'sfx', filter: 2600 });
      if (Math.abs(this.st.yl - prev.yl) + Math.abs(this.st.yr - prev.yr) > 0 && Math.floor(now * 8) !== Math.floor((now - dt) * 8)) A.wood(A.ctx.currentTime, 1500, 0.04, 'sfx');
      const b = ballAt(this.st), lit = lv.targets[this.ti], res = judge(lv, b, this.clock, lit);
      if (res !== 'ok') {
        const good = res === 'goal', h = lv.holes[lit];
        this.fall = { t: now, good, x: good ? holeAt(h, this.clock) : b.x, y: good ? h[1] : b.y + 30 };
        const t = A.ctx.currentTime;
        if (good) {
          [72, 76, 79, 84].forEach((m, k) => A.pluck(t + k * 0.06, m, 0.3, 0.1, 'triangle', 'sfx'));
          BM.fx.add({ type: 'ring', x: this.fall.x, y: this.fall.y - this.camY, r0: h[2], r1: h[2] + 40, dur: 0.45, w: 5 });
        } else {
          this.drops++;
          A.tone(t, 300, 0.4, { type: 'sine', vol: 0.3, glide: 90, bus: 'sfx' });
        }
      }
    },

    finish() {
      const score = BM.roomScore(this.time, this.lv.par, this.drops, 0.12);
      this.toResults(score, [{ icon: 'time', text: BM.fmtTime(this.time) }, { icon: 'oops', text: String(this.drops) }]);
    },

    draw(c) {
      const now = BM.perf(), lv = this.lv;
      const lit = this.fall && this.fall.good ? -1 : lv.targets[this.ti];
      drawBoard(c, lv, lit, this.clock, this.camY);
      let ball = ballAt(this.st);
      const o = {};
      if (this.fall) {
        const k = BM.clamp((now - this.fall.t) / 0.4, 0, 1);
        ball = { x: BM.lerp(ball.x, this.fall.x, k), y: BM.lerp(ball.y, this.fall.y, k) };
        o.ballK = 1 - k;
      }
      if (this.lower) o.noBall = true;
      else if (!this.fall) o.ballK = BM.clamp((now - this.ballT) / 0.25, 0, 1);
      drawRig(c, this.st, ball, this.camY, o);
      // how far up a tall board you are
      if (lv.h > BM.H) {
        c.fillStyle = 'rgba(255,255,255,0.25)';
        BM.rr(c, 626, 50, 6, 290, 3); c.fill();
        c.fillStyle = BM.C.gold;
        const u = ((this.st.yl + this.st.yr) / 2 - top(lv)) / (bot(lv) - top(lv));
        c.beginPath(); c.arc(629, 50 + u * 290, 6, 0, Math.PI * 2); c.fill();
      }
      const n = lv.targets.length;
      for (let k = 0; k < n; k++) {
        c.fillStyle = k < this.ti ? BM.C.gold : 'rgba(255,255,255,0.35)';
        c.beginPath();
        c.arc(124 + k * 14, 19, 5, 0, Math.PI * 2);
        c.fill();
      }
      BM.drawLevelHud(c, { level: this.level, time: this.time, icon: 'oops', slips: this.drops });
      this.drawFlow(c);
      if (this.paused) this.drawPause(c, now);
    }
  }, BM.Pausable, BM.LevelGame);

  BM.hoistData = { LEVELS, stepState, ballAt, judge, holeAt, XL, XR, BALL_R, top, bot };
})();
