/* ===== FocusBoard – reine Logik (ohne DOM), als UMD-Modul damit per Node testbar ===== */
(function (root, factory) {
  const Logic = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = Logic;
  root.FBLogic = Logic;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 };
  const PRIORITY_LABEL = { high: 'Hoch', medium: 'Mittel', low: 'Niedrig' };

  const POMODORO_MODES = {
    focus: { label: 'Fokus', seconds: 25 * 60 },
    short: { label: 'Kurze Pause', seconds: 5 * 60 },
    long: { label: 'Lange Pause', seconds: 15 * 60 },
  };

  const DAY_NAMES = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

  /* Lokales Datum als Schlüssel "YYYY-MM-DD" */
  function todayKey(d) {
    const date = d || new Date();
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  /* Tages-Schlüssel mit Offset in Tagen ab lokalem Datum von `from` */
  function dayKeyOffset(offsetDays, from) {
    const base = from || new Date();
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offsetDays);
    return todayKey(d);
  }

  /* Tages-Schlüssel aus einem ISO-Zeitstempel (wandelt in lokale Zeit um) */
  function dayKeyFromISO(iso) {
    return todayKey(new Date(iso));
  }

  /* Erzeugt eine Aufgabe; leerer Text -> null, unbekannte Priorität -> "medium" */
  function createTask(text, priority) {
    const clean = String(text || '').trim().replace(/\s+/g, ' ').slice(0, 120);
    if (!clean) return null;
    const prio = PRIORITY_ORDER[priority] !== undefined ? priority : 'medium';
    return {
      id: 't_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8),
      text: clean,
      priority: prio,
      done: false,
      createdAt: new Date().toISOString(),
      doneAt: null,
    };
  }

  /* Schaltet done um und setzt/cleared doneAt. Liefert die Aufgabe oder null. */
  function toggleTask(tasks, id) {
    const t = tasks.find(function (x) { return x.id === id; });
    if (!t) return null;
    t.done = !t.done;
    t.doneAt = t.done ? new Date().toISOString() : null;
    return t;
  }

  /* Sortierung: offene zuerst, dann Priorität, dann neueste zuerst */
  function sortTasks(tasks) {
    return tasks.slice().sort(function (a, b) {
      if (a.done !== b.done) return a.done ? 1 : -1;
      const p = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
      if (p !== 0) return p;
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });
  }

  function filterTasks(tasks, filter) {
    if (filter === 'open') return tasks.filter(function (t) { return !t.done; });
    if (filter === 'done') return tasks.filter(function (t) { return t.done; });
    return tasks;
  }

  /* Erledigte Aufgaben pro Tag für die letzten `days` Tage (ältester zuerst) */
  function countDonePerDay(tasks, days, now) {
    const base = days || 7;
    const ref = now || new Date();
    const counts = {};
    tasks.forEach(function (t) {
      if (t.done && t.doneAt) {
        const k = dayKeyFromISO(t.doneAt);
        counts[k] = (counts[k] || 0) + 1;
      }
    });
    const result = [];
    for (let i = base - 1; i >= 0; i--) {
      const key = dayKeyOffset(-i, ref);
      result.push({ key: key, count: counts[key] || 0 });
    }
    return result;
  }

  /* Aktuelle Serie (Tage in Folge mit >=1 Erledigung; heute zählt erst, wenn erledigt)
     und beste Serie aller Zeiten. */
  function computeStreak(tasks, now) {
    const ref = now || new Date();
    const doneDays = {};
    tasks.forEach(function (t) {
      if (t.done && t.doneAt) doneDays[dayKeyFromISO(t.doneAt)] = true;
    });
    const keys = Object.keys(doneDays);

    let cursor = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate());
    if (!doneDays[todayKey(cursor)]) {
      cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - 1);
    }
    let streak = 0;
    while (doneDays[todayKey(cursor)]) {
      streak++;
      cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - 1);
    }

    let best = 0;
    let run = 0;
    let prev = null;
    keys.sort().forEach(function (k) {
      if (prev) {
        const diffDays = Math.round((new Date(k + 'T12:00:00') - new Date(prev + 'T12:00:00')) / 86400000);
        run = diffDays === 1 ? run + 1 : 1;
      } else {
        run = 1;
      }
      if (run > best) best = run;
      prev = k;
    });

    return { streak: streak, best: best };
  }

  function computeStats(tasks, now) {
    const ref = now || new Date();
    const total = tasks.length;
    let done = 0;
    tasks.forEach(function (t) { if (t.done) done++; });
    const perDay = countDonePerDay(tasks, 7, ref);
    const s = computeStreak(tasks, ref);
    return {
      total: total,
      done: done,
      doneToday: perDay[perDay.length - 1].count,
      streak: s.streak,
      best: s.best,
      perDay: perDay,
      rate: total ? Math.round((done / total) * 100) : 0,
    };
  }

  /* Sekunden -> "MM:SS" */
  function formatTime(totalSeconds) {
    const s = Math.max(0, Math.floor(totalSeconds));
    const m = String(Math.floor(s / 60)).padStart(2, '0');
    const r = String(s % 60).padStart(2, '0');
    return m + ':' + r;
  }

  /* Nächster Modus nach fertigem Timer: nach Fokus -> kurze Pause, nach jeder 4. Fokus-Session -> lange Pause */
  function nextModeAfterCompletion(mode, completedFocusSessions) {
    if (mode !== 'focus') return 'focus';
    return (completedFocusSessions % 4 === 0) ? 'long' : 'short';
  }

  /* Wochentags-Kürzel für einen Tages-Schlüssel */
  function dayLabel(key) {
    const d = new Date(key + 'T12:00:00');
    return DAY_NAMES[d.getDay()];
  }

  return {
    PRIORITY_ORDER: PRIORITY_ORDER,
    PRIORITY_LABEL: PRIORITY_LABEL,
    POMODORO_MODES: POMODORO_MODES,
    todayKey: todayKey,
    dayKeyOffset: dayKeyOffset,
    dayKeyFromISO: dayKeyFromISO,
    createTask: createTask,
    toggleTask: toggleTask,
    sortTasks: sortTasks,
    filterTasks: filterTasks,
    countDonePerDay: countDonePerDay,
    computeStreak: computeStreak,
    computeStats: computeStats,
    formatTime: formatTime,
    nextModeAfterCompletion: nextModeAfterCompletion,
    dayLabel: dayLabel,
  };
});
