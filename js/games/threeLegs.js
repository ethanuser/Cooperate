// Three Legs: a three-legged race against three other tied-together pairs. Each of you works one
// leg: up runs your leg forward, down steps it back. Both running goes straight; one running turns
// you towards the other (red alone turns right, blue alone turns left). Both press toward each other
// at once to hop over hurdles and water; both press away at once to use what you picked up.
// Boxes hold a sprint, a balloon (float over walls and water), a lasso (swap places with the pair
// just ahead) or a whistle (everyone else stops); the further back you are, the better the box.
// A lap is every flag in order, then the line. Every course has more than one way round.
(() => {
  const A = BM.audio;
  const TOP = 225, ACC = 5, TURN = 2.5, R = 18, HOP_T = 0.42, HOP_GAP = 0.55, WIN = 0.16, ZOOM = 0.55, CELL = 20;
  const SPRINT_T = 2.5, FLY_T = 2.4, FREEZE_T = 1.3, LASSO_RANGE = 900;
  const RIVALS = [['#2BB673', '#FFD23F'], ['#9B5DE5', '#FF8C42'], ['#FF6FB5', '#00B4D8']];
  const P = Math.PI;
  // What each place tends to find in a box: the further back, the bigger the help.
  const ODDS = [
    { juice: 0.6, balloon: 0.4 },
    { juice: 0.4, balloon: 0.35, lasso: 0.25 },
    { juice: 0.25, balloon: 0.3, lasso: 0.3, whistle: 0.15 },
    { balloon: 0.3, lasso: 0.4, whistle: 0.3 }
  ];

  // ---------- geometry ----------
  const segDist = (px, py, ax, ay, bx, by) => {
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
    const u = BM.clamp(((px - ax) * dx + (py - ay) * dy) / L2, 0, 1);
    return Math.hypot(px - (ax + dx * u), py - (ay + dy * u));
  };
  const inRect = (x, y, [rx, ry, rw, rh], pad = 0) => x > rx - pad && x < rx + rw + pad && y > ry - pad && y < ry + rh + pad;
  // a patch or pond is a rect [x, y, w, h] or a circle [x, y, r]
  const inShape = (x, y, s, pad = 0) => (typeof s[3] === 'number' ? inRect(x, y, s, pad) : Math.hypot(x - s[0], y - s[1]) < s[2] + pad);
  const shapeSize = s => (typeof s[3] === 'number' ? Math.min(s[2], s[3]) : s[2] * 2);
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  // Did the move from a to b cross the line? The side it ended on, or 0.
  const cross = (ax, ay, bx, by, [x1, y1, x2, y2]) => {
    const s = (px, py) => Math.sign((x2 - x1) * (py - y1) - (y2 - y1) * (px - x1));
    const sa = s(ax, ay), sb = s(bx, by);
    if (sa === sb || sa === 0) return 0;
    const t = (px, py) => Math.sign((bx - ax) * (py - ay) - (by - ay) * (px - ax));
    if (t(x1, y1) === t(x2, y2)) return 0;
    return sb;
  };
  const rng = seed => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const hash = (x, y) => Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;

  // ---------- course building ----------
  const oval = (cx0, cx1, cy, r, n = 14) => {
    const pts = [];
    for (let i = 0; i <= n; i++) { const a = P / 2 - (P * i) / n; pts.push([Math.round(cx1 + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r)]); }
    for (let i = 0; i <= n; i++) { const a = -P / 2 - (P * i) / n; pts.push([Math.round(cx0 + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r)]); }
    return pts;
  };
  const polar = (cx, cy, r, a) => [Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r)];
  const arc = (cx, cy, r, a0, a1, step = 0.3) => {
    const n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / step)), out = [];
    for (let i = 0; i <= n; i++) out.push(polar(cx, cy, r, a0 + ((a1 - a0) * i) / n));
    return out;
  };
  // a ring of props with gaps [angle, half-width in px]
  const ring = (cx, cy, rad, gaps, kind, r = 18, step = 24) => {
    const out = [], n = Math.round((2 * P * rad) / step);
    for (let i = 0; i < n; i++) {
      const a = (2 * P * i) / n;
      if (gaps.some(([ga, hw]) => Math.abs(wrap(a - ga)) * rad < hw)) continue;
      out.push([...polar(cx, cy, rad, a), r, kind]);
    }
    return out;
  };
  const spoke = (cx, cy, a, r0, r1, kind, r = 18, step = 24) => {
    const out = [];
    for (let d = r0; d <= r1; d += step) out.push([...polar(cx, cy, d, a), r, kind]);
    return out;
  };
  const scatter = (seed, [x0, y0, w, h], n, kind, rMin, rMax, ok) => {
    const rnd = rng(seed), out = [];
    for (let tries = 0; out.length < n && tries < n * 40; tries++) {
      const x = x0 + rnd() * w, y = y0 + rnd() * h, r = rMin + rnd() * (rMax - rMin);
      if (!ok(x, y, r) || out.some(p => Math.hypot(p[0] - x, p[1] - y) < p[2] + r + 30)) continue;
      out.push([Math.round(x), Math.round(y), Math.round(r), kind]);
    }
    return out;
  };
  const offTrack = (tracks, pad) => (x, y, r) => tracks.every(t => t.pts.every((p, k) => !k || segDist(x, y, t.pts[k - 1][0], t.pts[k - 1][1], p[0], p[1]) > t.w / 2 + r + pad));

  // Courses. track [{ pts, w }] is the fast surface (elsewhere is the course's ground). walls
  // [x, y, w, h, kind] and props [x, y, r, kind] block. patches [rect or circle, kind] slow you
  // (mud, sand, grass), water slows you unless you hop it, hurdles [x1, y1, x2, y2] trip you unless
  // you hop. pads are boost arrows [x, y, angle], items are boxes, movers go back and forth,
  // conveyors [x, y, w, h, angle, speed] carry you. gates are the flags in order; the last is the
  // line (the start line too, on a lap course). routes are the ways round the rivals know.
  const OVAL = oval(750, 1650, 700, 450);
  const SPORTS = {
    name: 'Sports day', laps: 2, w: 2400, h: 1400, start: [1060, 1150, 0], spread: 46,
    theme: { ground: '#8CCF62', dots: '#7DBE55', track: '#D9654B', lanes: 'rgba(255,255,255,0.75)', hurdle: 'track', water: '#5BC0EB' },
    decor: [{ kind: 'pitch', x: 900, y: 470, w: 600, h: 460 }],
    track: [{ pts: OVAL.concat([OVAL[0]]), w: 170 }, { pts: [[1600, 1150], [1700, 1000], [1700, 400], [1600, 250]], w: 100 }, { pts: [[850, 250], [760, 420], [760, 980], [850, 1150]], w: 90 }],
    hurdles: [[1650, 860, 1750, 860], [1650, 540, 1750, 540]], water: [[1650, 670, 100, 60]], patches: [[700, 640, 120, 120, 'sand']],
    pads: [[950, 1150, 0], [1450, 250, P], [300, 700, P / 2], [2100, 700, -P / 2]], items: [[1400, 1100], [1400, 1200], [1000, 210], [1000, 290]],
    gates: [[1200, 140, 1200, 370], [1200, 1030, 1200, 1270]],
    routes: [[[1060, 1150]].concat(OVAL, [[1200, 1150]]),
      [[1060, 1150], [1500, 1150], [1600, 1150], [1700, 1000], [1700, 400], [1600, 250], [1200, 250]].concat(OVAL.slice(15), [[1200, 1150]]),
      [[1060, 1150]].concat(OVAL.slice(0, 15), [[1200, 250], [850, 250], [760, 420], [760, 980], [850, 1150], [1200, 1150]])]
  };

  const FARM = [[480, 1440], [1440, 1520], [2080, 1280], [2240, 800], [1920, 400], [1280, 480], [960, 800], [640, 560], [320, 720], [240, 1120], [480, 1440]];
  const CUT = [[2080, 1280], [1840, 1040], [1600, 830], [1280, 480]];
  const FARM_TRACK = [{ pts: FARM, w: 150 }, { pts: CUT, w: 90 }];
  const PUMPKIN = {
    name: 'Pumpkin patch', laps: 2, w: 2560, h: 1760, start: [820, 1468, 0.083], spread: 38,
    theme: { ground: '#7DBE5A', dots: '#6CAD4A', track: '#C8A26B', hurdle: 'hay', water: '#5BC0EB' },
    track: FARM_TRACK,
    props: [[1735, 918, 17, 'pumpkin'], [1456, 705, 17, 'pumpkin'], [1950, 1150, 16, 'pumpkin']].concat(
      scatter(7, [60, 60, 2440, 1640], 120, 'pumpkin', 15, 24, offTrack(FARM_TRACK, 22)),
      [[1700, 1240, 18, 'scarecrow'], [700, 1050, 18, 'scarecrow']]),
    hurdles: [[195, 920, 365, 920], [2075, 1040, 2245, 1040]], patches: [[1330, 445, 120, 50, 'mud']],
    movers: [{ a: [1500, 1040], b: [1900, 640], w: 110, h: 60, speed: 70, kind: 'wagon' }],
    pads: [[1150, 1495, 0.08], [2200, 940, -1.25], [480, 640, P - 0.46]], items: [[1600, 1420], [1600, 1500], [1940, 430], [2000, 470], [780, 640], [820, 720]],
    gates: [[1039, 559, 1201, 721], [960, 1395, 960, 1565]],
    routes: [[[820, 1468]].concat(FARM.slice(1), [[960, 1480]]),
      [[820, 1468], [1440, 1520], [2080, 1280], [1840, 1040], [1700, 950], [1600, 830], [1470, 680], [1280, 480], [960, 800], [640, 560], [320, 720], [240, 1120], [480, 1440], [960, 1480]]]
  };

  // the corn maze: four rings of corn round a lookout tower, with ways through in different places
  const MZ = 1000, IN_R = P / 2 - 0.42, IN_L = P / 2 + 0.42;
  const mz = (r, a) => polar(MZ, MZ, r, a);
  const MAZE = {
    name: 'Corn maze', w: 2000, h: 2120, start: [1000, 2010, -P / 2], spread: 60, startLine: [700, 1940, 1300, 1940], ground: 'dirt',
    theme: { ground: '#C8A26B', dots: '#B8925B', track: '#C8A26B', hurdle: 'hay', water: '#6EC3E6' },
    track: [],
    props: [].concat(
      ring(MZ, MZ, 860, [[IN_R, 78], [IN_L, 78]], 'corn'), ring(MZ, MZ, 660, [[-P / 2, 78]], 'corn'),
      ring(MZ, MZ, 460, [[0.15, 74], [P - 0.15, 74]], 'corn'), ring(MZ, MZ, 260, [[P / 2, 82]], 'corn'),
      spoke(MZ, MZ, P / 2, 684, 836, 'corn'), spoke(MZ, MZ, P / 2, 484, 636, 'corn'), spoke(MZ, MZ, -P / 2, 284, 436, 'corn'),
      [[MZ, MZ, 46, 'tower']],
      [[...mz(560, -1.1), 16, 'scarecrow'], [...mz(560, -0.6), 16, 'scarecrow'], [...mz(560, -0.1), 16, 'scarecrow']],
      [[...mz(330, 0.6), 16, 'pumpkin'], [...mz(400, 1.0), 16, 'pumpkin'], [...mz(330, P - 0.6), 16, 'pumpkin'], [...mz(400, P - 1.0), 16, 'pumpkin']]),
    hurdles: [0.55, -0.15, -0.85].map(a => [...mz(678, a), ...mz(842, a)]),
    patches: [[...mz(760, 2.6), 64, 'mud'], [...mz(760, 3.45), 64, 'mud'], [...mz(760, 4.2), 56, 'mud']],
    water: [[...mz(560, 3.5), 34], [...mz(560, 4.1), 34]],
    pads: [[...mz(760, 0.2), 0.2 - P / 2], [...mz(560, 2.7), 2.7 + P / 2]],
    items: [mz(720, 0.9), mz(800, 0.9), mz(720, 2.2), mz(800, 2.2), mz(560, -1.25), mz(560, -1.9)],
    gates: [[920, 1248, 1080, 1248]],
    routes: [
      [[1000, 2010], mz(940, IN_R)].concat(arc(MZ, MZ, 760, IN_R, -P / 2), [mz(560, -P / 2)], arc(MZ, MZ, 560, -P / 2, 0.15), [mz(360, 0.15)], arc(MZ, MZ, 360, 0.15, P / 2), [[1000, 1150]]),
      [[1000, 2010], mz(940, IN_L)].concat(arc(MZ, MZ, 760, IN_L, 1.5 * P), [mz(560, -P / 2)], arc(MZ, MZ, 560, 1.5 * P, P - 0.15), [mz(360, P - 0.15)], arc(MZ, MZ, 360, P - 0.15, P / 2), [[1000, 1150]]),
      [[1000, 2010], mz(940, IN_R)].concat(arc(MZ, MZ, 760, IN_R, -P / 2), [mz(560, -P / 2)], arc(MZ, MZ, 560, -P / 2, -P - 0.15), [mz(360, -P - 0.15)], arc(MZ, MZ, 360, -P - 0.15, -1.5 * P), [[1000, 1150]])
    ]
  };

  // the boardwalk: the pier along the top, or the beach path with streams to hop
  const bw = pts => pts.map(([x, y]) => [Math.round(x * 1.5), y]);
  const BOARDWALK = {
    name: 'Boardwalk', w: 5280, h: 800, start: [90, 420, 0], startLine: [180, 0, 180, 800], ground: 'sand',
    theme: { ground: '#F3DFA2', dots: '#E8D08A', track: '#B5835A', planks: true, hurdle: 'track', water: '#4FB3E0' },
    track: [{ pts: bw([[40, 260], [960, 150], [1440, 300], [2080, 150], [2720, 300], [3424, 250]]), w: 110 }, { pts: bw([[40, 600], [3424, 600]]), w: 110 }],
    water: [[0, 700, 5280, 100]].concat(bw([[672, 545], [1312, 545], [1952, 545], [2592, 545], [3120, 545]]).map(([x, y]) => [x, y, 70, 110])),
    hurdles: bw([[1637, 545], [2277, 545], [2900, 545]]).map(([x, y]) => [x, y, x, y + 110]),
    props: bw([[1040, 420], [1920, 440], [2800, 430], [560, 430], [1500, 450], [2400, 420], [3150, 440]]).map(([x, y], k) => [x, y, [26, 30, 26, 22, 22, 22, 24][k], 'umbrella']),
    patches: bw([[1150, 360], [2250, 470]]).map(([x, y]) => [x, y, 46, 'mud']),
    pads: bw([[1200, 225], [2400, 225], [480, 600], [3040, 600]]).map(([x, y], k) => [x, y, k < 2 ? 0.25 : 0]), items: bw([[768, 180], [1760, 225], [1120, 600], [2400, 600], [2900, 220]]),
    gates: [[4950, 0, 4950, 800]],
    routes: [[[90, 420], [480, 260]].concat(bw([[960, 150], [1440, 300], [2080, 150], [2720, 300], [3424, 250]])), [[90, 420], [480, 600], [5130, 600]], [[90, 420], [480, 260]].concat(bw([[960, 150], [1440, 300], [2080, 150], [2720, 300], [3424, 250]]))]
  };

  // the airport: hop the queue tapes or go round, a lane through security, then the walkways
  const TAPES = [480, 630, 780, 930, 1080];
  const AIRPORT = {
    name: 'Last call', w: 4800, h: 1200, start: [150, 600, 0], spread: 60, startLine: [260, 70, 260, 1130], ground: 'floor',
    theme: { ground: '#E4E7EC', dots: '#D5D9E0', track: '#E4E7EC', hurdle: 'tape', water: '#5BC0EB' },
    track: [],
    walls: [[0, 0, 4800, 70, 'glass'], [0, 1130, 4800, 70, 'glass'],
      [520, 70, 160, 56, 'counter'], [820, 70, 160, 56, 'counter'], [1120, 70, 160, 56, 'counter'],
      [520, 1074, 160, 56, 'counter'], [820, 1074, 160, 56, 'counter'], [1120, 1074, 160, 56, 'counter'],
      [1400, 70, 50, 135, 'scanner'], [1400, 295, 50, 160, 'scanner'], [1400, 545, 50, 160, 'scanner'], [1400, 795, 50, 160, 'scanner'], [1400, 1045, 50, 85, 'scanner'],
      [1700, 560, 600, 80, 'shop'], [2500, 560, 700, 80, 'shop'], [3400, 560, 700, 80, 'shop'], [4400, 300, 44, 200, 'seats'], [4400, 700, 44, 200, 'seats']],
    hurdles: TAPES.map(x => [x, 300, x, 900]),
    props: [].concat(TAPES.map(x => [x, 300, 7, 'post']), TAPES.map(x => [x, 900, 7, 'post']),
      [[700, 160, 15, 'suitcase'], [1000, 252, 15, 'suitcase'], [650, 1040, 15, 'suitcase'], [1000, 950, 15, 'suitcase'], [1700, 420, 14, 'suitcase'], [2750, 440, 14, 'suitcase'],
        [1900, 1050, 14, 'suitcase'], [2900, 820, 14, 'suitcase'], [3650, 420, 14, 'suitcase'], [3900, 1050, 14, 'suitcase'], [4200, 450, 14, 'suitcase']]),
    conveyors: [[1550, 200, 600, 64, 0, 170], [2350, 200, 700, 64, 0, 170], [3300, 200, 700, 64, 0, 170], [1550, 900, 600, 64, P, 170], [2350, 900, 700, 64, P, 170], [3300, 900, 700, 64, P, 170]],
    movers: [{ a: [2215, 80], b: [2215, 480], w: 50, h: 70, speed: 110, kind: 'cart' }, { a: [3150, 480], b: [3150, 80], w: 50, h: 70, speed: 120, kind: 'cart' },
      { a: [2240, 650], b: [2240, 1055], w: 50, h: 70, speed: 90, kind: 'cart', k: 0.5 }, { a: [3190, 1055], b: [3190, 650], w: 50, h: 70, speed: 100, kind: 'cart' }],
    decor: [205, 455, 705, 955].map(y => ({ kind: 'arch', x: 1400, y, w: 50, h: 90 })),
    pads: [[1800, 780, 0], [2650, 780, 0], [3600, 780, 0], [4200, 1020, 0]], items: [[1500, 380], [1500, 820], [2420, 780], [2420, 1040], [3240, 380], [3260, 800]],
    gates: [[4660, 70, 4660, 1130]],
    routes: [
      [[150, 600], [400, 600], [1150, 600], [1330, 520], [1425, 500], [1520, 420], [1560, 232], [2150, 232], [2350, 232], [3050, 232], [3300, 232], [4000, 232], [4760, 232]],
      [[150, 600], [330, 420], [450, 215], [1300, 215], [1425, 250], [1530, 240], [1560, 232], [2150, 232], [2350, 232], [3050, 232], [3300, 232], [4000, 232], [4760, 232]],
      [[150, 600], [400, 600], [1150, 600], [1330, 700], [1425, 750], [1550, 780], [4300, 780], [4370, 600], [4760, 600]]
    ]
  };

  // the city: a grid of streets round the blocks, a park to cut through, a station with a walkway,
  // road works, a tram and a bus; two drink stations to pass, then the line
  const BX = [[220, 680], [820, 1280], [1420, 1880], [2020, 2480], [2620, 2980]], BY = [[220, 680], [820, 1280], [1420, 1880]];
  const CITY_WALLS = [];
  BX.forEach(([x0, x1], i) => BY.forEach(([y0, y1], j) => {
    if (i === 0 && j === 1) return;
    if (i === 3 && j === 2) { CITY_WALLS.push([x0 + 20, y0 + 20, 160, y1 - y0 - 40, 'building'], [x0 + 280, y0 + 20, 160, y1 - y0 - 40, 'building']); return; }
    CITY_WALLS.push([x0 + 20, y0 + 20, x1 - x0 - 40, y1 - y0 - 40, 'building']);
  }));
  const CITY = {
    name: 'City marathon', laps: 1, w: 3200, h: 2100, start: [250, 1950, 0], spread: 32, ground: 'dirt',
    theme: { ground: '#CFC8BC', track: '#5C6370', street: true, hurdle: 'barrier', water: '#5BC0EB' },
    track: [150, 750, 1350, 1950].map(y => ({ pts: [[80, y], [3120, y]], w: 140 })).concat(
      [150, 750, 1350, 1950, 2550, 3050].map(x => ({ pts: [[x, 80], [x, 2020]], w: 140 })),
      [{ pts: [[700, 800], [560, 950], [420, 1000], [330, 1150], [200, 1300]], w: 60, path: true }]),
    walls: CITY_WALLS,
    patches: [[220, 820, 460, 460, 'grass'], [1450, 1962, 350, 58, 'mud']],
    water: [[250, 860, 140, 80]],
    props: [[600, 1100, 22, 'tree'], [480, 1180, 20, 'tree'], [300, 1040, 20, 'tree'], [470, 880, 20, 'tree'], [640, 1240, 18, 'tree']].concat(
      Array.from({ length: 11 }, (_, k) => [1450 + k * 35, 1950, 12, 'cone'])),
    hurdles: [[1560, 1880, 1560, 1936], [1700, 1880, 1700, 1936]],
    conveyors: [[2200, 1420, 100, 460, -P / 2, 170]],
    movers: [{ a: [240, 1320], b: [2740, 1320], w: 240, h: 60, speed: 150, kind: 'tram', col: '#E63946' }, { a: [2740, 720], b: [240, 720], w: 200, h: 60, speed: 120, kind: 'bus', col: '#FFC300' }],
    decor: [{ kind: 'rails', pts: [[80, 1335], [3120, 1335]] }, { kind: 'rails', pts: [[80, 1365], [3120, 1365]] }],
    pads: [[700, 1950, 0], [3050, 1500, -P / 2], [2600, 150, P], [150, 600, P / 2], [150, 1600, P / 2]],
    items: [[1000, 1920], [1000, 1985], [2300, 120], [2300, 185], [750, 1050], [150, 1000], [3050, 400]],
    gates: [[2980, 1050, 3120, 1050], [1650, 80, 1650, 220], [400, 1880, 400, 2020]],
    routes: [
      [[250, 1950], [1400, 1915], [1850, 1915], [3050, 1950], [3050, 1050], [3050, 150], [1650, 150], [150, 150], [150, 1950], [500, 1950]],
      [[250, 1950], [1400, 1990], [1850, 1990], [2250, 1950], [2250, 1440], [2350, 1404], [2940, 1404], [3050, 1300], [3050, 1050], [3050, 750], [2550, 750], [2550, 150], [1650, 150], [750, 150], [750, 750],
        [700, 800], [560, 950], [420, 1000], [330, 1150], [200, 1300], [150, 1400], [150, 1950], [500, 1950]],
      [[250, 1950], [1400, 1915], [1850, 1915], [3050, 1950], [3050, 1050], [3050, 750], [1950, 750], [1950, 150], [1350, 150], [1350, 1296], [240, 1296], [150, 1400], [150, 1950], [500, 1950]]
    ]
  };
  const LEVELS = [SPORTS, PUMPKIN, MAZE, BOARDWALK, AIRPORT, CITY];

  // ---------- drawing ----------
  function drawRacer(c, r, now, o = {}) {
    const fly = r.fly > 0 ? Math.min(1, r.fly / 0.3, (FLY_T + 0.5 - r.fly) / 0.3) : 0;
    if (fly > 0) {
      // the balloon, tied on and pulling up
      const bx = r.x - 10, by = r.y - 46 - Math.sin(now * 3) * 3;
      c.strokeStyle = BM.C.ink; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(r.x, r.y); c.quadraticCurveTo(r.x - 14, r.y - 20, bx, by + 14); c.stroke();
      c.fillStyle = r.fly < 0.6 && Math.sin(now * 30) > 0 ? '#FFFFFF' : '#FF4F6D';
      c.beginPath(); c.ellipse(bx, by, 12, 14, 0, 0, P * 2); c.fill();
    }
    c.save();
    c.translate(r.x, r.y);
    const air = r.air > 0 ? Math.sin((1 - r.air / HOP_T) * P) : 0;
    c.rotate(r.th + P / 2 + (r.dizzy > 0 ? Math.sin(now * 20) * 0.3 : 0));
    const s = (o.scale || 1) * (1 + air * 0.25 + fly * 0.3);
    c.scale(s, s);
    // three feet out front: left, the tied middle, right; they swing with your legs
    [[-12, r.vl, 0], [0, (r.vl + r.vr) / 2, 1], [12, r.vr, 2]].forEach(([fx, v, i]) => {
      const sw = Math.sin(r.stride + i * 2.1) * 6 * Math.min(1, Math.abs(v));
      c.fillStyle = BM.C.ink;
      c.beginPath();
      c.ellipse(fx, -R + 2 - sw, 4.5, 6.5, 0, 0, P * 2);
      c.fill();
    });
    BM.drawHalfMark(c, 0, 0, 0, R, { color: r.col[0] });
    BM.drawHalfMark(c, 1, 0, 0, R, { color: r.col[1] });
    c.fillStyle = BM.C.gold;
    c.fillRect(-3, -R + 2, 6, 6);
    c.restore();
    if (r.frozen > 0) drawItemIcon(c, 'whistle', r.x, r.y - R - 16, 0.9);
    if (r.boost > 0) {
      c.strokeStyle = 'rgba(255,255,255,0.7)';
      c.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        const a = r.th + P + (i - 1) * 0.4, d = R + 6 + ((now * 90 + i * 9) % 16);
        c.beginPath();
        c.moveTo(r.x + Math.cos(a) * d, r.y + Math.sin(a) * d);
        c.lineTo(r.x + Math.cos(a) * (d + 8), r.y + Math.sin(a) * (d + 8));
        c.stroke();
      }
    }
  }
  function drawItemIcon(c, kind, x, y, s) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    if (kind === 'juice') {
      // a carton of juice with a straw
      c.fillStyle = '#FF8C42';
      BM.rr(c, -7, -9, 14, 18, 3); c.fill();
      c.fillStyle = '#FFFFFF';
      c.fillRect(-4, -4, 8, 6);
      c.strokeStyle = '#FFFFFF'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(3, -9); c.lineTo(6, -15); c.stroke();
    } else if (kind === 'balloon') {
      c.strokeStyle = '#FFFFFF'; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(0, 4); c.quadraticCurveTo(-3, 9, 1, 14); c.stroke();
      c.fillStyle = '#FF4F6D';
      c.beginPath(); c.ellipse(0, -4, 8, 9.5, 0, 0, P * 2); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.6)';
      c.beginPath(); c.ellipse(-3, -7, 2, 3, -0.4, 0, P * 2); c.fill();
    } else if (kind === 'lasso') {
      c.strokeStyle = '#E2C28F'; c.lineWidth = 3;
      c.beginPath(); c.ellipse(2, -3, 8, 6, -0.3, 0, P * 2); c.stroke();
      c.beginPath(); c.moveTo(-5, 1); c.quadraticCurveTo(-10, 8, -4, 13); c.stroke();
    } else if (kind === 'whistle') {
      c.fillStyle = '#C9D3DD';
      c.beginPath(); c.arc(3, 2, 7, 0, P * 2); c.fill();
      c.fillRect(-10, -5, 12, 7);
      c.fillStyle = BM.C.ink;
      c.beginPath(); c.arc(3, 2, 2.5, 0, P * 2); c.fill();
    } else {
      c.fillStyle = '#FFFFFF';
      BM.rr(c, -10, -10, 20, 20, 5); c.fill();
      BM.text(c, '?', 0, 1, { size: 15, color: '#E0A800' });
    }
    c.restore();
  }
  const ROOFS = ['#E8D5B0', '#D9A79B', '#B9C7D6', '#C9D8B6', '#E6C8A0', '#C7B7D9'];
  function drawWall(c, w, kind) {
    const [x, y, ww, hh] = w;
    if (kind === 'building') {
      // a roof seen from above, with a parapet, the front wall along the bottom and plant in the middle
      const roof = ROOFS[Math.floor(hash(x, y) * ROOFS.length)];
      c.fillStyle = 'rgba(27,27,47,0.28)'; c.fillRect(x, y, ww, hh);
      c.fillStyle = roof; c.fillRect(x, y, ww, hh - 18);
      c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 6; c.strokeRect(x + 6, y + 6, ww - 12, hh - 30);
      c.fillStyle = 'rgba(255,255,255,0.65)';
      const n = Math.floor((ww - 20) / 22), x0 = x + (ww - n * 22) / 2 + 5;
      for (let k = 0; k < n; k++) c.fillRect(x0 + k * 22, y + hh - 13, 12, 8);
      const cx = x + ww / 2, cy = y + (hh - 18) / 2;
      c.fillStyle = 'rgba(27,27,47,0.18)';
      BM.rr(c, cx - 34, cy - 14, 36, 28, 4); c.fill();
      c.beginPath(); c.arc(cx + 22, cy, 14, 0, P * 2); c.fill();
    } else if (kind === 'counter') {
      c.fillStyle = '#8D99AE'; c.fillRect(x, y, ww, hh);
      c.fillStyle = '#3D5A80'; c.fillRect(x, y + hh - 10, ww, 10);
      c.fillStyle = '#E0FBFC';
      for (let k = 0; k < 3; k++) c.fillRect(x + ww * (k + 0.5) / 3 - 8, y + 12, 16, 12);
    } else if (kind === 'shop') {
      c.fillStyle = '#F4F1EA'; c.fillRect(x, y, ww, hh);
      for (let k = 0; k * 30 < ww; k++) { c.fillStyle = k % 2 ? '#FFFFFF' : '#2A9D8F'; c.fillRect(x + k * 30, y + hh - 16, Math.min(30, ww - k * 30), 16); }
      for (let k = 0; k * 30 < ww; k++) { c.fillStyle = k % 2 ? '#FFFFFF' : '#E76F51'; c.fillRect(x + k * 30, y, Math.min(30, ww - k * 30), 14); }
    } else if (kind === 'seats') {
      const along = hh > ww, n = Math.floor((along ? hh : ww) / 22), off = ((along ? hh : ww) - n * 22) / 2;
      c.fillStyle = '#3D5A80';
      for (let k = 0; k < n; k++) { if (along) BM.rr(c, x + 4, y + off + k * 22 + 2, ww - 8, 18, 5); else BM.rr(c, x + off + k * 22 + 2, y + 4, 18, hh - 8, 5); c.fill(); }
    } else if (kind === 'glass') {
      c.fillStyle = '#A9D6E5'; c.fillRect(x, y, ww, hh);
      c.fillStyle = '#6C9AB0';
      for (let k = x; k < x + ww; k += 90) c.fillRect(k, y, 6, hh);
      c.fillRect(x, y + (y ? 0 : hh - 6), ww, 6);
    } else if (kind === 'scanner') {
      c.fillStyle = '#6D6875'; c.fillRect(x, y, ww, hh);
      c.fillStyle = '#B5838D'; c.fillRect(x + 8, y + 8, ww - 16, hh - 16);
    } else {
      c.fillStyle = '#A0653A'; c.fillRect(x, y, ww, hh);
    }
  }
  // Props stand up off the ground (drawn a little side-on); r is how far they block.
  function drawProp(c, [x, y, r, kind], now) {
    if (kind === 'corn') {
      c.fillStyle = '#6E9E2E';
      c.beginPath(); c.arc(x, y, r, 0, P * 2); c.fill();
      c.strokeStyle = '#9CC34A'; c.lineWidth = 3;
      const a = hash(x, y) * P;
      c.beginPath();
      for (let k = 0; k < 3; k++) { const b = a + (k * 2 * P) / 3; c.moveTo(x, y); c.lineTo(x + Math.cos(b) * r * 0.9, y + Math.sin(b) * r * 0.9); }
      c.stroke();
      c.fillStyle = '#F2D15C';
      c.beginPath(); c.arc(x, y, 3.5, 0, P * 2); c.fill();
    } else if (kind === 'cone') {
      // a traffic cone: square foot, orange cone, white band
      c.fillStyle = '#C2410C';
      BM.rr(c, x - r, y + r * 0.2, r * 2, r * 0.6, 2); c.fill();
      const tip = y - r * 1.7, base = y + r * 0.3, half = r * 0.75;
      c.fillStyle = '#FF7A1A';
      c.beginPath(); c.moveTo(x - half, base); c.lineTo(x, tip); c.lineTo(x + half, base); c.closePath(); c.fill();
      const at = k => [half * (1 - k), base + (tip - base) * k];
      const [w1, y1] = at(0.35), [w2, y2] = at(0.6);
      c.fillStyle = '#FFFFFF';
      c.beginPath(); c.moveTo(x - w1, y1); c.lineTo(x - w2, y2); c.lineTo(x + w2, y2); c.lineTo(x + w1, y1); c.closePath(); c.fill();
    } else if (kind === 'pumpkin') {
      c.fillStyle = '#F28C28';
      c.beginPath(); c.ellipse(x, y, r, r * 0.82, 0, 0, P * 2); c.fill();
      c.strokeStyle = '#D2691E'; c.lineWidth = 2;
      c.beginPath(); c.ellipse(x, y, r * 0.45, r * 0.8, 0, 0, P * 2); c.stroke();
      c.fillStyle = '#3F7D3A';
      c.fillRect(x - 2.5, y - r * 0.82 - 6, 5, 8);
    } else if (kind === 'tree') {
      c.fillStyle = '#3FA34D';
      c.beginPath(); c.arc(x, y, r, 0, P * 2); c.fill();
      c.fillStyle = '#57BF61';
      c.beginPath(); c.arc(x - r * 0.3, y - r * 0.3, r * 0.55, 0, P * 2); c.fill();
    } else if (kind === 'scarecrow') {
      c.fillStyle = '#8E5E3A'; c.fillRect(x - 2, y - r * 1.4, 4, r * 1.8);
      c.fillStyle = '#C0392B'; BM.rr(c, x - r, y - r * 1.1, r * 2, 8, 3); c.fill();
      BM.rr(c, x - 6, y - r * 1.1, 12, r, 3); c.fill();
      c.fillStyle = '#F2D15C'; c.beginPath(); c.arc(x, y - r * 1.5, 7, 0, P * 2); c.fill();
      c.fillStyle = '#5C4033'; c.fillRect(x - 10, y - r * 1.5 - 7, 20, 4); c.fillRect(x - 5, y - r * 1.5 - 13, 10, 7);
    } else if (kind === 'tower') {
      c.fillStyle = '#8E5E3A';
      c.fillRect(x - r, y - r, r * 2, r * 2);
      c.strokeStyle = '#6B4226'; c.lineWidth = 3;
      for (let k = -r + 12; k < r; k += 12) { c.beginPath(); c.moveTo(x - r, y + k); c.lineTo(x + r, y + k); c.stroke(); }
      c.fillStyle = BM.C.ink; c.fillRect(x - 2, y - r - 30, 4, 34);
      c.fillStyle = BM.C.gold;
      c.beginPath(); c.moveTo(x + 2, y - r - 30); c.lineTo(x + 24 + Math.sin(now * 5) * 3, y - r - 23); c.lineTo(x + 2, y - r - 16); c.closePath(); c.fill();
    } else if (kind === 'umbrella') {
      for (let k = 0; k < 8; k++) {
        c.fillStyle = k % 2 ? '#FFFFFF' : '#E63946';
        c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, (k * P) / 4, ((k + 1) * P) / 4); c.closePath(); c.fill();
      }
      c.fillStyle = BM.C.ink; c.beginPath(); c.arc(x, y, 3, 0, P * 2); c.fill();
    } else if (kind === 'suitcase') {
      const col = ['#2A9D8F', '#E76F51', '#3D5A80', '#9B5DE5'][Math.floor(hash(x, y) * 4)];
      c.strokeStyle = BM.C.ink; c.lineWidth = 3;
      c.beginPath(); c.moveTo(x - 5, y - r * 0.7); c.lineTo(x - 5, y - r * 1.1); c.lineTo(x + 5, y - r * 1.1); c.lineTo(x + 5, y - r * 0.7); c.stroke();
      c.fillStyle = col; BM.rr(c, x - r, y - r * 0.7, r * 2, r * 1.5, 4); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(x - r, y - 2, r * 2, 4);
    } else if (kind === 'post') {
      c.fillStyle = '#B0B7C3'; c.beginPath(); c.arc(x, y, r, 0, P * 2); c.fill();
      c.fillStyle = '#5C6370'; c.beginPath(); c.arc(x, y, r * 0.45, 0, P * 2); c.fill();
    } else {
      c.fillStyle = '#8D99AE'; c.beginPath(); c.arc(x, y, r, 0, P * 2); c.fill();
    }
  }
  function drawHurdle(c, [x1, y1, x2, y2], style) {
    const L = Math.hypot(x2 - x1, y2 - y1);
    c.save();
    c.translate(x1, y1);
    c.rotate(Math.atan2(y2 - y1, x2 - x1));
    if (style === 'hay') {
      const n = Math.max(1, Math.round(L / 42)), w = L / n;
      for (let k = 0; k < n; k++) {
        c.fillStyle = '#E8C547'; BM.rr(c, k * w + 1, -9, w - 2, 18, 4); c.fill();
        c.strokeStyle = '#C9A227'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(k * w + w / 3, -9); c.lineTo(k * w + w / 3, 9); c.moveTo(k * w + (2 * w) / 3, -9); c.lineTo(k * w + (2 * w) / 3, 9); c.stroke();
      }
    } else if (style === 'tape') {
      c.fillStyle = '#3D5A80'; c.fillRect(0, -3, L, 6);
    } else {
      // a striped bar, red and white (or a road barrier)
      const th = style === 'barrier' ? 14 : 10;
      c.fillStyle = '#FFFFFF'; c.fillRect(0, -th / 2, L, th);
      c.fillStyle = style === 'barrier' ? '#E63946' : '#F25F5C';
      for (let k = 0; k < L; k += 16) c.fillRect(k, -th / 2, Math.min(8, L - k), th);
      c.fillStyle = style === 'barrier' ? '#FFB703' : BM.C.ink;
      c.fillRect(-3, -th / 2 - 3, 6, th + 6); c.fillRect(L - 3, -th / 2 - 3, 6, th + 6);
    }
    c.restore();
  }
  function drawMover(c, m) {
    const { x, y, w, h } = m;
    if (m.kind === 'wagon') {
      c.fillStyle = BM.C.ink;
      for (const [dx, dy] of [[10, -4], [w - 22, -4], [10, h - 4], [w - 22, h - 4]]) c.fillRect(x + dx, y + dy, 12, 8);
      c.fillStyle = '#8E5E3A'; BM.rr(c, x, y, w, h, 6); c.fill();
      c.fillStyle = '#E8C547'; BM.rr(c, x + 8, y + 8, w - 16, h - 16, 8); c.fill();
    } else if (m.kind === 'cart') {
      c.fillStyle = '#8D99AE'; BM.rr(c, x, y, w, h, 5); c.fill();
      c.fillStyle = '#E76F51'; c.fillRect(x + 8, y + 8, w - 16, h / 2 - 10);
      c.fillStyle = '#2A9D8F'; c.fillRect(x + 8, y + h / 2 + 2, w - 16, h / 2 - 10);
    } else {
      // a tram or a bus from above: roof, windows down both sides, darker ends
      c.fillStyle = m.col || '#E63946'; BM.rr(c, x, y, w, h, 12); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.75)';
      for (let k = x + 18; k < x + w - 26; k += 26) { c.fillRect(k, y + 5, 16, 8); c.fillRect(k, y + h - 13, 16, 8); }
      c.fillStyle = 'rgba(27,27,47,0.25)'; c.fillRect(x + 14, y + h / 2 - 4, w - 28, 8);
      if (m.kind === 'tram') { c.fillStyle = BM.C.ink; c.fillRect(x + w / 2 - 14, y + h / 2 - 2, 28, 4); }
    }
  }
  const ORD = ['1st', '2nd', '3rd', '4th'];

  // ---------- title card with levels ----------
  BM.scenes.threeLegsCard = BM.makeLevelCard({
    id: 'threeLegs', title: 'Three Legs', names: LEVELS.map(l => l.name),
    game: () => BM.scenes.threeLegs,
    drawBg(c) { c.fillStyle = '#9BDB6E'; c.fillRect(0, 0, BM.W, BM.H); },
    drawTeach(c, now) {
      const y = 60;
      [95, 245, 395, 545].forEach(x => BM.cardPanel(c, x, y, 136, 140));
      const demo = (x, yy, th, vl, vr) => drawRacer(c, { x, y: yy, th, vl, vr, stride: now * 12, air: 0, dizzy: 0, boost: 0, fly: 0, col: [BM.C.p1, BM.C.p2] }, now, { scale: 1.1 });
      demo(95, y + 56, -P / 2, 1, 1);
      BM.drawPlayerKey(c, 0, 'up', 79, y + 104, 22, { down: true });
      BM.drawPlayerKey(c, 1, 'up', 111, y + 104, 22, { down: true });
      BM.caption(c, 'Each runs one leg', 95, y + 130, { size: 13 });
      const k = (now * 0.8) % 1;
      demo(245, y + 56, -P / 2 + k * 1.4, 1, 0);
      BM.drawPlayerKey(c, 0, 'up', 229, y + 104, 22, { down: true });
      BM.drawPlayerKey(c, 1, 'up', 261, y + 104, 22);
      BM.caption(c, 'One alone turns', 245, y + 130, { size: 13 });
      BM.drawPlayerKey(c, 0, 'right', 379, y + 40, 22, { down: k < 0.3 });
      BM.drawPlayerKey(c, 1, 'left', 411, y + 40, 22, { down: k < 0.3 });
      BM.caption(c, 'Hop', 395, y + 64, { size: 13 });
      BM.drawPlayerKey(c, 0, 'left', 379, y + 90, 22, { down: k > 0.5 && k < 0.8 });
      BM.drawPlayerKey(c, 1, 'right', 411, y + 90, 22, { down: k > 0.5 && k < 0.8 });
      BM.caption(c, 'Use item', 395, y + 114, { size: 13 });
      BM.caption(c, 'Both at once', 395, y + 132, { size: 12 });
      [['juice', 'Sprint'], ['balloon', 'Float'], ['lasso', 'Swap'], ['whistle', 'Freeze']].forEach(([kind, word], i) => {
        const ix = 515 + (i % 2) * 60, iy = y + 34 + Math.floor(i / 2) * 58;
        c.fillStyle = 'rgba(27,27,47,0.7)';
        c.beginPath(); c.arc(ix, iy, 16, 0, P * 2); c.fill();
        drawItemIcon(c, kind, ix, iy, 1.1);
        BM.caption(c, word, ix, iy + 28, { size: 12 });
      });
      BM.caption(c, 'Race the other pairs. Pass every flag, then the line.', 320, 214, { size: 13 });
    }
  });

  // ---------- the game ----------
  BM.scenes.threeLegs = Object.assign({
    id: 'threeLegs', levelCount: LEVELS.length,
    get card() { return BM.scenes.threeLegsCard; },
    enter(arg) {
      this.handle = A.play(BM.songs.race);
      this.initPause();
      this.startLevel(arg && arg.level != null ? arg.level : 0);
    },
    exit() { this.endPause(); A.stop(); },
    onAudio() { if (!this.handle) this.handle = A.play(BM.songs.race); },

    loadLevel(i) {
      const lv = LEVELS[i];
      this.lv = lv;
      this.laps = lv.laps || 1;
      // a course round and back to the line has to cross it the right way; elsewhere any way will do
      this.loop = !!lv.laps;
      this.gates = lv.gates;
      this.segs = [];
      for (const t of lv.track) for (let k = 0; k < t.pts.length - 1; k++) this.segs.push([...t.pts[k], ...t.pts[k + 1], t.w / 2]);
      // props sorted into buckets so collisions only look nearby
      this.props = lv.props || [];
      this.buckets = new Map();
      for (const p of this.props) {
        const k0 = Math.floor((p[0] - p[2]) / 120), k1 = Math.floor((p[0] + p[2]) / 120), j0 = Math.floor((p[1] - p[2]) / 120), j1 = Math.floor((p[1] + p[2]) / 120);
        for (let kx = k0; kx <= k1; kx++) for (let ky = j0; ky <= j1; ky++) { const key = kx + ky * 1000; if (!this.buckets.has(key)) this.buckets.set(key, []); this.buckets.get(key).push(p); }
      }
      this.buildFields();
      const [sx, sy, sth] = lv.start;
      // four pairs side by side across the wide start
      const sideX = Math.cos(sth + P / 2), sideY = Math.sin(sth + P / 2);
      const mk = (k, col, ai) => ({ x: sx + sideX * (k - 1.5) * (lv.spread || 52), y: sy + sideY * (k - 1.5) * (lv.spread || 52), th: sth, vl: 0, vr: 0, stride: 0, air: 0, hopT: -9, dizzy: 0, frozen: 0, boost: 0, fly: 0, item: null,
        lap: 0, gi: 0, done: false, place: 0, col, ai, prog: 0, rank: 0, bumpT: -9 });
      this.racers = [mk(1, [BM.C.p1, BM.C.p2], null)];
      [0, 2, 3].forEach((slot, k) => this.racers.push(mk(slot, RIVALS[k], { route: k % lv.routes.length, wi: 1, skill: [0.84, 0.9, 0.96][k], stuck: 0, stucks: 0, lost: 0, lastT: 0 })));
      this.me = this.racers[0];
      this.boxes = (lv.items || []).map(([x, y]) => ({ x, y, back: 0 }));
      this.ropes = [];
      this.rings = [];
      this.movers = (lv.movers || []).map(m => Object.assign({ dir: 1, x: m.a[0], y: m.a[1] }, m, { k: m.k || 0 }));
      this.pend = { hop: [null, null], use: [null, null] };
      this.go = 3.2;
      this.beeped = 4;
      this.finishedN = 0;
      this.endT = -1;
      this.lateT = 0;
      this.trips = 0;
      this.standing = 1;
      this.banner = null;
      this.mini = null;
      this.cam = { x: 0, y: 0 };
      for (const r of this.racers) r.prog = this.progressOf(r);
      this.followCam(1);
    },

    // ---- the distance to each flag round the course, for working out who's ahead ----
    solidAt(x, y, pad) {
      if ((this.lv.walls || []).some(w => inRect(x, y, w, pad))) return true;
      return this.propsNear(x, y).some(p => Math.hypot(x - p[0], y - p[1]) < p[2] + pad);
    },
    propsNear(x, y) {
      const kx = Math.floor(x / 120), ky = Math.floor(y / 120), out = [];
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = this.buckets.get(kx + a + (ky + b) * 1000); if (l) for (const p of l) if (!out.includes(p)) out.push(p); }
      return out;
    },
    buildFields() {
      const lv = this.lv, cols = Math.ceil(lv.w / CELL), rows = Math.ceil(lv.h / CELL), blocked = new Uint8Array(cols * rows), cost = new Float64Array(cols * rows);
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const x = (i + 0.5) * CELL, y = (j + 0.5) * CELL;
        if (this.solidAt(x, y, R - 4)) blocked[j * cols + i] = 1;
        // slow ground counts as further, so this is really time at a run
        cost[j * cols + i] = 1 / this.speedOf(this.surface(x, y));
      }
      this.grid = { cols, rows, blocked, cost };
      this.fields = this.gates.map((g, k) => this.flood(g, this.loop && k === this.gates.length - 1));
      // how far from the start to each flag in turn, so progress is one number
      const at = (k, x, y) => this.fieldAt(this.fields[k], x, y);
      this.cum = [];
      this.gates.forEach((g, k) => this.cum.push(k ? this.cum[k - 1] + at(k, (this.gates[k - 1][0] + this.gates[k - 1][2]) / 2, (this.gates[k - 1][1] + this.gates[k - 1][3]) / 2) : at(0, lv.start[0], lv.start[1])));
      this.lapLen = this.cum[this.cum.length - 1];
    },
    // Distance to the line g from everywhere; one-sided: only from the side you have to come from.
    flood(g, oneSided) {
      const { cols, rows, cost } = this.grid, D = new Float64Array(cols * rows).fill(Infinity);
      const side = (x, y) => Math.sign((g[2] - g[0]) * (y - g[1]) - (g[3] - g[1]) * (x - g[0]));
      let blocked = this.grid.blocked;
      if (oneSided) {
        blocked = blocked.slice();
        for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
          const x = (i + 0.5) * CELL, y = (j + 0.5) * CELL;
          if (side(x, y) <= 0 && segDist(x, y, g[0], g[1], g[2], g[3]) < CELL * 1.6) blocked[j * cols + i] = 1;
        }
      }
      const hd = [], hi = [];
      const push = (d, i) => {
        let k = hd.length; hd.push(d); hi.push(i);
        while (k > 0) { const p = (k - 1) >> 1; if (hd[p] <= d) break; hd[k] = hd[p]; hi[k] = hi[p]; k = p; }
        hd[k] = d; hi[k] = i;
      };
      const pop = () => {
        const d0 = hd[0], i0 = hi[0], d = hd.pop(), i = hi.pop();
        if (hd.length) {
          let k = 0;
          for (;;) {
            let m = 2 * k + 1;
            if (m >= hd.length) break;
            if (m + 1 < hd.length && hd[m + 1] < hd[m]) m++;
            if (hd[m] >= d) break;
            hd[k] = hd[m]; hi[k] = hi[m]; k = m;
          }
          hd[k] = d; hi[k] = i;
        }
        return [d0, i0];
      };
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const idx = j * cols + i;
        const x = (i + 0.5) * CELL, y = (j + 0.5) * CELL;
        if (!blocked[idx] && segDist(x, y, g[0], g[1], g[2], g[3]) < CELL * (oneSided ? 1.6 : 0.8) && (!oneSided || side(x, y) > 0)) { D[idx] = 0; push(0, idx); }
      }
      while (hd.length) {
        const [d, idx] = pop();
        if (d > D[idx]) continue;
        const i = idx % cols, j = (idx - i) / cols;
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
          if (!a && !b) continue;
          const ni = i + a, nj = j + b;
          if (ni < 0 || nj < 0 || ni >= cols || nj >= rows) continue;
          const n = nj * cols + ni;
          if (blocked[n] || (a && b && (blocked[j * cols + ni] || blocked[nj * cols + i]))) continue;
          const nd = d + (a && b ? CELL * 1.414 : CELL) * (cost[idx] + cost[n]) / 2;
          if (nd < D[n]) { D[n] = nd; push(nd, n); }
        }
      }
      return D;
    },
    fieldAt(F, x, y) {
      const { cols, rows } = this.grid, i = BM.clamp(Math.floor(x / CELL), 0, cols - 1), j = BM.clamp(Math.floor(y / CELL), 0, rows - 1);
      if (Number.isFinite(F[j * cols + i])) return F[j * cols + i];
      let best = Infinity;
      for (let rr = 1; rr <= 4 && !Number.isFinite(best); rr++) for (let a = -rr; a <= rr; a++) for (let b = -rr; b <= rr; b++) {
        const ni = i + a, nj = j + b;
        if (ni < 0 || nj < 0 || ni >= cols || nj >= rows) continue;
        const v = F[nj * cols + ni] + Math.hypot(a, b) * CELL;
        if (v < best) best = v;
      }
      return Number.isFinite(best) ? best : 1e5;
    },
    progressOf(r) {
      return r.lap * this.lapLen + this.cum[r.gi] - this.fieldAt(this.fields[r.gi], r.x, r.y);
    },

    // What's underfoot.
    surface(x, y) {
      const lv = this.lv;
      if ((lv.water || []).some(w => inShape(x, y, w))) return 'water';
      for (const p of lv.patches || []) if (inShape(x, y, p)) return p[p.length - 1];
      for (const [ax, ay, bx, by, hw] of this.segs) if (segDist(x, y, ax, ay, bx, by) < hw) return 'track';
      return lv.ground || 'grass';
    },
    speedOf(s) { return { track: 1, dirt: 1, floor: 1, grass: 0.62, sand: 0.58, mud: 0.42, water: 0.3 }[s]; },

    // Push a racer out of walls, props and wagons; the way it was pushed, or null.
    collide(r) {
      const lv = this.lv, x0 = r.x, y0 = r.y;
      let hit = false;
      for (const w of (lv.walls || []).concat(this.movers.map(m => [m.x, m.y, m.w, m.h]))) {
        const cx = BM.clamp(r.x, w[0], w[0] + w[2]), cy = BM.clamp(r.y, w[1], w[1] + w[3]);
        const dx = r.x - cx, dy = r.y - cy, d = Math.hypot(dx, dy);
        if (d >= R) continue;
        hit = true;
        if (d > 1e-3) { r.x += (dx / d) * (R - d); r.y += (dy / d) * (R - d); }
        else {
          const opts = [[-1, 0, r.x - w[0]], [1, 0, w[0] + w[2] - r.x], [0, -1, r.y - w[1]], [0, 1, w[1] + w[3] - r.y]].sort((a, b) => a[2] - b[2]);
          r.x += opts[0][0] * (opts[0][2] + R); r.y += opts[0][1] * (opts[0][2] + R);
        }
      }
      for (const [x, y, rr] of this.propsNear(r.x, r.y)) {
        const dx = r.x - x, dy = r.y - y, d = Math.hypot(dx, dy);
        if (d < rr + R && d > 1e-3) { r.x = x + (dx / d) * (rr + R); r.y = y + (dy / d) * (rr + R); hit = true; }
      }
      r.x = BM.clamp(r.x, R, lv.w - R);
      r.y = BM.clamp(r.y, R, lv.h - R);
      const px = r.x - x0, py = r.y - y0, L = Math.hypot(px, py);
      return hit ? (L > 1e-6 ? [px / L, py / L] : [0, 0]) : null;
    },
    overlapping(r) {
      const lv = this.lv;
      return (lv.walls || []).some(w => inRect(r.x, r.y, w, R - 2)) || this.propsNear(r.x, r.y).some(p => Math.hypot(r.x - p[0], r.y - p[1]) < p[2] + R - 2);
    },

    // One racer's step from its two leg commands (1 forward, -0.6 back, 0 still).
    stepRacer(r, tl, tr, dt, now) {
      if (r.dizzy > 0) { r.dizzy -= dt; tl = tr = 0; }
      if (r.frozen > 0) { r.frozen -= dt; tl = tr = 0; }
      r.vl += BM.clamp(tl - r.vl, -ACC * dt, ACC * dt);
      r.vr += BM.clamp(tr - r.vr, -ACC * dt, ACC * dt);
      r.air = Math.max(0, r.air - dt);
      r.boost = Math.max(0, r.boost - dt);
      if (r.fly > 0) {
        r.fly -= dt;
        // don't come down on top of something: float on until it's clear
        if (r.fly <= 0 && this.overlapping(r) && (r.flyOver = (r.flyOver || 0) + dt) < 2) r.fly = 0.02;
        if (r.fly <= 0) r.flyOver = 0;
      }
      const flying = r.fly > 0, up = flying || r.air > 0;
      const surf = this.surface(r.x, r.y);
      const k = flying ? 0.95 : r.air > 0 ? Math.max(0.85, this.speedOf(surf)) : this.speedOf(surf);
      const top = TOP * k * (r.boost > 0 ? 1.5 : 1);
      const fwd = ((r.vl + r.vr) / 2) * top, turn = (r.vl - r.vr) * TURN;
      r.th += turn * dt;
      const ox = r.x, oy = r.y;
      r.x += Math.cos(r.th) * fwd * dt;
      r.y += Math.sin(r.th) * fwd * dt;
      if (!up) for (const [x, y, w, h, a, spd] of this.lv.conveyors || []) if (inRect(r.x, r.y, [x, y, w, h])) { r.x += Math.cos(a) * spd * dt; r.y += Math.sin(a) * spd * dt; }
      r.stride += (Math.abs(r.vl) + Math.abs(r.vr)) * dt * 9;
      let push = null;
      if (flying) { r.x = BM.clamp(r.x, R, this.lv.w - R); r.y = BM.clamp(r.y, R, this.lv.h - R); }
      else if ((push = this.collide(r))) {
        // running into it slows you; brushing along it hardly does, and you can still turn away
        const into = Math.max(0, -(Math.cos(r.th) * push[0] + Math.sin(r.th) * push[1]));
        const avg = ((r.vl + r.vr) / 2) * (1 - 0.35 * into), half = (r.vl - r.vr) / 2;
        r.vl = avg + half; r.vr = avg - half;
        if (r === this.me && now - r.bumpT > 0.4) A.noiseHit(A.ctx.currentTime, 0.06, { vol: 0.15, type: 'lowpass', freq: 600, bus: 'sfx' });
        r.bumpT = now;
      }
      // hurdles trip you unless you're in the air
      if (!up && r.dizzy <= 0) for (const h of this.lv.hurdles || []) if (segDist(r.x, r.y, h[0], h[1], h[2], h[3]) < 12) {
        r.dizzy = 0.8; r.vl = r.vr = 0;
        r.x = ox - Math.cos(r.th) * 18; r.y = oy - Math.sin(r.th) * 18;
        if (r === this.me) { this.trips++; A.tone(A.ctx.currentTime, 260, 0.3, { type: 'sine', vol: 0.25, glide: 100, bus: 'sfx' }); }
        break;
      }
      if (!up) for (const [px, py] of this.lv.pads || []) if (Math.hypot(r.x - px, r.y - py) < 28 && r.boost < 0.9) {
        r.boost = 1.2;
        if (r === this.me) A.tone(A.ctx.currentTime, 500, 0.25, { type: 'square', vol: 0.06, glide: 1200, bus: 'sfx', filter: 2600 });
      }
      if (!flying) for (const b of this.boxes) if (b.back <= 0 && !r.item && Math.hypot(r.x - b.x, r.y - b.y) < 28) {
        r.item = this.draw1(ODDS[r.rank] || ODDS[3]);
        b.back = 4;
        if (r === this.me) [80, 84, 87].forEach((m, i) => A.pluck(A.ctx.currentTime + i * 0.04, m, 0.15, 0.08, 'triangle', 'sfx'));
      }
      // the flags in order, then the line
      const n = this.gates.length, g = this.gates[r.gi], side = cross(ox, oy, r.x, r.y, g);
      if (side && !r.done && (r.gi < n - 1 || !this.loop || side === -1)) {
        r.gi++;
        if (r.gi >= n) {
          r.lap++;
          r.gi = 0;
          if (r.lap >= this.laps) this.finish1(r, now);
          else if (r === this.me) {
            this.banner = { text: r.lap === this.laps - 1 ? 'Final lap' : 'Lap ' + (r.lap + 1), t: now };
            [72, 76, 79].forEach((m, i) => A.pluck(A.ctx.currentTime + i * 0.07, m, 0.3, 0.12, 'triangle', 'sfx'));
          }
        } else if (r === this.me) A.pluck(A.ctx.currentTime, 79, 0.3, 0.12, 'triangle', 'sfx');
      }
    },
    draw1(odds) {
      let x = Math.random();
      for (const [k, p] of Object.entries(odds)) { x -= p; if (x <= 0) return k; }
      return 'juice';
    },

    hop(r, now) {
      if (r.air > 0 || r.fly > 0 || r.dizzy > 0 || r.frozen > 0 || now - r.hopT < HOP_GAP) return;
      r.air = HOP_T;
      r.hopT = now;
      if (r === this.me) A.tone(A.ctx.currentTime, 380, 0.16, { type: 'square', vol: 0.05, glide: 640, bus: 'sfx', filter: 2000 });
    },
    // The pair just ahead of r, if it's near enough to rope.
    lassoTarget(r) {
      let best = null;
      for (const o of this.racers) if (o !== r && !o.done && o.prog > r.prog && (!best || o.prog < best.prog)) best = o;
      return best && Math.hypot(best.x - r.x, best.y - r.y) < LASSO_RANGE ? best : null;
    },
    use(r, now) {
      if (!r.item || r.frozen > 0) return;
      const t = A.ctx.currentTime, mine = r === this.me;
      if (r.item === 'juice') { r.boost = SPRINT_T; if (mine) A.tone(t, 600, 0.2, { type: 'triangle', vol: 0.2, glide: 1200, bus: 'sfx' }); }
      else if (r.item === 'balloon') { r.fly = FLY_T; r.air = 0; if (mine) A.tone(t, 300, 0.5, { type: 'sine', vol: 0.2, glide: 900, bus: 'sfx' }); }
      else if (r.item === 'lasso') {
        const o = this.lassoTarget(r);
        if (o) {
          // swap places (and whereabouts on the course) with them
          this.ropes.push({ ax: r.x, ay: r.y, bx: o.x, by: o.y, t: now });
          for (const key of ['x', 'y', 'th', 'gi', 'lap', 'prog']) { const v = r[key]; r[key] = o[key]; o[key] = v; }
          r.vl = r.vr = o.vl = o.vr = 0;
          o.dizzy = Math.max(o.dizzy, 0.5);
          for (const q of [r, o]) if (q.ai) q.ai.lost = 1.2;
          if (mine || o === this.me) A.tone(t, 900, 0.25, { type: 'triangle', vol: 0.2, glide: 300, bus: 'sfx' });
        } else if (mine) A.tone(t, 200, 0.2, { type: 'sine', vol: 0.15, bus: 'sfx' });
      } else if (r.item === 'whistle') {
        for (const o of this.racers) if (o !== r && !o.done) { o.frozen = FREEZE_T; o.vl = o.vr = 0; }
        this.rings.push({ x: r.x, y: r.y, t: now });
        [0, 0.12, 0.24].forEach(d => A.tone(t + d, 2100, 0.09, { type: 'square', vol: 0.05, bus: 'sfx', filter: 3000 }));
      }
      r.item = null;
    },

    finish1(r, now) {
      if (r.done) return;
      r.done = true;
      r.place = ++this.finishedN;
      if (r === this.me) {
        this.endT = now + 2;
        const t = A.ctx.currentTime;
        (r.place === 1 ? [72, 76, 79, 84] : [67, 71, 74]).forEach((m, i) => A.pluck(t + i * 0.08, m, 0.35, 0.12, 'triangle', 'sfx'));
      }
    },

    // Steering for a pair following a route: shared by the rivals (and the test bot).
    steer(r, route, dt, now, skill) {
      const ai = r.ai;
      let tgt = route[ai.wi];
      if (Math.hypot(tgt[0] - r.x, tgt[1] - r.y) < 70) {
        ai.wi++;
        if (ai.wi >= route.length) {
          ai.wi = this.laps > 1 ? 1 : route.length - 1;
          // at the end of the way round but not over the line (floated in some other way): find it
          if (this.laps === 1 && !r.done && !(ai.lost > 0)) ai.lost = 1.5;
        }
        tgt = route[ai.wi];
      }
      // lost (knocked off the way round, or swapped somewhere new): head down the course instead
      if (ai.lost > 0) {
        ai.lost -= dt;
        const F = this.fields[r.gi], here = this.fieldAt(F, r.x, r.y);
        let bx = 0, by = 0, best = here;
        for (const reach of [50, 100]) {
          for (let a = 0; a < 16; a++) {
            const ang = (a * P) / 8, x = r.x + Math.cos(ang) * reach, y = r.y + Math.sin(ang) * reach;
            if (!this.lineClear(r.x, r.y, x, y)) continue;
            const v = this.fieldAt(F, x, y);
            if (v < best) { best = v; bx = Math.cos(ang); by = Math.sin(ang); }
          }
          if (bx || by) break;
        }
        if (bx || by) tgt = [r.x + bx * 50, r.y + by * 50];
        if (ai.lost <= 0) {
          this.resync(r, route);
          // the route's out of sight from here: keep following the course a while longer
          if (!this.lineClear(r.x, r.y, route[ai.wi][0], route[ai.wi][1])) ai.lost = 0.8;
        }
      } else if (now - (ai.seeT || 0) > 0.5) {
        // can't see where we're heading for a second (flown over something, or swapped): get lost
        ai.seeT = now;
        ai.blind = this.lineClear(r.x, r.y, tgt[0], tgt[1]) ? 0 : (ai.blind || 0) + 1;
        if (ai.blind >= 2) { ai.blind = 0; ai.lost = 1.2; }
      }
      const d = wrap(Math.atan2(tgt[1] - r.y, tgt[0] - r.x) - r.th);
      const turn = BM.clamp(d * 1.6, -1, 1), base = skill * (Math.abs(d) > 1.2 ? 0.3 : 1);
      // hop anything trippy or wet just ahead (looking at a few points, so one right in front counts)
      const near = [16, 28, 40].some(dd => {
        const ax = r.x + Math.cos(r.th) * dd, ay = r.y + Math.sin(r.th) * dd;
        return (this.lv.hurdles || []).some(h => segDist(ax, ay, h[0], h[1], h[2], h[3]) < 14) || (this.lv.water || []).some(w => inShape(ax, ay, w) && shapeSize(w) < 300);
      });
      if (near) this.hop(r, now);
      // stuck against something: back off and turn
      if (!ai.lastT) { ai.lastT = now; ai.lastX = r.x; ai.lastY = r.y; }
      if (now - ai.lastT > 1.5) {
        if (Math.hypot(r.x - ai.lastX, r.y - ai.lastY) < 30 && r.dizzy <= 0 && r.frozen <= 0) {
          ai.stuck = 0.6;
          // stuck again and again: find the way by the course itself for a bit
          if (++ai.stucks >= 3) { ai.stucks = 0; ai.lost = 1.6; }
        } else ai.stucks = 0;
        ai.lastX = r.x; ai.lastY = r.y; ai.lastT = now;
      }
      if (ai.stuck > 0) { ai.stuck -= dt; return [-0.6, 0.6]; }
      return [BM.clamp(base + turn * 0.6, -0.6, 1), BM.clamp(base - turn * 0.6, -0.6, 1), d];
    },
    // Nothing solid on the way from one point to another?
    lineClear(x0, y0, x1, y1) {
      const { cols, rows, blocked } = this.grid, n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 15);
      for (let k = 1; k <= n; k++) {
        const x = x0 + ((x1 - x0) * k) / n, y = y0 + ((y1 - y0) * k) / n, i = Math.floor(x / CELL), j = Math.floor(y / CELL);
        if (i < 0 || j < 0 || i >= cols || j >= rows || blocked[j * cols + i]) return false;
      }
      return true;
    },
    // Pick up the route again: aim for the end of the stretch of it nearest where we are now.
    resync(r, route) {
      const F = this.fields[r.gi], here = this.fieldAt(F, r.x, r.y);
      let best = 1e9, bi = r.ai.wi;
      for (let k = 1; k < route.length; k++) {
        if (this.fieldAt(F, route[k][0], route[k][1]) > here + 40) continue;
        const d = segDist(r.x, r.y, route[k - 1][0], route[k - 1][1], route[k][0], route[k][1]);
        if (d < best) { best = d; bi = k; }
      }
      r.ai.wi = bi;
    },
    driveAI(r, dt, now) {
      // a little slower when well ahead of you, a little quicker when well behind
      const lead = r.prog - this.me.prog, band = BM.clamp(1 - lead / 3000, 0.85, 1.08);
      const out = this.steer(r, this.lv.routes[r.ai.route], dt, now, r.ai.skill * band);
      const d = out[2] || 0;
      if (r.item && !r.ai.useT) r.ai.useT = now + 0.6 + Math.random() * 1.5;
      if (r.item && now > r.ai.useT) {
        const ok = r.item === 'lasso' ? !!this.lassoTarget(r) : r.item === 'whistle' ? true : Math.abs(d) < 0.25;
        if (ok) { this.use(r, now); r.ai.useT = 0; }
      }
      return out;
    },

    update(dt, events) {
      const now = BM.perf();
      if (this.updatePaused(events, now)) return;
      if (this.commonInput(events)) return;
      dt = Math.min(dt, 1 / 30);
      if (this.go > 0) {
        this.go -= dt;
        const n = Math.ceil(this.go);
        if (n < this.beeped && n >= 0) { this.beeped = n; A.tone(A.ctx.currentTime, n === 0 ? 880 : 440, 0.2, { type: 'square', vol: 0.08, bus: 'sfx', filter: 2400 }); }
        this.followCam(dt);
        return;
      }
      if (!this.stepFlow(dt)) return;
      const me = this.me, held = BM.input.held;

      // hop and use need both of you within a moment of each other
      for (const e of events) {
        if (e.type !== 'press' || me.done) continue;
        const kind = e.dir === BM.towardKey(e.p) ? 'hop' : e.dir === BM.awayKey(e.p) ? 'use' : null;
        if (!kind) continue;
        const pd = this.pend[kind], o = pd[1 - e.p];
        if (o != null && e.perf - o <= WIN) { pd[0] = pd[1] = null; if (kind === 'hop') this.hop(me, now); else this.use(me, now); }
        else pd[e.p] = e.perf;
      }
      for (const kind of ['hop', 'use']) for (const p of [0, 1]) if (this.pend[kind][p] != null && now - this.pend[kind][p] > WIN + 0.05) this.pend[kind][p] = null;

      const leg = h => (h.has('up') ? 1 : 0) - (h.has('down') ? 0.6 : 0);
      if (this.botDrive) { const [tl, tr] = this.botDrive(me, dt, now); this.stepRacer(me, tl, tr, dt, now); }
      else this.stepRacer(me, me.done ? 0.4 : leg(held[0]), me.done ? 0.4 : leg(held[1]), dt, now);
      for (const r of this.racers) {
        if (r === me) continue;
        if (r.done) { this.stepRacer(r, 0.3, 0.3, dt, now); continue; }
        const [tl, tr] = this.driveAI(r, dt, now);
        this.stepRacer(r, tl, tr, dt, now);
      }
      // pairs bump each other apart
      for (let a = 0; a < this.racers.length; a++) for (let b = a + 1; b < this.racers.length; b++) {
        const p = this.racers[a], q = this.racers[b], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
        if (d < R * 2 && d > 1e-3 && !(p.air > 0 || q.air > 0 || p.fly > 0 || q.fly > 0)) {
          const m = (R * 2 - d) / 2, nx = dx / d, ny = dy / d;
          p.x -= nx * m; p.y -= ny * m; q.x += nx * m; q.y += ny * m;
        }
      }
      for (const m of this.movers) {
        const len = Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1]) || 1;
        m.k += (m.dir * m.speed * dt) / len;
        if (m.k >= 1) { m.k = 1; m.dir = -1; }
        if (m.k <= 0) { m.k = 0; m.dir = 1; }
        m.x = BM.lerp(m.a[0], m.b[0], m.k); m.y = BM.lerp(m.a[1], m.b[1], m.k);
      }
      for (const b of this.boxes) b.back -= dt;
      this.ropes = this.ropes.filter(o => now - o.t < 0.5);
      this.rings = this.rings.filter(o => now - o.t < 0.6);
      for (const r of this.racers) r.prog = r.done ? 1e9 - r.place : this.progressOf(r);
      const order = this.racers.slice().sort((a, b) => b.prog - a.prog);
      order.forEach((r, k) => { r.rank = k; });
      this.standing = me.rank;

      // everyone else is home and you're nowhere near: call it
      if (!me.done && this.finishedN >= 3) { this.lateT += dt; if (this.lateT > 20) this.finish1(me, now); }
      if (this.endT > 0 && now >= this.endT && this.clearT < 0) this.clearLevel();
      this.followCam(dt);
    },
    followCam(dt) {
      const vw = BM.W / ZOOM, vh = BM.H / ZOOM, lv = this.lv, me = this.me;
      const tx = BM.clamp(me.x + Math.cos(me.th) * 110 - vw / 2, 0, Math.max(0, lv.w - vw)), ty = BM.clamp(me.y + Math.sin(me.th) * 70 - vh / 2, 0, Math.max(0, lv.h - vh));
      const k = 1 - Math.pow(0.03, dt);
      this.cam.x = BM.lerp(this.cam.x, tx, k);
      this.cam.y = BM.lerp(this.cam.y, ty, k);
    },

    finish() {
      const place = this.me.place || 4;
      this.toResults([1, 0.8, 0.62, 0.35][place - 1], [{ icon: 'flag', text: ORD[place - 1] }, { icon: 'time', text: BM.fmtTime(this.time) }]);
    },

    // ---- drawing ----
    drawGates(c, now) {
      const n = this.gates.length, next = this.me.done ? -1 : this.me.gi;
      this.gates.forEach((g, k) => {
        const [x1, y1, x2, y2] = g, hot = k === next;
        if (k === n - 1) {
          // the line: a chequered band
          const L = Math.hypot(x2 - x1, y2 - y1), m = Math.ceil(L / 16);
          c.save();
          c.translate(x1, y1);
          c.rotate(Math.atan2(y2 - y1, x2 - x1));
          for (let i = 0; i < m; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? BM.C.ink : '#FFFFFF'; c.fillRect(i * 16, (j - 1) * 16, Math.min(16, L - i * 16), 16); }
          c.restore();
        } else {
          c.strokeStyle = hot ? BM.C.gold : 'rgba(255,255,255,0.55)';
          c.lineWidth = hot ? 6 : 3;
          c.setLineDash([14, 10]);
          c.lineDashOffset = hot ? -now * 40 : 0;
          c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
          c.setLineDash([]);
        }
        // a flag at each end, numbered in the order you pass them
        for (const [fx, fy] of [[x1, y1], [x2, y2]]) {
          c.fillStyle = BM.C.ink;
          c.fillRect(fx - 2, fy - 34, 4, 36);
          c.fillStyle = hot && k < n - 1 ? BM.C.gold : '#FFFFFF';
          const wv = Math.sin(now * 6 + fx) * 3;
          c.beginPath(); c.moveTo(fx + 2, fy - 34); c.lineTo(fx + 26, fy - 27 + wv); c.lineTo(fx + 2, fy - 18); c.closePath(); c.fill();
          if (k < n - 1) BM.text(c, String(k + 1), fx + 11, fy - 26, { size: 11, color: BM.C.ink });
        }
      });
      if (this.lv.startLine) {
        const s = this.lv.startLine;
        c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 8;
        c.beginPath(); c.moveTo(s[0], s[1]); c.lineTo(s[2], s[3]); c.stroke();
      }
    },
    drawWorld(c, now) {
      const lv = this.lv, th = lv.theme;
      const vx0 = this.cam.x - 80, vy0 = this.cam.y - 80, vx1 = this.cam.x + BM.W / ZOOM + 80, vy1 = this.cam.y + BM.H / ZOOM + 80;
      const seen = (x, y, r) => x + r > vx0 && x - r < vx1 && y + r > vy0 && y - r < vy1;
      if (th.dots) {
        c.fillStyle = th.dots;
        const x0 = Math.max(20, 20 + Math.floor((vx0 - 20) / 140) * 140), y0 = Math.max(0, Math.floor(vy0 / 140) * 140);
        for (let x = x0; x < Math.min(lv.w, vx1); x += 70) for (let y = y0 + ((x - 20) % 140 ? 30 : 65); y < Math.min(lv.h, vy1); y += 70) c.fillRect(x, y, 5, 5);
      }
      for (const p of lv.patches || []) {
        const kind = p[p.length - 1];
        c.fillStyle = { mud: '#8B6A4A', sand: '#F3DFA2', grass: '#8CCF62' }[kind];
        if (typeof p[3] === 'number') { BM.rr(c, p[0], p[1], p[2], p[3], kind === 'grass' ? 0 : 16); c.fill(); }
        else { c.beginPath(); c.arc(p[0], p[1], p[2], 0, P * 2); c.fill(); }
        if (kind === 'mud') {
          c.fillStyle = '#7A5A3C';
          const [cx, cy, s] = typeof p[3] === 'number' ? [p[0] + p[2] / 2, p[1] + p[3] / 2, Math.min(p[2], p[3]) / 2] : [p[0], p[1], p[2]];
          for (const [dx, dy] of [[-0.4, -0.2], [0.3, 0.25], [0.1, -0.45]]) { c.beginPath(); c.arc(cx + dx * s, cy + dy * s, s * 0.18, 0, P * 2); c.fill(); }
        }
      }
      for (const d of lv.decor || []) {
        if (d.kind === 'pitch') {
          c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 4;
          c.strokeRect(d.x, d.y, d.w, d.h);
          c.beginPath(); c.moveTo(d.x + d.w / 2, d.y); c.lineTo(d.x + d.w / 2, d.y + d.h); c.stroke();
          c.beginPath(); c.arc(d.x + d.w / 2, d.y + d.h / 2, 60, 0, P * 2); c.stroke();
          c.strokeRect(d.x, d.y + d.h / 2 - 90, 90, 180); c.strokeRect(d.x + d.w - 90, d.y + d.h / 2 - 90, 90, 180);
        }
      }
      for (const t of lv.track) {
        c.strokeStyle = t.path ? '#D9C9A3' : th.track;
        c.lineWidth = t.w;
        c.lineCap = th.street && !t.path ? 'butt' : 'round';
        c.lineJoin = 'round';
        c.beginPath();
        t.pts.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y)));
        c.stroke();
        c.lineCap = 'round';
        if (th.planks) {
          c.strokeStyle = 'rgba(80,50,30,0.35)'; c.lineWidth = 2;
          for (let k = 1; k < t.pts.length; k++) {
            const [ax, ay] = t.pts[k - 1], [bx, by] = t.pts[k], L = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / L, ny = (bx - ax) / L;
            for (let s = 0; s < L; s += 16) { const x = ax + ((bx - ax) * s) / L, y = ay + ((by - ay) * s) / L; if (!seen(x, y, 60)) continue; c.beginPath(); c.moveTo(x - nx * t.w / 2, y - ny * t.w / 2); c.lineTo(x + nx * t.w / 2, y + ny * t.w / 2); c.stroke(); }
          }
        }
        if (th.lanes && t.w > 100) {
          c.strokeStyle = th.lanes;
          c.lineWidth = 2;
          for (const off of [-t.w / 4, t.w / 4]) {
            c.beginPath();
            t.pts.forEach(([x, y], k) => {
              const [nx0, ny0] = t.pts[Math.min(k + 1, t.pts.length - 1)], [px0, py0] = t.pts[Math.max(k - 1, 0)];
              const dx = nx0 - px0, dy = ny0 - py0, L = Math.hypot(dx, dy) || 1;
              const X = x - (dy / L) * off, Y = y + (dx / L) * off;
              if (k) c.lineTo(X, Y); else c.moveTo(X, Y);
            });
            c.stroke();
          }
        }
      }
      if (th.street) {
        // the middle line down each street
        c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 4; c.setLineDash([26, 22]);
        for (const t of lv.track) if (!t.path) { c.beginPath(); t.pts.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }
        c.setLineDash([]);
      }
      for (const d of lv.decor || []) {
        if (d.kind === 'rails') { c.strokeStyle = '#8D99AE'; c.lineWidth = 3; c.beginPath(); d.pts.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }
      }
      for (const w of lv.water || []) {
        c.fillStyle = th.water;
        if (typeof w[3] === 'number') { BM.rr(c, w[0], w[1], w[2], w[3], 12); c.fill(); }
        else { c.beginPath(); c.arc(w[0], w[1], w[2], 0, P * 2); c.fill(); }
        c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 2;
        const [x0, y0, ww, hh] = typeof w[3] === 'number' ? w : [w[0] - w[2] * 0.7, w[1] - w[2] * 0.7, w[2] * 1.4, w[2] * 1.4];
        const lx0 = Math.max(x0 + 8, vx0), lx1 = Math.min(x0 + ww - 8, vx1);
        if (lx1 > lx0) for (let yy = y0 + 10; yy < y0 + hh - 4; yy += 16) { c.beginPath(); c.moveTo(lx0, yy + Math.sin(now * 2 + yy) * 2); c.lineTo(lx1, yy + Math.sin(now * 2 + yy + 1) * 2); c.stroke(); }
      }
      for (const [x, y, w, h, a] of lv.conveyors || []) {
        c.fillStyle = '#4A4E69'; c.fillRect(x, y, w, h);
        c.fillStyle = '#9A8C98';
        const along = Math.abs(Math.cos(a)) > 0.5;
        if (along) { c.fillRect(x, y, w, 5); c.fillRect(x, y + h - 5, w, 5); } else { c.fillRect(x, y, 5, h); c.fillRect(x + w - 5, y, 5, h); }
        c.save();
        c.beginPath(); c.rect(x, y, w, h); c.clip();
        c.translate(x + w / 2, y + h / 2); c.rotate(a);
        c.strokeStyle = 'rgba(242,233,228,0.7)'; c.lineWidth = 4;
        const L = along ? w : h, sh = (now * 60) % 40;
        for (let s = -L / 2 - 40 + sh; s < L / 2 + 40; s += 40) { c.beginPath(); c.moveTo(s - 8, -12); c.lineTo(s + 4, 0); c.lineTo(s - 8, 12); c.stroke(); }
        c.restore();
      }
      this.drawGates(c, now);
      for (const [px, py, a] of lv.pads || []) {
        if (!seen(px, py, 40)) continue;
        c.save(); c.translate(px, py); c.rotate(a);
        c.fillStyle = 'rgba(255,255,255,0.45)'; BM.rr(c, -28, -20, 56, 40, 8); c.fill();
        c.fillStyle = BM.C.gold;
        for (const ox of [-14, 4]) { c.beginPath(); c.moveTo(ox, -13); c.lineTo(ox + 13, 0); c.lineTo(ox, 13); c.lineTo(ox + 6, 0); c.closePath(); c.fill(); }
        c.restore();
      }
      for (const h of lv.hurdles || []) drawHurdle(c, h, th.hurdle);
      for (const w of lv.walls || []) if (seen(w[0] + w[2] / 2, w[1] + w[3] / 2, Math.max(w[2], w[3]))) drawWall(c, w, w[4]);
      for (const d of lv.decor || []) if (d.kind === 'arch') { c.strokeStyle = '#6D6875'; c.lineWidth = 6; c.strokeRect(d.x + 6, d.y + 3, d.w - 12, d.h - 6); }
      for (const p of this.props) if (seen(p[0], p[1], p[2] * 2)) drawProp(c, p, now);
      for (const m of this.movers) drawMover(c, m);
      for (const b of this.boxes) if (b.back <= 0 && seen(b.x, b.y, 20)) drawItemIcon(c, 'box', b.x, b.y + Math.sin(now * 3 + b.x) * 2, 1.4);
      for (const o of this.ropes) {
        c.strokeStyle = '#E2C28F'; c.lineWidth = 4;
        c.beginPath(); c.moveTo(o.ax, o.ay); c.lineTo(o.bx, o.by); c.stroke();
      }
      for (const o of this.rings) {
        const k = (now - o.t) / 0.6;
        c.strokeStyle = 'rgba(255,255,255,' + (1 - k).toFixed(2) + ')'; c.lineWidth = 6;
        c.beginPath(); c.arc(o.x, o.y, 30 + k * 400, 0, P * 2); c.stroke();
      }
      for (const r of this.racers.slice().sort((a, b) => (a.air > 0 || a.fly > 0) - (b.air > 0 || b.fly > 0))) drawRacer(c, r, now);
      // a ring under you, so you can find yourselves in the crowd
      c.strokeStyle = 'rgba(255,255,255,0.85)';
      c.lineWidth = 3;
      c.beginPath(); c.arc(this.me.x, this.me.y, R + 7, 0, P * 2); c.stroke();
    },
    // A little map of the whole course in the corner, drawn once and marked up live.
    drawMini(c) {
      const lv = this.lv, s = Math.min(124 / lv.w, 80 / lv.h), mw = lv.w * s, mh = lv.h * s, X = 632 - mw, Y = 352 - mh;
      if (!this.mini) {
        const cv = document.createElement('canvas');
        cv.width = Math.ceil(mw * 3); cv.height = Math.ceil(mh * 3);
        const m = cv.getContext('2d');
        m.scale(s * 3, s * 3);
        m.fillStyle = lv.theme.ground; m.fillRect(0, 0, lv.w, lv.h);
        m.lineCap = 'round'; m.lineJoin = 'round';
        for (const t of lv.track) { m.strokeStyle = t.path ? '#D9C9A3' : lv.theme.track; m.lineWidth = Math.max(t.w, 40); m.beginPath(); t.pts.forEach(([x, y], k) => (k ? m.lineTo(x, y) : m.moveTo(x, y))); m.stroke(); }
        m.fillStyle = lv.theme.water;
        for (const w of lv.water || []) { if (typeof w[3] === 'number') m.fillRect(w[0], w[1], w[2], w[3]); else { m.beginPath(); m.arc(w[0], w[1], w[2], 0, P * 2); m.fill(); } }
        m.fillStyle = 'rgba(27,27,47,0.55)';
        for (const w of lv.walls || []) m.fillRect(w[0], w[1], w[2], w[3]);
        for (const p of this.props) { m.beginPath(); m.arc(p[0], p[1], Math.max(p[2], 14), 0, P * 2); m.fill(); }
        this.mini = cv;
      }
      c.fillStyle = 'rgba(27,27,47,0.6)';
      BM.rr(c, X - 4, Y - 4, mw + 8, mh + 8, 8); c.fill();
      c.globalAlpha = 0.9;
      c.drawImage(this.mini, X, Y, mw, mh);
      c.globalAlpha = 1;
      const g = this.gates[this.me.gi];
      if (g && !this.me.done) { c.strokeStyle = BM.C.gold; c.lineWidth = 2.5; c.beginPath(); c.moveTo(X + g[0] * s, Y + g[1] * s); c.lineTo(X + g[2] * s, Y + g[3] * s); c.stroke(); }
      for (const r of this.racers.slice().reverse()) {
        c.fillStyle = r === this.me ? '#FFFFFF' : r.col[0];
        c.beginPath(); c.arc(X + r.x * s, Y + r.y * s, r === this.me ? 3.5 : 2.5, 0, P * 2); c.fill();
      }
    },
    draw(c) {
      const now = BM.perf(), lv = this.lv, me = this.me;
      c.fillStyle = lv.theme.ground;
      c.fillRect(0, 0, BM.W, BM.H);
      c.save();
      c.scale(ZOOM, ZOOM);
      c.translate(-this.cam.x, -this.cam.y);
      this.drawWorld(c, now);
      c.restore();

      // an arrow at the edge of the screen pointing to the next flag when it's out of sight
      const g = this.gates[me.gi];
      if (g && !me.done && this.go <= 0) {
        const gx = ((g[0] + g[2]) / 2 - this.cam.x) * ZOOM, gy = ((g[1] + g[3]) / 2 - this.cam.y) * ZOOM;
        if (gx < 0 || gx > BM.W || gy < 36 || gy > BM.H) {
          const ex = BM.clamp(gx, 24, BM.W - 24), ey = BM.clamp(gy, 56, BM.H - 24), a = Math.atan2(gy - ey, gx - ex);
          c.save(); c.translate(ex, ey); c.rotate(a);
          c.fillStyle = BM.C.gold;
          c.beginPath(); c.moveTo(14, 0); c.lineTo(-8, -11); c.lineTo(-3, 0); c.lineTo(-8, 11); c.closePath(); c.fill();
          c.restore();
        }
      }

      // top bar: place, lap, flags passed this lap, the item you hold, the clock
      BM.drawLevelHud(c, { level: this.level, time: this.time });
      const nFlags = this.gates.length - 1, lapsOn = this.laps > 1;
      const pw = 60 + (lapsOn ? 58 : 0) + nFlags * 14 + 30, px = 632 - pw;
      c.fillStyle = 'rgba(27,27,47,0.78)';
      BM.rr(c, px, 6, pw, 26, 13);
      c.fill();
      let x = px + 24;
      BM.text(c, ORD[this.standing], x, 20, { size: 16, color: this.standing === 0 ? BM.C.gold : '#FFFFFF' });
      x += 28;
      if (lapsOn) {
        BM.drawIcon(c, 'flag', x + 6, 19, 13, '#FFFFFF');
        BM.text(c, Math.min(this.laps, me.lap + 1) + '/' + this.laps, x + 34, 20, { size: 15, color: '#FFFFFF' });
        x += 58;
      }
      for (let k = 0; k < nFlags; k++) {
        c.fillStyle = me.gi > k || me.done ? BM.C.gold : 'rgba(255,255,255,0.3)';
        c.beginPath(); c.arc(x + 6 + k * 14, 19, 5, 0, P * 2); c.fill();
      }
      const ix = 632 - 19;
      c.fillStyle = me.item === 'lasso' && this.lassoTarget(me) ? 'rgba(255,210,63,0.6)' : 'rgba(255,255,255,0.2)';
      c.beginPath(); c.arc(ix, 19, 11, 0, P * 2); c.fill();
      if (me.item) drawItemIcon(c, me.item, ix, 19, 0.8);
      this.drawMini(c);
      // whoever asked to hop or use something, waiting for the other
      ['hop', 'use'].forEach((kind, k) => [0, 1].forEach(p => {
        if (this.pend[kind][p] == null) return;
        BM.drawPlayerKey(c, p, kind === 'hop' ? BM.towardKey(p) : BM.awayKey(p), 300 + p * 40, 336 - k * 30, 22, { down: true });
      }));
      if (this.banner && now - this.banner.t < 1.6) {
        const k = (now - this.banner.t) / 1.6;
        c.globalAlpha = Math.min(1, (1 - k) * 3);
        BM.text(c, this.banner.text, 320, 110 - k * 10, { size: 46, color: '#FFFFFF' });
        c.globalAlpha = 1;
      }
      if (this.go > 0) BM.text(c, String(Math.max(1, Math.ceil(this.go))), 320, 170, { size: 80, color: '#FFFFFF' });
      else if (this.time < 0.8) BM.text(c, 'Go!', 320, 170, { size: 80, color: '#FFFFFF' });
      if (me.done) BM.text(c, ORD[me.place - 1], 320, 170, { size: 70, color: BM.C.gold });
      this.drawFlow(c);
      if (this.paused) this.drawPause(c, now);
    }
  }, BM.Pausable, BM.LevelGame);

  BM.threeLegsData = { LEVELS };
})();
