/* ===== BeatLab – reine Logik (ohne DOM/Audio), als UMD-Modul damit per Node testbar ===== */
(function (root, factory) {
  const Logic = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = Logic;
  root.BeatLogic = Logic;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const STEPS = 16;
  const TRACKS = ['kick', 'snare', 'clap', 'hihat', 'openhat', 'tom', 'perc', 'bass', 'vox'];
  const TRACK_LABELS = {
    kick: 'Kick',
    snare: 'Snare',
    clap: 'Clap',
    hihat: 'Hi-Hat',
    openhat: 'Open Hi-Hat',
    tom: 'Tom',
    perc: 'Perc',
    bass: '808 Bass',
    vox: '🎤 Vox',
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

  /* Text in Wörter splitten (für den Sprech-Modus der Vox-Spur) */
  function wordSplit(text) {
    return String(text || '').split(/\s+/).filter(function (w) { return w.length > 0; });
  }

  /* Frequenz nach Halbtonschritten: base * 2^(semi/12) */
  function semiToFreq(base, semi) {
    return base * Math.pow(2, (Number(semi) || 0) / 12);
  }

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
        tom: r('................'),
        perc: r('................'),
        bass: r('x.......x.......'),
        vox: r('................'),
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
        tom: r('................'),
        perc: r('............x...'),
        bass: r('x..x........x...'),
        vox: r('................'),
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
        tom: r('................'),
        perc: r('..x...x...x...x.'),
        bass: r('x...x...x...x...'),
        vox: r('................'),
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
        tom: r('.............xx.'),
        perc: r('x.x.x.x.x.x.x.x.'),
        bass: r('x.......x.......'),
        vox: r('................'),
      },
    },
  };

  /* ===== Vorgefertigte Vocals (für den Sprech-Modus der Vox-Spur) ===== */
  const VOX_PRESETS = [
    { name: "Yo – Let's go", text: "Yo, let's go! Yo, let's go!" },
    { name: 'Boom Shakalaka', text: 'Boom shakalaka! Boom shakalaka!' },
    { name: 'Drop the Bass', text: 'Drop the bass! Drop the bass!' },
    { name: 'Skrrt Skrrt', text: 'Skrrt, skrrt! Skrrt, skrrt!' },
    { name: 'Yeah Boy', text: 'Yeah boy! Yeah boy!' },
    { name: "Los geht's", text: "Los geht's! Volle Pulle, los geht's!" },
    { name: 'Hörst du das?', text: 'Hörst du das? Hörst du das?' },
    { name: 'Beat läuft', text: 'Der Beat läuft! Der Beat läuft!' },
  ];

  /* Liefert eine tiefe Kopie des Presets oder null */
  function loadPreset(name) {
    const p = PRESETS[name];
    if (!p) return null;
    return JSON.parse(JSON.stringify(p));
  }

  function isValidPattern(p) {
    if (!p || typeof p !== 'object') return false;
    if (!p.tracks || typeof p.tracks !== 'object') return false;
    // alle bekannten Spuren müssen als 16er-Array vorliegen
    for (let i = 0; i < TRACKS.length; i++) {
      const row = p.tracks[TRACKS[i]];
      if (!Array.isArray(row) || row.length !== STEPS) return false;
    }
    return true;
  }

  function serialize(pattern) {
    return JSON.stringify({ bpm: clampBpm(pattern.bpm), tracks: pattern.tracks });
  }

  /* Aus JSON-String ein Pattern; fehlende Spuren (z. B. ältere Versionen) werden
     mit leeren Zeilen aufgefüllt, ungültige Eingaben -> null */
  function deserialize(json) {
    let p;
    try { p = JSON.parse(json); } catch (e) { return null; }
    if (!p || typeof p !== 'object' || !p.tracks || typeof p.tracks !== 'object') return null;
    const tracks = {};
    let anyValid = false;
    TRACKS.forEach(function (t) {
      const row = p.tracks[t];
      if (Array.isArray(row) && row.length === STEPS) {
        tracks[t] = row.map(function (v) { return !!v; });
        anyValid = true;
      } else {
        tracks[t] = emptyRow();
      }
    });
    if (!anyValid) return null;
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
    VOX_PRESETS: VOX_PRESETS,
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
    wordSplit: wordSplit,
    semiToFreq: semiToFreq,
    loadPreset: loadPreset,
    isValidPattern: isValidPattern,
    serialize: serialize,
    deserialize: deserialize,
  };
});
