// Molehills: one row of six holes, two mallets. Left and right move your mallet a hole (hold to
// slide); down whacks. Moles rise for two beats, stay up a moment and sink again; whack one any time
// it's up, whichever of you gets there. Mallets can't pass each other, so red always has the left of the row and blue the
// right, and where the line between you sits is up to you. Hoppers jump out of the hole: swat them
// with up. A gold mole fills two holes and needs both mallets on it, whacking together.
// Whacking an empty hole is a stray and costs you.
(() => {
  const A = BM.audio;
  const BG = '#FFB38A', BG2 = '#FFA574', LAWN = '#7CCB5B', LAWN2 = '#6BBB4C', DIRT = '#8A5A3C', DIRT2 = '#6E4530';
  const MOLE = '#8C6A5A', MOLE2 = '#B48C78', NOSE = '#FF8FB1', HOP = '#7BD389', HOP2 = '#4FB067';
  const N = 6, HX = i => 95 + i * 90, HY = 262;
  const SONG_BEATS = 84;

  // The chart: [beat, hole, kind]. kind: 'm' mole (down), 'h' hopper (up), 'g' gold (holes i and i+1).
  const BPM = 92, LEAD = 2;   // moles start showing two beats before they're due
  // A mole can be hit from half a beat before it's fully up until it's back in its hole: it's
  // about getting there in time, not hitting the exact beat.
  const EARLY = 0.5, STAY = 0.6, GONE = 1.1;
  const CHART = (() => {
    const out = [];
    const add = (b, h, k = 'm') => out.push([b, h, k]);
    // warm up: one at a time, side to side
    [[4, 1], [6, 4], [8, 0], [10, 5], [12, 2], [14, 3]].forEach(([b, h]) => add(b, h));
    // pairs on the beat, apart
    [[16, 0, 4], [18, 1, 5], [20, 2, 5], [22, 0, 3]].forEach(([b, a, c]) => { add(b, a); add(b, c); });
    // hoppers join in
    [[24, 2, 'm'], [25, 3, 'h'], [26, 1, 'h'], [27, 4, 'm'], [28, 0, 'm'], [29, 5, 'h'], [30, 2, 'h'], [31, 3, 'm']].forEach(([b, h, k]) => add(b, h, k));
    // gold: both mallets together
    add(32, 2, 'g'); add(34, 0); add(34, 5); add(36, 0, 'g'); add(38, 4, 'h'); add(40, 4, 'g');
    // a mixed bag
    [[42, 0, 'm'], [42, 5, 'm'], [43, 1, 'h'], [44, 4, 'h'], [45, 2, 'm'], [46, 3, 'm'], [47, 0, 'h'], [48, 5, 'h']].forEach(([b, h, k]) => add(b, h, k));
    // the line between you moves: everything leans right, then left
    [[50, 4, 'm'], [51, 5, 'm'], [52, 3, 'h'], [53, 4, 'm'], [54, 2, 'm'], [56, 1, 'm'], [57, 0, 'm'], [58, 2, 'h'], [59, 1, 'm'], [60, 3, 'm']].forEach(([b, h, k]) => add(b, h, k));
    // gold chase: the pair slides along the row
    add(62, 0, 'g'); add(64, 2, 'g'); add(66, 4, 'g'); add(68, 2, 'g');
    // finish
    add(70, 0); add(70, 5); add(71, 1, 'h'); add(71, 4, 'h'); add(72, 2); add(73, 3); add(74, 1, 'g'); add(76, 3, 'g');
    return out.sort((a, b) => a[0] - b[0]);
  })();

  function popSound(t, hole, kind) {
    const base = 60 + hole * 2;
    if (kind === 'h') A.tone(t, A.mtof(base + 12), 0.18, { type: 'square', vol: 0.05, glide: A.mtof(base + 19), glideTime: 0.15, filter: 2400 });
    else if (kind === 'g') { [0, 4, 7].forEach((s, i) => A.pluck(t + i * 0.03, base + 12 + s, 0.25, 0.06, 'triangle')); }
    else A.tone(t, A.mtof(base), 0.12, { type: 'sine', vol: 0.18, glide: A.mtof(base + 7), glideTime: 0.1 });
  }

  // ---------- drawing ----------
  function drawBackdrop(c, pulse) {
    c.fillStyle = BG;
    c.fillRect(0, 0, BM.W, BM.H);
    c.fillStyle = BG2;
    c.beginPath();
    c.arc(540, 70, 70 + pulse * 3, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = LAWN;
    c.fillRect(0, 200, BM.W, BM.H - 200);
    c.fillStyle = LAWN2;
    for (let x = 10; x < BM.W; x += 40) c.fillRect(x, 200, 20, BM.H - 200);
  }
  function drawHole(c, x, y) {
    c.fillStyle = DIRT;
    c.beginPath();
    c.ellipse(x, y + 4, 38, 16, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = DIRT2;
    c.beginPath();
    c.ellipse(x, y, 28, 10, 0, 0, Math.PI * 2);
    c.fill();
  }
  // A mole rising out of its hole (k 0 hidden to 1 fully up). Hoppers jump clear of the hole.
  function drawMole(c, x, y, kind, k, o = {}) {
    if (k <= 0) return;
    c.save();
    c.beginPath();
    c.rect(x - 60, 0, 120, y + 2);
    if (kind !== 'h') c.clip();
    const w = kind === 'g' ? 1.9 : 1, rise = kind === 'h' ? k * 70 : k * 38;
    const by = y + 26 - rise, squash = o.bonk ? 0.55 : 1;
    c.translate(x, by + 22);
    c.scale(1, squash);
    c.translate(0, -22);
    c.fillStyle = kind === 'g' ? BM.C.gold : kind === 'h' ? HOP : MOLE;
    BM.rr(c, -22 * w, -6, 44 * w, 52, 22);
    c.fill();
    c.fillStyle = kind === 'g' ? '#FFE48A' : kind === 'h' ? HOP2 : MOLE2;
    BM.rr(c, -14 * w, 8, 28 * w, 30, 14);
    c.fill();
    c.fillStyle = BM.C.ink;
    const eyes = o.bonk ? 'x' : 'o';
    [-1, 1].forEach(s => {
      const ex = s * (kind === 'g' ? 16 : 9), ey = 6;
      if (eyes === 'x') { c.strokeStyle = BM.C.ink; c.lineWidth = 2.5; c.beginPath(); c.moveTo(ex - 3, ey - 3); c.lineTo(ex + 3, ey + 3); c.moveTo(ex + 3, ey - 3); c.lineTo(ex - 3, ey + 3); c.stroke(); }
      else { c.beginPath(); c.arc(ex, ey, 2.6, 0, Math.PI * 2); c.fill(); }
    });
    c.fillStyle = NOSE;
    c.beginPath();
    c.arc(0, 13, 4, 0, Math.PI * 2);
    c.fill();
    if (kind === 'h') {
      // hopper: springy legs and ears
      c.fillStyle = HOP2;
      c.beginPath(); c.ellipse(-12, -8, 5, 10, -0.3, 0, Math.PI * 2); c.ellipse(12, -8, 5, 10, 0.3, 0, Math.PI * 2); c.fill();
    }
    c.restore();
  }
  // A player's half standing behind the row, holding a mallet over hole `x`.
  function drawMallet(c, p, x, swing, up) {
    const dir = p ? 1 : -1;
    c.save();
    c.translate(x, 168);
    // the half, small, behind the hole
    BM.drawHalf(c, { side: p, x: -dir * 6, ground: 40, scale: 0.42, tuck: swing * 0.6, look: 0 });
    // the mallet: handle from the half to the head; swings down on a whack, flips up for a swat
    c.translate(0, 8);
    c.strokeStyle = '#7A522F';
    c.lineWidth = 5;
    c.lineCap = 'round';
    const hy = up ? 60 - up * 46 : 40 + swing * 40;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, hy);
    c.stroke();
    c.fillStyle = p ? BM.C.p2 : BM.C.p1;
    BM.rr(c, -18, hy - 10, 36, 20, 8);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.35)';
    BM.rr(c, -14, hy - 7, 10, 14, 4);
    c.fill();
    c.restore();
  }

  // ---------- title card ----------
  BM.scenes.molehillsCard = BM.makeCard({
    title: 'Molehills',
    next: () => BM.scenes.molehills,
    drawBg: (c, now, pulse) => drawBackdrop(c, pulse),
    drawTeach(c, now) {
      const y = 92;
      [150, 320, 490].forEach(x => BM.cardPanel(c, x, y, 150, 150));
      const k = (now * 1.2) % 1;
      // 1: move, then whack on the beat
      drawHole(c, 150, y + 104);
      drawMole(c, 150, y + 104, 'm', Math.min(1, k * 2), { bonk: k > 0.55 });
      BM.drawPlayerKey(c, 0, 'left', 116, y + 18, 20);
      BM.drawPlayerKey(c, 0, 'right', 138, y + 18, 20);
      BM.drawPlayerKey(c, 0, 'down', 170, y + 18, 20, { down: k > 0.5 && k < 0.65 });
      BM.caption(c, 'Get there, whack it', 150, y + 138, { size: 14 });
      // 2: hoppers: swat up
      drawHole(c, 320, y + 104);
      drawMole(c, 320, y + 104, 'h', Math.sin(Math.min(1, k * 1.6) * Math.PI / 2), { bonk: k > 0.6 });
      BM.drawPlayerKey(c, 1, 'up', 320, y + 18, 20, { down: k > 0.55 && k < 0.7 });
      BM.caption(c, 'Hoppers: swat up', 320, y + 138, { size: 14 });
      // 3: gold needs both, side by side
      drawHole(c, 470, y + 104); drawHole(c, 510, y + 104);
      drawMole(c, 490, y + 104, 'g', Math.min(1, k * 2), { bonk: k > 0.55 });
      BM.drawPlayerKey(c, 0, 'down', 474, y + 18, 20, { down: k > 0.5 && k < 0.65 });
      BM.drawPlayerKey(c, 1, 'down', 506, y + 18, 20, { down: k > 0.5 && k < 0.65 });
      BM.caption(c, 'Gold: both at once', 490, y + 138, { size: 14 });
      BM.caption(c, "Mallets can't pass. Share the row.", 320, 268, { size: 14 });
    }
  });

  // ---------- the game ----------
  BM.scenes.molehills = Object.assign({
    enter() {
      this.offset = BM.save.get('offset', [0, 0]);
      this.pos = [1, 4];
      this.swing = [[-9, 'down'], [-9, 'down']];
      this.bumpT = [-9, -9];
      this.holdT = [0, 0];
      this.moles = CHART.map(([b, h, k]) => ({ beat: b, hole: h, kind: k, res: [undefined, undefined], need: k === 'g' ? [0, 1] : [], resolved: false, success: null, popped: false }));
      this.strays = [0, 0];
      this.done = -1;
      this.handle = null;
      this.initPause();
      this.startSong();
    },
    exit() { this.endPause(); A.stop(); },
    onAudio() { if (!this.handle) this.startSong(); },
    startSong() {
      const song = BM.songs.molehills(SONG_BEATS, () => {}, BPM);
      this.handle = A.play(song);
      if (!this.handle) return;
      for (const m of this.moles) { m.T = this.handle.timeOf(m.beat); m.C = this.handle.timeOf(m.beat - LEAD); }
    },

    // Which mallet (if any) is over hole h.
    whoAt(h) { return this.pos[0] === h ? 0 : this.pos[1] === h ? 1 : -1; },
    covers(m, h) { return m.hole === h || (m.kind === 'g' && m.hole + 1 === h); },

    update(dt, events) {
      const now = BM.perf();
      if (!this.handle) return;
      if (this.updatePaused(events, now)) return;
      const vt = A.heard();
      for (const e of events) {
        if (e.type === 'pause') { this.pause(); return; }
        if (e.type !== 'press') continue;
        if (e.dir === 'left' || e.dir === 'right') { this.move(e.p, e.dir === 'left' ? -1 : 1, vt); this.holdT[e.p] = now + 0.22; }
        else this.whack(e.p, e.dir, e.at - A.latency() - (this.offset[e.p] || 0), vt);
      }
      // holding left or right keeps the mallet sliding along the row
      for (const p of [0, 1]) {
        const h = BM.input.held[p], d = (h.has('right') ? 1 : 0) - (h.has('left') ? 1 : 0);
        if (d && now >= this.holdT[p]) { this.move(p, d, vt); this.holdT[p] = now + 0.1; }
      }
      for (const m of this.moles) {
        if (!m.popped && vt >= m.C - 0.02) { m.popped = true; popSound(A.ctx.currentTime, m.hole, m.kind); }
        if (m.resolved || vt < m.T + GONE * this.handle.spb) continue;
        // too late: whoever was nearest takes the miss (gold: both)
        if (m.kind === 'g') { for (const p of [0, 1]) if (m.res[p] === undefined) m.res[p] = { grade: 'miss' }; }
        else if (!m.need.length) { const p = Math.abs(this.pos[0] - m.hole) <= Math.abs(this.pos[1] - m.hole) ? 0 : 1; m.need = [p]; m.res[p] = { grade: 'miss' }; }
        this.resolve(m, vt);
      }
      if (this.done < 0 && vt > this.handle.timeOf(SONG_BEATS - 4) + 1.4) {
        this.done = now;
        BM.go(BM.scenes.results, BM.summarize('molehills', this.moles, this.strays));
      }
    },

    move(p, d, vt) {
      const to = this.pos[p] + d;
      if (to < 0 || to >= N) return;
      if (this.pos[1 - p] === to) { this.bumpT[p] = vt; A.wood(A.ctx.currentTime, 400, 0.1, 'sfx'); return; }
      this.pos[p] = to;
      A.tone(A.ctx.currentTime, p ? 520 : 440, 0.04, { type: 'triangle', vol: 0.04, bus: 'sfx' });
    },

    whack(p, dir, tIn, vt) {
      if (dir !== 'down' && dir !== 'up') return;
      this.swing[p] = [vt, dir];
      const h = this.pos[p], t = A.ctx.currentTime;
      // the nearest open mole in this hole
      let best = null, bestErr = 1;
      for (const m of this.moles) {
        if (m.resolved || m.T === undefined || !this.covers(m, h) || m.res[p] !== undefined) continue;
        if (m.kind !== 'g' && m.need.length) continue;
        const err = tIn - m.T;
        const spb = this.handle.spb;
        if (err >= -EARLY * spb && err <= GONE * spb && Math.abs(err) < Math.abs(bestErr)) { best = m; bestErr = err; }
      }
      if (!best) {
        this.strays[p]++;
        A.noiseHit(t, 0.06, { vol: 0.12, type: 'lowpass', freq: 500, bus: 'sfx' });
        return;
      }
      const want = best.kind === 'h' ? 'up' : 'down';
      const grade = dir !== want ? 'miss' : 'perfect';
      if (best.kind !== 'g') best.need = [p];
      best.res[p] = { err: bestErr, grade, wrong: dir !== want };
      if (grade === 'miss') A.tone(t, 150, 0.12, { type: 'square', vol: 0.08, glide: 90, bus: 'sfx', filter: 900 });
      else { A.kick(t, 0.5); A.wood(t, best.kind === 'h' ? 1800 : 1200, 0.2, 'sfx'); }
      if (best.need.every(q => best.res[q] !== undefined)) this.resolve(best, vt);
    },

    resolve(m, vt) {
      m.resolved = true;
      m.success = m.need.every(p => m.res[p].grade !== 'miss');
      m.endT = vt;
      if (m.success) {
        const x = m.kind === 'g' ? (HX(m.hole) + HX(m.hole + 1)) / 2 : HX(m.hole);
        BM.fx.add({ type: 'ring', x, y: HY - 20, r0: 10, r1: m.kind === 'g' ? 70 : 40, dur: 0.35, w: 4 });
        if (m.kind === 'g') { A.clap(A.ctx.currentTime, 0.4); [72, 76, 79].forEach((n, i) => A.pluck(A.ctx.currentTime + i * 0.03, n, 0.3, 0.08, 'triangle', 'sfx')); }
      }
    },

    draw(c) {
      const now = BM.perf(), vt = A.heard();
      const pulse = this.paused ? 0 : A.pulse();
      drawBackdrop(c, pulse);
      // the line between your halves of the row
      const split = (HX(this.pos[0]) + HX(this.pos[1])) / 2;
      c.fillStyle = 'rgba(242,66,60,0.10)';
      c.fillRect(0, 210, split, 90);
      c.fillStyle = 'rgba(46,91,255,0.10)';
      c.fillRect(split, 210, BM.W - split, 90);
      for (let i = 0; i < N; i++) drawHole(c, HX(i), HY);
      // moles: rising for a beat, up on the beat, then gone
      const spb = this.handle ? this.handle.spb : 0.5;
      for (const m of this.moles) {
        if (m.T === undefined || vt < m.C - 0.02) continue;
        const x = m.kind === 'g' ? (HX(m.hole) + HX(m.hole + 1)) / 2 : HX(m.hole);
        let k;
        if (m.resolved) {
          const d = vt - m.endT;
          if (d > 0.35) continue;
          k = m.success ? 1 - d / 0.35 : Math.max(0, 1 - d / 0.2);
        } else if (vt < m.T + STAY * spb) k = BM.clamp((vt - m.C) / (spb * LEAD), 0, 1);
        else k = BM.clamp(1 - (vt - m.T - STAY * spb) / ((GONE - STAY) * spb), 0, 1);
        const hopK = m.kind === 'h' ? Math.sin(BM.clamp((vt - m.C) / (spb * LEAD), 0, 1) * Math.PI / 2) : k;
        drawMole(c, x, HY, m.kind, m.kind === 'h' && !m.resolved ? hopK : k, { bonk: m.resolved && m.success });
      }
      // mallets
      [0, 1].forEach(p => {
        const [st, dir] = this.swing[p], d = vt - st;
        const sw = d >= 0 && d < 0.18 ? Math.sin((d / 0.18) * Math.PI) : 0;
        const bump = vt - this.bumpT[p] < 0.15 ? Math.sin(((vt - this.bumpT[p]) / 0.15) * Math.PI) * (p ? 8 : -8) : 0;
        drawMallet(c, p, HX(this.pos[p]) + bump, dir === 'down' ? sw : 0, dir === 'up' ? sw : 0);
      });
      if (this.paused) this.drawPause(c, now);
    }
  }, BM.Pausable);

  BM.molehillsData = { CHART, N };
})();
