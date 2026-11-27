// Up & Over: a side-on co-op platformer. Left and right walk, up jumps, down ducks. You can stand
// on each other's heads, plates work things while someone (or a crate) stands on them, heavy
// crates move only when both of you push, lifts carry whoever rides them, springs throw you high
// (duck to stand on one), and a key opens the door. Levels scroll and come in parts split by flags:
// a fall puts you back at the last flag, and R winds the level back to how it was there.
// A level is done when both halves reach the door.
(() => {
  const A = BM.audio, T = BM.TILE;
  const COL = {
    sky: '#8FD8FF', cloud: '#D9F3FF', block: '#FFB627', blockLo: '#E89A00', lip: '#FFD98A',
    plank: '#B86B2E', crate: '#C07A3C', crate2: '#8E5424', spike: '#FFFFFF', door: '#1B1B2F', key: '#FFD23F'
  };
  // Each plate letter has its own color; the gates, bridges and lifts it works share it.
  const LINK_COL = { a: '#F25F5C', b: '#3A86FF', c: '#2BB673', d: '#9B5DE5', e: '#FF8C42', f: '#00B4D8' };
  // A half drawn at SCALE is 140 * SCALE tall (legs plus the full height of the half circle).
  const GRAV = 1500, JUMP = 465, SPRING = 760, SPEED = 130, PUSH = 52, SCALE = 0.26, W = 16, H = 36, HC = 18, LIFT = 70, MAXSEP = 1100, ZMIN = 0.5;
  const FAN_ACC = 2600, FAN_MAX = 300, SAW_D = 20;

  // Maps are any size; the camera follows the pair, who can't be more than a screen apart.
  // # block, - one-way plank, ^ spikes, j spring, 1 2 spawns, E door (bottom-left), F flag,
  // k key, C crate (top-left of 2 x 2), a-d plates, A B D gates (open while their plates are held),
  // x y bridges (solid while plate a / b is held).
  // links: what opens each gate: 'ab' means either plate, '&cd' means both at once; hold keeps it
  // open for that many seconds after. lifts: [col, row (top), width, rise in rows, plate letters].
  const LEVELS = [
    { name: 'Stack up', par: 40, links: {x: 'b'},
      map: [
        '############################################',
        '#..........................................#',
        '#..........................................#',
        '#..........................................#',
        '#..........................................#',
        '#..........................................#',
        '#..........................................#',
        '#..........................................#',
        '#..........................................#',
        '#..........a...............................#',
        '#.........###..............................#',
        '#.........###..............................#',
        '#..........A...............................#',
        '#..........A...............................#',
        '#.1.2......A.....F..b.........b.......E....#',
        '######################xxxxxx################',
        '######################......################',
        '######################^^^^^^################'
      ] },
    { name: 'Playground', par: 60, links: {B: 'c'}, lifts: [[57, 15, 2, 10, 'd']], seesaws: [[8, 14, 8, -1], [42, 14, 8, 1]],
      map: [
        '######################################################################',
        '#........................................#...........................#',
        '#........................................#...........................#',
        '#..................k.....................#...........................#',
        '#................######..................#...........d............E..#',
        '#........................................#........#######..###########',
        '#........................................#..C........................#',
        '#........................................#...........................#',
        '#........................................###BB.......................#',
        '#....................................................................#',
        '#..####..............................................................#',
        '#....................................................................#',
        '#....................................................................#',
        '#....................................................................#',
        '#c..................1.2.......F......................................#',
        '######################################################################',
        '######################################################################',
        '######################################################################'
      ] },
    { name: 'Heavy lifting', par: 75, links: {B: 'c'}, lifts: [[32, 15, 3, 6, 'b']],
      map: [
        '########################################################################',
        '#....................#..........................................#......#',
        '#....................#..........................................#......#',
        '#....................#..........................................#......#',
        '#....................#..........................................#......#',
        '#....................#..........................................#......#',
        '#....................#..........................................#......#',
        '#....................#..............................C...........#......#',
        '#....................#......................b..F................#......#',
        '#....................#.............-----##################......B......#',
        '#....................#..................##################......B......#',
        '#....................A..................##################......B......#',
        '#....................A..................##################......B......#',
        '#.......C............A.......C..........##################......B......#',
        '#.1.2............a...A...F..............##################c.....B..E...#',
        '########################################################################',
        '########################################################################',
        '########################################################################'
      ] },
    { name: 'Building site', par: 70, links: {}, lifts: [[42, 27, 3, 18, 'b']], movers: [[10, 9, 3, 33, 9, 70, 'a'], [45, 9, 3, 68, 9, 70, 'c']],
      map: [
        '################################################################################',
        '#..............................................................................#',
        '#..............................................................................#',
        '#..............................................................................#',
        '#..............................................................................#',
        '#..............................................................................#',
        '#..............................................................................#',
        '#..............................................................................#',
        '#...................................c.F.b...............................c...E..#',
        '#...######..........................######.............................#########',
        '#...######..........................######.............................#########',
        '#...######..........................######.............................#########',
        '#---######..........................######.............................#########',
        '#...######..........................######.............................#########',
        '#...######..........................######.............................#########',
        '#---######..........................######.............................#########',
        '#...######..........................######.............................#########',
        '#...######..........................######.............................#########',
        '#---######..........................######.............................#########',
        '#...######..........................######.............................#########',
        '#...######..........................######.............................#########',
        '#---######..........................######.............................#########',
        '#...######..........................######.............................#########',
        '#...######..........................######.............................#########',
        '#---...................................................................#########',
        '#......................................................................#########',
        '#..1..2...............a......................^^^^^^^^^^^^^^^^^^^^^^^^^^#########',
        '################################################################################',
        '################################################################################',
        '################################################################################'
      ] },
    { name: 'Museum heist', par: 70, links: {B: 'e'}, lasers: [[8, 1, 'd', 'ab'], [15, 1, 'd', 'bc'], [22, 1, 'd', 'cd'], [40, 10, 'r']], sensors: [[57, 10, 'e']],
      map: [
        '####################################################################################',
        '#.......................................#................#......#..................#',
        '#.......................................#................#......#..................#',
        '#.......................................#................#......#..................#',
        '#.......................................#................#......#..................#',
        '#.......................................#................#......#..................#',
        '#.......................................#................#......#..................#',
        '#.......................................#................#......#..................#',
        '#.......................................#................#......#..................#',
        '#.......................................#................#......#..................#',
        '#.......................................#...C............#......#..................#',
        '#........................................................B......#..................#',
        '#................................####################..##B......#..................#',
        '#........................................................B......#..................#',
        '#2.1a......b......c......d....F..........................B...k..................E..#',
        '#####################################################..#############################',
        '#####################################################..#############################',
        '####################################################################################'
      ] },
    { name: 'Science fair', par: 50, links: {D: 'c'}, portals: [[10, 18, 0, 'a'], [24, 10, 0, 'a'], [42, 20, 1], [55, 4, 1]],
      map: [
        '################################################################',
        '#...............#..............................................#',
        '#...............#..............................................#',
        '#...............#..............................................#',
        '#...............#..............................................#',
        '#...............#..............................................#',
        '#...............#......................................c.......#',
        '#...............#.................................##############',
        '#...............#.........................................#....#',
        '#...............#.........................................#....#',
        '#...............#.....a....F..............................#....#',
        '#...............#...##########............................#....#',
        '#...............#.........................................#....#',
        '#...............#.........................................#....#',
        '#...............#.........................................#....#',
        '#...............#.........................................D....#',
        '#...............#.........................................D....#',
        '#...............#...................C.....................D....#',
        '#.2.a.1.........#.........................................D.E..#',
        '##########################################..####################',
        '##########################################..####################',
        '################################################################'
      ] },
    { name: 'Kite hill', par: 60, links: {}, fans: [[14, 22, 2, 15, 'a'], [30, 7, 2, 30, 'b'], [23, 7, 2, 15, 'c']],
      map: [
        '############################################',
        '#..........................................#',
        '#..........................................#',
        '#..........................................#',
        '#..........................................#',
        '#...................................c...E..#',
        '#........................#####..############',
        '#..........................................#',
        '#..........................................#',
        '#..........................................#',
        '#..........................................#',
        '#..........................................#',
        '#............................^..^..........#',
        '#............................^..^..........#',
        '#............................^..^..........#',
        '#............................^..^..........#',
        '#............................^..^..........#',
        '#............................^..^..........#',
        '#............................^..^..........#',
        '#............................^..^..........#',
        '#............................^..^..........#',
        '#.................F.b........^..^..........#',
        '#............^..^#########...^..^..........#',
        '#............^..^............^..^..........#',
        '#............^..^............^..^..........#',
        '#............^..^............^..^..........#',
        '#............^..^............^..^..........#',
        '#............^..^............^..^..........#',
        '#............^..^............^..^..........#',
        '#............^..^............^..^..........#',
        '#............^..^............^..^..........#',
        '#............^..^............^..^..........#',
        '#............^..^............^..^..........#',
        '#............^..^............^..^..........#',
        '#..........................................#',
        '#..........................................#',
        '#.2.a.1....................................#',
        '############################################',
        '############################################',
        '############################################'
      ] },
    { name: 'Going up', par: 100, links: {A: 'c', B: {need: '&cd', hold: 3}}, lifts: [[27, 39, 3, 6, 'a'], [28, 27, 3, 6, 'b']],
      map: [
        '################################',
        '#..............................#',
        '#..............................#',
        '#..............................#',
        '#..............................#',
        '#..............................#',
        '#..............................#',
        '#..............................#',
        '#...E..........................#',
        '###############................#',
        '#..............---..........k..#',
        '#..........................---.#',
        '#..................---.........#',
        '#..............................#',
        '#.........F....................#',
        '###BBB##########################',
        '#..............................#',
        '#..............................#',
        '#..............................#',
        '#..............................#',
        '#...j...F...c..b..d............#',
        '####################--------...#',
        '#..............................#',
        '#..............................#',
        '#..............................#',
        '#........C.....................#',
        '#.................F......c.....#',
        '##############AAA###############',
        '#..............................#',
        '#..............................#',
        '#..............................#',
        '#..............................#',
        '#..............j..F...a.c......#',
        '#######.....###############....#',
        '#..............................#',
        '#.......---....................#',
        '#..............................#',
        '#..............................#',
        '#.1.2..........................#',
        '################################',
        '################################',
        '################################'
      ] },
    { name: 'Theme park', par: 90, links: {B: 'b'}, portals: [[69, 6, 0], [74, 21, 0, null, true]], lasers: [[41, 1, 'd', null, 4]], fans: [[62, 6, 2, 16, 'e']], movers: [[30, 22, 3, 50, 22, 90, 'c']], seesaws: [[12, 26, 8, -1]],
      map: [
        '################################################################################',
        '#..........................#...................................................#',
        '#..........................#...................................................#',
        '#..........................#...................................................#',
        '#..........................#...................................................#',
        '#..........................#...................................................#',
        '#..........................#.......................................k...........#',
        '#..........................#....................................#######........#',
        '#..........................#...................................................#',
        '#..........................#...................................................#',
        '#..........................#...................................................#',
        '#..........................#...................................................#',
        '#..........................#...................................................#',
        '#..........................#...................................................#',
        '#..........................#...................................................#',
        '#..........................#...................................................#',
        '#..........................#...................................................#',
        '#............b.............#...................................................#',
        '#...........----...........#...................................................#',
        '#..........................#...................................................#',
        '#..........................#...................................................#',
        '#..........................#...........................cF.e..................E.#',
        '#..........................#.........................###########################',
        '#..........................B.........................###########################',
        '#....................---...B.--......................###########################',
        '#.......C..................B.........................###########################',
        '#..1.2.....................B.F..c.^^^^^^^^^^^^^^^^^^.###########################',
        '################################################################################',
        '################################################################################',
        '################################################################################'
      ] }
  ];

  const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const GATES = 'ABCD', PLATES = 'abcdef';

  // ---------- drawing ----------
  // Each place has its own colours: sky, cloud, block, block shadow, block lip.
  const THEMES = {
    'Playground': ['#9BE1FF', '#E3F7FF', '#FF9F43', '#E8862A', '#FFC48A'],
    'Building site': ['#FFD8A8', '#FFF0DB', '#8D99AE', '#6E7A90', '#B8C2D6'],
    'Museum heist': ['#2B2D42', '#3D405B', '#8D6E63', '#6D4C41', '#BCAAA4'],
    'Science fair': ['#E0E7FF', '#F5F7FF', '#7C83FD', '#5A61D6', '#B4B8FF'],
    'Kite hill': ['#BDE0FE', '#EAF5FF', '#6BBF59', '#4F9A41', '#A7E08F'],
    'Theme park': ['#FFD6E8', '#FFF0F6', '#E05297', '#B83A78', '#FF9CC8']
  };
  function drawSky(c, now, col = COL) {
    c.fillStyle = col.sky;
    c.fillRect(0, 0, BM.W, BM.H);
    c.fillStyle = col.cloud;
    for (let i = 0; i < 4; i++) {
      const x = ((i * 190 + now * 8) % 760) - 60, y = 50 + (i % 2) * 40;
      c.beginPath();
      c.ellipse(x, y, 40, 14, 0, 0, Math.PI * 2);
      c.ellipse(x + 24, y - 8, 26, 14, 0, 0, Math.PI * 2);
      c.fill();
    }
  }

  // A half seen from the side, scaled down; crouching squashes it.
  function drawPlayer(c, p, pl, now, alpha = 1) {
    const flat = p === 0 ? pl.x + W / 2 : pl.x - W / 2;
    const air = !pl.grounded;
    c.save();
    c.globalAlpha *= alpha;
    if (pl.crouch) { c.translate(flat, pl.y); c.scale(1.15, 0.5); c.translate(-flat, -pl.y); }
    const landK = BM.clamp(1 - (now - pl.landT) / 0.15, 0, 1);
    BM.drawHalf(c, {
      side: p, x: flat, ground: pl.y, scale: SCALE,
      tuck: air ? 0.5 : 0, squash: landK * 0.15,
      eyes: now - pl.hurtT < 0.6 ? 'dizzy' : pl.happy ? 'happy' : ((now + p * 1.7) % 3.6 < 0.12 ? 'blink' : 'open'),
      look: Math.abs(pl.vx) > 10 ? Math.sign(pl.vx) : 0,
      step: !air && Math.abs(pl.vx) > 10 ? Math.floor(pl.dist / 9) % 2 : -1
    });
    c.restore();
  }

  function drawCrate(c, cr, now) {
    const wig = now - cr.strainT < 0.2 ? Math.sin(now * 70) * 1.5 : 0;
    c.save();
    c.translate(cr.x + wig, cr.y);
    c.fillStyle = COL.crate2;
    BM.rr(c, 0, 0, cr.w, cr.h, 4);
    c.fill();
    c.fillStyle = COL.crate;
    BM.rr(c, 4, 4, cr.w - 8, cr.h - 8, 2);
    c.fill();
    c.strokeStyle = COL.crate2;
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(6, 6); c.lineTo(cr.w - 6, cr.h - 6);
    c.moveTo(cr.w - 6, 6); c.lineTo(6, cr.h - 6);
    c.stroke();
    c.restore();
    // one pusher alone: show that it takes both halves
    if (now - cr.strainT < 0.5) {
      const bx = cr.x + cr.w / 2, by = cr.y - 16;
      c.fillStyle = '#FFFFFF';
      c.beginPath();
      c.arc(bx, by, 13, 0, Math.PI * 2);
      c.fill();
      BM.drawHalfMark(c, 0, bx, by + 1, 9);
      BM.drawHalfMark(c, 1, bx, by + 1, 9);
    }
  }

  function drawKeyShape(c, x, y, s = 1) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    c.fillStyle = COL.key;
    c.beginPath();
    c.arc(-5, 0, 6, 0, Math.PI * 2);
    c.fill();
    c.fillRect(-1, -2, 12, 4);
    c.fillRect(7, 2, 3, 4);
    c.fillStyle = COL.sky;
    c.beginPath();
    c.arc(-5, 0, 2.5, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  function drawDoor(c, d, locked, now) {
    c.fillStyle = COL.door;
    BM.rr(c, d.x, d.y, d.w, d.h, 18);
    c.fill();
    c.fillRect(d.x, d.y + 20, d.w, d.h - 20);
    if (locked) {
      c.fillStyle = COL.key;
      BM.rr(c, d.x + 12, d.y + 30, 16, 13, 3);
      c.fill();
      c.strokeStyle = COL.key;
      c.lineWidth = 3;
      c.beginPath();
      c.arc(d.x + 20, d.y + 30, 5, Math.PI, 0);
      c.stroke();
    } else {
      c.fillStyle = `rgba(255,210,63,${0.35 + 0.2 * Math.sin(now * 5)})`;
      BM.rr(c, d.x + 5, d.y + 5, d.w - 10, d.h - 5, 14);
      c.fill();
    }
  }

  function drawSpring(c, x, y, squash) {
    c.strokeStyle = '#1B1B2F';
    c.lineWidth = 2.5;
    c.beginPath();
    const top = y + T - 14 + squash * 6;
    for (let i = 0; i <= 4; i++) c.lineTo(x + (i % 2 ? 15 : 5), top + 4 + ((y + T - top - 4) * i) / 4);
    c.stroke();
    c.fillStyle = '#F25F5C';
    BM.rr(c, x + 1, top, T - 2, 5, 2);
    c.fill();
  }

  // What works a thing: one dot per plate colour. '&' (all of them at once) joins the dots with
  // a bar; otherwise any one of them will do.
  function drawLinkPips(c, need, x, y) {
    if (!need) return;
    const all = need[0] === '&', ids = need.replace('&', '').split('');
    if (ids.length < 2) return;
    const w = (ids.length - 1) * 12;
    c.fillStyle = 'rgba(27,27,47,0.55)';
    BM.rr(c, x - w / 2 - 9, y - 7, w + 18, 14, 7);
    c.fill();
    if (all) { c.fillStyle = '#FFFFFF'; c.fillRect(x - w / 2, y - 1.5, w, 3); }
    ids.forEach((id, i) => {
      c.fillStyle = LINK_COL[id] || '#FFFFFF';
      c.beginPath();
      c.arc(x - w / 2 + i * 12, y, 4.5, 0, Math.PI * 2);
      c.fill();
    });
  }

  function drawFlag(c, f, now) {
    c.strokeStyle = '#1B1B2F';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(f.x, f.y);
    c.lineTo(f.x, f.y - 44);
    c.stroke();
    const wave = Math.sin(now * 6) * 2, up = f.on ? BM.easeOutBack(BM.clamp((now - f.t) / 0.4, 0, 1)) : 0;
    const top = f.y - 26 - up * 16;
    c.fillStyle = f.on ? BM.C.gold : '#FFFFFF';
    c.beginPath();
    c.moveTo(f.x, top);
    c.lineTo(f.x + 22, top + 6 + wave);
    c.lineTo(f.x, top + 13);
    c.closePath();
    c.fill();
    if (f.on) {
      BM.drawHalfMark(c, 0, f.x + 8, top + 7, 4);
      BM.drawHalfMark(c, 1, f.x + 8, top + 7, 4);
    }
  }

  // ---------- title card with levels ----------
  BM.scenes.upAndOverCard = BM.makeLevelCard({
    id: 'upAndOver', title: 'Up & Over', names: LEVELS.map(l => l.name),
    game: () => BM.scenes.upAndOver,
    drawBg(c, now) {
      drawSky(c, now);
      c.fillStyle = COL.block;
      c.fillRect(0, 300, BM.W, 60);
      c.fillStyle = COL.lip;
      c.fillRect(0, 300, BM.W, 5);
    },
    drawTeach(c, now) {
      const y = 60, cx = [150, 320, 490];
      cx.forEach(x => BM.cardPanel(c, x, y, 150, 140));
      const fake = (x, gy, o = {}) => Object.assign({ x, y: gy, vx: 0, grounded: true, crouch: false, landT: -9, hurtT: -9, dist: 0, happy: false }, o);
      // 1: walk, jump, duck
      const j = Math.max(0, Math.sin(now * 3)) * 26;
      drawPlayer(c, 0, fake(150, y + 80 - j, { grounded: j < 1 }), now);
      BM.drawCluster(c, 0, 150, y + 100, 11, { hi: 'all' });
      BM.caption(c, 'Walk, jump, duck', 150, y + 130, { size: 14 });
      // 2: stand on each other
      const lift = 0.5 + 0.5 * Math.sin(now * 2);
      drawPlayer(c, 1, fake(320, y + 108), now);
      drawPlayer(c, 0, fake(320, y + 72 - lift * 6, { grounded: lift < 0.2 }), now);
      BM.caption(c, 'Stand on each other', 320, y + 130, { size: 14 });
      // 3: plates work gates of their color
      const down = Math.sin(now * 1.5) > 0;
      c.fillStyle = LINK_COL.a;
      BM.rr(c, 432, y + 106 - (down ? 3 : 6), 24, down ? 3 : 6, 2);
      c.fill();
      if (down) drawPlayer(c, 0, fake(444, y + 106), now);
      for (let i = 0; i < 3; i++) {
        c.fillStyle = LINK_COL.a;
        if (!down) c.fillRect(520 + i * 7, y + 50, 4, 56);
        else c.fillRect(520 + i * 7, y + 50, 4, 6);
      }
      BM.caption(c, 'Plates open gates', 490, y + 130, { size: 14 });
      drawKeyShape(c, 196, 212, 1.1);
      BM.caption(c, 'Crates need both. Flags save your place.', 340, 214, { size: 13 });
    }
  });

  // ---------- the game ----------
  BM.scenes.upAndOver = Object.assign({
    id: 'upAndOver', levelCount: LEVELS.length,
    get card() { return BM.scenes.upAndOverCard; },
    enter(arg) {
      this.handle = A.play(BM.songs.climb);
      this.initPause();
      this.startLevel(arg && arg.level != null ? arg.level : 0);
    },
    exit() {
      this.endPause();
      A.stop();
    },
    onAudio() { if (!this.handle) this.handle = A.play(BM.songs.climb); },

    loadLevel(i) {
      const lv = LEVELS[i];
      this.lv = lv;
      this.tiles = lv.map.map(row => row.split(''));
      const th = THEMES[lv.name];
      this.pal = th ? Object.assign({}, COL, { sky: th[0], cloud: th[1], block: th[2], blockLo: th[3], lip: th[4] }) : COL;
      this.rows = this.tiles.length;
      this.cols = this.tiles[0].length;
      this.flags = [];
      this.snap = null;
      this.crates = [];
      this.spawns = [];
      this.key = null;
      this.plates = [];
      this.springs = [];
      this.door = null;
      this.tiles.forEach((row, ry) => row.forEach((ch, q) => {
        const x = q * T, y = ry * T;
        if (ch === '1' || ch === '2') { this.spawns[+ch - 1] = { x: x + T / 2, y: y + T }; row[q] = '.'; }
        else if (ch === 'C') { this.crates.push({ x, y, w: 40, h: 40, vy: 0, dx: 0, dy: 0, on: null, strainT: -9 }); row[q] = '.'; }
        else if (ch === 'k') { this.key = { x: x + T / 2, y: y + T / 2, holder: -1 }; row[q] = '.'; }
        else if (ch === 'E') { this.door = { x, y: y + T - 60, w: 40, h: 60 }; row[q] = '.'; }
        else if (PLATES.includes(ch)) { this.plates.push({ id: ch, q, r: ry, down: false }); row[q] = '.'; }
        else if (ch === 'j') { this.springs.push({ x, y: y + T - 8, w: T, h: 8, spring: true, dx: 0, dy: 0, t: -9 }); row[q] = '.'; }
        else if (ch === 'F') { this.flags.push({ x: x + T / 2, y: y + T, on: false, t: -9 }); row[q] = '.'; }
      }));
      this.lifts = (lv.lifts || []).map(([q, r, w, rise, link]) => ({
        x: q * T, y: r * T, y0: r * T, y1: (r - rise) * T, w: w * T, h: 8, link, dx: 0, dy: 0, lift: true
      }));
      // portals [col, row (bottom), pair, link, exit only]: walk (or push a crate) in, come out of its twin
      this.portals = (lv.portals || []).map(([q, r, pair, link, out]) => ({ x: q * T, y: (r + 1) * T - 60, w: 40, h: 60, pair, link, out }));
      // lasers [col, row, dir, link that turns it off]; sensors [col, row, id] light up when a beam hits them
      // lasers [col, row, dir, link that turns it off, blink period in seconds]
      this.lasers = (lv.lasers || []).map(([q, r, dir, off, blink]) => ({ q, r, dir, off, blink, end: null }));
      this.sensors = (lv.sensors || []).map(([q, r, id]) => ({ q, r, id, lit: false }));
      this.sensors.forEach(sn => { this.tiles[sn.r][sn.q] = '#'; });
      this.lasers.forEach(l => { this.tiles[l.r][l.q] = '#'; });
      // fans [col, row, w, h, link]: an updraft you can ride up
      this.fans = (lv.fans || []).map(([q, r, w, h, link]) => ({ x: q * T, y: r * T, w: w * T, h: h * T, link }));
      // movers [col, row, w, to col, to row, speed, link]: platforms that shuttle back and forth
      this.movers = (lv.movers || []).map(([q, r, w, q2, r2, speed, link]) => ({ x: q * T, y: r * T, w: w * T, h: 8, a: { x: q * T, y: r * T }, b: { x: q2 * T, y: r2 * T }, k: 0, dir: 1, speed, link, dx: 0, dy: 0, lift: true, mover: true }));
      // seesaws [col, row of the pivot, w, tilt (-1 left end down)]: land on the high end and whoever's on the low end flies
      this.seesaws = (lv.seesaws || []).map(([q, r, w, tilt]) => {
        const sw = { x: q * T, y: r * T, w: w * T, tilt: tilt || -1, t: -9 };
        sw.pads = [0, 1].map(i => ({ x: sw.x + (i * sw.w) / 2, y: 0, w: sw.w / 2, h: 8, dx: 0, dy: 0, lift: true, saw: sw, side: i }));
        this.setSaw(sw);
        return sw;
      });
      this.locked = !!this.key;
      this.open = {};
      this.holdUntil = {};
      this.respawn = this.spawns.map(s => ({ x: s.x, y: s.y }));
      this.players = [0, 1].map(p => this.newPlayer(p));
      this.oops = 0;
      this.cam = this.camTarget();
    },

    // A seesaw's two halves sit one tile below and one tile above the pivot (tilt -1: left end down).
    setSaw(sw) {
      sw.pads[0].y = sw.y - sw.tilt * SAW_D;
      sw.pads[1].y = sw.y + sw.tilt * SAW_D;
    },
    // Something came down hard on the high end: it drops, and the low end throws its riders up.
    flipSaw(sw, pad, speed, now) {
      if (now - sw.t < 0.25) return;
      const other = sw.pads[1 - pad.side];
      if (pad.y > other.y) return;
      sw.tilt = -sw.tilt;
      sw.t = now;
      this.setSaw(sw);
      const launch = Math.min(980, 360 + speed * 0.8);
      for (const b of this.players.concat(this.crates)) {
        if (b.on === other) { b.vy = -launch; b.on = null; b.grounded = false; b.sprung = true; b.y -= 2 * SAW_D; }
        if (b.on === pad) b.y = pad.y;
      }
      A.tone(A.ctx.currentTime, 220, 0.3, { type: 'triangle', vol: 0.25, glide: 660, glideTime: 0.2, bus: 'sfx' });
      A.kick(A.ctx.currentTime, 0.6);
    },
    toScreen(x, y) { return { x: (x - this.cam.x) * this.cam.z, y: (y - this.cam.y) * this.cam.z }; },

    newPlayer(p) {
      const s = this.respawn[p];
      return { x: s.x, y: s.y, vx: 0, vy: 0, grounded: true, crouch: false, on: null, dx: 0, dy: 0, landT: -9, hurtT: -9, coyote: 0, buffer: 0, dist: 0, happy: false };
    },

    // Is the plate condition for a gate, bridge or lift met right now?
    linkSpec(ch) {
      const l = this.lv.links[ch] || { A: 'a', B: 'b', C: 'c', D: 'd', x: 'a', y: 'b' }[ch];
      return typeof l === 'string' ? { need: l, hold: 0 } : l;
    },
    pressed(need) {
      const all = need[0] === '&', ids = (all ? need.slice(1) : need).split('');
      const down = id => this.plates.some(pl => pl.down && pl.id === id) || this.sensors.some(sn => sn.lit && sn.id === id);
      return all ? ids.every(down) : ids.some(down);
    },
    tileSolid(q, r, forCrate) {
      if (q < 0 || q >= this.cols || r < 0) return true;
      if (r >= this.rows) return false;
      const ch = this.tiles[r][q];
      if (ch === '#') return true;
      if (GATES.includes(ch)) return !this.open[ch];
      if (ch === 'x' || ch === 'y') return !!this.open[ch];
      if (ch === '^') return !!forCrate;
      return false;
    },
    // Solid rectangles that overlap box b (tiles, crates, lifts, springs and the other player), excluding `self`.
    solidsNear(b, self, forCrate) {
      const out = [];
      const q0 = Math.floor(b.x / T), q1 = Math.floor((b.x + b.w - 0.001) / T);
      const r0 = Math.floor(b.y / T), r1 = Math.floor((b.y + b.h - 0.001) / T);
      for (let r = r0; r <= r1; r++) for (let q = q0; q <= q1; q++) {
        if (this.tileSolid(q, r, forCrate)) out.push({ x: q * T, y: r * T, w: T, h: T, obj: null });
        else if (r >= 0 && r < this.rows && q >= 0 && q < this.cols && this.tiles[r][q] === '-') out.push({ x: q * T, y: r * T, w: T, h: 4, obj: null, oneWay: true });
      }
      for (const cr of this.crates) if (cr !== self) out.push({ x: cr.x, y: cr.y, w: cr.w, h: cr.h, obj: cr });
      for (const l of this.lifts) out.push({ x: l.x, y: l.y, w: l.w, h: l.h, obj: l, oneWay: true });
      for (const m of this.movers) out.push({ x: m.x, y: m.y, w: m.w, h: m.h, obj: m, oneWay: true });
      for (const sw of this.seesaws) for (const pd of sw.pads) out.push({ x: pd.x, y: pd.y, w: pd.w, h: pd.h, obj: pd, oneWay: true });
      if (!forCrate) this.players.forEach(pl => { if (pl !== self) out.push(Object.assign(this.box(pl), { obj: pl })); });
      return out.filter(s => overlap(s, b));
    },
    box(pl) { const h = pl.crouch ? HC : H; return { x: pl.x - W / 2, y: pl.y - h, w: W, h }; },

    updateSwitches(now) {
      const bodies = this.players.map(p => this.box(p)).concat(this.crates);
      for (const pl of this.plates) {
        const zone = { x: pl.q * T + 2, y: pl.r * T + T - 3, w: T - 4, h: 4 };
        const was = pl.down;
        pl.down = bodies.some(b => overlap(b, zone));
        if (pl.down !== was) A.wood(A.ctx.currentTime, pl.down ? 900 : 600, 0.25, 'sfx');
      }
      for (const ch of [...GATES, 'x', 'y']) {
        const spec = this.linkSpec(ch);
        let want = this.pressed(spec.need);
        if (want && spec.hold) this.holdUntil[ch] = now + spec.hold;
        if (!want && spec.hold && now < (this.holdUntil[ch] || 0)) want = true;
        if (want === !!this.open[ch]) continue;
        // never close a gate or bring out a bridge on top of someone
        const becomesSolid = GATES.includes(ch) ? !want : want;
        if (becomesSolid) {
          let blocked = false;
          this.tiles.forEach((row, r) => row.forEach((t, q) => {
            if (t === ch && bodies.some(b => overlap(b, { x: q * T, y: r * T, w: T, h: T }))) blocked = true;
          }));
          if (blocked) continue;
        }
        this.open[ch] = want;
      }
    },

    // Lifts head for the top while their plate is held, and sink back otherwise.
    updateLifts(dt) {
      for (const l of this.lifts) {
        const target = this.pressed(l.link) ? l.y1 : l.y0;
        const step = BM.clamp(target - l.y, -LIFT * dt, LIFT * dt);
        l.dy = step;
        l.y += step;
      }
      for (const m of this.movers) {
        m.dx = 0; m.dy = 0;
        if (m.link && !this.pressed(m.link)) continue;
        // a short stop at each end, so you can get on and off
        if (m.wait > 0) { m.wait -= dt; continue; }
        const len = Math.hypot(m.b.x - m.a.x, m.b.y - m.a.y) || 1;
        m.k += (m.dir * m.speed * dt) / len;
        if (m.k >= 1) { m.k = 1; m.dir = -1; m.wait = 0.8; }
        if (m.k <= 0) { m.k = 0; m.dir = 1; m.wait = 0.8; }
        const nx = BM.lerp(m.a.x, m.b.x, m.k), ny = BM.lerp(m.a.y, m.b.y, m.k);
        m.dx = nx - m.x; m.dy = ny - m.y;
        m.x = nx; m.y = ny;
      }
      for (const b of this.crates.concat(this.players)) if (b.on && b.on.lift) b.y += b.on.dy;
      for (const cr of this.crates) if (cr.on && cr.on.mover) cr.x += cr.on.dx;
    },

    // Lasers run until something solid stops them. A player in a beam is zapped; a sensor it reaches lights up.
    updateLasers(now) {
      this.sensors.forEach(sn => { sn.lit = false; });
      const D = { l: [-1, 0], r: [1, 0], u: [0, -1], d: [0, 1] };
      for (const l of this.lasers) {
        l.end = null;
        if (l.off && this.pressed(l.off)) continue;
        if (l.blink && (this.time % l.blink) >= l.blink / 2) continue;
        const [dx, dy] = D[l.dir];
        let q = l.q + dx, r = l.r + dy, n = 0;
        while (n++ < 200 && q >= 0 && r >= 0 && q < this.cols && r < this.rows && !this.tileSolid(q, r, true)) { q += dx; r += dy; }
        const sx = l.q * T + T / 2, sy = l.r * T + T / 2;
        let ex = q * T + T / 2 - dx * T / 2, ey = r * T + T / 2 - dy * T / 2;
        const sn = this.sensors.find(z => z.q === q && z.r === r);
        // crates and players get in the way
        const beam = () => ({ x: Math.min(sx, ex) - 2, y: Math.min(sy, ey) - 2, w: Math.abs(ex - sx) + 4, h: Math.abs(ey - sy) + 4 });
        let hit = sn || null, who = null;
        for (const b of this.crates.map(cr => ({ b: cr, box: cr })).concat(this.players.map((pl, p) => ({ b: pl, box: this.box(pl), p })))) {
          if (!overlap(b.box, beam())) continue;
          // clip the beam at the near face of whatever is in the way
          if (dx > 0) ex = Math.min(ex, b.box.x); if (dx < 0) ex = Math.max(ex, b.box.x + b.box.w);
          if (dy > 0) ey = Math.min(ey, b.box.y); if (dy < 0) ey = Math.max(ey, b.box.y + b.box.h);
          hit = null; who = b;
        }
        if (who && who.p !== undefined && overlap(who.box, beam())) this.hurt(who.p, now);
        if (hit) hit.lit = true;
        l.end = { x: ex, y: ey };
      }
    },

    // Portals: anything whose middle steps in comes out of the twin, keeping its speed.
    updatePortals(now) {
      const bodies = this.players.map((pl, p) => ({ b: pl, cx: pl.x, cy: pl.y - (pl.crouch ? HC : H) / 2, p })).concat(this.crates.map(cr => ({ b: cr, cx: cr.x + cr.w / 2, cy: cr.y + cr.h / 2 })));
      for (const { b, cx, cy, p } of bodies) {
        const inP = this.portals.findIndex(po => !po.out && (!po.link || this.pressed(po.link)) && cx > po.x && cx < po.x + po.w && cy > po.y && cy < po.y + po.h);
        if (inP < 0) { b.portalIn = -1; continue; }
        if (b.portalIn === inP) continue;
        const po = this.portals[inP], to = this.portals.find((q, k) => k !== inP && q.pair === po.pair);
        if (!to) continue;
        const ox = to.x + to.w / 2 - (po.x + po.w / 2), oy = to.y + to.h - (po.y + po.h);
        b.x += ox; b.y += oy;
        b.portalIn = this.portals.indexOf(to);
        A.tone(A.ctx.currentTime, 500, 0.2, { type: 'sine', vol: 0.15, glide: 1400, glideTime: 0.15, bus: 'sfx' });
        void p;
      }
    },

    // Crates: fall, and slide only when two players push the same way.
    updateCrates(dt, now) {
      for (const cr of this.crates) {
        cr.dx = 0;
        for (const dir of [-1, 1]) {
          const touching = (pl, target) => {
            const b = this.box(pl);
            const edge = dir > 0 ? b.x + b.w : b.x, side = dir > 0 ? target.x : target.x + target.w;
            return pl.grounded && BM.input.held[this.players.indexOf(pl)].has(dir > 0 ? 'right' : 'left') &&
              Math.abs(edge - side) < 2 && b.y < target.y + target.h - 2 && b.y + b.h > target.y + 2;
          };
          const pushers = this.players.filter(pl => touching(pl, cr));
          if (pushers.length === 1) {
            const other = this.players.find(pl => pl !== pushers[0]);
            if (touching(other, this.box(pushers[0]))) pushers.push(other);
          }
          if (pushers.length >= 2 && this.grounded(cr)) {
            pushers.forEach(pl => { pl.pushing = dir; });
            const nx = cr.x + dir * PUSH * dt;
            if (!this.solidsNear({ x: nx, y: cr.y, w: cr.w, h: cr.h }, cr, true).filter(s => !s.oneWay).length) { cr.x = nx; cr.dx = dir * PUSH * dt; }
            if (Math.floor(now * 4) !== Math.floor((now - dt) * 4)) A.noiseHit(A.ctx.currentTime, 0.08, { vol: 0.08, type: 'lowpass', freq: 400, bus: 'sfx' });
          } else if (pushers.length === 1) cr.strainT = now;
        }
        cr.vy = Math.min(cr.vy + GRAV * dt, 700);
        const prevBottom = cr.y + cr.h, ny = cr.y + cr.vy * dt;
        const hit = this.solidsNear({ x: cr.x + 1, y: ny, w: cr.w - 2, h: cr.h }, cr, true)
          .filter(s => !s.oneWay || prevBottom <= s.y + 0.5);
        cr.on = null;
        if (hit.length && cr.vy > 0) {
          // the highest thing under it; a lift or moving platform wins a tie, so it gets carried
          const top = hit.reduce((m, s) => (s.y < m.y - 0.01 || (Math.abs(s.y - m.y) <= 0.01 && s.obj && s.obj.lift) ? s : m));
          if (cr.vy > 200) A.kick(A.ctx.currentTime, 0.4);
          const v = cr.vy;
          cr.y = top.y - cr.h;
          cr.vy = 0;
          cr.on = top.obj;
          if (top.obj && top.obj.saw && v > 220) this.flipSaw(top.obj.saw, top.obj, v, now);
        } else cr.y = ny;
      }
    },
    grounded(cr) { return this.solidsNear({ x: cr.x + 1, y: cr.y + 1, w: cr.w - 2, h: cr.h }, cr, true).length > 0; },

    movePlayer(p, dt, now, presses) {
      const pl = this.players[p], held = BM.input.held[p];
      const ride = pl.on && pl.on.dx ? pl.on.dx : 0;
      // duck: stays ducked while there is no room to stand
      const wantCrouch = held.has('down');
      if (!wantCrouch && pl.crouch) {
        const tall = { x: pl.x - W / 2, y: pl.y - H, w: W, h: H };
        if (!this.solidsNear(tall, pl, false).filter(s => !s.oneWay).length) pl.crouch = false;
      } else pl.crouch = wantCrouch;

      const dir = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
      const top = pl.pushing ? PUSH : pl.crouch ? SPEED * 0.45 : SPEED;
      pl.vx = BM.lerp(pl.vx, dir * top, 1 - Math.exp(-dt * 18));
      if (presses.includes('up')) pl.buffer = 0.12;
      pl.buffer -= dt;
      pl.coyote = pl.grounded ? 0.08 : pl.coyote - dt;
      if (pl.buffer > 0 && pl.coyote > 0) {
        pl.vy = -JUMP;
        pl.buffer = 0;
        pl.coyote = 0;
        pl.grounded = false;
        A.tone(A.ctx.currentTime, p ? 520 : 390, 0.1, { type: 'square', vol: 0.05, glide: p ? 780 : 590, bus: 'sfx', filter: 2200 });
      }
      if (!held.has('up') && pl.vy < -150 && !pl.sprung) pl.vy = -150;
      if (pl.vy >= 0) pl.sprung = false;
      pl.vy = Math.min(pl.vy + GRAV * dt, 800);
      // updrafts lift you while you're in one
      const bx0 = this.box(pl);
      for (const f of this.fans) if ((!f.link || this.pressed(f.link)) && overlap(bx0, f)) { pl.vy = Math.max(pl.vy - FAN_ACC * dt, -FAN_MAX); pl.sprung = true; }

      // x: you can't wander more than a screen apart
      let dx = pl.vx * dt + ride;
      const other = this.players[1 - p], sep0 = Math.abs(pl.x - other.x), sep1 = Math.abs(pl.x + dx - other.x);
      if (sep1 > MAXSEP && sep1 > sep0) { dx = 0; pl.vx = 0; pl.edgeT = now; }
      pl.x += dx;
      let b = this.box(pl);
      for (const s of this.solidsNear(b, pl, false)) {
        if (s.oneWay) continue;
        if (dx > 0) pl.x = s.x - W / 2; else if (dx < 0) pl.x = s.x + s.w + W / 2;
        b = this.box(pl);
      }
      pl.dist += Math.abs(dx);
      pl.dx = dx;

      // y
      const prevBottom = pl.y;
      pl.y += pl.vy * dt;
      b = this.box(pl);
      const wasGrounded = pl.grounded;
      pl.grounded = false;
      pl.on = null;
      for (const s of this.solidsNear(b, pl, false)) {
        if (pl.vy >= 0 && prevBottom <= s.y + 0.5) {
          pl.y = s.y;
          if (!wasGrounded && pl.vy > 200) pl.landT = now;
          if (s.obj && s.obj.saw && pl.vy > 220) { const v = pl.vy; pl.on = s.obj; this.flipSaw(s.obj.saw, s.obj, v, now); }
          pl.vy = 0;
          pl.grounded = true;
          pl.on = s.obj;
        } else if (!s.oneWay && pl.vy < 0 && pl.y - b.h < s.y + s.h && prevBottom - b.h >= s.y + s.h - 0.5) {
          pl.y = s.y + s.h + b.h;
          pl.vy = 0;
        }
        b = this.box(pl);
      }

      // springs throw you up when you step or land on them (duck to stand on one without bouncing)
      for (const s of this.springs) {
        if (pl.vy >= 0 && !pl.crouch && overlap({ x: b.x + 2, y: pl.y - 4, w: b.w - 4, h: 4 }, s)) {
          pl.vy = -SPRING;
          pl.grounded = false;
          pl.on = null;
          pl.sprung = true;
          s.t = now;
          A.tone(A.ctx.currentTime, 300, 0.25, { type: 'sine', vol: 0.3, glide: 900, glideTime: 0.2, bus: 'sfx' });
        }
      }

      // hazards: spikes, or falling off the bottom
      const feet = { x: b.x + 3, y: b.y + 4, w: b.w - 6, h: b.h - 4 };
      let hurt = pl.y > this.rows * T + 40;
      const q0 = Math.floor(feet.x / T), q1 = Math.floor((feet.x + feet.w) / T), r0 = Math.floor(feet.y / T), r1 = Math.floor((feet.y + feet.h) / T);
      for (let r = r0; r <= r1; r++) for (let q = q0; q <= q1; q++) {
        if (r >= 0 && r < this.rows && q >= 0 && q < this.cols && this.tiles[r][q] === '^' && overlap(feet, { x: q * T + 3, y: r * T + 8, w: T - 6, h: T - 8 })) hurt = true;
      }
      if (hurt) this.hurt(p, now);
    },

    hurt(p, now) {
      const pl = this.players[p];
      const sp = this.toScreen(pl.x, pl.y - 15);
      BM.fx.add({ type: 'ring', x: sp.x, y: sp.y, r0: 6, r1: 30, dur: 0.35, w: 4 });
      Object.assign(pl, this.newPlayer(p), { hurtT: now });
      this.oops++;
      A.tone(A.ctx.currentTime, 300, 0.3, { type: 'sine', vol: 0.3, glide: 90, bus: 'sfx' });
    },

    update(dt, events) {
      const now = BM.perf();
      if (this.updatePaused(events, now)) return;
      if (this.commonInput(events)) return;
      const presses = [[], []];
      for (const e of events) if (e.type === 'press') presses[e.p].push(e.dir);
      dt = Math.min(dt, 1 / 30);
      if (!this.stepFlow(dt)) return;

      this.players.forEach(pl => { pl.pushing = 0; });
      this.updateSwitches(now);
      this.updateLifts(dt);
      this.updateCrates(dt, now);
      // lower player first, so whoever stands on top rides along
      const order = [0, 1].sort((a, b) => this.players[b].y - this.players[a].y);
      for (const p of order) this.movePlayer(p, dt, now, presses[p]);
      this.updatePortals(now);
      this.updateLasers(now);
      this.updateFlags(now);
      const ct = this.camTarget(), ck = 1 - Math.exp(-dt * 6);
      this.cam.z = BM.lerp(this.cam.z, ct.z, 1 - Math.exp(-dt * 3));
      const ct2 = this.camTarget(this.cam.z);
      this.cam.x = BM.lerp(this.cam.x, ct2.x, ck);
      this.cam.y = BM.lerp(this.cam.y, ct2.y, ck);
      void ct;

      // key: picked up standing next to it, not by bumping it at the top of a jump
      const k = this.key;
      if (k) {
        if (k.holder < 0) {
          const kb = { x: k.x - 8, y: k.y - 8, w: 16, h: 16 };
          this.players.forEach((pl, p) => {
            if (k.holder < 0 && pl.grounded && overlap(this.box(pl), kb)) {
              k.holder = p;
              [84, 88, 91].forEach((m, i) => A.pluck(A.ctx.currentTime + i * 0.05, m, 0.2, 0.1, 'triangle', 'sfx'));
            }
          });
        } else {
          const pl = this.players[k.holder];
          k.x = BM.lerp(k.x, pl.x, 0.3);
          k.y = BM.lerp(k.y, pl.y - (pl.crouch ? HC : H) - 12, 0.3);
          if (this.locked && overlap(this.box(pl), this.door)) {
            this.locked = false;
            this.key = null;
            [72, 79, 84].forEach((m, i) => A.pluck(A.ctx.currentTime + i * 0.06, m, 0.3, 0.12, 'triangle', 'sfx'));
            const dp = this.toScreen(this.door.x + 20, this.door.y + 30);
            BM.fx.add({ type: 'spark', x: dp.x, y: dp.y, r: 14, dur: 0.4 });
          }
        }
      }

      // both inside the open door: level done
      if (!this.locked) {
        const inside = this.players.map(pl => pl.grounded && pl.x > this.door.x - 2 && pl.x < this.door.x + this.door.w + 2 && Math.abs(pl.y - (this.door.y + this.door.h)) < 3);
        this.players.forEach((pl, p) => { pl.happy = inside[p]; });
        if (inside[0] && inside[1]) this.clearLevel();
      }
    },

    // The camera keeps both of you in view, zooming out (to half size) as you spread apart.
    camTarget(zFixed) {
      const [a, b] = this.players;
      const z = zFixed != null ? zFixed : BM.clamp(Math.min(BM.W / (Math.abs(a.x - b.x) + 260), BM.H / (Math.abs(a.y - b.y) + 200)), ZMIN, 1);
      const vw = BM.W / z, vh = BM.H / z, lw = this.cols * T, lh = this.rows * T;
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 - 20;
      return {
        z,
        x: lw <= vw ? (lw - vw) / 2 : BM.clamp(mx - vw / 2, 0, lw - vw),
        y: lh <= vh ? (lh - vh) / 2 : BM.clamp(my - vh / 2, 0, lh - vh)
      };
    },

    // Touching a flag makes it the place to come back to: a fall puts you there, and R winds the
    // level back to how it was when you reached it.
    updateFlags(now) {
      this.flags.forEach((f, i) => {
        if (f.on) return;
        if (!this.players.some(pl => Math.abs(pl.x - f.x) < 14 && pl.y > f.y - 50 && pl.y <= f.y + 2)) return;
        this.flags.forEach((g, j) => { if (j < i) g.on = true; });
        f.on = true;
        f.t = now;
        this.respawn = [{ x: f.x - 12, y: f.y }, { x: f.x + 12, y: f.y }];
        [76, 81, 88].forEach((m, k) => A.pluck(A.ctx.currentTime + k * 0.06, m, 0.25, 0.1, 'triangle', 'sfx'));
        this.snap = this.snapshot();
      });
    },
    snapshot() {
      return JSON.parse(JSON.stringify({
        crates: this.crates.map(cr => ({ x: cr.x, y: cr.y })), key: this.key, locked: this.locked,
        lifts: this.lifts.map(l => l.y), open: this.open, flags: this.flags.map(f => f.on),
        movers: this.movers.map(m => [m.k, m.dir, m.x, m.y]), saws: this.seesaws.map(sw => sw.tilt)
      }));
    },
    // R: back to the last flag (or the start), with crates, key and lifts as they were then.
    softReset() {
      if (!this.snap) { this.restartLevel(); return; }
      const s = JSON.parse(JSON.stringify(this.snap));
      this.crates.forEach((cr, i) => Object.assign(cr, s.crates[i], { vy: 0, dx: 0, on: null }));
      this.key = s.key;
      this.locked = s.locked;
      this.lifts.forEach((l, i) => { l.y = s.lifts[i]; l.dy = 0; });
      this.open = s.open;
      this.holdUntil = {};
      this.flags.forEach((f, i) => { f.on = s.flags[i]; });
      this.movers.forEach((m, i) => { [m.k, m.dir, m.x, m.y] = s.movers[i]; });
      this.seesaws.forEach((sw, i) => { sw.tilt = s.saws[i]; this.setSaw(sw); });
      this.players = [0, 1].map(p => this.newPlayer(p));
      this.fadeT = BM.perf();
      A.sfx.move(1);
    },

    // Fans, movers, seesaws, portals, lasers and sensors.
    drawGadgets(c, now) {
      const col = id => LINK_COL[(id || '').replace('&', '')[0]] || '#FFFFFF';
      for (const f of this.fans) {
        const on = !f.link || this.pressed(f.link);
        c.fillStyle = on ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.05)';
        c.fillRect(f.x, f.y, f.w, f.h);
        if (on) {
          c.strokeStyle = 'rgba(255,255,255,0.7)';
          c.lineWidth = 2;
          for (let i = 0; i < f.w / 14; i++) {
            const x = f.x + 7 + i * 14, ph = ((now * 160 + i * 37) % f.h);
            c.beginPath();
            c.moveTo(x, f.y + f.h - ph); c.lineTo(x, f.y + f.h - ph - 14);
            c.stroke();
          }
        }
        // the fan itself at the bottom
        c.fillStyle = '#5A6378';
        c.fillRect(f.x, f.y + f.h - 6, f.w, 6);
        c.fillStyle = f.link ? col(f.link) : '#B8C2D6';
        c.fillRect(f.x + 4, f.y + f.h - 4, f.w - 8, 2);
        drawLinkPips(c, f.link, f.x + f.w / 2, f.y + f.h - 16);
      }
      for (const m of this.movers) {
        c.fillStyle = m.link ? col(m.link) : '#5A6378';
        BM.rr(c, m.x, m.y, m.w, 10, 4);
        c.fill();
        c.fillStyle = 'rgba(255,255,255,0.4)';
        for (let x = m.x + 6; x < m.x + m.w - 4; x += 12) c.fillRect(x, m.y + 3, 6, 3);
        drawLinkPips(c, m.link, m.x + m.w / 2, m.y + 20);
      }
      for (const sw of this.seesaws) {
        const l = sw.pads[0], r = sw.pads[1];
        c.fillStyle = '#7A522F';
        c.beginPath();
        c.moveTo(sw.x + sw.w / 2 - 12, sw.y + 26); c.lineTo(sw.x + sw.w / 2, sw.y + 4); c.lineTo(sw.x + sw.w / 2 + 12, sw.y + 26);
        c.closePath();
        c.fill();
        c.strokeStyle = '#B86B2E';
        c.lineWidth = 8;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(sw.x + 4, l.y + 4); c.lineTo(sw.x + sw.w - 4, r.y + 4);
        c.stroke();
      }
      this.portals.forEach(po => {
        const on = !po.link || this.pressed(po.link), hue = ['#FF8C42', '#00B4D8', '#9B5DE5', '#2BB673'][po.pair % 4];
        c.save();
        c.translate(po.x + po.w / 2, po.y + po.h / 2);
        c.globalAlpha = on ? 1 : 0.35;
        c.strokeStyle = hue;
        c.lineWidth = 5;
        // an exit-only portal is dashed: things come out of it, nothing goes in
        if (po.out) c.setLineDash([6, 6]);
        c.beginPath();
        c.ellipse(0, 0, po.w / 2 - 2, po.h / 2 - 2, 0, 0, Math.PI * 2);
        c.stroke();
        c.setLineDash([]);
        if (on) {
          c.globalAlpha = 0.35;
          c.fillStyle = hue;
          const k = 0.6 + 0.2 * Math.sin(now * 5 + po.pair);
          c.beginPath();
          c.ellipse(0, 0, (po.w / 2 - 6) * k, (po.h / 2 - 6) * k, 0, 0, Math.PI * 2);
          c.fill();
        }
        c.restore();
        drawLinkPips(c, po.link, po.x + po.w / 2, po.y - 10);
      });
      for (const sn of this.sensors) {
        const x = sn.q * T, y = sn.r * T;
        c.fillStyle = '#3B4252';
        c.fillRect(x, y, T, T);
        c.fillStyle = sn.lit ? col(sn.id) : 'rgba(255,255,255,0.25)';
        c.beginPath();
        c.arc(x + T / 2, y + T / 2, 6, 0, Math.PI * 2);
        c.fill();
      }
      for (const l of this.lasers) {
        const x = l.q * T, y = l.r * T;
        c.fillStyle = '#3B4252';
        c.fillRect(x, y, T, T);
        // the emitter shows the colour of every plate that switches it off
        const ids = l.off ? l.off.replace('&', '').split('') : [];
        if (ids.length) ids.forEach((id, i) => { c.fillStyle = LINK_COL[id]; c.fillRect(x + 4 + (i * 12) / ids.length, y + 6, 12 / ids.length, 8); });
        else { c.fillStyle = '#FF3355'; c.fillRect(x + 6, y + 6, 8, 8); }
        if (l.blink && !l.end) {
          // about to come back on: a faint flicker along where the beam goes
          const left = l.blink - (this.time % l.blink);
          if (left < 0.5 && Math.floor(left * 12) % 2 === 0) { c.fillStyle = 'rgba(255,51,85,0.6)'; c.fillRect(x + 4, y + T, 12, 6); }
        }
        if (l.end) {
          const sx = x + T / 2, sy = y + T / 2;
          c.strokeStyle = 'rgba(255,51,85,0.35)';
          c.lineWidth = 7;
          c.beginPath(); c.moveTo(sx, sy); c.lineTo(l.end.x, l.end.y); c.stroke();
          c.strokeStyle = '#FF3355';
          c.lineWidth = 2.5;
          c.beginPath(); c.moveTo(sx, sy); c.lineTo(l.end.x, l.end.y); c.stroke();
        }
      }
    },

    finish() {
      const score = BM.roomScore(this.time, this.lv.par, this.oops, 0.05);
      this.toResults(score, [{ icon: 'time', text: BM.fmtTime(this.time) }, { icon: 'oops', text: String(this.oops) }]);
    },

    draw(c) {
      const now = BM.perf();
      const pal = this.pal;
      drawSky(c, now, pal);
      const cam = this.cam, z = cam.z;
      c.save();
      c.scale(z, z);
      c.translate(-cam.x, -cam.y);
      if (this.door) drawDoor(c, this.door, this.locked, now);
      for (const f of this.flags) drawFlag(c, f, now);

      const qa = Math.max(0, Math.floor(cam.x / T)), qb = Math.min(this.cols - 1, Math.floor((cam.x + BM.W / z) / T));
      const ra = Math.max(0, Math.floor(cam.y / T)), rb = Math.min(this.rows - 1, Math.floor((cam.y + BM.H / z) / T));
      for (let r = ra; r <= rb; r++) for (let q = qa; q <= qb; q++) {
        const ch = this.tiles[r][q], x = q * T, y = r * T;
        if (ch === '#') {
          c.fillStyle = r >= this.rows - 2 && this.tiles[r - 1][q] === '#' ? pal.blockLo : pal.block;
          c.fillRect(x, y, T, T);
          if (r > 0 && this.tiles[r - 1][q] !== '#') { c.fillStyle = pal.lip; c.fillRect(x, y, T, 5); }
        } else if (ch === '-') {
          c.fillStyle = COL.plank;
          BM.rr(c, x, y, T, 6, 2);
          c.fill();
        } else if (ch === '^') {
          c.fillStyle = COL.spike;
          c.beginPath();
          for (let i = 0; i < 2; i++) { c.moveTo(x + i * 10, y + T); c.lineTo(x + i * 10 + 5, y + 6); c.lineTo(x + i * 10 + 10, y + T); }
          c.fill();
        } else if (GATES.includes(ch)) {
          const spec = this.linkSpec(ch), ids = spec.need.replace('&', '').split('');
          for (let i = 0; i < 3; i++) {
            c.fillStyle = LINK_COL[ids[i % ids.length]];
            if (!this.open[ch]) c.fillRect(x + 3 + i * 6, y, 3, T);
            else c.fillRect(x + 3 + i * 6, y, 3, 3);
          }
        } else if (ch === 'x' || ch === 'y') {
          const col = LINK_COL[ch === 'x' ? 'a' : 'b'];
          if (this.open[ch]) {
            c.fillStyle = col;
            c.fillRect(x, y, T, T);
            c.fillStyle = 'rgba(255,255,255,0.3)';
            c.fillRect(x + 3, y + 3, T - 6, T - 6);
          } else {
            c.strokeStyle = col;
            c.globalAlpha = 0.5;
            c.setLineDash([3, 3]);
            c.lineWidth = 1.5;
            c.strokeRect(x + 2, y + 2, T - 4, T - 4);
            c.setLineDash([]);
            c.globalAlpha = 1;
          }
        }
      }
      // gates worked by several plates: their colours above the gate
      for (const ch of [...GATES, 'x', 'y']) {
        const spec = this.linkSpec(ch);
        if (spec.need.replace('&', '').length < 2) continue;
        let top = null;
        this.tiles.forEach((row, r) => row.forEach((t, q) => { if (t === ch && !top) top = { x: q * T, y: r * T }; }));
        if (top) drawLinkPips(c, spec.need, top.x + T / 2, top.y - 20);
      }
      // gates held open for a while: a shrinking bar above them
      for (const ch of GATES) {
        const spec = this.linkSpec(ch);
        if (!spec.hold || !this.open[ch] || this.pressed(spec.need)) continue;
        const left = BM.clamp(((this.holdUntil[ch] || 0) - now) / spec.hold, 0, 1);
        let top = null;
        this.tiles.forEach((row, r) => row.forEach((t, q) => { if (t === ch && !top) top = { x: q * T, y: r * T }; }));
        if (top) {
          c.fillStyle = 'rgba(27,27,47,0.3)';
          c.fillRect(top.x - 10, top.y - 12, 40, 5);
          c.fillStyle = '#FFFFFF';
          c.fillRect(top.x - 10, top.y - 12, 40 * left, 5);
        }
      }

      for (const l of this.lifts) {
        const col = LINK_COL[l.link.replace('&', '')[0]];
        c.strokeStyle = col;
        c.globalAlpha = 0.35;
        c.lineWidth = 2;
        c.setLineDash([4, 4]);
        c.beginPath();
        c.moveTo(l.x + l.w / 2, l.y1);
        c.lineTo(l.x + l.w / 2, l.y0);
        c.stroke();
        c.setLineDash([]);
        c.globalAlpha = 1;
        c.fillStyle = col;
        BM.rr(c, l.x, l.y, l.w, l.h, 3);
        c.fill();
        drawLinkPips(c, l.link, l.x + l.w / 2, l.y + 18);
      }
      for (const s of this.springs) drawSpring(c, s.x, s.y - T + 8, now - s.t < 0.15 ? 1 : 0);
      this.drawGadgets(c, now);
      for (const pl of this.plates) {
        const x = pl.q * T, y = pl.r * T + T;
        c.fillStyle = LINK_COL[pl.id];
        BM.rr(c, x - 2, y - (pl.down ? 3 : 6), T + 4, pl.down ? 3 : 6, 2);
        c.fill();
      }
      for (const cr of this.crates) drawCrate(c, cr, now);
      if (this.key && this.key.holder < 0) drawKeyShape(c, this.key.x, this.key.y + Math.sin(now * 3) * 2);
      this.players.forEach((pl, p) => drawPlayer(c, p, pl, now));
      if (this.key && this.key.holder >= 0) drawKeyShape(c, this.key.x, this.key.y);
      // bumping into the edge of the screen: your partner is too far away
      this.players.forEach((pl, p) => {
        const k = now - (pl.edgeT || -9);
        if (k < 0.4) {
          c.globalAlpha = 1 - k / 0.4;
          BM.drawHalfMark(c, 1 - p, pl.x + (pl.x < this.players[1 - p].x ? 1 : -1) * 14, pl.y - H - 14, 7);
          c.globalAlpha = 1;
        }
      });
      c.restore();

      BM.drawLevelHud(c, { level: this.level, time: this.time, icon: 'oops', slips: this.oops });
      this.drawFlow(c);
      if (this.paused) this.drawPause(c, now);
    }
  }, BM.Pausable, BM.LevelGame);

  BM.upAndOverData = { LEVELS };
})();
