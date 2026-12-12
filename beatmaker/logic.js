/* ===== BeatLab – reine Logik (ohne DOM/Audio), als UMD-Modul damit per Node testbar ===== */
(function (root, factory) {
  const Logic = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = Logic;
  root.BeatLogic = Logic;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const STEPS = 16;
  const TRACKS = ['kick', 'snare', 'clap', 'hihat', 'openhat', 'bass'];
  const TRACK_LABELS = {
    kick: 'Kick',
    snare: 'Snare',
    clap: 'Clap',
    hihat: 'Hi-Hat',
    openhat: 'Open Hi-Hat',
    bass: '808 Bass',
  };
  const MIN_BPM = 40;
  const MAX_BPM = 300;
  const DEFAULT_BPM = 95;

  /* Hilfsfunktion für Presets: 'x..x' -> [true,false,false,true,...] (16 Steps) */
  function r(s) {
    const arr = new Array(STEPS).fill(false);
    for (let i = 0; i < STEPS && i < s.length; i++) arr[i] = s.charAt(i) === 'x';
    return arr;
  }

  function emptyRow() { return new Array(STEPS).fill(false); }

  function createEmptyPattern(bpm) {
    const tracks = {};
    TRACKS.forEach(function (t) { tracks[t] = emptyRow(); });
    return { bpm: clampBpm(bpm === undefined ? DEFAULT_BPM : bpm), tracks: tracks };
  }

  function clampBpm(b) {
    const n = Number(b);
    if (!isFinite(n)) return DEFAULT_BPM;
    return Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(n)));
  }

  function toggleStep(pattern, track, step) {
    if (!pattern || !pattern.tracks[track]) return false;
    if (step < 0 || step >= STEPS) return false;
    pattern.tracks[track][step] = !pattern.tracks[track][step];
    return pattern.tracks[track][step];
  }

  function clearPattern(pattern) {
    TRACKS.forEach(function (t) { pattern.tracks[t] = emptyRow(); });
  }

  /* Zufalls-Pattern; density = Wahrscheinlichkeit pro Step (0..1) */
  function randomize(pattern, density) {
    const d = typeof density === 'number' ? density : 0.3;
    TRACKS.forEach(function (t) {
      pattern.tracks[t] = pattern.tracks[t].map(function () { return Math.random() < d; });
    });
  }

  function countActive(pattern, track) {
    return pattern.tracks[track].filter(Boolean).length;
  }

  function totalActive(pattern) {
    return TRACKS.reduce(function (sum, t) { return sum + countActive(pattern, t); }, 0);
  }

  /* Dauer eines 16tel-Steps in Sekunden */
  function stepDuration(bpm) {
    return 60 / clampBpm(bpm) / 4;
  }

  /* Zeitpunkt eines Steps inkl. Swing (ungerade Steps werden verschoben) */
  function stepTime(step, bpm, swing) {
    const sd = stepDuration(bpm);
    return step * sd + (step % 2 === 1 ? (swing || 0) * sd : 0);
  }

  function nextStep(step) { return (step + 1) % STEPS; }

  /* ===== Presets ===== */
  const PRESETS = {
    'Boom Bap': {
      bpm: 92,
      tracks: {
        kick: r('x.......x.....x.'),
        snare: r('....x.......x...'),
        clap: r('....x.......x...'),
        hihat: r('x.x.x.x.x.x.x.x.'),
        openhat: r('..........x.....'),
        bass: r('x.......x.......'),
      },
    },
    'Trap': {
      bpm: 140,
      tracks: {
        kick: r('x......x..x.....'),
        snare: r('....x.......x...'),
        clap: r('....x.......x...'),
        hihat: r('x.x.x.x.xxxxxxx.'),
        openhat: r('........x.......'),
        bass: r('x..x........x...'),
      },
    },
    'House': {
      bpm: 124,
      tracks: {
        kick: r('x...x...x...x...'),
        snare: r('....x.......x...'),
        clap: r('....x.......x...'),
        hihat: r('x.x.x.x.x.x.x.x.'),
        openhat: r('..x...x...x...x.'),
        bass: r('x...x...x...x...'),
      },
    },
    'Techno': {
      bpm: 132,
      tracks: {
        kick: r('x...x...x...x...'),
        snare: r('....x.......x...'),
        clap: r('...............x'),
        hihat: r('xxxxxxxxxxxxxxxx'),
        openhat: r('..x...x...x...x.'),
        bass: r('x.......x.......'),
      },
    },
  };

  /* Liefert eine tiefe Kopie des Presets oder null */
  function loadPreset(name) {
    const p = PRESETS[name];
    if (!p) return null;
    return JSON.parse(JSON.stringify(p));
  }

  function isValidPattern(p) {
    if (!p || typeof p !== 'object') return false;
    if (!p.tracks || typeof p.tracks !== 'object') return false;
    for (let i = 0; i < TRACKS.length; i++) {
      const row = p.tracks[TRACKS[i]];
      if (!Array.isArray(row) || row.length !== STEPS) return false;
    }
    return true;
  }

  function serialize(pattern) {
    return JSON.stringify({ bpm: clampBpm(pattern.bpm), tracks: pattern.tracks });
  }

  /* Aus JSON-String ein validiertes Pattern; bei ungültig -> null */
  function deserialize(json) {
    let p;
    try { p = JSON.parse(json); } catch (e) { return null; }
    if (!isValidPattern(p)) return null;
    const tracks = {};
    TRACKS.forEach(function (t) {
      tracks[t] = p.tracks[t].map(function (v) { return !!v; });
    });
    return { bpm: clampBpm(p.bpm), tracks: tracks };
  }

  return {
    STEPS: STEPS,
    TRACKS: TRACKS,
    TRACK_LABELS: TRACK_LABELS,
    MIN_BPM: MIN_BPM,
    MAX_BPM: MAX_BPM,
    DEFAULT_BPM: DEFAULT_BPM,
    PRESETS: PRESETS,
    createEmptyPattern: createEmptyPattern,
    clampBpm: clampBpm,
    toggleStep: toggleStep,
    clearPattern: clearPattern,
    randomize: randomize,
    countActive: countActive,
    totalActive: totalActive,
    stepDuration: stepDuration,
    stepTime: stepTime,
    nextStep: nextStep,
    loadPreset: loadPreset,
    isValidPattern: isValidPattern,
    serialize: serialize,
    deserialize: deserialize,
  };
});
