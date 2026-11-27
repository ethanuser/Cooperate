// The Halves: each player is half a circle on stick legs, flat side facing the partner.
// Faces are two marks; expression comes only from changing them.
(() => {
  const R = 58;

  function drawEyes(c, kind, dir, cy, look, ink) {
    const xs = [dir * 16 + look * 3, dir * 34 + look * 3];
    const ey = cy - 14;
    const mid = dir * 25 + look * 3;
    c.fillStyle = ink;
    c.strokeStyle = ink;
    c.lineCap = 'round';
    for (const ex of xs) {
      c.lineWidth = 5;
      c.beginPath();
      switch (kind) {
        case 'happy':
          c.arc(ex, ey + 4, 7, Math.PI * 1.15, Math.PI * 1.85);
          c.stroke();
          break;
        case 'closed':
          c.moveTo(ex - 6, ey + 3);
          c.quadraticCurveTo(ex, ey + 7, ex + 6, ey + 3);
          c.stroke();
          break;
        case 'blink':
          c.moveTo(ex - 6, ey);
          c.lineTo(ex + 6, ey);
          c.stroke();
          break;
        case 'dizzy':
          c.lineWidth = 4;
          c.moveTo(ex - 5, ey - 5); c.lineTo(ex + 5, ey + 5);
          c.moveTo(ex + 5, ey - 5); c.lineTo(ex - 5, ey + 5);
          c.stroke();
          break;
        case 'sad': {
          c.ellipse(ex, ey + 3, 4, 5, 0, 0, Math.PI * 2);
          c.fill();
          const inner = Math.sign(mid - ex) || 1;
          c.lineWidth = 3;
          c.beginPath();
          c.moveTo(ex - inner * 7, ey - 5);
          c.lineTo(ex + inner * 6, ey - 11);
          c.stroke();
          break;
        }
        case 'wide':
          c.ellipse(ex, ey, 6, 9, 0, 0, Math.PI * 2);
          c.fill();
          break;
        default:
          c.ellipse(ex, ey, 5, 7, 0, 0, Math.PI * 2);
          c.fill();
      }
    }
  }

  // o: { side, x (flat edge), ground, hop, squash, tuck, eyes, look, step, rot, scale, alpha, color, ink }
  BM.drawHalf = (c, o) => {
    const side = o.side, dir = side === 0 ? -1 : 1;
    const col = o.color || (side === 0 ? BM.C.p1 : BM.C.p2);
    const ink = o.ink || BM.C.ink;
    const hop = o.hop || 0, sq = o.squash || 0;
    const legLen = 30 * (1 - 0.45 * (o.tuck || 0));
    const cy = -legLen - 52 - hop;
    c.save();
    if (o.alpha != null) c.globalAlpha *= o.alpha;
    c.translate(o.x, o.ground);
    if (o.scale) c.scale(o.scale, o.scale);
    if (o.rot) { c.translate(dir * 28, 0); c.rotate(o.rot); c.translate(-dir * 28, 0); }

    c.strokeStyle = ink;
    c.lineWidth = 6;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    [18, 40].forEach((off, j) => {
      const lx = dir * off;
      const top = cy + R + (Math.sqrt(R * R - off * off) - R) * (1 - sq) - 4;
      const lift = hop === 0 && o.step === j ? 5 : 0;
      const bottom = hop > 0 ? top + legLen + 6 : -lift;
      c.beginPath();
      c.moveTo(lx, top);
      c.lineTo(lx, bottom);
      c.lineTo(lx + dir * 10, bottom);
      c.stroke();
    });

    c.save();
    c.translate(0, cy + R);
    c.scale(1 + sq, 1 - sq);
    c.translate(0, -(cy + R));
    c.fillStyle = col;
    c.beginPath();
    if (side === 0) c.arc(0, cy, R, Math.PI / 2, Math.PI * 1.5);
    else c.arc(0, cy, R, -Math.PI / 2, Math.PI / 2);
    c.closePath();
    c.fill();
    drawEyes(c, o.eyes || 'open', dir, cy, o.look || 0, ink);
    c.restore();
    c.restore();
  };

  // Height of a standing half's center above the ground (for placing effects).
  BM.halfCenterY = (ground, hop = 0) => ground - 30 - 52 - hop;

  // A small flat half used as a menu cursor.
  BM.drawHalfMark = (c, side, x, y, r, o = {}) => {
    c.save();
    c.fillStyle = o.color || (side === 0 ? BM.C.p1 : BM.C.p2);
    c.beginPath();
    if (side === 0) c.arc(x, y, r, Math.PI / 2, Math.PI * 1.5);
    else c.arc(x, y, r, -Math.PI / 2, Math.PI / 2);
    c.closePath();
    c.fill();
    const dir = side === 0 ? -1 : 1;
    c.fillStyle = BM.C.ink;
    const er = r * 0.11;
    for (const k of [0.28, 0.6]) {
      c.beginPath();
      c.ellipse(x + dir * r * k, y - r * 0.22, er, er * 1.35, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  };

  // Two half-marks that stand a little apart and come together: a press darts that half in to
  // the seam, and join() locks both into one circle (until reset()).
  BM.Meet = class {
    constructor() { this.reset(); }
    reset() { this.t = [-9, -9]; this.joinT = -1; }
    press(p, now) { this.t[p] = now; }
    join(now) { this.joinT = now; }
    joined(now) { return this.joinT > 0 && now >= this.joinT; }
    // How far half p stands from the seam.
    offset(p, now, apart) {
      if (this.joined(now)) return 0;
      const d = now - this.t[p];
      let lean = 0;
      if (d >= 0 && d < 0.1) lean = Math.sin((d / 0.1) * Math.PI / 2);
      else if (d >= 0.1 && d < 0.3) lean = 1 - BM.easeInOut((d - 0.1) / 0.2);
      return apart * (0.85 + 0.15 * Math.sin(now * 3)) * (1 - lean);
    }
    // Draw both halves around (x, y); the seam flashes when they join.
    draw(c, x, y, r, now, o = {}) {
      const apart = o.apart != null ? o.apart : r * 0.5;
      const j = this.joined(now) ? now - this.joinT : -1;
      const sq = j >= 0 && j < 0.25 ? Math.sin((j / 0.25) * Math.PI) * 0.18 : 0;
      [0, 1].forEach(p => {
        c.save();
        c.translate(x, y);
        c.scale(1 + sq, 1 - sq);
        BM.drawHalfMark(c, p, (p ? 1 : -1) * this.offset(p, now, apart), 0, r);
        c.restore();
      });
      if (j >= 0 && j < 0.3) {
        const k = j / 0.3;
        c.save();
        c.strokeStyle = o.spark || BM.C.ink;
        c.lineWidth = 3;
        c.lineCap = 'round';
        c.globalAlpha = 1 - k;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + 0.3, r0 = r * (1.15 + k * 0.5), r1 = r0 + r * 0.35;
          c.beginPath();
          c.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
          c.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
          c.stroke();
        }
        c.restore();
      }
    }
  };

  // Tracks one character's timed reactions against whichever clock the scene uses.
  BM.Actor = class {
    constructor(side, x) {
      this.side = side;
      this.x = x;
      this.hopT = -9; this.hopH = 70;
      this.flopT = -9;
      this.happyT = -9;
      this.sadT = -9;
      this.ready = 0;
      this.sleep = false;
    }
    hop(t, h = 70) { this.hopT = t; this.hopH = h; }
    // A move for each key: up jumps, down ducks, left and right lean that way.
    act(t, dir, h = 56) { this.actT = t; this.actDir = dir; this.actH = h; }
    flop(t) { this.flopT = t; this.hopT = -9; }
    pose(t, pulse = 0) {
      const p = { side: this.side, x: this.x, hop: 0, squash: 0, tuck: 0, eyes: 'open', rot: 0, look: 0 };
      const dh = t - this.hopT;
      if (dh >= 0 && dh < 0.3) {
        const k = Math.sin((Math.PI * dh) / 0.3);
        p.hop = k * this.hopH;
        p.tuck = k;
      } else if (dh >= 0.3 && dh < 0.42) {
        p.squash += Math.sin((Math.PI * (dh - 0.3)) / 0.12) * 0.16;
      }
      const da = t - (this.actT == null ? -9 : this.actT);
      if (da >= 0 && da < 0.32) {
        const k = Math.sin((Math.PI * da) / 0.32);
        if (this.actDir === 'up') { p.hop = Math.max(p.hop, k * this.actH); p.tuck = k; }
        else if (this.actDir === 'down') { p.tuck = 0.9 * k; p.squash += 0.2 * k; p.eyes = 'closed'; }
        else {
          const s = this.actDir === 'right' ? 1 : -1;
          p.dx = s * 20 * k;
          p.rot = s * 0.3 * k;
        }
      }
      p.squash += pulse * 0.05 + this.ready * 0.1;
      const df = t - this.flopT;
      if (df >= 0 && df < 0.8) {
        const k = 1 - df / 0.8;
        p.squash = 0.22 * k;
        p.rot = Math.sin(df * 22) * 0.14 * k;
        p.eyes = df < 0.45 ? 'dizzy' : 'sad';
        return p;
      }
      if (this.sleep) p.eyes = 'closed';
      else if (t - this.happyT < 0.55 && t >= this.happyT) p.eyes = 'happy';
      else if (t - this.sadT < 0.7 && t >= this.sadT) p.eyes = 'sad';
      else if (p.eyes === 'closed') { /* ducking */ }
      else if (this.ready > 0.3) p.eyes = 'wide';
      else if (((t + this.side * 1.7) % 4.1) < 0.12) p.eyes = 'blink';
      return p;
    }
  };
})();
