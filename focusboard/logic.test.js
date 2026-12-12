/* Entwicklungstest für FocusBoard: node logic.test.js */
const fs = require('fs');
const path = require('path');
const L = require('./logic.js');

let passed = 0, failed = 0;
function ok(cond, msg) {
  if (cond) { passed++; }
  else { failed++; console.error('FAIL:', msg); }
}

// --- Datum / Keys (fester Zeitpunkt: Mi 18.06.2025, 12:00 lokal) ---
const now = new Date(2025, 5, 18, 12, 0, 0);
ok(L.todayKey(now) === '2025-06-18', 'todayKey: ' + L.todayKey(now));
ok(L.dayKeyOffset(-6, now) === '2025-06-12', 'dayKeyOffset -6: ' + L.dayKeyOffset(-6, now));
ok(L.dayLabel('2025-06-18') === 'Mi', 'dayLabel Mi, got ' + L.dayLabel('2025-06-18'));
ok(L.dayKeyFromISO(new Date(2025, 5, 18, 9).toISOString()) === '2025-06-18', 'dayKeyFromISO roundtrip');

// --- createTask ---
const t1 = L.createTask('  Hallo   Welt ', 'high');
ok(t1 && t1.text === 'Hallo Welt' && t1.priority === 'high' && t1.done === false && t1.doneAt === null, 'createTask trim/prio');
ok(L.createTask('   ', 'high') === null, 'createTask leer -> null');
ok(L.createTask(null, 'x') === null, 'createTask null -> null');
ok(L.createTask('Test', 'kaputt').priority === 'medium', 'createTask Default-Prio');

// --- toggleTask ---
const tasks = [
  { id: 'a', text: 'A', priority: 'high', done: true, createdAt: '2025-06-18T07:00:00.000Z', doneAt: new Date(2025, 5, 18, 9).toISOString() },
  { id: 'b', text: 'B', priority: 'low', done: true, createdAt: '2025-06-17T07:00:00.000Z', doneAt: new Date(2025, 5, 17, 20).toISOString() },
  { id: 'c', text: 'C', priority: 'medium', done: true, createdAt: '2025-06-15T07:00:00.000Z', doneAt: new Date(2025, 5, 15, 8).toISOString() },
  { id: 'd', text: 'D', priority: 'high', done: false, createdAt: '2025-06-18T10:00:00.000Z', doneAt: null },
  { id: 'e', text: 'E', priority: 'low', done: false, createdAt: '2025-06-18T09:00:00.000Z', doneAt: null },
];
const td = L.toggleTask(tasks, 'd');
ok(td.done === true && typeof td.doneAt === 'string', 'toggle an');
ok(L.toggleTask(tasks, 'd').done === false && tasks.find(t => t.id === 'd').doneAt === null, 'toggle aus');
ok(L.toggleTask(tasks, 'unbekannt') === null, 'toggle unbekannt -> null');

// --- sortTasks / filterTasks ---
const sorted = L.sortTasks(tasks);
ok(sorted.map(t => t.id).join(',') === 'd,e,a,c,b', 'sortTasks: ' + sorted.map(t => t.id).join(','));
ok(L.filterTasks(tasks, 'open').length === 2, 'filter open');
ok(L.filterTasks(tasks, 'done').length === 3, 'filter done');
ok(L.filterTasks(tasks, 'all').length === 5, 'filter all');

// --- Stats ---
const stats = L.computeStats(tasks, now);
ok(stats.total === 5 && stats.done === 3 && stats.doneToday === 1, 'stats counts: ' + JSON.stringify({ total: stats.total, done: stats.done, doneToday: stats.doneToday }));
ok(stats.streak === 2, 'streak=2, got ' + stats.streak);
ok(stats.best === 2, 'best=2, got ' + stats.best);
ok(stats.rate === 60, 'rate=60, got ' + stats.rate);
ok(stats.perDay.length === 7, 'perDay len 7');
ok(stats.perDay[0].key === '2025-06-12' && stats.perDay[0].count === 0, 'perDay[0]');
ok(stats.perDay[3].key === '2025-06-15' && stats.perDay[3].count === 1, 'perDay 15.06 count 1');
ok(stats.perDay[5].key === '2025-06-17' && stats.perDay[5].count === 1, 'perDay 17.06');
ok(stats.perDay[6].key === '2025-06-18' && stats.perDay[6].count === 1, 'perDay heute');

// Streak ohne Erledigung heute: zaehlt ab gestern (17.06) -> 1 Tag
const tasks2 = tasks.filter(t => t.id !== 'a');
const s2 = L.computeStats(tasks2, now);
ok(s2.streak === 1, 'streak ohne heute = 1, got ' + s2.streak);
ok(s2.best === 1, 'best ohne 18.06. = 1, got ' + s2.best);

// Leere Liste
const s0 = L.computeStats([], now);
ok(s0.total === 0 && s0.streak === 0 && s0.rate === 0 && s0.perDay.length === 7, 'leere Stats');

// --- formatTime ---
ok(L.formatTime(1500) === '25:00', 'formatTime 1500');
ok(L.formatTime(0) === '00:00', 'formatTime 0');
ok(L.formatTime(65) === '01:05', 'formatTime 65');
ok(L.formatTime(-5) === '00:00', 'formatTime negativ');

// --- Pomodoro-Modus ---
ok(L.nextModeAfterCompletion('focus', 1) === 'short', 'nach 1. Fokus -> short');
ok(L.nextModeAfterCompletion('focus', 3) === 'short', 'nach 3. Fokus -> short');
ok(L.nextModeAfterCompletion('focus', 4) === 'long', 'nach 4. Fokus -> long');
ok(L.nextModeAfterCompletion('short', 4) === 'focus', 'nach Pause -> focus');
ok(L.POMODORO_MODES.focus.seconds === 1500 && L.POMODORO_MODES.long.seconds === 900, 'Pomodoro-Zeiten');

// --- Konsistenz: IDs aus app.js muessen in index.html existieren ---
const appSrc = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const idRegex = /\$\('#([A-Za-z0-9_-]+)'\)/g;
let m, missing = [];
while ((m = idRegex.exec(appSrc)) !== null) {
  if (html.indexOf('id="' + m[1] + '"') === -1) missing.push(m[1]);
}
ok(missing.length === 0, 'fehlende IDs in index.html: ' + missing.join(', '));

// data-view Werte muessen zu view-<name> Sektionen passen
const viewRegex = /data-view="([a-z]+)"/g;
let vm, missingViews = [];
while ((vm = viewRegex.exec(html)) !== null) {
  if (html.indexOf('id="view-' + vm[1] + '"') === -1) missingViews.push(vm[1]);
}
ok(missingViews.length === 0, 'fehlende Views: ' + missingViews.join(', '));

console.log('---');
console.log(passed + ' bestanden, ' + failed + ' fehlgeschlagen');
process.exit(failed ? 1 : 0);
