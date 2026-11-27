// Shared pieces for rhythm games: timing windows, the title card, pausing and the summary.
(() => {
  const A = BM.audio;
  BM.PERFECT = 0.055;
  BM.OK = 0.12;
  BM.gradeOf = err => (Math.abs(err) <= BM.PERFECT ? 'perfect' : 'ok');
  BM.tierOf = s => (s >= 0.85 ? 'hi' : s >= 0.6 ? 'ok' : 'ng');
  // A press this close to a cue is taken as an attempt at it: too early, too late or the wrong
  // key all count as a miss, so mashing ruins cues instead of catching them.
  BM.CATCH = 0.2;
  // Each stray press (nowhere near a cue) costs as much as a missed cue.
  BM.STRAY = 1;

  // Key labels per player, and the directions relative to your partner.
  // Both players' keys are drawn as arrows; color says whose they are.
  const ARROWS = { up: 'up', left: 'left', down: 'down', right: 'right' };
  BM.KEYS = [ARROWS, ARROWS];
  BM.towardKey = p => (p === 0 ? 'right' : 'left');
  BM.awayKey = p => (p === 0 ? 'left' : 'right');

  // One of a player's keys, in their color.
  BM.drawPlayerKey = (c, p, dir, x, y, size, o = {}) => BM.drawKey(c, BM.KEYS[p][dir], x, y, size, {
    fill: p ? BM.C.p2 : BM.C.p1, color: '#FFFFFF', down: o.down
  });


  // Title card before a game: name, a picture that teaches it, and a high-five to start.
  // o = { title, drawBg(c, now, pulse), drawTeach(c, now, pulse, tapped), next: () => scene }
  BM.makeCard = o => ({
    enter() { this.hf = new BM.HighFive(0.18); this.meet = new BM.Meet(); this.go = -1; this.tapped = [-9, -9]; BM.playLobby(); },
    onAudio() { BM.playLobby(); },
    update(dt, events) {
      const now = BM.perf();
      for (const e of events) {
        if (e.type === 'pause') { BM.go(BM.scenes.select); return; }
        if (e.type !== 'press' || this.go > 0) continue;
        this.tapped[e.p] = now;
        this.meet.press(e.p, now);
        A.sfx.move(e.p);
        if (this.hf.press(e.p, e.perf)) { this.go = now; this.meet.join(now); A.sfx.highFive(); }
      }
      if (this.go > 0 && now - this.go > 0.4) BM.go(o.next());
    },
    draw(c) {
      const now = BM.perf(), pulse = A.pulse();
      o.drawBg(c, now, pulse);
      BM.text(c, o.title, 320, 70, { size: 52, color: BM.C.ink });
      o.drawTeach(c, now, pulse, this.tapped);
      this.meet.draw(c, 320, 326, 16, now);
      BM.caption(c, 'Both press at once to start', 320, 351, { size: 13 });
    }
  });

  // A white panel used on title cards.
  BM.cardPanel = (c, x, y, w, h) => {
    c.fillStyle = 'rgba(255,255,255,0.55)';
    BM.rr(c, x - w / 2, y, w, h, 18);
    c.fill();
  };

  // Beat dots: `n` dots, one lit per beat, to show how long until the answer.
  BM.beatDots = (c, x, y, n) => {
    const b = Math.floor(A.beat()) % (n + 1);
    for (let i = 0; i < n; i++) {
      c.fillStyle = b === i ? BM.C.ink : 'rgba(27,27,47,0.25)';
      c.beginPath();
      c.arc(x - ((n - 1) * 14) / 2 + i * 14, y, 3.5, 0, Math.PI * 2);
      c.fill();
    }
  };

  // Mixed into each game scene: pause on Esc or when the tab is hidden, resume on a high-five.
  BM.Pausable = {
    initPause() {
      this.paused = false;
      this.resumeAt = -1;
      this.hfPause = new BM.HighFive(0.18);
      this.hfDown = new BM.HighFive(0.25);
      this.meetPause = new BM.Meet();
      this.onVis = () => { if (document.hidden && !this.paused && this.handle) this.pause(); };
      document.addEventListener('visibilitychange', this.onVis);
    },
    endPause() {
      document.removeEventListener('visibilitychange', this.onVis);
      if (this.paused) A.resume();
    },
    pause() {
      this.paused = true;
      this.resumeAt = -1;
      this.meetPause.reset();
      A.pause();
    },
    // Returns true while paused, after handling the paused-state input.
    updatePaused(events, now) {
      if (!this.paused) return false;
      for (const e of events) {
        if (e.type === 'pause') { BM.go(BM.scenes.select); return true; }
        if (e.type === 'press' && this.restartRoom && e.dir === 'down') {
          if (this.resumeAt < 0 && this.hfDown.press(e.p, e.perf)) {
            this.restartRoom();
            this.resumeAt = now + 0.4;
            A.sfx.move(1);
          }
          continue;
        }
        if (e.type === 'press' && this.resumeAt < 0) this.meetPause.press(e.p, now);
        if (e.type === 'press' && this.resumeAt < 0 && this.hfPause.press(e.p, e.perf)) {
          this.meetPause.join(now);
          this.resumeAt = now + 1.2;
          A.sfx.move(0);
        }
      }
      if (this.resumeAt > 0 && now >= this.resumeAt) { this.paused = false; A.resume(); }
      return true;
    },
    drawPause(c, now) {
      c.fillStyle = 'rgba(27,27,47,0.55)';
      c.fillRect(0, 0, BM.W, BM.H);
      if (this.resumeAt > 0) {
        const left = Math.ceil((this.resumeAt - now) / 0.4);
        BM.text(c, String(BM.clamp(left, 1, 3)), 320, 170, { size: 90, color: '#FFFFFF' });
        return;
      }
      c.fillStyle = '#FFFFFF';
      BM.rr(c, 296, 120, 16, 64, 5); c.fill();
      BM.rr(c, 328, 120, 16, 64, 5); c.fill();
      this.meetPause.draw(c, 320, 230, 18, now, { spark: '#FFFFFF' });
      const w = { color: 'rgba(255,255,255,0.85)', size: 13 };
      BM.caption(c, 'High-five to play on', 320, 262, w);
      const ex = this.restartRoom ? 230 : 320;
      BM.drawKey(c, 'Esc', ex, 306, 34, {});
      BM.caption(c, 'Quit', ex, 338, w);
      if (this.restartRoom) {
        BM.drawPlayerKey(c, 0, 'down', 392, 306, 30);
        BM.drawPlayerKey(c, 1, 'down', 428, 306, 30);
        BM.caption(c, 'Both: restart room', 410, 338, w);
      }
    }
  };

  // Judge a press against the nearest open cue for player p. Each cue lists the key each player
  // needs in `dirs`. Returns null for a stray press, else { ev, err, grade, wrong } (and records it).
  BM.judge = (list, p, dir, tIn) => {
    let best = null, bestErr = 1;
    for (const ev of list) {
      if (ev.resolved || ev.void || !ev.need.includes(p) || ev.res[p] !== undefined || ev.T === undefined) continue;
      const err = tIn - ev.T;
      if (Math.abs(err) <= BM.CATCH && Math.abs(err) < Math.abs(bestErr)) { best = ev; bestErr = err; }
    }
    if (!best) return null;
    const wrong = best.dirs[p] !== dir;
    const grade = wrong || Math.abs(bestErr) > BM.OK ? 'miss' : BM.gradeOf(bestErr);
    best.res[p] = { err: bestErr, grade, wrong };
    return { ev: best, err: bestErr, grade, wrong };
  };

  // How far the halves have walked toward each other (0 apart, 1 joined) for joint moments.
  // Each event needs T (audio time), resolved, success, joinT and failT.
  BM.towardOf = (list, vt, spb) => {
    let out = 0;
    for (const ev of list) {
      if (ev.T === undefined || ev.void) continue;
      const T = ev.T;
      let v = null;
      if (vt < T - spb) v = null;
      else if (vt < T) v = BM.easeInOut((vt - (T - spb)) / spb) * 0.96;
      else if (!ev.resolved) v = 0.96;
      else if (ev.success) {
        const d = vt - ev.joinT;
        if (d < 0.45 * spb) v = 1;
        else { const k = (d - 0.45 * spb) / (0.6 * spb); v = k >= 1 ? null : 1 - BM.easeInOut(k); }
      } else {
        const k = (vt - ev.failT) / (0.5 * spb);
        v = k >= 1 ? null : 0.96 * (1 - BM.easeOut(k));
      }
      if (v !== null) out = Math.max(out, v);
    }
    return out;
  };

  // Draw both halves with shadows, walking toward the middle by `tw`.
  BM.drawPair = (c, actors, rest, tw, vt, pulse, beat, ground, shade, o = {}) => {
    const joined = tw >= 1;
    actors.forEach((a, p) => {
      const dir = p ? 1 : -1;
      const pose = a.pose(vt, pulse);
      pose.x = BM.lerp(rest[p], 320, tw) + (pose.dx || 0);
      if ((tw > 0.05 || o.facing) && pose.eyes === 'open') pose.look = -dir;
      if (joined) { pose.eyes = 'happy'; pose.hop = o.joinedHop == null ? 14 : o.joinedHop; pose.tuck = 0.5; }
      if (pose.hop === 0 && !joined) pose.step = Math.floor(beat) % 2;
      c.fillStyle = shade;
      c.beginPath();
      c.ellipse(pose.x + dir * 30, ground + 3, Math.max(16, 40 - pose.hop * 0.3), 5, 0, 0, Math.PI * 2);
      c.fill();
      BM.drawHalf(c, Object.assign(pose, { ground }));
    });
  };

  // Score every required input; joint moments are counted separately for the results.
  BM.summarize = (game, list, strays = [0, 0]) => {
    const stats = [[], []];
    let total = 0, score = 0, joins = 0, joinOk = 0;
    for (const ev of list) {
      if (ev.void) continue;
      if (ev.need.length === 2) { joins++; if (ev.success) joinOk++; }
      for (const p of ev.need) {
        const r = ev.res[p] || { grade: 'miss' };
        stats[p].push(r);
        total++;
        score += r.grade === 'perfect' ? 1 : r.grade === 'ok' ? 0.75 : 0;
      }
    }
    const s = total ? score / (total + BM.STRAY * (strays[0] + strays[1])) : 0;
    return { game, score: s, tier: BM.tierOf(s), stats, joins, joinOk, strays };
  };
})();
