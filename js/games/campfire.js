// Campfire: survive out in the open together. Each of you roams on your own: red gathers wood and
// stone, blue gathers food and fibre for rope. Push into a tree, rock, bush or reeds to gather from
// it; carry it back to camp and it goes on the pile. The camp needs both of you: the fire burns red's
// wood (and keeps the dark away), you both eat blue's food (go hungry and you slow down), and every
// build takes a share of each pile and both of you pushing on it at once. Nights bring animals that
// knock what you carry out of your hands unless you stay in the firelight. Later camps add cold (stay
// near the fire; thaw your partner if they freeze), tides (rock pools out at low water), a river (a
// ford far off, or build a bridge) and big trees that need you both to fell them.
(() => {
  const A = BM.audio, P = Math.PI;
  const SPEED = 150, R = 14, CAP = 4, CAMP_R = 84, ZMAX = 0.95, DAY = 55, NIGHT = 30, CYCLE = DAY + NIGHT;
  // who gathers what: 0 red, 1 blue
  const OWNER = { wood: 0, stone: 0, food: 1, fibre: 1 };
  const ORDER = ['wood', 'stone', 'food', 'fibre'];
  // each thing: what it gives, seconds per piece, pieces before it's spent, seconds to grow back
  const NODE = {
    tree: { gives: 'wood', t: 0.9, n: 3, back: 45, r: 20 },
    pine: { gives: 'wood', t: 0.9, n: 3, back: 45, r: 18 },
    palm: { gives: 'wood', t: 1.0, n: 2, back: 40, r: 16 },
    big: { gives: 'wood', t: 2.4, n: 1, back: 90, r: 32, both: true, drop: 6 },
    rock: { gives: 'stone', t: 1.3, n: 3, back: 70, r: 20 },
    bush: { gives: 'food', t: 0.8, n: 3, back: 35, r: 17 },
    pool: { gives: 'food', t: 1.2, n: 2, back: 25, r: 15, tidal: true },
    hole: { gives: 'food', t: 1.5, n: 3, back: 30, r: 14 },
    reeds: { gives: 'fibre', t: 1.0, n: 3, back: 40, r: 16 },
    vines: { gives: 'fibre', t: 1.0, n: 3, back: 40, r: 18 },
    grass: { gives: 'fibre', t: 1.0, n: 2, back: 40, r: 14 }
  };
  const CREATURE = { fox: '#E07A2E', crab: '#E63946', wolf: '#6C7A89', boar: '#7A5230' };

  // Shapes: ['c', x, y, r] circle, ['r', x, y, w, h] rect, ['e', x, y, rx, ry] ellipse.
  const inS = (x, y, s, pad = 0) => s[0] === 'c' ? Math.hypot(x - s[1], y - s[2]) < s[3] + pad
    : s[0] === 'r' ? x > s[1] - pad && x < s[1] + s[3] + pad && y > s[2] - pad && y < s[2] + s[4] + pad
      : ((x - s[1]) / (s[3] + pad)) ** 2 + ((y - s[2]) / (s[4] + pad)) ** 2 < 1;
  const segDist = (px, py, ax, ay, bx, by) => {
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
    const u = BM.clamp(((px - ax) * dx + (py - ay) * dy) / L2, 0, 1);
    return Math.hypot(px - (ax + dx * u), py - (ay + dy * u));
  };
  const nodes = (kind, pts) => pts.map(([x, y]) => [x, y, kind]);

  // Camps. camp is the fire and the piles; projects are built in order, each at its site (a bridge
  // lays a deck over the water). sea: everything outside that ellipse is sea. water, rivers, ice,
  // fords (shallow, slow), tide bars (dry at low tide, shallow at high). dens: where animals come from.
  const LEVELS = [
    { name: 'Campout', w: 1280, h: 720, camp: [620, 400], start: [[580, 430], [660, 430]], maxDays: 2, par: 1, animal: 'fox', n: 2,
      theme: { ground: '#9ED36A', dots: '#8CC45A', water: '#5BC0EB' },
      projects: [{ name: 'Lean-to', kind: 'leanto', at: [760, 300], need: { wood: 6, fibre: 4 } }],
      water: [['c', 1080, 570, 80]],
      nodes: [].concat(nodes('tree', [[180, 160], [300, 110], [140, 300], [270, 250], [120, 460], [250, 410], [200, 590], [350, 630], [420, 150]]),
        nodes('bush', [[980, 150], [1100, 220], [1190, 110], [1050, 340]]), nodes('reeds', [[960, 560], [1010, 660], [1160, 470], [1190, 630]]),
        nodes('rock', [[480, 650], [570, 670]])),
      dens: [[40, 40], [1240, 680], [40, 680]] },

    { name: 'Castaway', w: 1280, h: 720, camp: [420, 400], start: [[390, 430], [460, 430]], maxDays: 3, par: 2, animal: 'crab', n: 3,
      theme: { ground: '#F0DDA0', dots: '#E5CE88', water: '#3FA7D6', grass: '#8FCB6A' },
      sea: ['e', 640, 360, 560, 300], tide: { period: 36, bars: [['e', 1200, 360, 110, 70], ['e', 90, 300, 100, 80], ['e', 700, 45, 150, 50]] },
      projects: [{ name: 'Raft', kind: 'raft', at: [560, 610], need: { wood: 12, fibre: 8 } }],
      nodes: [].concat(nodes('palm', [[400, 250], [480, 170], [760, 230], [870, 320], [420, 490], [760, 480], [900, 450], [300, 330]]),
        nodes('vines', [[900, 150], [1000, 250], [820, 120], [1050, 380]]), nodes('bush', [[300, 430], [990, 300]]),
        nodes('pool', [[1180, 340], [1215, 385], [80, 285], [110, 325], [680, 40], [730, 55]])),
      dens: [[640, 690], [1150, 560], [150, 520]] },

    { name: 'Snowed in', w: 1280, h: 720, camp: [400, 380], start: [[370, 410], [440, 410]], maxDays: 3, par: 2, animal: 'wolf', n: 2, cold: true,
      theme: { ground: '#EEF3F8', dots: '#DCE6F0', water: '#5BC0EB', ice: '#BFE3F2' },
      projects: [{ name: 'Sled', kind: 'sled', at: [520, 480], need: { wood: 8, stone: 4, fibre: 4 } }],
      ice: [['c', 1000, 400, 220]],
      nodes: [].concat(nodes('pine', [[200, 120], [320, 90], [450, 140], [580, 100], [700, 160], [150, 250], [250, 610]]),
        nodes('rock', [[700, 620], [820, 660], [620, 690]]), nodes('hole', [[940, 340], [1060, 300], [1080, 460], [960, 480]]),
        nodes('grass', [[150, 500], [100, 380], [620, 300], [760, 420]])),
      dens: [[1240, 60], [40, 680], [1240, 680]] },

    { name: 'The ford', w: 1400, h: 800, camp: [400, 400], start: [[370, 430], [440, 430]], maxDays: 3, par: 2, animal: 'boar', n: 3,
      theme: { ground: '#A8D672', dots: '#96C562', water: '#4FB3E0' },
      rivers: [{ pts: [[700, -20], [660, 200], [740, 420], [690, 600], [720, 820]], w: 110 }], fords: [['r', 630, 690, 160, 80]],
      projects: [{ name: 'Bridge', kind: 'bridge', at: [620, 400], need: { wood: 6 }, deck: ['r', 660, 368, 150, 64] },
        { name: 'Mill', kind: 'mill', at: [480, 250], need: { wood: 4, stone: 6, fibre: 4 } }],
      nodes: [].concat(nodes('rock', [[200, 150], [150, 620], [300, 700], [520, 640]]), nodes('tree', [[120, 300], [250, 520], [480, 120], [560, 520], [300, 230]]),
        nodes('bush', [[950, 200], [1100, 300], [1220, 150], [1000, 450]]), nodes('reeds', [[830, 250], [850, 560], [900, 660], [820, 120]]),
        nodes('tree', [[1000, 560], [1150, 650]]), nodes('big', [[1260, 450], [1080, 720]])),
      dens: [[1360, 40], [1360, 760], [40, 760]] },

    { name: 'Far north', w: 1400, h: 800, camp: [300, 420], start: [[270, 450], [340, 450]], maxDays: 4, par: 3, animal: 'wolf', n: 4, cold: true,
      theme: { ground: '#E9F0F5', dots: '#D6E2EC', water: '#3F8FC0', ice: '#BFE3F2' },
      water: [['r', 1200, -20, 240, 840]], tide: { period: 36, bars: [['e', 1210, 200, 90, 60], ['e', 1220, 600, 100, 70]] },
      rivers: [{ pts: [[600, -20], [640, 250], [580, 500], [620, 820]], w: 100 }], fords: [['r', 530, 690, 160, 80]],
      ice: [['c', 250, 660, 95]],
      projects: [{ name: 'Bridge', kind: 'bridge', at: [520, 380], need: { wood: 6 }, deck: ['r', 545, 348, 130, 64] },
        { name: 'Boat', kind: 'boat', at: [1130, 420], need: { wood: 10, stone: 4, fibre: 6 } }],
      nodes: [].concat(nodes('pine', [[120, 140], [240, 100], [380, 170], [150, 300], [460, 300], [100, 520]]), nodes('rock', [[460, 560], [400, 700], [500, 160]]),
        nodes('hole', [[225, 640], [280, 690]]), nodes('grass', [[800, 180], [900, 560], [760, 650], [980, 300]]),
        nodes('pool', [[1200, 185], [1240, 215], [1205, 590], [1250, 620]]), nodes('big', [[900, 130], [1000, 680]]), nodes('pine', [[760, 380], [1060, 150]])),
      dens: [[40, 40], [1150, 780], [40, 780], [900, 20]] }
  ];

  // ---------- drawing pieces ----------
  function drawItem(c, kind, x, y, s = 1) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    if (kind === 'wood') {
      c.fillStyle = '#8E5424'; BM.rr(c, -8, -4, 16, 8, 4); c.fill();
      c.fillStyle = '#E8B67A'; c.beginPath(); c.ellipse(7, 0, 2.5, 4, 0, 0, P * 2); c.fill();
    } else if (kind === 'stone') {
      c.fillStyle = '#9AA5B1'; c.beginPath(); c.ellipse(0, 0, 7, 5.5, 0.3, 0, P * 2); c.fill();
      c.fillStyle = '#C3CCD6'; c.beginPath(); c.ellipse(-2, -2, 3, 2, 0.3, 0, P * 2); c.fill();
    } else if (kind === 'food') {
      c.fillStyle = '#E63946';
      for (const [dx, dy] of [[-3, 1], [3, 1], [0, -3]]) { c.beginPath(); c.arc(dx, dy, 3.6, 0, P * 2); c.fill(); }
      c.fillStyle = '#3F9E5A'; c.fillRect(-1, -8, 2, 4);
    } else {
      c.strokeStyle = '#C9A227'; c.lineWidth = 2.5;
      c.beginPath(); c.ellipse(0, 0, 7, 4.5, 0, 0, P * 2); c.stroke();
      c.beginPath(); c.ellipse(0, 0, 3.5, 2, 0, 0, P * 2); c.stroke();
    }
    c.restore();
  }
  function drawNode(c, n, now, low) {
    const { x, y } = n, d = NODE[n.kind], spent = n.left <= 0, sh = n.shake > 0 ? Math.sin(now * 60) * 2 : 0;
    const X = x + sh;
    if (n.kind === 'tree' || n.kind === 'big') {
      if (spent) { c.fillStyle = '#8E5424'; c.beginPath(); c.arc(x, y, d.r * 0.4, 0, P * 2); c.fill(); c.fillStyle = '#C98E4E'; c.beginPath(); c.arc(x, y, d.r * 0.25, 0, P * 2); c.fill(); return; }
      c.fillStyle = '#3F8F3F'; c.beginPath(); c.arc(X, y, d.r, 0, P * 2); c.fill();
      c.fillStyle = '#5DB35A';
      for (const [dx, dy, k] of [[-0.35, -0.3, 0.55], [0.3, -0.2, 0.45], [0, 0.3, 0.45]]) { c.beginPath(); c.arc(X + dx * d.r, y + dy * d.r, d.r * k, 0, P * 2); c.fill(); }
      if (d.both) {
        // two marks: this one takes you both
        BM.drawHalfMark(c, 0, X - 6, y - d.r - 10, 8);
        BM.drawHalfMark(c, 1, X + 6, y - d.r - 10, 8);
      }
    } else if (n.kind === 'pine') {
      if (spent) { c.fillStyle = '#8E5424'; c.beginPath(); c.arc(x, y, 7, 0, P * 2); c.fill(); return; }
      c.fillStyle = '#2F6B4F';
      c.beginPath();
      for (let k = 0; k < 16; k++) { const a = (k * P) / 8, rr = k % 2 ? d.r * 0.6 : d.r; c.lineTo(X + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      c.closePath(); c.fill();
      c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(X - 3, y - 3, d.r * 0.35, 0, P * 2); c.fill();
    } else if (n.kind === 'palm') {
      if (spent) { c.fillStyle = '#A0703A'; c.beginPath(); c.arc(x, y, 6, 0, P * 2); c.fill(); return; }
      c.strokeStyle = '#3F9E5A'; c.lineWidth = 7; c.lineCap = 'round';
      for (let k = 0; k < 5; k++) { const a = (k * 2 * P) / 5 + 0.3; c.beginPath(); c.moveTo(X, y); c.quadraticCurveTo(X + Math.cos(a) * d.r, y + Math.sin(a) * d.r - 4, X + Math.cos(a) * d.r * 1.4, y + Math.sin(a) * d.r * 1.4); c.stroke(); }
      c.fillStyle = '#7A5230'; c.beginPath(); c.arc(X, y, 5, 0, P * 2); c.fill();
    } else if (n.kind === 'rock') {
      c.fillStyle = spent ? '#B8C0C8' : '#8D99A6';
      const s = spent ? 0.45 : 1;
      c.beginPath(); c.ellipse(X, y, d.r * s, d.r * 0.8 * s, 0.4, 0, P * 2); c.fill();
      if (!spent) { c.fillStyle = '#B5C0CB'; c.beginPath(); c.ellipse(X - 5, y - 5, d.r * 0.45, d.r * 0.3, 0.4, 0, P * 2); c.fill(); }
    } else if (n.kind === 'bush') {
      c.fillStyle = '#4C9A44'; c.beginPath(); c.arc(X, y, d.r, 0, P * 2); c.fill();
      c.fillStyle = '#64B85A'; c.beginPath(); c.arc(X - 4, y - 4, d.r * 0.55, 0, P * 2); c.fill();
      c.fillStyle = '#E63946';
      for (let k = 0; k < n.left * 2; k++) { const a = k * 2.1; c.beginPath(); c.arc(X + Math.cos(a) * d.r * 0.55, y + Math.sin(a) * d.r * 0.55, 3, 0, P * 2); c.fill(); }
    } else if (n.kind === 'reeds' || n.kind === 'grass') {
      c.strokeStyle = n.kind === 'reeds' ? '#5E8C31' : '#B9A26A'; c.lineWidth = 3; c.lineCap = 'round';
      const k = spent ? 3 : 7;
      for (let i = 0; i < k; i++) { const ox = (i - (k - 1) / 2) * 4; c.beginPath(); c.moveTo(x + ox, y + 8); c.lineTo(x + ox * 1.6 + Math.sin(now * 2 + i) * 2 + sh, y - (spent ? 4 : 14) - (i % 2) * 4); c.stroke(); }
      if (!spent && n.kind === 'reeds') { c.fillStyle = '#7A5230'; for (let i = 0; i < k; i += 2) { c.fillRect(x + (i - 3) * 6.4 - 1.5 + sh, y - 18 - (i % 2) * 4, 3, 7); } }
    } else if (n.kind === 'vines') {
      c.strokeStyle = spent ? '#9CBF7A' : '#2F7D32'; c.lineWidth = 3;
      for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(X + (i - 1) * 7, y, 8 + i * 2, i, i + 4); c.stroke(); }
    } else if (n.kind === 'pool' || n.kind === 'hole') {
      const under = n.kind === 'pool' && !low;
      c.fillStyle = n.kind === 'hole' ? '#2E6F95' : under ? 'rgba(63,167,214,0.4)' : '#4FA3C7';
      c.beginPath(); c.ellipse(x, y, d.r, d.r * 0.75, 0, 0, P * 2); c.fill();
      if (!spent && !under) {
        // a fish turning in the water
        const a = now * 2 + x;
        c.fillStyle = '#F4A261';
        c.beginPath(); c.ellipse(x + Math.cos(a) * 5, y + Math.sin(a) * 3, 5, 2.5, a + P / 2, 0, P * 2); c.fill();
      }
    }
    if (n.prog > 0 && !spent) {
      c.strokeStyle = BM.C.gold; c.lineWidth = 3;
      c.beginPath(); c.arc(x, y, d.r + 6, -P / 2, -P / 2 + n.prog * P * 2); c.stroke();
    }
  }
  function drawProject(c, pj, built, now) {
    const [x, y] = pj.at;
    if (pj.kind === 'bridge') {
      if (!built) return;
      const [, dx, dy, w, h] = pj.deck;
      c.fillStyle = '#A0703A'; c.fillRect(dx, dy, w, h);
      c.strokeStyle = '#7A5230'; c.lineWidth = 2;
      for (let k = dx + 8; k < dx + w; k += 12) { c.beginPath(); c.moveTo(k, dy); c.lineTo(k, dy + h); c.stroke(); }
      c.fillStyle = '#6B4226'; c.fillRect(dx, dy - 4, w, 5); c.fillRect(dx, dy + h - 1, w, 5);
      return;
    }
    c.save();
    c.translate(x, y);
    if (!built) c.globalAlpha = 0.35;
    if (pj.kind === 'leanto') {
      c.fillStyle = '#8E5424'; c.beginPath(); c.moveTo(-40, 24); c.lineTo(0, -30); c.lineTo(40, 24); c.closePath(); c.fill();
      c.fillStyle = '#C9A227'; c.beginPath(); c.moveTo(-28, 24); c.lineTo(0, -16); c.lineTo(28, 24); c.closePath(); c.fill();
    } else if (pj.kind === 'raft') {
      for (let k = -3; k <= 3; k++) { c.fillStyle = k % 2 ? '#8E5424' : '#A0703A'; BM.rr(c, k * 11 - 5, -28, 10, 56, 4); c.fill(); }
      c.strokeStyle = '#C9A227'; c.lineWidth = 3; c.beginPath(); c.moveTo(-40, -14); c.lineTo(40, -14); c.moveTo(-40, 14); c.lineTo(40, 14); c.stroke();
      c.fillStyle = '#FFFFFF'; c.beginPath(); c.moveTo(0, -24); c.lineTo(24, -4); c.lineTo(0, -4); c.closePath(); c.fill();
    } else if (pj.kind === 'sled') {
      c.fillStyle = '#A0703A'; BM.rr(c, -34, -14, 68, 28, 6); c.fill();
      c.strokeStyle = '#6D7783'; c.lineWidth = 4; c.beginPath(); c.moveTo(-38, 18); c.lineTo(36, 18); c.quadraticCurveTo(46, 18, 44, 8); c.stroke();
      c.strokeStyle = '#C9A227'; c.lineWidth = 2; c.beginPath(); c.moveTo(-34, 0); c.lineTo(34, 0); c.stroke();
    } else if (pj.kind === 'mill') {
      c.fillStyle = '#B5C0CB'; c.fillRect(-26, -10, 52, 40);
      c.fillStyle = '#8E5424'; c.beginPath(); c.moveTo(-32, -10); c.lineTo(0, -34); c.lineTo(32, -10); c.closePath(); c.fill();
      c.save(); c.translate(0, -18); c.rotate(built ? now : 0);
      c.fillStyle = '#F4F1EA'; for (let k = 0; k < 4; k++) { c.rotate(P / 2); c.fillRect(-4, 0, 8, 34); }
      c.restore();
    } else if (pj.kind === 'boat') {
      c.fillStyle = '#8E5424'; c.beginPath(); c.moveTo(-50, -8); c.lineTo(50, -8); c.lineTo(36, 18); c.lineTo(-36, 18); c.closePath(); c.fill();
      c.fillStyle = '#6B4226'; c.fillRect(-2, -52, 4, 46);
      c.fillStyle = '#FFFFFF'; c.beginPath(); c.moveTo(2, -50); c.lineTo(32, -12); c.lineTo(2, -12); c.closePath(); c.fill();
    }
    c.restore();
  }
  function drawCreature(c, m, now) {
    const col = CREATURE[m.kind], step = Math.sin(now * 14 + m.x) * 2;
    c.save();
    c.translate(m.x, m.y);
    if (m.kind === 'crab') {
      c.fillStyle = col;
      c.beginPath(); c.ellipse(0, 0, 13, 9, 0, 0, P * 2); c.fill();
      c.strokeStyle = col; c.lineWidth = 3;
      c.beginPath(); c.moveTo(-10, -4); c.lineTo(-18, -12 + step); c.moveTo(10, -4); c.lineTo(18, -12 - step); c.stroke();
    } else {
      c.rotate(m.th);
      c.fillStyle = col;
      c.beginPath(); c.ellipse(0, 0, 16, 10, 0, 0, P * 2); c.fill();
      c.beginPath(); c.ellipse(14, 0, 8, 7, 0, 0, P * 2); c.fill();
      c.beginPath(); c.moveTo(16, -5); c.lineTo(20, -12); c.lineTo(22, -4); c.closePath(); c.moveTo(16, 5); c.lineTo(20, 12); c.lineTo(22, 4); c.closePath(); c.fill();
      c.rotate(-m.th);
    }
    // eyes that catch the light
    c.fillStyle = '#FFF3A8';
    const ex = m.kind === 'crab' ? 0 : Math.cos(m.th) * 16, ey = m.kind === 'crab' ? -6 : Math.sin(m.th) * 16;
    c.beginPath(); c.arc(ex - 3, ey - 1, 2, 0, P * 2); c.arc(ex + 3, ey - 1, 2, 0, P * 2); c.fill();
    c.restore();
  }

  // ---------- title card with levels ----------
  BM.scenes.campCard = BM.makeLevelCard({
    id: 'camp', title: 'Campfire', names: LEVELS.map(l => l.name),
    game: () => BM.scenes.camp,
    drawBg(c) { c.fillStyle = '#B5DC8A'; c.fillRect(0, 0, BM.W, BM.H); },
    drawTeach(c, now) {
      const y = 60;
      [95, 245, 395, 545].forEach(x => BM.cardPanel(c, x, y, 136, 140));
      BM.drawHalfMark(c, 0, 95, y + 44, 20);
      drawItem(c, 'wood', 76, y + 88, 1.6); drawItem(c, 'stone', 114, y + 88, 1.6);
      BM.caption(c, 'Wood and stone', 95, y + 122, { size: 13 });
      BM.drawHalfMark(c, 1, 245, y + 44, 20);
      drawItem(c, 'food', 226, y + 88, 1.6); drawItem(c, 'fibre', 264, y + 88, 1.6);
      BM.caption(c, 'Food and rope', 245, y + 122, { size: 13 });
      // push into it
      const k = (now * 0.8) % 1;
      drawNode(c, { x: 410, y: y + 56, kind: 'tree', left: 2, prog: k, shake: Math.sin(now * 9) > 0 ? 1 : 0 }, now, true);
      BM.drawHalfMark(c, 0, 372, y + 58, 13);
      BM.drawPlayerKey(c, 0, 'right', 395, y + 104, 22, { down: true });
      BM.caption(c, 'Push in to gather', 395, y + 130, { size: 13 });
      drawProject(c, { kind: 'leanto', at: [545, y + 54] }, k > 0.5, now);
      BM.drawHalfMark(c, 0, 506, y + 66, 12); BM.drawHalfMark(c, 1, 584, y + 66, 12);
      BM.caption(c, 'Build together', 545, y + 112, { size: 13 });
      BM.caption(c, 'at camp', 545, y + 128, { size: 12 });
      BM.caption(c, 'Keep the fire going, eat at camp, and stay in the light at night.', 320, 214, { size: 13 });
    }
  });

  // ---------- the game ----------
  BM.scenes.camp = Object.assign({
    id: 'camp', levelCount: LEVELS.length,
    get card() { return BM.scenes.campCard; },
    enter(arg) {
      this.handle = A.play(BM.songs.camp);
      this.initPause();
      this.startLevel(arg && arg.level != null ? arg.level : 0);
    },
    exit() { this.endPause(); A.stop(); },
    onAudio() { if (!this.handle) this.handle = A.play(BM.songs.camp); },

    loadLevel(i) {
      const lv = LEVELS[i];
      this.lv = lv;
      this.nodes = lv.nodes.map(([x, y, kind]) => ({ x, y, kind, left: NODE[kind].n, prog: 0, regrow: 0, shake: 0 }));
      this.players = lv.start.map(([x, y], p) => ({ x, y, p, carry: [], energy: 1, warm: 1, frozen: false, thaw: 0, stun: 0, face: [0, 1], pushing: null, walk: 0, eatT: 0, dropT: 0 }));
      this.stash = { wood: 2, stone: 0, food: 3, fibre: 0 };
      this.fuel = 0.8;
      this.feedT = 0;
      this.clock = 0;
      this.pi = 0;
      this.built = [];
      this.got = {};
      this.deliverT = 0;
      this.pickups = [];
      this.flying = [];
      this.animals = [];
      this.wasNight = false;
      this.caught = 0;
      this.failT = -1;
      this.low = true;
      this.cam = { x: 0, y: 0, z: 0.7 };
      this.followCam(1);
    },

    // ---- the world ----
    ground(x, y) {
      const lv = this.lv;
      for (const pj of this.built) if (pj.deck && inS(x, y, pj.deck)) return 'land';
      for (const s of lv.fords || []) if (inS(x, y, s)) return 'shallow';
      if (lv.tide) for (const s of lv.tide.bars) if (inS(x, y, s)) return this.low ? 'land' : 'shallow';
      for (const s of lv.ice || []) if (inS(x, y, s)) return 'ice';
      for (const s of lv.water || []) if (inS(x, y, s)) return 'water';
      for (const rv of lv.rivers || []) for (let k = 1; k < rv.pts.length; k++) if (segDist(x, y, rv.pts[k - 1][0], rv.pts[k - 1][1], rv.pts[k][0], rv.pts[k][1]) < rv.w / 2) return 'water';
      if (lv.sea && !inS(x, y, lv.sea)) return 'water';
      return 'land';
    },
    walkable(x, y, r = R * 0.7) {
      if (x < r || y < r || x > this.lv.w - r || y > this.lv.h - r) return false;
      return [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([dx, dy]) => this.ground(x + dx, y + dy) !== 'water');
    },
    phase() { return this.clock % CYCLE; },
    day() { return Math.floor(this.clock / CYCLE) + 1; },
    isNight() { return this.phase() > DAY; },
    darkness() {
      const ph = this.phase();
      if (ph < DAY - 8) return 0;
      if (ph < DAY) return ((ph - (DAY - 8)) / 8) * 0.88;
      if (ph > CYCLE - 5) return ((CYCLE - ph) / 5) * 0.88;
      return 0.88;
    },
    light() { return this.fuel > 0 ? 70 + 190 * this.fuel : 0; },
    inLight(x, y) { return Math.hypot(x - this.lv.camp[0], y - this.lv.camp[1]) < this.light(); },
    project() { return this.lv.projects[this.pi]; },
    // what the current build still needs, kind by kind
    owed() {
      const pj = this.project(), out = {};
      if (pj) for (const k of ORDER) if (pj.need[k]) out[k] = pj.need[k] - (this.got[k] || 0);
      return out;
    },
    dirOf(held) {
      const x = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0), y = (held.has('down') ? 1 : 0) - (held.has('up') ? 1 : 0), L = Math.hypot(x, y);
      return L ? [x / L, y / L] : null;
    },

    // ---- one player's step ----
    stepPlayer(pl, held, dt, now) {
      const lv = this.lv, mate = this.players[1 - pl.p];
      pl.stun = Math.max(0, pl.stun - dt);
      const v = pl.frozen || pl.stun > 0 ? null : this.dirOf(held);
      pl.pushing = v;
      if (v) pl.face = v;
      const gr = this.ground(pl.x, pl.y);
      const sp = SPEED * (1 - 0.08 * pl.carry.length) * (pl.energy < 0.2 ? 0.6 : 1) * (gr === 'shallow' ? 0.5 : 1);
      if (v) {
        const nx = pl.x + v[0] * sp * dt, ny = pl.y + v[1] * sp * dt;
        if (this.walkable(nx, ny)) { pl.x = nx; pl.y = ny; }
        else if (v[0] && this.walkable(nx, pl.y)) pl.x = nx;
        else if (v[1] && this.walkable(pl.x, ny)) pl.y = ny;
        else {
          // against a slanted bank: slide along it, a little to one side or the other
          for (const off of [0.5, -0.5, 1.0, -1.0]) {
            const a = Math.atan2(v[1], v[0]) + off, k = Math.cos(off), sx = pl.x + Math.cos(a) * sp * k * dt, sy = pl.y + Math.sin(a) * sp * k * dt;
            if (this.walkable(sx, sy)) { pl.x = sx; pl.y = sy; break; }
          }
        }
        pl.walk += dt * 10;
      }
      // things block you
      const solid = this.nodes.map(n => [n.x, n.y, n.left > 0 ? NODE[n.kind].r : NODE[n.kind].r * 0.4]).concat([[lv.camp[0], lv.camp[1], 16]]);
      for (const pj of lv.projects) if (pj.kind !== 'bridge') solid.push([pj.at[0], pj.at[1], 26]);
      for (const [x, y, r] of solid) {
        const dx = pl.x - x, dy = pl.y - y, d = Math.hypot(dx, dy);
        if (d < r + R && d > 1e-3) { const ox = x + (dx / d) * (r + R), oy = y + (dy / d) * (r + R); if (this.walkable(ox, oy)) { pl.x = ox; pl.y = oy; } }
      }
      // the two of you don't overlap
      const dx = pl.x - mate.x, dy = pl.y - mate.y, d = Math.hypot(dx, dy);
      if (d < R * 2 && d > 1e-3) { const m = (R * 2 - d) / 2; const ox = pl.x + (dx / d) * m, oy = pl.y + (dy / d) * m; if (this.walkable(ox, oy)) { pl.x = ox; pl.y = oy; } }

      // gather what you're pushing into
      if (v && !pl.frozen) {
        for (const n of this.nodes) {
          const nd = NODE[n.kind];
          if (n.left <= 0 || (nd.tidal && !this.low)) continue;
          const ex = n.x - pl.x, ey = n.y - pl.y, dist = Math.hypot(ex, ey);
          if (dist > R + nd.r + 8 || (v[0] * ex + v[1] * ey) / dist < 0.55) continue;
          if (!nd.both && OWNER[nd.gives] !== pl.p) continue;
          if (nd.both) { n.pushers = (n.pushers || 0) | (1 << pl.p); break; }
          if (pl.carry.length >= CAP) { n.full = now; break; }
          n.prog += (dt / nd.t) * (pl.energy < 0.2 ? 0.5 : 1);
          n.shake = 0.1;
          if (n.prog >= 1) {
            n.prog = 0;
            n.left--;
            if (n.left <= 0) n.regrow = nd.back;
            pl.carry.push(nd.gives);
            const t = A.ctx.currentTime;
            if (pl.p === 0) A.noiseHit(t, 0.08, { vol: 0.16, type: 'bandpass', freq: nd.gives === 'stone' ? 2400 : 900, bus: 'sfx' });
            else A.pluck(t, 76 + pl.carry.length * 2, 0.15, 0.1, 'triangle', 'sfx');
          }
          break;
        }
      }
      // pick up anything dropped that's yours
      for (const it of this.pickups) if (!it.gone && OWNER[it.kind] === pl.p && pl.carry.length < CAP && Math.hypot(it.x - pl.x, it.y - pl.y) < R + 10) { it.gone = true; pl.carry.push(it.kind); A.pluck(A.ctx.currentTime, 79, 0.1, 0.08, 'triangle', 'sfx'); }
      // at camp: unload, then eat if you're hungry
      if (Math.hypot(pl.x - lv.camp[0], pl.y - lv.camp[1]) < CAMP_R) {
        pl.dropT -= dt;
        if (pl.carry.length && pl.dropT <= 0) {
          const k = pl.carry.pop();
          this.stash[k]++;
          pl.dropT = 0.12;
          this.flying.push({ kind: k, x0: pl.x, y0: pl.y, x1: lv.camp[0] + (ORDER.indexOf(k) - 1.5) * 22, y1: lv.camp[1] + 40, t: now });
          A.pluck(A.ctx.currentTime, 72 + ORDER.indexOf(k) * 3, 0.12, 0.08, 'triangle', 'sfx');
        }
        pl.eatT -= dt;
        if (pl.energy < 0.7 && this.stash.food > 0 && pl.eatT <= 0) { this.stash.food--; pl.energy = Math.min(1, pl.energy + 0.4); pl.eatT = 0.6; A.tone(A.ctx.currentTime, 520, 0.12, { type: 'triangle', vol: 0.12, glide: 700, bus: 'sfx' }); }
      }
      // hunger, and in the cold, warmth
      pl.energy = Math.max(0, pl.energy - dt / 160);
      if (lv.cold && !pl.frozen) {
        if (this.inLight(pl.x, pl.y)) pl.warm = Math.min(1, pl.warm + dt * 0.35);
        else pl.warm = Math.max(0, pl.warm - dt * (this.isNight() ? 1 / 22 : 1 / 40));
        if (pl.warm <= 0) { pl.frozen = true; pl.thaw = 0; A.tone(A.ctx.currentTime, 900, 0.5, { type: 'sine', vol: 0.15, glide: 300, bus: 'sfx' }); }
      }
      if (pl.frozen) {
        // your partner standing right by you thaws you out
        if (!mate.frozen && Math.hypot(mate.x - pl.x, mate.y - pl.y) < R * 2 + 18) pl.thaw += dt; else pl.thaw = Math.max(0, pl.thaw - dt);
        if (pl.thaw >= 1.2) { pl.frozen = false; pl.warm = 0.45; A.tone(A.ctx.currentTime, 400, 0.3, { type: 'triangle', vol: 0.15, glide: 800, bus: 'sfx' }); }
      }
    },

    // Drop everything you carry around you (an animal got you).
    spill(pl, now) {
      pl.carry.forEach((k, i) => { const a = (i / Math.max(1, pl.carry.length)) * P * 2 + now; this.pickups.push({ kind: k, x: pl.x + Math.cos(a) * 30, y: pl.y + Math.sin(a) * 30, t: now }); });
      pl.carry = [];
    },

    stepAnimals(dt, now) {
      const lv = this.lv, ph = this.phase(), night = ph > DAY - 3;
      if (night && !this.wasNight) {
        // dusk: out they come
        this.animals = lv.dens.slice(0, lv.n).concat(lv.dens).slice(0, lv.n).map(([x, y], k) => ({ x, y, th: 0, kind: lv.animal, den: [x, y], back: 0, k, wander: k }));
        A.tone(A.ctx.currentTime, 220, 1.2, { type: 'sine', vol: 0.12, glide: 160, bus: 'sfx' });
      }
      if (!night && this.wasNight) { for (const m of this.animals) m.leaving = true; [67, 71, 74, 79].forEach((m, i) => A.pluck(A.ctx.currentTime + i * 0.1, m, 0.3, 0.1, 'triangle', 'sfx')); }
      this.wasNight = night;
      const fx = lv.camp[0], fy = lv.camp[1], L = this.light();
      for (const m of this.animals) {
        m.back = Math.max(0, m.back - dt);
        let tx, ty, sp = 105;
        const dFire = Math.hypot(m.x - fx, m.y - fy);
        if (m.leaving) { [tx, ty] = m.den; sp = 140; if (Math.hypot(tx - m.x, ty - m.y) < 20) m.gone = true; }
        else if (L > 0 && dFire < L + 30) { tx = m.x + (m.x - fx); ty = m.y + (m.y - fy); }
        else if (m.back > 0) { [tx, ty] = m.den; }
        else {
          const prey = this.players.filter(pl => !this.inLight(pl.x, pl.y) && pl.stun <= 0 && Math.hypot(pl.x - m.x, pl.y - m.y) < 420).sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y))[0];
          if (prey) { tx = prey.x; ty = prey.y; sp = 112; }
          else if (L <= 0 && this.stash.food > 0) { tx = fx; ty = fy; }
          else { const a = now * 0.4 + m.wander * 2; tx = m.den[0] * 0.3 + fx * 0.7 + Math.cos(a) * 330; ty = m.den[1] * 0.3 + fy * 0.7 + Math.sin(a) * 220; }
        }
        const want = Math.atan2(ty - m.y, tx - m.x);
        let moved = false;
        for (const off of [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2]) {
          const a = want + off, nx = m.x + Math.cos(a) * sp * dt, ny = m.y + Math.sin(a) * sp * dt;
          if (this.walkable(nx, ny, 8) || m.leaving) { m.x = nx; m.y = ny; m.th = a; moved = true; break; }
        }
        if (!moved) m.th += dt;
        // knock what a player carries out of their hands
        for (const pl of this.players) if (pl.stun <= 0 && m.back <= 0 && !m.leaving && !this.inLight(pl.x, pl.y) && Math.hypot(pl.x - m.x, pl.y - m.y) < R + 14) {
          this.spill(pl, now);
          pl.stun = 1;
          const a = Math.atan2(pl.y - m.y, pl.x - m.x), ox = pl.x + Math.cos(a) * 34, oy = pl.y + Math.sin(a) * 34;
          if (this.walkable(ox, oy)) { pl.x = ox; pl.y = oy; }
          m.back = 2.5;
          this.caught++;
          A.noiseHit(A.ctx.currentTime, 0.2, { vol: 0.25, type: 'lowpass', freq: 700, bus: 'sfx' });
        }
        // the fire's out: raid the food pile
        if (L <= 0 && m.back <= 0 && !m.leaving && Math.hypot(m.x - fx, m.y - fy) < CAMP_R && this.stash.food > 0) { this.stash.food--; m.back = 3; A.noiseHit(A.ctx.currentTime, 0.12, { vol: 0.15, type: 'highpass', freq: 1500, bus: 'sfx' }); }
      }
      this.animals = this.animals.filter(m => !m.gone);
    },

    update(dt, events) {
      const now = BM.perf();
      if (this.updatePaused(events, now)) return;
      if (this.commonInput(events)) return;
      dt = Math.min(dt, 1 / 30);
      if (this.failT > 0) { if (now - this.failT > 1.6 && !this.done) { this.done = true; this.fail(); } this.followCam(dt); return; }
      if (!this.stepFlow(dt)) { this.followCam(dt); return; }
      const lv = this.lv, held = this.botHeld ? this.botHeld(now) : BM.input.held;
      this.clock += dt;
      if (lv.tide) this.low = Math.sin((this.clock / lv.tide.period) * P * 2) < 0.15;
      this.players.forEach((pl, p) => this.stepPlayer(pl, held[p], dt, now));
      // the fire burns down, faster at night, and takes wood from the pile when it's low
      this.fuel = Math.max(0, this.fuel - dt / (this.isNight() ? 38 : 75));
      this.feedT -= dt;
      if (this.fuel < 0.6 && this.stash.wood > 0 && this.feedT <= 0) { this.stash.wood--; this.fuel = Math.min(1, this.fuel + 0.3); this.feedT = 1; }
      // nodes grow back; big trees come down when you both push
      for (const n of this.nodes) {
        n.shake = Math.max(0, n.shake - dt);
        if (n.left <= 0 && (n.regrow -= dt) <= 0) n.left = NODE[n.kind].n;
        const nd = NODE[n.kind];
        if (nd.both) {
          if (n.pushers === 3 && n.left > 0) {
            n.prog += dt / nd.t; n.shake = 0.1;
            if (n.prog >= 1) {
              n.prog = 0; n.left = 0; n.regrow = nd.back;
              for (let k = 0; k < nd.drop; k++) { const a = (k / nd.drop) * P * 2; this.pickups.push({ kind: nd.gives, x: n.x + Math.cos(a) * (nd.r + 22), y: n.y + Math.sin(a) * (nd.r + 22), t: now }); }
              A.noiseHit(A.ctx.currentTime, 0.5, { vol: 0.3, type: 'lowpass', freq: 400, bus: 'sfx' });
            }
          }
          n.pushers = 0;
        }
      }
      this.pickups = this.pickups.filter(it => !it.gone && now - it.t < 25);
      this.flying = this.flying.filter(f => now - f.t < 0.4);
      this.stepAnimals(dt, now);
      this.stepBuild(dt, now);
      // out of days, or both frozen stiff
      if (this.day() > lv.maxDays || this.players.every(pl => pl.frozen)) { this.failT = now; A.tone(A.ctx.currentTime, 300, 0.8, { type: 'sine', vol: 0.2, glide: 120, bus: 'sfx' }); }
      this.followCam(dt);
    },

    // Both at the site pushing on it: one piece from the piles goes in at a time.
    stepBuild(dt, now) {
      const pj = this.project();
      if (!pj) return;
      const [sx, sy] = pj.at;
      this.building = this.players.every(pl => {
        const d = Math.hypot(sx - pl.x, sy - pl.y);
        return pl.pushing && !pl.frozen && d < 84 && (pl.pushing[0] * (sx - pl.x) + pl.pushing[1] * (sy - pl.y)) / d > 0.3;
      });
      if (!this.building) { this.deliverT = 0; return; }
      this.deliverT -= dt;
      if (this.deliverT > 0) return;
      const owed = this.owed(), k = ORDER.find(q => owed[q] > 0 && this.stash[q] > 0);
      if (!k) return;
      this.stash[k]--;
      this.got[k] = (this.got[k] || 0) + 1;
      this.deliverT = 0.3;
      this.flying.push({ kind: k, x0: this.lv.camp[0], y0: this.lv.camp[1] + 40, x1: sx, y1: sy, t: now });
      A.noiseHit(A.ctx.currentTime, 0.06, { vol: 0.14, type: 'bandpass', freq: 1200, bus: 'sfx' });
      if (Object.values(this.owed()).every(v => v <= 0)) {
        this.built.push(pj);
        this.pi++;
        this.got = {};
        [72, 76, 79, 84].forEach((m, i) => A.pluck(A.ctx.currentTime + i * 0.08, m, 0.3, 0.12, 'triangle', 'sfx'));
        if (this.pi >= this.lv.projects.length) this.clearLevel();
      }
    },

    followCam(dt) {
      const lv = this.lv, [a, b] = this.players;
      const zFit = Math.min(BM.W / lv.w, BM.H / lv.h);
      const z = BM.clamp(Math.min(BM.W / (Math.abs(a.x - b.x) + 380), BM.H / (Math.abs(a.y - b.y) + 260)), zFit, ZMAX);
      const vw = BM.W / z, vh = BM.H / z, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const tx = lv.w <= vw ? (lv.w - vw) / 2 : BM.clamp(mx - vw / 2, 0, lv.w - vw), ty = lv.h <= vh ? (lv.h - vh) / 2 : BM.clamp(my - vh / 2, 0, lv.h - vh);
      const k = 1 - Math.pow(0.02, dt);
      this.cam.z = BM.lerp(this.cam.z, z, k);
      this.cam.x = BM.lerp(this.cam.x, tx, k);
      this.cam.y = BM.lerp(this.cam.y, ty, k);
    },

    finish() {
      const d = this.day(), score = BM.clamp(1 - 0.25 * Math.max(0, d - this.lv.par) - 0.03 * this.caught, 0.3, 1);
      this.toResults(score, [{ icon: 'flag', text: 'Day ' + d }, { icon: 'time', text: BM.fmtTime(this.time) }]);
    },
    fail() {
      this.toResults(0.15, [{ icon: 'flag', text: 'Day ' + Math.min(this.day(), this.lv.maxDays) }, { icon: 'time', text: BM.fmtTime(this.time) }], true);
    },

    // ---- drawing ----
    drawWorld(c, now) {
      const lv = this.lv, th = lv.theme;
      c.fillStyle = th.ground; c.fillRect(0, 0, lv.w, lv.h);
      c.fillStyle = th.dots;
      for (let x = 20; x < lv.w; x += 60) for (let y = (x % 120 ? 25 : 55); y < lv.h; y += 60) c.fillRect(x, y, 4, 4);
      // water: the sea round an island, rivers, ponds, and what the tide covers
      c.fillStyle = th.water;
      if (lv.sea) {
        c.beginPath(); c.rect(-10, -10, lv.w + 20, lv.h + 20);
        c.ellipse(lv.sea[1], lv.sea[2], lv.sea[3], lv.sea[4], 0, 0, P * 2, true); c.fill('evenodd');
        c.strokeStyle = th.grass; c.lineWidth = 0;
      }
      for (const s of lv.water || []) this.fillShape(c, s);
      for (const rv of lv.rivers || []) {
        c.strokeStyle = th.water; c.lineWidth = rv.w; c.lineCap = 'round'; c.lineJoin = 'round';
        c.beginPath(); rv.pts.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
        c.strokeStyle = 'rgba(255,255,255,0.3)'; c.lineWidth = 2;
        for (let k = 0; k < 3; k++) { c.setLineDash([18, 40]); c.lineDashOffset = -now * 30 + k * 19; c.beginPath(); rv.pts.forEach(([x, y], i) => (i ? c.lineTo(x + (k - 1) * 22, y) : c.moveTo(x + (k - 1) * 22, y))); c.stroke(); }
        c.setLineDash([]);
      }
      if (lv.tide) for (const s of lv.tide.bars) {
        c.fillStyle = '#E6CF8E'; this.fillShape(c, s);
        if (!this.low) { c.fillStyle = 'rgba(63,167,214,0.55)'; this.fillShape(c, s); }
      }
      for (const s of lv.fords || []) {
        // shallow water with stepping stones
        c.save(); c.beginPath(); c.rect(s[1], s[2], s[3], s[4]); c.clip();
        c.fillStyle = 'rgba(255,255,255,0.28)'; c.fillRect(s[1], s[2], s[3], s[4]);
        c.fillStyle = '#9AA5B1';
        for (let k = 0; k < 9; k++) { c.beginPath(); c.arc(s[1] + 12 + (k * (s[3] - 24)) / 8, s[2] + s[4] / 2 + (k % 2 ? 12 : -12), 8, 0, P * 2); c.fill(); }
        c.restore();
      }
      for (const s of lv.ice || []) {
        c.fillStyle = th.ice; this.fillShape(c, s);
        c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(s[1] - s[3] * 0.5, s[2] - s[3] * 0.2); c.lineTo(s[1] - s[3] * 0.1, s[2] - s[3] * 0.35); c.moveTo(s[1] + s[3] * 0.2, s[2] + s[3] * 0.3); c.lineTo(s[1] + s[3] * 0.55, s[2] + s[3] * 0.15); c.stroke();
      }
      // camp: trodden ground, the piles, the fire
      const [cx, cy] = lv.camp;
      c.fillStyle = 'rgba(160,112,58,0.25)';
      c.beginPath(); c.arc(cx, cy, CAMP_R, 0, P * 2); c.fill();
      for (const pj of lv.projects) {
        const done = this.built.includes(pj), cur = pj === this.project();
        if (!done && cur && pj.kind === 'bridge') {
          const [, dx, dy, w, h] = pj.deck;
          c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 3; c.setLineDash([10, 8]); c.strokeRect(dx, dy, w, h); c.setLineDash([]);
        }
        if (done || cur) drawProject(c, pj, done, now);
      }
      ORDER.forEach((k, i) => {
        const px = cx + (i - 1.5) * 22, py = cy + 40, n = this.stash[k];
        for (let j = 0; j < Math.min(n, 6); j++) drawItem(c, k, px, py - j * 5, 1.1);
      });
      for (const n of this.nodes.slice().sort((a, b) => a.y - b.y)) drawNode(c, n, now, this.low);
      for (const it of this.pickups) if (now - it.t < 20 || Math.sin(now * 20) > 0) drawItem(c, it.kind, it.x, it.y, 1.3);
      // the fire
      const f = this.fuel, flick = Math.sin(now * 17) * 0.1 + Math.sin(now * 7) * 0.08;
      c.fillStyle = '#6B4226';
      c.save(); c.translate(cx, cy);
      for (const a of [0.5, -0.5, P / 2]) { c.save(); c.rotate(a); BM.rr(c, -16, -4, 32, 8, 4); c.fill(); c.restore(); }
      if (f > 0) {
        const s = 0.5 + f * 0.8;
        c.fillStyle = '#FF8C42'; c.beginPath(); c.moveTo(-10 * s, 0); c.quadraticCurveTo(0, -38 * s * (1 + flick), 10 * s, 0); c.closePath(); c.fill();
        c.fillStyle = '#FFD23F'; c.beginPath(); c.moveTo(-5 * s, 0); c.quadraticCurveTo(0, -22 * s * (1 - flick), 5 * s, 0); c.closePath(); c.fill();
      } else { c.fillStyle = '#9AA5B1'; c.beginPath(); c.arc(0, -4, 5, 0, P * 2); c.fill(); }
      c.restore();
      // the build site: what it still needs (and a ring while you're both on it)
      const pj = this.project();
      if (pj) {
        const owed = this.owed(), ks = ORDER.filter(k => pj.need[k]);
        const [sx, sy] = pj.at, by = sy + 46, zs = Math.max(1, 0.8 / this.cam.z);
        c.save(); c.translate(sx, by); c.scale(zs, zs); c.translate(-sx, -by);
        ks.forEach((k, i) => {
          const x = sx + (i - (ks.length - 1) / 2) * 44, short = owed[k] > 0 && this.stash[k] <= 0;
          c.fillStyle = owed[k] <= 0 ? 'rgba(255,210,63,0.9)' : 'rgba(27,27,47,0.7)';
          BM.rr(c, x - 20, by - 10, 40, 20, 10); c.fill();
          drawItem(c, k, x - 9, by, 1);
          BM.text(c, String(Math.max(0, owed[k])), x + 9, by + 1, { size: 12, color: owed[k] <= 0 ? BM.C.ink : short ? '#FF8C8C' : '#FFFFFF' });
        });
        c.restore();
        if (this.building) { c.strokeStyle = BM.C.gold; c.lineWidth = 4; c.beginPath(); c.arc(sx, sy, 40 + Math.sin(now * 10) * 3, 0, P * 2); c.stroke(); }
      }
      for (const fl of this.flying) {
        const k = BM.clamp((now - fl.t) / 0.4, 0, 1);
        drawItem(c, fl.kind, BM.lerp(fl.x0, fl.x1, k), BM.lerp(fl.y0, fl.y1, k) - Math.sin(k * P) * 30, 1.2);
      }
      for (const m of this.animals) drawCreature(c, m, now);
      for (const pl of this.players) this.drawPlayer(c, pl, now);
    },
    fillShape(c, s) {
      c.beginPath();
      if (s[0] === 'c') c.arc(s[1], s[2], s[3], 0, P * 2);
      else if (s[0] === 'r') c.rect(s[1], s[2], s[3], s[4]);
      else c.ellipse(s[1], s[2], s[3], s[4], 0, 0, P * 2);
      c.fill();
    },
    drawPlayer(c, pl, now) {
      const bob = pl.pushing ? Math.abs(Math.sin(pl.walk)) * 2 : 0, sh = pl.stun > 0 ? Math.sin(now * 40) * 2 : 0;
      if (pl.frozen) { c.fillStyle = 'rgba(191,227,242,0.9)'; BM.rr(c, pl.x - R - 5, pl.y - R - 6, R * 2 + 10, R * 2 + 10, 6); c.fill(); }
      BM.drawHalfMark(c, pl.p, pl.x + sh + (pl.p ? -3 : 3), pl.y - bob, R + 4);
      if (pl.frozen && pl.thaw > 0) { c.strokeStyle = BM.C.gold; c.lineWidth = 3; c.beginPath(); c.arc(pl.x, pl.y, R + 10, -P / 2, -P / 2 + (pl.thaw / 1.2) * P * 2); c.stroke(); }
      // what you're carrying, stacked over your head
      pl.carry.forEach((k, i) => drawItem(c, k, pl.x, pl.y - R - 12 - i * 8, 1));
      // hunger (and warmth, in the cold) as small bars underneath
      const bars = [[pl.energy, pl.energy < 0.2 ? '#FF6B6B' : '#9BE564']].concat(this.lv.cold ? [[pl.warm, '#7FD1F2']] : []);
      bars.forEach(([v, col], i) => {
        const y = pl.y + R + 8 + i * 6;
        c.fillStyle = 'rgba(27,27,47,0.45)'; c.fillRect(pl.x - 14, y, 28, 4);
        c.fillStyle = col; c.fillRect(pl.x - 14, y, 28 * v, 4);
      });
    },
    draw(c) {
      const now = BM.perf(), lv = this.lv, z = this.cam.z;
      c.fillStyle = lv.sea || lv.water ? lv.theme.water : lv.theme.ground;
      c.fillRect(0, 0, BM.W, BM.H);
      c.save();
      c.scale(z, z);
      c.translate(-this.cam.x, -this.cam.y);
      this.drawWorld(c, now);
      c.restore();
      // night: dark everywhere but round the fire and right around each of you
      const dk = this.darkness();
      if (dk > 0) {
        const fg = this.fog || (this.fog = (() => { const cv = document.createElement('canvas'); cv.width = BM.W; cv.height = BM.H; return cv; })());
        const f = fg.getContext('2d');
        f.globalCompositeOperation = 'source-over';
        f.clearRect(0, 0, BM.W, BM.H);
        f.fillStyle = `rgba(14,18,40,${dk.toFixed(3)})`;
        f.fillRect(0, 0, BM.W, BM.H);
        f.globalCompositeOperation = 'destination-out';
        const hole = (x, y, r) => {
          const X = (x - this.cam.x) * z, Y = (y - this.cam.y) * z, rr = r * z;
          const gr = f.createRadialGradient(X, Y, rr * 0.55, X, Y, rr);
          gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
          f.fillStyle = gr; f.beginPath(); f.arc(X, Y, rr, 0, P * 2); f.fill();
        };
        if (this.light() > 0) hole(lv.camp[0], lv.camp[1], this.light());
        for (const pl of this.players) hole(pl.x, pl.y, 70);
        c.drawImage(fg, 0, 0);
        // eyes in the dark
        for (const m of this.animals) {
          const X = (m.x - this.cam.x) * z, Y = (m.y - this.cam.y) * z;
          c.fillStyle = '#FFF3A8';
          c.beginPath(); c.arc(X - 3, Y - 2, 2, 0, P * 2); c.arc(X + 3, Y - 2, 2, 0, P * 2); c.fill();
        }
      }

      // top bar: level and clock, then the day, then the piles at camp
      BM.drawLevelHud(c, { level: this.level, time: this.time });
      const px = 388;
      c.fillStyle = 'rgba(27,27,47,0.78)';
      BM.rr(c, px, 6, 244, 26, 13); c.fill();
      // a dial: the sun or moon going over
      const ph = this.phase(), night = ph > DAY, k = night ? (ph - DAY) / NIGHT : ph / DAY;
      c.save(); c.beginPath(); c.rect(px + 6, 6, 30, 26); c.clip();
      c.fillStyle = night ? '#C9D3DD' : BM.C.gold;
      c.beginPath(); c.arc(px + 21 + Math.cos(P + k * P) * 11, 27 + Math.sin(P + k * P) * 13, 5, 0, P * 2); c.fill();
      c.restore();
      BM.text(c, String(this.day()) + '/' + lv.maxDays, px + 54, 20, { size: 15, color: this.day() >= lv.maxDays ? '#FF8C8C' : '#FFFFFF' });
      ORDER.forEach((q, i) => {
        const x = px + 92 + i * 38;
        drawItem(c, q, x, 19, 1.1);
        BM.text(c, String(this.stash[q]), x + 17, 20, { size: 14, color: '#FFFFFF' });
      });
      // the fire's fuel, as a little bar under the piles
      c.fillStyle = 'rgba(255,255,255,0.2)'; c.fillRect(px + 80, 34, 152, 4);
      c.fillStyle = this.fuel < 0.25 ? '#FF6B6B' : '#FF8C42'; c.fillRect(px + 80, 34, 152 * this.fuel, 4);
      this.drawFlow(c);
      if (this.failT > 0) {
        c.fillStyle = `rgba(27,27,47,${BM.clamp((now - this.failT) / 1.2, 0, 0.8)})`;
        c.fillRect(0, 0, BM.W, BM.H);
      }
      if (this.paused) this.drawPause(c, now);
    }
  }, BM.Pausable, BM.LevelGame);

  BM.campData = { LEVELS, NODE, OWNER, CAP, CAMP_R, R, DAY, NIGHT, CYCLE };
})();
