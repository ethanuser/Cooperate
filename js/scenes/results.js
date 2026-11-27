// Results: one picture per tier, one line, and a shared timing strip for each player. No winner.
(() => {
  const A = BM.audio;
  const TIERS = {
    hi: { word: 'Superb', line: 'A perfect circle.', bg: '#FFD23F', bg2: '#FFC81A', ground: '#FF9F1C' },
    ok: { word: 'OK', line: 'Close enough to roll.', bg: '#B5F2D6', bg2: '#A6EDCD', ground: '#7FDDB3' },
    ng: { word: 'Try again', line: 'There was a gap.', bg: '#A9B4D8', bg2: '#9EAAD1', ground: '#8794C2' }
  };
  const G = 250;
  const OK = 0.12;

  function jingle(tier) {
    if (!A.ctx) return;
    const t = A.ctx.currentTime + 0.75;
    const seq = tier === 'hi' ? [65, 69, 72, 77, 81] : tier === 'ok' ? [65, 69, 72] : [64, 60];
    seq.forEach((m, i) => A.pluck(t + i * 0.11, m, tier === 'ng' ? 0.5 : 0.3, 0.12, 'triangle', 'sfx'));
    if (tier === 'hi') A.clap(t + seq.length * 0.11, 0.4);
  }

  BM.scenes.results = {
    enter(r) {
      this.r = r;
      this.t0 = BM.perf();
      this.hf = new BM.HighFive(0.18);
      this.meet = new BM.Meet();
      this.leaving = false;
      const rank = { ng: 0, ok: 1, hi: 2 };
      if (r.level != null) {
        // movement games keep a best per level; a failed try doesn't count as cleared
        if (!r.fail) {
          const lv = BM.save.get('levels', {}), g = lv[r.game] = lv[r.game] || {};
          if (!g[r.level] || rank[r.tier] > rank[g[r.level]]) { g[r.level] = r.tier; BM.save.set('levels', lv); }
        }
      } else {
        const best = BM.save.get('best', {});
        if (!best[r.game] || rank[r.tier] > rank[best[r.game]]) { best[r.game] = r.tier; BM.save.set('best', best); }
      }
      A.stop();
      jingle(r.tier);
    },
    exit() { BM.playLobby(); },
    update(dt, events) {
      if (this.leaving || BM.perf() - this.t0 < 1.2) return;
      for (const e of events) {
        const back = () => BM.go(this.r.back || BM.scenes.select, this.r.backArg);
        if (e.type === 'pause') { this.leaving = true; back(); return; }
        if (e.type === 'reset' && this.r.retry) { this.leaving = true; BM.go(this.r.retry, this.r.retryArg); return; }
        if (e.type === 'press') this.meet.press(e.p, BM.perf());
        if (e.type === 'press' && this.hf.press(e.p, e.perf)) {
          this.meet.join(BM.perf());
          this.leaving = true;
          A.sfx.highFive();
          back();
        }
      }
    },
    draw(c) {
      const now = BM.perf(), t = now - this.t0;
      const tier = TIERS[this.r.tier];
      BM.stripes(c, tier.bg, tier.bg2, this.r.tier === 'hi' ? now : 0);
      c.fillStyle = tier.ground;
      c.fillRect(0, G, BM.W, BM.H - G);
      this.drawPicture(c, now, t);

      // the verdict stamps in after a beat
      const k = BM.clamp((t - 0.7) / 0.35, 0, 1);
      if (k > 0) {
        c.save();
        c.translate(320, 46);
        const s = BM.easeOutBack(k);
        c.scale(s, s);
        c.rotate(-0.04);
        BM.text(c, tier.word, 0, 6, { size: 54, color: BM.C.ink });
        BM.text(c, tier.word, 0, 0, { size: 54, color: '#FFFFFF' });
        c.restore();
        c.globalAlpha = BM.clamp((t - 1.0) / 0.3, 0, 1);
        const game = BM.games.find(g => g.id === this.r.game);
        const line = (this.r.fail && game && game.lines && game.lines.fail) || (game && game.lines && game.lines[this.r.tier]) || tier.line;
        BM.text(c, line, 320, 84, { size: 20, color: BM.C.ink });
        c.globalAlpha = 1;
      }

      if (t > 1.2) this.drawTiming(c);
      if (t > 1.2) {
        this.meet.draw(c, 600, 330, 13, now);
        BM.caption(c, 'Together', 600, 350, { size: 12 });
        if (this.r.retry) {
          BM.drawKey(c, 'R', 40, 330, 22, {});
          BM.drawIcon(c, 'reset', 64, 330, 16);
        }
      }
    },

    drawPicture(c, now, t) {
      const tierId = this.r.tier;
      const beat = now * 104 / 60;
      const pulse = Math.exp(-(beat % 1) * 6);
      if (tierId === 'hi') {
        // the circle bounces on the beat while flowers pop up around it
        for (let i = 0; i < 9; i++) {
          const fx = 60 + i * 65, fy = G + 12 + (i % 2) * 8;
          const g = BM.easeOutBack(BM.clamp((t - 0.2 - i * 0.07) / 0.3, 0, 1));
          c.fillStyle = [BM.C.p1, BM.C.p2, '#FFFFFF'][i % 3];
          for (let j = 0; j < 5; j++) {
            const a = (j / 5) * Math.PI * 2 + now;
            c.beginPath();
            c.arc(fx + Math.cos(a) * 8 * g, fy + Math.sin(a) * 8 * g, 5 * g, 0, Math.PI * 2);
            c.fill();
          }
          c.fillStyle = BM.C.ink;
          c.beginPath();
          c.arc(fx, fy, 4 * g, 0, Math.PI * 2);
          c.fill();
        }
        const hop = Math.abs(Math.sin(beat * Math.PI)) * 12;
        for (const p of [0, 1]) BM.drawHalf(c, { side: p, x: 320, ground: G, hop, tuck: hop / 12, eyes: 'happy', squash: hop < 2 ? 0.08 : 0 });
      } else if (tierId === 'ok') {
        for (const p of [0, 1]) {
          const blink = ((now + p * 1.3) % 3) < 0.12;
          BM.drawHalf(c, { side: p, x: p ? 352 : 288, ground: G, squash: pulse * 0.04, eyes: blink ? 'blink' : p ? 'open' : 'happy', look: p ? -1 : 1, step: Math.floor(beat) % 2 });
        }
      } else {
        for (const p of [0, 1]) {
          const x = p ? 470 : 170;
          BM.drawHalf(c, { side: p, x, ground: G, eyes: 'sad', squash: 0.05 });
          // a small rain cloud over each
          const cx = x + (p ? 30 : -30), cy = 74;
          c.fillStyle = '#E8ECF7';
          for (const [dx, dy, r] of [[-16, 4, 13], [0, -4, 17], [17, 4, 12]]) {
            c.beginPath();
            c.arc(cx + dx, cy + dy, r, 0, Math.PI * 2);
            c.fill();
          }
          c.strokeStyle = '#E8ECF7';
          c.lineWidth = 3;
          c.lineCap = 'round';
          for (let i = 0; i < 3; i++) {
            const k = (now * 1.6 + i / 3) % 1;
            const dx = -12 + i * 12;
            c.globalAlpha = 1 - k;
            c.beginPath();
            c.moveTo(cx + dx, cy + 18 + k * 30);
            c.lineTo(cx + dx - 2, cy + 26 + k * 30);
            c.stroke();
          }
          c.globalAlpha = 1;
        }
      }
    },

    // Movement games: a row of chips, each a symbol and a number (time taken, bumps, falls).
    drawFacts(c) {
      const f = this.r.facts, w = 120, gap = 16, x0 = 320 - (f.length * w + (f.length - 1) * gap) / 2;
      f.forEach((it, i) => {
        const x = x0 + i * (w + gap);
        c.fillStyle = 'rgba(27,27,47,0.18)';
        BM.rr(c, x, 296, w, 40, 20);
        c.fill();
        BM.drawIcon(c, it.icon, x + 28, 316, 20);
        BM.text(c, it.text, x + 48, 318, { size: 24, align: 'left' });
      });
    },

    // Each player's answers on an early-to-late line. Misses sit to the right as hollow dots.
    drawTiming(c) {
      if (this.r.facts) { this.drawFacts(c); return; }
      const x0 = 150, x1 = 390, mid = (x0 + x1) / 2, MAXMISS = 10;
      this.r.stats.forEach((list, p) => {
        const y = 300 + p * 34;
        c.fillStyle = 'rgba(27,27,47,0.18)';
        BM.rr(c, x0 - 10, y - 12, x1 - x0 + 20, 24, 12);
        c.fill();
        c.fillStyle = 'rgba(27,27,47,0.4)';
        c.fillRect(mid - 1, y - 9, 2, 18);
        BM.drawHalfMark(c, p, x0 - 30, y, 11);
        let misses = 0;
        for (const r of list) {
          c.fillStyle = p ? BM.C.p2 : BM.C.p1;
          if (r.grade === 'miss') {
            if (misses < MAXMISS) {
              c.strokeStyle = p ? BM.C.p2 : BM.C.p1;
              c.lineWidth = 2;
              c.beginPath();
              c.arc(x1 + 26 + misses * 11, y, 4.5, 0, Math.PI * 2);
              c.stroke();
            }
            misses++;
          } else {
            const x = mid + BM.clamp(r.err / OK, -1, 1) * ((x1 - x0) / 2 - 6);
            c.globalAlpha = 0.75;
            c.beginPath();
            c.arc(x, y, r.grade === 'perfect' ? 5 : 4, 0, Math.PI * 2);
            c.fill();
            c.globalAlpha = 1;
          }
        }
        if (misses > MAXMISS) BM.text(c, '+' + (misses - MAXMISS), x1 + 26 + MAXMISS * 11 + 6, y + 1, { size: 13, align: 'left', color: p ? BM.C.p2 : BM.C.p1 });
      });
    }
  };
})();
