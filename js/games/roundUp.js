// Round Up: a sheepdog trial with no dog. Top-down. The halves are tied together by a long rope,
// and the rope is how you herd: sheep run from you, so walking at them scatters them, but the rope
// stretched between you sweeps them along, and they can't get across it. Walk too far apart and the
// rope pulls your partner along. Like a real trial, the flock has to go through the gate pairs in
// order before the pen will take them; marked sheep are shed into their own pen; and on the moor a
// fox is about, which the sheep run from even harder than from you (and which runs from you).
(() => {
  const A = BM.audio;
  const COL = { grass: '#A8E07A', grass2: '#98D46A', fence: '#A0653A', fence2: '#C68B55', pen: '#F7E3A1', pen2: '#2B2B3F', tree: '#3F9E5A', tree2: '#2F7E45', water: '#5BC0EB', rope: '#E2C28F' };
  const SPEED = 118, ROPE = 200, NODES = 14, SHEEP_R = 11, P_R = 13, FLEE = 100, SHEEP_SPEED = 58;

  // Levels: sheep [x, y, black?], pens [x, y, w, h, black?, gap side 'l'|'r'|'t'|'b', gap from, gap to],
  // fences and water block everyone; trees block everyone too (circles).
  // Levels: sheep [x, y, marked?], pens [x, y, w, h, for marked?, gap side, gap from, gap to],
  // gates [x1, y1, x2, y2] the flock must pass through in order before penning, trees, fences and
  // water block everyone, a fox [x, y] chases the flock.
  const LEVELS = [
    { name: 'Pasture', par: 60, start: [[150, 160], [150, 230]],
      sheep: [[300, 120], [340, 200], [290, 260], [380, 150], [360, 280]],
      pens: [[520, 120, 120, 150, false, 'l', 30, 120]] },
    { name: 'The fetch', par: 90, start: [[60, 300], [140, 300]],
      sheep: [[120, 90], [170, 120], [90, 150], [160, 180], [220, 90]],
      gates: [[300, 160, 300, 260]],
      trees: [[420, 80, 18], [450, 300, 16]],
      pens: [[520, 140, 120, 120, false, 'l', 20, 100]] },
    { name: 'The drive', par: 110, start: [[560, 320], [600, 260]],
      sheep: [[480, 110], [520, 160], [450, 200], [560, 90], [420, 140]],
      gates: [[300, 80, 300, 180], [160, 230, 280, 230]],
      trees: [[380, 280, 18], [200, 120, 16]],
      pens: [[0, 270, 140, 90, false, 'r', 15, 75]] },
    { name: 'The shed', par: 110, start: [[300, 60], [360, 60]],
      sheep: [[200, 180], [260, 230], [320, 170], [380, 240], [440, 190], [300, 290, true], [360, 120, true]],
      pens: [[0, 150, 120, 130, false, 'r', 30, 110], [520, 150, 120, 130, true, 'l', 30, 110]],
      trees: [[320, 230, 14]] },
    { name: 'Over the bridge', par: 110, start: [[80, 70], [80, 150]],
      sheep: [[200, 200], [240, 120], [260, 290], [170, 290], [300, 220], [140, 220]],
      water: [[360, 36, 60, 94], [360, 230, 60, 130]], bridge: [350, 130, 80, 100],
      pens: [[520, 120, 120, 150, false, 'l', 30, 120]] },
    { name: 'The full trial', par: 160, start: [[20, 150], [20, 230]],
      sheep: [[60, 80], [90, 130], [60, 180], [110, 200], [80, 250, true], [130, 90], [50, 300, true]],
      gates: [[200, 40, 200, 140], [440, 140, 440, 240]],
      water: [[300, 0, 50, 150], [300, 250, 50, 110]], bridge: [290, 150, 70, 100],
      fox: [40, 340],
      trees: [[140, 260, 18], [470, 60, 16]],
      pens: [[520, 0, 120, 120, false, 'l', 30, 100], [520, 240, 120, 120, true, 'l', 20, 100]] }
  ];


  const penRect = pn => ({ x: pn[0], y: pn[1], w: pn[2], h: pn[3], black: !!pn[4], side: pn[5], g0: pn[6], g1: pn[7] });
  // Pen walls as rectangles, leaving the gap open.
  function penWalls(pn) {
    const p = penRect(pn), t = 8, out = [];
    const side = (s, x, y, w, h) => {
      if (s !== p.side) { out.push([x, y, w, h]); return; }
      if (w > h) { out.push([x, y, p.g0, h]); out.push([x + p.g1, y, w - p.g1, h]); }
      else { out.push([x, y, w, p.g0]); out.push([x, y + p.g1, w, h - p.g1]); }
    };
    side('t', p.x, p.y, p.w, t);
    side('b', p.x, p.y + p.h - t, p.w, t);
    side('l', p.x, p.y, t, p.h);
    side('r', p.x + p.w - t, p.y, t, p.h);
    return out;
  }

  // ---------- drawing ----------
  function drawField(c) {
    c.fillStyle = COL.grass;
    c.fillRect(0, 0, BM.W, BM.H);
    c.fillStyle = COL.grass2;
    for (let x = 0; x < BM.W; x += 40) for (let y = (x / 40) % 2 * 20; y < BM.H; y += 40) c.fillRect(x + 8, y + 10, 4, 4);
  }
  function drawSheep(c, s, now) {
    c.save();
    c.translate(s.x, s.y);
    c.rotate(s.a);
    const bob = Math.sin(now * 12 + s.ph) * (s.v > 10 ? 1.2 : 0.3);
    c.fillStyle = s.black ? '#3A3A50' : '#FFFFFF';
    for (const [dx, dy] of [[-5, -4], [-5, 4], [3, -5], [3, 5], [-1, 0]]) { c.beginPath(); c.arc(dx, dy + bob * 0.2, 7, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = s.black ? '#1B1B2F' : '#3A3A50';
    c.beginPath();
    c.ellipse(10, 0, 5, 4, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  function drawPen(c, pn) {
    const p = penRect(pn);
    c.fillStyle = p.black ? 'rgba(43,43,63,0.25)' : 'rgba(247,227,161,0.75)';
    c.fillRect(p.x, p.y, p.w, p.h);
    c.fillStyle = p.black ? COL.pen2 : COL.fence;
    for (const [x, y, w, h] of penWalls(pn)) c.fillRect(x, y, w, h);
  }

  // ---------- title card with levels ----------
  BM.scenes.roundUpCard = BM.makeLevelCard({
    id: 'roundUp', title: 'Round Up', names: LEVELS.map(l => l.name),
    game: () => BM.scenes.roundUp,
    drawBg: drawField,
    drawTeach(c, now) {
      const y = 60;
      [150, 320, 490].forEach(x => BM.cardPanel(c, x, y, 150, 140));
      // 1: tied together
      const k = Math.sin(now * 1.5);
      BM.drawHalfMark(c, 0, 115, y + 50 + k * 10, 12);
      BM.drawHalfMark(c, 1, 185, y + 50 - k * 10, 12);
      c.strokeStyle = COL.rope; c.lineWidth = 3;
      c.beginPath(); c.moveTo(115, y + 50 + k * 10); c.quadraticCurveTo(150, y + 75, 185, y + 50 - k * 10); c.stroke();
      BM.drawCluster(c, 0, 115, y + 100, 8, { hi: 'all' });
      BM.drawCluster(c, 1, 185, y + 100, 8, { hi: 'all' });
      BM.caption(c, 'Tied by a rope', 150, y + 130, { size: 14 });
      // 2: sweep with the rope
      const sx = 290 + ((now * 30) % 60);
      BM.drawHalfMark(c, 0, sx - 30, y + 30, 11);
      BM.drawHalfMark(c, 1, sx - 30, y + 90, 11);
      c.beginPath(); c.moveTo(sx - 30, y + 30); c.quadraticCurveTo(sx - 4, y + 60, sx - 30, y + 90); c.stroke();
      drawSheep(c, { x: sx + 4, y: y + 60, a: 0, ph: 0, v: 20 }, now);
      BM.caption(c, 'Sweep sheep with it', 320, y + 130, { size: 14 });
      // 3: into the pen
      drawPen(c, [455, y + 25, 70, 70, false, 'l', 18, 52]);
      drawSheep(c, { x: 490, y: y + 60, a: 0, ph: 1, v: 0 }, now);
      drawSheep(c, { x: 505, y: y + 45, a: 0.5, ph: 2, v: 0, black: false }, now);
      BM.caption(c, 'Into the pen', 490, y + 130, { size: 14 });
      BM.caption(c, 'Through the gates in order, then the pen. Dark sheep: own pen.', 320, 214, { size: 13 });
    }
  });

  // ---------- the game ----------
  BM.scenes.roundUp = Object.assign({
    id: 'roundUp', levelCount: LEVELS.length,
    get card() { return BM.scenes.roundUpCard; },
    enter(arg) {
      this.handle = A.play(BM.songs.pivot);
      this.initPause();
      this.startLevel(arg && arg.level != null ? arg.level : 0);
    },
    exit() { this.endPause(); A.stop(); },
    onAudio() { if (!this.handle) this.handle = A.play(BM.songs.pivot); },

    loadLevel(i) {
      const lv = LEVELS[i];
      this.lv = lv;
      this.pl = lv.start.map(([x, y]) => ({ x, y, walk: 0 }));
      this.rope = [];
      for (let k = 0; k <= NODES; k++) {
        const u = k / NODES, x = BM.lerp(this.pl[0].x, this.pl[1].x, u), y = BM.lerp(this.pl[0].y, this.pl[1].y, u);
        this.rope.push({ x, y, px: x, py: y });
      }
      this.sheep = lv.sheep.map(([x, y, black], k) => ({ x, y, vx: 0, vy: 0, a: Math.random() * 6, ph: k * 1.3, black: !!black, pen: -1, v: 0, wander: Math.random() * 6 }));
      this.walls = (lv.fences || []).map(f => f.slice()).concat(...lv.pens.map(penWalls));
      // gate posts block like small trees
      this.posts = [];
      for (const [x1, y1, x2, y2] of lv.gates || []) this.posts.push([x1, y1, 7], [x2, y2, 7]);
      this.sheep.forEach(sh => { sh.gate = 0; sh.side = new Array(NODES).fill(0); });
      this.fox = lv.fox ? { x: lv.fox[0], y: lv.fox[1], vx: 0, vy: 0, a: 0 } : null;
    },

    // Push a circle out of walls, trees and water. Returns the pushed position.
    collide(x, y, r, noWater) {
      for (const [wx, wy, ww, wh] of this.walls.concat(noWater ? [] : (this.lv.water || []))) {
        const nx = BM.clamp(x, wx, wx + ww), ny = BM.clamp(y, wy, wy + wh);
        const dx = x - nx, dy = y - ny, d = Math.hypot(dx, dy);
        if (d < r) {
          if (d > 1e-3) { x = nx + (dx / d) * r; y = ny + (dy / d) * r; }
          else {
            // inside: leave by the nearest edge
            const opts = [[wx - r, y, x - wx], [wx + ww + r, y, wx + ww - x], [x, wy - r, y - wy], [x, wy + wh + r, wy + wh - y]];
            opts.sort((a, b) => a[2] - b[2]);
            x = opts[0][0]; y = opts[0][1];
          }
        }
      }
      for (const [tx, ty, tr] of (this.lv.trees || []).concat(this.posts || [])) {
        const dx = x - tx, dy = y - ty, d = Math.hypot(dx, dy);
        if (d < tr + r && d > 1e-3) { x = tx + (dx / d) * (tr + r); y = ty + (dy / d) * (tr + r); }
      }
      return { x: BM.clamp(x, r, BM.W - r), y: BM.clamp(y, r, BM.H - r) };
    },

    // The pens are for sheep: you stop at the gate (the rope can still reach in).
    keepOut(pl) {
      for (const pn of this.lv.pens) {
        const p = penRect(pn), r = P_R;
        if (pl.x > p.x - r && pl.x < p.x + p.w + r && pl.y > p.y - r && pl.y < p.y + p.h + r) {
          const opts = [[p.x - r, pl.y, pl.x - p.x], [p.x + p.w + r, pl.y, p.x + p.w - pl.x], [pl.x, p.y - r, pl.y - p.y], [pl.x, p.y + p.h + r, p.y + p.h - pl.y]];
          opts.sort((u, v) => u[2] - v[2]);
          pl.x = BM.clamp(opts[0][0], r, BM.W - r);
          pl.y = BM.clamp(opts[0][1], r, BM.H - r);
        }
      }
    },

    penOf(x, y) {
      for (let k = 0; k < this.lv.pens.length; k++) {
        const p = penRect(this.lv.pens[k]);
        if (x > p.x + 6 && x < p.x + p.w - 6 && y > p.y + 6 && y < p.y + p.h - 6) return k;
      }
      return -1;
    },

    update(dt, events) {
      const now = BM.perf();
      if (this.updatePaused(events, now)) return;
      if (this.commonInput(events)) return;
      dt = Math.min(dt, 1 / 30);
      if (!this.stepFlow(dt)) return;
      const held = BM.input.held;

      // the fox goes for the nearest loose sheep, and runs from you
      if (this.fox) {
        const f = this.fox;
        let tx = f.x, ty = f.y, best = 1e9;
        for (const sh of this.sheep) if (sh.pen < 0) { const d = Math.hypot(sh.x - f.x, sh.y - f.y); if (d < best) { best = d; tx = sh.x; ty = sh.y; } }
        let ax = (tx - f.x), ay = (ty - f.y);
        const al = Math.hypot(ax, ay) || 1;
        ax = (ax / al) * 300; ay = (ay / al) * 300;
        for (const pl of this.pl) { const dx = f.x - pl.x, dy = f.y - pl.y, d = Math.hypot(dx, dy); if (d < 110 && d > 1) { ax += (dx / d) * 1400; ay += (dy / d) * 1400; } }
        f.vx = (f.vx + ax * dt) * Math.pow(0.2, dt); f.vy = (f.vy + ay * dt) * Math.pow(0.2, dt);
        const v = Math.hypot(f.vx, f.vy), top = 95;
        if (v > top) { f.vx *= top / v; f.vy *= top / v; }
        f.x += f.vx * dt; f.y += f.vy * dt;
        if (v > 5) f.a = Math.atan2(f.vy, f.vx);
        Object.assign(f, this.collide(f.x, f.y, 10));
        this.keepOut(f);
      }

      // sheep: wander, flee from you, keep a little apart, get swept by the rope
      for (const s of this.sheep) {
        let ax = 0, ay = 0;
        if (s.pen < 0) {
          for (const pl of this.pl) {
            const ddx = s.x - pl.x, ddy = s.y - pl.y, dd = Math.hypot(ddx, ddy);
            if (dd < FLEE && dd > 1) { const k = (FLEE - dd) / FLEE; ax += (ddx / dd) * k * 420; ay += (ddy / dd) * k * 420; }
          }
          if (this.fox) {
            const ddx = s.x - this.fox.x, ddy = s.y - this.fox.y, dd = Math.hypot(ddx, ddy);
            if (dd < 130 && dd > 1) { const k = (130 - dd) / 130; ax += (ddx / dd) * k * 700; ay += (ddy / dd) * k * 700; }
          }
          s.wander += (Math.random() - 0.5) * dt * 3;
          ax += Math.cos(s.wander) * 25; ay += Math.sin(s.wander) * 25;
          // they don't like being backed into the edge of the field
          const E = 40;
          if (s.x < E) ax += (E - s.x) * 6;
          if (s.x > BM.W - E) ax -= (s.x - BM.W + E) * 6;
          if (s.y < E) ay += (E - s.y) * 6;
          if (s.y > BM.H - E) ay -= (s.y - BM.H + E) * 6;
        } else {
          // penned: amble about inside
          const p = penRect(this.lv.pens[s.pen]);
          ax += (p.x + p.w / 2 - s.x) * 0.8; ay += (p.y + p.h / 2 - s.y) * 0.8;
        }
        let fx = 0, fy = 0, fn = 0;
        for (const o of this.sheep) {
          if (o === s) continue;
          const ddx = s.x - o.x, ddy = s.y - o.y, dd = Math.hypot(ddx, ddy);
          if (dd < SHEEP_R * 2.4 && dd > 0.1) { ax += (ddx / dd) * 160; ay += (ddy / dd) * 160; }
          // and they like to stick together
          if (s.pen < 0 && o.pen < 0 && o.black === s.black && dd < 130) { fx += o.x; fy += o.y; fn++; }
        }
        if (fn) { ax += (fx / fn - s.x) * 0.5; ay += (fy / fn - s.y) * 0.5; }
        s.vx = (s.vx + ax * dt) * Math.pow(0.12, dt);
        s.vy = (s.vy + ay * dt) * Math.pow(0.12, dt);
        const v = Math.hypot(s.vx, s.vy), top = s.pen < 0 ? SHEEP_SPEED : 25;
        if (v > top) { s.vx *= top / v; s.vy *= top / v; }
        s.v = v;
        if (v > 4) s.a = Math.atan2(s.vy, s.vx);
        s.px0 = s.x; s.py0 = s.y;
      }

      // Everything that touches moves in small steps, so nothing can be dragged through anything:
      // you walk, the rope follows, sheep move and get pushed by the rope (never across it), and a
      // rope caught round a sheep that's stuck holds you back.
      const SUB = 5, h = dt / SUB, seg = ROPE / NODES, [a, b] = this.pl;
      for (let st = 0; st < SUB; st++) {
        this.pl.forEach((pl, p) => {
          const hd = held[p];
          const vx = (hd.has('right') ? 1 : 0) - (hd.has('left') ? 1 : 0), vy = (hd.has('down') ? 1 : 0) - (hd.has('up') ? 1 : 0);
          const m = Math.hypot(vx, vy) || 1;
          pl.x += (vx / m) * SPEED * h;
          pl.y += (vy / m) * SPEED * h;
          if (vx || vy) pl.walk += h * 12;
        });
        // the rope can't stretch: pull the pair together along it
        const ropeLen = () => { let L = 0; for (let k = 0; k < NODES; k++) L += Math.hypot(this.rope[k + 1].x - this.rope[k].x, this.rope[k + 1].y - this.rope[k].y); return L; };
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        if (d > ROPE) {
          const ex = (d - ROPE) / 2, nx = dx / d, ny = dy / d;
          a.x += nx * ex; a.y += ny * ex; b.x -= nx * ex; b.y -= ny * ex;
          this.taut = now;
        }
        for (const pl of this.pl) { Object.assign(pl, this.collide(pl.x, pl.y, P_R)); this.keepOut(pl); }
        // the rope: ends in your hands, links that don't stretch, bent round walls, trees and sheep
        if (st === 0) for (const n of this.rope) {
          const vx = (n.x - n.px) * 0.86, vy = (n.y - n.py) * 0.86;
          n.px = n.x; n.py = n.y;
          n.x += vx; n.y += vy;
        }
        for (let it = 0; it < 4; it++) {
          this.rope[0].x = a.x; this.rope[0].y = a.y;
          this.rope[NODES].x = b.x; this.rope[NODES].y = b.y;
          for (let k = 0; k < NODES; k++) {
            const n1 = this.rope[k], n2 = this.rope[k + 1], ddx = n2.x - n1.x, ddy = n2.y - n1.y, dd = Math.hypot(ddx, ddy) || 1;
            if (dd <= seg) continue;
            const f = (dd - seg) / dd / 2;
            if (k > 0) { n1.x += ddx * f; n1.y += ddy * f; }
            if (k + 1 < NODES) { n2.x -= ddx * f; n2.y -= ddy * f; }
          }
          for (let k = 1; k < NODES; k++) {
            const n = this.rope[k];
            Object.assign(n, this.collide(n.x, n.y, 3, true));
            for (const sh of this.sheep) {
              if (sh.pen >= 0) continue;
              const ddx = n.x - sh.x, ddy = n.y - sh.y, dd = Math.hypot(ddx, ddy);
              if (dd < SHEEP_R + 2 && dd > 0.01) { n.x = sh.x + (ddx / dd) * (SHEEP_R + 2); n.y = sh.y + (ddy / dd) * (SHEEP_R + 2); }
            }
          }
        }
        // a rope wrapped round something it can't move has to hold you back
        const L = ropeLen();
        if (L > ROPE * 1.03) {
          const ex = (L - ROPE * 1.03) / 2;
          for (const [pl, nb] of [[a, this.rope[1]], [b, this.rope[NODES - 1]]]) {
            const ddx = nb.x - pl.x, ddy = nb.y - pl.y, dd = Math.hypot(ddx, ddy) || 1;
            pl.x += (ddx / dd) * Math.min(ex, dd); pl.y += (ddy / dd) * Math.min(ex, dd);
            Object.assign(pl, this.collide(pl.x, pl.y, P_R));
            this.keepOut(pl);
          }
        }
        // sheep move a little and get pushed by the rope, never across it
        for (const sh of this.sheep) {
          sh.x += sh.vx * h; sh.y += sh.vy * h;
          if (sh.pen < 0) for (let k = 0; k < NODES; k++) {
            const n1 = this.rope[k], n2 = this.rope[k + 1], sx = n2.x - n1.x, sy = n2.y - n1.y, L2 = sx * sx + sy * sy || 1;
            const uRaw = ((sh.x - n1.x) * sx + (sh.y - n1.y) * sy) / L2, u = BM.clamp(uRaw, 0, 1), qx = n1.x + sx * u, qy = n1.y + sy * u;
            const ddx = sh.x - qx, ddy = sh.y - qy, dd = Math.hypot(ddx, ddy);
            const side = Math.sign(sx * (sh.y - n1.y) - sy * (sh.x - n1.x));
            if (sh.side[k] && side && side !== sh.side[k] && dd < 30 && uRaw > -0.15 && uRaw < 1.15) {
              const Ls = Math.sqrt(L2), nx = (-sy / Ls) * sh.side[k], ny = (sx / Ls) * sh.side[k];
              sh.x = qx + nx * (SHEEP_R + 3); sh.y = qy + ny * (SHEEP_R + 3);
            } else if (dd < SHEEP_R + 3 && dd > 0.01) { sh.x = qx + (ddx / dd) * (SHEEP_R + 3); sh.y = qy + (ddy / dd) * (SHEEP_R + 3); }
            const s2 = Math.sign(sx * (sh.y - n1.y) - sy * (sh.x - n1.x)), d2 = Math.hypot(sh.x - qx, sh.y - qy);
            sh.side[k] = d2 < 50 ? (s2 || sh.side[k]) : 0;
          }
          for (const pl of this.pl) {
            const ddx = sh.x - pl.x, ddy = sh.y - pl.y, dd = Math.hypot(ddx, ddy);
            if (dd < SHEEP_R + P_R && dd > 0.01) { sh.x = pl.x + (ddx / dd) * (SHEEP_R + P_R); sh.y = pl.y + (ddy / dd) * (SHEEP_R + P_R); }
          }
          Object.assign(sh, this.collide(sh.x, sh.y, SHEEP_R));
        }
      }

      for (const s of this.sheep) {
        const px0 = s.px0, py0 = s.py0;
        // through the trial gates, in order
        const gates = this.lv.gates || [];
        if (s.gate < gates.length) {
          const [x1, y1, x2, y2] = gates[s.gate], sd = (x, y) => Math.sign((x2 - x1) * (y - y1) - (y2 - y1) * (x - x1));
          const t1 = Math.sign((s.x - px0) * (y1 - py0) - (s.y - py0) * (x1 - px0)), t2 = Math.sign((s.x - px0) * (y2 - py0) - (s.y - py0) * (x2 - px0));
          if (sd(px0, py0) !== sd(s.x, s.y) && t1 !== t2) { s.gate++; A.pluck(A.ctx.currentTime, 72 + s.gate * 3, 0.2, 0.08, 'triangle', 'sfx'); }
        }
        // the other colour's pen won't let them in
        for (const pn of this.lv.pens) {
          const p = penRect(pn);
          const done = s.gate >= (this.lv.gates || []).length;
          if ((p.black === s.black && done) || s.pen >= 0) continue;
          if (s.x > p.x - SHEEP_R && s.x < p.x + p.w + SHEEP_R && s.y > p.y - SHEEP_R && s.y < p.y + p.h + SHEEP_R) {
            const opts = [[p.x - SHEEP_R, s.y, s.x - p.x], [p.x + p.w + SHEEP_R, s.y, p.x + p.w - s.x], [s.x, p.y - SHEEP_R, s.y - p.y], [s.x, p.y + p.h + SHEEP_R, p.y + p.h - s.y]];
            opts.sort((u, v) => u[2] - v[2]);
            s.x = opts[0][0]; s.y = opts[0][1];
            if (now - (s.wrongT || -9) > 1.5) { s.wrongT = now; A.tone(A.ctx.currentTime, 200, 0.2, { type: 'sine', vol: 0.15, glide: 120, bus: 'sfx' }); }
          }
        }
        // in its pen: it stays
        if (s.pen < 0) {
          const k = this.penOf(s.x, s.y);
          if (k >= 0 && penRect(this.lv.pens[k]).black === s.black && s.gate >= (this.lv.gates || []).length) {
            s.pen = k;
            A.pluck(A.ctx.currentTime, s.black ? 64 : 76, 0.25, 0.1, 'triangle', 'sfx');
            BM.fx.add({ type: 'ring', x: s.x, y: s.y, r0: 6, r1: 26, dur: 0.35, w: 3 });
          }
        }
      }
      if (this.sheep.every(s => s.pen >= 0)) this.clearLevel();
    },

    finish() {
      const score = BM.roomScore(this.time, this.lv.par, 0, 0);
      this.toResults(score, [{ icon: 'time', text: BM.fmtTime(this.time) }]);
    },

    draw(c) {
      const now = BM.perf(), lv = this.lv;
      drawField(c);
      for (const [x, y, w, h] of lv.water || []) {
        c.fillStyle = COL.water;
        c.fillRect(x, y, w, h);
      }
      if (lv.bridge) {
        const [bx, by, bw, bh] = lv.bridge;
        c.fillStyle = '#C08A55';
        c.fillRect(bx, by, bw, bh);
        c.fillStyle = '#9E6C3C';
        for (let i = by + 6; i < by + bh; i += 14) c.fillRect(bx, i, bw, 3);
      }
      for (const pn of lv.pens) drawPen(c, pn);
      // trial gates: two posts and a dashed line between, numbered in order
      (lv.gates || []).forEach(([x1, y1, x2, y2], i) => {
        c.strokeStyle = 'rgba(255,255,255,0.7)';
        c.lineWidth = 3;
        c.setLineDash([6, 6]);
        c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
        c.setLineDash([]);
        for (const [x, y] of [[x1, y1], [x2, y2]]) {
          c.fillStyle = COL.fence;
          c.beginPath(); c.arc(x, y, 7, 0, Math.PI * 2); c.fill();
        }
        BM.text(c, String(i + 1), (x1 + x2) / 2 + 10, (y1 + y2) / 2 - 10, { size: 14, color: '#FFFFFF' });
      });
      for (const [x, y, w, h] of lv.fences || []) {
        c.fillStyle = COL.fence;
        c.fillRect(x, y, w, h);
        c.fillStyle = COL.fence2;
        if (w > h) for (let i = x + 6; i < x + w; i += 24) c.fillRect(i, y, 4, h);
        else for (let i = y + 6; i < y + h; i += 24) c.fillRect(x, i, w, 4);
      }
      // the rope
      const tight = now - (this.taut || -9) < 0.1;
      c.strokeStyle = tight ? '#FFF1CC' : COL.rope;
      c.lineWidth = 4;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.beginPath();
      this.rope.forEach((n, k) => (k ? c.lineTo(n.x, n.y) : c.moveTo(n.x, n.y)));
      c.stroke();
      for (const s of this.sheep) drawSheep(c, s, now);
      // sheep that have been through every gate wear a gold tag
      if ((lv.gates || []).length) for (const s of this.sheep) if (s.pen < 0 && s.gate >= lv.gates.length) { c.fillStyle = BM.C.gold; c.beginPath(); c.arc(s.x, s.y - 9, 3.5, 0, Math.PI * 2); c.fill(); }
      if (this.fox) {
        const f = this.fox;
        c.save(); c.translate(f.x, f.y); c.rotate(f.a);
        c.fillStyle = '#E07A2F';
        c.beginPath(); c.ellipse(-2, 0, 13, 7, 0, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.ellipse(-16, 0, 8, 4, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(-22, 0, 3, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#E07A2F';
        c.beginPath(); c.moveTo(10, -5); c.lineTo(18, 0); c.lineTo(10, 5); c.closePath(); c.fill();
        c.fillStyle = BM.C.ink; c.beginPath(); c.arc(17, 0, 2, 0, Math.PI * 2); c.fill();
        c.restore();
      }
      for (const [x, y, r] of lv.trees || []) {
        c.fillStyle = COL.tree2;
        c.beginPath(); c.arc(x + 2, y + 3, r, 0, Math.PI * 2); c.fill();
        c.fillStyle = COL.tree;
        c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
      }
      this.pl.forEach((pl, p) => {
        const bob = 1 + Math.sin(pl.walk) * 0.06;
        c.save();
        c.translate(pl.x, pl.y);
        c.scale(bob, 1 / bob);
        BM.drawHalfMark(c, p, 0, 0, P_R + 2);
        c.restore();
      });
      // how many are in
      const n = this.sheep.length, inPen = this.sheep.filter(s => s.pen >= 0).length;
      c.fillStyle = 'rgba(27,27,47,0.78)';
      BM.rr(c, 518, 6, 92, 26, 13);
      c.fill();
      drawSheep(c, { x: 536, y: 19, a: 0, ph: 0, v: 0 }, 0);
      BM.text(c, inPen + '/' + n, 556, 20, { size: 16, align: 'left', color: '#FFFFFF' });
      BM.drawLevelHud(c, { level: this.level, time: this.time });
      this.drawFlow(c);
      if (this.paused) this.drawPause(c, now);
    }
  }, BM.Pausable, BM.LevelGame);

  BM.roundUpData = { LEVELS };
})();
