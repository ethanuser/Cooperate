// Audio: a small synth and a 16th-note sequencer clocked by the AudioContext.
// The audio clock is the game clock, so suspending it pauses everything in sync.
(() => {
  const A = BM.audio = { ctx: null, muted: BM.save.get('muted', false), paused: false, current: null };
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  A.mtof = mtof;

  function makeBus() {
    const g = A.ctx.createGain();
    g.gain.value = 0.55;
    g.connect(A.master);
    return g;
  }

  A.init = () => {
    if (A.ctx) {
      if (A.ctx.state === 'suspended' && !A.paused) A.ctx.resume();
      return;
    }
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
      A.ctx = ctx;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.ratio.value = 4;
      comp.connect(ctx.destination);
      A.master = ctx.createGain();
      A.master.gain.value = A.muted ? 0 : 0.8;
      A.master.connect(comp);
      A.musicBus = makeBus();
      A.sfxBus = ctx.createGain();
      A.sfxBus.gain.value = 0.9;
      A.sfxBus.connect(A.master);
      const len = ctx.sampleRate;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      A.noise = buf;
      if (BM.scene && BM.scene.onAudio) BM.scene.onAudio();
    } catch (e) {
      A.ctx = null;
    }
  };

  A.ready = () => !!A.ctx;
  A.now = () => (A.ctx ? A.ctx.currentTime : BM.perf());
  // What the player hears lags the scheduled time by the output latency.
  A.latency = () => (A.ctx ? (A.ctx.outputLatency || A.ctx.baseLatency || 0) : 0);
  A.heard = () => A.now() - A.latency();
  // Current beat of the playing song as heard; falls back to a 100 bpm clock.
  A.beat = () => (A.current ? A.current.beatAt(A.heard()) : (BM.perf() * 100) / 60);
  A.pulse = () => {
    const b = A.beat();
    return b < 0 ? 0 : Math.exp(-(b - Math.floor(b)) * 7);
  };
  A.perfToAudio = ms => (A.ctx ? A.ctx.currentTime - (performance.now() - ms) / 1000 : ms / 1000);

  A.setMuted = m => {
    A.muted = m;
    BM.save.set('muted', m);
    if (A.master) A.master.gain.setTargetAtTime(m ? 0 : 0.8, A.ctx.currentTime, 0.02);
  };

  A.pause = () => { if (A.ctx) { A.paused = true; A.ctx.suspend(); } };
  A.resume = () => { if (A.ctx) { A.paused = false; A.ctx.resume(); } };

  // ---------- instruments ----------
  const busOf = b => (b === 'sfx' ? A.sfxBus : A.musicBus);

  A.tone = (t, freq, dur, o = {}) => {
    if (!A.ctx) return;
    const c = A.ctx;
    const osc = c.createOscillator();
    osc.type = o.type || 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    if (o.glide) osc.frequency.exponentialRampToValueAtTime(o.glide, t + (o.glideTime || dur));
    const g = c.createGain();
    const vol = o.vol || 0.2, att = o.attack || 0.005;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + att);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = osc;
    if (o.filter) {
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = o.filter;
      osc.connect(f);
      node = f;
    }
    node.connect(g);
    g.connect(busOf(o.bus));
    osc.start(t);
    osc.stop(t + dur + 0.05);
  };

  A.noiseHit = (t, dur, o = {}) => {
    if (!A.ctx) return;
    const c = A.ctx;
    const s = c.createBufferSource();
    s.buffer = A.noise;
    const f = c.createBiquadFilter();
    f.type = o.type || 'highpass';
    f.frequency.value = o.freq || 6000;
    f.Q.value = o.q || 0.7;
    const g = c.createGain();
    g.gain.setValueAtTime(o.vol || 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(busOf(o.bus));
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.02);
  };

  A.kick = (t, vol = 0.9, bus) => {
    if (!A.ctx) return;
    const c = A.ctx;
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g).connect(busOf(bus));
    o.start(t);
    o.stop(t + 0.32);
  };
  A.snare = (t, vol = 0.35) => {
    A.noiseHit(t, 0.16, { vol, type: 'highpass', freq: 1800 });
    A.tone(t, 190, 0.08, { type: 'triangle', vol: vol * 0.6 });
  };
  A.hat = (t, vol = 0.07, open = false) => A.noiseHit(t, open ? 0.14 : 0.035, { vol, type: 'highpass', freq: 7500 });
  A.clap = (t, vol = 0.4, bus = 'sfx') => {
    for (let i = 0; i < 3; i++) A.noiseHit(t + i * 0.011, 0.1, { vol, type: 'bandpass', freq: 1400, q: 1.2, bus });
  };
  A.wood = (t, freq = 1200, vol = 0.25, bus) => A.tone(t, freq, 0.07, { type: 'sine', vol, bus });
  A.bass = (t, midi, dur, vol = 0.3) => A.tone(t, mtof(midi), dur, { type: 'square', vol, filter: 520, attack: 0.008 });
  A.pluck = (t, midi, dur, vol = 0.12, type = 'triangle', bus) => A.tone(t, mtof(midi), dur, { type, vol, bus });
  A.chord = (t, mids, dur, vol = 0.05, type = 'square') =>
    mids.forEach(m => A.tone(t, mtof(m), dur, { type, vol, filter: 1600, attack: 0.01 }));

  // ---------- sound effects (play now) ----------
  A.sfx = {
    move(p) { if (A.ctx) A.pluck(A.ctx.currentTime, p ? 79 : 72, 0.08, 0.1, 'square', 'sfx'); },
    wake(p) { if (A.ctx) { const t = A.ctx.currentTime; A.pluck(t, p ? 76 : 72, 0.1, 0.12, 'triangle', 'sfx'); A.pluck(t + 0.07, p ? 83 : 79, 0.14, 0.12, 'triangle', 'sfx'); } },
    nope() { if (A.ctx) A.tone(A.ctx.currentTime, 150, 0.16, { type: 'square', vol: 0.1, glide: 110, filter: 900, bus: 'sfx' }); },
    highFive() {
      if (!A.ctx) return;
      const t = A.ctx.currentTime;
      A.clap(t, 0.45);
      [72, 76, 79, 84].forEach((m, i) => A.pluck(t + i * 0.03, m, 0.35, 0.09, 'triangle', 'sfx'));
    }
  };

  // ---------- sequencer ----------
  // song = { bpm, beats, loop, step(st, time, spb) } where st counts 16th notes.
  A.play = song => {
    if (!A.ctx) return null;
    A.stop();
    const spb = 60 / song.bpm;
    const h = { song, spb, start: A.ctx.currentTime + 0.12, step: 0, stopped: false };
    h.timeOf = beat => h.start + beat * spb;
    h.beatAt = at => (at - h.start) / spb;
    const tick = () => {
      if (h.stopped || !A.ctx) return;
      const now = A.ctx.currentTime;
      for (;;) {
        if (h.step >= song.beats * 4) {
          if (!song.loop) break;
          h.start += song.beats * spb;
          h.step = 0;
        }
        const t = h.start + (h.step * spb) / 4;
        if (t > now + 0.12) break;
        if (t > now - 0.04) song.step(h.step, t, spb);
        h.step++;
      }
    };
    h.timer = setInterval(tick, 20);
    tick();
    A.current = h;
    return h;
  };

  A.stop = () => {
    if (A.current) {
      A.current.stopped = true;
      clearInterval(A.current.timer);
      A.current = null;
    }
    if (A.ctx) {
      // Swap the music bus so notes already scheduled fade out instead of playing on.
      const old = A.musicBus;
      old.gain.setTargetAtTime(0, A.ctx.currentTime, 0.03);
      setTimeout(() => old.disconnect(), 400);
      A.musicBus = makeBus();
    }
  };
})();
