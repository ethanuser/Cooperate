// Lantern Lake: the night of the lantern festival. Paper lanterns are set adrift to float across the
// lake to the far shore, and the glooms come out of the dark to snuff them. The Halves' little round
// boat keeps them company: red sits in the bow and rows (up/down to row, left/right to turn), blue sits
// in the stern with the boat's own lantern (left/right to aim, up to throw light). That lantern faces
// backwards, so you fight by rowing and shooting behind you, and when the boat turns, blue's aim turns
// with it. Popped glooms leave fireflies; only the boat can gather them, and one firefly relights a
// snuffed lantern if you row up to it. Shelled glooms turn slowly and only take hits from the side or
// back. Both press down together to set off a flare (3 fireflies). Each night more lanterns go out;
// on the last, the Moon gloom comes for them.
(() => {
  const A = BM.audio;
  const COL = { lake: '#1E2A5A', lake2: '#24336B', shore: '#141A38', pad: '#3E8E5A', pad2: '#2F7449', boat: '#9C6B3F', boat2: '#7A522F', light: '#FFE9A8', gloom: '#0B0B18' };
  const BOAT_R = 22, THRUST = 230, DRAG = 1.7, TURN = 2.7, AIM = 3.0, AIM_MAX = 1.6, SHOT_SPEED = 340, SHOT_LIFE = 1.0, COOLDOWN = 0.26, SHIELD = 1.0;
  const KINDS = {
    wisp: { r: 10, hp: 1, speed: 58, turn: 2.4 },
    blob: { r: 18, hp: 3, speed: 30, turn: 1.4 },
    shell: { r: 16, hp: 2, speed: 36, turn: 0.55, shield: true },
    murk: { r: 40, hp: 16, speed: 18, turn: 0.4, shield: true, boss: true }
  };

  // Waves: [seconds into the level, kind, where it comes from (0 to 1 round the edge)].
  // Nights: lanterns [seconds in, height] are set adrift from the left; waves [seconds in, kind,
  // where round the edge (0 to 1)]; pads are lily pads; fog hides all but what's lit.
  const LEVELS = [
    { name: 'First lanterns', pads: [[200, 120, 26], [460, 270, 30]],
      lanterns: [[1, 150], [4, 240], [8, 190], [12, 120], [16, 280], [20, 200]],
      waves: [[3, 'wisp', 0.1], [6, 'wisp', 0.4], [9, 'wisp', 0.7], [12, 'blob', 0.25], [15, 'wisp', 0.9], [17, 'wisp', 0.55], [21, 'blob', 0.6], [24, 'wisp', 0.05], [26, 'wisp', 0.35]] },
    { name: 'River bend', pads: [[160, 260, 28], [330, 110, 24], [500, 230, 30], [260, 190, 18]],
      lanterns: [[1, 120], [3, 300], [6, 200], [9, 150], [12, 260], [15, 110], [18, 220], [21, 300]],
      waves: [[2, 'wisp', 0.0], [3, 'wisp', 0.5], [6, 'blob', 0.25], [9, 'shell', 0.75], [12, 'blob', 0.5], [14, 'wisp', 0.9], [15, 'wisp', 0.1], [19, 'shell', 0.4], [22, 'blob', 0.0], [25, 'wisp', 0.3], [26, 'wisp', 0.6]] },
    { name: 'Fog', fog: true, pads: [[150, 110, 24], [490, 110, 24], [150, 260, 24], [490, 260, 24]],
      lanterns: [[1, 190], [4, 120], [7, 270], [10, 200], [13, 140], [16, 250], [19, 180], [22, 220]],
      waves: [[2, 'wisp', 0.1], [4, 'shell', 0.6], [7, 'wisp', 0.35], [9, 'shell', 0.85], [12, 'blob', 0.5], [14, 'wisp', 0.05], [16, 'shell', 0.3], [19, 'wisp', 0.7], [21, 'blob', 0.95], [24, 'shell', 0.55]] },
    { name: 'Fireworks', fireworks: true, pads: [[120, 180, 30], [260, 90, 22], [260, 290, 22], [400, 180, 26], [540, 100, 24], [540, 280, 24]],
      lanterns: [[1, 140], [2.5, 240], [5, 190], [7, 290], [9, 110], [11, 210], [13, 160], [15, 260], [17, 200], [19, 130]],
      waves: [[3, 'wisp', 0.0], [3.5, 'wisp', 0.5], [4, 'wisp', 0.25], [8, 'shell', 0.75], [9, 'shell', 0.25], [13, 'blob', 0.5], [14, 'wisp', 0.9], [15, 'wisp', 0.1],
        [19, 'shell', 0.4], [20, 'shell', 0.6], [21, 'shell', 0.85], [25, 'blob', 0.0], [26, 'blob', 0.5], [30, 'wisp', 0.3], [30.5, 'wisp', 0.35], [31, 'wisp', 0.4], [31.5, 'wisp', 0.45]] },
    // the last night has it all: fog over the water, fireworks going up, pads to steer round, and the big gloom
    { name: 'Moon gloom', fog: true, fireworks: true, pads: [[140, 90, 20], [500, 290, 20], [320, 300, 22], [330, 70, 18]],
      lanterns: [[1, 120], [3, 280], [6, 200], [9, 140], [12, 260], [15, 190], [18, 120], [21, 280], [24, 200], [27, 160]],
      waves: [[2, 'blob', 0.15], [3, 'wisp', 0.65], [5, 'shell', 0.4], [9, 'murk', 0.0], [14, 'wisp', 0.3], [15, 'wisp', 0.8], [20, 'shell', 0.55], [23, 'blob', 0.9], [26, 'blob', 0.2], [28, 'shell', 0.7]] }
  ];


  // A point on the lake's edge, going round from the top-left.
  function edgePoint(u) {
    const per = 2 * (BM.W + BM.H), d = (u % 1) * per;
    if (d < BM.W) return { x: d, y: -30 };
    if (d < BM.W + BM.H) return { x: BM.W + 30, y: d - BM.W };
    if (d < 2 * BM.W + BM.H) return { x: BM.W - (d - BM.W - BM.H), y: BM.H + 30 };
    return { x: -30, y: BM.H - (d - 2 * BM.W - BM.H) };
  }

  // ---------- drawing ----------
  function drawLake(c, now, pads) {
    c.fillStyle = COL.lake;
    c.fillRect(0, 0, BM.W, BM.H);
    c.strokeStyle = COL.lake2;
    c.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const x = (i * 97 + now * 6) % (BM.W + 60) - 30, y = 30 + ((i * 53) % 300);
      c.beginPath();
      c.moveTo(x, y); c.quadraticCurveTo(x + 10, y - 4, x + 20, y);
      c.stroke();
    }
    for (const [x, y, r] of pads || []) {
      c.fillStyle = COL.pad;
      c.beginPath();
      c.moveTo(x, y);
      c.arc(x, y, r, 0.4, Math.PI * 2 - 0.1);
      c.closePath();
      c.fill();
      c.fillStyle = COL.pad2;
      c.beginPath();
      c.arc(x - r * 0.2, y + r * 0.2, r * 0.35, 0, Math.PI * 2);
      c.fill();
    }
    // dark shore all round
    c.strokeStyle = COL.shore;
    c.lineWidth = 16;
    c.strokeRect(0, 0, BM.W, BM.H);
  }

  // The boat from above: red rowing in the bow, blue in the stern with the lantern facing back.
  function drawBoat(c, x, y, th, aim, row, o = {}) {
    c.save();
    c.translate(x, y);
    c.rotate(th);
    // light cone where the lantern points
    c.save();
    c.rotate(Math.PI + aim);
    const g = c.createRadialGradient(BOAT_R, 0, 4, BOAT_R, 0, 110);
    g.addColorStop(0, 'rgba(255,233,168,0.35)');
    g.addColorStop(1, 'rgba(255,233,168,0)');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(BOAT_R - 4, 0);
    c.arc(BOAT_R - 4, 0, 110, -0.28, 0.28);
    c.closePath();
    c.fill();
    c.restore();
    // oars
    c.strokeStyle = COL.boat2;
    c.lineWidth = 4;
    c.lineCap = 'round';
    const sweep = Math.sin(row) * 0.5;
    [-1, 1].forEach(s => {
      c.beginPath();
      c.moveTo(6, s * 16);
      c.lineTo(6 - Math.cos(sweep) * 18, s * (30 + Math.sin(sweep) * 4));
      c.stroke();
    });
    c.fillStyle = COL.boat2;
    c.beginPath();
    c.arc(0, 0, BOAT_R + 3, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = COL.boat;
    c.beginPath();
    c.arc(0, 0, BOAT_R, 0, Math.PI * 2);
    c.fill();
    // red in the bow, blue in the stern facing back along the lantern
    c.save();
    c.rotate(Math.PI / 2);
    BM.drawHalfMark(c, 0, 0, -9, 11);
    c.restore();
    c.save();
    c.rotate(Math.PI + aim);
    BM.drawHalfMark(c, 1, 4, 0, 11);
    c.strokeStyle = BM.C.ink;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(8, 0); c.lineTo(BOAT_R + 6, 0);
    c.stroke();
    c.fillStyle = o.flash ? '#FFFFFF' : COL.light;
    c.beginPath();
    c.arc(BOAT_R + 8, 0, 5, 0, Math.PI * 2);
    c.fill();
    c.restore();
    c.restore();
  }

  // A paper festival lantern on a little float; dark once snuffed.
  function drawPaperLantern(c, L, now, s = 1) {
    c.save();
    c.translate(L.x, L.y);
    c.scale(s, s);
    if (L.on) {
      const g = c.createRadialGradient(0, 0, 2, 0, 0, 34);
      g.addColorStop(0, 'rgba(255,200,120,0.45)');
      g.addColorStop(1, 'rgba(255,200,120,0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(0, 0, 34, 0, Math.PI * 2); c.fill();
    }
    c.fillStyle = '#7A522F';
    c.fillRect(-11, 8, 22, 5);
    c.fillStyle = L.on ? '#FF8C42' : '#4A4A63';
    BM.rr(c, -8, -10, 16, 18, 4); c.fill();
    c.fillStyle = L.on ? '#FFE0A8' : '#2E2E44';
    c.fillRect(-4, -6, 8, 10);
    c.restore();
  }

  function drawGloom(c, g, now) {
    const k = KINDS[g.kind], r = k.r * (1 + Math.sin(now * 4 + g.ph) * 0.05);
    c.save();
    c.translate(g.x, g.y);
    c.fillStyle = COL.gloom;
    c.beginPath();
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * Math.PI * 2, rr = r * (1 + Math.sin(a * 3 + now * 3 + g.ph) * 0.08);
      c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    c.closePath();
    c.fill();
    if (k.shield) {
      // a pale shell on the side facing the boat
      c.strokeStyle = '#9AA4D8';
      c.lineWidth = k.boss ? 7 : 4;
      c.beginPath();
      c.arc(0, 0, r + 3, g.face - SHIELD, g.face + SHIELD);
      c.stroke();
    }
    const ex = Math.cos(g.face) * r * 0.35, ey = Math.sin(g.face) * r * 0.35;
    c.fillStyle = now - g.hitT < 0.12 ? '#FFE9A8' : '#FFFFFF';
    const px = -Math.sin(g.face) * r * 0.22, py = Math.cos(g.face) * r * 0.22, er = Math.max(2, r * 0.12);
    c.beginPath();
    c.arc(ex + px, ey + py, er, 0, Math.PI * 2);
    c.arc(ex - px, ey - py, er, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  // ---------- title card with levels ----------
  BM.scenes.lanternCard = BM.makeLevelCard({
    id: 'lantern', title: 'Lantern Lake', light: true, names: LEVELS.map(l => l.name),
    game: () => BM.scenes.lantern,
    drawBg(c, now) { drawLake(c, now, []); },
    drawTeach(c, now) {
      const y = 60, cx = [150, 320, 490];
      cx.forEach(x => { c.fillStyle = 'rgba(255,255,255,0.12)'; BM.rr(c, x - 75, y, 150, 140, 18); c.fill(); });
      const lt = { color: 'rgba(255,255,255,0.85)', size: 14 };
      // 1: red rows
      drawBoat(c, 150, y + 50, -Math.PI / 2 + Math.sin(now) * 0.4, 0, now * 6);
      BM.drawCluster(c, 0, 150, y + 104, 10, { hi: 'all' });
      BM.caption(c, 'Red rows and steers', 150, y + 130, lt);
      // 2: blue aims the lantern, which points back over the stern
      const aim = Math.sin(now * 1.3) * 1.2;
      drawBoat(c, 320, y + 40, -Math.PI / 2, aim, 0);
      BM.drawCluster(c, 1, 320, y + 104, 10, { hi: 'all' });
      BM.caption(c, 'Blue shoots behind', 320, y + 130, lt);
      // 3: shells only from behind
      const u = (now * 0.5) % 1;
      drawPaperLantern(c, { x: 460, y: y + 60, on: u < 0.7, ph: 0 }, now, 1.2);
      drawGloom(c, { kind: 'wisp', x: 540 - u * 70, y: y + 58, face: Math.PI, ph: 0, hitT: -9 }, now);
      BM.caption(c, 'Guard the lanterns', 490, y + 130, lt);
      BM.caption(c, 'A firefly relights a lantern. Shells: hit them from behind.', 320, 214, { color: 'rgba(255,255,255,0.85)', size: 13 });
    }
  });

  // ---------- the game ----------
  BM.scenes.lantern = Object.assign({
    id: 'lantern', levelCount: LEVELS.length,
    get card() { return BM.scenes.lanternCard; },
    enter(arg) {
      this.handle = A.play(BM.songs.lake);
      this.initPause();
      this.hfFlare = new BM.HighFive(0.2);
      this.startLevel(arg && arg.level != null ? arg.level : 0);
    },
    exit() { this.endPause(); A.stop(); },
    onAudio() { if (!this.handle) this.handle = A.play(BM.songs.lake); },

    loadLevel(i) {
      this.lv = LEVELS[i];
      this.boat = { x: 320, y: 190, vx: 0, vy: 0, th: -Math.PI / 2, aim: 0, row: 0 };
      this.shots = [];
      this.glooms = [];
      this.flies = [];
      this.lights = 5;
      this.flyCount = 0;
      this.flyTotal = 0;
      this.spawned = 0;
      this.cool = 0;
      this.hurtT = -9;
      this.flareT = -9;
      this.lanterns = [];
      this.lit = 0;
      this.saved = 0;
      this.sparks = [];
    },

    spawn(kind, u) {
      const p = edgePoint(u);
      this.glooms.push({ kind, x: p.x, y: p.y, hp: KINDS[kind].hp, face: 0, ph: Math.random() * 6, hitT: -9, spawnT: 0 });
    },

    pop(g, now) {
      const k = KINDS[g.kind];
      const n = k.boss ? 6 : k.r > 15 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        this.flies.push({ x: g.x + (Math.random() - 0.5) * k.r, y: g.y + (Math.random() - 0.5) * k.r, ph: Math.random() * 6, t: now });
        this.flyTotal++;
      }
      if (g.kind === 'blob') for (let i = 0; i < 2; i++) this.glooms.push({ kind: 'wisp', x: g.x + (i ? 12 : -12), y: g.y, hp: 1, face: 0, ph: Math.random() * 6, hitT: -9 });
      BM.fx.add({ type: 'ring', x: g.x, y: g.y, r0: k.r * 0.5, r1: k.r * 2.2, dur: 0.35, w: 4 });
      [79, 84].forEach((m, i) => A.pluck(A.ctx.currentTime + i * 0.05, m, 0.2, 0.08, 'sine', 'sfx'));
    },

    update(dt, events) {
      const now = BM.perf();
      if (this.updatePaused(events, now)) return;
      if (this.commonInput(events)) return;
      dt = Math.min(dt, 1 / 30);
      if (!this.stepFlow(dt)) return;
      const b = this.boat, h0 = BM.input.held[0], h1 = BM.input.held[1];

      // flare: both press down together
      for (const e of events) {
        if (e.type === 'press' && e.dir === 'down' && this.hfFlare.press(e.p, e.perf) && this.flyCount >= 3) {
          this.flyCount -= 3;
          this.flareT = now;
          BM.fx.add({ type: 'ring', x: b.x, y: b.y, r0: 20, r1: 150, dur: 0.5, w: 10 });
          A.tone(A.ctx.currentTime, 400, 0.6, { type: 'sine', vol: 0.3, glide: 1400, glideTime: 0.4, bus: 'sfx' });
          for (const g of this.glooms) if (Math.hypot(g.x - b.x, g.y - b.y) < 150) { g.hp -= KINDS[g.kind].boss ? 4 : 99; g.hitT = now; }
        }
      }

      // red: row and steer
      const fwd = (h0.has('up') ? 1 : 0) - (h0.has('down') ? 0.6 : 0);
      const turn = (h0.has('right') ? 1 : 0) - (h0.has('left') ? 1 : 0);
      b.th += turn * TURN * dt;
      b.vx += Math.cos(b.th) * fwd * THRUST * dt;
      b.vy += Math.sin(b.th) * fwd * THRUST * dt;
      b.vx -= b.vx * DRAG * dt;
      b.vy -= b.vy * DRAG * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (fwd || turn) b.row += dt * 8;
      // stay on the water, off the lily pads
      const edge = BOAT_R + 10;
      if (b.x < edge || b.x > BM.W - edge) { b.x = BM.clamp(b.x, edge, BM.W - edge); b.vx *= -0.4; }
      if (b.y < edge || b.y > BM.H - edge) { b.y = BM.clamp(b.y, edge, BM.H - edge); b.vy *= -0.4; }
      for (const [px, py, pr] of this.lv.pads) {
        const dx = b.x - px, dy = b.y - py, d = Math.hypot(dx, dy);
        if (d < pr + BOAT_R) {
          b.x = px + (dx / d) * (pr + BOAT_R); b.y = py + (dy / d) * (pr + BOAT_R);
          const vn = (b.vx * dx + b.vy * dy) / d;
          if (vn < 0) { b.vx -= (1.4 * vn * dx) / d; b.vy -= (1.4 * vn * dy) / d; }
        }
      }

      // blue: aim (relative to the boat, can't point backwards) and throw light
      const aimDir = (h1.has('right') ? 1 : 0) - (h1.has('left') ? 1 : 0);
      b.aim = BM.clamp(b.aim + aimDir * AIM * dt, -AIM_MAX, AIM_MAX);
      this.cool -= dt;
      if (h1.has('up') && this.cool <= 0) {
        this.cool = COOLDOWN;
        const a = b.th + Math.PI + b.aim, sx = b.x + Math.cos(a) * (BOAT_R + 8), sy = b.y + Math.sin(a) * (BOAT_R + 8);
        this.shots.push({ x: sx, y: sy, vx: Math.cos(a) * SHOT_SPEED + b.vx * 0.5, vy: Math.sin(a) * SHOT_SPEED + b.vy * 0.5, t: now });
        A.tone(A.ctx.currentTime, 880, 0.08, { type: 'sine', vol: 0.06, glide: 1320, bus: 'sfx' });
      }

      // waves
      const waves = this.lv.waves;
      while (this.spawned < waves.length && this.time >= waves[this.spawned][0]) {
        const [, kind, u] = waves[this.spawned++];
        this.spawn(kind, u);
      }

      // lanterns drift across to the far shore
      const lvl = this.lv;
      while (this.lit < lvl.lanterns.length && this.time >= lvl.lanterns[this.lit][0]) {
        this.lanterns.push({ x: -16, y: lvl.lanterns[this.lit][1], y0: lvl.lanterns[this.lit][1], on: true, ph: Math.random() * 6 });
        this.lit++;
      }
      for (const L of this.lanterns) {
        L.x += 20 * dt;
        L.y = L.y0 + Math.sin(now * 0.8 + L.ph) * 10;
        // one firefly relights a snuffed lantern, if the boat comes alongside
        if (!L.on && this.flyCount > 0 && Math.hypot(L.x - b.x, L.y - b.y) < BOAT_R + 14) {
          L.on = true;
          this.flyCount--;
          [76, 83, 88].forEach((m, i) => A.pluck(A.ctx.currentTime + i * 0.05, m, 0.2, 0.08, 'triangle', 'sfx'));
        }
        if (L.x > BM.W + 16 && !L.gone) { L.gone = true; if (L.on) { this.saved++; A.pluck(A.ctx.currentTime, 84, 0.3, 0.1, 'sine', 'sfx'); } }
      }
      this.lanterns = this.lanterns.filter(L => !L.gone);

      // glooms go for the nearest lit lantern (or the boat, if it's closer); the boss calls wisps
      for (const g of this.glooms) {
        const k = KINDS[g.kind];
        let tx = b.x, ty = b.y, best = Math.hypot(b.x - g.x, b.y - g.y) * 1.3;
        for (const L of this.lanterns) { const q = Math.hypot(L.x - g.x, L.y - g.y); if (L.on && q < best) { best = q; tx = L.x; ty = L.y; } }
        for (const L of this.lanterns) if (L.on && Math.hypot(L.x - g.x, L.y - g.y) < k.r + 10) {
          L.on = false;
          A.noiseHit(A.ctx.currentTime, 0.2, { vol: 0.2, type: 'lowpass', freq: 500, bus: 'sfx' });
        }
        const dx = b.x - g.x, dy = b.y - g.y, d = Math.hypot(dx, dy) || 1;
        const want = Math.atan2(ty - g.y, tx - g.x);
        let da = want - g.face;
        while (da > Math.PI) da -= Math.PI * 2;
        while (da < -Math.PI) da += Math.PI * 2;
        g.face += BM.clamp(da, -k.turn * dt, k.turn * dt);
        g.x += Math.cos(g.face) * k.speed * dt;
        g.y += Math.sin(g.face) * k.speed * dt;
        if (k.boss && now - (g.callT || 0) > 5) {
          g.callT = now;
          this.glooms.push({ kind: 'wisp', x: g.x, y: g.y, hp: 1, face: g.face + Math.PI, ph: 0, hitT: -9 });
        }
        if (d < k.r + BOAT_R && now - this.hurtT > 1.2) {
          this.hurtT = now;
          this.lights--;
          g.hp = k.boss ? g.hp : 0;
          b.vx -= (dx / d) * 120; b.vy -= (dy / d) * 120;
          A.noiseHit(A.ctx.currentTime, 0.3, { vol: 0.3, type: 'lowpass', freq: 400, bus: 'sfx' });
          A.tone(A.ctx.currentTime, 200, 0.4, { type: 'sine', vol: 0.3, glide: 70, bus: 'sfx' });
        }
      }

      // light shots: a shelled gloom only takes hits from the side or behind
      for (const s of this.shots) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        for (const g of this.glooms) {
          const k = KINDS[g.kind];
          if (g.hp <= 0 || Math.hypot(s.x - g.x, s.y - g.y) > k.r + 4) continue;
          s.dead = true;
          let blocked = false;
          if (k.shield) {
            let da = Math.atan2(s.y - g.y, s.x - g.x) - g.face;
            while (da > Math.PI) da -= Math.PI * 2;
            while (da < -Math.PI) da += Math.PI * 2;
            blocked = Math.abs(da) < SHIELD;
          }
          if (blocked) {
            A.wood(A.ctx.currentTime, 2200, 0.12, 'sfx');
            BM.fx.add({ type: 'spark', x: s.x, y: s.y, r: 6, dur: 0.2 });
          } else {
            g.hp--;
            g.hitT = now;
            // knocked back a little, so you can see it land
            const kd = Math.hypot(s.vx, s.vy) || 1;
            g.x += (s.vx / kd) * (k.boss ? 5 : 3);
            g.y += (s.vy / kd) * (k.boss ? 5 : 3);
            A.tone(A.ctx.currentTime, k.boss ? 300 : 500, 0.08, { type: 'triangle', vol: 0.12, glide: k.boss ? 200 : 400, bus: 'sfx' });
          }
          break;
        }
      }
      this.shots = this.shots.filter(s => !s.dead && now - s.t < SHOT_LIFE);
      for (const g of this.glooms) if (g.hp <= 0 && !g.gone) { g.gone = true; this.pop(g, now); }
      this.glooms = this.glooms.filter(g => !g.gone);

      // fireflies: only the boat (the rower) picks them up
      for (const f of this.flies) {
        f.x += Math.sin(now * 2 + f.ph) * 10 * dt;
        f.y += Math.cos(now * 1.7 + f.ph) * 10 * dt;
        if (Math.hypot(f.x - b.x, f.y - b.y) < BOAT_R + 10) {
          f.got = true;
          this.flyCount++;
          this.flyGot = (this.flyGot || 0) + 1;
          A.pluck(A.ctx.currentTime, 88, 0.15, 0.06, 'sine', 'sfx');
        }
      }
      this.flies = this.flies.filter(f => !f.got);

      if (this.lights <= 0) { this.done = true; this.finish(true); return; }
      if (this.spawned >= waves.length && !this.glooms.length && this.lit >= lvl.lanterns.length && !this.lanterns.length) this.clearLevel();
    },

    finish(failed) {
      const total = this.lv.lanterns.length;
      const score = failed ? 0.2 * (this.saved / total) : BM.clamp((this.saved / total) * 0.75 + (this.lights / 5) * 0.25, 0, 1);
      this.toResults(score, [{ icon: 'fly', text: this.saved + '/' + total }, { icon: 'heart', text: String(Math.max(0, this.lights)) }], failed);
    },

    draw(c) {
      const now = BM.perf(), b = this.boat;
      drawLake(c, now, this.lv.pads);
      for (const f of this.flies) {
        const tw = 0.6 + 0.4 * Math.sin(now * 8 + f.ph);
        c.fillStyle = `rgba(255,233,120,${0.25 * tw})`;
        c.beginPath();
        c.arc(f.x, f.y, 9, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#FFE978';
        c.beginPath();
        c.arc(f.x, f.y, 3, 0, Math.PI * 2);
        c.fill();
      }
      if (this.lv.fireworks) {
        // fireworks over the far shore
        for (let i = 0; i < 3; i++) {
          const t = (now * 0.35 + i / 3) % 1, fx = 120 + ((i * 197 + Math.floor(now * 0.35 + i / 3) * 131) % 420), fy = 70 + (i * 37) % 60;
          if (t > 0.25) {
            const k = (t - 0.25) / 0.75;
            c.strokeStyle = ['rgba(255,140,66,', 'rgba(255,111,181,', 'rgba(0,180,216,'][i] + (1 - k) + ')';
            c.lineWidth = 2;
            for (let a = 0; a < 10; a++) { const an = (a / 10) * Math.PI * 2; c.beginPath(); c.moveTo(fx + Math.cos(an) * 30 * k, fy + Math.sin(an) * 30 * k); c.lineTo(fx + Math.cos(an) * 40 * k, fy + Math.sin(an) * 40 * k); c.stroke(); }
          }
        }
      }
      for (const L of this.lanterns) drawPaperLantern(c, L, now);
      for (const g of this.glooms) {
        drawGloom(c, g, now);
        const k = KINDS[g.kind];
        if (k.boss) {
          // the boss's health: a ring that empties as you hit it
          c.strokeStyle = 'rgba(255,255,255,0.25)';
          c.lineWidth = 4;
          c.beginPath(); c.arc(g.x, g.y, k.r + 14, 0, Math.PI * 2); c.stroke();
          c.strokeStyle = BM.C.gold;
          c.beginPath(); c.arc(g.x, g.y, k.r + 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, g.hp) / k.hp); c.stroke();
        }
      }
      for (const s of this.shots) {
        c.fillStyle = 'rgba(255,233,168,0.3)';
        c.beginPath();
        c.arc(s.x, s.y, 9, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = COL.light;
        c.beginPath();
        c.arc(s.x, s.y, 4, 0, Math.PI * 2);
        c.fill();
      }
      const blink = now - this.hurtT < 1.2 && Math.floor(now * 10) % 2 === 0;
      if (!blink) drawBoat(c, b.x, b.y, b.th, b.aim, b.row, { flash: now - this.flareT < 0.3 });
      if (this.lv.fog) {
        // fog: only what's lit shows through
        const fg = this.fogCanvas || (this.fogCanvas = (() => { const cv = document.createElement('canvas'); cv.width = BM.W; cv.height = BM.H; return cv; })());
        const f = fg.getContext('2d');
        f.globalCompositeOperation = 'source-over';
        f.fillStyle = 'rgba(14,18,40,0.92)';
        f.fillRect(0, 0, BM.W, BM.H);
        f.globalCompositeOperation = 'destination-out';
        const hole = (x, y, r) => { const gr = f.createRadialGradient(x, y, r * 0.3, x, y, r); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); f.fillStyle = gr; f.beginPath(); f.arc(x, y, r, 0, Math.PI * 2); f.fill(); };
        hole(b.x, b.y, 120);
        hole(b.x + Math.cos(b.th + Math.PI + b.aim) * 90, b.y + Math.sin(b.th + Math.PI + b.aim) * 90, 90);
        for (const L of this.lanterns) if (L.on) hole(L.x, L.y, 70);
        for (const s of this.shots) hole(s.x, s.y, 40);
        if (now - this.flareT < 1) hole(b.x, b.y, 260 * (1 - (now - this.flareT)));
        c.drawImage(fg, 0, 0);
      }

      // lanterns home, lights left and fireflies, bottom left
      c.fillStyle = 'rgba(0,0,0,0.35)';
      BM.rr(c, 8, BM.H - 32, 186, 26, 13);
      c.fill();
      c.fillStyle = 'rgba(0,0,0,0.35)';
      BM.rr(c, BM.W - 98, BM.H - 32, 90, 26, 13);
      c.fill();
      drawPaperLantern(c, { x: BM.W - 82, y: BM.H - 19, on: true, ph: 0 }, now, 0.6);
      BM.text(c, this.saved + '/' + this.lv.lanterns.length, BM.W - 66, BM.H - 18, { size: 15, align: 'left', color: '#FFFFFF' });
      for (let i = 0; i < 5; i++) BM.drawIcon(c, 'heart', 24 + i * 18, BM.H - 19, 14, i < this.lights ? '#FF8FB1' : 'rgba(255,255,255,0.2)');
      BM.drawIcon(c, 'fly', 124, BM.H - 19, 16, '#FFE978');
      BM.text(c, String(this.flyCount), 138, BM.H - 18, { size: 16, align: 'left', color: '#FFFFFF' });
      // flare ready: two down keys
      if (this.flyCount >= 3) {
        BM.drawPlayerKey(c, 0, 'down', 166, BM.H - 19, 16);
        BM.drawPlayerKey(c, 1, 'down', 184, BM.H - 19, 16);
      }

      BM.drawLevelHud(c, { level: this.level, time: this.time });
      this.drawFlow(c);
      if (this.paused) this.drawPause(c, now);
    }
  }, BM.Pausable, BM.LevelGame);
  BM.lanternData = { LEVELS, KINDS };
})();
