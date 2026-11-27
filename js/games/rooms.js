// Shared pieces for the movement games (no rhythm): a level picker on the title card, one level
// per play, a running clock, R to restart, and the top bar.
(() => {
  const A = BM.audio;
  BM.TILE = 20;

  BM.fmtTime = s => {
    s = Math.max(0, Math.floor(s));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };

  // Small symbols used in the top bar and on the results screen.
  BM.drawIcon = (c, kind, x, y, s, col = BM.C.ink) => {
    c.save();
    c.translate(x, y);
    c.fillStyle = col;
    c.strokeStyle = col;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.lineWidth = s * 0.16;
    if (kind === 'time') {
      c.beginPath();
      c.arc(0, 0, s * 0.45, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.moveTo(0, 0); c.lineTo(0, -s * 0.27);
      c.moveTo(0, 0); c.lineTo(s * 0.2, s * 0.08);
      c.stroke();
    } else if (kind === 'bump') {
      c.beginPath();
      for (let i = 0; i < 14; i++) {
        const r = i % 2 ? s * 0.22 : s * 0.5, a = (i * Math.PI) / 7;
        c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      c.closePath();
      c.fill();
    } else if (kind === 'oops') {
      c.beginPath();
      c.moveTo(0, -s * 0.45); c.lineTo(0, s * 0.15);
      c.moveTo(-s * 0.22, -s * 0.06); c.lineTo(0, s * 0.18); c.lineTo(s * 0.22, -s * 0.06);
      c.moveTo(-s * 0.4, s * 0.42); c.lineTo(s * 0.4, s * 0.42);
      c.stroke();
    } else if (kind === 'flag') {
      c.beginPath();
      c.moveTo(-s * 0.3, s * 0.5); c.lineTo(-s * 0.3, -s * 0.45);
      c.stroke();
      c.beginPath();
      c.moveTo(-s * 0.3, -s * 0.45); c.lineTo(s * 0.4, -s * 0.25); c.lineTo(-s * 0.3, -s * 0.02);
      c.closePath();
      c.fill();
    } else if (kind === 'reset') {
      c.beginPath();
      c.arc(0, 0, s * 0.36, -Math.PI * 0.35, Math.PI * 1.35);
      c.stroke();
      c.beginPath();
      const a = -Math.PI * 0.35, ex = Math.cos(a) * s * 0.36, ey = Math.sin(a) * s * 0.36;
      c.moveTo(ex + s * 0.2, ey - s * 0.02); c.lineTo(ex - s * 0.04, ey - s * 0.2); c.lineTo(ex - s * 0.06, ey + s * 0.12);
      c.closePath();
      c.fill();
    } else if (kind === 'heart') {
      c.beginPath();
      c.moveTo(0, s * 0.4);
      c.bezierCurveTo(-s * 0.6, 0, -s * 0.35, -s * 0.5, 0, -s * 0.18);
      c.bezierCurveTo(s * 0.35, -s * 0.5, s * 0.6, 0, 0, s * 0.4);
      c.fill();
    } else if (kind === 'fly') {
      c.globalAlpha *= 0.35;
      c.beginPath();
      c.arc(0, 0, s * 0.5, 0, Math.PI * 2);
      c.fill();
      c.globalAlpha /= 0.35;
      c.beginPath();
      c.arc(0, 0, s * 0.22, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  };

  // Top bar: level number, R to restart, the clock, and a counter on the right.
  BM.drawLevelHud = (c, o) => {
    const pill = (x, w) => { c.fillStyle = 'rgba(27,27,47,0.78)'; BM.rr(c, x, 6, w, 26, 13); c.fill(); };
    pill(8, 104);
    BM.drawIcon(c, 'flag', 24, 19, 14, '#FFFFFF');
    BM.text(c, String(o.level + 1), 40, 20, { size: 16, align: 'left', color: '#FFFFFF' });
    BM.drawKey(c, 'R', 74, 19, 18, {});
    BM.drawIcon(c, 'reset', 96, 19, 15, '#FFFFFF');
    pill(272, 96);
    BM.drawIcon(c, 'time', 292, 19, 14, '#FFFFFF');
    BM.text(c, BM.fmtTime(o.time), 306, 20, { size: 16, align: 'left', color: '#FFFFFF' });
    if (o.icon) {
      pill(518, 70);
      BM.drawIcon(c, o.icon, 538, 19, 15, '#FFFFFF');
      BM.text(c, String(o.slips), 554, 20, { size: 16, align: 'left', color: '#FFFFFF' });
    }
  };

  // 1 at or under par with no slips; each slip and each second over par costs.
  BM.roomScore = (time, par, slips, perSlip) =>
    BM.clamp(1 - slips * perSlip - Math.max(0, time - par) / par * 0.5, 0, 1);

  BM.levelBest = (id, i) => ((BM.save.get('levels', {})[id] || {})[i]);

  // Mixed into a movement game. The game provides id, card, loadLevel(i) and finish().
  BM.LevelGame = {
    startLevel(i) {
      this.level = i;
      this.time = 0;
      this.clearT = -1;
      this.fadeT = BM.perf();
      this.done = false;
      this.loadLevel(i);
    },
    restartLevel() {
      this.clearT = -1;
      this.time = 0;
      this.fadeT = BM.perf();
      this.loadLevel(this.level);
      A.sfx.move(1);
    },
    restartRoom() { this.restartLevel(); },
    clearLevel() {
      if (this.clearT > 0) return;
      this.clearT = BM.perf();
      const t = A.ctx.currentTime;
      [72, 76, 79, 84].forEach((m, i) => A.pluck(t + i * 0.07, m, 0.35, 0.12, 'triangle', 'sfx'));
    },
    // Pause and R. Returns true when the frame should stop here.
    commonInput(events) {
      for (const e of events) {
        if (e.type === 'pause') { this.pause(); return true; }
        if (e.type === 'reset' && this.clearT < 0 && !this.done) { if (this.softReset) this.softReset(); else this.restartLevel(); return true; }
      }
      return false;
    },
    // Returns true while the level is live (the clock runs).
    stepFlow(dt) {
      if (this.done) return false;
      if (this.clearT > 0) {
        if (BM.perf() - this.clearT > 1.1) { this.done = true; this.finish(); }
        return false;
      }
      this.time += dt;
      return true;
    },
    // Leave for the results screen; from there, back to this game's level picker on the next level.
    toResults(score, facts, fail) {
      const n = this.levelCount;
      BM.go(BM.scenes.results, {
        game: this.id, level: this.level, score, tier: BM.tierOf(score), facts, fail,
        back: this.card, backArg: { level: fail ? this.level : Math.min(this.level + 1, n - 1) },
        retry: this, retryArg: { level: this.level }
      });
    },
    drawFlow(c) {
      const now = BM.perf();
      const k = BM.clamp((now - this.fadeT) / 0.35, 0, 1);
      if (k < 1) {
        c.fillStyle = `rgba(27,27,47,${1 - k})`;
        c.fillRect(0, 0, BM.W, BM.H);
      }
      if (this.clearT > 0) {
        const t = now - this.clearT;
        const s = BM.easeOutBack(BM.clamp(t / 0.3, 0, 1));
        c.save();
        c.translate(320, 170);
        c.scale(s, s);
        c.fillStyle = BM.C.gold;
        c.beginPath();
        c.arc(0, 0, 34, 0, Math.PI * 2);
        c.fill();
        BM.drawHalfMark(c, 0, 0, 2, 22);
        BM.drawHalfMark(c, 1, 0, 2, 22);
        c.restore();
        if (t > 0.8) {
          c.fillStyle = `rgba(27,27,47,${BM.clamp((t - 0.8) / 0.3, 0, 1)})`;
          c.fillRect(0, 0, BM.W, BM.H);
        }
      }
    }
  };

  // Title card with a level picker: both halves walk to the same level tile and push toward each
  // other to start it, like the game select. o = { id, title, names[], drawBg(c, now), drawTeach(c, now), game: () => scene }
  BM.makeLevelCard = o => {
    const n = o.names.length, COLS = Math.min(n, 10);
    const TS = 38, GAP = 12, rowW = COLS * TS + (COLS - 1) * GAP, X0 = 320 - rowW / 2, Y0 = 252;
    const tileOf = i => ({ x: X0 + (i % COLS) * (TS + GAP) + TS / 2, y: Y0 + Math.floor(i / COLS) * (TS + GAP) + TS / 2 });
    const toward = (p, dir) => (p === 0 ? dir === 'right' : dir === 'left');
    const WIN = 0.16;
    return {
      enter(arg) {
        const start = arg && arg.level != null ? arg.level : Math.max(0, Math.min(n - 1, (BM.save.get('levels', {})[o.id] ? Object.keys(BM.save.get('levels', {})[o.id]).length : 0)));
        this.cur = [start, start];
        this.vis = this.cur.map(i => Object.assign({}, tileOf(i)));
        this.pend = [null, null];
        this.go = -1;
        this.meet = new BM.Meet();
        BM.playLobby();
      },
      onAudio() { BM.playLobby(); },
      move(p, dir) {
        let col = this.cur[p] % COLS, row = Math.floor(this.cur[p] / COLS);
        const rows = Math.ceil(n / COLS);
        if (dir === 'left') col--; else if (dir === 'right') col++; else if (dir === 'up') row--; else if (dir === 'down') row++;
        col = BM.clamp(col, 0, COLS - 1);
        row = BM.clamp(row, 0, rows - 1);
        const next = Math.min(n - 1, row * COLS + col);
        if (next !== this.cur[p]) { this.cur[p] = next; A.sfx.move(p); }
      },
      update(dt, events) {
        const now = BM.perf();
        if (this.go > 0) { if (now - this.go > 0.45) BM.go(o.game(), { level: this.cur[0] }); return; }
        for (const e of events) {
          if (e.type === 'pause') { BM.go(BM.scenes.select); return; }
          if (e.type !== 'press') continue;
          const p = e.p;
          if (this.cur[0] === this.cur[1] && toward(p, e.dir)) {
            this.meet.press(p, now);
            const other = this.pend[1 - p];
            if (other && Math.abs(e.perf - other.perf) <= WIN) {
              this.pend = [null, null];
              this.go = now;
              this.meet.join(now);
              this.vis.forEach(v => Object.assign(v, tileOf(this.cur[0])));
              A.sfx.highFive();
              const t = tileOf(this.cur[0]);
              BM.fx.add({ type: 'ring', x: t.x, y: t.y, r0: 14, r1: 60, dur: 0.45, w: 5 });
              return;
            }
            this.pend[p] = { dir: e.dir, perf: e.perf, until: now + WIN };
          } else this.move(p, e.dir);
        }
        for (const p of [0, 1]) {
          const pd = this.pend[p];
          if (pd && now > pd.until) { this.pend[p] = null; this.move(p, pd.dir); }
        }
        const k = 1 - Math.pow(0.00002, dt);
        this.cur.forEach((i, p) => { const t = tileOf(i); this.vis[p].x = BM.lerp(this.vis[p].x, t.x, k); this.vis[p].y = BM.lerp(this.vis[p].y, t.y, k); });
      },
      draw(c) {
        const now = BM.perf();
        o.drawBg(c, now);
        // on a dark background (o.light) the words are drawn in white
        const ink = o.light ? '#FFFFFF' : BM.C.ink, soft = o.light ? 'rgba(255,255,255,0.85)' : undefined;
        BM.text(c, o.title, 320, 44, { size: 44, color: ink });
        o.drawTeach(c, now);
        const saved = BM.save.get('levels', {})[o.id] || {};
        for (let i = 0; i < n; i++) {
          const t = tileOf(i), both = this.cur[0] === i && this.cur[1] === i;
          const s = both ? 1.12 : 1;
          c.save();
          c.translate(t.x, t.y);
          c.scale(s, s);
          c.fillStyle = 'rgba(27,27,47,0.2)';
          BM.rr(c, -TS / 2, -TS / 2 + 4, TS, TS, 12);
          c.fill();
          c.fillStyle = saved[i] ? '#FFFFFF' : 'rgba(255,255,255,0.6)';
          BM.rr(c, -TS / 2, -TS / 2, TS, TS, 12);
          c.fill();
          BM.text(c, String(i + 1), 0, 2, { size: 20, color: BM.C.ink });
          if (saved[i]) {
            c.fillStyle = saved[i] === 'hi' ? BM.C.gold : saved[i] === 'ok' ? '#9AD9B8' : 'rgba(27,27,47,0.25)';
            c.beginPath();
            c.arc(TS / 2 - 5, -TS / 2 + 5, 6, 0, Math.PI * 2);
            c.fill();
          }
          c.restore();
        }
        [0, 1].forEach(p => {
          const v = this.vis[p];
          const sep = this.cur[0] === this.cur[1] ? this.meet.offset(p, now, 6) : 0;
          BM.drawHalfMark(c, p, v.x + (p ? sep : -sep), v.y - TS / 2 - 14, 13);
        });
        if (this.cur[0] === this.cur[1]) {
          const name = o.names[this.cur[0]];
          BM.text(c, name, 320, 314, { size: 20, color: ink });
          BM.caption(c, 'Push toward each other together to play', 320, 338, { size: 13, color: soft });
        } else {
          BM.caption(c, 'Both stand on the same level', 320, 326, { size: 13, color: soft });
        }
      }
    };
  };
})();
