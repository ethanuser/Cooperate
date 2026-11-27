// Original music, synthesized at runtime. Steps are 16th notes.
(() => {
  const A = BM.audio;
  const S = BM.songs = {};

  // Lobby: a light music-box loop in C for the title and the game select.
  const LOBBY_CH = [
    { root: 48, tones: [60, 64, 67] }, { root: 45, tones: [57, 60, 64] },
    { root: 41, tones: [57, 60, 65] }, { root: 43, tones: [55, 59, 62] },
    { root: 48, tones: [60, 64, 67] }, { root: 45, tones: [57, 60, 64] },
    { root: 50, tones: [57, 62, 65] }, { root: 43, tones: [55, 59, 62] }
  ];
  const _ = null;
  const LOBBY_MEL = [
    84, _, 88, _, 91, _, 88, _, 84, _, 86, _, 88, _, _, _,
    81, _, 84, _, 88, _, 86, _, 86, _, _, _, 91, _, _, _,
    84, _, 88, _, 91, _, 93, _, 91, _, 88, _, 86, _, 84, _,
    86, _, 84, _, 81, _, 84, _, 86, _, _, _, 79, _, _, _
  ];
  S.lobby = {
    bpm: 100, beats: 32, loop: true,
    step(st, t, spb) {
      const beat = st >> 2, sub = st & 3, bib = beat & 3;
      const ch = LOBBY_CH[(beat >> 2) % 8];
      if (sub === 0 && (bib === 0 || bib === 2)) A.kick(t, 0.45);
      if (sub === 0 && (bib === 1 || bib === 3)) A.clap(t, 0.12, 'music');
      if (sub === 2) A.hat(t, 0.05);
      if (sub === 0) A.bass(t, ch.root + (bib % 2 ? 12 : 0), spb * 0.45, 0.2);
      if (sub === 2) A.chord(t, ch.tones, spb * 0.22, 0.028, 'triangle');
      if (sub % 2 === 0) {
        const n = LOBBY_MEL[(beat * 2 + (sub >> 1)) % LOBBY_MEL.length];
        if (n) A.pluck(t, n, spb * 0.9, 0.07, 'sine');
      }
    }
  };

  // Molehills: a sunny offbeat groove in G (G, Em, C, D) with a steel-drum line.
  const KU_CH = [
    { root: 43, tones: [67, 71, 74] }, { root: 40, tones: [64, 67, 71] },
    { root: 36, tones: [64, 67, 72] }, { root: 38, tones: [62, 66, 69] }
  ];
  const KU_MEL = [79, _, _, 76, _, _, 74, _, 71, _, 74, _, 76, _, _, _];
  const KU_MEL2 = [74, _, 76, _, 79, _, _, 81, _, 79, _, 76, 74, _, _, _];
  S.molehills = (beats, hook, bpm = 116) => ({
    bpm, beats, loop: false,
    step(st, t, spb) {
      const beat = st >> 2, sub = st & 3, bib = beat & 3, bar = beat >> 2;
      const ch = KU_CH[bar % 4];
      const lastBar = (beats >> 2) - 1;
      if (bar === 0) {
        if (sub === 0) A.wood(t, bib === 0 ? 1500 : 1100, 0.3);
        if (sub === 2) A.hat(t, 0.04);
      } else if (bar === lastBar) {
        if (st === lastBar * 16) {
          A.kick(t, 0.9);
          A.chord(t, [55, 67, 71, 74, 79], spb * 3.5, 0.05, 'square');
          A.bass(t, 43, spb * 3, 0.3);
          A.noiseHit(t, 1.2, { vol: 0.12, freq: 5000 });
        }
      } else {
        if (sub === 0 && (bib === 0 || bib === 2)) A.kick(t, 0.75);
        if (sub === 0 && (bib === 1 || bib === 3)) { A.wood(t, 820, 0.14); A.clap(t, 0.1, 'music'); }
        if (sub === 2) A.hat(t, 0.05);
        if (sub === 1 || sub === 3) A.noiseHit(t, 0.025, { vol: 0.018, freq: 9000 });
        // offbeat skank
        if (sub === 2) A.chord(t, ch.tones, spb * 0.13, 0.034, 'square');
        if (sub === 0) A.bass(t, ch.root + (bib === 2 ? 7 : 0), spb * 0.4, 0.26);
        if (sub === 3 && bib === 3) A.bass(t, ch.root + 12, spb * 0.2, 0.18);
        // steel drum on odd bars, kept above the hit sounds
        if (bar % 2 === 1 && bar > 1) {
          const n = (bar % 4 === 1 ? KU_MEL : KU_MEL2)[bib * 4 + sub];
          if (n) {
            A.tone(t, A.mtof(n), spb * 0.6, { type: 'sine', vol: 0.06 });
            A.tone(t, A.mtof(n + 12), spb * 0.25, { type: 'triangle', vol: 0.015 });
          }
        }
      }
      if (hook) hook(st, t, spb);
    }
  });
  // Movement games: gentle loops with no drum kit, so the beat stays in the background.
  // A soft pad, a slow bass and a sparse melody, each in its own key and color.
  const calm = (bpm, chords, mel, voice) => ({
    bpm, beats: 64, loop: true,
    step(st, t, spb) {
      const beat = st >> 2, sub = st & 3, bar = beat >> 2, bib = beat & 3;
      const ch = chords[bar % chords.length];
      if (st % 16 === 0) {
        A.chord(t, ch.tones, spb * 3.8, 0.022, 'sine');
        A.bass(t, ch.root, spb * 1.8, 0.12);
      }
      if (sub === 0 && bib === 2) A.bass(t, ch.root + 7, spb * 1.2, 0.08);
      if (sub % 2 === 0) {
        const n = mel[(beat * 2 + (sub >> 1)) % mel.length];
        if (n) A.tone(t, A.mtof(n), spb * 0.9, { type: voice, vol: 0.045, filter: 2600 });
      }
    }
  });
  // Pivot: moving day, warm and unhurried. Am7, D7, Gmaj7, Cmaj7.
  S.pivot = calm(84, [
    { root: 45, tones: [60, 64, 67] }, { root: 50, tones: [60, 62, 66] },
    { root: 43, tones: [59, 62, 66] }, { root: 48, tones: [59, 64, 67] }
  ], [
    76, _, _, 74, _, _, 72, _, 71, _, _, _, _, _, _, _,
    74, _, _, 72, _, _, 71, _, 69, _, _, _, _, _, _, _,
    71, _, 72, _, 74, _, _, _, 76, _, _, _, 74, _, _, _,
    72, _, _, 71, _, _, 69, _, 67, _, _, _, _, _, _, _
  ], 'sine');
  // Up & Over: bright and plucky. C, G, Am, F.
  S.climb = calm(96, [
    { root: 36, tones: [60, 64, 67] }, { root: 43, tones: [59, 62, 67] },
    { root: 45, tones: [57, 60, 64] }, { root: 41, tones: [57, 60, 65] }
  ], [
    72, _, 76, _, 79, _, _, _, 76, _, 74, _, _, _, _, _,
    69, _, 72, _, 76, _, _, _, 74, _, 72, _, _, _, _, _,
    72, _, 76, _, 79, _, 84, _, 83, _, _, _, 79, _, _, _,
    76, _, 74, _, 72, _, _, _, 72, _, _, _, _, _, _, _
  ], 'triangle');
  // Three Legs: a country fair. D, G, A, D.
  S.race = calm(104, [
    { root: 38, tones: [62, 66, 69] }, { root: 43, tones: [62, 67, 71] },
    { root: 45, tones: [61, 64, 69] }, { root: 38, tones: [62, 66, 69] }
  ], [
    74, _, 78, _, 81, _, 78, _, 79, _, _, _, 76, _, _, _,
    74, _, 76, _, 78, _, _, _, 73, _, _, _, _, _, _, _,
    74, _, 78, _, 81, _, 83, _, 81, _, 79, _, 78, _, _, _,
    76, _, 73, _, 74, _, _, _, _, _, _, _, _, _, _, _
  ], 'square');
  // Campfire: a folk tune round the fire. G, Em, C, D.
  S.camp = calm(80, [
    { root: 43, tones: [59, 62, 67] }, { root: 40, tones: [59, 64, 67] },
    { root: 36, tones: [60, 64, 67] }, { root: 38, tones: [57, 62, 66] }
  ], [
    74, _, _, 71, _, _, 67, _, 69, _, 71, _, _, _, _, _,
    71, _, _, 67, _, _, 64, _, 67, _, _, _, _, _, _, _,
    72, _, _, 71, _, _, 69, _, 67, _, 64, _, _, _, _, _,
    66, _, 69, _, 74, _, _, _, 72, _, _, 71, _, _, _, _
  ], 'triangle');
  // Lantern Lake: night water. Em, C, G, D, slow and hushed.
  S.lake = calm(70, [
    { root: 40, tones: [59, 64, 67] }, { root: 36, tones: [60, 64, 67] },
    { root: 43, tones: [59, 62, 67] }, { root: 38, tones: [57, 62, 66] }
  ], [
    83, _, _, _, _, _, 79, _, _, _, _, _, _, _, _, _,
    81, _, _, _, 78, _, _, _, _, _, _, _, _, _, _, _,
    76, _, _, _, _, _, 79, _, _, _, 83, _, _, _, _, _,
    81, _, _, _, _, _, _, _, 78, _, _, _, _, _, _, _
  ], 'sine');
})();
