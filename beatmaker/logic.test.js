/* Entwicklungstest für BeatLab: node logic.test.js */
const L = require('./logic.js');

let passed = 0, failed = 0;
function ok(cond, msg) {
  if (cond) { passed++; }
  else { failed++; console.error('FAIL:', msg); }
}

// --- Grundstruktur ---
ok(L.STEPS === 16, 'STEPS=16');
ok(L.TRACKS.length === 6 && L.TRACKS.includes('kick') && L.TRACKS.includes('bass'), '6 Tracks');
const p = L.createEmptyPattern();
ok(p.bpm === L.DEFAULT_BPM, 'Default-BPM');
ok(L.TRACKS.every(t => p.tracks[t].length === 16 && p.tracks[t].every(v => v === false)), 'leere Pattern-Zeilen');

// --- toggleStep ---
ok(L.toggleStep(p, 'kick', 0) === true && p.tracks.kick[0] === true, 'toggle an');
ok(L.toggleStep(p, 'kick', 0) === false && p.tracks.kick[0] === false, 'toggle aus');
ok(L.toggleStep(p, 'kaputt', 0) === false, 'unbekannter Track');
ok(L.toggleStep(p, 'kick', 99) === false, 'Step außerhalb');

// --- BPM ---
ok(L.clampBpm(10) === 40, 'BPM min');
ok(L.clampBpm(999) === 300, 'BPM max');
ok(L.clampBpm('abc') === 95, 'BPM NaN -> default');
ok(L.clampBpm(120) === 120, 'BPM ok');
ok(L.clampBpm(120.6) === 121, 'BPM rundet');

// --- Timing ---
ok(Math.abs(L.stepDuration(120) - 0.125) < 1e-12, 'stepDuration 120bpm = 0.125s');
ok(Math.abs(L.stepDuration(60) - 0.25) < 1e-12, 'stepDuration 60bpm = 0.25s');
ok(Math.abs(L.stepTime(1, 120, 0.5) - 0.1875) < 1e-12, 'stepTime mit Swing (ungerade)');
ok(Math.abs(L.stepTime(2, 120, 0.5) - 0.25) < 1e-12, 'stepTime gerader Step ohne Swing');
ok(L.nextStep(15) === 0 && L.nextStep(0) === 1, 'nextStep wrap');

// --- Zählen / Leeren / Zufall ---
const p2 = L.createEmptyPattern(100);
L.toggleStep(p2, 'snare', 4); L.toggleStep(p2, 'snare', 12); L.toggleStep(p2, 'kick', 0);
ok(L.countActive(p2, 'snare') === 2 && L.totalActive(p2) === 3, 'countActive/totalActive');
L.randomize(p2, 1);
ok(L.totalActive(p2) === 16 * 6, 'randomize density=1 -> alles an');
L.randomize(p2, 0);
ok(L.totalActive(p2) === 0, 'randomize density=0 -> alles aus');
L.clearPattern(p2);
ok(L.totalActive(p2) === 0, 'clearPattern');

// --- Presets ---
const names = Object.keys(L.PRESETS);
ok(names.length >= 3, 'mindestens 3 Presets: ' + names.join(', '));
names.forEach(function (n) {
  const pre = L.PRESETS[n];
  ok(L.isValidPattern(pre), 'Preset gültig: ' + n);
  ok(pre.bpm >= L.MIN_BPM && pre.bpm <= L.MAX_BPM, 'Preset-BPM im Bereich: ' + n);
});
const house = L.loadPreset('House');
ok(house && house.bpm === 124, 'loadPreset House');
ok(house.tracks.kick.map(v => (v ? 1 : 0)).join('') === '1000100010001000', 'House Kick = Four on the Floor');
house.tracks.kick[0] = false;
ok(L.PRESETS.House.tracks.kick[0] === true, 'loadPreset liefert Kopie (kein Mutieren des Originals)');
ok(L.loadPreset('gibt es nicht') === null, 'unbekanntes Preset -> null');

// --- Serialisierung ---
const p3 = L.createEmptyPattern(128);
L.toggleStep(p3, 'hihat', 3); L.toggleStep(p3, 'bass', 8);
const back = L.deserialize(L.serialize(p3));
ok(back && back.bpm === 128 && back.tracks.hihat[3] === true && back.tracks.bass[8] === true, 'serialize/deserialize roundtrip');
ok(back.tracks.kick.every(v => v === false), ' nicht gesetzte Steps bleiben false');
ok(L.deserialize('kaputt') === null, 'deserialize kaputt -> null');
ok(L.deserialize('{"tracks":{}}') === null, 'deserialize unvollständig -> null');
ok(L.deserialize('null') === null, 'deserialize null -> null');
ok(L.deserialize(JSON.stringify({ bpm: 9999, tracks: L.createEmptyPattern().tracks })).bpm === 300, 'deserialize klemmt BPM');

console.log('---');
console.log(passed + ' bestanden, ' + failed + ' fehlgeschlagen');
process.exit(failed ? 1 : 0);
