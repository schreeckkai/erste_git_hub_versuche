/* Entwicklungstest für BeatLab: node logic.test.js */
const L = require('./logic.js');

let passed = 0, failed = 0;
function ok(cond, msg) {
  if (cond) { passed++; }
  else { failed++; console.error('FAIL:', msg); }
}

// --- Grundstruktur ---
ok(L.STEPS === 16, 'STEPS=16');
ok(L.TRACKS.length === 9, '9 Tracks (inkl. vox), got ' + L.TRACKS.length);
ok(L.TRACKS.includes('vox') && L.TRACKS.includes('tom') && L.TRACKS.includes('perc'), 'neue Spuren vorhanden');
const p = L.createEmptyPattern();
ok(p.bpm === L.DEFAULT_BPM, 'Default-BPM');
ok(L.TRACKS.every(t => p.tracks[t].length === 16 && p.tracks[t].every(v => v === false)), 'leere Pattern-Zeilen (9 Spuren)');

// --- toggleStep ---
ok(L.toggleStep(p, 'kick', 0) === true && p.tracks.kick[0] === true, 'toggle an');
ok(L.toggleStep(p, 'kick', 0) === false, 'toggle aus');
ok(L.toggleStep(p, 'vox', 3) === true, 'vox-Step toggle');
ok(L.toggleStep(p, 'kaputt', 0) === false, 'unbekannter Track');
ok(L.toggleStep(p, 'kick', 99) === false, 'Step außerhalb');

// --- BPM ---
ok(L.clampBpm(10) === 40 && L.clampBpm(999) === 300, 'BPM min/max');
ok(L.clampBpm('abc') === 95 && L.clampBpm(120.6) === 121, 'BPM NaN/runden');

// --- Timing ---
ok(Math.abs(L.stepDuration(120) - 0.125) < 1e-12, 'stepDuration 120bpm');
ok(Math.abs(L.stepTime(1, 120, 0.5) - 0.1875) < 1e-12, 'stepTime Swing ungerade');
ok(Math.abs(L.stepTime(2, 120, 0.5) - 0.25) < 1e-12, 'stepTime gerader Step');
ok(L.nextStep(15) === 0 && L.nextStep(0) === 1, 'nextStep wrap');

// --- Zählen / Leeren / Zufall ---
const p2 = L.createEmptyPattern(100);
L.toggleStep(p2, 'snare', 4); L.toggleStep(p2, 'snare', 12); L.toggleStep(p2, 'kick', 0);
ok(L.countActive(p2, 'snare') === 2 && L.totalActive(p2) === 3, 'countActive/totalActive');
L.randomize(p2, 1);
ok(L.totalActive(p2) === 16 * 9, 'randomize density=1 -> alle 9 Spuren voll');
L.randomize(p2, 0);
ok(L.totalActive(p2) === 0, 'randomize density=0');
L.clearPattern(p2);
ok(L.totalActive(p2) === 0, 'clearPattern');

// --- Vox-Helfer ---
ok(JSON.stringify(L.wordSplit('Hallo  Welt foo')) === '["Hallo","Welt","foo"]', 'wordSplit');
ok(L.wordSplit('   ').length === 0 && L.wordSplit(null).length === 0, 'wordSplit leer');
ok(Math.abs(L.semiToFreq(110, 12) - 220) < 1e-9, 'semiToFreq +12 Halbtöne = Oktave');
ok(L.semiToFreq(110, 0) === 110, 'semiToFreq 0');
ok(Math.abs(L.semiToFreq(110, -12) - 55) < 1e-9, 'semiToFreq -12');

// --- Presets ---
const names = Object.keys(L.PRESETS);
ok(names.length >= 3, 'Presets: ' + names.join(', '));
names.forEach(function (n) {
  ok(L.isValidPattern(L.PRESETS[n]), 'Preset gültig (alle 9 Spuren): ' + n);
});
const house = L.loadPreset('House');
ok(house && house.bpm === 124, 'loadPreset House');
ok(house.tracks.kick.map(v => (v ? 1 : 0)).join('') === '1000100010001000', 'House Kick = Four on the Floor');
house.tracks.kick[0] = false;
ok(L.PRESETS.House.tracks.kick[0] === true, 'loadPreset liefert Kopie');
ok(L.loadPreset('gibt es nicht') === null, 'unbekanntes Preset -> null');

// --- Serialisierung ---
const p3 = L.createEmptyPattern(128);
L.toggleStep(p3, 'hihat', 3); L.toggleStep(p3, 'vox', 8); L.toggleStep(p3, 'tom', 15);
const back = L.deserialize(L.serialize(p3));
ok(back && back.bpm === 128 && back.tracks.vox[8] === true && back.tracks.tom[15] === true, 'Roundtrip inkl. vox/tom');
ok(L.deserialize('kaputt') === null, 'kaputt -> null');
ok(L.deserialize('{"tracks":{}}') === null, 'keine gültige Spur -> null');

// Migration: altes Pattern mit nur 6 Spuren (je 16 Steps) wird auf 9 aufgefüllt
const row16 = function (on) { const a = new Array(16).fill(false); if (on) a[0] = true; return a; };
const oldPattern = { bpm: 100, tracks: { kick: row16(true), snare: row16(false), clap: row16(false), hihat: row16(false), openhat: row16(false), bass: row16(false) } };
const migrated = L.deserialize(JSON.stringify(oldPattern));
ok(migrated && migrated.tracks.vox.length === 16 && migrated.tracks.tom.length === 16, 'Migration füllt fehlende Spuren auf');
ok(migrated.tracks.kick[0] === true, 'alte Werte bleiben erhalten');
ok(L.deserialize(JSON.stringify({ bpm: 9999, tracks: L.createEmptyPattern().tracks })).bpm === 300, 'BPM wird geklemmt');

// --- Vox-Presets ---
ok(Array.isArray(L.VOX_PRESETS) && L.VOX_PRESETS.length >= 5, 'mindestens 5 Vocal-Presets, got ' + (L.VOX_PRESETS || []).length);
ok(L.VOX_PRESETS.every(p => p.name && typeof p.text === 'string' && L.wordSplit(p.text).length >= 1), 'jedes Preset hat Namen + sprechbaren Text');
ok(new Set(L.VOX_PRESETS.map(p => p.name)).size === L.VOX_PRESETS.length, 'Preset-Namen eindeutig');

console.log('---');
console.log(passed + ' bestanden, ' + failed + ' fehlgeschlagen');
process.exit(failed ? 1 : 0);
