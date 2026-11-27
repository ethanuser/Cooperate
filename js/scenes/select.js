// Game select: each player has a half-circle cursor. A game opens only when both halves meet on
// its tile (forming a circle) and both push toward each other at once: D for P1, left arrow for P2.
(() => {
  const A = BM.audio;
  const BG = '#FFD23F', BG2 = '#FFC81A';
  const COLS = 4, ROWS = 2, TS = 92, GAP = 26;
  const X0 = (BM.W - (COLS * TS + (COLS - 1) * GAP)) / 2, Y0 = 70;
  const WIN = 0.16;

  // The playable games; the rest of the grid is locked for now.
  BM.games = [
    {
      id: 'pivot', name: 'Pivot', color: '#D7C8FF', levels: 11,
      scene: () => BM.scenes.pivotCard,
      lines: { hi: 'Not a scratch.', ok: 'A few scuffs. Nobody will notice.', ng: 'The couch has seen things.' },
      icon(c, x, y) {
        // a couch on the turn, a half at each end
        c.save();
        c.translate(x, y + 2);
        c.rotate(-0.45);
        c.fillStyle = '#1FA088';
        BM.rr(c, -26, -11, 52, 22, 6);
        c.fill();
        c.fillStyle = '#63E0C6';
        BM.rr(c, -18, -4, 17, 12, 3); c.fill();
        BM.rr(c, 1, -4, 17, 12, 3); c.fill();
        BM.drawHalfMark(c, 0, -30, 0, 12);
        BM.drawHalfMark(c, 1, 30, 0, 12);
        c.restore();
      }
    },
    {
      id: 'upAndOver', name: 'Up & Over', color: '#8FD8FF', levels: 9,
      scene: () => BM.scenes.upAndOverCard,
      lines: { hi: 'Up, over, and out.', ok: 'You got there together.', ng: 'Lost on the way.' },
      icon(c, x, y) {
        // red standing on blue, next to a ledge
        c.fillStyle = '#FFB627';
        c.fillRect(x + 12, y - 8, 22, 40);
        c.fillStyle = '#FFD98A';
        c.fillRect(x + 12, y - 8, 22, 4);
        BM.drawHalfMark(c, 1, x - 12, y + 22, 14);
        BM.drawHalfMark(c, 0, x - 4, y - 6, 14);
      }
    },
    {
      id: 'threeLegs', name: 'Three Legs', color: '#B8E986', levels: 6,
      scene: () => BM.scenes.threeLegsCard,
      lines: { hi: 'Ribbons all round.', ok: 'On the podium, just.', ng: 'Last across the line.' },
      icon(c, x, y) {
        // the joined pair from above, with three feet and the tie
        [-12, 0, 12].forEach((fx, i) => { c.fillStyle = BM.C.ink; c.beginPath(); c.ellipse(x + fx, y - 22 - (i === 1 ? 6 : 0), 4, 6, 0, 0, Math.PI * 2); c.fill(); });
        c.fillStyle = '#FFD23F';
        c.fillRect(x - 5, y - 27, 10, 4);
        BM.drawHalfMark(c, 0, x, y + 2, 22);
        BM.drawHalfMark(c, 1, x, y + 2, 22);
      }
    },
    {
      id: 'lantern', name: 'Lantern Lake', color: '#3B4A86', levels: 5,
      scene: () => BM.scenes.lanternCard,
      lines: { hi: 'Not a shadow left.', ok: 'The lake is quieter now.', ng: 'The dark crept in.', fail: 'The lantern went out.' },
      icon(c, x, y) {
        // the round boat with its lantern, and a gloom
        c.fillStyle = '#0B0B18';
        c.beginPath(); c.arc(x + 24, y - 20, 10, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#FFFFFF';
        c.fillRect(x + 19, y - 23, 3, 3); c.fillRect(x + 25, y - 23, 3, 3);
        c.fillStyle = '#7A522F';
        c.beginPath(); c.arc(x - 8, y + 10, 21, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#9C6B3F';
        c.beginPath(); c.arc(x - 8, y + 10, 18, 0, Math.PI * 2); c.fill();
        BM.drawHalfMark(c, 0, x - 8, y + 16, 9);
        BM.drawHalfMark(c, 1, x - 8, y + 4, 9);
        c.fillStyle = '#FFE9A8';
        c.beginPath(); c.arc(x + 10, y - 6, 5, 0, Math.PI * 2); c.fill();
      }
    },
    {
      id: 'molehills', name: 'Molehills', color: '#FFB38A',
      scene: () => BM.scenes.molehillsCard,
      lines: { hi: 'Not one got away.', ok: 'The lawn is mostly safe.', ng: 'The moles have won.' },
      icon(c, x, y) {
        // two holes, a mole up in one, a mallet in each colour
        [[-20, 0], [20, 1]].forEach(([dx]) => {
          c.fillStyle = '#6E4530';
          c.beginPath(); c.ellipse(x + dx, y + 26, 16, 6, 0, 0, Math.PI * 2); c.fill();
        });
        c.fillStyle = '#8C6A5A';
        BM.rr(c, x - 30, y + 2, 20, 24, 10); c.fill();
        c.fillStyle = BM.C.ink;
        c.beginPath(); c.arc(x - 24, y + 10, 2, 0, Math.PI * 2); c.arc(x - 16, y + 10, 2, 0, Math.PI * 2); c.fill();
        c.fillStyle = BM.C.p1;
        BM.rr(c, x - 32, y - 26, 24, 13, 5); c.fill();
        c.fillStyle = BM.C.p2;
        BM.rr(c, x + 8, y - 20, 24, 13, 5); c.fill();
        c.strokeStyle = '#7A522F'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(x - 20, y - 13); c.lineTo(x - 20, y - 32); c.moveTo(x + 20, y - 7); c.lineTo(x + 20, y - 30); c.stroke();
      }
    },
    {
      id: 'camp', name: 'Campfire', color: '#FFE2A8', levels: 5,
      scene: () => BM.scenes.campCard,
      lines: { hi: 'Warm, fed and finished early.', ok: 'Built it, in the end.', ng: 'A long few nights.', fail: 'The wild won this time.' },
      icon(c, x, y) {
        // two crossed logs and a flame, a half warming up on either side
        c.fillStyle = '#6B4226';
        c.save(); c.translate(x, y + 14);
        for (const a of [0.45, -0.45]) { c.save(); c.rotate(a); BM.rr(c, -20, -5, 40, 10, 5); c.fill(); c.restore(); }
        c.restore();
        c.fillStyle = '#FF8C42';
        c.beginPath(); c.moveTo(x - 13, y + 10); c.quadraticCurveTo(x, y - 34, x + 13, y + 10); c.closePath(); c.fill();
        c.fillStyle = '#FFD23F';
        c.beginPath(); c.moveTo(x - 6, y + 10); c.quadraticCurveTo(x, y - 14, x + 6, y + 10); c.closePath(); c.fill();
        BM.drawHalfMark(c, 0, x - 34, y + 8, 12);
        BM.drawHalfMark(c, 1, x + 34, y + 8, 12);
      }
    },

    {
      id: 'roundUp', name: 'Round Up', color: '#A8E07A', levels: 6,
      scene: () => BM.scenes.roundUpCard,
      lines: { hi: 'Every last one, home.', ok: 'They got there in the end.', ng: 'The sheep are in charge.' },
      icon(c, x, y) {
        // two halves with a rope between them, a sheep in the loop
        c.strokeStyle = '#E2C28F'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(x - 28, y - 16); c.quadraticCurveTo(x + 22, y + 4, x - 28, y + 24); c.stroke();
        BM.drawHalfMark(c, 0, x - 28, y - 16, 11);
        BM.drawHalfMark(c, 1, x - 28, y + 24, 11);
        c.fillStyle = '#FFFFFF';
        for (const [dx, dy] of [[-4, -3], [-4, 3], [3, -4], [3, 4], [0, 0]]) { c.beginPath(); c.arc(x + 18 + dx, y + 4 + dy, 6, 0, Math.PI * 2); c.fill(); }
        c.fillStyle = '#3A3A50';
        c.beginPath(); c.ellipse(x + 28, y + 4, 4, 3, 0, 0, Math.PI * 2); c.fill();
      }
    },
    {
      id: 'hoist', name: 'Hoist', color: '#B79CD9', levels: 6,
      scene: () => BM.scenes.hoistCard,
      lines: { hi: 'Steady hands, both of you.', ok: 'It got there, wobbling.', ng: 'The holes won.' },
      icon(c, x, y) {
        // a tilted plank on two ropes with a ball, and a lit hole above
        c.fillStyle = '#2B1E3A';
        c.beginPath(); c.arc(x + 14, y - 22, 7, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#FFD23F'; c.lineWidth = 2;
        c.beginPath(); c.arc(x + 14, y - 22, 10, 0, Math.PI * 2); c.stroke();
        c.strokeStyle = '#E2C28F'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(x - 36, y - 40); c.lineTo(x - 36, y + 4); c.moveTo(x + 36, y - 40); c.lineTo(x + 36, y + 16); c.stroke();
        c.strokeStyle = '#B86B2E'; c.lineWidth = 6; c.lineCap = 'round';
        c.beginPath(); c.moveTo(x - 36, y + 4); c.lineTo(x + 36, y + 16); c.stroke();
        c.fillStyle = '#FFFFFF';
        c.beginPath(); c.arc(x - 4, y + 1, 6, 0, Math.PI * 2); c.fill();
        BM.drawHalfMark(c, 0, x - 36, y + 30, 9);
        BM.drawHalfMark(c, 1, x + 36, y + 30, 9);
      }
    }
  ];
  // A game's medal: its best tier, or for a game with levels, its worst level once all are cleared.
  BM.gameTier = g => {
    if (!g.levels) return BM.save.get('best', {})[g.id];
    const lv = BM.save.get('levels', {})[g.id] || {}, rank = { ng: 0, ok: 1, hi: 2 };
    let worst = null;
    for (let i = 0; i < g.levels; i++) {
      if (!lv[i]) return null;
      if (!worst || rank[lv[i]] < rank[worst]) worst = lv[i];
    }
    return worst;
  };
  const tileOf = i => ({ x: X0 + (i % COLS) * (TS + GAP), y: Y0 + Math.floor(i / COLS) * (TS + GAP) });
  const toward = (p, dir) => (p === 0 ? dir === 'right' : dir === 'left') || dir === 'tap';

  BM.scenes.select = {
    enter() {
      if (!this.cur) this.cur = [0, 1];
      this.vis = this.cur.map(i => { const t = tileOf(i); return { x: t.x + TS / 2, y: t.y }; });
      this.pend = [null, null];
      this.confirmT = -1;
      this.shake = -9;
      this.meet = new BM.Meet();
      BM.playLobby();
    },
    onAudio() { BM.playLobby(); },
    joined() { return this.cur[0] === this.cur[1]; },

    move(p, dir) {
      let col = this.cur[p] % COLS, row = Math.floor(this.cur[p] / COLS);
      if (dir === 'left') col--; else if (dir === 'right') col++;
      else if (dir === 'up') row--; else if (dir === 'down') row++;
      else return;
      col = BM.clamp(col, 0, COLS - 1);
      row = BM.clamp(row, 0, ROWS - 1);
      const next = row * COLS + col;
      if (next !== this.cur[p]) { this.cur[p] = next; A.sfx.move(p); }
    },

    update(dt, events) {
      const now = BM.perf();
      if (this.confirmT > 0) {
        if (now - this.confirmT > 0.55) BM.go(BM.games[this.cur[0]].scene());
        return;
      }
      for (const e of events) {
        if (e.type === 'pause') { BM.go(BM.scenes.title); return; }
        if (e.type !== 'press') continue;
        const p = e.p;
        if (this.joined() && toward(p, e.dir)) {
          this.meet.press(p, now);
          const o = this.pend[1 - p];
          if (o && Math.abs(e.perf - o.perf) <= WIN) {
            this.pend = [null, null];
            this.confirm();
            continue;
          }
          this.pend[p] = { dir: e.dir, perf: e.perf, until: now + WIN };
        } else {
          this.move(p, e.dir);
        }
      }
      for (const p of [0, 1]) {
        const pd = this.pend[p];
        if (pd && now > pd.until) { this.pend[p] = null; if (pd.dir !== 'tap') this.move(p, pd.dir); }
      }
      const k = 1 - Math.pow(0.00002, dt);
      this.cur.forEach((i, p) => {
        const t = tileOf(i);
        this.vis[p].x = BM.lerp(this.vis[p].x, t.x + TS / 2, k);
        this.vis[p].y = BM.lerp(this.vis[p].y, t.y, k);
      });
    },

    confirm() {
      const i = this.cur[0], t = tileOf(i);
      if (!BM.games[i]) {
        this.shake = BM.perf();
        A.sfx.nope();
        return;
      }
      this.confirmT = BM.perf();
      this.meet.join(this.confirmT);
      // both halves close on the same seam, wherever they were coming from
      this.vis.forEach(v => { v.x = t.x + TS / 2; v.y = t.y; });
      A.sfx.highFive();
      BM.fx.add({ type: 'ring', x: t.x + TS / 2, y: t.y - 8, r0: 20, r1: 90, dur: 0.5, w: 6 });
    },

    draw(c) {
      const now = BM.perf(), pulse = A.pulse();
      BM.stripes(c, BG, BG2, now);

      // corner key hints, medal count
      BM.drawCluster(c, 0, 52, 34, 14, {});
      BM.drawCluster(c, 1, BM.W - 52, 34, 14, {});
      const medals = BM.games.filter(g => BM.gameTier(g) === 'hi').length;
      c.fillStyle = BM.C.ink;
      BM.rr(c, 290, 18, 60, 32, 16);
      c.fill();
      c.fillStyle = BM.C.gold;
      c.beginPath();
      c.arc(308, 34, 9, 0, Math.PI * 2);
      c.fill();
      BM.text(c, String(medals), 332, 35, { size: 18, color: '#FFFFFF' });

      // tiles
      const shakeK = now - this.shake < 0.35 ? Math.sin((now - this.shake) * 60) * 5 * (1 - (now - this.shake) / 0.35) : 0;
      for (let i = 0; i < COLS * ROWS; i++) {
        const t = tileOf(i), g = BM.games[i];
        const hover = this.cur[0] === i || this.cur[1] === i;
        const both = this.cur[0] === i && this.cur[1] === i;
        const s = both ? 1.1 + pulse * 0.03 : hover ? 1.04 : 1;
        const sx = both ? shakeK : 0;
        c.save();
        c.translate(t.x + TS / 2 + sx, t.y + TS / 2);
        c.scale(s, s);
        c.fillStyle = 'rgba(27,27,47,0.18)';
        BM.rr(c, -TS / 2, -TS / 2 + 6, TS, TS, 20);
        c.fill();
        c.fillStyle = g ? g.color : '#F3E6C4';
        BM.rr(c, -TS / 2, -TS / 2, TS, TS, 20);
        c.fill();
        // whoever is on this tile outlines it in their colour (dark when it's both of you)
        if (hover) {
          c.strokeStyle = both ? BM.C.ink : this.cur[0] === i ? BM.C.p1 : BM.C.p2;
          c.lineWidth = 5;
          BM.rr(c, -TS / 2 - 3, -TS / 2 - 3, TS + 6, TS + 6, 22);
          c.stroke();
        }
        if (g) {
          c.save();
          c.scale(TS / 100, TS / 100);
          g.icon(c, 0, 0);
          c.restore();
          const tier = BM.gameTier(g);
          if (tier) {
            c.fillStyle = tier === 'hi' ? BM.C.gold : tier === 'ok' ? '#FFFFFF' : 'rgba(27,27,47,0.25)';
            c.beginPath();
            c.arc(TS / 2 - 14, -TS / 2 + 14, 7, 0, Math.PI * 2);
            c.fill();
          }
        } else {
          BM.text(c, '?', 0, 4, { size: 42, color: '#DCCB9F' });
        }
        c.restore();
      }

      // cursors: each half sits with its flat edge on the tile center, so two on one tile make a circle
      [0, 1].forEach(p => {
        const v = this.vis[p];
        const bob = pulse * 4;
        const sep = this.joined() ? this.meet.offset(p, now, 9) : 0;
        // the halves sit on the tile's top edge, so it's clear which tile they're on
        BM.drawHalfMark(c, p, v.x + (p ? sep : -sep), v.y + 2 - bob, 17);
      });

      // bottom line: game name when joined, otherwise a "meet up" icon
      if (this.joined()) {
        const g = BM.games[this.cur[0]];
        BM.text(c, g ? g.name : '???', 320, 306, { size: 28, color: BM.C.ink });
        if (g) {
          const k = (Math.sin(now * 8) + 1) / 2;
          BM.drawKey(c, 'right', 180 + k * 4, 306, 24, { fill: BM.C.p1, color: '#FFFFFF', down: this.pend[0] });
          BM.drawKey(c, 'left', 460 - k * 4, 306, 24, { fill: BM.C.p2, color: '#FFFFFF', down: this.pend[1] });
          BM.caption(c, 'Push toward each other together to play', 320, 338, { size: 13 });
        }
      } else {
        const gap = 10 + 18 * (0.5 + 0.5 * Math.sin(now * 4));
        BM.drawHalfMark(c, 0, 320 - gap, 308, 13);
        BM.drawHalfMark(c, 1, 320 + gap, 308, 13);
        BM.caption(c, 'Both stand on the same game', 320, 338, { size: 13 });
      }
    }
  };
})();
