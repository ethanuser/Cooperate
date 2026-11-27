// Pivot: carry furniture through the flat. Top-down. Each player holds one end and walks it with
// their four keys; the piece is rigid, so one player pulling drags the other, and turning means one
// holds still while the other swings round. Each piece goes onto its outline, and some levels bring
// several pieces in turn, so what you place first is in the way of what comes next. Shapes: a couch,
// a long bookshelf, an L-shaped corner sofa, a curved loveseat, the notched sofa from the "moving
// sofa" puzzle, and Romik's two-lobed sofa that can take a left and a right turn.
// Bigger flats scroll. Robot vacuums wander, bouncing off the walls; a kick from a holder sends one
// away, and one kicked onto its dock parks there for good. A revolving door turns when you push its
// arms: carry the piece crosswise into one section and walk it round. Every knock against a wall or
// a plant is a scratch.
(() => {
  const A = BM.audio, T = BM.TILE;
  const COL = {
    wall: '#4B3F72', floor: '#FFE6CC', plank: '#F7D7B5', rug: '#FFC2D1', rug2: '#FFB0C4',
    goal: '#FFD23F', goal2: '#FFC300', leaf: '#3FB16B', leaf2: '#2E9457', pot: '#E07A5F',
    scuff: '#2E2650', bot: '#2B2B3F', bot2: '#5A5A78'
  };
  const SPEED = 95, SUB = 4, ITERS = 3, BOT_R = 15, ARM_R = 5, YIELD = 0.9;

  // ---------- furniture ----------
  // Each piece is a polygon in its own frame: the two handles sit at (-D/2, 0) and (D/2, 0).
  const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const arc = (cx, cy, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });
  const shift = (pts, dx, dy) => pts.map(([x, y]) => [x + dx, y + dy]);

  const CURVE = (() => {
    const Rm = 110, phi = 0.52, Ry = Rm * Math.cos(phi), D = 2 * Rm * Math.sin(phi);
    const at = (R, a) => [R * Math.sin(a), Ry - R * Math.cos(a)];
    const outer = [], inner = [];
    for (let i = 0; i <= 16; i++) { const a = -phi + (2 * phi * i) / 16; outer.push(at(127, a)); inner.push(at(93, a)); }
    return { D, poly: outer.concat(inner.reverse()) };
  })();
  const HAMMER = (() => {
    // height 44: quarter discs at the ends, a straight top, and a half-disc notch out of the middle
    const pts = [].concat(
      arc(-28, 22, 44, Math.PI, Math.PI * 1.5, 10),
      arc(28, 22, 44, Math.PI * 1.5, Math.PI * 2, 10),
      arc(0, 22, 28, 0, -Math.PI, 12)
    );
    // a little smaller than the true unit sofa, and held from on top of its ends (not the tips),
    // which is what lets it sweep round a corner the straight couch can't
    const S = 0.88;
    return { D: 100 * S, poly: shift(pts, 0, -8).map(([x, y]) => [x * S, y * S]) };
  })();

  // Romik's "ambidextrous" sofa: two pointed lobes and a notch top and bottom, so it can go round a
  // left turn and a right turn. Traced by eye in hallway-width units, a little slimmer than the real one.
  const AMBI = (() => {
    const U = 44;
    const Q = [[0, -0.12], [0.07, -0.13], [0.125, -0.165], [0.165, -0.225], [0.195, -0.3], [0.24, -0.38],
      [0.32, -0.445], [0.44, -0.488], [0.58, -0.5], [0.72, -0.472], [0.85, -0.385], [0.96, -0.26], [1.06, -0.13], [1.14, 0]];
    const up = Q.slice().reverse().map(([x, y]) => [-x, y]).concat(Q.slice(1));
    const lo = up.slice(1, -1).reverse().map(([x, y]) => [x, -y]);
    return { D: 2 * 0.58 * U, poly: up.concat(lo).map(([x, y]) => [x * U, y * U]) };
  })();

  const SHAPES = {
    couch: { D: 120, sym: true, poly: rect(-53, -17, 53, 17), fill: '#1FA088', rim: '#178A74', bits: [[-44, -7, 40, 18, '#63E0C6'], [4, -7, 40, 18, '#63E0C6']] },
    shelf: { D: 156, sym: true, poly: rect(-72, -9, 72, 9), fill: '#B5713A', rim: '#8E5424',
      bits: [[-64, -5, 8, 10, '#F2423C'], [-54, -5, 6, 10, '#FFD23F'], [-30, -5, 10, 10, '#2E5BFF'], [-8, -5, 7, 10, '#63E0C6'], [20, -5, 9, 10, '#FF8FB1'], [44, -5, 8, 10, '#FFD23F'], [56, -5, 6, 10, '#F2423C']] },
    corner: { D: 120, poly: [[-53, -17], [53, -17], [53, 58], [19, 58], [19, 17], [-53, 17]], fill: '#F2668B', rim: '#C94A6E',
      bits: [[-45, -7, 30, 18, '#FFA3BC'], [-12, -7, 28, 18, '#FFA3BC'], [19, -7, 26, 18, '#FFA3BC'], [26, 20, 20, 30, '#FFA3BC']] },
    curve: { D: CURVE.D, poly: CURVE.poly, fill: '#F4A940', rim: '#D88A1E', bits: [] },
    hammer: { D: HAMMER.D, hold: HAMMER.D / 2, poly: HAMMER.poly, fill: '#9B7BE0', rim: '#7A5CC4', bits: [] },
    ambi: { D: AMBI.D, hold: AMBI.D / 2, sym: true, poly: AMBI.poly, fill: '#F4A988', rim: '#D9805E', bits: [] }
  };

  // Collision circles just inside each edge, plus a circle for each holder's body.
  function samplesOf(shape) {
    const out = [], poly = shape.poly, R = 4.5, STEP = 7;
    const inside = (x, y) => {
      let c = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, yi] = poly[i], [xj, yj] = poly[j];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
      }
      return c;
    };
    for (let i = 0; i < poly.length; i++) {
      const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % poly.length];
      const len = Math.hypot(x1 - x0, y1 - y0);
      if (len < 0.01) continue;
      let nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
      if (!inside(mx + nx * 2, my + ny * 2)) { nx = -nx; ny = -ny; }
      const n = Math.max(1, Math.ceil(len / STEP));
      for (let k = 0; k < n; k++) {
        const u = k / n;
        out.push({ x: x0 + (x1 - x0) * u + nx * (R - 0.5), y: y0 + (y1 - y0) * u + ny * (R - 0.5), r: R, body: true });
      }
    }
    const h = shape.hold != null ? shape.hold : shape.D / 2 + 8;
    out.push({ x: -h, y: 0, r: 11, body: false }, { x: h, y: 0, r: 11, body: false });
    return out;
  }
  Object.values(SHAPES).forEach(s => { s.samples = samplesOf(s); });

  // Levels are carved out of solid wall on a 32 x 18 grid of 20 px tiles: [col, row, w, h].
  // Each piece comes in at `at` and goes on its outline at `goal`: [col, row, angle] for its middle.
  // Pieces arrive one at a time, and a placed piece stays where it is, in the way of the next.
  // Robot vacuums run between two points and turn back when they bump into someone. The piece is
  // carried over them, but the halves' feet can kick one.
  // A half ring of floor round a round pillar, with a smooth outer wall of overlapping circles.
  const ring = (cx, cy, ri, ro) => {
    const carve = [], pillars = [[cx, cy, ri]], rb = 1.3;
    for (let r = 0; r < 18; r++) for (let q = 0; q < 32; q++) {
      if (r + 0.5 <= cy + 0.5 && Math.hypot(q + 0.5 - cx, r + 0.5 - cy) < ro + rb) carve.push([q, r, 1, 1]);
    }
    for (let a = 180; a <= 360; a += 5) {
      const t = (a * Math.PI) / 180;
      pillars.push([cx + Math.cos(t) * (ro + rb), cy + Math.sin(t) * (ro + rb), rb]);
    }
    return { carve, pillars };
  };
  // every tile whose middle is inside a circle (for a revolving door's drum)
  const disc = (cx, cy, r) => {
    const out = [];
    for (let q = Math.floor(cx - r); q <= cx + r; q++) for (let w = Math.floor(cy - r); w <= cy + r; w++) if (Math.hypot(q + 0.5 - cx, w + 0.5 - cy) < r) out.push([q, w, 1, 1]);
    return out;
  };
  const PI = Math.PI, H = PI / 2, B = ring(16, 9, 4.4, 7.2);
  // Stairs: flights of steps (drawn), landings tiled. stairs [col, row, w, h, 'h' or 'v'] is the way the steps run.
  const LEVELS = [
  { name: 'Living room', par: 30,
    carve: [[2, 4, 9, 10], [11, 7, 1, 3], [12, 3, 17, 13]],
    pieces: [{ shape: 'couch', at: [6.5, 9, 0], goal: [27.85, 9.5, H] }],
    rugs: [[15, 5, 9, 9]], plants: [[2.6, 4.6], [12.6, 15.4], [28.4, 3.6]] },
  { name: 'The elevator', par: 45, cols: 40,
    carve: [[2, 2, 9, 14], [11, 6, 1, 4], [12, 6, 18, 4], [30, 4, 9, 9]],
    tiles: [[30, 4, 9, 9]],
    pieces: [{ shape: 'shelf', at: [6.5, 9, H], goal: [34.5, 8.5, PI / 4] }],
    rugs: [[3, 3, 7, 5]], plants: [[2.6, 15.4], [10.4, 2.6], [29.4, 6.6]] },
  { name: 'Pivot!', par: 100, cols: 28, rows: 32,
    carve: [[2, 26, 20, 4], [22, 20, 4, 10], [6, 20, 16, 4], [2, 14, 4, 10], [6, 14, 16, 4], [22, 8, 4, 10], [6, 8, 16, 4], [2, 2, 4, 10], [6, 2, 18, 5]],
    tiles: [[22, 20, 4, 10], [2, 14, 4, 10], [22, 8, 4, 10], [2, 2, 4, 10]],
    stairs: [[6, 26, 16, 4, 'h'], [6, 20, 16, 4, 'h'], [6, 14, 16, 4, 'h'], [6, 8, 16, 4, 'h']],
    pieces: [{ shape: 'couch', at: [8, 28, 0], goal: [16, 4.5, 0] }],
    plants: [[23.4, 2.6]] },
  { name: 'Roomba rush', par: 50, cols: 36,
    carve: [[2, 4, 8, 10], [10, 7, 1, 4], [11, 3, 17, 12], [15, 1, 2, 2], [23, 1, 2, 2], [19, 15, 2, 2], [28, 7, 3, 4], [31, 3, 4, 12]],
    pieces: [{ shape: 'couch', at: [6, 9, 0], goal: [33, 9, H] }],
    bots: [{ at: [14, 6], dir: 0.3, speed: 70, dock: [16, 2] }, { at: [22, 12], dir: -2.5, speed: 85, dock: [24, 2] }, { at: [25, 6], dir: 2.0, speed: 60, dock: [20, 16] }],
    rugs: [[13, 5, 12, 8]], plants: [[2.6, 13.4], [34.4, 3.6], [11.6, 14.4]] },
  { name: 'Corner sofa', par: 42,
    carve: [[2, 2, 11, 8], [13, 3, 13, 5], [21, 8, 5, 8], [6, 11, 20, 5]],
    pieces: [{ shape: 'corner', at: [7, 5.6, PI], goal: [10.5, 12.5, 0] }],
    rugs: [[3, 3, 9, 9]], plants: [[2.6, 2.6], [25.4, 4.4], [6.6, 15.4]] },
  { name: 'Loading the van', par: 110, cols: 44,
    carve: [[2, 3, 10, 12], [12, 7, 1, 4], [13, 3, 12, 12], [25, 6, 1, 4], [26, 4, 15, 8]],
    tiles: [[26, 4, 15, 8]],
    pieces: [{ shape: 'corner', at: [7, 7, 0], goal: [37, 10.6, PI] },
      { shape: 'shelf', at: [7, 9, 0], goal: [33, 4.8, 0] },
      { shape: 'couch', at: [7, 9, 0], goal: [30.4, 10.4, 0] }],
    rugs: [[3, 4, 8, 4]], plants: [[2.6, 14.4], [13.6, 3.6], [24.4, 14.4]] },
  { name: 'The bend', par: 30,
    carve: B.carve.concat([[8, 9, 4, 7], [20, 9, 4, 7]]), pillars: B.pillars,
    pieces: [{ shape: 'curve', at: [10, 11.6, -H], goal: [21.5, 11.6, H] }],
    plants: [[8.6, 15.4], [23.4, 15.4]] },
  { name: 'Revolving door', par: 60, cols: 34,
    carve: [[2, 4, 10, 10], [11, 3, 13, 13], [23, 4, 9, 10]],
    doors: [{ at: [17, 9], r: 5.6, arms: 3, ang: 0, housing: [[-130, -50], [50, 130]] }],
    tiles: [[23, 4, 9, 10]],
    pieces: [{ shape: 'couch', at: [6, 9, 0], goal: [28.5, 9, H] }],
    plants: [[2.6, 4.6], [2.6, 13.4], [31.4, 4.6], [31.4, 13.4]] },
  { name: 'The sofa problem', par: 50,
    carve: [[2, 2, 11, 10], [13, 4, 13, 3], [23, 7, 3, 9], [8, 13, 18, 3]],
    pieces: [{ shape: 'hammer', at: [7, 7, PI], goal: [12, 14.5, PI] }],
    rugs: [[3, 3, 9, 8]], plants: [[2.6, 2.6], [12.4, 11.4]] },
  { name: 'Both ways', par: 45,
    carve: [[2, 2, 9, 3], [8, 2, 3, 8], [8, 7, 10, 3], [15, 7, 3, 9], [15, 13, 13, 3], [25, 4, 3, 12]],
    pieces: [{ shape: 'ambi', at: [4.65, 3.5, 0], goal: [26.5, 6.6, H] }],
    plants: [] },
  { name: 'Moving day', par: 260, cols: 62, rows: 31, zoom: 0.9,
    // down the stairs, across the lobby (mind the vacuums), out through the revolving door and into the van
    carve: [[2, 2, 11, 8], [13, 4, 1, 4], [14, 2, 4, 14], [6, 12, 8, 4], [2, 12, 4, 10], [6, 18, 10, 4], [16, 18, 4, 10], [20, 14, 14, 14],
      [24, 12, 2, 2], [29, 28, 2, 2], [45, 12, 3, 17], [48, 17, 1, 4], [49, 14, 11, 9]].concat(disc(39.5, 21.5, 6.3)),
    tiles: [[14, 2, 4, 14], [2, 12, 4, 10], [20, 14, 14, 14], [49, 14, 11, 9]],
    stairs: [[6, 12, 8, 4, 'h'], [6, 18, 10, 4, 'h']],
    doors: [{ at: [39.5, 21.5], r: 5.6, arms: 3, ang: 0, housing: [[-130, -50], [50, 130]] }],
    pieces: [{ shape: 'couch', at: [7, 6, 0], goal: [55, 16.6, 0] }, { shape: 'hammer', at: [7, 6, 0], goal: [55, 20.4, PI] }],
    bots: [{ at: [23, 17], dir: 0.4, speed: 70, dock: [25, 13] }, { at: [30, 24], dir: -2.2, speed: 80, dock: [30, 29] }],
    rugs: [[3, 3, 9, 6], [22, 16, 10, 10]], plants: [[2.6, 2.6], [12.4, 9.4], [33.4, 14.6], [20.6, 27.4], [47.4, 28.4]] }
];

  function buildGrid(lv) {
    const g = [];
    for (let r = 0; r < (lv.rows || 18); r++) g.push(new Array(lv.cols || 32).fill(true));
    for (const [x, y, w, h] of lv.carve) for (let r = y; r < y + h; r++) for (let q = x; q < x + w; q++) g[r][q] = false;
    return g;
  }
  const angDiff = (a, b, sym) => {
    const m = sym ? Math.PI : Math.PI * 2;
    let d = (a - b) % m;
    if (d > m / 2) d -= m;
    if (d < -m / 2) d += m;
    return d;
  };

  // ---------- drawing ----------
  function piecePath(c, shape) {
    c.beginPath();
    shape.poly.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
    c.closePath();
  }
  function drawPiece(c, shape, x, y, th, s = 1) {
    c.save();
    c.translate(x, y);
    c.rotate(th);
    c.scale(s, s);
    piecePath(c, shape);
    c.fillStyle = shape.fill;
    c.fill();
    c.save();
    piecePath(c, shape);
    c.clip();
    c.strokeStyle = shape.rim;
    c.lineWidth = 12;
    c.lineJoin = 'round';
    piecePath(c, shape);
    c.stroke();
    for (const [bx, by, bw, bh, col] of shape.bits) {
      c.fillStyle = col;
      BM.rr(c, bx, by, bw, bh, 4);
      c.fill();
    }
    c.restore();
    c.restore();
  }
  // Where a piece has to go: a dashed outline (bold for the piece in hand).
  function drawOutline(c, shape, x, y, th, now, current) {
    c.save();
    c.translate(x, y);
    c.rotate(th);
    piecePath(c, shape);
    c.fillStyle = current ? 'rgba(255,210,63,0.45)' : 'rgba(255,210,63,0.18)';
    c.fill();
    c.setLineDash([7, 5]);
    c.lineDashOffset = current ? -now * 20 : 0;
    c.strokeStyle = current ? '#E0A800' : 'rgba(224,168,0,0.45)';
    c.lineWidth = current ? 3 : 2;
    piecePath(c, shape);
    c.stroke();
    c.restore();
  }

  // The two halves seen from above, flat edges gripping the ends.
  function drawHolders(c, shape, x, y, th, walk, s = 1) {
    const ex = Math.cos(th), ey = Math.sin(th), h = (shape.D / 2) * s;
    [[-h, 0], [h, 1]].forEach(([d, p]) => {
      c.save();
      c.translate(x + ex * d, y + ey * d);
      c.rotate(th);
      const bob = 1 + Math.sin(walk[p]) * 0.06;
      c.scale(bob, 1 / bob);
      BM.drawHalfMark(c, p, 0, 0, 17 * s);
      c.restore();
    });
  }

  function drawPlant(c, x, y, fallen, now) {
    c.save();
    c.translate(x, y);
    if (fallen) {
      const k = BM.clamp((now - fallen.t) / 0.25, 0, 1);
      c.translate(fallen.dx * 10 * k, fallen.dy * 10 * k);
      c.rotate(fallen.spin * k);
      c.fillStyle = 'rgba(110,70,40,0.35)';
      c.beginPath();
      c.ellipse(0, 0, 14 * k + 4, 9 * k + 3, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = COL.pot;
    c.beginPath();
    c.arc(0, 0, 9, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = fallen ? COL.leaf2 : COL.leaf;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      c.beginPath();
      c.ellipse(Math.cos(a) * 7, Math.sin(a) * 7, 7, 4, a, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  function drawBot(c, b, now) {
    c.fillStyle = COL.bot;
    c.beginPath();
    c.arc(b.x, b.y, BOT_R, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = COL.bot2;
    c.lineWidth = 3;
    c.beginPath();
    c.arc(b.x, b.y, 9, 0, Math.PI * 2);
    c.stroke();
    // a bumper on the front
    const a = Math.atan2(b.vy, b.vx);
    c.strokeStyle = '#8A8AA8';
    c.lineWidth = 4;
    c.beginPath();
    c.arc(b.x, b.y, BOT_R - 2, a - 0.9, a + 0.9);
    c.stroke();
    c.fillStyle = Math.sin(now * 6) > 0 ? '#7CFFB2' : '#2E8B57';
    c.beginPath();
    c.arc(b.x, b.y, 3, 0, Math.PI * 2);
    c.fill();
  }

  function drawFloorBg(c) {
    c.fillStyle = COL.floor;
    c.fillRect(0, 0, BM.W, BM.H);
    c.fillStyle = COL.plank;
    for (let y = 10; y < BM.H; y += 20) c.fillRect(0, y, BM.W, 2);
  }

  // ---------- title card with levels ----------
  BM.scenes.pivotCard = BM.makeLevelCard({
    id: 'pivot', title: 'Pivot', names: LEVELS.map(l => l.name),
    game: () => BM.scenes.pivot,
    drawBg: drawFloorBg,
    drawTeach(c, now) {
      const y = 62, walk = [now * 9, now * 9 + 1], sh = SHAPES.couch;
      [150, 320, 490].forEach(x => BM.cardPanel(c, x, y, 150, 136));
      // 1: each holds an end
      drawPiece(c, sh, 150, y + 46, 0, 0.7);
      drawHolders(c, sh, 150, y + 46, 0, walk, 0.7);
      BM.drawCluster(c, 0, 112, y + 92, 9, { hi: 'all' });
      BM.drawCluster(c, 1, 188, y + 92, 9, { hi: 'all' });
      BM.caption(c, 'Each holds an end', 150, y + 126, { size: 14 });
      // 2: one end holds still, the other swings round it
      const ang = -1.0 + 1.0 * (0.5 + 0.5 * Math.sin(now * 1.4)), r = (sh.D / 2) * 0.7;
      const px = 280, py = y + 92;
      drawPiece(c, sh, px + Math.cos(ang) * r, py + Math.sin(ang) * r, ang, 0.7);
      drawHolders(c, sh, px + Math.cos(ang) * r, py + Math.sin(ang) * r, ang, [0, now * 9], 0.7);
      BM.caption(c, 'Turn by swinging one end', 320, y + 126, { size: 14 });
      // 3: slide it into its outline; bumps scratch it
      const k = (now * 0.5) % 1, off = (1 - BM.easeInOut(Math.min(1, k * 1.6))) * 30;
      c.save();
      c.translate(490, y + 56);
      c.scale(0.7, 0.7);
      drawOutline(c, sh, 0, 0, 0, now, true);
      c.restore();
      drawPiece(c, sh, 490 + off, y + 56 - off * 0.6, off * 0.01, 0.7);
      drawHolders(c, sh, 490 + off, y + 56 - off * 0.6, off * 0.01, walk, 0.7);
      BM.caption(c, 'Fit it in the outline', 490, y + 126, { size: 14 });
      BM.drawIcon(c, 'bump', 208, 214, 16, BM.C.gold);
      BM.caption(c, "Bumps scratch it. Don't knock the plants", 340, 214, { size: 13 });
    }
  });

  // ---------- the game ----------
  BM.scenes.pivot = Object.assign({
    id: 'pivot', levelCount: LEVELS.length,
    get card() { return BM.scenes.pivotCard; },
    enter(arg) {
      this.walk = [0, 0];
      this.handle = A.play(BM.songs.pivot);
      this.initPause();
      this.startLevel(arg && arg.level != null ? arg.level : 0);
    },
    exit() {
      this.endPause();
      A.stop();
    },
    onAudio() { if (!this.handle) this.handle = A.play(BM.songs.pivot); },

    loadLevel(i) {
      const lv = LEVELS[i];
      this.lv = lv;
      this.grid = buildGrid(lv);
      this.cols = lv.cols || 32;
      this.rows = lv.rows || 18;
      this.Z = lv.zoom || 1;
      this.placed = [];
      this.cmap = new Map();
      this.pillars = (lv.pillars || []).map(([x, y, r]) => ({ x: x * T, y: y * T, r: r * T }));
      this.pillars.forEach(c => this.addCircle(c));
      this.plants = (lv.plants || []).map(([x, y]) => ({ x: x * T, y: y * T, fallen: null }));
      // robot vacuums run straight and bounce (turning a little each time, like the real ones);
      // a kick sends one off away from you, and one that rolls onto its dock stays there
      this.bots = (lv.bots || []).map(b => ({ x: b.at[0] * T, y: b.at[1] * T, vx: Math.cos(b.dir), vy: Math.sin(b.dir), speed: b.speed, dock: b.dock ? { x: b.dock[0] * T, y: b.dock[1] * T } : null, docked: false, turn: b.turn || 0.35, kickT: -9 }));
      // revolving doors: a hub with arms that turn when you push them, inside a drum
      this.doors = (lv.doors || []).map(d => ({ x: d.at[0] * T, y: d.at[1] * T, R: d.r * T, arms: d.arms || 3, ang: d.ang || 0, housing: d.housing || [] }));
      for (const d of lv.doors || []) {
        this.addCircle({ x: d.at[0] * T, y: d.at[1] * T, r: 9 });
        for (const [a0, a1] of d.housing || []) for (let a = a0; a <= a1; a += 4) {
          const t = (a * Math.PI) / 180;
          this.addCircle({ x: d.at[0] * T + Math.cos(t) * (d.r * T + 12), y: d.at[1] * T + Math.sin(t) * (d.r * T + 12), r: 7, drum: true });
        }
      }
      this.touching = false;
      this.lastHit = -9;
      this.scuffs = [];
      this.scratches = 0;
      this.snap = null;
      this.spawn(0);
      this.cam = { x: 0, y: 0 };
      this.followCam(1);
    },
    followCam(dt) {
      const vw = BM.W / this.Z, vh = BM.H / this.Z, W = this.cols * T, H = this.rows * T;
      const tx = W <= vw ? (W - vw) / 2 : BM.clamp(this.cx - vw / 2, 0, W - vw), ty = H <= vh ? (H - vh) / 2 : BM.clamp(this.cy - vh / 2, 0, H - vh);
      const k = 1 - Math.pow(0.02, dt);
      this.cam.x = BM.lerp(this.cam.x, tx, k);
      this.cam.y = BM.lerp(this.cam.y, ty, k);
    },
    spawn(k) {
      const pc = this.lv.pieces[k];
      this.pi = k;
      this.shape = SHAPES[pc.shape];
      this.cx = pc.at[0] * T;
      this.cy = pc.at[1] * T;
      this.th = pc.at[2];
      this.spawnT = BM.perf();
    },
    // Placed pieces become walls: their edge circles go into a lookup by tile.
    addPlaced(shape, x, y, th) {
      this.placed.push({ shape, x, y, th });
      for (const s of shape.samples) {
        if (!s.body) continue;
        const p = this.world(s, x, y, th);
        this.addCircle({ x: p.x, y: p.y, r: s.r });
      }
    },
    addCircle(circ) {
      for (let r = Math.floor((circ.y - circ.r) / T); r <= Math.floor((circ.y + circ.r) / T); r++) {
        for (let q = Math.floor((circ.x - circ.r) / T); q <= Math.floor((circ.x + circ.r) / T); q++) {
          const key = r * 256 + q;
          if (!this.cmap.has(key)) this.cmap.set(key, []);
          this.cmap.get(key).push(circ);
        }
      }
    },

    solid(q, r) { return q < 0 || r < 0 || q >= this.cols || r >= this.rows || this.grid[r][q]; },

    // Push a circle out of walls, placed pieces and vacuums. Returns { x, y, what } or null.
    pushOut(x, y, rad, noBot) {
      let px = 0, py = 0, what = null;
      const q0 = Math.floor((x - rad) / T), q1 = Math.floor((x + rad) / T);
      const r0 = Math.floor((y - rad) / T), r1 = Math.floor((y + rad) / T);
      for (let r = r0; r <= r1; r++) for (let q = q0; q <= q1; q++) {
        if (!this.solid(q, r)) continue;
        const cx = x + px, cy = y + py;
        const nx = BM.clamp(cx, q * T, q * T + T), ny = BM.clamp(cy, r * T, r * T + T);
        let dx = cx - nx, dy = cy - ny, d = Math.hypot(dx, dy);
        if (d >= rad) continue;
        if (d < 1e-4) { dx = 0; dy = -1; d = 1e-4; }
        px += (dx / d) * (rad - d);
        py += (dy / d) * (rad - d);
        what = what || { kind: 'wall', x: nx, y: ny };
      }
      if (this.cmap.size) {
        const seen = new Set();
        for (let r = r0; r <= r1; r++) for (let q = q0; q <= q1; q++) {
          const list = this.cmap.get(r * 256 + q);
          if (!list) continue;
          for (const o of list) {
            if (seen.has(o)) continue;
            seen.add(o);
            const dx = x + px - o.x, dy = y + py - o.y, d = Math.hypot(dx, dy), m = rad + o.r;
            if (d >= m || d < 1e-4) continue;
            px += (dx / d) * (m - d);
            py += (dy / d) * (m - d);
            what = what || { kind: o.drum ? 'door' : 'wall', x: o.x + (dx / d) * o.r, y: o.y + (dy / d) * o.r };
          }
        }
      }
      if (!noBot) {
        for (const b of this.bots) {
          if (b.ghost) continue;
          const dx = x + px - b.x, dy = y + py - b.y, d = Math.hypot(dx, dy);
          if (d < rad + BOT_R && d > 1e-4) {
            px += (dx / d) * (rad + BOT_R - d);
            py += (dy / d) * (rad + BOT_R - d);
            what = { kind: 'bot', bot: b, x: b.x + (dx / d) * BOT_R, y: b.y + (dy / d) * BOT_R };
          }
        }
      }
      return what ? { x: px, y: py, what } : null;
    },

    // A revolving door's arms against a circle: turn the door aside, and return what's left to push.
    doorPush(px, py, r) {
      let ox = 0, oy = 0;
      for (const d of this.doors) {
        if (Math.hypot(px - d.x, py - d.y) > d.R + r + ARM_R + 2) continue;
        for (let k = 0; k < d.arms; k++) {
          for (let ri = 14; ri <= d.R; ri += 7) {
            const a = d.ang + (k * 2 * Math.PI) / d.arms, ca = Math.cos(a), sa = Math.sin(a);
            const dx = px + ox - (d.x + ca * ri), dy = py + oy - (d.y + sa * ri), dist = Math.hypot(dx, dy), m = r + ARM_R;
            if (dist >= m || dist < 1e-4) continue;
            const pen = m - dist, nx = dx / dist, ny = dy / dist, nt = -nx * sa + ny * ca;
            d.ang -= (nt * pen * YIELD) / ri;
            ox += (nx + YIELD * nt * sa) * pen;
            oy += (ny - YIELD * nt * ca) * pen;
          }
        }
      }
      return ox || oy ? { x: ox, y: oy } : null;
    },

    world(s, cx = this.cx, cy = this.cy, th = this.th) {
      const co = Math.cos(th), si = Math.sin(th);
      return { x: cx + s.x * co - s.y * si, y: cy + s.x * si + s.y * co };
    },

    // One physics step. Each player moves their handle; the piece follows as a rigid body,
    // then gets pushed out of walls with both a shove and a turn, as a real object would.
    physics(dt, held) {
      const sh = this.shape, half = sh.D / 2, I = half * half * 0.7;
      const vel = [0, 1].map(p => {
        const h = held[p];
        const vx = (h.has('right') ? 1 : 0) - (h.has('left') ? 1 : 0), vy = (h.has('down') ? 1 : 0) - (h.has('up') ? 1 : 0);
        const m = Math.hypot(vx, vy) || 1;
        return { x: (vx / m) * SPEED, y: (vy / m) * SPEED };
      });
      [0, 1].forEach(p => { if (vel[p].x || vel[p].y) this.walk[p] += dt * 14; });
      let hit = null;
      const h = dt / SUB;
      for (let s = 0; s < SUB; s++) {
        const ex = Math.cos(this.th), ey = Math.sin(this.th);
        const ax = this.cx - ex * half + vel[0].x * h, ay = this.cy - ey * half + vel[0].y * h;
        const bx = this.cx + ex * half + vel[1].x * h, by = this.cy + ey * half + vel[1].y * h;
        this.cx = (ax + bx) / 2;
        this.cy = (ay + by) / 2;
        this.th = Math.atan2(by - ay, bx - ax);
        for (let it = 0; it < ITERS; it++) {
          for (const smp of sh.samples) {
            const p = this.world(smp);
            // the piece is carried over a vacuum; only the halves' feet bump into one
            let o = this.pushOut(p.x, p.y, smp.r, smp.body);
            const dp = this.doors.length ? this.doorPush(p.x, p.y, smp.r) : null;
            if (dp) o = o ? { x: o.x + dp.x, y: o.y + dp.y, what: o.what } : { x: dp.x, y: dp.y, what: { kind: 'door' } };
            if (!o) continue;
            const d = Math.hypot(o.x, o.y);
            if (d < 1e-6) continue;
            const nx = o.x / d, ny = o.y / d, rx = p.x - this.cx, ry = p.y - this.cy;
            const rxn = rx * ny - ry * nx, w = 1 + (rxn * rxn) / I, lam = d / w;
            this.cx += nx * lam;
            this.cy += ny * lam;
            this.th += (rxn * lam) / I;
            // bumping a wall or a placed piece scratches it; a door is there to be pushed
            if (smp.body && o.what.kind === 'wall' && d > 0.02) hit = hit || o.what;
          }
        }
      }
      return hit;
    },

    scratch(x, y) {
      this.scratches++;
      const t = A.ctx.currentTime;
      A.noiseHit(t, 0.1, { vol: 0.25, type: 'lowpass', freq: 700, bus: 'sfx' });
      A.tone(t, 140, 0.12, { type: 'sine', vol: 0.3, glide: 80, bus: 'sfx' });
      BM.fx.add({ type: 'spark', x: (x - this.cam.x) * this.Z, y: (y - this.cam.y) * this.Z, r: 10, dur: 0.3 });
      this.shakeT = BM.perf();
    },

    // Vacuums run straight, bounce off what they meet and turn a little more each time. A holder's
    // foot sends one off directly away; one that reaches its dock parks there for good.
    moveBots(dt) {
      const feet = this.shape ? this.shape.samples.filter(q => !q.body).map(q => this.world(q)) : [];
      for (const b of this.bots) {
        if (b.docked) continue;
        b.x += b.vx * b.speed * dt;
        b.y += b.vy * b.speed * dt;
        b.ghost = true;
        let o = this.pushOut(b.x, b.y, BOT_R, true);
        const dp = this.doors.length ? this.doorPush(b.x, b.y, BOT_R) : null;
        if (dp) o = o ? { x: o.x + dp.x, y: o.y + dp.y } : dp;
        b.ghost = false;
        if (o) {
          const d = Math.hypot(o.x, o.y), nx = o.x / d, ny = o.y / d, dot = b.vx * nx + b.vy * ny;
          b.x += o.x; b.y += o.y;
          if (dot < 0) {
            let vx = b.vx - 2 * dot * nx, vy = b.vy - 2 * dot * ny;
            const c = Math.cos(b.turn), si = Math.sin(b.turn);
            [vx, vy] = [vx * c - vy * si, vx * si + vy * c];
            // never turn back into the thing it just hit
            if (vx * nx + vy * ny < 0.2) { vx = nx; vy = ny; }
            const m = Math.hypot(vx, vy); b.vx = vx / m; b.vy = vy / m;
          }
        }
        for (const f of feet) {
          const dx = b.x - f.x, dy = b.y - f.y, d = Math.hypot(dx, dy);
          if (d < BOT_R + 11 && d > 1e-4) {
            b.x = f.x + (dx / d) * (BOT_R + 11); b.y = f.y + (dy / d) * (BOT_R + 11);
            b.vx = dx / d; b.vy = dy / d;
            if (BM.perf() - b.kickT > 0.4) { b.kickT = BM.perf(); A.tone(A.ctx.currentTime, 660, 0.08, { type: 'square', vol: 0.05, glide: 880, bus: 'sfx', filter: 2400 }); }
          }
        }
        for (const q of this.bots) {
          if (q === b) continue;
          const dx = b.x - q.x, dy = b.y - q.y, d = Math.hypot(dx, dy);
          if (d < BOT_R * 2 && d > 1e-4) { b.x = q.x + (dx / d) * BOT_R * 2; b.y = q.y + (dy / d) * BOT_R * 2; if (b.vx * dx + b.vy * dy < 0) { b.vx = dx / d; b.vy = dy / d; } }
        }
        if (b.dock && Math.hypot(b.x - b.dock.x, b.y - b.dock.y) < 18) {
          b.docked = true; b.x = b.dock.x; b.y = b.dock.y;
          const t = A.ctx.currentTime;
          [79, 84].forEach((m, k) => A.pluck(t + k * 0.08, m, 0.2, 0.1, 'triangle', 'sfx'));
        }
      }
    },

    goalOf(k) { const g = this.lv.pieces[k].goal; return { x: g[0] * T, y: g[1] * T, th: g[2] }; },
    onGoal() {
      const g = this.goalOf(this.pi);
      return Math.hypot(this.cx - g.x, this.cy - g.y) < 7 && Math.abs(angDiff(this.th, g.th, this.shape.sym)) < 0.12;
    },

    update(dt, events) {
      const now = BM.perf();
      if (this.updatePaused(events, now)) return;
      if (this.commonInput(events)) return;
      dt = Math.min(dt, 1 / 30);
      if (!this.stepFlow(dt)) return;
      this.moveBots(dt);

      if (this.snap) {
        // slide neatly onto the outline, then the next piece comes in
        const k = BM.clamp((now - this.snap.t) / 0.25, 0, 1), g = this.snap.to, f = this.snap.from;
        this.cx = BM.lerp(f.x, g.x, BM.easeOut(k));
        this.cy = BM.lerp(f.y, g.y, BM.easeOut(k));
        this.th = f.th + angDiff(g.th, f.th, this.shape.sym) * BM.easeOut(k);
        if (k >= 1) {
          this.snap = null;
          this.addPlaced(this.shape, this.cx, this.cy, this.th);
          if (this.pi + 1 < this.lv.pieces.length) this.spawn(this.pi + 1);
          else { this.pi++; this.clearLevel(); }
        }
        return;
      }

      const hit = this.physics(dt, this.botHeld ? this.botHeld() : BM.input.held);
      this.followCam(dt);
      // a knock counts once per contact; sliding along a wall is one scratch
      if (hit) {
        if (!this.touching && now - this.lastHit > 0.35) {
          this.scratch(hit.x, hit.y);
          if (hit.kind === 'wall') this.scuffs.push({ x: hit.x, y: hit.y, r: 2 + Math.random() * 2 });
        }
        this.touching = true;
        this.lastHit = now;
      } else if (now - this.lastHit > 0.15) this.touching = false;

      // plants tip over when the piece or a holder hits them
      for (const pl of this.plants) {
        if (pl.fallen) continue;
        for (const smp of this.shape.samples) {
          const p = this.world(smp), d = Math.hypot(p.x - pl.x, p.y - pl.y);
          if (d < smp.r + 9) {
            pl.fallen = { t: now, dx: (pl.x - p.x) / (d || 1), dy: (pl.y - p.y) / (d || 1), spin: (Math.random() - 0.5) * 3 };
            this.scratch(pl.x, pl.y);
            break;
          }
        }
      }

      if (this.onGoal()) {
        const g = this.goalOf(this.pi);
        this.snap = { t: now, from: { x: this.cx, y: this.cy, th: this.th }, to: g };
        const t = A.ctx.currentTime;
        A.pluck(t, 67, 0.25, 0.12, 'triangle', 'sfx');
        A.pluck(t + 0.08, 74, 0.3, 0.12, 'triangle', 'sfx');
      }
    },

    finish() {
      const score = BM.roomScore(this.time, this.lv.par, this.scratches, 0.05);
      this.toResults(score, [{ icon: 'time', text: BM.fmtTime(this.time) }, { icon: 'bump', text: String(this.scratches) }]);
    },

    draw(c) {
      const now = BM.perf();
      const sh = this.shakeT && now - this.shakeT < 0.18 ? (1 - (now - this.shakeT) / 0.18) * 3 : 0;
      c.save();
      if (sh) c.translate((Math.random() - 0.5) * sh * 2, (Math.random() - 0.5) * sh * 2);
      c.fillStyle = COL.wall;
      c.fillRect(-10, -10, BM.W + 20, BM.H + 20);
      c.scale(this.Z, this.Z);
      c.translate(-this.cam.x, -this.cam.y);
      const WW = this.cols * T, WH = this.rows * T;
      c.save();
      c.beginPath();
      for (const [x, y, w, h] of this.lv.carve) c.rect(x * T, y * T, w * T, h * T);
      c.clip();
      c.fillStyle = COL.floor;
      c.fillRect(0, 0, WW, WH);
      c.fillStyle = COL.plank;
      for (let y = 0; y < WH; y += 20) {
        c.fillRect(0, y + 9, WW, 2);
        for (let x = ((y / 20) % 2) * 60; x < WW; x += 120) c.fillRect(x, y, 2, 10);
      }
      for (const [x, y, w, h] of this.lv.tiles || []) {
        // tiled floor (a lobby, a landing, a van's bed)
        c.fillStyle = '#E8E2F0'; c.fillRect(x * T, y * T, w * T, h * T);
        c.fillStyle = '#D6CDE6';
        for (let q = x; q < x + w; q++) for (let r = y; r < y + h; r++) if ((q + r) % 2) c.fillRect(q * T, r * T, T, T);
      }
      for (const [x, y, w, h, dir] of this.lv.stairs || []) {
        c.fillStyle = '#E9C9A6'; c.fillRect(x * T, y * T, w * T, h * T);
        c.fillStyle = '#D4AE86';
        if (dir === 'h') for (let q = x * T; q < (x + w) * T; q += 14) c.fillRect(q, y * T, 3, h * T);
        else for (let r = y * T; r < (y + h) * T; r += 14) c.fillRect(x * T, r, w * T, 3);
      }
      for (const [x, y, w, h] of this.lv.rugs || []) {
        c.fillStyle = COL.rug;
        BM.rr(c, x * T, y * T, w * T, h * T, 12);
        c.fill();
        c.fillStyle = COL.rug2;
        BM.rr(c, x * T + 8, y * T + 8, w * T - 16, h * T - 16, 8);
        c.fill();
      }
      // the van door where pieces come in
      if (this.lv.door) {
        const [dx, dy, dw, dh] = this.lv.door;
        c.fillStyle = 'rgba(75,63,114,0.12)';
        c.fillRect(dx * T, dy * T, dw * T, dh * T);
      }
      c.restore();
      for (const pl of this.pillars) {
        c.fillStyle = COL.wall;
        c.beginPath();
        c.arc(pl.x, pl.y, pl.r, 0, Math.PI * 2);
        c.fill();
        if (pl.r > 40) {
          c.strokeStyle = '#5E528A';
          c.lineWidth = 4;
          c.beginPath();
          c.arc(pl.x, pl.y, pl.r - 8, 0, Math.PI * 2);
          c.stroke();
        }
      }
      // each vacuum's dock: a charging pad it parks on for good once it rolls onto it
      for (const b of this.bots) if (b.dock) {
        c.fillStyle = b.docked ? 'rgba(124,255,178,0.45)' : 'rgba(75,63,114,0.18)';
        BM.rr(c, b.dock.x - 20, b.dock.y - 20, 40, 40, 8); c.fill();
        c.strokeStyle = b.docked ? '#2E8B57' : 'rgba(75,63,114,0.5)'; c.lineWidth = 2; c.setLineDash([5, 4]);
        BM.rr(c, b.dock.x - 20, b.dock.y - 20, 40, 40, 8); c.stroke(); c.setLineDash([]);
        // a charging bolt
        c.fillStyle = b.docked ? '#2E8B57' : 'rgba(75,63,114,0.5)';
        c.beginPath(); c.moveTo(b.dock.x + 3, b.dock.y - 10); c.lineTo(b.dock.x - 6, b.dock.y + 2); c.lineTo(b.dock.x, b.dock.y + 2); c.lineTo(b.dock.x - 3, b.dock.y + 10); c.lineTo(b.dock.x + 6, b.dock.y - 2); c.lineTo(b.dock.x, b.dock.y - 2); c.closePath(); c.fill();
      }
      for (const d of this.doors) {
        // the drum, then glass arms on a hub
        c.fillStyle = 'rgba(169,214,229,0.25)';
        c.beginPath(); c.arc(d.x, d.y, d.R + 4, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#4B3F72'; c.lineWidth = 14; c.lineCap = 'round';
        for (const [a0, a1] of d.housing) {
          c.strokeStyle = COL.wall; c.lineWidth = 30; c.lineCap = 'butt';
          c.beginPath(); c.arc(d.x, d.y, d.R + 30, ((a0 - 12) * Math.PI) / 180, ((a1 + 12) * Math.PI) / 180); c.stroke();
          c.strokeStyle = '#4B3F72'; c.lineWidth = 14; c.lineCap = 'round';
          c.beginPath(); c.arc(d.x, d.y, d.R + 12, (a0 * Math.PI) / 180, (a1 * Math.PI) / 180); c.stroke();
        }
        for (let k = 0; k < d.arms; k++) {
          const a = d.ang + (k * 2 * Math.PI) / d.arms, ex = d.x + Math.cos(a) * d.R, ey = d.y + Math.sin(a) * d.R;
          c.strokeStyle = '#6C9AB0'; c.lineWidth = ARM_R * 2 + 2; c.lineCap = 'round';
          c.beginPath(); c.moveTo(d.x, d.y); c.lineTo(ex, ey); c.stroke();
          c.strokeStyle = '#CDEBF5'; c.lineWidth = ARM_R * 2 - 4;
          c.beginPath(); c.moveTo(d.x, d.y); c.lineTo(ex, ey); c.stroke();
        }
        c.fillStyle = '#4B3F72'; c.beginPath(); c.arc(d.x, d.y, 10, 0, Math.PI * 2); c.fill();
      }
      for (let k = this.lv.pieces.length - 1; k > this.pi; k--) {
        const g = this.goalOf(k);
        drawOutline(c, SHAPES[this.lv.pieces[k].shape], g.x, g.y, g.th, now, false);
      }
      if (this.pi < this.lv.pieces.length && !this.snap) {
        const g = this.goalOf(this.pi);
        drawOutline(c, this.shape, g.x, g.y, g.th, now, true);
      }
      c.fillStyle = COL.scuff;
      for (const s of this.scuffs) {
        c.beginPath();
        c.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        c.fill();
      }
      for (const pl of this.plants) drawPlant(c, pl.x, pl.y, pl.fallen, now);
      for (const p of this.placed) drawPiece(c, p.shape, p.x, p.y, p.th);
      for (const b of this.bots) drawBot(c, b, now);
      if (this.pi < this.lv.pieces.length) {
        const k = BM.clamp((now - this.spawnT) / 0.3, 0, 1);
        c.save();
        c.globalAlpha = k;
        drawPiece(c, this.shape, this.cx, this.cy, this.th);
        drawHolders(c, this.shape, this.cx, this.cy, this.th, this.walk);
        c.restore();
      }
      c.restore();

      BM.drawLevelHud(c, { level: this.level, time: this.time, icon: 'bump', slips: this.scratches });
      // one dot per piece in this level, filled once it's in place
      const n = this.lv.pieces.length;
      if (n > 1) {
        for (let k = 0; k < n; k++) {
          c.fillStyle = k < this.placed.length ? BM.C.gold : 'rgba(27,27,47,0.55)';
          c.beginPath();
          c.arc(124 + k * 14, 19, 5, 0, Math.PI * 2);
          c.fill();
        }
      }
      this.drawFlow(c);
      if (this.paused) this.drawPause(c, now);
    }
  }, BM.Pausable, BM.LevelGame);

  // Level data, for checking that every level can be solved.
  BM.pivotData = { LEVELS, SHAPES, angDiff };
})();
