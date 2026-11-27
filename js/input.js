// Input: WASD is Player 1, arrows are Player 2. Each press carries its audio-clock time,
// so rhythm judging is not tied to frame timing. Touch: left half of the screen is P1, right half P2.
(() => {
  const I = BM.input = { held: [new Set(), new Set()] };
  const MAP = {
    KeyW: [0, 'up'], KeyA: [0, 'left'], KeyS: [0, 'down'], KeyD: [0, 'right'],
    ArrowUp: [1, 'up'], ArrowLeft: [1, 'left'], ArrowDown: [1, 'down'], ArrowRight: [1, 'right']
  };
  let q = [];
  const touches = new Map();

  addEventListener('keydown', e => {
    BM.audio.init();
    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault();
      if (!e.repeat) q.push({ type: 'pause' });
      return;
    }
    if (e.code === 'KeyR') {
      if (!e.repeat) q.push({ type: 'reset' });
      return;
    }
    if (e.code === 'KeyM') {
      if (!e.repeat) q.push({ type: 'mute' });
      return;
    }
    const m = MAP[e.code];
    if (!m) return;
    e.preventDefault();
    if (e.repeat) return;
    I.held[m[0]].add(m[1]);
    q.push({ type: 'press', p: m[0], dir: m[1], at: BM.audio.perfToAudio(e.timeStamp), perf: e.timeStamp / 1000 });
  });

  addEventListener('keyup', e => {
    const m = MAP[e.code];
    if (m) I.held[m[0]].delete(m[1]);
  });

  addEventListener('blur', () => { I.held[0].clear(); I.held[1].clear(); });

  BM.canvas.addEventListener('pointerdown', e => {
    BM.audio.init();
    BM.canvas.focus();
    const r = BM.canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * BM.W;
    const y = ((e.clientY - r.top) / r.height) * BM.H;
    const p = x < BM.W / 2 ? 0 : 1;
    // which way from the middle of your half of the screen you tapped is the key you pressed
    const dx = x - (p ? BM.W * 0.75 : BM.W * 0.25), dy = y - BM.H / 2;
    const dir = Math.abs(dy) > Math.abs(dx) ? (dy < 0 ? 'up' : 'down') : (dx < 0 ? 'left' : 'right');
    touches.set(e.pointerId, [p, dir]);
    I.held[p].add(dir);
    q.push({ type: 'press', p, dir, x, y, at: BM.audio.perfToAudio(e.timeStamp), perf: e.timeStamp / 1000 });
  });

  const lift = e => {
    const t = touches.get(e.pointerId);
    if (!t) return;
    touches.delete(e.pointerId);
    if (![...touches.values()].some(v => v[0] === t[0] && v[1] === t[1])) I.held[t[0]].delete(t[1]);
  };
  addEventListener('pointerup', lift);
  addEventListener('pointercancel', lift);

  I.take = () => { const r = q; q = []; return r; };
})();
