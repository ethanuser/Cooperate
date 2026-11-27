// Title: each player wakes their half and drops in their half of the logo. Then a high-five starts.
(() => {
  const A = BM.audio;
  BM.scenes = BM.scenes || {};
  const BG = '#FF7EB6', BG2 = '#FF8DC1', GROUND = '#F25CA0', SHADE = '#D94A8C';
  const G = 300;

  BM.playLobby = () => {
    if (A.ready() && (!A.current || A.current.song !== BM.songs.lobby)) A.play(BM.songs.lobby);
  };

  BM.scenes.title = {
    enter() {
      this.in = [false, false];
      this.inT = [-9, -9];
      this.hf = new BM.HighFive(0.18);
      this.meet = new BM.Meet();
      this.launch = -1;
      this.ringDone = false;
      this.actors = [new BM.Actor(0, 236), new BM.Actor(1, 404)];
      this.actors.forEach(a => { a.sleep = true; });
      BM.playLobby();
    },
    onAudio() { BM.playLobby(); },

    update(dt, events) {
      const now = BM.perf();
      for (const e of events) {
        if (e.type !== 'press' || this.launch > 0) continue;
        const p = e.p, a = this.actors[p];
        const bothBefore = this.in[0] && this.in[1];
        if (!this.in[p]) {
          this.in[p] = true;
          this.inT[p] = now;
          a.sleep = false;
          a.hop(now, 50);
          a.happyT = now + 0.3;
          A.sfx.wake(p);
        } else {
          a.hop(now, 34);
          A.sfx.move(p);
        }
        if (bothBefore) this.meet.press(p, now);
        if (bothBefore && this.hf.press(p, e.perf)) {
          this.launch = now;
          this.meet.join(now);
          A.sfx.highFive();
        }
      }
      if (this.launch > 0) {
        const k = now - this.launch;
        if (k > 0.22 && !this.ringDone) {
          this.ringDone = true;
          BM.fx.add({ type: 'ring', x: 320, y: BM.halfCenterY(G), r0: 60, r1: 190, dur: 0.6, w: 8 });
          BM.fx.add({ type: 'spark', x: 320, y: BM.halfCenterY(G) - 84, r: 18, dur: 0.6 });
        }
        if (k > 0.85) BM.go(BM.scenes.select);
      }
    },

    draw(c) {
      const now = BM.perf(), pulse = A.pulse(), beat = A.beat();
      BM.stripes(c, BG, BG2, now);
      c.fillStyle = GROUND;
      c.fillRect(0, G, BM.W, BM.H - G);

      this.drawLogo(c, now, pulse);

      const k = this.launch > 0 ? BM.easeInOut(BM.clamp((now - this.launch) / 0.22, 0, 1)) : 0;
      this.actors.forEach((a, p) => {
        const dir = p ? 1 : -1;
        const pose = a.pose(now, this.in[p] ? pulse : 0);
        pose.x = BM.lerp(a.x, 320, k);
        if (k >= 1) pose.eyes = 'happy';
        if (this.in[0] && this.in[1] && this.launch < 0) pose.look = -dir;
        c.fillStyle = SHADE;
        c.beginPath();
        c.ellipse(pose.x + dir * 30, G + 3, Math.max(14, 40 - pose.hop * 0.3), 5, 0, 0, Math.PI * 2);
        c.fill();
        BM.drawHalf(c, Object.assign(pose, {
          ground: G,
          alpha: this.in[p] ? 1 : 0.55,
          step: this.in[p] && pose.hop === 0 ? Math.floor(beat) % 2 : -1
        }));
        if (!this.in[p]) {
          // sleeping: floating z's and this player's keys
          const zx = a.x + dir * 50, zy = 170;
          for (let i = 0; i < 3; i++) {
            const t = (now * 0.6 + i / 3) % 1;
            c.globalAlpha = Math.sin(t * Math.PI) * 0.7;
            BM.text(c, 'z', zx + dir * t * 18, zy - t * 40, { size: 14 + i * 4, color: BM.C.ink });
          }
          c.globalAlpha = 1;
          const on = Math.floor(now * 2.5) % 2 === 0;
          BM.drawCluster(c, p, a.x + dir * 30, 326, 17, { hi: on ? 'all' : null });
          BM.caption(c, p ? 'Arrow keys' : 'W A S D', a.x + dir * 30, 352, { size: 12 });
        }
      });

      if (this.in[0] && this.in[1] && this.launch < 0) {
        // high-five prompt: two marks that meet on every beat
        this.meet.draw(c, 320, 332, 15, now);
        BM.caption(c, 'High-five: press together', 320, 354, { size: 13 });
      } else if (this.launch < 0) {
        BM.caption(c, 'Each of you, press a key', 320, 336, { size: 14 });
      }
    },

    drawLogo(c, now, pulse) {
      const y = 108;
      [0, 1].forEach(p => {
        const word = BM.TITLE[p];
        const k = this.in[p] ? BM.clamp((now - this.inT[p]) / 0.5, 0, 1) : 0;
        const dy = this.in[p] ? -230 * (1 - BM.easeOutBack(k)) - pulse * 3 : 0;
        c.save();
        c.translate(p ? 340 : 300, y + dy);
        c.rotate(((p ? 3 : -3) * Math.PI) / 180);
        c.font = `80px ${BM.FONT}`;
        c.textAlign = p ? 'left' : 'right';
        c.textBaseline = 'middle';
        if (this.in[p]) {
          c.fillStyle = BM.C.ink;
          c.fillText(word, 0, 7);
          c.fillStyle = p ? BM.C.p2 : BM.C.p1;
          c.fillText(word, 0, 0);
        } else {
          c.setLineDash([7, 7]);
          c.lineWidth = 3;
          c.strokeStyle = 'rgba(27,27,47,0.3)';
          c.strokeText(word, 0, 0);
          c.setLineDash([]);
        }
        c.restore();
      });
      // the hyphen joins the halves once both are in
      const both = this.in[0] && this.in[1];
      c.fillStyle = both ? BM.C.ink : 'rgba(27,27,47,0.25)';
      BM.rr(c, 308, y - 6 + (both ? 0 : 0), 24, 12, 6);
      c.fill();
    }
  };
})();
